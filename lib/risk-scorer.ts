import {
  AddressReport,
  Complaint311Record,
  FeedStatus,
  GeoLocation,
  HpdViolationRecord,
  LiquorLicenseRecord,
  PermitRecord,
} from "./types";

export function buildAddressReport(params: {
  location: GeoLocation;
  permits: PermitRecord[];
  complaints311: Complaint311Record[];
  hpdViolations: HpdViolationRecord[];
  liquorLicenses: LiquorLicenseRecord[];
  feedStatuses: FeedStatus[];
}): AddressReport {
  const { location, permits, complaints311, hpdViolations, liquorLicenses, feedStatuses } = params;

  const noiseCount = complaints311.filter((c) =>
    c.complaintType.toLowerCase().includes("noise")
  ).length;
  const openHpd = hpdViolations.filter((v) => v.status.toLowerCase() === "open").length;
  const classCHpd = hpdViolations.filter((v) => v.classType === "C").length;
  const heavyPermits = permits.filter((p) =>
    /(demolition|new building|major|scaffold)/i.test(p.plainEnglish)
  ).length;

  let score = 10;
  score += Math.min(30, permits.length * 4 + heavyPermits * 5);
  score += Math.min(25, noiseCount * 3 + complaints311.length);
  score += Math.min(25, openHpd * 2 + classCHpd * 4);
  score += Math.min(10, liquorLicenses.length * 2);
  score = Math.min(100, Math.max(5, score));

  let riskLevel: AddressReport["riskLevel"] = "Low";
  if (score >= 70) riskLevel = "High";
  else if (score >= 45) riskLevel = "Elevated";
  else if (score >= 25) riskLevel = "Moderate";

  const highlights: string[] = [];
  if (permits.length > 0) {
    highlights.push(
      `${permits.length} active or recent DOB/scaffold permit${permits.length > 1 ? "s" : ""} within 250 ft.`
    );
  }
  if (noiseCount > 0) {
    highlights.push(`${noiseCount} noise-related 311 complaints nearby in the last 180 days.`);
  }
  if (openHpd > 0) {
    highlights.push(
      `${openHpd} open HPD housing violation${openHpd > 1 ? "s" : ""} on record (${classCHpd} immediately hazardous Class C).`
    );
  }
  if (liquorLicenses.length > 0) {
    highlights.push(`${liquorLicenses.length} active liquor-licensed venue${liquorLicenses.length > 1 ? "s" : ""} nearby.`);
  }
  if (highlights.length === 0) {
    highlights.push("No major construction, noise spikes, or open building violations detected in available feeds.");
  }

  const headline =
    riskLevel === "High"
      ? "Heavy disruption signals — inspect carefully before signing."
      : riskLevel === "Elevated"
      ? "Notable construction, noise, or building maintenance activity nearby."
      : riskLevel === "Moderate"
      ? "Typical NYC block activity — a few items worth checking."
      : "Relatively quiet block across checked NYC public records.";

  return {
    location,
    riskScore: score,
    riskLevel,
    headline,
    highlights,
    permits,
    complaints311,
    hpdViolations,
    liquorLicenses,
    feedStatuses,
    generatedAt: new Date().toISOString(),
  };
}
