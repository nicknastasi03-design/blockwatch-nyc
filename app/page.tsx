"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Bell,
  Building2,
  CheckCircle2,
  Construction,
  FileWarning,
  Loader2,
  MapPin,
  Search,
  ShieldAlert,
  TrainFront,
  Volume2,
  Wine,
} from "lucide-react";
import type { AddressReport } from "@/lib/types";

interface Suggestion {
  label: string;
  borough: string;
  neighbourhood: string;
  postalcode: string;
}

const PROSPECT_HEIGHTS_PRESETS = [
  "600 Washington Ave, Brooklyn, NY",
  "725 Bergen St, Brooklyn, NY",
  "555 Vanderbilt Ave, Brooklyn, NY",
  "240 Flatbush Ave, Brooklyn, NY",
];

type TabKey = "permits" | "311" | "hpd" | "liquor";

export default function Home() {
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<AddressReport | null>(null);
  const [activeTab, setActiveTab] = useState<TabKey>("permits");
  const [alertEmail, setAlertEmail] = useState("");
  const [alertSaved, setAlertSaved] = useState(false);
  const skipNextAutocomplete = useRef(false);

  useEffect(() => {
    if (skipNextAutocomplete.current) {
      skipNextAutocomplete.current = false;
      return;
    }
    const trimmed = query.trim();
    if (trimmed.length < 3) {
      setSuggestions([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/autocomplete?text=${encodeURIComponent(trimmed)}`);
        const data = (await res.json()) as { suggestions?: Suggestion[] };
        setSuggestions(data.suggestions || []);
        setShowSuggestions(true);
      } catch {
        setSuggestions([]);
      }
    }, 220);

    return () => clearTimeout(timer);
  }, [query]);

  async function runLookup(addressToLookup: string) {
    const clean = addressToLookup.trim();
    if (!clean) return;
    skipNextAutocomplete.current = true;
    setQuery(clean);
    setShowSuggestions(false);
    setLoading(true);
    setError(null);
    setAlertSaved(false);

    try {
      const res = await fetch(`/api/report?address=${encodeURIComponent(clean)}`);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to look up address");
      }
      setReport(data as AddressReport);
      setActiveTab("permits");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  function riskColors(level: AddressReport["riskLevel"]) {
    switch (level) {
      case "High":
        return "bg-rose-500/15 text-rose-300 border-rose-500/40";
      case "Elevated":
        return "bg-amber-500/15 text-amber-300 border-amber-500/40";
      case "Moderate":
        return "bg-yellow-500/15 text-yellow-200 border-yellow-500/30";
      default:
        return "bg-emerald-500/15 text-emerald-300 border-emerald-500/40";
    }
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* Top NYC Toolkit Hub Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-slate-950/90 backdrop-blur">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-400 text-slate-950 font-bold">
              BW
            </div>
            <div>
              <span className="font-semibold tracking-tight text-white">BlockWatch</span>
              <span className="ml-1.5 rounded bg-slate-800 px-1.5 py-0.5 text-[11px] font-medium text-amber-300">
                NYC
              </span>
            </div>
          </div>

          <nav className="flex items-center gap-2 text-xs">
            <span className="rounded-full bg-amber-400/15 px-3 py-1 font-medium text-amber-300 border border-amber-400/30">
              Lease &amp; Block Radar
            </span>
            <span
              title="Connect your NYC Subway Analysis app here"
              className="hidden sm:inline-flex items-center gap-1 rounded-full border border-slate-800 bg-slate-900 px-3 py-1 text-slate-400"
            >
              <TrainFront className="h-3.5 w-3.5" />
              Subway Hub (Next)
            </span>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 pb-20 pt-8">
        {/* Hero & Search */}
        <section className="space-y-4">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-slate-800 bg-slate-900/80 px-3 py-1 text-xs text-slate-300">
            <MapPin className="h-3.5 w-3.5 text-amber-400" />
            Live NYC DOB Permits, Scaffolding, 311 Noise, HPD &amp; Liquor Licenses
          </div>

          <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Check any NYC block <span className="text-amber-400">before you sign.</span>
          </h1>
          <p className="max-w-2xl text-sm text-slate-400 sm:text-base">
            Enter an apartment or street address to scan official NYC public records within 250 ft—construction
            permits, sidewalk sheds, 311 noise complaints, landlord violations, and nightlife.
          </p>

          {/* Search Box */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              runLookup(query);
            }}
            className="relative mt-4"
          >
            <div className="flex flex-col gap-2 sm:flex-row">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-3.5 h-5 w-5 text-slate-500" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onFocus={() => suggestions.length > 0 && setShowSuggestions(true)}
                  placeholder="Try 600 Washington Ave, Brooklyn, NY..."
                  className="w-full rounded-xl border border-slate-700 bg-slate-900 py-3 pl-11 pr-4 text-sm text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-400/20"
                />
                {showSuggestions && suggestions.length > 0 && (
                  <ul className="absolute left-0 right-0 top-full z-20 mt-1.5 overflow-hidden rounded-xl border border-slate-700 bg-slate-900 shadow-2xl">
                    {suggestions.map((s) => (
                      <li key={s.label}>
                        <button
                          type="button"
                          onClick={() => runLookup(s.label)}
                          className="flex w-full items-center justify-between px-4 py-2.5 text-left text-sm hover:bg-slate-800"
                        >
                          <span className="text-slate-100">{s.label}</span>
                          <span className="text-xs text-slate-400">
                            {s.neighbourhood || s.borough}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-400 px-6 py-3 text-sm font-semibold text-slate-950 transition hover:bg-amber-300 disabled:opacity-60"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Scanning NYC...
                  </>
                ) : (
                  "Scan Block"
                )}
              </button>
            </div>
          </form>

          {/* Prospect Heights Quick Presets */}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="text-xs font-medium text-slate-500">Prospect Heights presets:</span>
            {PROSPECT_HEIGHTS_PRESETS.map((addr) => (
              <button
                key={addr}
                type="button"
                onClick={() => runLookup(addr)}
                className="rounded-lg border border-slate-800 bg-slate-900/70 px-2.5 py-1 text-xs text-slate-300 transition hover:border-amber-400/50 hover:text-amber-300"
              >
                {addr.replace(", Brooklyn, NY", "")}
              </button>
            ))}
          </div>
        </section>

        {error && (
          <div className="mt-6 flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-200">
            <AlertTriangle className="h-5 w-5 shrink-0 text-rose-400" />
            {error}
          </div>
        )}

        {/* Report Results */}
        {report && (
          <section className="mt-8 space-y-6">
            {/* Risk Score Summary */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5 sm:p-6">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${riskColors(
                        report.riskLevel
                      )}`}
                    >
                      <ShieldAlert className="h-3.5 w-3.5" />
                      {report.riskLevel} Disruption Risk
                    </span>
                    {report.location.bin && (
                      <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-[11px] text-slate-400">
                        BIN {report.location.bin}
                      </span>
                    )}
                  </div>
                  <h2 className="text-xl font-bold text-white">{report.location.label}</h2>
                  <p className="text-sm text-slate-300">{report.headline}</p>
                </div>

                <div className="flex shrink-0 items-center gap-3 rounded-xl border border-slate-800 bg-slate-950 px-4 py-3">
                  <div className="text-right">
                    <div className="text-[11px] uppercase tracking-wider text-slate-500">
                      Block Score
                    </div>
                    <div className="text-2xl font-bold text-white">
                      {report.riskScore}
                      <span className="text-sm font-normal text-slate-500">/100</span>
                    </div>
                  </div>
                </div>
              </div>

              <ul className="mt-4 space-y-1.5 border-t border-slate-800 pt-4 text-sm text-slate-300">
                {report.highlights.map((h, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400" />
                    {h}
                  </li>
                ))}
              </ul>

              {/* Feed Status Pills */}
              <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-800/80 pt-3">
                {report.feedStatuses.map((f) => (
                  <span
                    key={f.name}
                    className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] ${
                      f.ok
                        ? "bg-emerald-500/10 text-emerald-300"
                        : "bg-slate-800 text-slate-400"
                    }`}
                  >
                    {f.ok ? (
                      <CheckCircle2 className="h-3 w-3" />
                    ) : (
                      <AlertTriangle className="h-3 w-3 text-amber-400" />
                    )}
                    {f.name}: {f.ok ? `${f.count} found` : `Offline (${f.error})`}
                  </span>
                ))}
              </div>
            </div>

            {/* Category Tabs */}
            <div className="flex gap-2 overflow-x-auto pb-1">
              {[
                {
                  key: "permits" as TabKey,
                  label: `Permits & Sheds (${report.permits.length})`,
                  icon: Construction,
                },
                {
                  key: "311" as TabKey,
                  label: `311 Complaints (${report.complaints311.length})`,
                  icon: Volume2,
                },
                {
                  key: "hpd" as TabKey,
                  label: `HPD Violations (${report.hpdViolations.length})`,
                  icon: FileWarning,
                },
                {
                  key: "liquor" as TabKey,
                  label: `Liquor Licenses (${report.liquorLicenses.length})`,
                  icon: Wine,
                },
              ].map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setActiveTab(tab.key)}
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-medium transition ${
                      active
                        ? "border-amber-400 bg-amber-400/15 text-amber-300"
                        : "border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Tab Content */}
            <div className="space-y-3">
              {activeTab === "permits" &&
                (report.permits.length === 0 ? (
                  <EmptyCard text="No active DOB or sidewalk shed permits returned within 250 ft." />
                ) : (
                  report.permits.map((p) => (
                    <div
                      key={p.id}
                      className="rounded-xl border border-slate-800 bg-slate-900/70 p-4"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-white">{p.address}</span>
                        <span className="rounded bg-slate-800 px-2 py-0.5 text-[11px] text-amber-300">
                          {p.distanceLabel}
                        </span>
                      </div>
                      <p className="mt-1 text-sm text-slate-300">{p.plainEnglish}</p>
                      <div className="mt-2 flex flex-wrap gap-3 text-xs text-slate-500">
                        <span>Status: {p.status}</span>
                        {p.issuedDate && <span>Issued: {p.issuedDate}</span>}
                        {p.expirationDate && <span>Expires: {p.expirationDate}</span>}
                      </div>
                    </div>
                  ))
                ))}

              {activeTab === "311" &&
                (report.complaints311.length === 0 ? (
                  <EmptyCard text="No 311 complaints returned within 250 ft in the last 180 days." />
                ) : (
                  report.complaints311.map((c) => (
                    <div
                      key={c.id}
                      className="rounded-xl border border-slate-800 bg-slate-900/70 p-4"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-white">
                          {c.complaintType}
                        </span>
                        <span className="text-xs text-slate-500">{c.createdDate}</span>
                      </div>
                      {c.descriptor && (
                        <p className="mt-1 text-sm text-slate-300">{c.descriptor}</p>
                      )}
                      <div className="mt-1 text-xs text-slate-500">
                        {c.address} • {c.status}
                      </div>
                    </div>
                  ))
                ))}

              {activeTab === "hpd" &&
                (report.hpdViolations.length === 0 ? (
                  <EmptyCard text="No HPD housing violations returned for this building." />
                ) : (
                  report.hpdViolations.map((v) => (
                    <div
                      key={v.id}
                      className="rounded-xl border border-slate-800 bg-slate-900/70 p-4"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-white">
                          <Building2 className="h-4 w-4 text-amber-400" />
                          Class {v.classType} Violation ({v.status})
                        </span>
                        <span className="text-xs text-slate-500">{v.inspectionDate}</span>
                      </div>
                      <p className="mt-1 text-sm text-slate-300">{v.description}</p>
                    </div>
                  ))
                ))}

              {activeTab === "liquor" &&
                (report.liquorLicenses.length === 0 ? (
                  <EmptyCard text="No active NY State Liquor Authority licenses matched nearby." />
                ) : (
                  report.liquorLicenses.map((l) => (
                    <div
                      key={l.id}
                      className="rounded-xl border border-slate-800 bg-slate-900/70 p-4"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-white">
                          {l.businessName}
                        </span>
                        <span className="rounded bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300">
                          {l.licenseType}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-400">{l.address}</p>
                    </div>
                  ))
                ))}
            </div>

            {/* Block Watch Alert Subscription Preview */}
            <div className="rounded-2xl border border-amber-400/30 bg-gradient-to-br from-amber-400/10 via-slate-900 to-slate-900 p-5">
              <div className="flex items-start gap-3">
                <Bell className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
                <div className="flex-1 space-y-2">
                  <h3 className="font-semibold text-white">
                    Watch this block ($4/mo) or get a Full Lease Check ($12)
                  </h3>
                  <p className="text-xs text-slate-300">
                    Get instant alerts whenever a new demolition permit, scaffolding shed, 2 AM liquor
                    license, or 311 noise spike hits within 250 ft of{" "}
                    <span className="font-medium text-white">{report.location.label}</span>.
                  </p>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (alertEmail.trim()) setAlertSaved(true);
                    }}
                    className="flex flex-col gap-2 pt-1 sm:flex-row"
                  >
                    <input
                      type="email"
                      required
                      value={alertEmail}
                      onChange={(e) => setAlertEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="rounded-lg bg-amber-400 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-300"
                    >
                      {alertSaved ? "Saved (Demo)" : "Notify Me on Changes"}
                    </button>
                  </form>
                </div>
              </div>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}

function EmptyCard({ text }: { text: string }) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-6 text-center text-sm text-slate-400">
      {text}
    </div>
  );
}
