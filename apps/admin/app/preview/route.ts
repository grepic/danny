import { NextResponse, type NextRequest } from 'next/server';
import { signPreviewToken } from '@destin/ui';
import { publicUrl, requireUser } from '../../lib/auth';

export async function GET(req: NextRequest) {
  await requireUser('content.read');
  const brand = new URL(req.url).searchParams.get('brand') === 'rent-boats' ? 'rent-boats' : 'aloha';
  const path = new URL(req.url).searchParams.get('path') ?? '/';
  try {
    const token = signPreviewToken(brand, 900);
    return NextResponse.redirect(`${publicUrl(brand)}/api/draft/?token=${encodeURIComponent(token)}&path=${encodeURIComponent(path)}`, 303);
  } catch (e) {
    return new NextResponse(`Preview unavailable: ${(e as Error).message}`, { status: 503 });
  }
}
