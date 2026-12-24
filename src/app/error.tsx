"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { RefreshCw } from "lucide-react";
import { BrandLogo } from "@/components/ui/BrandLogo";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("AviaLedger render error:", error?.digest || error?.message);
  }, [error]);

  return (
    <div className="min-h-[60vh] flex items-center justify-center px-4">
      <div className="glass-bronze rounded-3xl max-w-md w-full p-8 sm:p-10 text-center space-y-5">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#16110D] border border-[#E8D6B3]/18">
          <BrandLogo size={28} />
        </div>

        <div className="space-y-2">
          <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#F07167]">
            Something Went Wrong
          </div>
          <h1 className="font-editorial text-3xl font-semibold text-[#F6F1E9]">
            We hit unexpected turbulence.
          </h1>
          <p className="text-sm text-[#A89C8E] leading-relaxed">
            An unexpected error prevented this view from loading. Try refreshing
            or return to your tracked routes.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => reset()}
            className="btn-champagne inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Try Again
          </button>
          <Link
            href="/"
            className="inline-flex items-center rounded-full border border-[#E8D6B3]/18 bg-[#221B15] px-5 py-2.5 text-xs font-medium text-[#F6F1E9] hover:border-[#E8D6B3]/35 transition-colors"
          >
            All Routes
          </Link>
        </div>
      </div>
    </div>
  );
}
