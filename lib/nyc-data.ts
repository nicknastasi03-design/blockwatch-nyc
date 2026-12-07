import {
  Complaint311Record,
  FeedStatus,
  GeoLocation,
  HpdViolationRecord,
  LiquorLicenseRecord,
  PermitRecord,
} from "./types";

const FETCH_TIMEOUT_MS = 8500;

async function fetchJson<T>(url: string): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  const headers: Record<string, string> = {
    Accept: "application/json",
    "User-Agent": "BlockWatchNYC/1.0",
  };
  if (process.env.NYC_OPEN_DATA_APP_TOKEN) {
    headers["X-App-Token"] = process.env.NYC_OPEN_DATA_APP_TOKEN;
  }

  try {
    const res = await fetch(url, {
      headers,
      signal: controller.signal,
      next: { revalidate: 3600 },
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

export async function geocodeNycAddress(query: string): Promise<GeoLocation | null> {
  const url = `https://geosearch.planninglabs.nyc/v2/search?text=${encodeURIComponent(
    query
  )}&size=1`;
  const data = await fetchJson<{
    features?: Array<{
      geometry?: { coordinates?: [number, number] };
      properties?: {
        label?: string;
        borough?: string;
        neighbourhood?: string;
        postalcode?: string;
        addendum?: { pad?: { bin?: string; bbl?: string } };
      };
    }>;
  }>(url);

  const feat = data.features?.[0];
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

function translateJobType(rawType?: string, workType?: string): string {
  const code = (rawType || "").toUpperCase();
  const work = workType ? ` (${workType})` : "";
  if (code.includes("DM") || code.includes("DEMOLITION")) {
    return `Demolition permit${work} — expect heavy noise, dust, and truck traffic`;
  }
  if (code.includes("NB") || code.includes("NEW BUILDING")) {
    return `New building construction${work} — multi-month structural work`;
  }
  if (code.includes("ALT-1") || code.includes("ALT1") || code.includes("MAJOR")) {
    return `Major structural alteration${work} — potential jackhammering & scaffolding`;
  }
  if (code.includes("SH") || code.includes("SCAFFOLD")) {
    return `Sidewalk shed / scaffolding permit — blocked sidewalk & reduced natural light`;
  }
  return `${rawType || "Building permit"}${work} — active DOB work filing`;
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
  )}&$order=${encodeURIComponent("issued_date DESC")}&$limit=15`;

  // 2. NYC Scaffold Permits (29du-2wzn)
  const scaffoldWhere = binClause
    ? binClause
    : `latitude between ${minLat} and ${maxLat} AND longitude between ${minLng} and ${maxLng}`;
  const scaffoldUrl = `https://data.cityofnewyork.us/resource/29du-2wzn.json?$where=${encodeURIComponent(
    scaffoldWhere
  )}&$limit=10`;

  // 3. 311 Service Requests 2020-Present (erm2-nwe9) - last 180 days within ~250ft
  const sinceDate = new Date(Date.now() - 180 * 86400 * 1000).toISOString().slice(0, 10);
  const s311Where = `created_date >= '${sinceDate}' AND latitude between ${minLat} and ${maxLat} AND longitude between ${minLng} and ${maxLng}`;
  const s311Url = `https://data.cityofnewyork.us/resource/erm2-nwe9.json?$where=${encodeURIComponent(
    s311Where
  )}&$order=${encodeURIComponent("created_date DESC")}&$limit=25`;

  // 4. HPD Violations (wvxf-dwi5) - exact building by BIN or street/zip
  const hpdWhere = binClause
    ? `bin='${location.bin}'`
    : `zip='${location.postalcode}'`;
  const hpdUrl = `https://data.cityofnewyork.us/resource/wvxf-dwi5.json?$where=${encodeURIComponent(
    hpdWhere
  )}&$order=${encodeURIComponent("inspectiondate DESC")}&$limit=20`;

  // 5. NY State Liquor Authority Active Licenses (hrkg-kxyn) by zip + street keyword
  const slaWhere = location.postalcode
    ? `zip='${location.postalcode}'`
    : `county='Kings'`;
  const slaUrl = `https://data.ny.gov/resource/hrkg-kxyn.json?$where=${encodeURIComponent(
    slaWhere
  )}&$limit=20`;

  const [dobRes, scaffoldRes, s311Res, hpdRes, slaRes] = await Promise.allSettled([
    fetchJson<Array<Record<string, string>>>(dobUrl),
    fetchJson<Array<Record<string, string>>>(scaffoldUrl),
    fetchJson<Array<Record<string, string>>>(s311Url),
    fetchJson<Array<Record<string, string>>>(hpdUrl),
    fetchJson<Array<Record<string, string>>>(slaUrl),
  ]);

  const feedStatuses: FeedStatus[] = [];
  const permits: PermitRecord[] = [];

  if (dobRes.status === "fulfilled") {
    feedStatuses.push({ name: "DOB Approved Permits", ok: true, count: dobRes.value.length });
    for (const row of dobRes.value) {
      const sameBuilding = location.bin && row.bin === location.bin;
      permits.push({
        id: row.job_filing_number || row.tracking_number || Math.random().toString(36).slice(2),
        type: "construction",
        jobType: row.job_type || row.work_type || "Permit",
        plainEnglish: translateJobType(row.job_type, row.work_type),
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
    feedStatuses.push({ name: "Scaffolding / Sheds", ok: true, count: scaffoldRes.value.length });
    for (const row of scaffoldRes.value) {
      permits.push({
        id: row.job__ || row.permit_si_no || Math.random().toString(36).slice(2),
        type: "scaffold",
        jobType: "Sidewalk Shed / Scaffold",
        plainEnglish: translateJobType("SH", row.permit_type),
        status: row.permit_status || "Active",
        issuedDate: row.issuance_date?.slice(0, 10),
        expirationDate: row.expiration_date?.slice(0, 10),
        address: [row.house__, row.street_name].filter(Boolean).join(" ") || location.label,
        distanceLabel: location.bin && row.bin === location.bin ? "This building" : "Nearby",
      });
    }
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
    const streetToken = location.label.split(",")[0]?.split(" ").slice(1, 3).join(" ").toUpperCase();
    const nearby = streetToken
      ? slaRes.value.filter((r) => (r.actual_address_of_premises || "").toUpperCase().includes(streetToken))
      : slaRes.value;
    const picked = (nearby.length > 0 ? nearby : slaRes.value).slice(0, 8);
    feedStatuses.push({ name: "NY Liquor Licenses", ok: true, count: picked.length });
    for (const row of picked) {
      liquorLicenses.push({
        id: row.license_serial_number || Math.random().toString(36).slice(2),
        businessName: row.dba || row.premises_name || "Licensed Venue",
        licenseType: row.license_type_name || row.description || "Liquor License",
        address: row.actual_address_of_premises || row.city || location.postalcode,
        expirationDate: row.expiration_date?.slice(0, 10),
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
