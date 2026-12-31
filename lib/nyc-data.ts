import { pickAddress } from "./address";
import {
  Complaint311Record,
  FeedStatus,
  GeoLocation,
  HpdViolationRecord,
  LiquorLicenseRecord,
  NO_BIN,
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

export async function geocodeNycAddress(query: string): Promise<GeoLocation | null> {
  const url = `https://geosearch.planninglabs.nyc/v2/search?text=${encodeURIComponent(
    query
  )}&size=10`;
  const data = await fetchJson<{ features?: GeoFeature[] }>(url);

  const feat = pickAddress(query, data.features);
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
    // 1000000, 2000000 and so on stand for an unknown building: other places' records are filed under them.
    bin: /^[1-5]0{6}$/.test(props.addendum?.pad?.bin ?? "") ? undefined : props.addendum?.pad?.bin,
    bbl: props.addendum?.pad?.bbl,
  };
}

function translatePermit(workType = "", description = ""): string {
  const w = workType.toLowerCase();
  const d = description.toLowerCase();
  if (/demoli/.test(d)) return "Demolition work: expect heavy noise, dust and truck traffic";
  if (/new building/.test(d)) return "New building construction: months of structural work";
  if (w.includes("shed")) return "Sidewalk shed: covered, darker sidewalk in front of the building";
  if (w.includes("scaffold")) return "Scaffolding permit: facade or exterior work in progress";
  if (w.includes("fence")) return "Construction fence: an active job site on the sidewalk";
  if (w.includes("general construction")) return "General construction or renovation: expect weekday noise";
  if (w.includes("plumbing")) return "Plumbing work permit";
  if (w.includes("mechanical") || w.includes("boiler")) return "Mechanical / HVAC work permit";
  if (w.includes("electric")) return "Electrical work permit";
  return `${workType || "Building"} permit: active DOB work filing`;
}

