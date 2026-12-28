import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end tests run against production builds (`next build` must have run) on dedicated
 * ports with an isolated test database. External requests (FareHarbor, Google) are blocked in tests.
 */
const TEST_DB = process.env.E2E_DATABASE_URL || '';
const common = {
  DATABASE_URL: TEST_DB,
  DEPLOY_ENV: 'test',
  MAIL_MODE: 'sink',
  ALOHA_PUBLIC_URL: 'http://localhost:4001',
  RENT_BOATS_PUBLIC_URL: 'http://localhost:4002',
  MEDIA_STORAGE_DIR: `${process.cwd()}/test-results/media-storage`,
  ADMIN_PUBLIC_URL: 'http://localhost:4010',
  ADMIN_REQUIRE_MFA: 'true',
  PREVIEW_SECRET: 'e2e-only-preview-secret-never-used-elsewhere', // the tests must not depend on a local .env
};
const chrome = process.env.PW_CHROME_PATH || '/usr/bin/google-chrome';
const launchOptions = { executablePath: chrome, args: ['--no-sandbox'] };

export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  expect: { timeout: 8_000 },
  fullyParallel: false,
  workers: 2,
  retries: 0,
  reporter: [['list'], ['json', { outputFile: 'test-results/e2e-results.json' }]],
  globalSetup: './e2e/global-setup.ts',
  use: { trace: 'retain-on-failure', launchOptions },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 }, launchOptions } },
    { name: 'tablet', use: { viewport: { width: 834, height: 1112 }, deviceScaleFactor: 2, hasTouch: true, launchOptions }, testMatch: /(responsive|screens)\.spec\.ts/ },
    { name: 'mobile-portrait', use: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, launchOptions }, testMatch: /(responsive|screens|nav)\.spec\.ts/ },
    { name: 'mobile-landscape', use: { viewport: { width: 844, height: 390 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, launchOptions }, testMatch: /(responsive|screens)\.spec\.ts/ },
  ],
  webServer: [
    { command: 'pnpm --filter @destin/aloha exec next start -p 4001', url: 'http://localhost:4001/robots.txt', env: { ...common, SITE_URL: 'http://localhost:4001' }, reuseExistingServer: false, timeout: 60_000 },
    { command: 'pnpm --filter @destin/rent-boats exec next start -p 4002', url: 'http://localhost:4002/robots.txt', env: { ...common, SITE_URL: 'http://localhost:4002' }, reuseExistingServer: false, timeout: 60_000 },
    { command: 'pnpm --filter @destin/admin exec next start -p 4010', url: 'http://localhost:4010/login', env: { ...common }, reuseExistingServer: false, timeout: 60_000 },
  ],
});
