import type { Metadata } from "next";
import "@/app/globals.css";
import { AppShell } from "@/components/layout/AppShell";

export const metadata: Metadata = {
  title: "AviaLedger — Historical Flight Price Tracker | Ravadia Studios",
  description:
    "Zero-cost multi-user historical flight price tracker pinned to India POS (INR) with SCD Type 2 fare intervals and rolling MAD anomaly detection.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="font-sans antialiased bg-[#08090C] text-zinc-100 selection:bg-[#00B8EE]/30 selection:text-white">
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
