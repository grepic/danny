/**
 * Machine-readable release gate. Reads published overrides, approved media and owner sign-offs
 * from the database (if DATABASE_URL is set) and the production environment variables.
 * Writes RELEASE-GATE.json and exits with code 2 while any check is blocked (fail closed).
 * Usage: pnpm release:gate            (uses the current environment)
 */
import { writeFile } from 'node:fs/promises';
import { evaluateReleaseGate, type BrandId } from '../packages/core/src/index.ts';

let overrides: Partial<Record<BrandId, Record<string, unknown>>> = {};
let approvedMediaCount: Partial<Record<BrandId, number>> = {};
let signoffs: Record<string, string> = {};
let demoAssetCount = 0;
let source = 'seed data only (DATABASE_URL not set)';
if (process.env.DATABASE_URL) {
  const db = await import('../packages/db/src/index.ts');
  try {
    overrides = { aloha: await db.getPublishedOverrides('aloha'), 'rent-boats': await db.getPublishedOverrides('rent-boats') };
    approvedMediaCount = (await db.approvedMediaCounts()) as Partial<Record<BrandId, number>>;
    signoffs = await db.getSignoffs();
    demoAssetCount = await db.demoAssetCount();
    source = 'database + environment';
  } finally {
    await db.closePool();
  }
}
const gate = evaluateReleaseGate({ overrides, approvedMediaCount, demoAssetCount, signoffs, env: process.env });
const out = {
  generated_at: new Date().toISOString(),
  source,
  release_ready: gate.releaseReady,
  production_indexing_allowed: gate.releaseReady && process.env.INDEXING_APPROVED === 'true',
  passed: gate.checks.filter((c) => c.passed).length,
  blocked: gate.checks.filter((c) => !c.passed).length,
  checks: gate.checks,
};
await writeFile('RELEASE-GATE.json', JSON.stringify(out, null, 2) + '\n');
console.log(`Release gate: ${gate.releaseReady ? 'READY' : 'BLOCKED'} (${out.passed} passed, ${out.blocked} blocked) — RELEASE-GATE.json written`);
process.exit(gate.releaseReady ? 0 : 2);
