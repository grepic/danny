import type { NextConfig } from 'next';
import { securityHeaders } from '@destin/ui/proxy';

try {
  process.loadEnvFile(new URL('../../.env', import.meta.url));
} catch {
  /* no root .env */
}

const config: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  transpilePackages: ['@destin/core', '@destin/ui', '@destin/db'],
  serverExternalPackages: ['pg', 'sharp', 'nodemailer', 'qrcode'],
  experimental: { serverActions: { bodySizeLimit: '16mb' } },
  async headers() {
    return [
      { source: '/:path*', headers: [...securityHeaders(false, process.env.DEPLOY_ENV === 'production'), { key: 'Cache-Control', value: 'no-store' }] },
    ];
  },
};

export default config;
