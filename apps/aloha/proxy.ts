import { createProxy } from '@destin/ui/proxy';

export const proxy = createProxy({ ga4: Boolean(process.env['NEXT_PUBLIC_GA4_ID']), frames: ['https://www.google.com'] });

export const config = { matcher: ['/((?!api|_next/static|_next/image|media|assets|favicon.ico).*)'] };
