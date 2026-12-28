import { randomUUID } from 'node:crypto';
import nodemailer from 'nodemailer';
import type { BrandId } from '@destin/core';
import { hasDatabase, query } from './client.ts';

export type MailMode = 'smtp' | 'sink' | 'none';

export function mailMode(): MailMode {
  if (process.env.SMTP_URL) return 'smtp';
  // The sink is never allowed in production: it would report success without delivery.
  if (process.env.MAIL_MODE === 'sink' && process.env.DEPLOY_ENV !== 'production') return 'sink';
  return 'none';
}

/** Inbox for new enquiries. Outside production a placeholder is enough, because the sink only stores the message. */
export function inquiryRecipient(brand: BrandId): string | null {
  const to = process.env[brand === 'aloha' ? 'INQUIRY_RECIPIENT_ALOHA' : 'INQUIRY_RECIPIENT_RENT_BOATS']?.trim();
  return to || (process.env.DEPLOY_ENV === 'production' ? null : 'owner@localhost');
}

/** The form is offered only when someone will hear about the message. */
export function canTakeInquiries(brand: BrandId): boolean {
  return hasDatabase() && (process.env.DEPLOY_ENV !== 'production' || (mailMode() !== 'none' && inquiryRecipient(brand) !== null));
}

/**
 * Deliver an internal notification. Returns 'sent' only after the SMTP server accepted it.
 * In sink mode the message is captured in mail_outbox for local testing — nothing leaves the machine.
 */
export async function deliverInternal(recipient: string, subject: string, body: string): Promise<'sent' | 'sink' | 'failed'> {
  const mode = mailMode();
  if (mode === 'sink') {
    await query('INSERT INTO mail_outbox (id, mode, recipient, subject, body, status) VALUES ($1,$2,$3,$4,$5,$6)', [randomUUID(), 'sink', recipient, subject, body, 'captured']);
    return 'sink';
  }
  if (mode === 'smtp') {
    try {
      const t = nodemailer.createTransport(process.env.SMTP_URL!);
      await t.sendMail({ from: process.env.MAIL_FROM || 'no-reply@localhost', to: recipient, subject, text: body });
      await query('INSERT INTO mail_outbox (id, mode, recipient, subject, body, status) VALUES ($1,$2,$3,$4,$5,$6)', [randomUUID(), 'smtp', recipient, subject, '[body omitted]', 'sent']);
      return 'sent';
    } catch (e) {
      await query('INSERT INTO mail_outbox (id, mode, recipient, subject, body, status, error) VALUES ($1,$2,$3,$4,$5,$6,$7)', [randomUUID(), 'smtp', recipient, subject, '[body omitted]', 'failed', (e as Error).message.slice(0, 300)]);
      return 'failed';
    }
  }
  return 'failed';
}

export const RESET_SUBJECT = 'Reset your Destin admin password';

/** Link to the admin for e-mails. Configured, never taken from the request, so a forged Host header cannot redirect a reset link. */
export function adminUrl(): string | null {
  const url = process.env.ADMIN_PUBLIC_URL || (process.env.DEPLOY_ENV === 'production' ? '' : 'http://localhost:3010');
  return url ? url.replace(/\/+$/, '') : null;
}

export function resetLink(token: string): string {
  const base = adminUrl();
  if (!base) throw new Error('ADMIN_PUBLIC_URL is not set');
  return `${base}/login/reset?token=${encodeURIComponent(token)}`;
}

export async function listOutbox(limit = 50): Promise<{ id: string; created_at: Date; mode: string; recipient: string; subject: string; body: string; status: string }[]> {
  return (await query('SELECT id, created_at, mode, recipient, subject, body, status FROM mail_outbox ORDER BY created_at DESC LIMIT ' + Math.max(1, Math.trunc(limit)))).rows as never;
}
