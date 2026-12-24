/**
 * DEMO / PLACEHOLDER DATA — for local or private review only.
 *   pnpm demo:seed     fills the database with clearly labelled fictional content so every screen can be seen filled in
 *   pnpm demo:clear    removes exactly that demo content again
 *
 * Everything inserted carries the marker "DEMO DATA" (prices, facts, images). The release gate counts it as NOT approved
 * and blocks release while any of it exists. Refuses to run when DEPLOY_ENV=production.
 * Images are synthetic gradient cards that say "DEMO PHOTO" — never photographs, never stock or AI imagery.
 */
import { randomUUID } from 'node:crypto';
import sharp from 'sharp';
import { DEMO_MARKER, brands, slotsFor, validateOverride, type BrandId } from '../packages/core/src/index.ts';
import { DEMO_OWNER_EMAIL, closePool, countUsers, createUser, hasDatabase, migrate, query } from '../packages/db/src/index.ts';
import { deleteAssetFiles, processUpload } from '../packages/db/src/media-storage.ts';

const clearOnly = process.argv.includes('--clear');
if (process.env.DEPLOY_ENV === 'production') { console.error('Refusing to run demo data in production.'); process.exit(1); }
if (!hasDatabase()) { console.error('DATABASE_URL is required.'); process.exit(1); }

const DEMO_PASSWORD = 'Demo-Owner-Password-123';
const SRC = `${DEMO_MARKER} — fictional placeholder, not a real value`;
const fact = <T,>(value: T) => ({ value, status: 'approved', source: SRC });

async function clear() {
  const ov = await query('DELETE FROM content_overrides WHERE published LIKE $1 OR draft LIKE $1', [`%${DEMO_MARKER}%`]);
  const assets = (await query<{ id: string; brand: string }>("SELECT id, brand FROM media_assets WHERE source_description LIKE 'DEMO DATA%'")).rows;
  for (const a of assets) { await query('DELETE FROM media_assets WHERE id=$1', [a.id]); await deleteAssetFiles(a.brand, a.id); }
  const user = await query('DELETE FROM users WHERE email=$1', [DEMO_OWNER_EMAIL]);
  if (clearOnly && user.rowCount) console.log(`removed demo login ${DEMO_OWNER_EMAIL}`);
  console.log(`cleared ${ov.rowCount} content values and ${assets.length} demo images`);
}

const HOLIDAYS = [
  { name: 'Memorial Day weekend', start: '2027-05-28', end: '2027-05-31' },
  { name: 'Independence Day', start: '2027-07-02', end: '2027-07-05' },
  { name: 'Labor Day weekend', start: '2027-09-03', end: '2027-09-06' },
  { name: 'Thanksgiving weekend', start: '2027-11-25', end: '2027-11-28' },
  { name: 'New Year', start: '2026-12-31', end: '2027-01-02' },
];
// [peak weekday, weekend, holiday, off-season weekday, weekend, holiday] per option — placeholders only
const PRICES: Record<string, [string, number[], number[]][]> = {
  pontoon: [['4 hours', [350, 400, 450], [250, 300, 350]], ['8 hours', [600, 700, 800], [450, 500, 600]]],
  'double-decker': [['4 hours', [500, 600, 700], [400, 450, 550]], ['8 hours', [800, 950, 1100], [650, 750, 900]]],
  fishing: [['4 hours', [600, 650, 700], [500, 550, 600]], ['8 hours', [900, 950, 1000], [750, 800, 850]]],
};
const CAPACITY: Record<string, number> = { pontoon: 12, 'double-decker': 14, fishing: 6 };

function priceTable(service: string) {
  return {
    status: 'approved', source: SRC, note: `${DEMO_MARKER}: placeholder prices, not real.`, validThrough: '2027-12-31', weekendIncludesFriday: false,
    seasons: [{ name: 'Peak season', start: '05-15', end: '09-05' }, { name: 'Off-season', start: '09-06', end: '05-14' }],
    holidays: HOLIDAYS,
    options: PRICES[service]!.map(([label, peak, off]) => ({
      label,
      prices: [{ weekday: peak![0], weekend: peak![1], holiday: peak![2] }, { weekday: off![0], weekend: off![1], holiday: off![2] }],
    })),
  };
}

async function putOverride(brand: BrandId, key: string, value: unknown) {
  const v = validateOverride(brand, key, value);
  if (!v.ok) throw new Error(`${key}: ${v.error}`);
  await query(
    'INSERT INTO content_overrides (brand, `key`, published, published_at) VALUES ($1,$2,$3,NOW(3)) ON DUPLICATE KEY UPDATE published=$3, published_at=NOW(3)',
    [brand, key, JSON.stringify(v.value)],
  );
}

