import { NextRequest, NextResponse } from "next/server";
import { fetchNycBlockSignals, geocodeNycAddress } from "@/lib/nyc-data";
import { outsideNyc, OUTSIDE_NYC } from "@/lib/address";
import { buildAddressReport } from "@/lib/risk-scorer";

// NYC Open Data can be slow; the default serverless limit (10s) is too short.
export const maxDuration = 30;

export async function GET(request: NextRequest) {
  const address = request.nextUrl.searchParams.get("address")?.trim();
  if (!address || address.length < 4 || address.length > 200) {
    return NextResponse.json(
      { error: "Enter an NYC street address, like 725 Bergen St, Brooklyn." },
      { status: 400 }
    );
  }

  if (outsideNyc(address)) {
    return NextResponse.json({ error: OUTSIDE_NYC }, { status: 404 });
  }

  try {
    const location = await geocodeNycAddress(address);
    if (!location) {
      return NextResponse.json(
        {
          error:
            "We couldn't match that to a real NYC address. Check the house number and street, and include the borough (e.g. Brooklyn).",
        },
        { status: 404 }
      );
    }

    const signals = await fetchNycBlockSignals(location);
    const report = buildAddressReport({ location, ...signals });

    // Only cache complete reports so a temporary outage isn't served for hours.
    const headers: Record<string, string> = report.partial
      ? { "Cache-Control": "no-store" }
      : { "Cache-Control": "public, s-maxage=1800, stale-while-revalidate=43200" };
    return NextResponse.json(report, { headers });
  } catch {
    return NextResponse.json(
      { error: "NYC's address service didn't respond. Please try again in a moment." },
      { status: 502 }
    );
  }
}
