import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { mayFetchServerKey, splitStatements, toPositional } from '../src/index.ts';
import { resetDatabase } from './reset.ts';

const URL = process.env.TEST_DATABASE_URL;
const d = URL ? describe : describe.skip;

describe('SQL helpers', () => {
  it('maps numbered placeholders to positional ones, reusing and reordering parameters', () => {
    expect(toPositional('a=$2, b=$1, c=$2', ['x', true])).toEqual({ sql: 'a=?, b=?, c=?', values: [1, 'x', 1] });
    expect(() => toPositional('a=$2', ['x'])).toThrow('Missing SQL parameter');
  });
  it('splits migration files into statements', () => {
    expect(splitStatements("-- c; x\nCREATE TABLE a (\n x INT\n);\n\nINSERT INTO a VALUES (';');\n")).toEqual(['CREATE TABLE a (\n x INT\n)', "INSERT INTO a VALUES (';')"]);
  });
  it('fetches the login key without TLS only from the same machine', () => {
    expect(mayFetchServerKey('mysql://u:p@127.0.0.1:3306/x')).toBe(true);
    expect(mayFetchServerKey('mysql://u:p@db.example.com/x')).toBe(false);
  });
  it('refuses a non-MySQL connection string', () => {
    const old = process.env.DATABASE_URL;
    process.env.DATABASE_URL = 'postgres://u:p@localhost/x';
    return import('../src/index.ts').then((m) => {
      expect(() => m.getPool()).toThrow('mysql://');
      if (old === undefined) delete process.env.DATABASE_URL; else process.env.DATABASE_URL = old;
    });
  });
});

