import type { NextConfig } from 'next';
import { getRedirects, getRuntimeConfig } from '@destin/core';
import { securityHeaders } from '@destin/ui/proxy';

// Load the monorepo root .env (if present) so all apps share one local configuration.
try {
  process.loadEnvFile(new URL('../../.env', import.meta.url));
} catch {
  /* no root .env — rely on the process environment */
}

const cfg = getRuntimeConfig('rent-boats');

const config: NextConfig = {
  trailingSlash: true,
  poweredByHeader: false,
  reactStrictMode: true,
  transpilePackages: ['@destin/core', '@destin/ui', '@destin/db'],
  serverExternalPackages: ['pg', 'sharp', 'nodemailer'],
  images: { unoptimized: true },
  async redirects() {
    return getRedirects('rent-boats').map((r) => ({ source: r.source, destination: r.destination, permanent: true }));
  },
  async headers() {
    return [
      { source: '/:path*', headers: securityHeaders(cfg.indexingEnabled, cfg.deployEnv === 'production') },
      { source: '/assets/:path*', headers: [{ key: 'Cache-Control', value: 'public, max-age=604800' }] },
    ];
  },
};

export default config;
