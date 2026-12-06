import type { BrandId } from './types.ts';
import { brands } from './brands.ts';

export type DeployEnv = 'development' | 'test' | 'staging' | 'production';

export interface RuntimeConfig {
  deployEnv: DeployEnv;
  siteUrl: string;
  /** True only when the owner has approved launch AND the environment is production. */
  indexingEnabled: boolean;
  legalApproved: boolean;
  /** 'published' links to the operator-published FareHarbor URLs; 'disabled' replaces them with contact options. */
  bookingMode: 'published' | 'disabled';
  ga4Id: string | null;
  analyticsCrossDomains: string[];
  designReviewEnabled: boolean;
}

type Env = Record<string, string | undefined>;

function parseDeployEnv(v: string | undefined): DeployEnv {
  return v === 'production' || v === 'staging' || v === 'test' ? v : 'development';
}

const GA4_RE = /^G-[A-Z0-9]{4,16}$/;

export function getRuntimeConfig(brand: BrandId, env: Env = process.env): RuntimeConfig {
  const deployEnv = parseDeployEnv(env.DEPLOY_ENV);
  const siteUrl = (env.SITE_URL || (deployEnv === 'production' ? brands[brand].productionUrl : 'http://localhost:' + (brand === 'aloha' ? '3001' : '3002'))).replace(/\/+$/, '');
  const ga4 = env.NEXT_PUBLIC_GA4_ID && GA4_RE.test(env.NEXT_PUBLIC_GA4_ID) ? env.NEXT_PUBLIC_GA4_ID : null;
  return {
    deployEnv,
    siteUrl,
    // Fail closed: indexing requires production + explicit approval flag.
    indexingEnabled: deployEnv === 'production' && env.INDEXING_APPROVED === 'true',
    legalApproved: env.LEGAL_APPROVED === 'true',
    bookingMode: env.BOOKING_LINKS === 'disabled' ? 'disabled' : 'published',
    ga4Id: ga4,
    analyticsCrossDomains: (env.ANALYTICS_CROSS_DOMAINS || '').split(',').map((s) => s.trim()).filter((s) => /^[a-z0-9.-]+\.[a-z]{2,}$/.test(s)),
    designReviewEnabled: deployEnv !== 'production' && env.DESIGN_REVIEW !== 'off',
  };
}
