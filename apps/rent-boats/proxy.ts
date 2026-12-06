import { createProxy } from '@destin/ui/proxy';

export const proxy = createProxy({ ga4: Boolean(process.env['NEXT_PUBLIC_GA4_ID']), frames: ['https://www.google.com'] });

export const config = {
  matcher: [
    {
      source: '/((?!api|_next/static|_next/image|media|assets|favicon.ico).*)',
      missing: [
        { type: 'header', key: 'next-router-prefetch' },
        { type: 'header', key: 'purpose', value: 'prefetch' },
      ],
    },
  ],
};
