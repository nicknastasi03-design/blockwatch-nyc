"use client";

import { useCallback, useMemo } from "react";
import CityMap, { type MapPlace } from "@/components/CityMap";
import type { AddressReport } from "@/lib/types";
import { niceAddress } from "@/lib/names";

type Tab = "permits" | "311" | "hpd" | "liquor";
// Three solid fills. The map is dark in both modes, so the "ink" dot is the map's light ink.
const KINDS: Array<{ tab: Tab; label: string; one: string; many: string; color: string }> = [
  { tab: "permits", label: "Permits", one: "work permit", many: "work permits", color: "#4fe3ad" },
  { tab: "311", label: "311 complaints", one: "311 complaint", many: "311 complaints", color: "#f1f1ee" },
  { tab: "liquor", label: "Liquor licenses", one: "liquor license", many: "liquor licenses", color: "#7f8785" },
];

/** Every record at its real spot. Records at one address share a dot, and a bigger dot means more of them. */
export default function BlockRadar({ report, onSelectCategory }: { report: AddressReport; onSelectCategory: (tab: Tab) => void }) {
  const { lat, lng } = report.location;
  const places = useMemo(() => {
    const spots = new Map<string, MapPlace & { count: number; what: Set<string> }>();
    const add = (tab: Tab, at: [number, number] | undefined, name: string, what: string) => {
      if (!at) return;
      const id = `${tab}|${at[0].toFixed(5)},${at[1].toFixed(5)}`;
      const s = spots.get(id) ?? { id, p: at, n: niceAddress(name), c: KINDS.find((k) => k.tab === tab)!.color, count: 0, what: new Set<string>() };
      s.count++;
      s.what.add(what);
      spots.set(id, s);
    };
    report.complaints311.forEach((x) => add("311", x.at, x.address, x.complaintType));
    report.liquorLicenses.forEach((x) => add("liquor", x.at, x.businessName, x.licenseType));
    // Last drawn is on top. Permits go last so the many 311 dots can't bury them when zoomed out.
    report.permits.forEach((x) => add("permits", x.at, x.address, x.jobType));
    return [...spots.values()].map((s) => {
      const k = KINDS.find((x) => s.id.startsWith(x.tab + "|"))!;
      return { id: s.id, p: s.p, n: s.n, c: s.c, size: Math.min(2, 1 + (s.count - 1) * 0.12), t: `${s.count} ${s.count === 1 ? k.one : k.many}: ${[...s.what].slice(0, 3).join(", ")}` };
    });
  }, [report]);
  const me = useMemo(() => [lat, lng] as [number, number], [lat, lng]);
  const pick = useCallback((id: string) => onSelectCategory(id.split("|")[0] as Tab), [onSelectCategory]);

  return (
    <div className="nn-screen space-y-3 p-4">
      <p className="text-[0.8125rem] font-semibold" style={{ color: "var(--c-ink)" }}>What&apos;s around the building</p>
      <CityMap base="/blockwatch" label="Map of permits, complaints and licenses near this address" me={me} places={places} miles={0.07} onSelect={pick} plain />
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs" style={{ color: "var(--c-ink)" }}>
        {KINDS.map((k) => (
          <li key={k.tab} className="flex items-center gap-1.5">
            <i className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: k.color }} /> {k.label}
          </li>
        ))}
      </ul>
    </div>
  );
}
