export const SITE_URL = (
  process.env.NEXT_PUBLIC_APP_URL?.trim() || "https://avialedger.vercel.app"
).replace(/\/+$/, "");

export const SITE_NAME = "AviaLedger";
export const PUBLISHER_NAME = "Ravadia Studios";
export const CONTACT_EMAIL =
  process.env.NEXT_PUBLIC_CONTACT_EMAIL?.trim() || "privacy@ravadiastudios.com";

export const SITE_DESCRIPTION =
  "Track flight fare histories, spot real price drops, explore global corridors in your local currency, and get verified email drop alerts.";

export const LAUNCH_DATE_ISO = "2026-12-24T00:00:00.000Z";
