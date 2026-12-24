import type { Metadata } from "next";
import { SITE_NAME } from "@/lib/site";

const EVENTS_DESC =
  "Live chronological feed of flight price drops, unusual airfare deals, and fare changes spotted across tracked corridors.";

export const metadata: Metadata = {
  title: "Live Flight Price Drops & Fare Deals",
  description: EVENTS_DESC,
  alternates: {
    canonical: "/events",
  },
  openGraph: {
    title: "Live Flight Price Drops & Fare Deals | AviaLedger",
    description: EVENTS_DESC,
    url: "/events",
    siteName: SITE_NAME,
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Live Flight Price Drops & Fare Deals | AviaLedger",
    description: EVENTS_DESC,
  },
};

export default function EventsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
