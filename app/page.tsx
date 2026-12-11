"use client";

import { BASE } from "@/lib/base";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  Bell,
  Building2,
  Check,
  CheckCircle2,
  Construction,
  FileWarning,
  Link2,
  Loader2,
  MapPin,
  Search,
  TrainFront,
  Volume2,
  Wine,
} from "lucide-react";
import type { AddressReport } from "@/lib/types";
import BlockRadar from "@/components/BlockRadar";
import MotionShell from "@/components/MotionShell";

interface Suggestion {
  label: string;
  borough: string;
  neighbourhood: string;
  postalcode: string;
}

type ThemeId = "drevic" | "blueprint" | "ink" | "clay";

const THEMES: { id: ThemeId; name: string; swatch: string }[] = [
  { id: "drevic", name: "Paper", swatch: "#087f5b" },
  { id: "blueprint", name: "Blueprint", swatch: "#1557a0" },
  { id: "ink", name: "Ink", swatch: "#ffcf4a" },
  { id: "clay", name: "Clay", swatch: "#b45309" },
];

const EXAMPLES = [
  "725 Bergen St, Brooklyn, NY",
  "600 Washington Ave, Brooklyn, NY",
  "200 Eastern Pkwy, Brooklyn, NY",
  "1 Hanson Pl, Brooklyn, NY",
];

type TabKey = "permits" | "311" | "hpd" | "liquor";

const RISK_STYLE: Record<
  AddressReport["riskLevel"],
  { ring: string; label: string }
> = {
  Low: { ring: "#087f5b", label: "Low Disruption" },
  Moderate: { ring: "#ca8a04", label: "Moderate Disruption" },
  Elevated: { ring: "#d97706", label: "Elevated Disruption" },
  High: { ring: "#dc2626", label: "High Disruption" },
};

function ScoreRing({ score, color }: { score: number; color: string }) {
  const r = 38;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative h-24 w-24 shrink-0" role="img" aria-label={`Block score ${score} out of 100`}>
      <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
        <circle cx="50" cy="50" r={r} fill="none" stroke="var(--c-ring-track)" strokeWidth="8" />
        <circle
          cx="50"
          cy="50"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c - (c * score) / 100}
          style={{ transition: "stroke-dashoffset 0.7s cubic-bezier(0.22, 1, 0.36, 1)" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center tabular-nums">
        <span className="text-2xl font-bold leading-none">{score}</span>
        <span className="mt-0.5 text-[10px] font-medium uppercase tracking-wider" style={{ color: "var(--c-subtle)" }}>
          / 100
        </span>
      </div>
    </div>
  );
}

