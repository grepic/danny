import { query } from './client.ts';
import { audit, type Actor } from './audit.ts';

export async function getSignoffs(): Promise<Record<string, string>> {
  const r = await query<{ key: string; signed_at: Date }>('SELECT `key`, signed_at FROM signoffs');
  return Object.fromEntries(r.rows.map((x) => [x.key, x.signed_at.toISOString()]));
}

export async function listSignoffs(): Promise<{ key: string; signed_at: Date; email: string | null; note: string | null }[]> {
  return (await query('SELECT s.`key`, s.signed_at, u.email, s.note FROM signoffs s LEFT JOIN users u ON u.id=s.signed_by ORDER BY s.`key`')).rows as never;
}

export async function recordSignoff(actor: Actor, key: string, note: string): Promise<void> {
  await query('INSERT INTO signoffs (`key`, signed_by, note) VALUES ($1,$2,$3) ON DUPLICATE KEY UPDATE signed_by=$2, note=$3, signed_at=NOW(3)', [key, actor.id, note.slice(0, 500)]);
  await audit(actor, 'signoff.record', key);
}

export async function revokeSignoff(actor: Actor, key: string): Promise<void> {
  await query('DELETE FROM signoffs WHERE `key`=$1', [key]);
  await audit(actor, 'signoff.revoke', key);
}
