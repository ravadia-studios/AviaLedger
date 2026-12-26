export const SITE_URL = (
  process.env.NEXT_PUBLIC_APP_URL?.trim() || "https://avialedger.vercel.app"
).replace(/\/+$/, "");

export const SITE_NAME = "AviaLedger";
export const PUBLISHER_NAME = "Ravadia Studios";
export const CONTACT_EMAIL =
  process.env.NEXT_PUBLIC_CONTACT_EMAIL?.trim() ||
  "support.ravadiastudios@gmail.com";

export const SITE_DESCRIPTION =
  "Track flight price history, spot real price drops, check global routes in your local currency, and get verified email alerts.";

export const LAUNCH_DATE_ISO = "2026-12-24T00:00:00.000Z";
