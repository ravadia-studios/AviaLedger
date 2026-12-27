import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Info } from "lucide-react";
import { PUBLISHER_NAME, SITE_NAME, SITE_URL } from "@/lib/site";

const DESC =
  "Important disclaimer on periodic flight fare polling, indicative multi-currency conversion, and non-affiliation with Google Flights or airlines.";

export const metadata: Metadata = {
  title: "Fare Data & Currency Disclaimer",
  description: DESC,
  alternates: {
    canonical: "/disclaimer",
  },
  openGraph: {
    title: "Fare Data & Currency Disclaimer | AviaLedger",
    description: DESC,
    url: "/disclaimer",
    siteName: SITE_NAME,
    type: "website",
    images: [
      {
        url: "/opengraph-image",
        width: 1200,
        height: 630,
        alt: "AviaLedger: Live Flight Fare History and Price Drop Alerts",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Fare Data & Currency Disclaimer | AviaLedger",
    description: DESC,
    images: ["/twitter-image"],
  },
};

const breadcrumbJsonLd = {
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: [
    { "@type": "ListItem", position: 1, name: SITE_NAME, item: SITE_URL },
    {
      "@type": "ListItem",
      position: 2,
      name: "Fare Data Disclaimer",
      item: `${SITE_URL}/disclaimer`,
    },
  ],
};

export default function DisclaimerPage() {
  return (
    <article className="max-w-3xl mx-auto space-y-7">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />

      <header className="space-y-3">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs text-[#A89C8E] hover:text-[#F6F1E9] transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to AviaLedger
        </Link>
        <div className="flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.14em] text-[#E6C999]">
          <Info className="h-3.5 w-3.5" />
          <span>Data Transparency</span>
        </div>
        <h1 className="font-editorial text-4xl sm:text-5xl font-semibold text-[#F6F1E9] leading-tight">
          Fare Data &amp; Currency Disclaimer
        </h1>
        <p className="text-xs text-[#74685C]">
          Last updated: December 26, 2026 · Operated by {PUBLISHER_NAME}
        </p>
      </header>

      <div className="glass-panel rounded-2xl p-6 sm:p-8 space-y-7 text-sm leading-relaxed text-[#D8CFC2]">
        <section className="space-y-2.5">
          <h2 className="font-editorial text-2xl font-semibold text-[#F6F1E9]">
            1. Independent Service &amp; Non-Affiliation
          </h2>
          <p className="text-[#A89C8E]">
            {SITE_NAME} is an independent product built by {PUBLISHER_NAME}. It
            is <strong className="text-[#F6F1E9]">not affiliated with, endorsed by, or sponsored by Google, Google Flights, or any airline</strong>{" "}
            shown on the site. All airline names, airport codes, flight numbers,
            and trademarks belong to their respective owners.
          </p>
        </section>

        <section className="space-y-2.5">
          <h2 className="font-editorial text-2xl font-semibold text-[#F6F1E9]">
            2. Periodic Fare Checks &amp; Daily Schedules
          </h2>
          <p className="text-[#A89C8E]">
            Prices and daily flight schedules displayed in {SITE_NAME} are
            sampled periodically from public flight listings. They are not live
            airline reservation feeds. Departure and arrival times are shown in
            each airport&apos;s local time zone, and email alerts are sent on a
            best-effort basis. Final checkout prices and seat availability can
            change before booking due to booking-site convenience fees, seat or
            bag extras, payment surcharges, and price jumps when cheap seats
            sell out.
          </p>
        </section>

        <section className="space-y-2.5">
          <h2 className="font-editorial text-2xl font-semibold text-[#F6F1E9]">
            3. Per-Country Pricing &amp; Currency Conversion
          </h2>
          <p className="text-[#A89C8E]">
            Each route is tracked in its own local country and currency
            (such as <strong className="text-[#F6F1E9]">INR, USD, GBP, EUR, AED, or SGD</strong>).
            When you browse a route in the same currency it is tracked in, we
            show the native price with no conversion. Reference exchange rates
            are only used when you view a route tracked in a different country,
            and your bank, card issuer, or booking site may apply a different
            rate or foreign transaction fee.
          </p>
        </section>

        <section className="space-y-2.5">
          <h2 className="font-editorial text-2xl font-semibold text-[#F6F1E9]">
            4. Ready-to-Track Regional Routes
          </h2>
          <p className="text-[#A89C8E]">
            Routes marked &ldquo;Ready to Track&rdquo; do not yet have live
            checked fare history in our database. We never display fabricated or
            placeholder prices for unchecked routes. Historical data begins only
            after tracking is activated and the next scheduled check completes.
          </p>
        </section>
      </div>

      <div className="flex flex-wrap items-center gap-4 text-xs text-[#A89C8E]">
        <Link href="/privacy" className="text-[#E6C999] hover:underline">
          Privacy Policy →
        </Link>
        <Link href="/terms" className="text-[#E6C999] hover:underline">
          Terms of Service →
        </Link>
      </div>
    </article>
  );
}
