import type { Metadata } from "next";
import { SITE_NAME } from "@/lib/site";

const STATUS_DESC =
  "Live system health, tracked corridor count, fare snapshot volume, and recent automated price check telemetry for AviaLedger.";

export const metadata: Metadata = {
  title: "System Status & Fare Poller Telemetry",
  description: STATUS_DESC,
  alternates: {
    canonical: "/status",
  },
  openGraph: {
    title: "System Status & Fare Poller Telemetry | AviaLedger",
    description: STATUS_DESC,
    url: "/status",
    siteName: SITE_NAME,
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "System Status & Fare Poller Telemetry | AviaLedger",
    description: STATUS_DESC,
  },
};

export default function StatusLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
