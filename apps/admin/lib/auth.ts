import 'server-only';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { can, getSession, hasDatabase, type Permission, type User } from '@destin/db';

export const COOKIE = process.env.DEPLOY_ENV === 'production' ? '__Host-destin_admin' : 'destin_admin';

export function mfaRequired(): boolean {
  // MFA is mandatory unless explicitly disabled for local development.
  return !(process.env.ADMIN_REQUIRE_MFA === 'false' && process.env.DEPLOY_ENV !== 'production');
}

export async function setSessionCookie(token: string) {
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.DEPLOY_ENV === 'production' || process.env.ADMIN_COOKIE_SECURE === 'true',
    sameSite: 'strict',
    path: '/',
    maxAge: 8 * 3600,
  });
}

export async function sessionToken(): Promise<string | undefined> {
  return (await cookies()).get(COOKIE)?.value;
}

export async function currentSession() {
  if (!hasDatabase()) return null;
  return getSession(await sessionToken());
}

/** Gate every admin page and action. Authorization is always checked on the server. */
export async function requireUser(perm?: Permission, opts: { allowMfaSetup?: boolean } = {}): Promise<User> {
  const s = await currentSession();
  if (!s) redirect('/login');
  if (s.user.totp_enabled && !s.mfaPassed) redirect('/login/mfa');
  if (!s.user.totp_enabled && mfaRequired() && !opts.allowMfaSetup) redirect('/account/mfa');
  if (perm && !can(s.user.role, perm)) redirect('/?denied=1');
  return s.user;
}

export async function clientKey(): Promise<string> {
  const h = await headers();
  return process.env.TRUST_PROXY === 'true' ? h.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown' : h.get('x-real-ip') || 'direct';
}

export const actor = (u: Pick<User, 'id' | 'email'>) => ({ id: u.id, email: u.email });

export function publicUrl(brand: 'aloha' | 'rent-boats'): string {
  return (brand === 'aloha' ? process.env.ALOHA_PUBLIC_URL || 'http://localhost:3001' : process.env.RENT_BOATS_PUBLIC_URL || 'http://localhost:3002').replace(/\/$/, '');
}
