export interface GeoLocation {
  label: string;
  borough: string;
  neighbourhood: string;
  postalcode: string;
  lat: number;
  lng: number;
  bin?: string;
  bbl?: string;
}

export interface PermitRecord {
  id: string;
  type: "construction" | "scaffold";
  jobType: string;
  plainEnglish: string;
  description?: string;
  status: string;
  issuedDate?: string;
  expirationDate?: string;
  address: string;
  distanceLabel: string;
  at?: [number, number]; // latitude, longitude
}

export interface Complaint311Record {
  id: string;
  complaintType: string;
  descriptor: string;
  createdDate: string;
  status: string;
  address: string;
  at?: [number, number];
}

export interface HpdViolationRecord {
  id: string;
  classType: string; // A, B, C
  status: string;
  inspectionDate: string;
  description: string;
}

export interface LiquorLicenseRecord {
  id: string;
  businessName: string;
  licenseType: string;
  address: string;
  at?: [number, number];
  expirationDate?: string;
}

export interface FeedStatus {
  name: string;
  ok: boolean;
  count: number;
  capped?: boolean; // the list is cut off, so the real number is higher
  error?: string;
}

// HPD is searched by building ID only. Without one the feed is reported as not checked.
export const NO_BIN = "No building ID";

export interface AddressReport {
  location: GeoLocation;
  riskScore: number; // 0-100 (higher = more disruption/risk)
  riskLevel: "Low" | "Moderate" | "Elevated" | "High";
  headline: string;
  highlights: string[];
  permits: PermitRecord[];
  complaints311: Complaint311Record[];
  hpdViolations: HpdViolationRecord[];
  liquorLicenses: LiquorLicenseRecord[];
  feedStatuses: FeedStatus[];
  partial: boolean; // true when one or more data sources were unavailable
  generatedAt: string;
}
