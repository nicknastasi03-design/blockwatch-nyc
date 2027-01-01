"use client";

import { BASE } from "@/lib/base";
import { steadyFetch } from "@/lib/load";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import {
  ArrowUpRight,
  Bell,
  Check,
  Link2,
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

// The score as a ruled bar: the number big, the words beside it elsewhere.
function ScoreBar({ score }: { score: number }) {
  return (
    <div role="img" aria-label={`Block score ${score} out of 100`} className="cb-score">
      <p>
        <b>{score}</b> / 100
      </p>
      <i>
        <span style={{ transform: `scaleX(${score / 100})` }} />
      </i>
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
  const answerRef = useRef<HTMLElement>(null);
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
      // Bring the headline answer into view if the keys below it were used.
      if ((answerRef.current?.getBoundingClientRect().top ?? 0) < 0) window.scrollTo({ top: 0, behavior: "smooth" });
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
  }[] = report
    ? [
        { key: "permits", label: "Permits & sheds", count: !report.permits.length && permitsFailed ? "n/a" : plus("DOB approved permits", report.permits.length) },
        { key: "311", label: "311 Complaints", count: plus("311 complaints (180d)", report.complaints311.length) },
        { key: "hpd", label: "Open violations", count: plus("HPD building violations", openHpd) },
        { key: "liquor", label: "Liquor licenses", count: plus("NY liquor licenses", report.liquorLicenses.length) },
      ]
    : [];

  const street = report ? nice(report.location.label.split(",")[0]) : "";

  return (
    <div className="min-h-screen">
      <MotionShell />

      <main className="mx-auto max-w-5xl px-4 pb-24 sm:px-6">
        <section ref={answerRef} className="nn-hero">
          <div>
            <h1>Inspect any NYC block before you sign a lease.</h1>
            <p>
              Type an NYC address to check DOB permits, sidewalk sheds, 311 complaints and liquor
              licenses within about 250 ft, plus open HPD violations in the building, before you sign.
            </p>
          </div>

          <ToolModel slug="blockwatch" />
          <div className="nn-deck">
            {loading ? (
              <ToolLcd value="Checking" note="Reading city records" busy />
            ) : error ? (
              <ToolLcd value={query.trim() ? "No answer." : "Which block?"} note={error} />
            ) : !report ? (
              <ToolLcd value="Which block?" note="Enter an address to inspect it" />
            ) : feedFailed ? (
              <ToolLcd label={street} value="Not available" note={DIDNT_LOAD} />
            ) : (
              <ToolLcd label={`${street}. Block score ${report.riskScore}/100`} value={report.riskLevel} note="disruption within 250 ft" share={{ slug: "blockwatch", title: street, answer: `${report.riskLevel} disruption`, notes: [`Block score ${report.riskScore} out of 100, from permits, sheds, complaints and liquor licenses within about 250 ft.`, "A reading of city records, not a judgment of any building or owner."], q: `&address=${encodeURIComponent(report.location.label)}` }} />
            )}
            <div className="nn-ctl">
              <p role="alert" className="sr-only">{error}</p>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  runLookup(query);
                }}
                className="relative"
              >
                <div className="nn-field">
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
                    placeholder="Your street address"
                  />
                  <button type="submit" disabled={loading} className="nn-key">
                    Inspect
                  </button>
                </div>

                {showSuggestions && suggestions.length > 0 && (
                  <ul id="address-suggestions" className="cb-suggest">
                    {suggestions.map((s) => (
                      <li key={s.label}>
                        <button type="button" onClick={() => runLookup(s.label)}>
                          <b>{niceAddress(s.label)}</b>
                          <span>{s.neighbourhood || s.borough}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </form>

              <p className="nn-label">Or try one of these</p>
              <div className="nn-keys cb-two" role="group" aria-label="Example addresses">
                {EXAMPLES.map((addr) => (
                  <button key={addr} type="button" aria-pressed={query === addr} onClick={() => runLookup(addr)} className="nn-k">
                    <b>{addr.split(",")[0]}</b>
                    <span>{addr.split(", ")[1]}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        {report && (
          <div aria-busy={loading}>
            <div className="grid gap-x-12 gap-y-12 lg:grid-cols-2">
              {/* The finding */}
              <section aria-labelledby="finding-heading" className="min-w-0">
                <h2 id="finding-heading" className="dk-display cb-h2">{street}</h2>
                <p className="mt-1 text-[var(--c-muted)]">
                  {report.location.borough} {report.location.postalcode}
                  {report.location.bin ? `, BIN ${report.location.bin}` : ""}
                </p>

                <p className="cb-level">{feedFailed ? "No score" : RISK_LABEL[report.riskLevel]}</p>
                {!feedFailed && <ScoreBar score={report.riskScore} />}
                {feedFailed && <p className="mt-2 font-semibold text-[var(--c-warn)]">Some city records didn&apos;t load, so there is no score. The lists show what did load.</p>}
                {!feedFailed && <p className="mt-4 text-[1.1875rem] font-semibold leading-snug">{report.headline}</p>}

                <ul className="mt-4">
                  {report.highlights.map((h, i) => (
                    <li key={i} className="border-t border-[var(--c-border)] py-3 leading-snug">
                      {h}
                    </li>
                  ))}
                </ul>

                <button type="button" onClick={copyLink} className="nn-k mt-2">
                  {copied ? <Check aria-hidden="true" className="h-4 w-4" /> : <Link2 aria-hidden="true" className="h-4 w-4" />}
                  {copied ? "Copied" : "Share"}
                </button>
              </section>

              <BlockRadar report={report} onSelectCategory={(tab) => setActiveTab(tab)} />
            </div>

            {/* The records behind it */}
            <section aria-labelledby="records-heading" className="mt-12" aria-live="polite">
              <h2 id="records-heading" className="dk-display cb-h2">The records</h2>
              <div role="tablist" aria-label="Inspection categories" className="nn-keys cb-tabs mt-4">
                {tabs.map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    role="tab"
                    aria-selected={activeTab === t.key}
                    onClick={() => setActiveTab(t.key)}
                    className="nn-k"
                  >
                    <b>{t.count}</b>
                    <span>{t.label}</span>
                  </button>
                ))}
              </div>

              <div role="tabpanel" aria-label={tabs.find((t) => t.key === activeTab)?.label} className="cb-list">
                {activeTab === "permits" &&
                  (report.permits.length === 0 ? (
                    <EmptyRow text={permitsFailed ? DIDNT_LOAD : "No active DOB or sidewalk shed permits returned within 250 ft."} />
                  ) : (
                    report.permits.map((p) => (
                      <article key={p.id}>
                        <header>
                          <h3>{niceAddress(p.address)}</h3>
                          <span>{p.distanceLabel}</span>
                        </header>
                        <p>{p.plainEnglish}</p>
                        <p className="cb-meta">
                          <span>Status: {p.status}</span>
                          {p.issuedDate && <span>Issued: {p.issuedDate}</span>}
                          {p.expirationDate && <span>Expires: {p.expirationDate}</span>}
                        </p>
                      </article>
                    ))
                  ))}

                {activeTab === "311" &&
                  (report.complaints311.length === 0 ? (
                    <EmptyRow text={failed("311 complaints (180d)") ? DIDNT_LOAD : "No 311 complaints returned within 250 ft in the last 180 days."} />
                  ) : (
                    report.complaints311.map((c) => (
                      <article key={c.id}>
                        <header>
                          <h3>{c.complaintType}</h3>
                          <span>{c.createdDate}</span>
                        </header>
                        {c.descriptor && <p>{c.descriptor}</p>}
                        <p className="cb-meta">
                          <span>{niceAddress(c.address)}</span>
                          <span>{c.status}</span>
                        </p>
                      </article>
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
                      <article key={v.id}>
                        <header>
                          <h3>
                            Class {v.classType}, {v.status}
                          </h3>
                          <span>{v.inspectionDate}</span>
                        </header>
                        <p>{v.description}</p>
                      </article>
                    ))
                  ))}

                {activeTab === "liquor" &&
                  (report.liquorLicenses.length === 0 ? (
                    <EmptyRow text={failed("NY liquor licenses") ? DIDNT_LOAD : "No active NY State Liquor Authority licenses matched nearby."} />
                  ) : (
                    report.liquorLicenses.map((l) => (
                      <article key={l.id}>
                        <header>
                          <h3>{nice(l.businessName)}</h3>
                        </header>
                        <p>{l.licenseType}</p>
                        <p className="cb-meta">{niceAddress(l.address)}</p>
                      </article>
                    ))
                  ))}
              </div>
            </section>

            <section aria-labelledby="sources-heading" className="mt-12">
              <h2 id="sources-heading" className="dk-display cb-h2">Sources checked</h2>
              <ul className="mt-3 grid gap-x-10 sm:grid-cols-2">
                {report.feedStatuses.map((f) => (
                  <li key={f.name} className="flex items-baseline justify-between gap-3 border-t border-[var(--c-border)] py-3">
                    <span>{f.name}</span>
                    <b className={f.ok ? "tabular-nums" : "text-[var(--c-warn)]"}>{f.ok ? plus(f.name, f.count) : f.error === NO_BIN ? "Not checked" : "Offline"}</b>
                  </li>
                ))}
              </ul>
              <p className="mt-4 font-bold">Check this address in</p>
              <div className="nn-keys cb-links mt-2">
                {[
                  ["rent", "RentCheck"],
                  ["landlord", "Landlord lookup"],
                  ["park", "ParkWatch"],
                ].map(([slug, name]) => (
                  <a key={slug} href={`https://nycnow.app/${slug}?address=${encodeURIComponent(report.location.label)}`} className="nn-k">
                    {name}
                  </a>
                ))}
              </div>
            </section>

            {/* Block Alerts Box, off until signups are stored somewhere (see WAITLIST_OPEN) */}
            {WAITLIST_OPEN && (
              <section className="nn-sheet mt-12 max-w-md space-y-3">
                <p className="flex items-center gap-2 font-semibold">
                  <Bell aria-hidden="true" className="h-4 w-4" />
                  Block Watch Alerts ($4/mo)
                </p>
                <p className="text-sm">Get notified whenever a new demolition, sidewalk shed, or 311 noise spike hits within 250 ft.</p>
                <form onSubmit={joinWaitlist} className="space-y-2">
                  <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" aria-label="Email" className="w-full px-3 py-2" />
                  <button type="submit" disabled={waitlist === "sending"} className="nn-key min-h-11 w-full rounded-xl">
                    {waitlist === "done" ? "Joined waitlist" : waitlist === "sending" ? "Saving..." : "Notify me"}
                  </button>
                </form>
              </section>
            )}
          </div>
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

        <section aria-labelledby="suite-heading" className="mt-14">
          <h2 id="suite-heading" className="dk-display cb-h2">CheckMyBlock suite</h2>
          <div className="mt-3 grid gap-x-8 sm:grid-cols-3">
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
              <a key={tool.name} href={tool.href} className="block border-t border-[var(--c-border)] py-4">
                <span className="dk-display flex items-center justify-between gap-2 text-2xl">
                  {tool.name}
                  <ArrowUpRight aria-hidden="true" className="h-5 w-5 shrink-0" />
                </span>
                <span className="mt-1 block text-[0.9375rem] leading-snug text-[var(--c-muted)]">{tool.desc}</span>
              </a>
            ))}
          </div>
        </section>

        {children}


        <footer className="mt-14 flex flex-wrap items-center justify-between gap-x-4 border-t border-[var(--c-border)] pt-4 text-[0.875rem] text-[var(--c-muted)]">
          <span>Built by Drevic. Need a custom web app or site?</span>
          <a
            href="https://drevic.com?ref=checkmyblock"
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-11 items-center gap-1 font-semibold text-[var(--c-accent)] hover:underline"
          >
            drevic.com
            <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
          </a>
        </footer>
      </main>
    </div>
  );
}

function EmptyRow({ text }: { text: string }) {
  return (
    <p className="border-t border-[var(--c-border)] py-6 text-[var(--c-muted)]">
      {text}
    </p>
  );
}
