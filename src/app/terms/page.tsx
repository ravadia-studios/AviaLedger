import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, FileText } from "lucide-react";
import { CONTACT_EMAIL, PUBLISHER_NAME, SITE_NAME, SITE_URL } from "@/lib/site";

const DESC =
  "Terms of Service for AviaLedger by Ravadia Studios: free informational flight fare tracking, non-agency notice, acceptable use, and liability terms.";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: DESC,
  alternates: {
    canonical: "/terms",
  },
  openGraph: {
    title: "Terms of Service | AviaLedger",
    description: DESC,
    url: "/terms",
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
    title: "Terms of Service | AviaLedger",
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
      name: "Terms of Service",
      item: `${SITE_URL}/terms`,
    },
  ],
};

export default function TermsOfServicePage() {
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
          <FileText className="h-3.5 w-3.5" />
          <span>Service Terms</span>
        </div>
        <h1 className="font-editorial text-4xl sm:text-5xl font-semibold text-[#F6F1E9] leading-tight">
          Terms of Service
        </h1>
        <p className="text-xs text-[#74685C]">
          Last updated: December 26, 2026 · Operated by {PUBLISHER_NAME}
        </p>
      </header>

      <div className="glass-panel rounded-2xl p-6 sm:p-8 space-y-7 text-sm leading-relaxed text-[#D8CFC2]">
        <section className="space-y-2.5">
          <h2 className="font-editorial text-2xl font-semibold text-[#F6F1E9]">
            1. Informational Service Only
          </h2>
          <p className="text-[#A89C8E]">
            {SITE_NAME} is a free informational flight-fare tracking utility
            operated by {PUBLISHER_NAME}. It is{" "}
            <strong className="text-[#F6F1E9]">
              not a travel agency, online travel agency (OTA), or airline
            </strong>
            . {SITE_NAME} never sells tickets, handles payments, or processes
            reservations. When you choose to book a flight, you are redirected
            to third-party platforms such as Google Flights or the airline
            directly, whose own terms apply.
          </p>
        </section>

        <section className="space-y-2.5">
          <h2 className="font-editorial text-2xl font-semibold text-[#F6F1E9]">
            2. Acceptable Use
          </h2>
          <p className="text-[#A89C8E]">
            You agree not to abuse {SITE_NAME} or interfere with its operation.
            In particular, you may not run automated scraping or flooding
            against our APIs, bypass rate limits on adding routes or alert
            subscriptions, or submit email addresses without the owner&apos;s
            consent.
          </p>
        </section>

        <section className="space-y-2.5">
          <h2 className="font-editorial text-2xl font-semibold text-[#F6F1E9]">
            3. Schedules, Currency Rates &amp; Email Alerts
          </h2>
          <p className="text-[#A89C8E]">
            {SITE_NAME} is provided on an &ldquo;as is&rdquo; and &ldquo;as
            available&rdquo; basis. Daily flight schedules display departure and
            arrival times in each airport&apos;s local time zone, and regional
            currency amounts use cached approximate reference rates. Email price
            alerts (including optional preferred departure time windows) are
            delivered on a best-effort basis. We do not guarantee uninterrupted
            uptime, continuous checking of every route, timely delivery of email
            alerts, or that any displayed fare or seat will remain available
            when you check out with an airline or booking site.
          </p>
        </section>

        <section className="space-y-2.5">
          <h2 className="font-editorial text-2xl font-semibold text-[#F6F1E9]">
            4. Limitation of Liability
          </h2>
          <p className="text-[#A89C8E]">
            To the fullest extent permitted by law, {PUBLISHER_NAME} is not
            liable for any missed fare drops, booking price differences, travel
            disruptions, or indirect losses arising from use of {SITE_NAME}.
          </p>
        </section>

        <section className="space-y-2.5">
          <h2 className="font-editorial text-2xl font-semibold text-[#F6F1E9]">
            5. Governing Law &amp; Contact
          </h2>
          <p className="text-[#A89C8E]">
            These terms are governed by the laws of India, without limiting any
            mandatory consumer protections that apply in your jurisdiction. For
            questions about these terms, reach out at{" "}
            <a
              href={`mailto:${CONTACT_EMAIL}`}
              className="text-[#E6C999] hover:underline"
            >
              {CONTACT_EMAIL}
            </a>
            .
          </p>
        </section>
      </div>

      <div className="flex flex-wrap items-center gap-4 text-xs text-[#A89C8E]">
        <Link href="/privacy" className="text-[#E6C999] hover:underline">
          Privacy Policy →
        </Link>
        <Link href="/disclaimer" className="text-[#E6C999] hover:underline">
          Fare Data &amp; Currency Disclaimer →
        </Link>
      </div>
    </article>
  );
}
