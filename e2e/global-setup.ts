import { resetDatabase } from '../packages/db/test/reset.ts';
import { rm } from 'node:fs/promises';

export default async function globalSetup() {
  const url = process.env.E2E_DATABASE_URL || '';
  if (!url) throw new Error('Set E2E_DATABASE_URL to a disposable test database (it will be reset).');
  process.env.DATABASE_URL = url;
  const db = await import('../packages/db/src/index.ts');
  await resetDatabase(db);
  await db.migrate();
  await db.createUser({ email: 'owner@e2e.test', name: 'E2E Owner', role: 'owner', password: 'E2E-owner-password-123' });
  await db.createUser({ email: 'viewer@e2e.test', name: 'E2E Viewer', role: 'viewer', password: 'E2E-viewer-password-123' });
  await db.createUser({ email: 'editor@e2e.test', name: 'E2E Editor', role: 'editor', password: 'E2E-editor-password-123' });
  await db.closePool();
  await rm(`${process.cwd()}/test-results/media-storage`, { recursive: true, force: true });
}
