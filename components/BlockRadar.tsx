"use client";

import { useState } from "react";
import type { AddressReport } from "@/lib/types";

interface BlockRadarProps {
  report: AddressReport;
  onSelectCategory: (tab: "permits" | "311" | "hpd" | "liquor") => void;
}

interface RadarDot {
  id: string;
  label: string;
  sub: string;
  tab: "permits" | "311" | "hpd" | "liquor";
  color: string;
  x: number;
  y: number;
}

export default function BlockRadar({ report, onSelectCategory }: BlockRadarProps) {
  const [hovered, setHovered] = useState<RadarDot | null>(null);

  const dots: RadarDot[] = [];
  const place = (
    items: Array<{ id: string; label: string; sub: string }>,
    tab: RadarDot["tab"],
    color: string,
    baseAngle: number,
    radius: number
  ) => {
    items.slice(0, 6).forEach((item, idx) => {
      const angle = baseAngle + idx * 0.42;
      const r = radius + (idx % 2) * 14;
      dots.push({
        ...item,
        tab,
        color,
        x: 140 + Math.cos(angle) * r,
        y: 140 + Math.sin(angle) * r,
      });
    });
  };

  place(
    report.permits.map((p) => ({
      id: `p-${p.id}`,
      label: p.address,
      sub: p.plainEnglish,
    })),
    "permits",
    "#d97706",
    -Math.PI / 2,
    46
  );
  place(
    report.complaints311.map((c) => ({
      id: `c-${c.id}`,
      label: c.complaintType,
      sub: c.descriptor || c.createdDate,
    })),
    "311",
    "#dc2626",
    0.4,
    72
  );
  place(
    report.hpdViolations.map((v) => ({
      id: `h-${v.id}`,
      label: `Class ${v.classType} HPD`,
      sub: v.description.slice(0, 60),
    })),
    "hpd",
    "#087f5b",
    Math.PI,
    36
  );
  place(
    report.liquorLicenses.map((l) => ({
      id: `l-${l.id}`,
      label: l.businessName,
      sub: l.licenseType,
    })),
    "liquor",
    "#7c3aed",
    Math.PI * 1.4,
    92
  );

  return (
    <div className="dk-card p-4 space-y-3">
      <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] font-bold uppercase tracking-widest" style={{ color: "var(--c-subtle)" }}>
          250-ft Interactive Block Radar
        </span>
        <span className="font-mono text-[10px]" style={{ color: "var(--c-muted)" }}>
          Click any dot
        </span>
      </div>

      <div className="relative mx-auto w-full max-w-[260px]">
        <svg viewBox="0 0 280 280" className="w-full h-auto">
          <circle cx="140" cy="140" r="115" fill="none" stroke="var(--c-border)" strokeDasharray="4 4" />
          <circle cx="140" cy="140" r="78" fill="none" stroke="var(--c-border)" strokeDasharray="3 3" />
          <circle cx="140" cy="140" r="42" fill="none" stroke="var(--c-border)" />
          <line x1="25" y1="140" x2="255" y2="140" stroke="var(--c-border)" strokeWidth="0.6" />
          <line x1="140" y1="25" x2="140" y2="255" stroke="var(--c-border)" strokeWidth="0.6" />

          {/* Center Building */}
          <circle cx="140" cy="140" r="9" fill="var(--c-ink)" />
          <circle cx="140" cy="140" r="4" fill="var(--c-accent)" />

          {dots.map((d) => (
            <g
              key={d.id}
              onMouseEnter={() => setHovered(d)}
              onClick={() => onSelectCategory(d.tab)}
              className="cursor-pointer"
            >
              <circle
                cx={d.x}
                cy={d.y}
                r={hovered?.id === d.id ? 8 : 5.5}
                fill={d.color}
                stroke="var(--c-surface)"
                strokeWidth="1.5"
                style={{ transition: "r 150ms ease" }}
              />
            </g>
          ))}
        </svg>
      </div>

      <div
        className="min-h-[42px] rounded-lg px-3 py-2 text-xs"
        style={{ background: "var(--c-surface-2)", color: "var(--c-ink)" }}
      >
        {hovered ? (
          <>
            <div className="font-semibold">{hovered.label}</div>
            <div className="truncate opacity-80">{hovered.sub}</div>
          </>
        ) : (
          <div className="opacity-75">
            Hover or click a radar dot to inspect permits, 311 noise, HPD, or nightlife.
          </div>
        )}
      </div>
    </div>
  );
}