d('database integration (TEST_DATABASE_URL)', () => {
  let db: typeof import('../src/index.ts');
  const actor = { id: '', email: 'test@example.test' };
  beforeAll(async () => {
    process.env.DATABASE_URL = URL;
    db = await import('../src/index.ts');
    await resetDatabase(db);
    await db.migrate();
    const u = await db.createUser({ email: 'test@example.test', name: 'T', role: 'owner', password: 'correct horse battery' });
    actor.id = u.id;
  });
  afterAll(async () => {
    await db.closePool();
  });

  it('hashes passwords and authenticates', async () => {
    expect((await db.authenticate('test@example.test', 'correct horse battery')).ok).toBe(true);
    expect((await db.authenticate('TEST@example.test', 'wrong password!!')).ok).toBe(false);
    expect((await db.authenticate('nobody@example.test', 'whatever password')).ok).toBe(false);
  });

  it('locks an account after repeated failures', async () => {
    const u = await db.createUser({ email: 'lock@example.test', name: 'L', role: 'viewer', password: 'another long password' });
    let last;
    for (let i = 0; i < 5; i++) last = await db.authenticate(u.email, 'bad password here');
    expect(last).toEqual({ ok: false, reason: 'locked' });
    expect((await db.authenticate(u.email, 'another long password')).ok).toBe(false);
  });

  it('resets a forgotten password once, with a link stored only as a hash', async () => {
    const u = await db.createUser({ email: 'forgot@test.dev', name: 'F', role: 'editor', password: 'old-password-123' });
    const session = await db.createSession(u.id, true, null);
    for (let i = 0; i < 5; i++) await db.authenticate(u.email, 'wrong');
    expect(await db.createPasswordReset('nobody@test.dev')).toBeNull();
    const first = (await db.createPasswordReset(' Forgot@Test.dev '))!;
    const second = (await db.createPasswordReset(u.email))!;
    expect(JSON.stringify((await db.query('SELECT * FROM password_resets')).rows)).not.toContain(second.token);
    expect(await db.isPasswordResetValid(first.token)).toBe(false); // replaced by the newer link
    expect(await db.isPasswordResetValid(second.token)).toBe(true);
    const both = await Promise.all([db.resetPassword(second.token, 'new-password-123'), db.resetPassword(second.token, 'new-password-456')]);
    expect(both.filter(Boolean)).toHaveLength(1);
    expect(await db.getSession(session)).toBeNull();
    const pw = both[0] ? 'new-password-123' : 'new-password-456';
    expect(await db.authenticate(u.email, pw)).toMatchObject({ ok: true }); // lock-out lifted
    expect(await db.authenticate(u.email, 'old-password-123')).toMatchObject({ ok: false });
    const late = (await db.createPasswordReset(u.email))!;
    await db.query('UPDATE password_resets SET expires_at = NOW(3) - INTERVAL 1 SECOND');
    expect(await db.resetPassword(late.token, 'new-password-789')).toBeNull();
    const off = (await db.createPasswordReset(u.email))!;
    await db.setUserDisabled(u.id, true);
    expect(await db.resetPassword(off.token, 'new-password-789')).toBeNull();
    expect(await db.createPasswordReset(u.email)).toBeNull();
  });

  it('enforces the RBAC matrix', () => {
    expect(db.can('owner', 'content.publish')).toBe(true);
    expect(db.can('editor', 'content.publish')).toBe(false);
    expect(db.can('viewer', 'content.edit')).toBe(false);
    expect(db.can('editor', 'media.approve')).toBe(false);
  });

  it('creates sessions stored only as hashes and rejects unknown tokens', async () => {
    const token = await db.createSession(actor.id, false, 'vitest');
    const rows = (await db.query('SELECT token_hash FROM sessions')).rows;
    expect(rows.some((r) => r.token_hash === token)).toBe(false);
    expect((await db.getSession(token))?.user.email).toBe('test@example.test');
    expect(await db.getSession('nope')).toBeNull();
  });

  it('TOTP enrolment verifies codes with encrypted secrets at rest', async () => {
    const secret = db.generateTotpSecret();
    await db.setPendingTotp(actor.id, secret);
    const stored = (await db.query('SELECT totp_secret FROM users WHERE id=$1', [actor.id])).rows[0]!.totp_secret as string;
    expect(stored).not.toContain(secret);
    expect(await db.verifyUserTotp(actor.id, db.totpCode(secret))).toBe(true);
    expect(await db.verifyUserTotp(actor.id, '000000')).toBe(db.totpCode(secret) === '000000');
  });

  it('draft → publish workflow with validation and history', async () => {
    const bad = await db.saveDraft(actor, 'aloha', 'page.aloha.home.title', 'short');
    expect(bad.ok).toBe(false);
    expect((await db.saveDraft(actor, 'aloha', 'page.aloha.home.title', 'Destin Pontoon Rentals — Draft Title')).ok).toBe(true);
    expect(await db.getPublishedOverrides('aloha')).toEqual({});
    expect((await db.getDraftOverrides('aloha'))['page.aloha.home.title']).toBe('Destin Pontoon Rentals — Draft Title');
    expect((await db.publishDraft(actor, 'aloha', 'page.aloha.home.title')).ok).toBe(true);
    expect((await db.getPublishedOverrides('aloha'))['page.aloha.home.title']).toBe('Destin Pontoon Rentals — Draft Title');
    expect((await db.contentHistory('aloha', 'page.aloha.home.title')).map((h) => h.action)).toEqual(['publish', 'draft']);
    await db.unpublish(actor, 'aloha', 'page.aloha.home.title');
    expect(await db.getPublishedOverrides('aloha')).toEqual({});
  });

  it('rate limits per key', async () => {
    let allowed = 0;
    for (let i = 0; i < 7; i++) if ((await db.rateLimit('t', 'k', 5, 60)).allowed) allowed++;
    expect(allowed).toBe(5);
  });

  it('counts parallel hits exactly', async () => {
    const r = await Promise.all(Array.from({ length: 40 }, () => db.rateLimit('par', 'k', 10, 86_400)));
    expect(r.filter((x) => x.allowed)).toHaveLength(10);
  });

  it('keeps time in UTC, booleans, dates, emoji and JSON intact whatever the server defaults are', async () => {
    const id = await db.createInquiry('aloha', { name: "O'Neil 🚤 \\ \"x\"", email: 'e@example.test', topic: 'rental', preferredDate: '2027-07-04', guests: 6, message: 'žluťoučký\nkůň' } as never);
    const q = (await db.listInquiries('aloha', 'new')).find((i) => i.id === id)!;
    expect(q).toMatchObject({ name: "O'Neil 🚤 \\ \"x\"", preferred_date: '2027-07-04', guests: 6, message: 'žluťoučký\nkůň' });
    expect(Math.abs(q.created_at.getTime() - Date.now())).toBeLessThan(10_000);
    const u = (await db.getUser(actor.id))!;
    expect(u.disabled).toBe(false);
    expect(Math.abs(u.created_at.getTime() - Date.now())).toBeLessThan(60_000);
    expect(await db.purgeOldInquiries(1)).toBe(0);
    await db.query('UPDATE inquiries SET created_at = NOW(3) - INTERVAL 40 DAY WHERE id=$1', [id]);
    expect(await db.countOldInquiries(41)).toBe(0);
    expect(await db.purgeOldInquiries(39)).toBe(1);
    expect((await db.listAudit(1))[0]).toMatchObject({ action: 'inquiry.purge', target: '1 older than 39 days' });
    expect(await db.getPublishedDates('aloha')).toEqual(expect.any(Object));
  });

  it('is strict: over-long values fail instead of being silently cut', async () => {
    await expect(db.query('INSERT INTO signoffs (`key`) VALUES ($1)', ['x'.repeat(300)])).rejects.toThrow(/too long/i);
  });

  it('rolls back transactions and can re-run migrations', async () => {
    await expect(db.tx(async (c) => { await c.query('INSERT INTO signoffs (`key`) VALUES ($1)', ['rb']); throw new Error('stop'); })).rejects.toThrow('stop');
    expect((await db.getSignoffs())['rb']).toBeUndefined();
    expect(await db.migrate()).toEqual([]);
    await db.query('DELETE FROM schema_migrations');
    expect(await db.migrate()).toEqual(['001_init.sql', '002_password_resets.sql']);
  });

  it('rejects expired sessions and sessions of disabled users', async () => {
    const t = await db.createSession(actor.id, true, null);
    expect((await db.getSession(t))?.mfaPassed).toBe(true);
    await db.query('UPDATE sessions SET expires_at = NOW(3) - INTERVAL 1 SECOND');
    expect(await db.getSession(t)).toBeNull();
    const u = await db.createUser({ email: 'Gone@Example.test', name: 'G', role: 'viewer', password: 'yet another password' });
    const t2 = await db.createSession(u.id, true, null);
    await db.setUserDisabled(u.id, true);
    expect(await db.getSession(t2)).toBeNull();
    await expect(db.createUser({ email: 'GONE@example.test', name: 'dup', role: 'viewer', password: 'yet another password' })).rejects.toThrow(/duplicate/i);
  });

  it('records, re-records and revokes sign-offs', async () => {
    await db.recordSignoff(actor, 'k', 'one');
    await db.recordSignoff(actor, 'k', 'two');
    expect((await db.listSignoffs()).filter((s) => s.key === 'k')).toMatchObject([{ note: 'two', email: actor.email }]);
    await db.revokeSignoff(actor, 'k');
    expect((await db.getSignoffs())['k']).toBeUndefined();
  });

  it('restores media metadata, including dates written by the former PostgreSQL version', async () => {
    const dump = JSON.parse(JSON.stringify(await db.exportBackup()));
    dump.tables.media_assets = [{ id: '11111111-1111-4111-8111-111111111111', brand: 'aloha', original_filename: 'a.jpg', storage_key: 'aloha/1', mime: 'image/jpeg', width: 10, height: 10, bytes: 5, sha256: 'a'.repeat(64), owner_credit: 'c', subject_owner: 's', source_description: 'd', captured_on: '2026-05-01T00:00:00.000Z', location: null, rights_status: 'approved', rights_evidence: 'e', social_approved: true, alt: 'alt', focal_x: 0.3, focal_y: 0.7, variants: [{ w: 1 }], created_at: '2026-05-02T10:20:30.456Z', approved_at: '2026-05-03T00:00:00.000Z' }];
    dump.tables.media_slot_assignments = [];
    await db.restoreBackup(dump);
    const a = (await db.listAssets('aloha'))[0]!;
    expect(a).toMatchObject({ captured_on: '2026-05-01', social_approved: true, focal_x: 0.3, variants: [{ w: 1 }], created_at: new Date('2026-05-02T10:20:30.456Z') });
    expect(await db.approvedMediaCounts()).toEqual({ aloha: 1 });
    expect(await db.isPublicAsset('aloha', a.id)).toBe(true);
    const again = JSON.parse(JSON.stringify(await db.exportBackup()));
    expect(again.tables.media_assets[0].captured_on).toBe('2026-05-01');
    await db.restoreBackup(again);
    expect((await db.publicGallery('aloha'))[0]).toMatchObject({ focalY: 0.7 });
    expect((await db.setRights(actor, a.id, 'pending', '')).ok).toBe(true);
    expect((await db.getAsset(a.id))).toMatchObject({ rights_status: 'pending', approved_at: null });
  });

  it('stores inquiries and redacts audit details', async () => {
    const id = await db.createInquiry('aloha', { name: 'N', email: 'n@example.test', topic: 'rental', message: 'Hello hello', privacy: 'yes', startedAt: 1 } as never);
    expect((await db.listInquiries('aloha')).some((i) => i.id === id)).toBe(true);
    await db.audit(actor, 'test', null, { email: 'x@y.z', ok: 1 });
    const row = (await db.listAudit(1))[0]!;
    expect(row.details).toEqual({ email: '[redacted]', ok: 1 });
  });

  it('backs up and restores editorial data', async () => {
    await db.saveDraft(actor, 'rent-boats', 'brand.rent-boats.announcement', 'Hello from backup');
    const dump = await db.exportBackup();
    await db.query('DELETE FROM content_overrides');
    const counts = await db.restoreBackup(JSON.parse(JSON.stringify(dump)));
    expect(counts.content_overrides).toBeGreaterThan(0);
    expect((await db.getDraftOverrides('rent-boats'))['brand.rent-boats.announcement']).toBe('Hello from backup');
  });
});
