import { NextRequest, NextResponse } from "next/server";
import { fetchNycBlockSignals, geocodeNycAddress } from "@/lib/nyc-data";
import { buildAddressReport } from "@/lib/risk-scorer";

export async function GET(request: NextRequest) {
  const address = request.nextUrl.searchParams.get("address")?.trim();
  if (!address) {
    return NextResponse.json(
      { error: "Please provide an NYC street address." },
      { status: 400 }
    );
  }

  try {
    const location = await geocodeNycAddress(address);
    if (!location) {
      return NextResponse.json(
        { error: "Could not find that NYC address. Try adding the borough (e.g., Brooklyn, NY)." },
        { status: 404 }
      );
    }

    const signals = await fetchNycBlockSignals(location);
    const report = buildAddressReport({ location, ...signals });

    return NextResponse.json(report);
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to generate NYC block report.",
      },
      { status: 500 }
    );
  }
}
