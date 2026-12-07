import {
  Complaint311Record,
  FeedStatus,
  GeoLocation,
  HpdViolationRecord,
  LiquorLicenseRecord,
  PermitRecord,
} from "./types";

const FETCH_TIMEOUT_MS = 11000;

async function fetchOnce<T>(url: string, timeoutMs = FETCH_TIMEOUT_MS): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const headers: Record<string, string> = {
    Accept: "application/json",
    "User-Agent": "CheckMyBlock/1.0",
  };
  if (process.env.NYC_OPEN_DATA_APP_TOKEN) {
    headers["X-App-Token"] = process.env.NYC_OPEN_DATA_APP_TOKEN;
  }

  try {
    const res = await fetch(url, {
      headers,
      signal: controller.signal,
      next: { revalidate: 1800 },
    });
    if (res.status === 429) throw new Error("Rate limited");
    if (!res.ok) throw new Error(res.status >= 500 ? "Temporarily unavailable" : `HTTP ${res.status}`);
    return (await res.json()) as T;
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      throw new Error("Timed out");
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

// NYC Open Data is occasionally flaky (503s / slow responses). Retry within a
// total time budget that stays under the route's 30s maxDuration.
const TOTAL_BUDGET_MS = 24000;

async function fetchJson<T>(url: string): Promise<T> {
  const deadline = Date.now() + TOTAL_BUDGET_MS;
  let lastErr: unknown;
  for (let attempt = 0; attempt < 4; attempt++) {
    const remaining = deadline - Date.now();
    if (remaining < 2500) break;
    try {
      return await fetchOnce<T>(url, Math.min(FETCH_TIMEOUT_MS, remaining));
    } catch (err) {
      lastErr = err;
      const msg = err instanceof Error ? err.message : "";
      if (msg.startsWith("HTTP 4") && msg !== "HTTP 429") throw err; // not retryable
      await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error("Temporarily unavailable");
}

const STREET_SUFFIX: Record<string, string> = {
  st: "street", street: "street", ave: "avenue", av: "avenue", avenue: "avenue",
  rd: "road", road: "road", blvd: "boulevard", boulevard: "boulevard",
  pl: "place", place: "place", pkwy: "parkway", parkway: "parkway",
  dr: "drive", drive: "drive", ln: "lane", lane: "lane", ct: "court", court: "court",
  sq: "square", square: "square", ter: "terrace", terrace: "terrace",
  way: "way", plz: "plaza", plaza: "plaza", expy: "expressway", expressway: "expressway",
};

function streetTokens(raw: string): string[] {
  return raw
    .toLowerCase()
    .replace(/[.,]/g, " ")
    .replace(/\b(\d+)(st|nd|rd|th)\b/g, "$1")
    .split(/\s+/)
    .filter(Boolean)
    .map((t) => STREET_SUFFIX[t] || t);
}

function boroughHint(query: string): string | null {
  const q = query.toLowerCase();
  if (/\b(brooklyn|bklyn)\b/.test(q)) return "Brooklyn";
  if (/\bqueens\b/.test(q)) return "Queens";
  if (/\bbronx\b/.test(q)) return "Bronx";
  if (/\bstaten island\b/.test(q)) return "Staten Island";
  if (/\bmanhattan\b/.test(q)) return "Manhattan";
  return null;
}

type GeoFeature = {
  geometry?: { coordinates?: [number, number] };
  properties?: {
    label?: string;
    borough?: string;
    neighbourhood?: string;
    postalcode?: string;
    addendum?: { pad?: { bin?: string; bbl?: string } };
  };
};

// GeoSearch is fuzzy: "600 Washington Ave, Brooklyn" can come back as a different
// street in Manhattan. Only accept a result whose house number, street and borough
// actually match what the user typed.
function matchesQuery(feat: GeoFeature, query: string): boolean {
  const input = query.split(",")[0].trim();
  const m = input.match(/^([\d][\d-]*[a-z]?)\s+(.+)$/i);
  const label = feat.properties?.label || "";
  const hint = boroughHint(query);
  if (hint && feat.properties?.borough && feat.properties.borough !== hint) return false;
  if (!m) return true; // landmark / non-numeric query: trust GeoSearch ranking

  const house = m[1].toLowerCase();
  const wanted = streetTokens(m[2]);
  const got = label.split(",")[0].trim().match(/^([\d][\d-]*[a-z]?)\s+(.+)$/i);
  if (!got || got[1].toLowerCase() !== house) return false;
  const have = streetTokens(got[2]);

  const wantedHasSuffix = Object.values(STREET_SUFFIX).includes(wanted[wanted.length - 1]);
  const trim = (t: string[]) =>
    Object.values(STREET_SUFFIX).includes(t[t.length - 1]) ? t.slice(0, -1) : t;
  return wantedHasSuffix
    ? wanted.join(" ") === have.join(" ")
    : trim(wanted).join(" ") === trim(have).join(" ");
}

export async function geocodeNycAddress(query: string): Promise<GeoLocation | null> {
  const url = `https://geosearch.planninglabs.nyc/v2/search?text=${encodeURIComponent(
    query
  )}&size=6`;
  const data = await fetchJson<{ features?: GeoFeature[] }>(url);

  const feat = (data.features || []).find(
    (f) => f.geometry?.coordinates && f.properties?.label && matchesQuery(f, query)
  );
  if (!feat?.geometry?.coordinates || !feat.properties?.label) {
    return null;
  }

  const [lng, lat] = feat.geometry.coordinates;
  const props = feat.properties;
  return {
    label: props.label || query,
    borough: props.borough || "NYC",
    neighbourhood: props.neighbourhood || "",
    postalcode: props.postalcode || "",
    lat,
    lng,
    bin: props.addendum?.pad?.bin,
    bbl: props.addendum?.pad?.bbl,
  };
}

function translatePermit(workType = "", description = ""): string {
  const w = workType.toLowerCase();
  const d = description.toLowerCase();
  if (/demoli/.test(d)) return "Demolition work — expect heavy noise, dust and truck traffic";
  if (/new building/.test(d)) return "New building construction — months of structural work";
  if (w.includes("shed")) return "Sidewalk shed — covered, darker sidewalk in front of the building";
  if (w.includes("scaffold")) return "Scaffolding permit — facade or exterior work in progress";
  if (w.includes("fence")) return "Construction fence — an active job site on the sidewalk";
  if (w.includes("general construction")) return "General construction or renovation — expect weekday noise";
  if (w.includes("plumbing")) return "Plumbing work permit";
  if (w.includes("mechanical") || w.includes("boiler")) return "Mechanical / HVAC work permit";
  if (w.includes("electric")) return "Electrical work permit";
  return `${workType || "Building"} permit — active DOB work filing`;
}

// Bounding box ~250ft (~0.0007 deg lat, ~0.0009 deg lng in NYC)
function getRadiusBox(lat: number, lng: number, radiusDeg = 0.0008) {
  return {
    minLat: (lat - radiusDeg).toFixed(6),
    maxLat: (lat + radiusDeg).toFixed(6),
    minLng: (lng - radiusDeg * 1.25).toFixed(6),
    maxLng: (lng + radiusDeg * 1.25).toFixed(6),
  };
}

export async function fetchNycBlockSignals(location: GeoLocation): Promise<{
  permits: PermitRecord[];
  complaints311: Complaint311Record[];
  hpdViolations: HpdViolationRecord[];
  liquorLicenses: LiquorLicenseRecord[];
  feedStatuses: FeedStatus[];
}> {
  const { minLat, maxLat, minLng, maxLng } = getRadiusBox(location.lat, location.lng);
  const binClause = location.bin ? `bin='${location.bin}'` : null;

  // 1. DOB NOW: Build - Approved Permits (rbx6-tga4)
  const dobWhere = binClause
    ? `${binClause} OR (latitude between ${minLat} and ${maxLat} AND longitude between ${minLng} and ${maxLng})`
    : `latitude between ${minLat} and ${maxLat} AND longitude between ${minLng} and ${maxLng}`;
  const dobUrl = `https://data.cityofnewyork.us/resource/rbx6-tga4.json?$where=${encodeURIComponent(
    dobWhere
  )}&$order=${encodeURIComponent("issued_date DESC")}&$limit=60`;

  // 2. NYC Scaffold Permits (29du-2wzn)
  const scaffoldUrl = location.bin
    ? `https://data.cityofnewyork.us/resource/29du-2wzn.json?$where=${encodeURIComponent(
        `bin__='${location.bin}'`
      )}&$limit=10`
    : null;

  // 3. 311 Service Requests 2020-Present (erm2-nwe9) - last 180 days within ~250ft
  const sinceDate = new Date(Date.now() - 180 * 86400 * 1000).toISOString().slice(0, 10);
  const s311Where = `created_date >= '${sinceDate}' AND latitude between ${minLat} and ${maxLat} AND longitude between ${minLng} and ${maxLng}`;
  const s311Url = `https://data.cityofnewyork.us/resource/erm2-nwe9.json?$where=${encodeURIComponent(
    s311Where
  )}&$order=${encodeURIComponent("created_date DESC")}&$limit=100`;

  // 4. HPD Violations (wvxf-dwi5) - exact building by BIN or street/zip
  const hpdWhere = binClause
    ? `bin='${location.bin}' AND violationstatus='Open'`
    : `zip='${location.postalcode}' AND violationstatus='Open'`;
  const hpdUrl = `https://data.cityofnewyork.us/resource/wvxf-dwi5.json?$where=${encodeURIComponent(
    hpdWhere
  )}&$order=${encodeURIComponent("inspectiondate DESC")}&$limit=50`;

  // 5. NY State Liquor Authority Active Licenses (9s3h-dpkz) by zip, filtered to the street below
  const slaWhere = location.postalcode
    ? `zipcode='${location.postalcode}'`
    : `premisescounty='Kings'`;
  const slaUrl = `https://data.ny.gov/resource/9s3h-dpkz.json?$where=${encodeURIComponent(
    slaWhere
  )}&$limit=500`;

  const [dobRes, scaffoldRes, s311Res, hpdRes, slaRes] = await Promise.allSettled([
    fetchJson<Array<Record<string, string>>>(dobUrl),
    scaffoldUrl ? fetchJson<Array<Record<string, string>>>(scaffoldUrl) : Promise.resolve([]),
    fetchJson<Array<Record<string, string>>>(s311Url),
    fetchJson<Array<Record<string, string>>>(hpdUrl),
    fetchJson<Array<Record<string, string>>>(slaUrl),
  ]);

  const feedStatuses: FeedStatus[] = [];
  const permits: PermitRecord[] = [];

  if (dobRes.status === "fulfilled") {
    const today = new Date().toISOString().slice(0, 10);
    const active = dobRes.value.filter((r) => !r.expired_date || r.expired_date.slice(0, 10) >= today);
    const seen = new Set<string>();
    const rows = active.filter((r) => {
      const key = r.job_filing_number || r.tracking_number || "";
      if (!key) return true;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    feedStatuses.push({ name: "DOB Approved Permits", ok: true, count: rows.length });
    for (const row of rows.slice(0, 20)) {
      const sameBuilding = location.bin && row.bin === location.bin;
      permits.push({
        id: row.work_permit || row.job_filing_number || row.tracking_number || Math.random().toString(36).slice(2),
        type: "construction",
        jobType: row.work_type || "Permit",
        plainEnglish: translatePermit(row.work_type, row.job_description),
        description: row.job_description ? row.job_description.slice(0, 140) : undefined,
        status: row.permit_status || "Issued",
        issuedDate: row.issued_date?.slice(0, 10),
        expirationDate: row.expired_date?.slice(0, 10),
        address: [row.house_no, row.street_name].filter(Boolean).join(" ") || location.label,
        distanceLabel: sameBuilding ? "This building" : "Within 250 ft",
      });
    }
  } else {
    feedStatuses.push({
      name: "DOB Approved Permits",
      ok: false,
      count: 0,
      error: dobRes.reason instanceof Error ? dobRes.reason.message : "Unavailable",
    });
  }

  if (scaffoldRes.status === "fulfilled") {
    // Every row in this dataset is a sidewalk shed (permit_subtype "SH").
    const live = scaffoldRes.value.filter(
      (r) => !/expired|cancel|revok|withdrawn|closed/i.test(r.permit_status || "")
    );
    feedStatuses.push({ name: "Scaffolding / Sheds", ok: true, count: live.length });
    live.forEach((row, i) => {
      permits.push({
        id: `shed-${row.job_doc___ || "x"}-${i}`,
        type: "scaffold",
        jobType: "Sidewalk Shed",
        plainEnglish: translatePermit("Sidewalk shed"),
        status: row.permit_status || "Active",
        address: [row.house__, row.street_name].filter(Boolean).join(" ") || location.label,
        distanceLabel: "This building",
      });
    });
  } else {
    feedStatuses.push({
      name: "Scaffolding / Sheds",
      ok: false,
      count: 0,
      error: scaffoldRes.reason instanceof Error ? scaffoldRes.reason.message : "Unavailable",
    });
  }

  const complaints311: Complaint311Record[] = [];
  if (s311Res.status === "fulfilled") {
    feedStatuses.push({ name: "311 Complaints (180d)", ok: true, count: s311Res.value.length });
    for (const row of s311Res.value) {
      complaints311.push({
        id: row.unique_key || Math.random().toString(36).slice(2),
        complaintType: row.complaint_type || "Complaint",
        descriptor: row.descriptor || "",
        createdDate: row.created_date?.slice(0, 10) || "",
        status: row.status || "Open",
        address: row.incident_address || location.label,
      });
    }
  } else {
    feedStatuses.push({
      name: "311 Complaints (180d)",
      ok: false,
      count: 0,
      error: s311Res.reason instanceof Error ? s311Res.reason.message : "Unavailable",
    });
  }

  const hpdViolations: HpdViolationRecord[] = [];
  if (hpdRes.status === "fulfilled") {
    feedStatuses.push({ name: "HPD Building Violations", ok: true, count: hpdRes.value.length });
    for (const row of hpdRes.value) {
      hpdViolations.push({
        id: row.violationid || Math.random().toString(36).slice(2),
        classType: row.class || "B",
        status: row.violationstatus || "Open",
        inspectionDate: row.inspectiondate?.slice(0, 10) || "",
        description: row.novdescription || "Housing maintenance violation",
      });
    }
  } else {
    feedStatuses.push({
      name: "HPD Building Violations",
      ok: false,
      count: 0,
      error: hpdRes.reason instanceof Error ? hpdRes.reason.message : "Unavailable",
    });
  }

  const liquorLicenses: LiquorLicenseRecord[] = [];
  if (slaRes.status === "fulfilled") {
    // e.g. "725 BERGEN STREET, ..." -> match licensed premises on BERGEN
    const streetWord = location.label.split(",")[0]?.trim().split(/\s+/)[1]?.toUpperCase();
    const nearby = streetWord
      ? slaRes.value.filter((r) =>
          (r.actualaddressofpremises || "").toUpperCase().includes(streetWord)
        )
      : [];
    const picked = nearby.slice(0, 10);
    feedStatuses.push({ name: "NY Liquor Licenses", ok: true, count: picked.length });
    for (const row of picked) {
      liquorLicenses.push({
        id: row.licensepermitid || Math.random().toString(36).slice(2),
        businessName: row.legalname || "Licensed Venue",
        licenseType: row.description || "Liquor License",
        address: row.actualaddressofpremises || row.city || location.postalcode,
        expirationDate: row.expirationdate?.slice(0, 10),
      });
    }
  } else {
    feedStatuses.push({
      name: "NY Liquor Licenses",
      ok: false,
      count: 0,
      error: slaRes.reason instanceof Error ? slaRes.reason.message : "Unavailable",
    });
  }

  return { permits, complaints311, hpdViolations, liquorLicenses, feedStatuses };
}
