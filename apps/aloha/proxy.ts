import { createProxy } from '@destin/ui/proxy';

export const proxy = createProxy({ publicSite: true, ga4: Boolean(process.env['NEXT_PUBLIC_GA4_ID']), frames: ['https://www.google.com'] });

export const config = { matcher: ['/((?!_next/static|_next/image|assets|favicon.ico|healthz).*)'] };
