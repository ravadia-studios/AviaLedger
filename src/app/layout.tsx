import type { Metadata } from "next";
import "@/app/globals.css";
import { AppShell } from "@/components/layout/AppShell";

export const metadata: Metadata = {
  title: "AviaLedger — Flight Fare Tracker & Price Drop Alerts",
  description:
    "Automatic flight fare monitoring and email price-drop alerts in INR by Ravadia Studios.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="font-sans antialiased bg-[#06080D] text-[#F5F7FA] selection:bg-[#00B8EE]/30 selection:text-white">
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
