import { query } from './client.ts';

export interface Actor {
  id: string;
  email: string;
}

const REDACT = /(password|secret|token|totp|email|phone|message)/i;

function redact(details: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(details)) out[k] = REDACT.test(k) ? '[redacted]' : v;
  return out;
}

export async function audit(actor: Actor | null, action: string, target: string | null, details: Record<string, unknown> = {}): Promise<void> {
  await query('INSERT INTO audit_log (actor_id, actor_email, action, target, details) VALUES ($1,$2,$3,$4,$5)', [
    actor?.id ?? null,
    actor?.email ?? null,
    action,
    target,
    JSON.stringify(redact(details)),
  ]);
}

export async function listAudit(limit = 200): Promise<{ id: number; at: Date; actor_email: string | null; action: string; target: string | null; details: unknown }[]> {
  return (await query('SELECT id, at, actor_email, action, target, details FROM audit_log ORDER BY at DESC, id DESC LIMIT ' + Math.max(1, Math.trunc(limit)))).rows as never;
}
