import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { BrandLogo } from "@/components/ui/BrandLogo";

export default function NotFound() {
  return (
    <div className="min-h-[60vh] flex items-center justify-center px-4">
      <div className="glass-bronze rounded-3xl max-w-md w-full p-8 sm:p-10 text-center space-y-5">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#16110D] border border-[#E8D6B3]/18">
          <BrandLogo size={28} />
        </div>

        <div className="space-y-2">
          <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#E6C999]">
            404 · Route Not Found
          </div>
          <h1 className="font-editorial text-3xl font-semibold text-[#F6F1E9]">
            This departure isn&apos;t on our board.
          </h1>
          <p className="text-sm text-[#A89C8E] leading-relaxed">
            The page you requested may have moved or no longer exists. Head back
            to your tracked flights to view live INR fares.
          </p>
        </div>

        <div className="pt-2">
          <Link
            href="/"
            className="btn-champagne inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-xs font-semibold"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Tracked Routes
          </Link>
        </div>
      </div>
    </div>
  );
}
