import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  workers: 3,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:8081',
    reducedMotion: 'reduce',
    trace: 'on-first-retry',
    ...devices['Desktop Chrome'],
    hasTouch: true,
  },
  webServer: {
    command: 'npm run dev -- --host 127.0.0.1 --port 8081',
    url: 'http://127.0.0.1:8081',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
