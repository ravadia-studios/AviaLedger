import type { Metadata } from "next";
import { getAirportCityName } from "@/lib/airports";
import { formatDisplayDate } from "@/lib/format";
import { SITE_NAME, SITE_URL } from "@/lib/site";

interface ParsedSlug {
  origin: string;
  destination: string;
  originCity: string;
  destCity: string;
  departDate: string;
  formattedDate: string;
}

function parseRouteSlug(slug: string): ParsedSlug | null {
  const match = slug
    .trim()
    .toLowerCase()
    .match(/^([a-z]{3})-([a-z]{3})-(\d{4}-\d{2}-\d{2})$/);
  if (!match) return null;

  const origin = match[1].toUpperCase();
  const destination = match[2].toUpperCase();
  const departDate = match[3];
  return {
    origin,
    destination,
    originCity: getAirportCityName(origin),
    destCity: getAirportCityName(destination),
    departDate,
    formattedDate: formatDisplayDate(departDate),
  };
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const parsed = parseRouteSlug(slug);

  if (!parsed) {
    return {
      title: "Flight Route Price History",
      description:
        "Inspect live flight fare step-chart history, typical fare range, and set double opt-in email drop alerts on AviaLedger.",
      alternates: {
        canonical: `/route/${slug}`,
      },
    };
  }

  const title = `${parsed.originCity} (${parsed.origin}) to ${parsed.destCity} (${parsed.destination}) Flight Price History (${parsed.formattedDate})`;
  const description = `Track live airfare history, typical range, all-time lows, and email price-drop alerts for ${parsed.originCity} (${parsed.origin}) to ${parsed.destCity} (${parsed.destination}) departing ${parsed.formattedDate}.`;

  return {
    title,
    description,
    alternates: {
      canonical: `/route/${slug}`,
    },
    openGraph: {
      title: `${title} | ${SITE_NAME}`,
      description,
      url: `/route/${slug}`,
      siteName: SITE_NAME,
      type: "website",
      images: [
        {
          url: "/opengraph-image",
          width: 1200,
          height: 630,
          alt: "AviaLedger: Live Flight Fare History and Price Drop Alerts",
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: `${title} | ${SITE_NAME}`,
      description,
      images: ["/twitter-image"],
    },
  };
}

export default async function RouteDetailLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const parsed = parseRouteSlug(slug);

  const routeLabel = parsed
    ? `${parsed.origin} to ${parsed.destination} (${parsed.formattedDate})`
    : "Route Price History";

  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: SITE_NAME,
        item: SITE_URL,
      },
      {
        "@type": "ListItem",
        position: 2,
        name: routeLabel,
        item: `${SITE_URL}/route/${slug}`,
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      {children}
    </>
  );
}
