import { query } from './client.ts';

/**
 * Fixed-window rate limiter backed by the database (works across instances).
 * key must already be a keyed hash — never a raw IP or email.
 */
export async function rateLimit(bucket: string, keyHash: string, limit: number, windowSeconds: number): Promise<{ allowed: boolean; remaining: number }> {
  const now = Math.floor(Date.now() / 1000);
  // LAST_INSERT_ID(expr) hands this statement's own counter back atomically (no second read, no race).
  const { insertId: hits } = await query(
    `INSERT INTO rate_limits (bucket, key_hash, window_start, hits) VALUES ($1, $2, $3, LAST_INSERT_ID(1))
     ON DUPLICATE KEY UPDATE hits = LAST_INSERT_ID(hits + 1)`,
    [bucket, keyHash, now - (now % windowSeconds)],
  );
  if (!(hits >= 1)) throw new Error('Rate limit counter unavailable');
  if (Math.random() < 0.02) await query('DELETE FROM rate_limits WHERE window_start < $1', [now - 86_400]);
  return { allowed: hits <= limit, remaining: Math.max(0, limit - hits) };
}
