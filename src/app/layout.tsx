import type { Metadata } from "next";
import { Analytics } from "@vercel/analytics/next";
import { Playfair_Display, Plus_Jakarta_Sans } from "next/font/google";
import "@/app/globals.css";
import { AppShell } from "@/components/layout/AppShell";
import { IntroSplash } from "@/components/layout/IntroSplash";
import {
  PUBLISHER_NAME,
  SITE_DESCRIPTION,
  SITE_NAME,
  SITE_URL,
} from "@/lib/site";

const playfairDisplay = Playfair_Display({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-serif",
  display: "swap",
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
  display: "swap",
});

const googleVerification =
  process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION?.trim();

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "AviaLedger | Flight Fare Tracker, Price History & Drop Alerts",
    template: "%s | AviaLedger",
  },
  description: SITE_DESCRIPTION,
  keywords: [
    "flight fare tracker",
    "flight price history",
    "airfare drop alerts",
    "cheap flights tracker",
    "flight price chart",
    "multi-currency flight tracker",
    "AviaLedger",
  ],
  authors: [{ name: PUBLISHER_NAME }],
  creator: PUBLISHER_NAME,
  publisher: PUBLISHER_NAME,
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  verification: googleVerification ? { google: googleVerification } : undefined,
  openGraph: {
    title: "AviaLedger | Flight Fare Tracker, Price History & Drop Alerts",
    description: SITE_DESCRIPTION,
    url: SITE_URL,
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
    title: "AviaLedger | Flight Fare Tracker, Price History & Drop Alerts",
    description: SITE_DESCRIPTION,
    images: ["/twitter-image"],
  },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": `${SITE_URL}/#organization`,
      name: PUBLISHER_NAME,
      url: SITE_URL,
      logo: {
        "@type": "ImageObject",
        url: `${SITE_URL}/images/avialedger-logo.png`,
      },
    },
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      name: SITE_NAME,
      url: SITE_URL,
      description: SITE_DESCRIPTION,
      publisher: {
        "@id": `${SITE_URL}/#organization`,
      },
    },
    {
      "@type": "WebApplication",
      "@id": `${SITE_URL}/#webapp`,
      name: SITE_NAME,
      url: SITE_URL,
      description: SITE_DESCRIPTION,
      applicationCategory: "TravelApplication",
      operatingSystem: "Web",
      offers: {
        "@type": "Offer",
        price: "0",
        priceCurrency: "USD",
      },
      publisher: {
        "@id": `${SITE_URL}/#organization`,
      },
    },
  ],
};

const introGateScript = `
(function() {
  try {
    var params = new URLSearchParams(window.location.search);
    var force = params.get("intro") === "1";
    var guidePreview = params.get("guide") === "1";
    var checkoutPreview = params.get("checkoutNotice") === "1";
    if ((guidePreview || checkoutPreview) && !force) return;
    var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced && !force) return;
    var hasCookie = /(?:^|;\\s*)al_intro_seen=1(?:;|$)/.test(document.cookie || "");
    var hasSession = false;
    try { hasSession = window.sessionStorage.getItem("al_intro_seen") === "1"; } catch (e) {}
    if (force || (!hasCookie && !hasSession)) {
      document.documentElement.dataset.intro = "active";
    }
  } catch (e) {}
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`dark scroll-smooth ${playfairDisplay.variable} ${plusJakartaSans.variable}`}
    >
      <head>
        <link rel="preload" as="image" href="/images/avialedger-logo.png" />
        <script dangerouslySetInnerHTML={{ __html: introGateScript }} />
      </head>
      <body className="font-sans antialiased bg-[#0D0A08] text-[#F6F1E9] selection:bg-[#D4AE6A]/30 selection:text-[#F6F1E9]">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        <IntroSplash />
        <AppShell>{children}</AppShell>
        <Analytics />
      </body>
    </html>
  );
}
