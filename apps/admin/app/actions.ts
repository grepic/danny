'use server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { brands, findField, parsePriceTableForm, REQUIRED_SIGNOFFS, type BrandId } from '@destin/core';
import {
  assignSlot, audit, authenticate, changePassword, createSession, createUser, deleteAsset, deleteInquiry, deleteSession, discardDraft,
  enableTotp, generateTotpSecret, getSession, keyedHash, publishDraft, rateLimit, recordSignoff, restoreBackup, revokeSignoff,
  saveDraft, setPendingTotp, setRights, setUserDisabled, setUserRole, unpublish, updateAssetMeta, updateInquiry, uploadAsset, verifyUserTotp,
  type InquiryStatus, type Role,
} from '@destin/db';
import { actor, clientKey, requireUser, sessionToken, setSessionCookie } from '../lib/auth';
import { cookies } from 'next/headers';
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
  if (!f) return undefined;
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
