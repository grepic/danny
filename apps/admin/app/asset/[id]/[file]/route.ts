import { NextResponse } from 'next/server';
import { getAsset, readVariant } from '@destin/db';
import { requireUser } from '../../../../lib/auth';

/** Authenticated preview of any library asset (including unapproved ones). */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string; file: string }> }) {
  await requireUser('media.upload');
  const { id, file } = await ctx.params;
  const a = await getAsset(id);
  if (!a) return new NextResponse('Not found', { status: 404 });
  const buf = await readVariant(a.brand, id, file);
  if (!buf) return new NextResponse('Not found', { status: 404 });
  const type = file.endsWith('.avif') ? 'image/avif' : file.endsWith('.webp') ? 'image/webp' : 'image/jpeg';
  return new NextResponse(new Uint8Array(buf), { headers: { 'Content-Type': type, 'Cache-Control': 'private, no-store' } });
}
