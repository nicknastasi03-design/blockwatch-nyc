"use client";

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
  ShieldCheck,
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

const EXAMPLES = [
  "725 Bergen St, Brooklyn, NY",
  "200 Eastern Pkwy, Brooklyn, NY",
  "30 Rockefeller Plaza, New York, NY",
  "1 Hanson Pl, Brooklyn, NY",
];

type TabKey = "permits" | "311" | "hpd" | "liquor";

const RISK_STYLE: Record<
  AddressReport["riskLevel"],
  { ring: string; chip: string; label: string }
> = {
  Low: {
    ring: "#34d399",
    chip: "border-emerald-500/40 bg-emerald-500/10 text-emerald-300",
    label: "Low disruption",
  },
  Moderate: {
    ring: "#fde047",
    chip: "border-yellow-400/40 bg-yellow-400/10 text-yellow-200",
    label: "Moderate disruption",
  },
  Elevated: {
    ring: "#fbbf24",
    chip: "border-amber-400/40 bg-amber-400/10 text-amber-300",
    label: "Elevated disruption",
  },
  High: {
    ring: "#fb7185",
    chip: "border-rose-500/40 bg-rose-500/10 text-rose-300",
    label: "High disruption",
  },
};

function Logo({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <rect width="64" height="64" rx="14" fill="#fbbf24" />
      <path
        d="M32 12c-8.3 0-15 6.5-15 14.6C17 37.6 32 52 32 52s15-14.4 15-25.4C47 18.5 40.3 12 32 12z"
        fill="#020617"
      />
      <path
        d="m25.5 26.5 5 5 8.5-9"
        fill="none"
        stroke="#fbbf24"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ScoreRing({ score, color }: { score: number; color: string }) {
  const r = 38;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative h-28 w-28 shrink-0" role="img" aria-label={`Block score ${score} out of 100`}>
      <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
        <circle cx="50" cy="50" r={r} fill="none" stroke="#1e293b" strokeWidth="9" />
        <circle
          cx="50"
          cy="50"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="9"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c - (c * score) / 100}
          style={{ transition: "stroke-dashoffset 0.8s ease-out" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-3xl font-bold leading-none text-white">{score}</span>
        <span className="mt-1 text-[10px] uppercase tracking-wider text-slate-500">of 100</span>
      </div>
    </div>
  );
}

export default function Home() {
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
  const resultsRef = useRef<HTMLDivElement>(null);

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
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/autocomplete?text=${encodeURIComponent(trimmed)}`, {
          signal: controller.signal,
        });
        const data = (await res.json()) as { suggestions?: Suggestion[] };
        setSuggestions(data.suggestions || []);
        setShowSuggestions(true);
      } catch {
        /* ignore aborted / failed autocomplete */
      }
    }, 220);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  const runLookup = useCallback(async (addressToLookup: string) => {
    const clean = addressToLookup.trim();
    if (!clean) return;
    skipNextAutocomplete.current = true;
    setQuery(clean);
    setShowSuggestions(false);
    setLoading(true);
    setError(null);
    setWaitlist("idle");

    try {
      const res = await fetch(`/api/report?address=${encodeURIComponent(clean)}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Couldn't look up that address.");
      const r = data as AddressReport;
      setReport(r);
      // Open on the first tab that has something to show.
      setActiveTab(
        r.permits.length ? "permits" : r.complaints311.length ? "311" : r.hpdViolations.length ? "hpd" : r.liquorLicenses.length ? "liquor" : "permits"
      );
      window.history.replaceState(null, "", `?address=${encodeURIComponent(clean)}`);
      setTimeout(() => resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
    } catch (err) {
      setReport(null);
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }, []);

  // Shareable links: /?address=725+Bergen+St
  useEffect(() => {
    const addr = new URLSearchParams(window.location.search).get("address");
    if (addr) runLookup(addr);
  }, [runLookup]);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard unavailable */
    }
  }

  async function joinWaitlist(e: React.FormEvent) {
    e.preventDefault();
    setWaitlist("sending");
    try {
      const res = await fetch("/api/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, address: report?.location.label }),
      });
      setWaitlist(res.ok ? "done" : "error");
    } catch {
      setWaitlist("error");
    }
  }

  const style = report ? RISK_STYLE[report.riskLevel] : null;
  const openHpd = report?.hpdViolations.filter((v) => v.status.toLowerCase() === "open").length ?? 0;

  const tabs: { key: TabKey; label: string; short: string; count: number; icon: typeof Construction }[] = report
    ? [
        { key: "permits", label: "Construction & sheds", short: "Construction", count: report.permits.length, icon: Construction },
        { key: "311", label: "311 complaints", short: "311", count: report.complaints311.length, icon: Volume2 },
        { key: "hpd", label: "Open building violations", short: "Violations", count: openHpd, icon: FileWarning },
        { key: "liquor", label: "Liquor licenses", short: "Nightlife", count: report.liquorLicenses.length, icon: Wine },
      ]
    : [];

  const down = report?.feedStatuses.filter((f) => !f.ok) ?? [];

  return (
    <div className="relative min-h-screen overflow-x-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[520px] bg-[radial-gradient(ellipse_at_top,rgba(251,191,36,0.13),transparent_65%)]"
      />

      <header className="sticky top-0 z-30 border-b border-slate-800/70 bg-slate-950/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3">
          <a href="/" className="flex items-center gap-2.5" aria-label="CheckMyBlock home">
            <Logo />
            <span className="text-[17px] font-semibold tracking-tight text-white">
              CheckMy<span className="text-amber-400">Block</span>
            </span>
          </a>
          <nav className="flex items-center gap-1 text-sm" aria-label="Main">
            <a href="#how" className="hidden rounded-lg px-3 py-1.5 text-slate-400 transition hover:text-white sm:block">
              How it works
            </a>
            <a href="#sources" className="hidden rounded-lg px-3 py-1.5 text-slate-400 transition hover:text-white sm:block">
              Data
            </a>
            <a
              href="https://nycsubway.app"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 text-slate-300 transition hover:border-slate-700 hover:text-white"
            >
              <TrainFront className="h-4 w-4 text-amber-400" />
              NYC Subway
              <ArrowUpRight className="h-3.5 w-3.5 text-slate-500" />
            </a>
          </nav>
        </div>
      </header>

      <main className="relative mx-auto max-w-4xl px-4 pb-24 pt-12 sm:pt-16">
        {/* Hero */}
        <section className="space-y-5">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-slate-800 bg-slate-900/80 px-3 py-1 text-xs text-slate-300">
            <MapPin className="h-3.5 w-3.5 text-amber-400" />
            Free · Official NYC public records · Updated live
          </div>

          <h1 className="max-w-2xl text-4xl font-bold leading-[1.08] tracking-tight text-white sm:text-5xl">
            Check any NYC block <span className="text-amber-400">before you sign.</span>
          </h1>
          <p className="max-w-xl text-base text-slate-400 sm:text-lg">
            See the construction, noise complaints and landlord violations around an apartment — before the
            jackhammers start.
          </p>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              runLookup(query);
            }}
            className="relative pt-2"
            role="search"
          >
            <div className="flex flex-col gap-2 sm:flex-row">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-500" />
                <input
                  type="text"
                  inputMode="search"
                  autoComplete="off"
                  aria-label="NYC street address"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onFocus={() => suggestions.length > 0 && setShowSuggestions(true)}
                  onBlur={() => setTimeout(() => setShowSuggestions(false), 150)}
                  placeholder="Enter an NYC address, e.g. 725 Bergen St, Brooklyn"
                  className="h-14 w-full rounded-2xl border border-slate-700 bg-slate-900 pl-12 pr-4 text-base text-white placeholder-slate-500 shadow-lg shadow-black/20 transition focus:border-amber-400 focus:outline-none focus:ring-4 focus:ring-amber-400/10"
                />
                {showSuggestions && suggestions.length > 0 && (
                  <ul className="absolute left-0 right-0 top-full z-20 mt-2 overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl">
                    {suggestions.map((s) => (
                      <li key={s.label}>
                        <button
                          type="button"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => runLookup(s.label)}
                          className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-sm transition hover:bg-slate-800"
                        >
                          <span className="truncate text-slate-100">{s.label}</span>
                          <span className="shrink-0 text-xs text-slate-500">{s.neighbourhood || s.borough}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <button
                type="submit"
                disabled={loading}
                className="inline-flex h-14 items-center justify-center gap-2 rounded-2xl bg-amber-400 px-8 text-base font-semibold text-slate-950 shadow-lg shadow-amber-400/10 transition hover:bg-amber-300 active:scale-[0.98] disabled:opacity-70"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-5 w-5 animate-spin" />
                    Checking…
                  </>
                ) : (
                  "Check block"
                )}
              </button>
            </div>
          </form>

          <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
            <span className="text-slate-500">Try:</span>
            {EXAMPLES.map((addr) => (
              <button
                key={addr}
                type="button"
                onClick={() => runLookup(addr)}
                className="rounded-full border border-slate-800 bg-slate-900/70 px-3 py-1 text-slate-300 transition hover:border-amber-400/50 hover:text-amber-300"
              >
                {addr.replace(/, (Brooklyn|New York), NY/, "")}
              </button>
            ))}
          </div>
        </section>

        {error && (
          <div
            role="alert"
            className="cmb-fade-up mt-8 flex items-start gap-3 rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-100"
          >
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" />
            {error}
          </div>
        )}

        {loading && !report && (
          <div className="mt-8 space-y-4" aria-busy="true" aria-label="Loading report">
            <div className="h-44 animate-pulse rounded-3xl border border-slate-800 bg-slate-900/60" />
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="h-20 animate-pulse rounded-2xl border border-slate-800 bg-slate-900/60" />
              ))}
            </div>
          </div>
        )}

        {/* Results */}
        {report && style && (
          <section ref={resultsRef} className={`mt-10 scroll-mt-20 space-y-5 ${loading ? "opacity-60" : "cmb-fade-up"}`}>
            <div className="rounded-3xl border border-slate-800 bg-gradient-to-b from-slate-900 to-slate-900/60 p-5 sm:p-7">
              <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                <ScoreRing score={report.riskScore} color={style.ring} />
                <div className="min-w-0 flex-1 space-y-2">
                  <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${style.chip}`}>
                    <ShieldCheck className="h-3.5 w-3.5" />
                    {style.label}
                  </span>
                  <h2 className="text-xl font-bold leading-tight text-white sm:text-2xl">
                    {report.location.label.replace(/, USA$/, "")}
                  </h2>
                  <p className="text-sm text-slate-300 sm:text-base">{report.headline}</p>
                </div>
                <button
                  type="button"
                  onClick={copyLink}
                  className="inline-flex shrink-0 items-center justify-center gap-1.5 self-start rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-medium text-slate-300 transition hover:border-slate-600 hover:text-white"
                >
                  {copied ? <Check className="h-4 w-4 text-emerald-400" /> : <Link2 className="h-4 w-4" />}
                  {copied ? "Link copied" : "Share"}
                </button>
              </div>

              <ul className="mt-5 space-y-2 border-t border-slate-800 pt-5 text-sm text-slate-300">
                {report.highlights.map((h, i) => (
                  <li key={i} className="flex items-start gap-2.5">
                    <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400" />
                    {h}
                  </li>
                ))}
              </ul>
            </div>

            {report.partial && (
              <div className="flex items-start gap-3 rounded-2xl border border-amber-400/25 bg-amber-400/5 p-4 text-sm text-amber-100/90">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                <p>
                  Some city data sources are temporarily unavailable ({down.map((d) => d.name).join(", ")}). This score
                  reflects only the sources that responded —{" "}
                  <button type="button" onClick={() => runLookup(report.location.label)} className="font-medium text-amber-300 underline underline-offset-2">
                    try again
                  </button>
                  .
                </p>
              </div>
            )}

            {/* Stat tiles = tabs */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4" role="tablist" aria-label="Report sections">
              {tabs.map((t) => {
                const Icon = t.icon;
                const active = activeTab === t.key;
                const offline = report.feedStatuses.some(
                  (f) =>
                    !f.ok &&
                    ((t.key === "permits" && /DOB|Scaffold/i.test(f.name)) ||
                      (t.key === "311" && /311/.test(f.name)) ||
                      (t.key === "hpd" && /HPD/.test(f.name)) ||
                      (t.key === "liquor" && /Liquor/.test(f.name)))
                );
                return (
                  <button
                    key={t.key}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveTab(t.key)}
                    className={`rounded-2xl border p-4 text-left transition ${
                      active
                        ? "border-amber-400/60 bg-amber-400/10"
                        : "border-slate-800 bg-slate-900/70 hover:border-slate-700"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <Icon className={`h-4 w-4 ${active ? "text-amber-400" : "text-slate-500"}`} />
                      {offline && <AlertTriangle className="h-3.5 w-3.5 text-amber-400" aria-label="Source unavailable" />}
                    </div>
                    <div className="mt-2 text-2xl font-bold text-white">{offline ? "—" : t.count}</div>
                    <div className="text-xs text-slate-400">{t.short}</div>
                  </button>
                );
              })}
            </div>

            <div className="space-y-3" role="tabpanel">
              <h3 className="px-1 text-sm font-semibold text-slate-200">
                {tabs.find((t) => t.key === activeTab)?.label}
              </h3>

              {activeTab === "permits" &&
                (report.permits.length === 0 ? (
                  <EmptyCard text="No active construction or sidewalk-shed permits found within 250 ft." />
                ) : (
                  report.permits.map((p) => (
                    <Card key={p.id}>
                      <div className="flex items-start justify-between gap-3">
                        <span className="text-sm font-semibold text-white">{p.address}</span>
                        <span className="shrink-0 rounded-md bg-slate-800 px-2 py-0.5 text-[11px] text-amber-300">
                          {p.distanceLabel}
                        </span>
                      </div>
                      <p className="mt-1.5 text-sm text-slate-300">{p.plainEnglish}</p>
                      {p.description && (
                        <p className="mt-1 text-xs italic text-slate-500">&ldquo;{p.description.toLowerCase()}&rdquo;</p>
                      )}
                      <Meta items={[`Status: ${p.status}`, p.issuedDate && `Issued ${p.issuedDate}`, p.expirationDate && `Expires ${p.expirationDate}`]} />
                    </Card>
                  ))
                ))}

              {activeTab === "311" &&
                (report.complaints311.length === 0 ? (
                  <EmptyCard text="No 311 complaints within 250 ft in the last 180 days." />
                ) : (
                  report.complaints311.slice(0, 25).map((c) => (
                    <Card key={c.id}>
                      <div className="flex items-start justify-between gap-3">
                        <span className="text-sm font-semibold text-white">{c.complaintType}</span>
                        <span className="shrink-0 text-xs text-slate-500">{c.createdDate}</span>
                      </div>
                      {c.descriptor && <p className="mt-1.5 text-sm text-slate-300">{c.descriptor}</p>}
                      <Meta items={[c.address, c.status]} />
                    </Card>
                  ))
                ))}

              {activeTab === "311" && report.complaints311.length > 25 && (
                <p className="px-1 text-xs text-slate-500">
                  Showing the latest 25 of {report.complaints311.length} complaints.
                </p>
              )}

              {activeTab === "hpd" &&
                (report.hpdViolations.length === 0 ? (
                  <EmptyCard text="No open HPD housing violations for this building." />
                ) : (
                  report.hpdViolations.map((v) => (
                    <Card key={v.id}>
                      <div className="flex items-start justify-between gap-3">
                        <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-white">
                          <Building2 className="h-4 w-4 text-amber-400" />
                          Class {v.classType} · {v.status}
                        </span>
                        <span className="shrink-0 text-xs text-slate-500">{v.inspectionDate}</span>
                      </div>
                      <p className="mt-1.5 text-sm text-slate-300">{v.description}</p>
                    </Card>
                  ))
                ))}

              {activeTab === "liquor" &&
                (report.liquorLicenses.length === 0 ? (
                  <EmptyCard text="No active liquor-licensed venues found on this street in the state database." />
                ) : (
                  report.liquorLicenses.map((l) => (
                    <Card key={l.id}>
                      <div className="flex items-start justify-between gap-3">
                        <span className="text-sm font-semibold text-white">{l.businessName}</span>
                        <span className="shrink-0 rounded-md bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300">
                          {l.licenseType}
                        </span>
                      </div>
                      <Meta items={[l.address, l.expirationDate && `Expires ${l.expirationDate}`]} />
                    </Card>
                  ))
                ))}
            </div>

            {/* Alerts waitlist */}
            <div className="rounded-3xl border border-amber-400/25 bg-gradient-to-br from-amber-400/10 via-slate-900 to-slate-900 p-5 sm:p-6">
              <div className="flex items-start gap-3">
                <Bell className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
                <div className="flex-1 space-y-3">
                  <div>
                    <h3 className="font-semibold text-white">Get alerts for this block</h3>
                    <p className="mt-1 text-sm text-slate-300">
                      We&apos;re building email alerts for new demolition permits, scaffolding and noise spikes near{" "}
                      <span className="font-medium text-white">{report.location.label.split(",")[0]}</span>. Join the
                      waitlist and you&apos;ll be first to know.
                    </p>
                  </div>
                  {waitlist === "done" ? (
                    <p className="flex items-center gap-2 text-sm font-medium text-emerald-300">
                      <CheckCircle2 className="h-4 w-4" /> You&apos;re on the list — we&apos;ll email you when alerts launch.
                    </p>
                  ) : (
                    <form onSubmit={joinWaitlist} className="flex flex-col gap-2 sm:flex-row">
                      <input
                        type="email"
                        required
                        aria-label="Email address"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="h-11 flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3.5 text-sm text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={waitlist === "sending"}
                        className="h-11 rounded-xl bg-amber-400 px-5 text-sm font-semibold text-slate-950 transition hover:bg-amber-300 disabled:opacity-70"
                      >
                        {waitlist === "sending" ? "Joining…" : "Join waitlist"}
                      </button>
                    </form>
                  )}
                  {waitlist === "error" && (
                    <p className="text-xs text-rose-300">Couldn&apos;t save that — please try again.</p>
                  )}
                </div>
              </div>
            </div>
          </section>
        )}

        {/* How it works */}
        {!report && (
          <section id="how" className="mt-20 scroll-mt-24">
            <h2 className="text-2xl font-bold tracking-tight text-white">How it works</h2>
            <div className="mt-6 grid gap-4 sm:grid-cols-3">
              {[
                { n: "1", t: "Enter an address", d: "Any apartment, building or street address in the five boroughs." },
                { n: "2", t: "We scan city records", d: "Permits, sheds, 311, building violations and liquor licenses within 250 ft." },
                { n: "3", t: "Get a plain-English score", d: "A 0–100 block score and a clear list of what to ask before you sign." },
              ].map((s) => (
                <div key={s.n} className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-400/15 text-sm font-bold text-amber-300">
                    {s.n}
                  </div>
                  <h3 className="mt-3 font-semibold text-white">{s.t}</h3>
                  <p className="mt-1 text-sm text-slate-400">{s.d}</p>
                </div>
              ))}
            </div>
          </section>
        )}

        <section id="sources" className="mt-16 scroll-mt-24">
          <h2 className="text-2xl font-bold tracking-tight text-white">Where the data comes from</h2>
          <p className="mt-2 max-w-2xl text-sm text-slate-400">
            Every result comes straight from official public data — no scraping and no user reviews.
          </p>
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            {[
              ["NYC Dept. of Buildings", "Approved construction permits and sidewalk sheds"],
              ["NYC 311", "Noise, construction and quality-of-life complaints (last 180 days)"],
              ["NYC HPD", "Housing maintenance code violations by building"],
              ["NY State Liquor Authority", "Active bar, restaurant and liquor-store licenses"],
            ].map(([t, d]) => (
              <div key={t} className="flex items-start gap-3 rounded-2xl border border-slate-800 bg-slate-900/50 p-4">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                <div>
                  <div className="text-sm font-semibold text-white">{t}</div>
                  <div className="text-sm text-slate-400">{d}</div>
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-800/80">
        <div className="mx-auto flex max-w-4xl flex-col gap-3 px-4 py-8 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <Logo className="h-5 w-5" />
            <span>© 2026 CheckMyBlock · Made in Brooklyn</span>
          </div>
          <p className="max-w-md">
            Based on NYC Open Data, which can lag or contain errors. For information only — not legal or real-estate
            advice. Always visit in person.
          </p>
        </div>
      </footer>
    </div>
  );
}

function Card({ children }: { children: React.ReactNode }) {
  return <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">{children}</div>;
}

function Meta({ items }: { items: Array<string | false | undefined> }) {
  const list = items.filter(Boolean) as string[];
  if (!list.length) return null;
  return <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">{list.map((i) => <span key={i}>{i}</span>)}</div>;
}

function EmptyCard({ text }: { text: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/30 p-8 text-center text-sm text-slate-400">
      {text}
    </div>
  );
}
