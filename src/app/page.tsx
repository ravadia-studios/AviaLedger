import type { Metadata } from "next";
import { HomePageClient } from "@/components/home/HomePageClient";
import { SITE_DESCRIPTION, SITE_NAME } from "@/lib/site";

export const metadata: Metadata = {
  title: {
    absolute: "AviaLedger — Flight Fare Tracker, Price History & Drop Alerts",
  },
  description: SITE_DESCRIPTION,
  alternates: {
    canonical: "/",
  },
  openGraph: {
    title: "AviaLedger — Flight Fare Tracker, Price History & Drop Alerts",
    description: SITE_DESCRIPTION,
    url: "/",
    siteName: SITE_NAME,
    type: "website",
  },
};

export default function HomePage() {
  return <HomePageClient />;
}