const COLORS: Record<string, [string, string]> = {
  'Aloha Pontoon Rentals': ['#0f4c4a', '#2a8f84'], 'Double Fun Watersports': ['#7a3b00', '#e08a1e'], 'Black Diamond Fishing Charters': ['#1b2b44', '#4f6d9a'],
  'Rent Boats Destin FL': ['#0b3a52', '#1f8fc2'], 'Marina Cafe': ['#6b2338', '#c45a76'],
};
async function demoImage(owner: string, brand: string): Promise<Buffer> {
  const [a, b] = COLORS[owner] ?? ['#333', '#777'];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1000"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>
  <rect width="1600" height="1000" fill="url(#g)"/><g fill="#fff" font-family="DejaVu Sans, Arial, sans-serif" text-anchor="middle"><text x="800" y="470" font-size="120" font-weight="700">DEMO PHOTO</text>
  <text x="800" y="560" font-size="44">${owner} · ${brand}</text><text x="800" y="640" font-size="32" opacity="0.85">Synthetic placeholder — not a real photograph</text></g></svg>`;
  return sharp(Buffer.from(svg)).jpeg({ quality: 88 }).toBuffer();
}

async function seed() {
  await migrate(() => {});
  await clear();
  for (const brand of ['aloha', 'rent-boats'] as BrandId[]) {
    const b = brands[brand];
    await putOverride(brand, `brand.${brand}.phone`, fact('+1-850-555-0100'));
    await putOverride(brand, `brand.${brand}.email`, fact('demo@example.com'));
    await putOverride(brand, `brand.${brand}.openingHours`, fact('Daily 8:00 AM – 6:00 PM (demo hours)'));
    await putOverride(brand, `brand.${brand}.legalName`, fact(brand === 'aloha' ? 'Demo Aloha Pontoon LLC' : 'Demo Rent Boats LLC'));
    await putOverride(brand, `brand.${brand}.announcement`, `${DEMO_MARKER} — preview content only: placeholder prices, hours and images.`);
    for (const id of b.serviceIds) {
      await putOverride(brand, `service.${brand}.${id}.capacity`, fact(CAPACITY[id]));
      await putOverride(brand, `service.${brand}.${id}.priceTable`, priceTable(id));
    }
  }
  // synthetic images: one per (brand, subject owner), assigned to every slot that accepts that owner
  let images = 0, assigned = 0;
  for (const brand of ['aloha', 'rent-boats'] as BrandId[]) {
    const owners = [...new Set(slotsFor(brand).map((s) => s.eligible_owners[0]!))];
    for (const owner of owners) {
      const id = randomUUID();
      const p = await processUpload(brand, id, await demoImage(owner, brand));
      await query(
        `INSERT INTO media_assets (id, brand, original_filename, storage_key, mime, width, height, bytes, sha256, owner_credit, subject_owner, source_description, alt, variants, rights_status, rights_evidence, approved_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,'approved',$15,NOW(3))`,
        [id, brand, 'demo-placeholder.jpg', `${brand}/${id}`, p.mime, p.width, p.height, p.bytes, p.sha256, DEMO_MARKER, owner, `${DEMO_MARKER} synthetic placeholder image`, `DEMO placeholder card (not a photograph): ${owner}`, JSON.stringify(p.variants), `${DEMO_MARKER} — synthetic image generated by scripts/demo-seed.ts; no third-party rights involved`],
      );
      images++;
      for (const slot of slotsFor(brand).filter((s) => s.eligible_owners[0] === owner)) {
        await query('INSERT INTO media_slot_assignments (slot, asset_id) VALUES ($1,$2) ON DUPLICATE KEY UPDATE asset_id=$2', [slot.slot, id]);
        assigned++;
      }
    }
  }
  // A login with a published password: only on an otherwise empty database, never next to real accounts.
  if ((await countUsers()) === 0) {
    await createUser({ email: DEMO_OWNER_EMAIL, name: 'Demo Owner', role: 'owner', password: DEMO_PASSWORD });
    console.log(`demo admin login: ${DEMO_OWNER_EMAIL} / ${DEMO_PASSWORD}`);
  } else console.log('admin accounts already exist: no demo login created');
  console.log(`demo data loaded: price tables, facts, ${images} synthetic images in ${assigned} slots. Remove with: pnpm demo:clear`);
}

try { await (clearOnly ? clear() : seed()); } finally { await closePool(); }
