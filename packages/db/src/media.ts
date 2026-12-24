import { randomUUID } from 'node:crypto';
import type { BrandId } from '@destin/core';
import { getSlot } from '@destin/core';
import { query } from './client.ts';
import { audit, type Actor } from './audit.ts';
import { deleteAssetFiles, processUpload, type Variant } from './media-storage.ts';

export interface MediaAsset {
  id: string;
  brand: BrandId;
  original_filename: string;
  mime: string;
  width: number;
  height: number;
  bytes: number;
  owner_credit: string;
  subject_owner: string;
  source_description: string;
  captured_on: string | null;
  location: string | null;
  rights_status: 'pending' | 'approved' | 'rejected';
  rights_evidence: string | null;
  social_approved: boolean;
  alt: string;
  focal_x: number;
  focal_y: number;
  variants: Variant[];
  created_at: Date;
  approved_at: Date | null;
}

const COLS = `id, brand, original_filename, mime, width, height, bytes, owner_credit, subject_owner, source_description, captured_on, location, rights_status, rights_evidence, social_approved, alt, focal_x, focal_y, variants, created_at, approved_at`;

export interface UploadMeta {
  brand: BrandId;
  filename: string;
  ownerCredit: string;
  subjectOwner: string;
  sourceDescription: string;
  capturedOn?: string | null;
  location?: string | null;
  alt: string;
}

export async function uploadAsset(actor: Actor, meta: UploadMeta, data: Buffer): Promise<string> {
  const id = randomUUID();
  const p = await processUpload(meta.brand, id, data);
  const dup = await query('SELECT id FROM media_assets WHERE brand=$1 AND sha256=$2', [meta.brand, p.sha256]);
  if (dup.rowCount) {
    await deleteAssetFiles(meta.brand, id);
    throw new Error('This exact file is already in the library');
  }
  await query(
    `INSERT INTO media_assets (id, brand, original_filename, storage_key, mime, width, height, bytes, sha256, owner_credit, subject_owner, source_description, captured_on, location, alt, variants, created_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)`,
    [id, meta.brand, meta.filename.slice(0, 200), `${meta.brand}/${id}`, p.mime, p.width, p.height, p.bytes, p.sha256, meta.ownerCredit, meta.subjectOwner, meta.sourceDescription, meta.capturedOn || null, meta.location || null, meta.alt, JSON.stringify(p.variants), actor.id],
  );
  await audit(actor, 'media.upload', id, { brand: meta.brand, bytes: p.bytes });
  return id;
}

export async function listAssets(brand?: BrandId): Promise<MediaAsset[]> {
  return (await query<MediaAsset>(`SELECT ${COLS} FROM media_assets ${brand ? 'WHERE brand=$1' : ''} ORDER BY created_at DESC`, brand ? [brand] : [])).rows;
}

export async function getAsset(id: string): Promise<MediaAsset | null> {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  return (await query<MediaAsset>(`SELECT ${COLS} FROM media_assets WHERE id=$1`, [id])).rows[0] ?? null;
}

export async function updateAssetMeta(actor: Actor, id: string, m: { alt: string; focalX: number; focalY: number; location: string | null; capturedOn: string | null; socialApproved: boolean }): Promise<void> {
  await query('UPDATE media_assets SET alt=$2, focal_x=$3, focal_y=$4, location=$5, captured_on=$6, social_approved=$7 WHERE id=$1', [id, m.alt, m.focalX, m.focalY, m.location, m.capturedOn, m.socialApproved]);
  await audit(actor, 'media.update', id);
}

export async function setRights(actor: Actor, id: string, status: 'approved' | 'rejected' | 'pending', evidence: string): Promise<{ ok: boolean; error?: string }> {
  const a = await getAsset(id);
  if (!a) return { ok: false, error: 'Not found' };
  if (status === 'approved' && (!evidence.trim() || !a.alt.trim())) return { ok: false, error: 'Approval requires rights evidence and alt text' };
  await query('UPDATE media_assets SET rights_status=$2, rights_evidence=$3, approved_by=$4, approved_at=$5 WHERE id=$1', [id, status, evidence.slice(0, 1000), status === 'approved' ? actor.id : null, status === 'approved' ? new Date() : null]);
  if (status !== 'approved') await query('DELETE FROM media_slot_assignments WHERE asset_id=$1', [id]);
  await audit(actor, `media.rights.${status}`, id);
  return { ok: true };
}

