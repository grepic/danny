import { randomUUID } from 'node:crypto';
import { query, tx } from './client.ts';
import { DUMMY_HASH, decryptSecret, encryptSecret, hashPassword, randomToken, sha256, verifyPassword, verifyTotp } from './crypto.ts';

export type Role = 'owner' | 'editor' | 'viewer';
export const ROLES: Role[] = ['owner', 'editor', 'viewer'];

export interface User {
  id: string;
  email: string;
  name: string;
  role: Role;
  totp_enabled: boolean;
  disabled: boolean;
  last_login_at: Date | null;
  created_at: Date;
}

/** Permission matrix enforced on the server for every admin action. */
export const PERMISSIONS = {
  'content.read': ['owner', 'editor', 'viewer'],
  'content.edit': ['owner', 'editor'],
  'content.publish': ['owner'],
  'media.upload': ['owner', 'editor'],
  'media.approve': ['owner'],
  'inquiries.read': ['owner', 'editor'],
  'inquiries.manage': ['owner', 'editor'],
  'inquiries.delete': ['owner'],
  'users.manage': ['owner'],
  'audit.read': ['owner'],
  'backup.run': ['owner'],
  'signoff.record': ['owner'],
} as const satisfies Record<string, readonly Role[]>;
export type Permission = keyof typeof PERMISSIONS;

export function can(role: Role, perm: Permission): boolean {
  return (PERMISSIONS[perm] as readonly Role[]).includes(role);
}

const USER_COLS = 'id, email, name, role, totp_enabled, disabled, last_login_at, created_at';
const MAX_FAILED = 5;
const LOCK_MINUTES = 15;

export async function countUsers(): Promise<number> {
  return Number((await query<{ n: string }>('SELECT count(*) n FROM users')).rows[0]!.n);
}

export async function createUser(input: { email: string; name: string; role: Role; password: string }): Promise<User> {
  const hash = await hashPassword(input.password);
  const id = randomUUID();
  await query('INSERT INTO users (id, email, name, role, password_hash) VALUES ($1,$2,$3,$4,$5)', [id, input.email.trim().toLowerCase(), input.name.trim(), input.role, hash]);
  return (await getUser(id))!;
}

export async function listUsers(): Promise<User[]> {
  return (await query<User>(`SELECT ${USER_COLS} FROM users ORDER BY created_at`)).rows;
}

export async function getUser(id: string): Promise<User | null> {
  return (await query<User>(`SELECT ${USER_COLS} FROM users WHERE id=$1`, [id])).rows[0] ?? null;
}

export async function setUserDisabled(id: string, disabled: boolean): Promise<void> {
  await query('UPDATE users SET disabled=$2 WHERE id=$1', [id, disabled]);
  if (disabled) await query('DELETE FROM sessions WHERE user_id=$1', [id]);
}

export async function setUserRole(id: string, role: Role): Promise<void> {
  await query('UPDATE users SET role=$2 WHERE id=$1', [id, role]);
}

export async function changePassword(id: string, password: string): Promise<void> {
  await query('UPDATE users SET password_hash=$2 WHERE id=$1', [id, await hashPassword(password)]);
  await query('DELETE FROM sessions WHERE user_id=$1', [id]);
  await query('DELETE FROM password_resets WHERE user_id=$1', [id]);
}

/* ---------------- Forgotten password ---------------- */
export const RESET_MINUTES = 30;

/** A new link replaces the previous one. Returns null for unknown or disabled accounts (never tell the visitor). */
export async function createPasswordReset(email: string): Promise<{ user: Pick<User, 'id' | 'email'>; token: string } | null> {
  const user = (await query<{ id: string; email: string }>('SELECT id, email FROM users WHERE email=$1 AND disabled=false', [email.trim().toLowerCase()])).rows[0];
  if (!user) return null;
  const token = randomToken(32);
  await query('DELETE FROM password_resets WHERE user_id=$1 OR expires_at < NOW(3)', [user.id]);
  await query(`INSERT INTO password_resets (token_hash, user_id, expires_at) VALUES ($1,$2, NOW(3) + INTERVAL ${RESET_MINUTES} MINUTE)`, [sha256(token), user.id]);
  return { user, token };
}

const VALID_RESET = 'SELECT u.id, u.email FROM password_resets r JOIN users u ON u.id=r.user_id WHERE r.token_hash=$1 AND r.expires_at > NOW(3) AND u.disabled=false';

export async function isPasswordResetValid(token: string): Promise<boolean> {
  return token.length > 0 && token.length <= 100 && (await query(VALID_RESET, [sha256(token)])).rows.length === 1;
}

