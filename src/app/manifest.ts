import type { MetadataRoute } from "next";
import { SITE_NAME } from "@/lib/site";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${SITE_NAME} — Luxury Flight Fare Tracker`,
    short_name: SITE_NAME,
    description:
      "Automated flight fare history, global corridor tracking, and verified email price-drop alerts by Ravadia Studios.",
    start_url: "/",
    display: "standalone",
    background_color: "#0D0A08",
    theme_color: "#0D0A08",
    icons: [
      {
        src: "/icon.png",
        sizes: "64x64",
        type: "image/png",
      },
      {
        src: "/apple-icon.png",
        sizes: "180x180",
        type: "image/png",
      },
      {
        src: "/images/avialedger-logo.png",
        sizes: "256x256",
        type: "image/png",
      },
    ],
  };
}