export async function assignSlot(actor: Actor, slot: string, assetId: string | null): Promise<{ ok: boolean; error?: string }> {
  const s = getSlot(slot);
  if (!s) return { ok: false, error: 'Unknown slot' };
  if (!assetId) {
    await query('DELETE FROM media_slot_assignments WHERE slot=$1', [slot]);
    await audit(actor, 'media.slot.clear', slot);
    return { ok: true };
  }
  const a = await getAsset(assetId);
  if (!a || a.rights_status !== 'approved') return { ok: false, error: 'Only rights-approved assets can be assigned' };
  if (a.brand !== s.brand) return { ok: false, error: 'Asset belongs to a different brand' };
  if (!s.eligible_owners.includes(a.subject_owner)) return { ok: false, error: `Slot requires imagery of: ${s.eligible_owners.join(', ')}` };
  await query('INSERT INTO media_slot_assignments (slot, asset_id, assigned_by) VALUES ($1,$2,$3) ON DUPLICATE KEY UPDATE asset_id=$2, assigned_by=$3, assigned_at=NOW(3)', [slot, assetId, actor.id]);
  await audit(actor, 'media.slot.assign', slot, { assetId });
  return { ok: true };
}

export interface PublicMedia {
  id: string;
  alt: string;
  width: number;
  height: number;
  focalX: number;
  focalY: number;
  credit: string;
  variants: Variant[];
}

function toPublic(a: MediaAsset): PublicMedia {
  return { id: a.id, alt: a.alt, width: a.width, height: a.height, focalX: a.focal_x, focalY: a.focal_y, credit: a.owner_credit, variants: a.variants };
}

/** Slot assignments for public pages — only approved assets. */
export async function publicSlotMedia(brand: BrandId): Promise<Record<string, PublicMedia>> {
  const r = await query<MediaAsset & { slot: string }>(`SELECT s.slot, m.* FROM media_slot_assignments s JOIN (SELECT ${COLS} FROM media_assets) m ON m.id=s.asset_id WHERE m.brand=$1 AND m.rights_status='approved'`, [brand]);
  return Object.fromEntries(r.rows.map((row) => [row.slot, toPublic(row)]));
}

export async function publicGallery(brand: BrandId): Promise<PublicMedia[]> {
  return (await query<MediaAsset>(`SELECT ${COLS} FROM media_assets WHERE brand=$1 AND rights_status='approved' ORDER BY captured_on DESC, created_at DESC`, [brand])).rows.map(toPublic);
}

export async function isPublicAsset(brand: BrandId, id: string): Promise<boolean> {
  const r = await query("SELECT 1 FROM media_assets WHERE id=$1 AND brand=$2 AND rights_status='approved'", [id, brand]);
  return Boolean(r.rowCount);
}

export async function approvedMediaCounts(): Promise<Record<string, number>> {
  const r = await query<{ brand: string; n: string }>("SELECT brand, count(*) n FROM media_assets WHERE rights_status='approved' AND source_description NOT LIKE 'DEMO DATA%' GROUP BY brand");
  return Object.fromEntries(r.rows.map((x) => [x.brand, Number(x.n)]));
}

export const DEMO_OWNER_EMAIL = 'demo-owner@example.com';

/** Demo images plus the demo login (its password is public) — any of them blocks release. */
export async function demoAssetCount(): Promise<number> {
  const r = await query<{ n: number }>("SELECT (SELECT count(*) FROM media_assets WHERE source_description LIKE 'DEMO DATA%') + (SELECT count(*) FROM users WHERE email=$1) n", [DEMO_OWNER_EMAIL]);
  return Number(r.rows[0]!.n);
}

export async function deleteAsset(actor: Actor, id: string): Promise<void> {
  const a = await getAsset(id);
  if (!a) return;
  await query('DELETE FROM media_assets WHERE id=$1', [id]);
  await deleteAssetFiles(a.brand, id);
  await audit(actor, 'media.delete', id);
}
