import type { MetadataRoute } from "next";
import { getSql } from "@/lib/db/neon";
import { buildRouteSlug } from "@/lib/format";
import { LAUNCH_DATE_ISO, SITE_URL } from "@/lib/site";

export const dynamic = "force-dynamic";

function toDateOnly(value: unknown): string {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value ?? "").slice(0, 10);
}

function toValidDate(value: unknown, fallback: Date): Date {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value;
  const parsed = new Date(String(value ?? ""));
  return Number.isNaN(parsed.getTime()) ? fallback : parsed;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticLastMod = new Date(LAUNCH_DATE_ISO);

  const staticEntries: MetadataRoute.Sitemap = [
    {
      url: `${SITE_URL}/`,
      lastModified: staticLastMod,
      changeFrequency: "hourly",
      priority: 1,
    },
    {
      url: `${SITE_URL}/events`,
      lastModified: staticLastMod,
      changeFrequency: "hourly",
      priority: 0.8,
    },
    {
      url: `${SITE_URL}/status`,
      lastModified: staticLastMod,
      changeFrequency: "daily",
      priority: 0.5,
    },
    {
      url: `${SITE_URL}/privacy`,
      lastModified: staticLastMod,
      changeFrequency: "monthly",
      priority: 0.3,
    },
    {
      url: `${SITE_URL}/terms`,
      lastModified: staticLastMod,
      changeFrequency: "monthly",
      priority: 0.3,
    },
    {
      url: `${SITE_URL}/disclaimer`,
      lastModified: staticLastMod,
      changeFrequency: "monthly",
      priority: 0.3,
    },
  ];

  const sql = getSql();
  if (!sql) return staticEntries;

  try {
    const rows = await sql`
      SELECT
        origin,
        destination,
        depart_date,
        COALESCE(last_checked_at, created_at) AS last_mod
      FROM tracked_routes
      WHERE subscriber_count > 0
      ORDER BY depart_date ASC
    `;

    const seen = new Set<string>();
    const routeEntries: MetadataRoute.Sitemap = [];
    for (const row of rows) {
      const origin = String(row.origin ?? "").trim().toUpperCase();
      const destination = String(row.destination ?? "").trim().toUpperCase();
      const departDate = toDateOnly(row.depart_date);
      if (!origin || !destination || !departDate) continue;

      const slug = buildRouteSlug(origin, destination, departDate);
      if (seen.has(slug)) continue;
      seen.add(slug);

      routeEntries.push({
        url: `${SITE_URL}/route/${slug}`,
        lastModified: toValidDate(row.last_mod, staticLastMod),
        changeFrequency: "hourly",
        priority: 0.9,
      });
    }

    return [...staticEntries, ...routeEntries];
  } catch {
    return staticEntries;
  }
}
