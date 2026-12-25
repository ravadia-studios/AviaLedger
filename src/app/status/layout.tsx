import type { Metadata } from "next";
import { SITE_NAME } from "@/lib/site";

const STATUS_DESC =
  "Live operational status for automatic flight fare checks, price history charts, and email alerts on AviaLedger.";

export const metadata: Metadata = {
  title: "System Status & Live Updates",
  description: STATUS_DESC,
  alternates: {
    canonical: "/status",
  },
  openGraph: {
    title: "System Status & Live Updates | AviaLedger",
    description: STATUS_DESC,
    url: "/status",
    siteName: SITE_NAME,
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "System Status & Live Updates | AviaLedger",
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
