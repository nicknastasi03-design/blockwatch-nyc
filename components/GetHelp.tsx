"use client";

// "Get help": the next steps for the situation someone is in. Source of truth: nycnow/shared/help/.
// Copied into the apps by nycnow/shared/sync.sh. Edit the links in help.json there, never the copy here.
// Links are fixed. Nothing a visitor typed goes into them, and noreferrer keeps this page's address private.
import { useState } from "react";
import data from "@/lib/help.json";
import "./help.css";

interface Resource {
  name: string;
  by: string;
  who: string;
  what: string;
  cost?: string;
  phone?: string;
  alt?: string;
  hours?: string;
  when?: string;
  url: string;
  link: string;
}
const resources = data.resources as Record<string, Resource>;
const tel = (n: string) => `tel:${n.length > 3 ? `+1${n.replace(/\D/g, "")}` : n}`;

function Row({ id, n }: { id: string; n?: number }) {
  const r = resources[id];
  return (
    <li className="gh-row">
      <div className="gh-name">
        <h3>
          {n && <span className="gh-n">{n}</span>}
          {r.name}
        </h3>
        <p>{r.by}</p>
      </div>
      <div className="gh-what">
        <p>{r.what}</p>
        {r.when && <p className="gh-when">{r.when}</p>}
        <dl>
          <div>
            <dt>For</dt>
            <dd>{r.who}</dd>
          </div>
          {r.cost && (
            <div>
              <dt>Cost</dt>
              <dd>{r.cost}</dd>
            </div>
          )}
        </dl>
      </div>
      <div className="gh-go">
        {r.phone && (
          <p>
            <a className="gh-tel" href={tel(r.phone)} aria-label={`Call ${r.phone}, ${r.name}`}>
              {r.phone}
            </a>
            {(r.hours || r.alt) && <span>{r.hours || r.alt}</span>}
          </p>
        )}
        <a className="gh-link" href={r.url} target="_blank" rel="noopener noreferrer">
          {r.link}
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
      </div>
    </li>
  );
}

/** `situation` is the tool's best guess from what it already found. The visitor can switch, and a new result resets it. */
export default function GetHelp({ situation, why }: { situation?: string; why?: string }) {
  const [picked, setPicked] = useState<{ from?: string; id: string } | null>(null);
  const id = picked && picked.from === situation ? picked.id : situation;
  const now = data.situations.find((s) => s.id === id) ?? data.situations[0];
  return (
    <section className="gh" aria-labelledby="get-help">
      <div className="gh-head">
        <h2 id="get-help">Get help</h2>
        <p>{why && now.id === situation ? why : "Pick what's going on to see who to contact first."}</p>
      </div>
      <div className="nn-keys" role="group" aria-label="What's going on">
        {data.situations.map((s) => (
          <button
            key={s.id}
            type="button"
            className={`nn-k${s === now ? " is-on" : ""}`}
            aria-pressed={s === now}
            onClick={() => setPicked({ from: situation, id: s.id })}
          >
            {s.label}
          </button>
        ))}
      </div>
      <ol className="gh-list">
        {now.steps.map((r, i) => (
          <Row key={r} id={r} n={now.steps.length > 1 ? i + 1 : undefined} />
        ))}
      </ol>
      {now.more.length > 0 && (
        <details className="gh-more" key={now.id}>
          <summary>More help for this ({now.more.length})</summary>
          <ul className="gh-list">
            {now.more.map((r) => (
              <Row key={r} id={r} />
            ))}
          </ul>
        </details>
      )}
      <p className="gh-note">
        {data.note} Links and numbers checked {data.checked}.
      </p>
    </section>
  );
}
