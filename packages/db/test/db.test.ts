import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const URL = process.env.TEST_DATABASE_URL;
const d = URL ? describe : describe.skip;

d('database integration (TEST_DATABASE_URL)', () => {
  let db: typeof import('../src/index.ts');
  const actor = { id: '', email: 'test@example.test' };
  beforeAll(async () => {
    process.env.DATABASE_URL = URL;
    db = await import('../src/index.ts');
    const { query } = db;
    await query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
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
