"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  Bell,
  Building2,
  Check,
  CheckCircle2,
  Command,
  Construction,
  FileWarning,
  Link2,
  Loader2,
  MapPin,
  Palette,
  Search,
  ShieldAlert,
  Sparkles,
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

type ThemeId = "sonoma-dark" | "ventura-light" | "midnight-glass" | "warm-paper";

const THEMES: { id: ThemeId; name: string; swatch: string; ring: string }[] = [
  { id: "sonoma-dark", name: "Sonoma", swatch: "#161a24", ring: "#fbbf24" },
  { id: "ventura-light", name: "Ventura", swatch: "#f2f2f7", ring: "#0071e3" },
  { id: "midnight-glass", name: "Midnight", swatch: "#14122a", ring: "#38bdf8" },
  { id: "warm-paper", name: "Paper", swatch: "#f6f2ea", ring: "#d97706" },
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
  { ring: string; badgeBg: string; badgeText: string; badgeBorder: string; label: string }
> = {
  Low: {
    ring: "#34d399",
    badgeBg: "rgba(16, 185, 129, 0.14)",
    badgeText: "#10b981",
    badgeBorder: "rgba(16, 185, 129, 0.35)",
    label: "Low disruption",
  },
  Moderate: {
    ring: "#eab308",
    badgeBg: "rgba(234, 179, 8, 0.14)",
    badgeText: "#eab308",
    badgeBorder: "rgba(234, 179, 8, 0.35)",
    label: "Moderate disruption",
  },
  Elevated: {
    ring: "#f59e0b",
    badgeBg: "rgba(245, 158, 11, 0.15)",
    badgeText: "#f59e0b",
    badgeBorder: "rgba(245, 158, 11, 0.38)",
    label: "Elevated disruption",
  },
  High: {
    ring: "#f43f5e",
    badgeBg: "rgba(244, 63, 94, 0.15)",
    badgeText: "#f43f5e",
    badgeBorder: "rgba(244, 63, 94, 0.38)",
    label: "High disruption",
  },
};

function Logo({ className = "h-7 w-7" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <rect width="64" height="64" rx="16" fill="var(--cmb-accent)" />
      <path
        d="M32 13c-8 0-14.5 6.2-14.5 14 0 10.6 14.5 24 14.5 24s14.5-13.4 14.5-24c0-7.8-6.5-14-14.5-14z"
        fill="var(--cmb-accent-fg)"
      />
      <path
        d="m25.5 26.5 4.8 4.8 8.2-8.6"
        fill="none"
        stroke="var(--cmb-accent)"
        strokeWidth="4.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ScoreRing({ score, color }: { score: number; color: string }) {
  const r = 40;
  const c = 2 * Math.PI * r;
  return (
    <div
      className="relative h-28 w-28 shrink-0"
      role="img"
      aria-label={`Block score ${score} out of 100`}
    >
      <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
        <circle
          cx="50"
          cy="50"
          r={r}
          fill="none"
          stroke="var(--cmb-ring-track)"
          strokeWidth="8.5"
        />
        <circle
          cx="50"
          cy="50"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="8.5"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c - (c * score) / 100}
          style={{ transition: "stroke-dashoffset 0.8s cubic-bezier(0.16, 1, 0.3, 1)" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-3xl font-bold tracking-tight leading-none">{score}</span>
        <span
          className="mt-1 text-[10px] font-medium uppercase tracking-widest"
          style={{ color: "var(--cmb-text-subtle)" }}
        >
          / 100
        </span>
      </div>
    </div>
  );
}

export default function Home() {
  const [theme, setTheme] = useState<ThemeId>("sonoma-dark");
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
  const inputRef = useRef<HTMLInputElement>(null);

  // Load saved theme
  useEffect(() => {
    const saved = localStorage.getItem("cmb-theme") as ThemeId | null;
    if (saved && THEMES.some((t) => t.id === saved)) {
      setTheme(saved);
      document.documentElement.setAttribute("data-theme", saved);
    } else {
      document.documentElement.setAttribute("data-theme", "sonoma-dark");
    }
  }, []);

  function selectTheme(next: ThemeId) {
    setTheme(next);
    document.documentElement.setAttribute("data-theme", next);
    localStorage.setItem("cmb-theme", next);
  }

  // Cmd+K Spotlight shortcut
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        inputRef.current?.focus();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Live NYC GeoSearch autocomplete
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
        /* ignore aborted requests */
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
      setReport(null);
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }, []);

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

  const riskStyle = report ? RISK_STYLE[report.riskLevel] : null;
  const openHpd =
    report?.hpdViolations.filter((v) => v.status.toLowerCase() === "open").length ?? 0;

  const tabs: {
    key: TabKey;
    label: string;
    short: string;
    count: number;
    icon: typeof Construction;
  }[] = report
    ? [
        { key: "permits", label: "Permits & Sheds", short: "Permits", count: report.permits.length, icon: Construction },
        { key: "311", label: "311 Complaints", short: "311", count: report.complaints311.length, icon: Volume2 },
        { key: "hpd", label: "Open Violations", short: "HPD", count: openHpd, icon: FileWarning },
        { key: "liquor", label: "Liquor Licenses", short: "Nightlife", count: report.liquorLicenses.length, icon: Wine },
      ]
    : [];

  const downFeeds = report?.feedStatuses.filter((f) => !f.ok) ?? [];

  return (
    <div className="relative min-h-screen overflow-x-hidden">
      {/* Ambient macOS Wallpaper Aura */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10"
        style={{
          background: `radial-gradient(ellipse 80% 50% at 50% -10%, var(--cmb-glow-1), transparent 70%),
                       radial-gradient(ellipse 60% 40% at 85% 20%, var(--cmb-glow-2), transparent 65%)`,
        }}
      />

      {/* macOS Translucent Menu Bar */}
      <header
        className="sticky top-0 z-40 border-b backdrop-blur-xl"
        style={{
          background: "var(--cmb-surface)",
          borderColor: "var(--cmb-border)",
        }}
      >
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-2.5">
          <div className="flex items-center gap-3">
            <a href="/" className="flex items-center gap-2.5">
              <Logo className="h-7 w-7 shadow-sm" />
              <span className="text-[15px] font-semibold tracking-tight">
                CheckMy<span style={{ color: "var(--cmb-accent)" }}>Block</span>
              </span>
            </a>

            <a
              href="https://rent.checkmyblock.me"
              className="hidden items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition hover:opacity-80 lg:inline-flex"
              style={{ borderColor: "var(--cmb-border)", color: "var(--cmb-text-muted)" }}
            >
              RentCheck
            </a>
            <a
              href="https://landlord.checkmyblock.me"
              className="hidden items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition hover:opacity-80 lg:inline-flex"
              style={{ borderColor: "var(--cmb-border)", color: "var(--cmb-text-muted)" }}
            >
              Landlords
            </a>
            <a
              href="https://park.checkmyblock.me"
              className="hidden items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition hover:opacity-80 lg:inline-flex"
              style={{ borderColor: "var(--cmb-border)", color: "var(--cmb-text-muted)" }}
            >
              Parking
            </a>
            <a
              href="https://nycsubway.app"
              target="_blank"
              rel="noreferrer"
              className="hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition hover:opacity-80 md:inline-flex"
              style={{
                borderColor: "var(--cmb-border)",
                color: "var(--cmb-text-muted)",
              }}
            >
              <TrainFront className="h-3 w-3" style={{ color: "var(--cmb-accent)" }} />
              nycsubway.app
              <ArrowUpRight className="h-3 w-3 opacity-60" />
            </a>
          </div>

          {/* macOS Theme Switcher */}
          <div
            className="flex items-center gap-1 rounded-full border p-1"
            style={{
              borderColor: "var(--cmb-border)",
              background: "var(--cmb-bg)",
            }}
            role="group"
            aria-label="Choose theme"
          >
            <Palette className="ml-1.5 mr-0.5 hidden h-3.5 w-3.5 sm:block" style={{ color: "var(--cmb-text-subtle)" }} />
            {THEMES.map((t) => {
              const active = theme === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => selectTheme(t.id)}
                  title={`${t.name} theme`}
                  className="flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium transition"
                  style={{
                    background: active ? "var(--cmb-surface-solid)" : "transparent",
                    color: active ? "var(--cmb-text)" : "var(--cmb-text-muted)",
                    boxShadow: active ? "0 1px 3px rgba(0,0,0,0.18)" : "none",
                  }}
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full border"
                    style={{
                      background: t.swatch,
                      borderColor: t.ring,
                    }}
                  />
                  <span className="hidden sm:inline">{t.name}</span>
                </button>
              );
            })}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 pb-24 pt-10 sm:pt-14">
        {/* Hero + Spotlight Search */}
        <section className="mx-auto max-w-3xl text-center">
          <div
            className="mb-4 inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium"
            style={{
              background: "var(--cmb-surface)",
              borderColor: "var(--cmb-border)",
              color: "var(--cmb-text-muted)",
            }}
          >
            <Sparkles className="h-3.5 w-3.5" style={{ color: "var(--cmb-accent)" }} />
            Official NYC DOB, Scaffolding, 311, HPD &amp; SLA Data
          </div>

          <h1 className="text-3xl font-bold tracking-tight sm:text-5xl sm:leading-[1.08]">
            Know your NYC block{" "}
            <span style={{ color: "var(--cmb-accent)" }}>before you sign.</span>
          </h1>
          <p
            className="mx-auto mt-3 max-w-xl text-sm sm:text-base"
            style={{ color: "var(--cmb-text-muted)" }}
          >
            Instant block intelligence for renters. Scan 250 ft around any address for active
            construction, sidewalk sheds, 311 noise spikes, landlord violations, and nightlife.
          </p>

          {/* Spotlight Search Window */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              runLookup(query);
            }}
            className="relative mx-auto mt-7 max-w-2xl text-left"
          >
            <div className="mac-window flex items-center gap-2 rounded-2xl p-2 transition focus-within:ring-2 focus-within:ring-[var(--cmb-accent)]">
              <Search className="ml-2.5 h-5 w-5 shrink-0" style={{ color: "var(--cmb-text-subtle)" }} />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onFocus={() => suggestions.length > 0 && setShowSuggestions(true)}
                placeholder="Search any NYC street address (e.g. 725 Bergen St, Brooklyn)..."
                className="w-full bg-transparent py-2.5 text-sm outline-none sm:text-[15px]"
                style={{ color: "var(--cmb-text)" }}
              />
              <kbd
                className="hidden items-center gap-0.5 rounded-md border px-1.5 py-0.5 font-mono text-[10px] sm:inline-flex"
                style={{
                  borderColor: "var(--cmb-border)",
                  color: "var(--cmb-text-subtle)",
                }}
              >
                <Command className="h-2.5 w-2.5" />K
              </kbd>
              <button
                type="submit"
                disabled={loading}
                className="inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold transition hover:opacity-90 disabled:opacity-60 sm:px-5 sm:text-sm"
                style={{
                  background: "var(--cmb-accent)",
                  color: "var(--cmb-accent-fg)",
                }}
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Scanning
                  </>
                ) : (
                  "Scan Block"
                )}
              </button>
            </div>

            {/* Autocomplete Dropdown */}
            {showSuggestions && suggestions.length > 0 && (
              <ul
                className="mac-window absolute left-0 right-0 top-full z-30 mt-2 overflow-hidden rounded-2xl py-1"
              >
                {suggestions.map((s) => (
                  <li key={s.label}>
                    <button
                      type="button"
                      onClick={() => runLookup(s.label)}
                      className="flex w-full items-center justify-between px-4 py-2.5 text-left text-sm transition hover:bg-[var(--cmb-surface-hover)]"
                    >
                      <span className="flex items-center gap-2 font-medium">
                        <MapPin className="h-3.5 w-3.5 shrink-0" style={{ color: "var(--cmb-accent)" }} />
                        {s.label}
                      </span>
                      <span className="text-xs" style={{ color: "var(--cmb-text-subtle)" }}>
                        {s.neighbourhood || s.borough}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </form>

          {/* Quick Presets */}
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <span className="text-xs font-medium" style={{ color: "var(--cmb-text-subtle)" }}>
              Try Brooklyn &amp; NYC:
            </span>
            {EXAMPLES.map((addr) => (
              <button
                key={addr}
                type="button"
                onClick={() => runLookup(addr)}
                className="mac-card rounded-full px-3 py-1 text-xs font-medium transition hover:scale-[1.02]"
                style={{ color: "var(--cmb-text-muted)" }}
              >
                {addr.replace(", New York, NY", "").replace(", Brooklyn, NY", " · BK")}
              </button>
            ))}
          </div>
        </section>

        {error && (
          <div
            className="mx-auto mt-6 flex max-w-2xl items-center gap-2.5 rounded-2xl border p-4 text-sm"
            style={{
              borderColor: "rgba(244, 63, 94, 0.4)",
              background: "rgba(244, 63, 94, 0.1)",
              color: "#fb7185",
            }}
          >
            <AlertTriangle className="h-5 w-5 shrink-0" />
            {error}
          </div>
        )}

        {/* macOS Window Report Card */}
        {report && riskStyle && (
          <section ref={resultsRef} className="cmb-fade-up mt-10 space-y-5">
            <div className="mac-window overflow-hidden rounded-3xl">
              {/* macOS Titlebar */}
              <div
                className="flex flex-wrap items-center justify-between gap-2 border-b px-5 py-3"
                style={{ borderColor: "var(--cmb-border)" }}
              >
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-1.5" aria-hidden="true">
                    <span className="h-3 w-3 rounded-full bg-[#ff5f57]" />
                    <span className="h-3 w-3 rounded-full bg-[#febc2e]" />
                    <span className="h-3 w-3 rounded-full bg-[#28c840]" />
                  </div>
                  <span
                    className="font-mono text-xs"
                    style={{ color: "var(--cmb-text-subtle)" }}
                  >
                    Block Inspection Report {report.location.bin ? `· BIN ${report.location.bin}` : ""}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={copyLink}
                  className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition hover:opacity-80"
                  style={{
                    borderColor: "var(--cmb-border)",
                    color: "var(--cmb-text-muted)",
                  }}
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Link2 className="h-3.5 w-3.5" />}
                  {copied ? "Copied link" : "Share report"}
                </button>
              </div>

              {/* Main Bento Header */}
              <div className="grid gap-6 p-6 lg:grid-cols-[1fr_auto]">
                <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                  <ScoreRing score={report.riskScore} color={riskStyle.ring} />
                  <div className="space-y-2">
                    <span
                      className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold"
                      style={{
                        background: riskStyle.badgeBg,
                        color: riskStyle.badgeText,
                        borderColor: riskStyle.badgeBorder,
                      }}
                    >
                      <ShieldAlert className="h-3.5 w-3.5" />
                      {riskStyle.label}
                    </span>
                    <h2 className="text-xl font-bold tracking-tight sm:text-2xl">
                      {report.location.label}
                    </h2>
                    <p className="text-sm" style={{ color: "var(--cmb-text-muted)" }}>
                      {report.headline}
                    </p>
                  </div>
                </div>

                {/* 4-Tile Bento Quick Jump */}
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-2">
                  {tabs.map((t) => {
                    const Icon = t.icon;
                    const isSelected = activeTab === t.key;
                    return (
                      <button
                        key={t.key}
                        type="button"
                        onClick={() => setActiveTab(t.key)}
                        className="flex flex-col justify-between rounded-2xl border p-3 text-left transition hover:scale-[1.02]"
                        style={{
                          background: isSelected ? "var(--cmb-accent-soft)" : "var(--cmb-bg)",
                          borderColor: isSelected ? "var(--cmb-accent)" : "var(--cmb-border)",
                        }}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <Icon
                            className="h-4 w-4"
                            style={{ color: isSelected ? "var(--cmb-accent)" : "var(--cmb-text-subtle)" }}
                          />
                          <span className="text-lg font-bold leading-none">{t.count}</span>
                        </div>
                        <span
                          className="mt-2 text-[11px] font-medium"
                          style={{ color: "var(--cmb-text-muted)" }}
                        >
                          {t.short}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Plain-English Highlights */}
              <div
                className="border-t px-6 py-4"
                style={{ borderColor: "var(--cmb-border)" }}
              >
                <ul className="grid gap-2 text-sm sm:grid-cols-2" style={{ color: "var(--cmb-text-muted)" }}>
                  {report.highlights.map((h, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span
                        className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full"
                        style={{ background: "var(--cmb-accent)" }}
                      />
                      {h}
                    </li>
                  ))}
                </ul>

                {/* Feed Status Pills */}
                <div className="mt-4 flex flex-wrap gap-2">
                  {report.feedStatuses.map((f) => (
                    <span
                      key={f.name}
                      className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px]"
                      style={{
                        borderColor: "var(--cmb-border)",
                        color: f.ok ? "var(--cmb-text-muted)" : "#f59e0b",
                      }}
                    >
                      {f.ok ? (
                        <CheckCircle2 className="h-3 w-3 text-emerald-400" />
                      ) : (
                        <AlertTriangle className="h-3 w-3 text-amber-400" />
                      )}
                      {f.name}: {f.ok ? `${f.count}` : "Offline"}
                    </span>
                  ))}
                </div>
                {downFeeds.length > 0 && (
                  <p className="mt-2 text-xs" style={{ color: "var(--cmb-text-subtle)" }}>
                    Note: {downFeeds.length} NYC Open Data feed(s) timed out or returned 503 right now. Try scanning again shortly.
                  </p>
                )}
              </div>

              {/* macOS Segmented Control + Detail List */}
              <div
                className="border-t p-6"
                style={{ borderColor: "var(--cmb-border)" }}
              >
                <div
                  className="inline-flex w-full gap-1 overflow-x-auto rounded-xl border p-1 sm:w-auto"
                  style={{
                    background: "var(--cmb-bg)",
                    borderColor: "var(--cmb-border)",
                  }}
                >
                  {tabs.map((t) => {
                    const active = activeTab === t.key;
                    const Icon = t.icon;
                    return (
                      <button
                        key={t.key}
                        type="button"
                        onClick={() => setActiveTab(t.key)}
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition"
                        style={{
                          background: active ? "var(--cmb-surface-solid)" : "transparent",
                          color: active ? "var(--cmb-text)" : "var(--cmb-text-muted)",
                        }}
                      >
                        <Icon className="h-3.5 w-3.5" />
                        {t.label} ({t.count})
                      </button>
                    );
                  })}
                </div>

                <div className="mt-4 space-y-2.5">
                  {activeTab === "permits" &&
                    (report.permits.length === 0 ? (
                      <EmptyCard text="No active DOB or sidewalk shed permits returned within 250 ft." />
                    ) : (
                      report.permits.map((p) => (
                        <div
                          key={p.id}
                          className="mac-card rounded-2xl p-4"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-semibold">{p.address}</span>
                            <span
                              className="rounded-full px-2.5 py-0.5 text-[11px] font-medium"
                              style={{
                                background: "var(--cmb-accent-soft)",
                                color: "var(--cmb-accent)",
                              }}
                            >
                              {p.distanceLabel}
                            </span>
                          </div>
                          <p className="mt-1 text-sm" style={{ color: "var(--cmb-text-muted)" }}>
                            {p.plainEnglish}
                          </p>
                          <div
                            className="mt-2 flex flex-wrap gap-3 text-xs"
                            style={{ color: "var(--cmb-text-subtle)" }}
                          >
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
                        <div key={c.id} className="mac-card rounded-2xl p-4">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-semibold">{c.complaintType}</span>
                            <span className="text-xs" style={{ color: "var(--cmb-text-subtle)" }}>
                              {c.createdDate}
                            </span>
                          </div>
                          {c.descriptor && (
                            <p className="mt-1 text-sm" style={{ color: "var(--cmb-text-muted)" }}>
                              {c.descriptor}
                            </p>
                          )}
                          <div className="mt-1 text-xs" style={{ color: "var(--cmb-text-subtle)" }}>
                            {c.address} · {c.status}
                          </div>
                        </div>
                      ))
                    ))}

                  {activeTab === "hpd" &&
                    (report.hpdViolations.length === 0 ? (
                      <EmptyCard text="No HPD housing violations returned for this building." />
                    ) : (
                      report.hpdViolations.map((v) => (
                        <div key={v.id} className="mac-card rounded-2xl p-4">
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 text-sm font-semibold">
                              <Building2 className="h-4 w-4" style={{ color: "var(--cmb-accent)" }} />
                              Class {v.classType} · {v.status}
                            </span>
                            <span className="text-xs" style={{ color: "var(--cmb-text-subtle)" }}>
                              {v.inspectionDate}
                            </span>
                          </div>
                          <p className="mt-1 text-sm" style={{ color: "var(--cmb-text-muted)" }}>
                            {v.description}
                          </p>
                        </div>
                      ))
                    ))}

                  {activeTab === "liquor" &&
                    (report.liquorLicenses.length === 0 ? (
                      <EmptyCard text="No active NY State Liquor Authority licenses matched nearby." />
                    ) : (
                      report.liquorLicenses.map((l) => (
                        <div key={l.id} className="mac-card rounded-2xl p-4">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-semibold">{l.businessName}</span>
                            <span
                              className="rounded-full border px-2.5 py-0.5 text-[11px]"
                              style={{
                                borderColor: "var(--cmb-border)",
                                color: "var(--cmb-text-muted)",
                              }}
                            >
                              {l.licenseType}
                            </span>
                          </div>
                          <p className="mt-1 text-xs" style={{ color: "var(--cmb-text-subtle)" }}>
                            {l.address}
                          </p>
                        </div>
                      ))
                    ))}
                </div>
              </div>
            </div>

            {/* Block Watch Alert Waitlist Card */}
            <div
              className="mac-window rounded-3xl p-6"
              style={{ borderColor: "var(--cmb-accent)" }}
            >
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-2 text-sm font-semibold">
                    <Bell className="h-4 w-4" style={{ color: "var(--cmb-accent)" }} />
                    Watch this block ($4/mo) · Full Lease Check ($12)
                  </div>
                  <p className="text-xs sm:text-sm" style={{ color: "var(--cmb-text-muted)" }}>
                    Get instant alerts when a new demolition permit, sidewalk shed, liquor license,
                    or 311 noise spike hits near {report.location.label}.
                  </p>
                </div>

                <form onSubmit={joinWaitlist} className="flex w-full gap-2 sm:w-auto">
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full rounded-xl border px-3 py-2 text-sm outline-none sm:w-56"
                    style={{
                      background: "var(--cmb-bg)",
                      borderColor: "var(--cmb-border)",
                      color: "var(--cmb-text)",
                    }}
                  />
                  <button
                    type="submit"
                    disabled={waitlist === "sending"}
                    className="shrink-0 rounded-xl px-4 py-2 text-xs font-semibold transition hover:opacity-90"
                    style={{
                      background: "var(--cmb-accent)",
                      color: "var(--cmb-accent-fg)",
                    }}
                  >
                    {waitlist === "done"
                      ? "Joined!"
                      : waitlist === "sending"
                      ? "Saving..."
                      : "Notify Me"}
                  </button>
                </form>
              </div>
            </div>
          </section>
        )}

        {/* Compact Bento Info Strip when no report or below report */}
        <section className="mt-14 grid gap-4 sm:grid-cols-3">
          {[
            {
              title: "Before you sign",
              desc: "Spot next-door demolition, scaffolding, and chronic 311 noise before locking into a 12-month lease.",
            },
            {
              title: "Official city feeds",
              desc: "Queries NYC GeoSearch, DOB NOW Permits, Scaffold Sheds, 311, HPD Violations & NY Liquor Authority.",
            },
            {
              title: "Built for NYCers",
              desc: "Part of the Drevic NYC Toolkit alongside nycsubway.app. Switch between 4 macOS-inspired themes anytime.",
            },
          ].map((card) => (
            <div key={card.title} className="mac-card rounded-2xl p-5">
              <h3 className="text-sm font-semibold">{card.title}</h3>
              <p className="mt-1.5 text-xs leading-relaxed" style={{ color: "var(--cmb-text-muted)" }}>
                {card.desc}
              </p>
            </div>
          ))}
        </section>
      </main>
    </div>
  );
}

function EmptyCard({ text }: { text: string }) {
  return (
    <div
      className="mac-card rounded-2xl p-6 text-center text-sm"
      style={{ color: "var(--cmb-text-muted)" }}
    >
      {text}
    </div>
  );
}
