// Search and social metadata, and the questions shown at the bottom of the page.
export const SITE = {
  slug: "blockwatch",
  name: "CheckMyBlock",
  url: "https://www.checkmyblock.me",
  title: "Check an NYC Address Before You Sign a Lease | CheckMyBlock",
  description: "Type an NYC address to see 311 complaints, open HPD violations, DOB permits, sidewalk sheds and liquor licenses before you sign a lease. Free.",
  tagline: "A free report on any New York City block, for people about to rent there.",
};

export const FAQ: Array<{ q: string; a: string }> = [
  {
    "q": "What is CheckMyBlock?",
    "a": "CheckMyBlock (checkmyblock.me) is a free report on a New York City address. It shows DOB permits, 311 complaints and liquor licenses within about 250 feet, plus open HPD violations in that building."
  },
  {
    "q": "What should I check before I sign a lease in NYC?",
    "a": "Look for construction next door, noise complaints, open housing violations in the building and bars close by. CheckMyBlock pulls these for one address, so you can ask the broker about them before you sign."
  },
  {
    "q": "How do I check building violations by address in NYC?",
    "a": "Type the address and open the Open violations tab. It lists open housing violations from HPD for that one building, newest 50. It does not show Department of Buildings violations. Look those up in BIS or the DOB NOW Public Portal."
  },
  {
    "q": "How do I see 311 complaints by address in NYC?",
    "a": "Type the address and open the 311 Complaints tab. It lists complaints from the last 180 days within about 250 feet, such as noise. It shows the newest 100, so a busy block has more than you see."
  },
  {
    "q": "How do I know if there will be construction next to an apartment?",
    "a": "The report lists unexpired Department of Buildings permits within about 250 feet, including sidewalk sheds. A permit does not say when work starts each day or when it will really end, so ask the broker."
  },
  {
    "q": "What do HPD Class A, B and C violations mean?",
    "a": "Class A is non-hazardous and the owner has 90 days to fix it. Class B is hazardous, with 30 days. Class C is immediately hazardous, mostly with 24 hours. Lead paint, window guards, mold, mice, cockroaches and rats get 21 days, self-closing doors get 14 days, and heat and hot water get no time. The days count from when the notice is served."
  },
  {
    "q": "What does CheckMyBlock not show?",
    "a": "It does not show Department of Buildings violations or complaints, the Certificate of Occupancy, electrical, elevator or limited alteration permits, closed HPD violations, housing court cases, bedbug filings or rent stabilization. Records can lag, so confirm anything important with the agency."
  },
  {
    "q": "Is CheckMyBlock free, and who makes it?",
    "a": "Yes, it is free with no sign-up. CheckMyBlock is part of NYC Now and is made by Drevic, a web studio in Brooklyn. It is not affiliated with the City of New York or the MTA."
  }
];

// "What this report checks". Limits mirror the queries in lib/nyc-data.ts, so change both together.
export const CHECKS: Array<{ record: string; source: string; url: string; shows: string; leaves: string; ask: string }> = [
  {
    record: "Construction permits",
    source: "DOB NOW approved permits",
    url: "https://data.cityofnewyork.us/d/rbx6-tga4",
    shows: "Unexpired permits in this building and about 250 ft around it. Reads the 60 newest records and lists up to 20.",
    leaves: "Electrical, elevator and limited alteration permits.",
    ask: "What work is planned in this building and next door, and for how long?",
  },
  {
    record: "Sidewalk sheds",
    source: "DOB NOW permits and the older DOB permit list",
    url: "https://data.cityofnewyork.us/d/ipu4-2q9a",
    shows: "Unexpired shed permits nearby from DOB NOW. The older list is checked for this building only.",
    leaves: "Older-list sheds on neighboring buildings.",
    ask: "Is there a shed over the entrance or my windows, and when does it come down?",
  },
  {
    record: "311 complaints",
    source: "NYC 311 service requests",
    url: "https://data.cityofnewyork.us/d/erm2-nwe9",
    shows: "Last 180 days, about 250 ft. Newest 100 only.",
    leaves: "Anything past the newest 100 on a busy block.",
    ask: "Where is the noise coming from, and which way do the bedrooms face?",
  },
  {
    record: "Housing violations",
    source: "HPD violations",
    url: "https://data.cityofnewyork.us/d/wvxf-dwi5",
    shows: "Open violations in this building only, not the neighbors. Newest 50.",
    leaves: "Closed violations and all DOB violations.",
    ask: "Are the open violations fixed, and is any of them in this apartment?",
  },
  {
    record: "Liquor licenses",
    source: "New York State Liquor Authority active licenses",
    url: "https://data.ny.gov/d/9s3h-dpkz",
    shows: "Licensed places within about 250 ft. Lists up to 10.",
    leaves: "Hours, noise levels and places past the first 10.",
    ask: "Is there a bar or restaurant downstairs or behind the building?",
  },
];

export const RELATED: Array<{ slug: string; name: string; what: string }> = [
  {
    "slug": "landlord",
    "name": "Landlord lookup",
    "what": "housing court cases for the building"
  },
  {
    "slug": "rent",
    "name": "RentCheck",
    "what": "is the building likely rent-stabilized"
  },
  {
    "slug": "fairrent",
    "name": "Fair Rent",
    "what": "compare the rent with the neighborhood"
  },
  {
    "slug": "noise-complaints",
    "name": "Loudest neighborhoods",
    "what": "NYC areas ranked by 311 noise complaints"
  }
];
