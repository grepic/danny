import type { Page } from '@playwright/test';
import { getPages } from '../packages/core/src/index.ts';

export const BRANDS = [
  { id: 'aloha' as const, base: 'http://localhost:4001' },
  { id: 'rent-boats' as const, base: 'http://localhost:4002' },
];

export function routes(brand: 'aloha' | 'rent-boats') {
  return getPages(brand).map((p) => (p.slug ? `/${p.slug}/` : '/'));
}

/** Block all third-party requests so tests never touch FareHarbor, Google or YouTube. */
export async function blockExternal(page: Page) {
  await page.context().route(/^https?:\/\/(?!localhost)/, (r) => r.abort());
}

export async function events(page: Page): Promise<{ name: string; params: Record<string, unknown>; sent: boolean }[]> {
  return page.evaluate(() => (window as unknown as { __destinEvents?: never[] }).__destinEvents ?? []);
}
