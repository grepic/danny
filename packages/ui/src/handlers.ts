import 'server-only';
import { NextResponse, type NextRequest } from 'next/server';
import { draftMode } from 'next/headers';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { MIN_FORM_FILL_MS, destinToday, flattenZodErrors, getRuntimeConfig, inquirySchema, INQUIRY_TOPIC_LABELS, robotsTxt, sitemapEntries, type BrandId } from '@destin/core';
import { getSiteData } from './site.ts';
import { inMaintenance, RETRY_AFTER } from './maintenance.ts';
import { wasPublicAsset } from './snapshot.ts';
import { createInquiry, deliverInternal, hasDatabase, isPublicAsset, canTakeInquiries, inquiryRecipient, keyedHash, mailMode, query, rateLimit, readVariant, setDeliveryStatus } from '@destin/db';

const MAX_BODY = 24 * 1024;

function clientIp(req: NextRequest): string {
  // Only trust X-Forwarded-For when explicitly configured behind a known reverse proxy.
  if (process.env.TRUST_PROXY === 'true') return req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  return req.headers.get('x-real-ip') || 'direct';
}

function sameOrigin(req: NextRequest, siteUrl: string): boolean {
  const origin = req.headers.get('origin');
  if (!origin) return false;
  const host = req.headers.get('x-forwarded-host') ?? req.headers.get('host');
  try {
    const o = new URL(origin);
    return o.origin === new URL(siteUrl).origin || o.host === host;
  } catch {
    return false;
  }
}

export function createInquiryHandler(brand: BrandId) {
  return async function POST(req: NextRequest) {
    const cfg = getRuntimeConfig(brand);
    const wantsJson = (req.headers.get('accept') ?? '').includes('application/json');
    const respond = (status: number, body: { ok: boolean; message?: string; errors?: Record<string, string> }, redirectStatus: string) =>
      wantsJson ? NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } }) : NextResponse.redirect(new URL(`/contact/?status=${redirectStatus}#contact-form`, cfg.siteUrl), 303);

    if (!sameOrigin(req, cfg.siteUrl)) return respond(403, { ok: false, message: 'Request origin not allowed.' }, 'error');
    const ctype = req.headers.get('content-type') ?? '';
    if (!/^(multipart\/form-data|application\/x-www-form-urlencoded)/.test(ctype)) return respond(415, { ok: false, message: 'Unsupported form encoding.' }, 'error');
    if (Number(req.headers.get('content-length') ?? 0) > MAX_BODY) return respond(413, { ok: false, message: 'Message too long.' }, 'error');
    if (!canTakeInquiries(brand) || (await inMaintenance())) return respond(503, { ok: false, message: 'Online enquiries are not available. Please call or email.' }, 'unavailable');

    let raw: Record<string, string>;
    try {
      const fd = await req.formData();
      raw = {};
      for (const [k, v] of fd.entries()) if (typeof v === 'string') raw[k] = v;
    } catch {
      return respond(400, { ok: false, message: 'The form could not be read.' }, 'error');
    }

    try {
      const rl = await rateLimit(`inquiry:${brand}`, keyedHash(clientIp(req)), 5, 600);
      if (!rl.allowed) return respond(429, { ok: false, message: 'Too many messages from this connection. Please call or email instead, or try again later.' }, 'rate');
    } catch {
      return respond(503, { ok: false, message: 'Online enquiries are temporarily unavailable. Please call or email.' }, 'unavailable');
    }

    if (raw.website) return respond(400, { ok: false, message: 'Your message could not be processed.' }, 'error');
    const parsed = inquirySchema.safeParse(raw);
    if (!parsed.success) return respond(422, { ok: false, message: 'Please correct the highlighted fields.', errors: flattenZodErrors(parsed.error) }, 'error');
    const data = parsed.data;
    if (Date.now() - data.startedAt < MIN_FORM_FILL_MS) return respond(400, { ok: false, message: 'That was very quick — please review your message and send again.' }, 'error');
    if (data.preferredDate && data.preferredDate < destinToday()) return respond(422, { ok: false, message: 'Please correct the highlighted fields.', errors: { preferredDate: 'Choose today or a future date.' } }, 'error');

    let id: string;
    try {
      id = await createInquiry(brand, data);
    } catch (e) {
      console.error('[inquiry] store failed', (e as Error).message.split('\n')[0]);
      return respond(503, { ok: false, message: 'Your message could not be saved. Please call or email.' }, 'unavailable');
    }
    const recipient = inquiryRecipient(brand);
    if (recipient && mailMode() !== 'none') {
      const subject = `New website enquiry (${brand}): ${INQUIRY_TOPIC_LABELS[data.topic]}`;
      // Notification contains no message body or contact details: staff read the enquiry in the authenticated admin.
      const body = `A new enquiry was received on ${cfg.siteUrl}.\nTopic: ${INQUIRY_TOPIC_LABELS[data.topic]}\nReference: ${id}\nOpen the admin Inquiries page to read and reply.`;
      const status = await deliverInternal(recipient, subject, body).catch(() => 'failed' as const);
      await setDeliveryStatus(id, status).catch(() => {});
    }
    console.info(`[inquiry] stored ref=${id.slice(0, 8)} brand=${brand}`);
    return respond(201, { ok: true, message: 'Received' }, 'sent');
  };
}

/* ---------------- Draft preview ---------------- */

