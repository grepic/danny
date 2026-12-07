import type { BrandId, Fact } from './types.ts';
import { resolveSite, type OverrideMap } from './resolve.ts';
import { bookingTargets, operators } from './catalog.ts';
import { getRuntimeConfig } from './config.ts';

export interface GateCheck {
  id: string;
  brand: BrandId | 'both';
  requirement: string;
  passed: boolean;
  evidence: string;
}

export interface GateInput {
  overrides?: Partial<Record<BrandId, OverrideMap>>;
  approvedMediaCount?: Partial<Record<BrandId, number>>;
  /** Number of media assets created by the demo seed (must be 0 for release). */
  demoAssetCount?: number;
  env?: Record<string, string | undefined>;
  /** Owner sign-offs recorded in the admin (key → ISO date). */
  signoffs?: Record<string, string>;
}

/** Every demo/placeholder value carries this marker in its source/evidence so it can never pass the gate. */
export const DEMO_MARKER = 'DEMO DATA';

export const REQUIRED_SIGNOFFS = [
  'brand-assets-approved',
  'palette-approved',
  'legal-texts-approved',
  'legacy-url-map-verified',
  'fareharbor-mapping-verified',
  'booking-test-procedure-approved',
  'consent-analytics-tested',
  'hosting-dns-tls-verified',
  'rollback-plan-approved',
  'final-preview-approved',
] as const;

export function evaluateReleaseGate(input: GateInput = {}): { releaseReady: boolean; checks: GateCheck[] } {
  const checks: GateCheck[] = [];
  const env = input.env ?? {};
  for (const brandId of ['aloha', 'rent-boats'] as BrandId[]) {
    const site = resolveSite(brandId, input.overrides?.[brandId]);
    const b = site.brand;
    const isDemo = (f: Fact<unknown>) => Boolean(f.source?.startsWith(DEMO_MARKER));
    const fact = (id: string, label: string, f: Fact<unknown>) =>
      checks.push({ id: `${brandId}.${id}`, brand: brandId, requirement: `${label} approved by owner`, passed: f.status === 'approved' && !isDemo(f), evidence: isDemo(f) ? 'DEMO DATA — not owner-approved' : `status=${f.status}` });
    fact('legal-name', 'Legal name / DBA', b.legalName);
    fact('address', 'Address and map pin (194 vs 404 Harbor Blvd)', b.address);
    fact('phone', 'Public phone', b.phone);
    fact('hours', 'Opening hours', b.openingHours);
    for (const s of site.services) {
      fact(`${s.id}.capacity`, `${s.name} capacity`, s.capacity);
      const t = bookingTargets[s.bookingTargetId]!;
      checks.push({ id: `${brandId}.${s.id}.booking`, brand: brandId, requirement: `${s.name}: FareHarbor product mapping verified with an authorized test`, passed: t.status === 'verified', evidence: `status=${t.status}` });
    }
    const media = input.approvedMediaCount?.[brandId] ?? 0;
    checks.push({ id: `${brandId}.media`, brand: brandId, requirement: 'Original, rights-cleared photography for hero and service slots', passed: media >= 4, evidence: `${media} approved assets (minimum 4 for launch)` });
    const cfg = getRuntimeConfig(brandId, env);
    checks.push({ id: `${brandId}.site-url`, brand: brandId, requirement: 'Production SITE_URL uses HTTPS on the brand domain', passed: cfg.siteUrl === `https://${b.domain}`, evidence: `SITE_URL=${cfg.siteUrl}` });
  }
  for (const op of Object.values(operators)) {
    if (op.id === 'aloha') continue;
    checks.push({ id: `operator.${op.id}.relationship`, brand: 'rent-boats', requirement: `${op.name}: commercial relationship and media rights confirmed`, passed: op.relationship.status === 'approved', evidence: `status=${op.relationship.status}` });
  }
  const demoOverrides = (['aloha', 'rent-boats'] as BrandId[]).reduce((n, b) => n + Object.values(input.overrides?.[b] ?? {}).filter((v) => JSON.stringify(v).includes(DEMO_MARKER)).length, 0);
  const demoAssets = input.demoAssetCount ?? 0;
  checks.push({ id: 'demo.removed', brand: 'both', requirement: 'No demo/placeholder data present (run pnpm demo:clear)', passed: demoOverrides === 0 && demoAssets === 0, evidence: `${demoOverrides} demo content values, ${demoAssets} demo images` });
  checks.push({ id: 'contact.delivery', brand: 'both', requirement: 'Contact form delivery provider configured (SMTP) with recipient', passed: Boolean(env.SMTP_URL && env.INQUIRY_RECIPIENT_ALOHA && env.INQUIRY_RECIPIENT_RENT_BOATS), evidence: env.SMTP_URL ? 'SMTP configured' : 'SMTP_URL not set' });
  checks.push({ id: 'analytics.ga4', brand: 'both', requirement: 'GA4 property authorized and consent flow tested', passed: Boolean(env.NEXT_PUBLIC_GA4_ID) && Boolean(input.signoffs?.['consent-analytics-tested']), evidence: env.NEXT_PUBLIC_GA4_ID ? 'GA4 ID set' : 'NEXT_PUBLIC_GA4_ID not set' });
  for (const s of REQUIRED_SIGNOFFS) {
    checks.push({ id: `signoff.${s}`, brand: 'both', requirement: `Owner sign-off: ${s}`, passed: Boolean(input.signoffs?.[s]), evidence: input.signoffs?.[s] ? `signed ${input.signoffs[s]}` : 'missing' });
  }
  return { releaseReady: checks.every((c) => c.passed), checks };
}
