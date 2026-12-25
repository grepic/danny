import { createProxy } from '@destin/ui/proxy';

// The admin is private: no third-party scripts, frames or analytics.
export const proxy = createProxy({ nonce: true, ga4: false, frames: [], alwaysNoindex: true });

export const config = {
  matcher: [
    {
      source: '/((?!_next/static|_next/image|favicon.ico).*)',
      missing: [
        { type: 'header', key: 'next-router-prefetch' },
        { type: 'header', key: 'purpose', value: 'prefetch' },
      ],
    },
  ],
};
