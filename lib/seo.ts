// Search and social metadata, and the questions shown at the bottom of the page.
export const SITE = {
  slug: "blockwatch",
  name: "CheckMyBlock",
  url: "https://www.checkmyblock.me",
  title: "CheckMyBlock | Check an NYC address before you lease",
  description: "Type any NYC address to see construction permits, sidewalk sheds, 311 noise complaints, building violations and liquor licenses close by. Free.",
  tagline: "A free report on any New York City block, for people about to rent there.",
};

export const FAQ: Array<{ q: string; a: string }> = [
  {
    "q": "What is CheckMyBlock?",
    "a": "CheckMyBlock (checkmyblock.me) is a free report on any New York City address. It shows construction permits, 311 complaints, housing violations and liquor licenses close by."
  },
  {
    "q": "What should I check before I sign a lease in NYC?",
    "a": "Look for construction next door, noise complaints, open housing violations in the building and bars close by. CheckMyBlock pulls all of these for one address, so you can ask the broker about them before you sign."
  },
  {
    "q": "How do I look up HPD violations by address?",
    "a": "Type the address. The report lists housing violations from HPD, the city's housing agency, along with building permits and 311 complaints close to it."
  },
  {
    "q": "Can I see 311 complaints by address in NYC?",
    "a": "Yes. Type the address and open the 311 tab to see complaints from the last 180 days within about 250 feet of the building, such as noise."
  },
  {
    "q": "How do I know if there will be construction next to an apartment?",
    "a": "The report shows permits from the Department of Buildings within about 250 feet, including sidewalk sheds, which often stay up for a long time."
  },
  {
    "q": "Where does CheckMyBlock get its data?",
    "a": "From the Department of Buildings, HPD and 311 on NYC Open Data, and from the New York State Liquor Authority. Records can lag, so confirm anything important with the agency."
  },
  {
    "q": "Is CheckMyBlock free, and who makes it?",
    "a": "Yes, it is free with no sign-up. CheckMyBlock is part of NYC Now and is made by Drevic, a web studio in Brooklyn. It is not affiliated with the City of New York or the MTA."
  }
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
  }
];
