"use client";

import { BASE } from "@/lib/base";
import { steadyFetch } from "@/lib/load";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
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
  Volume2,
  Wine,
} from "lucide-react";
import { NO_BIN, type AddressReport } from "@/lib/types";
import BlockRadar from "@/components/BlockRadar";
import GetHelp from "@/components/GetHelp";
import MotionShell from "@/components/MotionShell";
import ToolModel, { ToolLcd } from "@/components/ToolModel";
import { nice, niceAddress } from "@/lib/names";

interface Suggestion {
  label: string;
  borough: string;
  neighbourhood: string;
  postalcode: string;
}

const EXAMPLES = [
  "725 Bergen St, Brooklyn, NY",
  "620 Washington Ave, Brooklyn, NY",
  "200 Eastern Pkwy, Brooklyn, NY",
  "1 Hanson Pl, Brooklyn, NY",
];

type TabKey = "permits" | "311" | "hpd" | "liquor";

const DIDNT_LOAD = "City records didn't load. Try again.";

// The ring is always mint. The words beside it say how much disruption there is.
const RISK_LABEL: Record<AddressReport["riskLevel"], string> = {
  Low: "Low disruption",
  Moderate: "Moderate disruption",
  Elevated: "Elevated disruption",
  High: "High disruption",
};

function ScoreRing({ score }: { score: number }) {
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
          stroke="var(--c-mint)"
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c - (c * score) / 100}
          style={{ transition: "stroke-dashoffset 0.7s cubic-bezier(0.22, 1, 0.36, 1)" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center tabular-nums">
        <span className="text-2xl font-bold leading-none">{score}</span>
        <span className="mt-0.5 text-[0.8125rem] font-medium " style={{ color: "var(--c-subtle)" }}>
          / 100
        </span>
      </div>
    </div>
  );
}

// The waitlist route only logs emails, so signups would be lost. Turn on once they are saved.
const WAITLIST_OPEN: boolean = false;

