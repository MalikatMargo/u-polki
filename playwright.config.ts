import { defineConfig, devices } from '@playwright/test';

const externalUrl = process.env.E2E_BASE_URL;
const baseURL = externalUrl || 'http://127.0.0.1:3225';

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  workers: 1,
  use: { ...devices['Desktop Chrome'], baseURL, trace: 'retain-on-failure' },
  webServer: externalUrl ? undefined : {
    command: 'node scripts/test-server.mjs',
    url: `${baseURL}/shop`,
    gracefulShutdown: { signal: 'SIGTERM', timeout: 5000 },
  },
});
