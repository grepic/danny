'use server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { brands, defaultCompare, defaultMenu, destinToday, findField, routePath, slugProblem, STRUCTURED_KINDS, validateOverride, parsePriceTableForm, REQUIRED_SIGNOFFS, type BrandId, type CustomPage } from '@destin/core';
import {
  adminUrl, assignSlot, audit, authenticate, changePassword, createPasswordReset, createSession, createUser, deleteAsset, deleteInquiry, deleteSession, deliverInternal, discardDraft,
  enableTotp, generateTotpSecret, getSession, keyedHash, publishDraft, rateLimit, recordSignoff, resetLink, resetPassword, restoreBackup, revokeSignoff,
  saveDraft, setPendingTotp, setRights, setUserDisabled, setUserRole, unpublish, updateAssetMeta, updateInquiry, uploadAsset, verifyUserTotp,
  mailMode, RESET_MINUTES, RESET_SUBJECT, type InquiryStatus, type Role,
} from '@destin/db';
import { actor, clientKey, requireUser, sessionToken, setSessionCookie } from '../lib/auth';
import { adminPages, findAdminPage, hrefsIn, overrideRows, sameValue } from '../lib/pages';
import { cookies } from 'next/headers';
import { after } from 'next/server';
import { COOKIE } from '../lib/auth';

const str = (fd: FormData, k: string, max = 500) => String(fd.get(k) ?? '').trim().slice(0, max);
const brandOf = (fd: FormData): BrandId => (fd.get('brand') === 'rent-boats' ? 'rent-boats' : 'aloha');

/* ---------------- Authentication ---------------- */

export async function loginAction(_: unknown, fd: FormData): Promise<{ error?: string }> {
  const rl = await rateLimit('admin-login', keyedHash(await clientKey()), 10, 900);
  if (!rl.allowed) return { error: 'Too many attempts. Try again in 15 minutes.' };
  const r = await authenticate(str(fd, 'email', 200), String(fd.get('password') ?? ''));
  if (!r.ok) {
    await audit(null, 'auth.login.failed', null, { reason: r.reason });
    return { error: r.reason === 'locked' ? 'Account temporarily locked after repeated failures.' : 'Email or password is incorrect.' };
  }
  const token = await createSession(r.user.id, false, null);
  await setSessionCookie(token);
  await audit(actor(r.user), 'auth.login', r.user.id);
  redirect(r.needsMfa ? '/login/mfa' : '/');
}

export async function mfaAction(_: unknown, fd: FormData): Promise<{ error?: string }> {
  const token = await sessionToken();
  const s = await getSession(token);
  if (!s || !token) redirect('/login');
  const rl = await rateLimit('admin-mfa', keyedHash(s.user.id), 6, 300);
  if (!rl.allowed) return { error: 'Too many codes. Wait five minutes.' };
  if (!(await verifyUserTotp(s.user.id, str(fd, 'code', 6)))) {
    await audit(actor(s.user), 'auth.mfa.failed', s.user.id);
    return { error: 'That code is not valid.' };
  }
  // Rotate the session after the second factor.
  await deleteSession(token);
  await setSessionCookie(await createSession(s.user.id, true, null));
  await audit(actor(s.user), 'auth.mfa.passed', s.user.id);
  redirect('/');
}

/** The answer is the same whether the account exists or not, and the e-mail is sent after the response (no timing hint). */
export async function requestReset(_: unknown, fd: FormData): Promise<{ error?: string; ok?: string }> {
  if (mailMode() === 'none' || !adminUrl()) return { error: 'E-mail is not set up on this server.' };
  const email = str(fd, 'email', 200).toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { error: 'Enter a valid email address.' };
  if (!(await rateLimit('admin-reset-ip', keyedHash(await clientKey()), 10, 3600)).allowed) return { error: 'Too many requests. Try again in an hour.' };
  if ((await rateLimit('admin-reset-mail', keyedHash(email), 3, 3600)).allowed) {
    after(async () => {
      try {
        const r = await createPasswordReset(email);
        if (!r) return;
        const sent = await deliverInternal(r.user.email, RESET_SUBJECT, `Someone asked for a new password for the Destin admin.\n\nChoose a new password here (the link works once, for ${RESET_MINUTES} minutes):\n${resetLink(r.token)}\n\nIf it was not you, ignore this e-mail. Your password stays the same.`);
        await audit(null, 'auth.reset.request', r.user.id, { delivery: sent });
      } catch (e) {
        console.error('[admin] password reset e-mail failed:', (e as Error).message.split('\n')[0]);
      }
    });
  }
  return { ok: 'If an account with this address exists, we have sent it a link. Check your inbox and spam folder.' };
}

