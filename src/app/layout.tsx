import type { Metadata } from "next";
import { Playfair_Display, Plus_Jakarta_Sans } from "next/font/google";
import "@/app/globals.css";
import { AppShell } from "@/components/layout/AppShell";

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

const APP_URL =
  process.env.NEXT_PUBLIC_APP_URL?.trim() || "https://avialedger-zeta.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(APP_URL),
  title: {
    default: "AviaLedger — First Class Fare Intelligence",
    template: "%s · AviaLedger",
  },
  description:
    "Automated INR flight fare monitoring and instant email price-drop alerts by Ravadia Studios.",
  openGraph: {
    title: "AviaLedger — First Class Fare Intelligence",
    description:
      "Automated INR flight fare monitoring and instant email price-drop alerts by Ravadia Studios.",
    url: APP_URL,
    siteName: "AviaLedger",
    type: "website",
  },
  twitter: {
    card: "summary",
    title: "AviaLedger — First Class Fare Intelligence",
    description:
      "Automated INR flight fare monitoring and instant email price-drop alerts by Ravadia Studios.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`dark scroll-smooth ${playfairDisplay.variable} ${plusJakartaSans.variable}`}
    >
      <body className="font-sans antialiased bg-[#0D0A08] text-[#F6F1E9] selection:bg-[#D4AE6A]/30 selection:text-[#F6F1E9]">
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
