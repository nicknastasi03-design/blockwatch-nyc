import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  const text = request.nextUrl.searchParams.get("text")?.trim();
  if (!text || text.length < 3) {
    return NextResponse.json({ suggestions: [] });
  }

  try {
    const url = `https://geosearch.planninglabs.nyc/v2/autocomplete?text=${encodeURIComponent(
      text
    )}&size=6`;
    const res = await fetch(url, {
      headers: { Accept: "application/json", "User-Agent": "BlockWatchNYC/1.0" },
      next: { revalidate: 3600 },
    });
    if (!res.ok) {
      return NextResponse.json({ suggestions: [] }, { status: 200 });
    }
    const data = (await res.json()) as {
      features?: Array<{
        properties?: {
          label?: string;
          borough?: string;
          neighbourhood?: string;
          postalcode?: string;
        };
      }>;
    };

    const suggestions = (data.features || [])
      .map((f) => ({
        label: f.properties?.label || "",
        borough: f.properties?.borough || "",
        neighbourhood: f.properties?.neighbourhood || "",
        postalcode: f.properties?.postalcode || "",
      }))
      .filter((s) => Boolean(s.label));

    return NextResponse.json({ suggestions });
  } catch {
    return NextResponse.json({ suggestions: [] }, { status: 200 });
  }
}