export async function finishReset(_: unknown, fd: FormData): Promise<{ error?: string; ok?: string }> {
  if (!(await rateLimit('admin-reset-use', keyedHash(await clientKey()), 20, 3600)).allowed) return { error: 'Too many requests. Try again in an hour.' };
  const pw = String(fd.get('password') ?? '');
  if (pw.length < 12) return { error: 'Use at least 12 characters.' };
  if (pw.length > 200) return { error: 'Use at most 200 characters.' };
  if (pw !== String(fd.get('confirm') ?? '')) return { error: 'Passwords do not match.' };
  const user = await resetPassword(String(fd.get('token') ?? ''), pw);
  if (!user) return { error: 'This link has expired or was already used. Ask for a new one.' };
  await audit(actor(user), 'auth.reset.done', user.id);
  if (mailMode() !== 'none') after(() => deliverInternal(user.email, 'Your Destin admin password was changed', 'The password of your Destin admin account was just changed and all devices were signed out.\n\nIf it was not you, tell the website owner immediately.').then(() => {}, () => {}));
  redirect('/login?reset=1');
}

export async function startMfaEnrolment(): Promise<void> {
  const u = await requireUser(undefined, { allowMfaSetup: true });
  await setPendingTotp(u.id, generateTotpSecret());
  await audit(actor(u), 'auth.mfa.enrol.start', u.id);
  redirect('/account/mfa?step=verify');
}

export async function confirmMfaEnrolment(_: unknown, fd: FormData): Promise<{ error?: string }> {
  const u = await requireUser(undefined, { allowMfaSetup: true });
  if (!(await verifyUserTotp(u.id, str(fd, 'code', 6)))) return { error: 'Code did not match. Check the time on your phone and try again.' };
  await enableTotp(u.id);
  const token = await sessionToken();
  if (token) await deleteSession(token);
  await setSessionCookie(await createSession(u.id, true, null));
  await audit(actor(u), 'auth.mfa.enrol.complete', u.id);
  redirect('/');
}

export async function logoutAction(): Promise<void> {
  const token = await sessionToken();
  if (token) await deleteSession(token);
  (await cookies()).delete(COOKIE);
  redirect('/login');
}

export async function changeOwnPassword(_: unknown, fd: FormData): Promise<{ error?: string; ok?: string }> {
  const u = await requireUser();
  const pw = String(fd.get('password') ?? '');
  if (pw.length < 12) return { error: 'Use at least 12 characters.' };
  if (pw !== String(fd.get('confirm') ?? '')) return { error: 'Passwords do not match.' };
  await changePassword(u.id, pw);
  await audit(actor(u), 'user.password.change', u.id);
  redirect('/login');
}

/* ---------------- Content ---------------- */

function parseFieldValue(brand: BrandId, key: string, fd: FormData): unknown {
  const f = findField(brand, key);
  if (!f || STRUCTURED_KINDS.includes(f.kind)) return undefined; // edited on their own pages
  switch (f.kind) {
    case 'boolean':
      return fd.get('value') === 'true';
    case 'fact-number':
    case 'fact-text': {
      const raw = str(fd, 'value', 500);
      const status = str(fd, 'status', 40);
      const value = raw === '' ? null : f.kind === 'fact-number' ? Number(raw) : raw;
      return { value, status, ...(str(fd, 'source') ? { source: str(fd, 'source', 300) } : {}), ...(str(fd, 'note') ? { note: str(fd, 'note', 500) } : {}) };
    }
    case 'price-table':
      return undefined;
    default:
      return str(fd, 'value', 500);
  }
}

