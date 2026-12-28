import mysql, { type FieldPacket, type PoolConnection, type ResultSetHeader, type RowDataPacket } from 'mysql2/promise';

/**
 * MySQL 8 / MariaDB 10.6+ access. Conventions used by every query in this package:
 *  - placeholders are written $1, $2, … (reusable, order-independent) and sent as real prepared-statement parameters;
 *  - all timestamps are UTC — each connection sets time_zone='+00:00', so NOW(3) is UTC whatever the host is configured to;
 *  - JSON is stored in LONGTEXT (native JSON behaves differently on MySQL and MariaDB) and parsed here by column name;
 *  - TINYINT(1) comes back as boolean, DATE as 'YYYY-MM-DD', DATETIME as Date.
 */
export const JSON_COLUMNS: ReadonlySet<string> = new Set(['draft', 'published', 'value', 'variants', 'details']);

export type Row = Record<string, unknown>;
export interface Result<T> {
  rows: T[];
  /** Rows returned (SELECT) or matched (UPDATE / DELETE). */
  rowCount: number;
  insertId: number;
}
export interface Client {
  query<T = Row>(text: string, params?: unknown[]): Promise<Result<T>>;
}

let pool: mysql.Pool | null = null;

export function hasDatabase(): boolean {
  return Boolean(process.env.DATABASE_URL);
}

const SESSION_SQL =
  "SET SESSION time_zone='+00:00', sql_mode='STRICT_TRANS_TABLES,NO_ZERO_IN_DATE,NO_ZERO_DATE,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION'";

/**
 * MySQL 8's default login (caching_sha2_password) without TLS needs the server's public key, which a network attacker
 * could swap to steal the password. Safe on the same machine; elsewhere use TLS or opt in for a trusted private network.
 */
export function mayFetchServerKey(uri: string): boolean {
  if (process.env.DATABASE_ALLOW_PUBLIC_KEY === 'true') return true;
  return ['localhost', '127.0.0.1', '[::1]'].includes(new URL(uri).hostname);
}

export function getPool(): mysql.Pool {
  const uri = process.env.DATABASE_URL;
  if (!uri) throw new Error('DATABASE_URL is not configured');
  if (!/^(mysql|mariadb):\/\//.test(uri)) throw new Error('DATABASE_URL must look like mysql://user:password@host:3306/database');
  if (!pool) {
    const max = Number(process.env.DATABASE_POOL_MAX || 5);
    pool = mysql.createPool({
      uri: uri.replace(/^mariadb:/, 'mysql:'),
      connectionLimit: max,
      maxIdle: max,
      idleTimeout: 10_000,
      // An unreachable database must not keep visitors waiting; pages then come from the last published copy.
      connectTimeout: 4_000,
      ssl: process.env.DATABASE_SSL === 'require' ? { rejectUnauthorized: true } : undefined,
      allowPublicKeyRetrieval: mayFetchServerKey(uri),
      charset: 'utf8mb4_bin',
      timezone: 'Z',
      dateStrings: ['DATE'],
      typeCast: (field, next) => {
        if (field.type === 'TINY' && field.length === 1) {
          const v = next();
          return v === null ? null : Number(v) === 1;
        }
        return next();
      },
    });
    // Queued before the caller's first statement. Without it dates and validation would depend on host defaults.
    pool.pool.on('connection', (c) => {
      c.query(SESSION_SQL, (err) => {
        if (err) c.destroy();
      });
    });
  }
  return pool;
}

/** $1-style placeholders → positional "?" with parameters repeated/reordered to match. */
export function toPositional(text: string, params: unknown[]): { sql: string; values: unknown[] } {
  const values: unknown[] = [];
  const sql = text.replace(/\$(\d+)/g, (_, n: string) => {
    const i = Number(n) - 1;
    if (i < 0 || i >= params.length) throw new Error(`Missing SQL parameter $${n}`);
    const v = params[i];
    values.push(v === undefined ? null : typeof v === 'boolean' ? Number(v) : v);
    return '?';
  });
  return { sql, values };
}

type Runner = { execute(sql: string, values: never): Promise<[unknown, FieldPacket[]]> };

async function run<T>(conn: Runner, text: string, params: unknown[]): Promise<Result<T>> {
  const { sql, values } = toPositional(text, params);
  const [res] = await conn.execute(sql, values as never);
  if (!Array.isArray(res)) {
    const h = res as ResultSetHeader;
    return { rows: [], rowCount: h.affectedRows, insertId: h.insertId };
  }
  const rows = (res as RowDataPacket[]).map((r) => {
    const out: Row = { ...r };
    for (const k of Object.keys(out)) if (JSON_COLUMNS.has(k) && typeof out[k] === 'string') out[k] = JSON.parse(out[k] as string);
    return out;
  });
  return { rows: rows as T[], rowCount: rows.length, insertId: 0 };
}

export async function query<T = Row>(text: string, params: unknown[] = []): Promise<Result<T>> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await run<T>(getPool() as Runner, text, params);
    } catch (e) {
      // A deadlock victim is rolled back completely, so a single autocommit statement is safe to repeat.
      if ((e as { code?: string }).code !== 'ER_LOCK_DEADLOCK' || attempt >= 4) throw e;
      await new Promise((r) => setTimeout(r, attempt * 15));
    }
  }
}

const wrap = (conn: PoolConnection): Client => ({ query: <T = Row>(text: string, params: unknown[] = []) => run<T>(conn as Runner, text, params) });

/** Run fn on one dedicated connection (locks, session state). */
export async function withConnection<T>(fn: (c: Client) => Promise<T>): Promise<T> {
  const conn = await getPool().getConnection();
  try {
    return await fn(wrap(conn));
  } finally {
    conn.release();
  }
}

export async function tx<T>(fn: (c: Client) => Promise<T>): Promise<T> {
  const conn = await getPool().getConnection();
  try {
    await conn.beginTransaction();
    const r = await fn(wrap(conn));
    await conn.commit();
    return r;
  } catch (e) {
    await conn.rollback().catch(() => {});
    throw e;
  } finally {
    conn.release();
  }
}

export async function closePool(): Promise<void> {
  if (pool) await pool.end();
  pool = null;
}
