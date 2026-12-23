import React from "react";

interface BrandLogoProps {
  size?: number;
  className?: string;
}

/**
 * AviaLedger Split-Wing Ledger "A" brand mark.
 * Renders the crisp transparent pure-white emblem seamlessly on dark espresso chrome.
 */
export function BrandLogo({ size = 28, className = "" }: BrandLogoProps) {
  return (
    <img
      src="/images/avialedger-logo.png"
      alt="AviaLedger"
      width={size}
      height={size}
      decoding="async"
      className={`shrink-0 object-contain opacity-95 group-hover:opacity-100 transition-opacity ${className}`}
    />
  );
}
