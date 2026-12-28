import type { BrandId } from '@destin/core';
import { validateOverride } from '@destin/core';
import { query, tx } from './client.ts';
import { audit, type Actor } from './audit.ts';

export interface OverrideRow {
  brand: BrandId;
  key: string;
  draft: unknown;
  published: unknown;
  draft_updated_at: Date | null;
  published_at: Date | null;
}

export async function getPublishedOverrides(brand: BrandId): Promise<Record<string, unknown>> {
  const r = await query<{ key: string; published: unknown }>('SELECT `key`, published FROM content_overrides WHERE brand=$1 AND published IS NOT NULL', [brand]);
  return Object.fromEntries(r.rows.map((x) => [x.key, x.published]));
}

/** Day (UTC) each value was last published or withdrawn. */
export async function getPublishedDates(brand: BrandId): Promise<Record<string, string>> {
  const r = await query<{ key: string; published_at: Date }>('SELECT `key`, published_at FROM content_overrides WHERE brand=$1 AND published_at IS NOT NULL', [brand]);
  return Object.fromEntries(r.rows.map((x) => [x.key, x.published_at.toISOString().slice(0, 10)]));
}

/** Draft view: published values overlaid with pending drafts (used for authenticated preview). */
export async function getDraftOverrides(brand: BrandId): Promise<Record<string, unknown>> {
  const r = await query<{ key: string; published: unknown; draft: unknown }>('SELECT `key`, published, draft FROM content_overrides WHERE brand=$1', [brand]);
  return Object.fromEntries(r.rows.filter((x) => x.draft !== null || x.published !== null).map((x) => [x.key, x.draft ?? x.published]));
}

export async function listOverrides(brand: BrandId): Promise<OverrideRow[]> {
  return (await query<OverrideRow>('SELECT brand, `key`, draft, published, draft_updated_at, published_at FROM content_overrides WHERE brand=$1 ORDER BY `key`', [brand])).rows;
}

export async function saveDraft(actor: Actor, brand: BrandId, key: string, value: unknown): Promise<{ ok: true } | { ok: false; error: string }> {
  const v = validateOverride(brand, key, value);
  if (!v.ok) return v;
  await tx(async (c) => {
    await c.query(
      'INSERT INTO content_overrides (brand, `key`, draft, draft_updated_by, draft_updated_at) VALUES ($1,$2,$3,$4,NOW(3)) ' +
        'ON DUPLICATE KEY UPDATE draft=$3, draft_updated_by=$4, draft_updated_at=NOW(3)',
      [brand, key, JSON.stringify(v.value), actor.id],
    );
    await c.query('INSERT INTO content_history (brand, `key`, action, value, actor) VALUES ($1,$2,$3,$4,$5)', [brand, key, 'draft', JSON.stringify(v.value), actor.id]);
  });
  await audit(actor, 'content.draft', `${brand}:${key}`);
  return { ok: true };
}

export async function publishDraft(actor: Actor, brand: BrandId, key: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const row = (await query<{ draft: unknown }>('SELECT draft FROM content_overrides WHERE brand=$1 AND `key`=$2', [brand, key])).rows[0];
  if (!row || row.draft === null) return { ok: false, error: 'No draft to publish' };
  const v = validateOverride(brand, key, row.draft);
  if (!v.ok) return v;
  await tx(async (c) => {
    // MySQL evaluates SET left to right: published must be assigned before draft is cleared.
    await c.query('UPDATE content_overrides SET published=draft, draft=NULL, published_by=$3, published_at=NOW(3) WHERE brand=$1 AND `key`=$2', [brand, key, actor.id]);
    await c.query('INSERT INTO content_history (brand, `key`, action, value, actor) VALUES ($1,$2,$3,$4,$5)', [brand, key, 'publish', JSON.stringify(v.value), actor.id]);
  });
  await audit(actor, 'content.publish', `${brand}:${key}`);
  return { ok: true };
}

export async function discardDraft(actor: Actor, brand: BrandId, key: string): Promise<void> {
  await query('UPDATE content_overrides SET draft=NULL WHERE brand=$1 AND `key`=$2', [brand, key]);
  await query('INSERT INTO content_history (brand, `key`, action, actor) VALUES ($1,$2,$3,$4)', [brand, key, 'discard', actor.id]);
  await audit(actor, 'content.discard', `${brand}:${key}`);
}

/** Revert to the seed value (removes the published override). */
export async function unpublish(actor: Actor, brand: BrandId, key: string): Promise<void> {
  await query('UPDATE content_overrides SET published=NULL, published_at=NOW(3), published_by=$3 WHERE brand=$1 AND `key`=$2', [brand, key, actor.id]);
  await query('INSERT INTO content_history (brand, `key`, action, actor) VALUES ($1,$2,$3,$4)', [brand, key, 'unpublish', actor.id]);
  await audit(actor, 'content.unpublish', `${brand}:${key}`);
}

export async function contentHistory(brand: BrandId, key: string): Promise<{ action: string; value: unknown; at: Date; actor_email: string | null }[]> {
  return (
    await query(
      'SELECT h.action, h.value, h.at, u.email actor_email FROM content_history h LEFT JOIN users u ON u.id=h.actor WHERE h.brand=$1 AND h.`key`=$2 ORDER BY h.at DESC, h.id DESC LIMIT 50',
      [brand, key],
    )
  ).rows as never;
}