export function signPreviewToken(brand: BrandId, ttlSeconds = 900, secret = process.env.PREVIEW_SECRET): string {
  if (!secret || secret.length < 32) throw new Error('PREVIEW_SECRET (>=32 chars) is not configured');
  const payload = Buffer.from(JSON.stringify({ b: brand, exp: Math.floor(Date.now() / 1000) + ttlSeconds })).toString('base64url');
  return `${payload}.${createHmac('sha256', secret).update(payload).digest('base64url')}`;
}

export function verifyPreviewToken(brand: BrandId, token: string, secret = process.env.PREVIEW_SECRET): boolean {
  if (!secret || secret.length < 32) return false;
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return false;
  const expected = createHmac('sha256', secret).update(payload).digest('base64url');
  if (sig.length !== expected.length || !timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return false;
  try {
    const p = JSON.parse(Buffer.from(payload, 'base64url').toString());
    return p.b === brand && typeof p.exp === 'number' && p.exp > Date.now() / 1000;
  } catch {
    return false;
  }
}

export function createDraftHandler(brand: BrandId) {
  return async function GET(req: NextRequest) {
    const url = new URL(req.url);
    const dm = await draftMode();
    const base = getRuntimeConfig(brand).siteUrl;
    if (url.searchParams.get('disable')) {
      dm.disable();
      return NextResponse.redirect(new URL('/', base), 303);
    }
    const token = url.searchParams.get('token') ?? '';
    const path = url.searchParams.get('path') ?? '/';
    if (!verifyPreviewToken(brand, token)) return new NextResponse('Invalid or expired preview link', { status: 401 });
    const safePath = /^\/[a-z0-9\-/]*$/.test(path) && !path.startsWith('//') ? path : '/';
    dm.enable();
    return NextResponse.redirect(new URL(safePath, base), 303);
  };
}

/* ---------------- Media ---------------- */

const TYPES: Record<string, string> = { webp: 'image/webp', avif: 'image/avif', jpg: 'image/jpeg' };

export function createMediaHandler(brand: BrandId) {
  return async function GET(_req: NextRequest, ctx: { params: Promise<{ id: string; file: string }> }) {
    const { id, file } = await ctx.params;
    if (!hasDatabase()) return new NextResponse('Not found', { status: 404 });
    if (!(await isPublicAsset(brand, id).catch(() => wasPublicAsset(brand, id)))) return new NextResponse('Not found', { status: 404 });
    const buf = await readVariant(brand, id, file);
    if (!buf) return new NextResponse('Not found', { status: 404 });
    return new NextResponse(new Uint8Array(buf), {
      headers: { 'Content-Type': TYPES[file.split('.').pop()!]!, 'Cache-Control': process.env.SITE_PASSWORD ? 'private, no-store' : 'public, max-age=2592000, s-maxage=86400, stale-while-revalidate=604800', 'X-Content-Type-Options': 'nosniff' },
    });
  };
}

/* ---------------- Speculation rules ---------------- */

/** Chromium fetches a page of this site when the visitor points at its link, so it opens at once. Others ignore this. */
export function speculationHandler() {
  const rules = { prefetch: [{ where: { and: [{ href_matches: '/*' }, { not: { href_matches: '/api/*' } }, { not: { href_matches: '/*\\?*' } }] }, eagerness: 'moderate' }] };
  return new NextResponse(JSON.stringify(rules), { headers: { 'Content-Type': 'application/speculationrules+json', 'Cache-Control': 'public, max-age=86400' } });
}

/* ---------------- SEO files ---------------- */

export function createRobotsHandler(brand: BrandId) {
  return function GET() {
    return new NextResponse(robotsTxt(getRuntimeConfig(brand)), { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600' } });
  };
}

function xmlEscape(s: string) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function createSitemapHandler(brand: BrandId) {
  return async function GET() {
    const cfg = getRuntimeConfig(brand);
    // Fail closed: no public sitemap until the release gate passes and indexing is approved.
    if (!cfg.indexingEnabled) return new NextResponse('Not found', { status: 404, headers: { 'X-Robots-Tag': 'noindex' } });
    const site = await getSiteData(brand);
    if (site.dataSource === 'seed-fallback' || (await inMaintenance())) return new NextResponse('Temporarily unavailable', { status: 503, headers: { 'Retry-After': RETRY_AFTER, 'Cache-Control': 'no-store' } });
    const urls = sitemapEntries(brand, cfg, site.pages)
      .map((e) => `  <url><loc>${xmlEscape(e.url)}</loc><lastmod>${e.lastModified}</lastmod></url>`)
      .join('\n');
    return new NextResponse(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`, {
      headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=3600' },
    });
  };
}

export function createManifestHandler(brand: BrandId) {
  return function GET() {
    const aloha = brand === 'aloha';
    return NextResponse.json(
      {
        name: aloha ? 'Aloha Pontoon Rentals' : 'Rent Boats Destin FL',
        short_name: aloha ? 'Aloha' : 'Rent Boats',
        start_url: '/',
        display: 'browser',
        background_color: aloha ? '#F6F1E7' : '#F3F8F7',
        theme_color: aloha ? '#123B39' : '#102B39',
        icons: [
          { src: '/assets/brand/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/assets/brand/icon-512.png', sizes: '512x512', type: 'image/png' },
        ],
      },
      { headers: { 'Content-Type': 'application/manifest+json' } },
    );
  };
}

/* ---------------- Health check ---------------- */

/** For uptime monitoring and containers: 503 while the database is unreachable (the site then runs on its last published copy). */
export async function healthHandler() {
  const database = !hasDatabase() ? 'off' : await query('SELECT 1').then(() => 'up', () => 'down');
  return NextResponse.json({ ok: database !== 'down', database, maintenance: await inMaintenance() }, { status: database === 'down' ? 503 : 200, headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } });
}