export default function Tool({ children }: { children?: ReactNode }) {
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
    lookupAbortRef.current?.abort();
    if (!clean) {
      setReport(null);
      setLoading(false);
      setShowSuggestions(false);
      setError("Type a building number and street, like 725 Bergen St, Brooklyn.");
      return;
    }
    const controller = new AbortController();
    lookupAbortRef.current = controller;

    skipNextAutocomplete.current = true;
    setQuery(clean);
    setShowSuggestions(false);
    setLoading(true);
    setError(null);
    setWaitlist("idle");

    try {
      const res = await steadyFetch(`${BASE}/api/report?address=${encodeURIComponent(clean)}`, {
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

  const openHpd =
    report?.hpdViolations.filter((v) => v.status.toLowerCase() === "open").length ?? 0;

  // A source that didn't answer. An address with no building ID is not a failure: HPD is just not checked.
  const failed = (...feeds: string[]) =>
    !!report?.feedStatuses.some((s) => !s.ok && s.error !== NO_BIN && (!feeds.length || feeds.includes(s.name)));
  const feedFailed = failed();
  const permitsFailed = failed("DOB approved permits", "Scaffolding / sheds");

  const plus = (feed: string, n: number) =>
    !n && failed(feed) ? "n/a" : report?.feedStatuses.find((s) => s.name === feed)?.capped ? `${n}+` : n;

  const tabs: {
    key: TabKey;
    label: string;
    count: number | string;
    icon: typeof Construction;
  }[] = report
    ? [
        { key: "permits", label: "Permits & sheds", count: !report.permits.length && permitsFailed ? "n/a" : plus("DOB approved permits", report.permits.length), icon: Construction },
        { key: "311", label: "311 Complaints", count: plus("311 complaints (180d)", report.complaints311.length), icon: Volume2 },
        { key: "hpd", label: "Open violations", count: plus("HPD building violations", openHpd), icon: FileWarning },
        { key: "liquor", label: "Liquor licenses", count: plus("NY liquor licenses", report.liquorLicenses.length), icon: Wine },
      ]
    : [];

  return (
    <div className="min-h-screen overflow-x-hidden">
      <MotionShell />
      {/* Editorial Top Bar */}

      <main className="mx-auto max-w-5xl px-4 pb-24 pt-10 sm:px-6 sm:pt-14">
        {/* Left-Aligned Editorial Masthead + Search */}
        <section
          className="nn-hero"
        >
          <div className="space-y-4">
            <div
              className="text-[0.8125rem] font-semibold "
              style={{ color: "var(--c-accent)" }}
            >
              From city permit and 311 records
            </div>
            <h1 data-reveal-text className="dk-display text-4xl font-semibold sm:text-5xl">
              <span className="line-mask">
                <span className="reveal-item">Inspect any NYC block</span>
              </span>{" "}
              <span className="line-mask">
                <span className="reveal-item">before you sign a lease.</span>
              </span>
            </h1>
            <p className="max-w-xl text-base leading-relaxed" style={{ color: "var(--c-muted)" }}>
              Type an NYC address to check DOB permits, sidewalk sheds, 311 complaints and liquor
              licenses within about 250 ft, plus open HPD violations in the building, before you sign.
            </p>
          </div>

          <ToolModel slug="blockwatch" />
          <div className="nn-deck">
            {loading ? (
              <ToolLcd value="Checking" note="Enter an address to inspect it" busy />
            ) : !report ? (
              <ToolLcd value="Which block?" note="Enter an address to inspect it" />
            ) : feedFailed ? (
              <ToolLcd label={nice(report.location.label.split(",")[0])} value="Not available" note={DIDNT_LOAD} />
            ) : (
              <ToolLcd label={nice(report.location.label.split(",")[0])} value={`${report.riskScore}/100`} note={`${report.riskLevel} disruption within 250 ft`} />
            )}
            <div className="nn-ctl">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                runLookup(query);
              }}
              className="relative"
            >
              <div
                className="nn-field"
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
                  className="nn-key shrink-0 px-4 text-[0.8125rem] font-semibold disabled:opacity-60"
                >
                  {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Inspect"}
                </button>
              </div>

              {showSuggestions && suggestions.length > 0 && (
                <ul style={{ position: "absolute", color: "var(--c-ink)" }} className="dk-card left-0 right-0 top-full z-30 mt-1.5 overflow-hidden py-1 shadow-xl">
                  {suggestions.map((s) => (
                    <li key={s.label}>
                      <button
                        type="button"
                        onClick={() => runLookup(s.label)}
                        className="flex w-full items-center justify-between px-4 py-2 text-left text-sm transition hover:bg-[var(--c-surface-2)]"
                      >
                        <span className="flex items-center gap-2 font-medium">
                          <MapPin className="h-3.5 w-3.5 shrink-0" style={{ color: "var(--c-accent)" }} />
                          {niceAddress(s.label)}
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
              <span className="text-[0.8125rem] " style={{ color: "var(--c-subtle)" }}>
                Try:
              </span>
              {EXAMPLES.map((addr) => (
                <button
                  key={addr}
                  type="button"
                  onClick={() => runLookup(addr)}
                  className="nn-k"
                >
                  {addr.replace(", New York, NY", "").replace(", Brooklyn, NY", " · BK")}
                </button>
              ))}
            </div>
            </div>
          </div>
        </section>

        {error && (
          <div className="dk-card mt-6 flex items-center gap-2.5 border-[var(--c-bad)] p-4 text-sm text-[var(--c-bad)]">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            {error}
          </div>
        )}

        {/* Two-Column Inspection Ledger */}
        {report && (
          <section ref={resultsRef} className="mt-10 grid gap-8 lg:grid-cols-[320px_1fr]">
            {/* Left Sidebar: Score, Radar & Summary */}
            <aside className="space-y-4">
              <BlockRadar report={report} onSelectCategory={(tab) => setActiveTab(tab)} />
              <div className="nn-sheet p-5 space-y-4">
                <div className="flex items-center justify-between gap-2 border-b pb-3" style={{ borderColor: "var(--c-border)" }}>
                  <span className="text-[0.8125rem] " style={{ color: "var(--c-subtle)" }}>
                    {report.location.bin ? `BIN ${report.location.bin}` : "NYC block"}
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
                  {!feedFailed && <ScoreRing score={report.riskScore} />}
                  <div>
                    <div className="text-[0.8125rem] font-semibold">
                      {feedFailed ? "No score" : RISK_LABEL[report.riskLevel]}
                    </div>
                    <h2 className="dk-display mt-1 text-xl font-semibold">
                      {nice(report.location.label.split(",")[0])}
                    </h2>
                    <div className="text-xs" style={{ color: "var(--c-muted)" }}>
                      {report.location.borough} {report.location.postalcode}
                    </div>
                  </div>
                </div>

                {feedFailed && <p className="text-sm font-semibold text-[var(--c-warn)]">Some city records didn't load, so there is no score. The lists show what did load.</p>}

                <p className="text-sm leading-relaxed" style={{ color: "var(--c-muted)" }}>
                  {feedFailed ? "" : report.headline}
                </p>

                <ul className="space-y-1.5 border-t pt-3 text-xs" style={{ borderColor: "var(--c-border)", color: "var(--c-muted)" }}>
                  {report.highlights.map((h, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: "var(--c-accent)" }} />
                      {h}
                    </li>
                  ))}
                </ul>

                <div className="border-t pt-3 text-sm" style={{ borderColor: "var(--c-border)" }}>
                  <p className="font-semibold">Check this address in</p>
                  <div className="mt-1 flex flex-wrap gap-x-4">
                    {[
                      ["rent", "RentCheck"],
                      ["landlord", "Landlord lookup"],
                      ["park", "ParkWatch"],
                    ].map(([slug, name]) => (
                      <a
                        key={slug}
                        href={`https://nycnow.app/${slug}?address=${encodeURIComponent(report.location.label)}`}
                        className="inline-flex min-h-9 items-center font-medium underline underline-offset-4"
                        style={{ color: "var(--c-accent)" }}
                      >
                        {name}
                      </a>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5 border-t pt-3" style={{ borderColor: "var(--c-border)" }}>
                  {report.feedStatuses.map((f) => (
                    <span
                      key={f.name}
                      className="inline-flex items-center gap-1 text-[0.6875rem]"
                      style={{ color: f.ok ? "var(--c-muted)" : "#c98a1b" }}
                    >
                      {f.ok ? (
                        <CheckCircle2 className="h-3 w-3" style={{ color: "var(--c-accent)" }} />
                      ) : (
                        <AlertTriangle className="h-3 w-3 text-[#c98a1b]" />
                      )}
                      {f.name}: {f.ok ? plus(f.name, f.count) : f.error === NO_BIN ? "Not checked" : "Offline"}
                    </span>
                  ))}
                </div>
              </div>

              {/* Block Alerts Box, off until signups are stored somewhere (see WAITLIST_OPEN) */}
              {WAITLIST_OPEN && (
              <div className="dk-card p-5 space-y-3" style={{ background: "var(--c-surface-2)" }}>
                <div className="flex items-center gap-2 text-[0.8125rem] font-semibold ">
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
                    className="dk-pill w-full py-2 text-[0.8125rem] font-semibold "
                    style={{ background: "var(--c-accent)", color: "var(--c-accent-ink)" }}
                  >
                    {waitlist === "done" ? "Joined waitlist" : waitlist === "sending" ? "Saving..." : "Notify me"}
                  </button>
                </form>
              </div>
              )}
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
                      className="nn-k"
                    >
                      <Icon className="h-3.5 w-3.5" />
                      {t.label} ({t.count})
                    </button>
                  );
                })}
              </div>

              <div className="nn-sheet divide-y overflow-hidden" style={{ borderColor: "var(--c-border)" }}>
                {activeTab === "permits" &&
                  (report.permits.length === 0 ? (
                    <EmptyRow text={permitsFailed ? DIDNT_LOAD : "No active DOB or sidewalk shed permits returned within 250 ft."} />
                  ) : (
                    report.permits.map((p) => (
                      <div key={p.id} className="p-4 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold">{niceAddress(p.address)}</span>
                          <span
                            className="font-mono text-[0.6875rem] font-semibold"
                            style={{ color: "var(--c-accent)" }}
                          >
                            {p.distanceLabel}
                          </span>
                        </div>
                        <p className="text-sm" style={{ color: "var(--c-muted)" }}>
                          {p.plainEnglish}
                        </p>
                        <div className="flex flex-wrap gap-3 font-mono text-[0.6875rem]" style={{ color: "var(--c-subtle)" }}>
                          <span>Status: {p.status}</span>
                          {p.issuedDate && <span>Issued: {p.issuedDate}</span>}
                          {p.expirationDate && <span>Expires: {p.expirationDate}</span>}
                        </div>
                      </div>
                    ))
                  ))}

                {activeTab === "311" &&
                  (report.complaints311.length === 0 ? (
                    <EmptyRow text={failed("311 complaints (180d)") ? DIDNT_LOAD : "No 311 complaints returned within 250 ft in the last 180 days."} />
                  ) : (
                    report.complaints311.map((c) => (
                      <div key={c.id} className="p-4 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold">{c.complaintType}</span>
                          <span className="font-mono text-[0.6875rem]" style={{ color: "var(--c-subtle)" }}>
                            {c.createdDate}
                          </span>
                        </div>
                        {c.descriptor && (
                          <p className="text-sm" style={{ color: "var(--c-muted)" }}>
                            {c.descriptor}
                          </p>
                        )}
                        <div className="font-mono text-[0.6875rem]" style={{ color: "var(--c-subtle)" }}>
                          {niceAddress(c.address)} · {c.status}
                        </div>
                      </div>
                    ))
                  ))}

                {activeTab === "hpd" &&
                  (report.hpdViolations.length === 0 ? (
                    <EmptyRow
                      text={
                        report.feedStatuses.some((f) => f.error === NO_BIN)
                          ? "We could not match this address to a building ID, so HPD violations were not checked."
                          : failed("HPD building violations")
                          ? DIDNT_LOAD
                          : "No open HPD housing violations returned for this building."
                      }
                    />
                  ) : (
                    report.hpdViolations.map((v) => (
                      <div key={v.id} className="p-4 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-sm font-semibold">
                            <Building2 className="h-4 w-4" style={{ color: "var(--c-accent)" }} />
                            Class {v.classType} · {v.status}
                          </span>
                          <span className="font-mono text-[0.6875rem]" style={{ color: "var(--c-subtle)" }}>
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
                    <EmptyRow text={failed("NY liquor licenses") ? DIDNT_LOAD : "No active NY State Liquor Authority licenses matched nearby."} />
                  ) : (
                    report.liquorLicenses.map((l) => (
                      <div key={l.id} className="p-4 flex items-center justify-between gap-2">
                        <div>
                          <div className="text-sm font-semibold">{nice(l.businessName)}</div>
                          <div className="text-xs" style={{ color: "var(--c-subtle)" }}>
                            {niceAddress(l.address)}
                          </div>
                        </div>
                        <span className="font-mono text-[0.6875rem]" style={{ color: "var(--c-muted)" }}>
                          {l.licenseType}
                        </span>
                      </div>
                    ))
                  ))}
              </div>
            </div>
          </section>
        )}

        <GetHelp
          situation={report ? (report.permits.length ? "construction" : report.hpdViolations.length ? "building" : "noise") : undefined}
          why={
            report?.permits.length
              ? "There are building permits near this address. If the work looks unsafe or runs late, start here."
              : report?.hpdViolations.length
                ? "This address has housing violations on record. If you live there, start here."
                : undefined
          }
        />

        {/* Sister Tools Matrix (teenage.engineering hairline grid + linear spotlight) */}
        <section className="mt-14 border-t pt-8" style={{ borderColor: "var(--c-border)" }}>
          <div className="text-[0.8125rem] font-semibold " style={{ color: "var(--c-subtle)" }}>
            CheckMyBlock suite
          </div>
          <div
            className="mt-4 grid gap-x-8 gap-y-2 sm:grid-cols-3"
          >
            {[
              {
                name: "RentCheck",
                href: "https://nycnow.app/rent",
                desc: "Check the year built and unit count to see if an apartment may be rent-stabilized.",
              },
              {
                name: "LandlordCheck",
                href: "https://nycnow.app/landlord",
                desc: "Look up HPD housing-court litigation and annual bedbug filings by building or LLC.",
              },
              {
                name: "ParkWatch",
                href: "https://nycnow.app/park",
                desc: "Check filming no-parking permits, DOT street closures, and ASP status on your block.",
              },
            ].map((tool) => (
              <a
                key={tool.name}
                href={tool.href}
                data-spotlight
                className="nn-sheet block"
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

        {children}


        <footer
          className="mt-14 flex flex-wrap items-center justify-between gap-2 border-t pt-6 text-xs"
          style={{ borderColor: "var(--c-border)", color: "var(--c-muted)" }}
        >
          <span>Built by Drevic. Need a custom web app or site?</span>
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