/** Uses the link once: sets the password, lifts a lock-out and signs the user out everywhere. Two-step verification stays on. */
export async function resetPassword(token: string, password: string): Promise<Pick<User, 'id' | 'email'> | null> {
  if (!token || token.length > 100) return null;
  const hash = await hashPassword(password);
  return tx(async (c) => {
    const user = (await c.query<{ id: string; email: string }>(`${VALID_RESET} FOR UPDATE`, [sha256(token)])).rows[0];
    if (!user) return null;
    await c.query('DELETE FROM password_resets WHERE user_id=$1', [user.id]);
    await c.query('UPDATE users SET password_hash=$2, failed_attempts=0, locked_until=NULL WHERE id=$1', [user.id, hash]);
    await c.query('DELETE FROM sessions WHERE user_id=$1', [user.id]);
    return user;
  });
}

export type LoginResult = { ok: true; user: User; needsMfa: boolean } | { ok: false; reason: 'invalid' | 'locked' };

export async function authenticate(email: string, password: string): Promise<LoginResult> {
  const r = await query<User & { password_hash: string; failed_attempts: number; locked_until: Date | null }>(
    `SELECT ${USER_COLS}, password_hash, failed_attempts, locked_until FROM users WHERE email=$1`,
    [email.trim().toLowerCase()],
  );
  const u = r.rows[0];
  if (!u) {
    await verifyPassword(password, DUMMY_HASH);
    return { ok: false, reason: 'invalid' };
  }
  if (u.locked_until && u.locked_until > new Date()) return { ok: false, reason: 'locked' };
  const valid = await verifyPassword(password, u.password_hash);
  if (!valid || u.disabled) {
    const attempts = u.failed_attempts + 1;
    await query(
      attempts >= MAX_FAILED
        ? `UPDATE users SET failed_attempts=0, locked_until=NOW(3) + INTERVAL ${LOCK_MINUTES} MINUTE WHERE id=$1`
        : 'UPDATE users SET failed_attempts=failed_attempts+1 WHERE id=$1',
      [u.id],
    );
    return { ok: false, reason: attempts >= MAX_FAILED ? 'locked' : 'invalid' };
  }
  await query('UPDATE users SET failed_attempts=0, locked_until=NULL, last_login_at=NOW(3) WHERE id=$1', [u.id]);
  const { password_hash: _ph, failed_attempts: _fa, locked_until: _lu, ...user } = u;
  return { ok: true, user, needsMfa: u.totp_enabled };
}

export async function setPendingTotp(userId: string, secret: string): Promise<void> {
  await query('UPDATE users SET totp_secret=$2, totp_enabled=false WHERE id=$1', [userId, encryptSecret(secret)]);
}

export async function verifyUserTotp(userId: string, code: string): Promise<boolean> {
  const r = await query<{ totp_secret: string | null }>('SELECT totp_secret FROM users WHERE id=$1', [userId]);
  const enc = r.rows[0]?.totp_secret;
  if (!enc) return false;
  return verifyTotp(decryptSecret(enc), code);
}

export async function enableTotp(userId: string): Promise<void> {
  await query('UPDATE users SET totp_enabled=true WHERE id=$1 AND totp_secret IS NOT NULL', [userId]);
}

/* ---------------- Sessions ---------------- */
export const SESSION_HOURS = 8;

export async function createSession(userId: string, mfaPassed: boolean, userAgent: string | null): Promise<string> {
  const token = randomToken(32);
  await query(`INSERT INTO sessions (token_hash, user_id, mfa_passed, expires_at, user_agent) VALUES ($1,$2,$3, NOW(3) + INTERVAL ${SESSION_HOURS} HOUR, $4)`, [sha256(token), userId, mfaPassed, userAgent?.slice(0, 200) ?? null]);
  await query('DELETE FROM sessions WHERE expires_at < NOW(3)');
  return token;
}

export async function getSession(token: string | undefined): Promise<{ user: User; mfaPassed: boolean } | null> {
  if (!token || token.length > 100) return null;
  const r = await query<User & { mfa_passed: boolean }>(
    `SELECT u.id, u.email, u.name, u.role, u.totp_enabled, u.disabled, u.last_login_at, u.created_at, s.mfa_passed
     FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=$1 AND s.expires_at > NOW(3) AND u.disabled=false`,
    [sha256(token)],
  );
  const row = r.rows[0];
  if (!row) return null;
  await query('UPDATE sessions SET last_seen_at=NOW(3) WHERE token_hash=$1', [sha256(token)]);
  const { mfa_passed, ...user } = row;
  return { user, mfaPassed: mfa_passed };
}

export async function markSessionMfa(token: string): Promise<void> {
  await query('UPDATE sessions SET mfa_passed=true WHERE token_hash=$1', [sha256(token)]);
}

export async function deleteSession(token: string): Promise<void> {
  await query('DELETE FROM sessions WHERE token_hash=$1', [sha256(token)]);
}
