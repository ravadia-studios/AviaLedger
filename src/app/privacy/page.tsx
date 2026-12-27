import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { PrivacyDataControls } from "@/components/privacy/PrivacyDataControls";
import { CONTACT_EMAIL, PUBLISHER_NAME, SITE_NAME, SITE_URL } from "@/lib/site";

const DESC =
  "Privacy Policy and Data Notice for AviaLedger by Ravadia Studios: what data we collect, browser storage and session cookies, retention, and your privacy rights.";

export const metadata: Metadata = {
  title: "Privacy Policy & Data Notice",
  description: DESC,
  alternates: {
    canonical: "/privacy",
  },
  openGraph: {
    title: "Privacy Policy & Data Notice | AviaLedger",
    description: DESC,
    url: "/privacy",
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
    title: "Privacy Policy & Data Notice | AviaLedger",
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
      name: "Privacy Policy",
      item: `${SITE_URL}/privacy`,
    },
  ],
};

export default function PrivacyPolicyPage() {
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
          <ShieldCheck className="h-3.5 w-3.5" />
          <span>Privacy &amp; Data Notice</span>
        </div>
        <h1 className="font-editorial text-4xl sm:text-5xl font-semibold text-[#F6F1E9] leading-tight">
          Privacy Policy
        </h1>
        <p className="text-xs text-[#74685C]">
          Last updated: December 26, 2026 · Operated by {PUBLISHER_NAME}
        </p>
      </header>

      <div className="glass-panel rounded-2xl p-6 sm:p-8 space-y-7 text-sm leading-relaxed text-[#D8CFC2]">
        <section className="space-y-2.5">
          <h2 className="font-editorial text-2xl font-semibold text-[#F6F1E9]">
            1. Plain-Language Overview
          </h2>
          <p>
            {SITE_NAME} is designed to work with minimal personal data. You can
            browse flight price histories, regional routes, and price drops
            without creating an account or signing in.
          </p>
        </section>

        <section className="space-y-2.5">
          <h2 className="font-editorial text-2xl font-semibold text-[#F6F1E9]">
            2. Data We Collect
          </h2>
          <ul className="list-disc pl-5 space-y-2 text-[#A89C8E]">
            <li>
              <strong className="text-[#F6F1E9]">
                Email alerts (opt-in only):
              </strong>{" "}
              Your email address, chosen flight route and departure date,
              optional target fare, price-drop preference, and optional
              preferred departure time window (Any time, Morning, Afternoon,
              Evening, or Night) are collected only when you submit a route
              alert form and confirm via double opt-in email. Every alert email
              includes a one-click unsubscribe link.
            </li>
            <li>
              <strong className="text-[#F6F1E9]">
                Anti-spam rate-limit hashes:
              </strong>{" "}
              One-way cryptographic SHA-256 hashes of IP addresses and email
              addresses are stored temporarily to prevent abuse of public alert
              and route-tracking forms. Raw IP addresses are never stored in our
              database.
            </li>
            <li>
              <strong className="text-[#F6F1E9]">
                Strictly necessary browser storage and cookies:
              </strong>{" "}
              We store minimal preferences directly on your device so the site
              works smoothly:
              <ul className="list-disc pl-5 mt-2 space-y-1.5">
                <li>
                  <code className="rounded bg-[#19130E] px-1.5 py-0.5 text-xs text-[#E6C999]">
                    al_intro_seen
                  </code>{" "}
                  (browser-session cookie and session storage): shows the
                  opening brand animation once per browser session and clears
                  when you close your browser.
                </li>
                <li>
                  <code className="rounded bg-[#19130E] px-1.5 py-0.5 text-xs text-[#E6C999]">
                    al_guide_seen
                  </code>{" "}
                  (local storage): remembers that you have already seen or
                  dismissed the first-visit walkthrough guide.
                </li>
                <li>
                  <code className="rounded bg-[#19130E] px-1.5 py-0.5 text-xs text-[#E6C999]">
                    al_checkout_notice_seen
                  </code>{" "}
                  (local storage): remembers that you closed the one-time
                  checkout price notice.
                </li>
                <li>
                  Region, currency, and watchlist preferences (local storage):
                  remembers your selected country, currency, time zone, saved
                  watchlist, and local fare targets under{" "}
                  <code className="rounded bg-[#19130E] px-1.5 py-0.5 text-xs text-[#E6C999]">
                    avialedger_user_v1
                  </code>
                  .
                </li>
              </ul>
            </li>
            <li>
              <strong className="text-[#F6F1E9]">
                Transient edge region headers:
              </strong>{" "}
              Standard hosting region and time-zone headers are read strictly in
              memory per request to show your local routes, currency, and time.
              They are never logged or stored.
            </li>
          </ul>
        </section>

        <section className="space-y-2.5">
          <h2 className="font-editorial text-2xl font-semibold text-[#F6F1E9]">
            3. Cookies, Analytics &amp; Advertising Trackers
          </h2>
          <p className="text-[#A89C8E]">
            {SITE_NAME} uses{" "}
            <strong className="text-[#F6F1E9]">
              zero advertising trackers, zero third-party ad pixels, and zero
              cross-site tracking cookies
            </strong>
            . We do not sell, rent, or trade your email address or browsing
            data.
          </p>
          <p className="text-[#A89C8E]">
            To understand overall site usage, we collect basic, cookie-free
            aggregate visit counts: page views, general country, device or
            browser type, and the referring website. This does not use cookies
            or identify individual visitors.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="font-editorial text-2xl font-semibold text-[#F6F1E9]">
            4. Third-Party Service Providers
          </h2>
          <p className="text-[#A89C8E]">
            We rely on the following infrastructure and data providers to run{" "}
            {SITE_NAME}:
          </p>
          <div className="overflow-x-auto rounded-xl border border-[#E8D6B3]/[0.10]">
            <table className="w-full text-left text-xs border-collapse min-w-[500px]">
              <thead>
                <tr className="border-b border-[#E8D6B3]/[0.09] bg-[#19130E] text-[#E6C999]">
                  <th className="py-2.5 px-4 font-semibold">Provider</th>
                  <th className="py-2.5 px-4 font-semibold">Purpose</th>
                  <th className="py-2.5 px-4 font-semibold">Personal Data</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8D6B3]/[0.07] text-[#A89C8E]">
                <tr>
                  <td className="py-2.5 px-4 font-medium text-[#F6F1E9]">Cloud web hosting</td>
                  <td className="py-2.5 px-4">Website hosting, in-memory region detection, and cookie-free aggregate traffic analytics</td>
                  <td className="py-2.5 px-4">Transient request headers &amp; anonymous visit stats only</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-4 font-medium text-[#F6F1E9]">Managed cloud database</td>
                  <td className="py-2.5 px-4">Stores routes, price history, alerts, and rate-limit hashes</td>
                  <td className="py-2.5 px-4">Alert email &amp; SHA-256 hashes</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-4 font-medium text-[#F6F1E9]">Transactional email service</td>
                  <td className="py-2.5 px-4">Sends confirmation &amp; price-drop alert emails</td>
                  <td className="py-2.5 px-4">Alert email address only</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-4 font-medium text-[#F6F1E9]">Public flight fare listings</td>
                  <td className="py-2.5 px-4">Periodic public airfare &amp; daily schedule snapshots</td>
                  <td className="py-2.5 px-4">None (zero user data sent)</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-4 font-medium text-[#F6F1E9]">Public exchange rate feed</td>
                  <td className="py-2.5 px-4">Cached approximate currency conversion rates</td>
                  <td className="py-2.5 px-4">None (zero user data sent)</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-4 font-medium text-[#F6F1E9]">Public flight route directory</td>
                  <td className="py-2.5 px-4">Flight-number route lookup</td>
                  <td className="py-2.5 px-4">None (zero user data sent)</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <section className="space-y-2.5">
          <h2 className="font-editorial text-2xl font-semibold text-[#F6F1E9]">
            5. Retention &amp; Consent Withdrawal
          </h2>
          <p className="text-[#A89C8E]">
            Unverified alert requests expire automatically. Active alert
            subscriptions are retained only while active and can be withdrawn
            instantly using the one-click <strong className="text-[#F6F1E9]">Unsubscribe</strong>{" "}
            link included in every alert email. Rate-limit hashes are pruned
            periodically (within 48 hours for subscription requests). Local
            browser watchlist data can be cleared at any time from your browser
            storage settings.
          </p>
        </section>

        <section className="space-y-2.5">
          <h2 className="font-editorial text-2xl font-semibold text-[#F6F1E9]">
            6. Your Rights (India DPDP Act &amp; GDPR)
          </h2>
          <p className="text-[#A89C8E]">
            Depending on where you live, including under India&apos;s Digital
            Personal Data Protection Act, 2023 (and DPDP Rules, 2025) and the EU
            GDPR, you have the right to request access to, correction of, or
            erasure of your personal data, withdraw consent at any time,
            designate a nominee (DPDP), and raise a privacy grievance.
          </p>
          <p className="text-[#A89C8E]">
            To exercise any right or contact our grievance contact, email{" "}
            <a
              href={`mailto:${CONTACT_EMAIL}`}
              className="text-[#E6C999] hover:underline"
            >
              {CONTACT_EMAIL}
            </a>
            . We aim to acknowledge requests within{" "}
            <strong className="text-[#F6F1E9]">7 days</strong> and resolve them
            within <strong className="text-[#F6F1E9]">30 days</strong>.
          </p>
        </section>

        <section className="space-y-3 pt-2 border-t border-[#E8D6B3]/[0.09]">
          <h2 className="font-editorial text-2xl font-semibold text-[#F6F1E9]">
            7. Manage or Delete Your Data
          </h2>
          <p className="text-[#A89C8E]">
            You can clear what is saved in this browser right away, or request a
            one-time link to permanently delete your email alerts and history.
          </p>
          <PrivacyDataControls />
        </section>
      </div>

      <div className="flex flex-wrap items-center gap-4 text-xs text-[#A89C8E]">
        <Link href="/terms" className="text-[#E6C999] hover:underline">
          Terms of Service →
        </Link>
        <Link href="/disclaimer" className="text-[#E6C999] hover:underline">
          Fare Data &amp; Currency Disclaimer →
        </Link>
      </div>
    </article>
  );
}
