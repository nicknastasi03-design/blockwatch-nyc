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

  const noiseCount = complaints311.filter((c) => /noise/i.test(c.complaintType)).length;
  const otherComplaints = complaints311.length - noiseCount;
  const open = hpdViolations.filter((v) => v.status.toLowerCase() === "open");
  const openHpd = open.length;
  const classC = open.filter((v) => v.classType === "C").length;
  const classB = open.filter((v) => v.classType === "B").length;
  const classA = open.filter((v) => v.classType === "A").length;
  const classCHpd = classC;
  const heavyPermits = permits.filter((p) =>
    /(demolition|new building|sidewalk shed|scaffold)/i.test(p.plainEnglish)
  ).length;
  const routinePermits = permits.length - heavyPermits;

  const unavailable = feedStatuses.filter((f) => !f.ok);
  const partial = unavailable.length > 0;

  // Weighted, capped components so no single noisy source dominates.
  let score = 5;
  score += Math.min(20, heavyPermits * 5) + Math.min(15, routinePermits * 1.5);
  score += Math.min(15, noiseCount * 0.5) + Math.min(5, otherComplaints * 0.25);
  score += Math.min(25, classC * 4 + classB * 1.5 + classA * 0.5);
  score += Math.min(6, liquorLicenses.length);
  score = Math.round(Math.min(100, Math.max(3, score)));

  let riskLevel: AddressReport["riskLevel"] = "Low";
  if (score >= 65) riskLevel = "High";
  else if (score >= 45) riskLevel = "Elevated";
  else if (score >= 25) riskLevel = "Moderate";

  const highlights: string[] = [];
  if (permits.length > 0) {
    highlights.push(
      `${permits.length} active construction permit${permits.length > 1 ? "s" : ""} within 250 ft${heavyPermits ? ` (${heavyPermits} heavy: demolition, new building or sidewalk shed)` : ""}.`
    );
  }
  if (noiseCount > 0) {
    highlights.push(`${noiseCount} noise complaint${noiseCount > 1 ? "s" : ""} to 311 nearby in the last 180 days.`);
  }
  if (openHpd > 0) {
    highlights.push(
      `${openHpd} open HPD housing violation${openHpd > 1 ? "s" : ""} on record (${classCHpd} immediately hazardous Class C).`
    );
  }
  if (liquorLicenses.length > 0) {
    highlights.push(`${liquorLicenses.length} active liquor-licensed venue${liquorLicenses.length > 1 ? "s" : ""} on this street.`);
  }
  if (highlights.length === 0) {
    highlights.push(
      partial
        ? "Nothing flagged in the sources we could reach right now."
        : "No major construction, noise spikes, or open building violations found nearby."
    );
  }

  const headline =
    riskLevel === "High"
      ? "Heavy disruption signals. Inspect carefully before signing."
      : riskLevel === "Elevated"
      ? "Notable construction, noise, or building maintenance activity nearby."
      : riskLevel === "Moderate"
      ? "Typical NYC block activity, with a few items worth checking."
      : partial
      ? "Low activity in the sources we could reach. Some feeds are temporarily unavailable."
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
    partial,
    generatedAt: new Date().toISOString(),
  };
}