export default function Home() {
  const [theme, setTheme] = useState<ThemeId>("drevic");
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<AddressReport | null>(null);
  const [activeTab, setActiveTab] = useState<TabKey>("permits");
  const [email, setEmail] = useState("");
  const [waitlist, setWaitlist] = useState<"idle" | "sending" | "done" | "error">("idle");
  const [copied, setCopied] = useState(false);

  const skipNextAutocomplete = useRef(false);
  const lookupAbortRef = useRef<AbortController | null>(null);
  const resultsRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const saved = localStorage.getItem("cmb-drevic-theme") as ThemeId | null;
    if (saved && THEMES.some((t) => t.id === saved)) {
      document.documentElement.setAttribute("data-theme", saved);
      const t = setTimeout(() => setTheme(saved), 0);
      return () => clearTimeout(t);
    }
    document.documentElement.setAttribute("data-theme", "drevic");
  }, []);

  function selectTheme(next: ThemeId) {
    setTheme(next);
    document.documentElement.setAttribute("data-theme", next);
    localStorage.setItem("cmb-drevic-theme", next);
  }

  useEffect(() => {
    if (skipNextAutocomplete.current) {
      skipNextAutocomplete.current = false;
      return;
    }
    const trimmed = query.trim();
    if (trimmed.length < 3) {
      const t = setTimeout(() => setSuggestions([]), 0);
      return () => clearTimeout(t);
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`${BASE}/api/autocomplete?text=${encodeURIComponent(trimmed)}`, {
          signal: controller.signal,
        });
        const data = (await res.json()) as { suggestions?: Suggestion[] };
        setSuggestions(data.suggestions || []);
        setShowSuggestions(true);
      } catch {
        /* ignore aborted */
      }
    }, 200);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  const runLookup = useCallback(async (addressToLookup: string) => {
    const clean = addressToLookup.trim();
    if (!clean) return;
    lookupAbortRef.current?.abort();
    const controller = new AbortController();
    lookupAbortRef.current = controller;

    skipNextAutocomplete.current = true;
    setQuery(clean);
    setShowSuggestions(false);
    setLoading(true);
    setError(null);
    setWaitlist("idle");

    try {
      const res = await fetch(`${BASE}/api/report?address=${encodeURIComponent(clean)}`, {
        signal: controller.signal,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Couldn't look up that address.");
      const r = data as AddressReport;
      setReport(r);
      setActiveTab(
        r.permits.length
          ? "permits"
          : r.complaints311.length
          ? "311"
          : r.hpdViolations.length
          ? "hpd"
          : r.liquorLicenses.length
          ? "liquor"
          : "permits"
      );
      window.history.replaceState(null, "", `?address=${encodeURIComponent(clean)}`);
      setTimeout(() => resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      setReport(null);
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      if (lookupAbortRef.current === controller) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const addr = new URLSearchParams(window.location.search).get("address");
    if (!addr) return;
    const t = setTimeout(() => runLookup(addr), 0);
    return () => clearTimeout(t);
  }, [runLookup]);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* ignore */
    }
  }

  async function joinWaitlist(e: React.FormEvent) {
    e.preventDefault();
    setWaitlist("sending");
    try {
      const res = await fetch(`${BASE}/api/waitlist`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, address: report?.location.label }),
      });
      setWaitlist(res.ok ? "done" : "error");
    } catch {
      setWaitlist("error");
    }
  }

  const riskStyle = report ? RISK_STYLE[report.riskLevel] : null;
  const openHpd =
    report?.hpdViolations.filter((v) => v.status.toLowerCase() === "open").length ?? 0;

  const tabs: {
    key: TabKey;
    label: string;
    count: number;
    icon: typeof Construction;
  }[] = report
    ? [
        { key: "permits", label: "Permits & Sheds", count: report.permits.length, icon: Construction },
        { key: "311", label: "311 Complaints", count: report.complaints311.length, icon: Volume2 },
        { key: "hpd", label: "Open Violations", count: openHpd, icon: FileWarning },
        { key: "liquor", label: "Liquor Licenses", count: report.liquorLicenses.length, icon: Wine },
      ]
    : [];

  return (
    <div className="min-h-screen overflow-x-hidden">
      <MotionShell />
      {/* Editorial Top Bar */}
      <header
        className="sticky top-0 z-40 border-b"
        style={{ background: "var(--c-surface)", borderColor: "var(--c-border)" }}
      >
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-6">
            <Link href="/" className="flex items-baseline gap-2">
              <span className="dk-display text-xl font-bold tracking-tight">CheckMyBlock</span>
              <span
                className="font-mono text-[11px] uppercase tracking-widest"
                style={{ color: "var(--c-accent)" }}
              >
                NYC
              </span>
            </Link>

            <nav className="hidden items-center gap-4 text-xs font-medium md:flex" style={{ color: "var(--c-muted)" }}>
              <a
                href={`https://rent.checkmyblock.me${report ? `?address=${encodeURIComponent(report.location.label)}` : ""}`}
                className="hover:underline"
              >
                RentCheck
              </a>
              <a
                href={`https://landlord.checkmyblock.me${report ? `?address=${encodeURIComponent(report.location.label)}` : ""}`}
                className="hover:underline"
              >
                LandlordCheck
              </a>
              <a
                href={`https://park.checkmyblock.me${report ? `?address=${encodeURIComponent(report.location.label)}` : ""}`}
                className="hover:underline"
              >
                ParkWatch
              </a>
              <span style={{ color: "var(--c-border)" }}>|</span>
              <a
                href="https://nycsubway.app"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-semibold hover:underline"
                style={{ color: "var(--c-ink)" }}
              >
                <TrainFront className="h-3.5 w-3.5" style={{ color: "var(--c-accent)" }} />
                nycsubway.app
                <ArrowUpRight className="h-3 w-3 opacity-60" />
              </a>
            </nav>
          </div>

          {/* Drevic Theme Switcher */}
          <div
            className="dk-pill flex items-center gap-1 border p-1"
            style={{ borderColor: "var(--c-border)", background: "var(--c-bg)" }}
          >
            {THEMES.map((t) => {
              const active = theme === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => selectTheme(t.id)}
                  className="dk-pill flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold transition"
                  style={{
                    background: active ? "var(--c-surface)" : "transparent",
                    color: active ? "var(--c-ink)" : "var(--c-muted)",
                    border: active ? "1px solid var(--c-border)" : "1px solid transparent",
                  }}
                >
                  <span className="h-2 w-2 rounded-full" style={{ background: t.swatch }} />
                  <span className="hidden sm:inline">{t.name}</span>
                </button>
              );
            })}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-24 pt-10 sm:px-6 sm:pt-14">
        {/* Left-Aligned Editorial Masthead + Search */}
        <section
          className="grid gap-8 border-b pb-10 lg:grid-cols-[1.15fr_0.85fr] lg:items-end"
          style={{ borderColor: "var(--c-border)" }}
        >
          <div className="space-y-4">
            <div
              className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em]"
              style={{ color: "var(--c-accent)" }}
            >
              NYC Pre-Lease &amp; Block Intelligence
            </div>
            <h1 data-reveal-text className="dk-display text-4xl font-semibold sm:text-6xl">
              <span className="line-mask">
                <span className="reveal-item">Inspect any NYC block</span>
              </span>
              <span className="line-mask">
                <span className="reveal-item">before you sign a lease.</span>
              </span>
            </h1>
            <p className="max-w-xl text-base leading-relaxed" style={{ color: "var(--c-muted)" }}>
              Pulls live records within 250 ft of any street address—DOB construction permits,
              sidewalk sheds, 311 noise complaints, HPD violations, and liquor licenses.
            </p>
          </div>

          <div className="space-y-3">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                runLookup(query);
              }}
              className="relative"
            >
              <div
                className="dk-card flex items-center gap-2 p-1.5"
                style={{ boxShadow: "0 6px 24px rgba(0,0,0,0.06)" }}
              >
                <Search className="ml-2.5 h-4 w-4 shrink-0" style={{ color: "var(--c-subtle)" }} />
                <input
                  ref={inputRef}
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onFocus={() => suggestions.length > 0 && setShowSuggestions(true)}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") setShowSuggestions(false);
                  }}
                  role="combobox"
                  aria-label="Search NYC street address"
                  aria-controls="address-suggestions"
                  aria-expanded={showSuggestions && suggestions.length > 0}
                  placeholder="Enter NYC address (e.g. 725 Bergen St, Brooklyn)..."
                  className="w-full bg-transparent py-2.5 text-sm outline-none"
                  style={{ color: "var(--c-ink)" }}
                />
                <button
                  type="submit"
                  disabled={loading}
                  data-magnetic="0.28"
                  className="dk-pill shrink-0 px-4 py-2.5 text-xs font-bold uppercase tracking-wider transition hover:opacity-90 disabled:opacity-60"
                  style={{ background: "var(--c-accent)", color: "var(--c-accent-ink)" }}
                >
                  {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Inspect"}
                </button>
              </div>

              {showSuggestions && suggestions.length > 0 && (
                <ul className="dk-card absolute left-0 right-0 top-full z-30 mt-1.5 overflow-hidden py-1 shadow-xl">
                  {suggestions.map((s) => (
                    <li key={s.label}>
                      <button
                        type="button"
                        onClick={() => runLookup(s.label)}
                        className="flex w-full items-center justify-between px-4 py-2 text-left text-sm transition hover:bg-[var(--c-surface-2)]"
                      >
                        <span className="flex items-center gap-2 font-medium">
                          <MapPin className="h-3.5 w-3.5 shrink-0" style={{ color: "var(--c-accent)" }} />
                          {s.label}
                        </span>
                        <span className="text-xs" style={{ color: "var(--c-subtle)" }}>
                          {s.neighbourhood || s.borough}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </form>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-mono text-[10px] uppercase tracking-wider" style={{ color: "var(--c-subtle)" }}>
                Presets:
              </span>
              {EXAMPLES.map((addr) => (
                <button
                  key={addr}
                  type="button"
                  onClick={() => runLookup(addr)}
                  className="dk-pill border px-2.5 py-1 text-xs font-medium transition hover:bg-[var(--c-surface-2)]"
                  style={{ borderColor: "var(--c-border)", color: "var(--c-muted)" }}
                >
                  {addr.replace(", New York, NY", "").replace(", Brooklyn, NY", " · BK")}
                </button>
              ))}
            </div>
          </div>
        </section>

        {error && (
          <div className="dk-card mt-6 flex items-center gap-2.5 border-rose-500/50 p-4 text-sm text-rose-600">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            {error}
          </div>
        )}

        {/* Two-Column Inspection Ledger */}
        {report && riskStyle && (
          <section ref={resultsRef} className="mt-10 grid gap-8 lg:grid-cols-[320px_1fr]">
            {/* Left Sidebar: Score, Radar & Summary */}
            <aside className="space-y-4">
              <BlockRadar report={report} onSelectCategory={(tab) => setActiveTab(tab)} />
              <div className="dk-card p-5 space-y-4">
                <div className="flex items-center justify-between gap-2 border-b pb-3" style={{ borderColor: "var(--c-border)" }}>
                  <span className="font-mono text-[11px] uppercase tracking-wider" style={{ color: "var(--c-subtle)" }}>
                    {report.location.bin ? `BIN ${report.location.bin}` : "NYC Block"}
                  </span>
                  <button
                    type="button"
                    onClick={copyLink}
                    className="inline-flex items-center gap-1 text-xs font-semibold hover:underline"
                    style={{ color: "var(--c-accent)" }}
                  >
                    {copied ? <Check className="h-3.5 w-3.5" /> : <Link2 className="h-3.5 w-3.5" />}
                    {copied ? "Copied" : "Share"}
                  </button>
                </div>

                <div className="flex items-center gap-4">
                  <ScoreRing score={report.riskScore} color={riskStyle.ring} />
                  <div>
                    <div className="font-mono text-[11px] font-bold uppercase tracking-wider" style={{ color: riskStyle.ring }}>
                      {riskStyle.label}
                    </div>
                    <h2 className="dk-display mt-1 text-xl font-semibold">
                      {report.location.label.split(",")[0]}
                    </h2>
                    <div className="text-xs" style={{ color: "var(--c-muted)" }}>
                      {report.location.borough} {report.location.postalcode}
                    </div>
                  </div>
                </div>

                <p className="text-sm leading-relaxed" style={{ color: "var(--c-muted)" }}>
                  {report.headline}
                </p>

                <ul className="space-y-1.5 border-t pt-3 text-xs" style={{ borderColor: "var(--c-border)", color: "var(--c-muted)" }}>
                  {report.highlights.map((h, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: "var(--c-accent)" }} />
                      {h}
                    </li>
                  ))}
                </ul>

                <div className="flex flex-wrap gap-1.5 border-t pt-3" style={{ borderColor: "var(--c-border)" }}>
                  {report.feedStatuses.map((f) => (
                    <span
                      key={f.name}
                      className="inline-flex items-center gap-1 text-[11px]"
                      style={{ color: f.ok ? "var(--c-muted)" : "#d97706" }}
                    >
                      {f.ok ? (
                        <CheckCircle2 className="h-3 w-3" style={{ color: "var(--c-accent)" }} />
                      ) : (
                        <AlertTriangle className="h-3 w-3 text-amber-500" />
                      )}
                      {f.name}: {f.ok ? f.count : "Offline"}
                    </span>
                  ))}
                </div>
              </div>

              {/* Block Alerts Box */}
              <div className="dk-card p-5 space-y-3" style={{ background: "var(--c-surface-2)" }}>
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider">
                  <Bell className="h-3.5 w-3.5" style={{ color: "var(--c-accent)" }} />
                  Block Watch Alerts ($4/mo)
                </div>
                <p className="text-xs leading-relaxed" style={{ color: "var(--c-muted)" }}>
                  Get notified whenever a new demolition, sidewalk shed, or 311 noise spike hits within 250 ft.
                </p>
                <form onSubmit={joinWaitlist} className="space-y-2">
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="dk-pill w-full border px-3 py-2 text-xs outline-none"
                    style={{ background: "var(--c-surface)", borderColor: "var(--c-border)" }}
                  />
                  <button
                    type="submit"
                    disabled={waitlist === "sending"}
                    className="dk-pill w-full py-2 text-xs font-bold uppercase tracking-wider"
                    style={{ background: "var(--c-accent)", color: "var(--c-accent-ink)" }}
                  >
                    {waitlist === "done" ? "Joined Waitlist" : waitlist === "sending" ? "Saving..." : "Notify Me"}
                  </button>
                </form>
              </div>
            </aside>

            {/* Right Column: Tabbed Inspection Ledger */}
            <div className="space-y-4" aria-live="polite" aria-busy={loading}>
              <div
                role="tablist"
                aria-label="Inspection categories"
                className="flex flex-wrap gap-2 border-b pb-3"
                style={{ borderColor: "var(--c-border)" }}
              >
                {tabs.map((t) => {
                  const Icon = t.icon;
                  const active = activeTab === t.key;
                  return (
                    <button
                      key={t.key}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setActiveTab(t.key)}
                      className="dk-pill inline-flex items-center gap-1.5 border px-3.5 py-2 text-xs font-semibold transition"
                      style={{
                        background: active ? "var(--c-ink)" : "var(--c-surface)",
                        color: active ? "var(--c-bg)" : "var(--c-muted)",
                        borderColor: active ? "var(--c-ink)" : "var(--c-border)",
                      }}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      {t.label} ({t.count})
                    </button>
                  );
                })}
              </div>

              <div className="dk-card divide-y overflow-hidden" style={{ borderColor: "var(--c-border)" }}>
                {activeTab === "permits" &&
                  (report.permits.length === 0 ? (
                    <EmptyRow text="No active DOB or sidewalk shed permits returned within 250 ft." />
                  ) : (
                    report.permits.map((p) => (
                      <div key={p.id} className="p-4 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold">{p.address}</span>
                          <span
                            className="font-mono text-[11px] font-semibold"
                            style={{ color: "var(--c-accent)" }}
                          >
                            {p.distanceLabel}
                          </span>
                        </div>
                        <p className="text-sm" style={{ color: "var(--c-muted)" }}>
                          {p.plainEnglish}
                        </p>
                        <div className="flex flex-wrap gap-3 font-mono text-[11px]" style={{ color: "var(--c-subtle)" }}>
                          <span>Status: {p.status}</span>
                          {p.issuedDate && <span>Issued: {p.issuedDate}</span>}
                          {p.expirationDate && <span>Expires: {p.expirationDate}</span>}
                        </div>
                      </div>
                    ))
                  ))}

                {activeTab === "311" &&
                  (report.complaints311.length === 0 ? (
                    <EmptyRow text="No 311 complaints returned within 250 ft in the last 180 days." />
                  ) : (
                    report.complaints311.map((c) => (
                      <div key={c.id} className="p-4 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold">{c.complaintType}</span>
                          <span className="font-mono text-[11px]" style={{ color: "var(--c-subtle)" }}>
                            {c.createdDate}
                          </span>
                        </div>
                        {c.descriptor && (
                          <p className="text-sm" style={{ color: "var(--c-muted)" }}>
                            {c.descriptor}
                          </p>
                        )}
                        <div className="font-mono text-[11px]" style={{ color: "var(--c-subtle)" }}>
                          {c.address} · {c.status}
                        </div>
                      </div>
                    ))
                  ))}

                {activeTab === "hpd" &&
                  (report.hpdViolations.length === 0 ? (
                    <EmptyRow text="No HPD housing violations returned for this building." />
                  ) : (
                    report.hpdViolations.map((v) => (
                      <div key={v.id} className="p-4 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-sm font-semibold">
                            <Building2 className="h-4 w-4" style={{ color: "var(--c-accent)" }} />
                            Class {v.classType} · {v.status}
                          </span>
                          <span className="font-mono text-[11px]" style={{ color: "var(--c-subtle)" }}>
                            {v.inspectionDate}
                          </span>
                        </div>
                        <p className="text-sm" style={{ color: "var(--c-muted)" }}>
                          {v.description}
                        </p>
                      </div>
                    ))
                  ))}

                {activeTab === "liquor" &&
                  (report.liquorLicenses.length === 0 ? (
                    <EmptyRow text="No active NY State Liquor Authority licenses matched nearby." />
                  ) : (
                    report.liquorLicenses.map((l) => (
                      <div key={l.id} className="p-4 flex items-center justify-between gap-2">
                        <div>
                          <div className="text-sm font-semibold">{l.businessName}</div>
                          <div className="text-xs" style={{ color: "var(--c-subtle)" }}>
                            {l.address}
                          </div>
                        </div>
                        <span className="font-mono text-[11px]" style={{ color: "var(--c-muted)" }}>
                          {l.licenseType}
                        </span>
                      </div>
                    ))
                  ))}
              </div>
            </div>
          </section>
        )}

        {/* Sister Tools Matrix (teenage.engineering hairline grid + linear spotlight) */}
        <section className="mt-14 border-t pt-8" style={{ borderColor: "var(--c-border)" }}>
          <div className="font-mono text-[11px] font-semibold uppercase tracking-widest" style={{ color: "var(--c-subtle)" }}>
            CheckMyBlock Suite
          </div>
          <div
            className="mt-4 grid border-t border-l sm:grid-cols-3"
            style={{ borderColor: "var(--c-border)" }}
          >
            {[
              {
                name: "RentCheck",
                href: "https://rent.checkmyblock.me",
                desc: "Check PLUTO year built & unit count to see if an apartment should be rent-stabilized.",
              },
              {
                name: "LandlordCheck",
                href: "https://landlord.checkmyblock.me",
                desc: "Look up HPD housing-court litigation and annual bedbug filings by building or LLC.",
              },
              {
                name: "ParkWatch",
                href: "https://park.checkmyblock.me",
                desc: "Check filming no-parking permits, DOT street closures, and ASP status on your block.",
              },
            ].map((tool) => (
              <a
                key={tool.name}
                href={tool.href}
                data-spotlight
                className="border-r border-b p-5 transition hover:bg-[var(--c-surface-2)]"
                style={{ background: "var(--c-surface)", borderColor: "var(--c-border)" }}
              >
                <div className="flex items-center justify-between">
                  <span className="dk-display text-lg font-semibold">{tool.name}</span>
                  <ArrowUpRight className="h-4 w-4" style={{ color: "var(--c-accent)" }} />
                </div>
                <p className="mt-1.5 text-xs leading-relaxed" style={{ color: "var(--c-muted)" }}>
                  {tool.desc}
                </p>
              </a>
            ))}
          </div>
        </section>

        <footer
          className="mt-14 flex flex-wrap items-center justify-between gap-2 border-t pt-6 text-xs"
          style={{ borderColor: "var(--c-border)", color: "var(--c-muted)" }}
        >
          <span>Built by Drevic — Need a custom web app or site?</span>
          <a
            href="https://drevic.com?ref=checkmyblock"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 font-semibold hover:underline"
            style={{ color: "var(--c-accent)" }}
          >
            drevic.com
            <ArrowUpRight className="h-3.5 w-3.5" />
          </a>
        </footer>
      </main>
    </div>
  );
}

function EmptyRow({ text }: { text: string }) {
  return (
    <div className="p-8 text-center text-sm" style={{ color: "var(--c-muted)" }}>
      {text}
    </div>
  );
}
