import type { BrandId, InquiryInput } from '@destin/core';
import { query } from './client.ts';
import { audit, type Actor } from './audit.ts';

export type InquiryStatus = 'new' | 'in-progress' | 'closed' | 'spam';
export interface Inquiry {
  id: string;
  brand: BrandId;
  created_at: Date;
  name: string;
  email: string;
  phone: string | null;
  topic: string;
  service_id: string | null;
  preferred_date: string | null;
  guests: number | null;
  message: string;
  status: InquiryStatus;
  delivery_status: string;
  internal_note: string | null;
}

export async function createInquiry(brand: BrandId, i: InquiryInput): Promise<string> {
  const r = await query<{ id: string }>(
    `INSERT INTO inquiries (brand, name, email, phone, topic, service_id, preferred_date, guests, message)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id`,
    [brand, i.name, i.email, i.phone || null, i.topic, i.serviceId || null, i.preferredDate || null, i.guests === '' || i.guests === undefined ? null : i.guests, i.message],
  );
  return r.rows[0]!.id;
}

export async function setDeliveryStatus(id: string, status: 'sent' | 'failed' | 'sink'): Promise<void> {
  await query('UPDATE inquiries SET delivery_status=$2 WHERE id=$1', [id, status]);
}

export async function listInquiries(brand: BrandId | 'all', status?: InquiryStatus): Promise<Inquiry[]> {
  const params: unknown[] = [];
  const where: string[] = [];
  if (brand !== 'all') where.push(`brand=$${params.push(brand)}`);
  if (status) where.push(`status=$${params.push(status)}`);
  return (await query<Inquiry>(`SELECT id, brand, created_at, name, email, phone, topic, service_id, to_char(preferred_date,'YYYY-MM-DD') preferred_date, guests, message, status, delivery_status, internal_note FROM inquiries ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY created_at DESC LIMIT 500`, params)).rows;
}

export async function updateInquiry(actor: Actor, id: string, status: InquiryStatus, note: string | null): Promise<void> {
  await query('UPDATE inquiries SET status=$2, internal_note=$3, updated_at=now(), updated_by=$4 WHERE id=$1', [id, status, note?.slice(0, 2000) ?? null, actor.id]);
  await audit(actor, 'inquiry.update', id, { status });
}

export async function deleteInquiry(actor: Actor, id: string): Promise<void> {
  await query('DELETE FROM inquiries WHERE id=$1', [id]);
  await audit(actor, 'inquiry.delete', id);
}

/** Retention: delete enquiries older than N days (run from a scheduled job). */
export async function purgeOldInquiries(days: number): Promise<number> {
  const r = await query('DELETE FROM inquiries WHERE created_at < now() - make_interval(days => $1)', [days]);
  return r.rowCount ?? 0;
}
