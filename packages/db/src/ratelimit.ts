import { query } from './client.ts';

/**
 * Fixed-window rate limiter backed by Postgres (works across instances).
 * key must already be a keyed hash — never a raw IP or email.
 */
export async function rateLimit(bucket: string, keyHash: string, limit: number, windowSeconds: number): Promise<{ allowed: boolean; remaining: number }> {
  const r = await query<{ hits: number }>(
    `INSERT INTO rate_limits (bucket, key_hash, window_start, hits)
     VALUES ($1, $2, to_timestamp(floor(extract(epoch from now()) / $3) * $3), 1)
     ON CONFLICT (bucket, key_hash, window_start) DO UPDATE SET hits = rate_limits.hits + 1
     RETURNING hits`,
    [bucket, keyHash, windowSeconds],
  );
  if (Math.random() < 0.02) await query(`DELETE FROM rate_limits WHERE window_start < now() - interval '1 day'`);
  const hits = r.rows[0]!.hits;
  return { allowed: hits <= limit, remaining: Math.max(0, limit - hits) };
}
