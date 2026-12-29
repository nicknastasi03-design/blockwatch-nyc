import type { ReactNode } from "react";
import { CHECKS, FAQ, RELATED, SITE } from "@/lib/seo";

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": `${SITE.url}#site`,
      name: SITE.name,
      alternateName: ["Check My Block", "checkmyblock.me"],
      url: `${SITE.url}/`,
    },
    {
      "@type": "WebApplication",
      "@id": `${SITE.url}#app`,
      name: SITE.name,
      url: SITE.url,
      description: SITE.tagline,
      applicationCategory: "UtilitiesApplication",
      operatingSystem: "Any",
      isAccessibleForFree: true,
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
      isPartOf: { "@type": "WebSite", name: "NYC Now", url: "https://nycnow.app/" },
      publisher: { "@type": "Organization", name: "Drevic", url: "https://drevic.com" },
    },
    {
      "@type": "FAQPage",
      "@id": `${SITE.url}#faq`,
      mainEntity: FAQ.map((f) => ({
        "@type": "Question",
        name: f.q,
        acceptedAnswer: { "@type": "Answer", text: f.a },
      })),
    },
  ],
};

/** Server-rendered questions, related tools and structured data, shown above the footer. */
export default function Faq(): ReactNode {
  return (
    <>
      <section aria-labelledby="checks-heading" className="mt-14">
        <h2 id="checks-heading" className="dk-display text-2xl font-semibold sm:text-3xl">
          What this report checks
        </h2>
        <div className="nn-sheet mt-4 divide-y divide-[var(--c-border)] text-sm leading-relaxed">
          {CHECKS.map((c) => (
            <div key={c.record} className="grid gap-2 px-4 py-4 sm:grid-cols-[12rem_1fr] sm:px-5">
              <div>
                <h3 className="text-base font-semibold">{c.record}</h3>
                <a href={c.url} className="text-[var(--c-accent)] underline underline-offset-4">
                  {c.source}
                </a>
              </div>
              <dl className="space-y-1 text-[var(--c-muted)]">
                <div>
                  <dt className="inline font-semibold">Shows: </dt>
                  <dd className="inline">{c.shows}</dd>
                </div>
                <div>
                  <dt className="inline font-semibold">Leaves out: </dt>
                  <dd className="inline">{c.leaves}</dd>
                </div>
                <div>
                  <dt className="inline font-semibold">Ask the broker: </dt>
                  <dd className="inline">{c.ask}</dd>
                </div>
              </dl>
            </div>
          ))}
        </div>
        <div className="mt-3 space-y-2 text-sm leading-relaxed text-[var(--c-muted)]">
          <p>
            &quot;About 250 ft&quot; means a square around the address, reaching a little under 300 ft each way. On Dec
            29, 2026, each dataset above showed a Dec 28 update.
          </p>
          <p>
            Example: on Dec 29, 2026 the report for 620 Washington Ave, Brooklyn showed at least 17 unexpired DOB permits, 7
            or more of them for scaffolding or sidewalk sheds, 4 liquor licenses nearby and no open HPD violations in the building.
            Those numbers change as records do.
          </p>
          <p>
            An owner has 90 days to fix a Class A violation, 30 for Class B and 24 hours for most Class C. Heat and hot
            water get no time. See{" "}
            <a
              href="https://www.nyc.gov/site/hpd/services-and-information/clear-violations.page"
              className="text-[var(--c-accent)] underline underline-offset-4"
            >
              HPD correction times
            </a>
            . For DOB violations and the Certificate of Occupancy, use{" "}
            <a
              href="https://www.nyc.gov/site/buildings/tenant/get-building-history.page"
              className="text-[var(--c-accent)] underline underline-offset-4"
            >
              the Buildings Department&apos;s building history guide
            </a>
            . Before you sign, also look up{" "}
            <a href="https://nycnow.app/landlord" className="text-[var(--c-accent)] underline underline-offset-4">
              the building&apos;s housing court cases
            </a>
            , whether{" "}
            <a href="https://nycnow.app/rent" className="text-[var(--c-accent)] underline underline-offset-4">
              the apartment may be rent-stabilized
            </a>{" "}
            and{" "}
            <a href="https://nycnow.app/heat" className="text-[var(--c-accent)] underline underline-offset-4">
              what the heat law requires
            </a>
            .
          </p>
        </div>
      </section>
      <section aria-labelledby="faq-heading" className="mt-14">
        <h2 id="faq-heading" className="dk-display text-2xl font-semibold sm:text-3xl">
          Questions
        </h2>
        <div className="nn-sheet mt-4 divide-y divide-[var(--c-border)]">
          {FAQ.map((f) => (
            <details key={f.q} className="group px-4 py-3 sm:px-5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-semibold [&::-webkit-details-marker]:hidden">
                <h3 className="text-base">{f.q}</h3>
                <span aria-hidden="true" className="text-[var(--c-muted)] transition-transform group-open:rotate-45">
                  +
                </span>
              </summary>
              <p className="mt-2 text-sm leading-relaxed text-[var(--c-muted)]">{f.a}</p>
            </details>
          ))}
        </div>
      </section>
      <section aria-labelledby="related-heading" className="mt-10">
        <h2 id="related-heading" className="dk-display text-2xl font-semibold sm:text-3xl">
          Related tools
        </h2>
        <ul className="mt-3 space-y-2 text-sm text-[var(--c-muted)]">
          {RELATED.map((r) => (
            <li key={r.slug}>
              <a href={`https://nycnow.app/${r.slug}`} className="inline-block py-1 font-semibold text-[var(--c-accent)] hover:underline">
                {r.name}
              </a>
              : {r.what}
            </li>
          ))}
        </ul>
      </section>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />
    </>
  );
}
