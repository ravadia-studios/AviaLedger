import { neon, type NeonQueryFunction } from "@neondatabase/serverless";

export type NeonSqlClient = NeonQueryFunction<false, false>;

/**
 * Returns a Neon HTTP SQL client when DATABASE_URL is configured,
 * or null in local/mock-only environments.
 */
export function getSql(): NeonSqlClient | null {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) return null;
  return neon(url);
}
