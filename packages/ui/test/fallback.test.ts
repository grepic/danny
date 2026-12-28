import { mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
const photo = { id: 'a1', alt: 'x', width: 1, height: 1, focalX: 0.5, focalY: 0.5, credit: 'x', variants: [] };
const snap = { overrides: { 'brand.aloha.phone': { value: '+1-850-555-0100', status: 'approved' } }, dates: {}, media: { s: photo }, gallery: [{ ...photo, id: 'b2' }] };
let dir: string;
beforeAll(async () => { process.env.MEDIA_STORAGE_DIR = dir = await mkdtemp(join(tmpdir(), 'destin-')); });
afterAll(async () => { delete process.env.MEDIA_STORAGE_DIR; await rm(dir, { recursive: true, force: true }); });

describe('last published copy', () => {
  it('survives a restart and keeps the brands apart', async () => {
    const a = await import('../src/snapshot.ts');
    expect(await a.recallSnapshot('aloha')).toBeNull();
    await a.rememberSnapshot('aloha', snap);
    expect(await readdir(dir)).toEqual(['.last-published-aloha.json']);
    vi.resetModules(); // new process: memory is empty
    const b = await import('../src/snapshot.ts');
    expect(await b.recallSnapshot('aloha')).toEqual(snap);
    expect(await b.recallSnapshot('rent-boats')).toBeNull();
    expect(await b.wasPublicAsset('aloha', 'b2')).toBe(true);
    expect(await b.wasPublicAsset('aloha', 'zz')).toBe(false);
  });
  it('a damaged file is ignored', async () => {
    vi.resetModules();
    await writeFile(join(dir, '.last-published-rent-boats.json'), '{"x":');
    expect(await (await import('../src/snapshot.ts')).recallSnapshot('rent-boats')).toBeNull();
  });
});

it('maintenance is switched by a file', async () => {
  const { inMaintenance } = await import('../src/maintenance.ts');
  expect(await inMaintenance()).toBe(false);
  await writeFile(join(dir, 'maintenance'), '');
  expect(await inMaintenance()).toBe(true);
});
