import type { NextConfig } from 'next';
import { getRedirects } from '@destin/core';
import { staticSecurityHeaders } from '@destin/ui/proxy';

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
      { source: '/:path*', headers: staticSecurityHeaders() },
      { source: '/assets/:path*', headers: [{ key: 'Cache-Control', value: 'public, max-age=604800' }] },
    ];
  },
};

export default config;