export async function saveContentDraft(_: unknown, fd: FormData): Promise<{ error?: string; ok?: string }> {
  const u = await requireUser('content.edit');
  const brand = brandOf(fd);
  const key = str(fd, 'key', 200);
  const r = await saveDraft(actor(u), brand, key, parseFieldValue(brand, key, fd));
  revalidatePath('/content');
  return r.ok ? { ok: 'Draft saved' } : { error: r.error };
}

export async function publishContent(fd: FormData): Promise<void> {
  const u = await requireUser('content.publish');
  await publishDraft(actor(u), brandOf(fd), str(fd, 'key', 200));
  revalidatePath('/content');
}

export async function discardContent(fd: FormData): Promise<void> {
  const u = await requireUser('content.edit');
  await discardDraft(actor(u), brandOf(fd), str(fd, 'key', 200));
  revalidatePath('/content');
}

export async function revertContent(fd: FormData): Promise<void> {
  const u = await requireUser('content.publish');
  await unpublish(actor(u), brandOf(fd), str(fd, 'key', 200));
  revalidatePath('/content');
}

function readValue(fd: FormData): Record<string, unknown> | null {
  try {
    const v = JSON.parse(String(fd.get('value') ?? '').slice(0, 400_000)) as unknown;
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}
const UNREADABLE = 'The form could not be read. Reload the page and try again.';

async function pageOf(fd: FormData) {
  const brand = brandOf(fd);
  const pages = await adminPages(brand);
  const p = findAdminPage(brand, pages, str(fd, 'page', 60));
  return p && { ...p, brand, pages, url: (done: string) => `/pages?brand=${brand}&page=${p.slug}&done=${done}&v=${Date.now()}` };
}

function deadLink(value: unknown, pages: Awaited<ReturnType<typeof adminPages>>, self?: string): string | undefined {
  return hrefsIn(value).find((h) => h.startsWith('/') && h !== self && !pages.some((p) => routePath(p.page.slug) === h));
}

/** Validates the whole page first, then stores drafts only for what really changed. */
export async function savePage(fd: FormData): Promise<{ error?: string; ok?: string }> {
  const u = await requireUser('content.edit');
  const p = await pageOf(fd);
  if (!p) return { error: 'Unknown page.' };
  const input = readValue(fd);
  if (!input) return { error: UNREADABLE };
  const todo: { key: string; value: unknown; live: unknown; draft: unknown }[] = [];
  for (const f of p.fields) {
    const raw = f.name === 'page' ? input : input[f.name];
    const r = validateOverride(p.brand, f.key, typeof raw === 'string' ? raw.trim() : raw);
    if (!r.ok) return { error: `${f.label ? `${f.label}: ` : ''}${r.error}` };
    const dead = deadLink(r.value, p.pages, routePath(p.page.slug));
    if (dead) return { error: `The page ${dead} does not exist. Choose another link.` };
    todo.push({ key: f.key, value: r.value, live: f.published ?? f.seed, draft: f.draft });
  }
  const edited = destinToday();
  for (const t of todo) {
    if (sameValue(t.value, t.live)) {
      if (t.draft !== null) await discardDraft(actor(u), p.brand, t.key);
    } else if (!sameValue(t.value, t.draft)) {
      const v = t.value as CustomPage;
      const value = t.key.endsWith('.text') ? { ...(t.value as object), edited } : p.custom ? { ...v, text: { ...v.text, edited } } : t.value;
      const r = await saveDraft(actor(u), p.brand, t.key, value);
      if (!r.ok) return { error: r.error };
    }
  }
  revalidatePath('/pages');
  return { ok: 'Draft saved. It is not public yet.' };
}

export async function publishPage(_: unknown, fd: FormData): Promise<{ error?: string; ok?: string }> {
  const u = await requireUser('content.publish');
  const p = await pageOf(fd);
  if (!p) return { error: 'Unknown page.' };
  const drafts = p.fields.filter((f) => f.draft !== null);
  for (const f of drafts) {
    const r = validateOverride(p.brand, f.key, f.draft);
    if (!r.ok) return { error: `${f.label ? `${f.label}: ` : ''}${r.error}` };
  }
  for (const f of drafts) await publishDraft(actor(u), p.brand, f.key);
  redirect(p.url('published'));
}

/** The draft of a page that was never published is the page itself, so discarding it goes back to the list. */
export async function discardPage(fd: FormData): Promise<void> {
  const u = await requireUser('content.edit');
  const p = await pageOf(fd);
  if (!p) return;
  for (const f of p.fields) if (f.draft !== null) await discardDraft(actor(u), p.brand, f.key);
  redirect(p.custom && !p.published ? `/pages?brand=${p.brand}&done=deleted` : p.url('discarded'));
}

/** Own pages of the website: back to the original texts. Pages created here: delete (kept in content history). */
export async function revertPage(fd: FormData): Promise<void> {
  const u = await requireUser('content.publish');
  const p = await pageOf(fd);
  if (!p) return;
  for (const f of p.fields) {
    if (f.draft !== null) await discardDraft(actor(u), p.brand, f.key);
    if (f.published !== null) await unpublish(actor(u), p.brand, f.key);
  }
  redirect(p.custom ? `/pages?brand=${p.brand}&done=deleted` : p.url('reverted'));
}

export async function newPage(_: unknown, fd: FormData): Promise<{ error?: string; ok?: string }> {
  await requireUser('content.edit');
  const brand = brandOf(fd);
  const name = str(fd, 'name', 40);
  const slug = str(fd, 'slug', 60).replace(/^\/+|\/+$/g, '');
  if (!name) return { error: 'Enter the page name.' };
  const problem = slugProblem(brand, slug) ?? ((await adminPages(brand)).some((p) => p.slug === slug) ? 'This address already belongs to a page.' : null);
  if (problem) return { error: problem };
  redirect(`/pages?brand=${brand}&page=${slug}&name=${encodeURIComponent(name)}`);
}

/* ---------------- Menu, buttons & labels, comparison ---------------- */

const SITE_KINDS = ['menu', 'labels', 'compare'];
async function siteField(fd: FormData) {
  const brand = brandOf(fd);
  const kind = str(fd, 'kind', 20);
  if (!SITE_KINDS.includes(kind)) return null;
  const key = `${kind}.${brand}`;
  const row = (await overrideRows(brand)).get(key);
  const seed: unknown = kind === 'menu' ? defaultMenu(brand) : kind === 'compare' ? defaultCompare(brand) : {};
  return { brand, kind, key, seed, draft: row?.draft ?? null, published: row?.published ?? null, url: (done: string) => `/site?brand=${brand}&tab=${kind}&done=${done}&v=${Date.now()}` };
}

export async function saveSite(fd: FormData): Promise<{ error?: string; ok?: string }> {
  const u = await requireUser('content.edit');
  const f = await siteField(fd);
  const input = readValue(fd);
  if (!f || !input) return { error: UNREADABLE };
  const r = validateOverride(f.brand, f.key, input);
  if (!r.ok) return { error: r.error };
  const dead = f.kind === 'menu' && deadLink(r.value, await adminPages(f.brand));
  if (dead) return { error: `The page ${dead} does not exist. Choose another link.` };
  if (sameValue(r.value, f.published ?? f.seed)) {
    if (f.draft !== null) await discardDraft(actor(u), f.brand, f.key);
  } else if (!sameValue(r.value, f.draft)) {
    const s = await saveDraft(actor(u), f.brand, f.key, r.value);
    if (!s.ok) return { error: s.error };
  }
  revalidatePath('/site');
  return { ok: 'Draft saved. It is not public yet.' };
}

export async function publishSite(_: unknown, fd: FormData): Promise<{ error?: string; ok?: string }> {
  const u = await requireUser('content.publish');
  const f = await siteField(fd);
  if (!f) return { error: UNREADABLE };
  const r = await publishDraft(actor(u), f.brand, f.key);
  if (!r.ok) return { error: r.error };
  redirect(f.url('published'));
}

export async function discardSite(fd: FormData): Promise<void> {
  const u = await requireUser('content.edit');
  const f = await siteField(fd);
  if (!f) return;
  if (f.draft !== null) await discardDraft(actor(u), f.brand, f.key);
  redirect(f.url('discarded'));
}

export async function revertSite(fd: FormData): Promise<void> {
  const u = await requireUser('content.publish');
  const f = await siteField(fd);
  if (!f) return;
  if (f.draft !== null) await discardDraft(actor(u), f.brand, f.key);
  if (f.published !== null) await unpublish(actor(u), f.brand, f.key);
  redirect(f.url('reverted'));
}

/** Saves the structured indicative price table as a draft (validated server-side; publish is a separate owner step). */
export async function savePriceTable(_: unknown, fd: FormData): Promise<{ error?: string; ok?: string }> {
  const u = await requireUser('content.edit');
  const brand = brandOf(fd);
  const service = str(fd, 'service', 40);
  if (!(brands[brand].serviceIds as string[]).includes(service)) return { error: 'Unknown service.' };
  const parsed = parsePriceTableForm((n) => String(fd.get(n) ?? ''));
  if (!parsed.ok) return { error: parsed.error };
  const r = await saveDraft(actor(u), brand, `service.${brand}.${service}.priceTable`, parsed.value);
  revalidatePath('/pricing');
  return r.ok ? { ok: 'Draft saved. Preview it on the site, then ask an owner to publish.' } : { error: r.error };
}

/* ---------------- Media ---------------- */

export async function uploadMedia(_: unknown, fd: FormData): Promise<{ error?: string; ok?: string }> {
  const u = await requireUser('media.upload');
  const file = fd.get('file');
  if (!(file instanceof File) || file.size === 0) return { error: 'Choose an image file.' };
  if (fd.get('own') !== 'yes') return { error: 'Confirm the photo shows the named operator’s own boat/location and is not AI, stock or competitor imagery.' };
  const ownerCredit = str(fd, 'ownerCredit', 200);
  const subjectOwner = str(fd, 'subjectOwner', 100);
  const sourceDescription = str(fd, 'sourceDescription', 500);
  const alt = str(fd, 'alt', 250);
  if (!ownerCredit || !subjectOwner || !sourceDescription) return { error: 'Credit, subject owner and source are required.' };
  try {
    await uploadAsset(actor(u), { brand: brandOf(fd), filename: file.name, ownerCredit, subjectOwner, sourceDescription, capturedOn: str(fd, 'capturedOn', 10) || null, location: str(fd, 'location', 200) || null, alt }, Buffer.from(await file.arrayBuffer()));
  } catch (e) {
    return { error: (e as Error).message };
  }
  revalidatePath('/media');
  return { ok: 'Uploaded. Rights approval is still required before it can appear on a site.' };
}

export async function updateMediaMeta(fd: FormData): Promise<void> {
  const u = await requireUser('media.upload');
  const clamp = (n: number) => (Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0.5);
  await updateAssetMeta(actor(u), str(fd, 'id', 40), {
    alt: str(fd, 'alt', 250),
    focalX: clamp(Number(fd.get('focalX'))),
    focalY: clamp(Number(fd.get('focalY'))),
    location: str(fd, 'location', 200) || null,
    capturedOn: /^\d{4}-\d{2}-\d{2}$/.test(str(fd, 'capturedOn', 10)) ? str(fd, 'capturedOn', 10) : null,
    socialApproved: fd.get('socialApproved') === 'on',
  });
  revalidatePath('/media');
}

export async function setMediaRights(_: unknown, fd: FormData): Promise<{ error?: string; ok?: string }> {
  const u = await requireUser('media.approve');
  const status = str(fd, 'status', 20) as 'approved' | 'rejected' | 'pending';
  if (!['approved', 'rejected', 'pending'].includes(status)) return { error: 'Invalid status' };
  const r = await setRights(actor(u), str(fd, 'id', 40), status, str(fd, 'evidence', 1000));
  revalidatePath('/media');
  return r.ok ? { ok: `Marked ${status}` } : { error: r.error };
}

export async function assignMediaSlot(_: unknown, fd: FormData): Promise<{ error?: string; ok?: string }> {
  const u = await requireUser('media.approve');
  const r = await assignSlot(actor(u), str(fd, 'slot', 60), str(fd, 'assetId', 40) || null);
  revalidatePath('/media');
  return r.ok ? { ok: 'Slot updated' } : { error: r.error };
}

export async function removeMedia(fd: FormData): Promise<void> {
  const u = await requireUser('media.approve');
  await deleteAsset(actor(u), str(fd, 'id', 40));
  revalidatePath('/media');
}

/* ---------------- Inquiries ---------------- */

export async function updateInquiryAction(fd: FormData): Promise<void> {
  const u = await requireUser('inquiries.manage');
  const status = str(fd, 'status', 20) as InquiryStatus;
  if (!['new', 'in-progress', 'closed', 'spam'].includes(status)) return;
  await updateInquiry(actor(u), str(fd, 'id', 40), status, str(fd, 'note', 2000) || null);
  revalidatePath('/inquiries');
}

export async function deleteInquiryAction(fd: FormData): Promise<void> {
  const u = await requireUser('inquiries.delete');
  await deleteInquiry(actor(u), str(fd, 'id', 40));
  revalidatePath('/inquiries');
}

/* ---------------- Sign-offs, users, backup ---------------- */

export async function signoffAction(fd: FormData): Promise<void> {
  const u = await requireUser('signoff.record');
  const key = str(fd, 'key', 60);
  if (!(REQUIRED_SIGNOFFS as readonly string[]).includes(key)) return;
  if (fd.get('revoke')) await revokeSignoff(actor(u), key);
  else await recordSignoff(actor(u), key, str(fd, 'note', 500));
  revalidatePath('/signoffs');
}

export async function createUserAction(_: unknown, fd: FormData): Promise<{ error?: string; ok?: string }> {
  const u = await requireUser('users.manage');
  const role = str(fd, 'role', 10) as Role;
  const email = str(fd, 'email', 200);
  const pw = String(fd.get('password') ?? '');
  if (!['owner', 'editor', 'viewer'].includes(role)) return { error: 'Invalid role' };
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { error: 'Invalid email' };
  if (pw.length < 12) return { error: 'Temporary password must be at least 12 characters.' };
  try {
    const nu = await createUser({ email, name: str(fd, 'name', 100) || email, role, password: pw });
    await audit(actor(u), 'user.create', nu.id, { role });
  } catch {
    return { error: 'Could not create user (email already exists?)' };
  }
  revalidatePath('/users');
  return { ok: 'User created. Share the temporary password securely; MFA is enforced on first sign-in.' };
}

export async function updateUserAction(fd: FormData): Promise<void> {
  const u = await requireUser('users.manage');
  const id = str(fd, 'id', 40);
  if (id === u.id) return; // owners cannot demote or disable themselves
  const role = str(fd, 'role', 10) as Role;
  if (['owner', 'editor', 'viewer'].includes(role)) await setUserRole(id, role);
  await setUserDisabled(id, fd.get('disabled') === 'on');
  await audit(actor(u), 'user.update', id, { role, disabled: fd.get('disabled') === 'on' });
  revalidatePath('/users');
}

export async function restoreAction(_: unknown, fd: FormData): Promise<{ error?: string; ok?: string }> {
  const u = await requireUser('backup.run');
  const file = fd.get('file');
  if (!(file instanceof File) || file.size === 0) return { error: 'Choose a backup file.' };
  if (fd.get('confirm') !== 'RESTORE') return { error: 'Type RESTORE to confirm. This replaces all editorial data.' };
  try {
    const counts = await restoreBackup(JSON.parse(await file.text()));
    await audit(actor(u), 'backup.restore', null, counts);
    return { ok: `Restored: ${Object.entries(counts).map(([k, v]) => `${k} ${v}`).join(', ')}` };
  } catch (e) {
    return { error: `Restore failed: ${(e as Error).message}` };
  }
}
