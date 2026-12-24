import { JSON_COLUMNS, query, tx } from './client.ts';

export const BACKUP_VERSION = 1;
const TABLES = ['content_overrides', 'content_history', 'media_assets', 'media_slot_assignments', 'signoffs'] as const;

/**
 * Logical backup of editorial data (JSON). Users/sessions/inquiries are excluded by default:
 * credentials and personal data belong in encrypted database backups (mysqldump or phpMyAdmin export), see docs/OPERATIONS.md.
 * Media files must be backed up together with MEDIA_STORAGE_DIR.
 */
export async function exportBackup(): Promise<{ version: number; created_at: string; tables: Record<string, unknown[]> }> {
  const tables: Record<string, unknown[]> = {};
  for (const t of TABLES) tables[t] = (await query(`SELECT * FROM ${t}`)).rows.map((r) => ({ ...r, created_by: undefined, approved_by: undefined, assigned_by: undefined, signed_by: undefined, actor: undefined, draft_updated_by: undefined, published_by: undefined }));
  return { version: BACKUP_VERSION, created_at: new Date().toISOString(), tables };
}

/** ISO strings from the JSON file → values MySQL accepts (also reads backups made by the former PostgreSQL version). */
function toColumn(k: string, v: unknown): unknown {
  if (v === null) return null;
  if (JSON_COLUMNS.has(k)) return JSON.stringify(v);
  if (k === 'captured_on') return String(v).slice(0, 10);
  if ((k === 'at' || k.endsWith('_at')) && typeof v === 'string') return new Date(v);
  return v;
}

export async function restoreBackup(data: { version: number; tables: Record<string, Record<string, unknown>[]> }): Promise<Record<string, number>> {
  if (data.version !== BACKUP_VERSION) throw new Error('Unsupported backup version');
  const counts: Record<string, number> = {};
  await tx(async (c) => {
    for (const t of [...TABLES].reverse()) await c.query(`DELETE FROM ${t}`);
    for (const t of TABLES) {
      const rows = data.tables[t] ?? [];
      for (const row of rows) {
        const safe = Object.keys(row).filter((k) => row[k] !== undefined && /^[a-z_0-9]+$/.test(k));
        const vals = safe.map((k) => toColumn(k, row[k]));
        await c.query(`INSERT INTO ${t} (${safe.map((k) => `\`${k}\``).join(',')}) VALUES (${safe.map((_, i) => `$${i + 1}`).join(',')})`, vals);
      }
      counts[t] = rows.length;
    }
  });
  return counts;
}
