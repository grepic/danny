import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { withConnection } from './client.ts';

const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../migrations');
const LOCK = "CONCAT(LEFT(DATABASE(), 40), ':destin-migrate')";

/** Statements end with ";" at the end of a line; "--" comment lines are dropped. */
export function splitStatements(sql: string): string[] {
  return sql
    .replace(/^\s*--.*$/gm, '')
    .split(/;[ \t]*(?:\r?\n|$)/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * MySQL commits every DDL statement implicitly, so a migration cannot be rolled back as a whole.
 * Migrations must therefore be re-runnable (CREATE TABLE IF NOT EXISTS …): after a failure, fix the cause and run again.
 */
export async function migrate(log: (s: string) => void = () => {}): Promise<string[]> {
  return withConnection(async (c) => {
    const lock = (await c.query<{ ok: number | null }>(`SELECT GET_LOCK(${LOCK}, 30) ok`)).rows[0]!.ok;
    if (Number(lock) !== 1) throw new Error('Another migration is running');
    const applied: string[] = [];
    try {
      await c.query('CREATE TABLE IF NOT EXISTS schema_migrations (name VARCHAR(191) PRIMARY KEY, applied_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin');
      const done = new Set((await c.query<{ name: string }>('SELECT name FROM schema_migrations')).rows.map((r) => r.name));
      const files = (await readdir(DIR)).filter((f) => f.endsWith('.sql')).sort();
      for (const f of files) {
        if (done.has(f)) continue;
        try {
          for (const stmt of splitStatements(await readFile(path.join(DIR, f), 'utf8'))) await c.query(stmt);
          await c.query('INSERT INTO schema_migrations (name) VALUES ($1)', [f]);
        } catch (e) {
          throw new Error(`Migration ${f} failed: ${(e as Error).message}`, { cause: e });
        }
        applied.push(f);
        log(`applied ${f}`);
      }
    } finally {
      await c.query(`SELECT RELEASE_LOCK(${LOCK})`).catch(() => {});
    }
    return applied;
  });
}