function point(lat?: string, lng?: string): [number, number] | undefined {
  const a = Number(lat), b = Number(lng);
  return a && b ? [a, b] : undefined;
}
function licensePoint(row: Record<string, unknown>): [number, number] | undefined {
  const c = (row.georeference as { coordinates?: [number, number] } | undefined)?.coordinates;
  return c ? [c[1], c[0]] : undefined;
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

  // 2. Older DOB permit list (ipu4-2q9a): unexpired sidewalk shed permits for this building only
  const todayIso = new Date().toISOString().slice(0, 10);
  const scaffoldUrl = location.bin
    ? `https://data.cityofnewyork.us/resource/ipu4-2q9a.json?$where=${encodeURIComponent(
        `bin__='${location.bin}' AND permit_subtype='SH' AND expiration_date::floating_timestamp >= '${todayIso}'`
      )}&$limit=50`
    : null;

  // 3. 311 Service Requests 2020-Present (erm2-nwe9) - last 180 days within ~250ft
  const sinceDate = new Date(Date.now() - 180 * 86400 * 1000).toISOString().slice(0, 10);
  const s311Where = `created_date >= '${sinceDate}' AND latitude between ${minLat} and ${maxLat} AND longitude between ${minLng} and ${maxLng}`;
  const s311Url = `https://data.cityofnewyork.us/resource/erm2-nwe9.json?$where=${encodeURIComponent(
    s311Where
  )}&$order=${encodeURIComponent("created_date DESC")}&$limit=100`;

  // 4. HPD Violations (wvxf-dwi5) - exact building by BIN only, never a wider area
  const hpdUrl = binClause
    ? `https://data.cityofnewyork.us/resource/wvxf-dwi5.json?$where=${encodeURIComponent(
        `bin='${location.bin}' AND violationstatus='Open'`
      )}&$order=${encodeURIComponent("inspectiondate DESC")}&$limit=50`
    : null;

  // 5. NY State Liquor Authority Active Licenses (9s3h-dpkz) by zip, filtered to 250 ft below
  const slaWhere = location.postalcode
    ? `zipcode='${location.postalcode}'`
    : `premisescounty='Kings'`;
  const slaUrl = `https://data.ny.gov/resource/9s3h-dpkz.json?$where=${encodeURIComponent(
    slaWhere
  )}&$limit=2000`;

  const [dobRes, scaffoldRes, s311Res, hpdRes, slaRes] = await Promise.allSettled([
    fetchJson<Array<Record<string, string>>>(dobUrl),
    scaffoldUrl ? fetchJson<Array<Record<string, string>>>(scaffoldUrl) : Promise.resolve([]),
    fetchJson<Array<Record<string, string>>>(s311Url),
    hpdUrl ? fetchJson<Array<Record<string, string>>>(hpdUrl) : Promise.reject(new Error(NO_BIN)),
    fetchJson<Array<Record<string, string>>>(slaUrl),
  ]);

  const feedStatuses: FeedStatus[] = [];
  const permits: PermitRecord[] = [];

  if (dobRes.status === "fulfilled") {
    const today = new Date().toISOString().slice(0, 10);
    const active = dobRes.value.filter((r) => !/signed.?off/i.test(r.permit_status || "") && (!r.expired_date || r.expired_date.slice(0, 10) >= today));
    const seen = new Set<string>();
    const rows = active.filter((r) => {
      const key = r.job_filing_number || r.tracking_number || "";
      if (!key) return true;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    feedStatuses.push({ name: "DOB approved permits", ok: true, count: rows.length, capped: rows.length > 20 || dobRes.value.length >= 60 });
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
        at: point(row.latitude, row.longitude),
      });
    }
  } else {
    feedStatuses.push({
      name: "DOB approved permits",
      ok: false,
      count: 0,
      error: dobRes.reason instanceof Error ? dobRes.reason.message : "Unavailable",
    });
  }

  if (scaffoldRes.status === "fulfilled") {
    // The list repeats a job once per renewal. Keep the latest expiry (MM/DD/YYYY) for each job.
    const jobs = new Map<string, { row: Record<string, string>; expires: string }>();
    scaffoldRes.value.forEach((row, i) => {
      const key = row.job__ || `row-${i}`;
      const [m, d, y] = (row.expiration_date || "").split("/");
      const expires = y ? `${y}-${m}-${d}` : "";
      const seenJob = jobs.get(key);
      if (!seenJob || expires > seenJob.expires) jobs.set(key, { row, expires });
    });
    feedStatuses.push({ name: "Scaffolding / sheds", ok: true, count: jobs.size });
    jobs.forEach(({ row, expires }, job) => {
      permits.push({
        id: `shed-${job}`,
        type: "scaffold",
        jobType: "Sidewalk shed",
        plainEnglish: translatePermit("Sidewalk shed"),
        status: row.permit_status || "Issued",
        expirationDate: expires || undefined,
        address: [row.house__, row.street_name].filter(Boolean).join(" ") || location.label,
        distanceLabel: "This building",
        at: [location.lat, location.lng],
      });
    });
  } else {
    feedStatuses.push({
      name: "Scaffolding / sheds",
      ok: false,
      count: 0,
      error: scaffoldRes.reason instanceof Error ? scaffoldRes.reason.message : "Unavailable",
    });
  }

  const complaints311: Complaint311Record[] = [];
  if (s311Res.status === "fulfilled") {
    feedStatuses.push({ name: "311 complaints (180d)", ok: true, count: s311Res.value.length, capped: s311Res.value.length >= 100 });
    for (const row of s311Res.value) {
      complaints311.push({
        id: row.unique_key || Math.random().toString(36).slice(2),
        complaintType: row.complaint_type || "Complaint",
        descriptor: row.descriptor || "",
        createdDate: row.created_date?.slice(0, 10) || "",
        status: row.status || "Open",
        address: row.incident_address || location.label,
        at: point(row.latitude, row.longitude),
      });
    }
  } else {
    feedStatuses.push({
      name: "311 complaints (180d)",
      ok: false,
      count: 0,
      error: s311Res.reason instanceof Error ? s311Res.reason.message : "Unavailable",
    });
  }

  const hpdViolations: HpdViolationRecord[] = [];
  if (hpdRes.status === "fulfilled") {
    feedStatuses.push({ name: "HPD building violations", ok: true, count: hpdRes.value.length, capped: hpdRes.value.length >= 50 });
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
      name: "HPD building violations",
      ok: false,
      count: 0,
      error: hpdRes.reason instanceof Error ? hpdRes.reason.message : "Unavailable",
    });
  }

  const liquorLicenses: LiquorLicenseRecord[] = [];
  if (slaRes.status === "fulfilled") {
    // The feed is filtered by zip code, so keep only the places inside the same 250 ft box as everything else.
    const nearby = slaRes.value.filter((r) => {
      const p = licensePoint(r);
      return p && p[0] >= +minLat && p[0] <= +maxLat && p[1] >= +minLng && p[1] <= +maxLng;
    });
    const picked = nearby.slice(0, 10);
    feedStatuses.push({ name: "NY liquor licenses", ok: true, count: picked.length, capped: nearby.length > 10 });
    for (const row of picked) {
      liquorLicenses.push({
        id: row.licensepermitid || Math.random().toString(36).slice(2),
        businessName: row.legalname || "Licensed venue",
        licenseType: row.description || "Liquor license",
        address: row.actualaddressofpremises || row.city || location.postalcode,
        at: licensePoint(row),
        expirationDate: row.expirationdate?.slice(0, 10),
      });
    }
  } else {
    feedStatuses.push({
      name: "NY liquor licenses",
      ok: false,
      count: 0,
      error: slaRes.reason instanceof Error ? slaRes.reason.message : "Unavailable",
    });
  }

  return { permits, complaints311, hpdViolations, liquorLicenses, feedStatuses };
}
