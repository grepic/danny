import type { NextConfig } from 'next';
import { getRedirects } from '@destin/core';
import { staticSecurityHeaders } from '@destin/ui/proxy';

// Load the monorepo root .env (if present) so all apps share one local configuration.
try {
  process.loadEnvFile(new URL('../../.env', import.meta.url));
} catch {
  /* no root .env — rely on the process environment */
}


const config: NextConfig = {
  trailingSlash: true,
  skipTrailingSlashRedirect: true, // done in proxy.ts, after the redirects below
  poweredByHeader: false,
  reactStrictMode: true,
  transpilePackages: ['@destin/core', '@destin/ui', '@destin/db'],
  serverExternalPackages: ['mysql2', 'sharp', 'nodemailer'],
  images: { unoptimized: true },
  async redirects() {
    return getRedirects('rent-boats').map((r) => ({ source: r.source, destination: r.destination, permanent: true }));
  },
  async headers() {
    return [
      { source: '/:path*', headers: staticSecurityHeaders() },
      { source: '/assets/:path*', headers: [{ key: 'Cache-Control', value: 'public, max-age=604800' }] },
      // File names contain a hash of the content (packages/ui/scripts/build-assets.mjs).
      { source: '/assets/build/:path*', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
    ];
  },
};

export default config;
