import { defineConfig } from '@playwright/test';

const baseURL = 'http://localhost:3000';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: 'list',
  use: {
    baseURL,
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    locale: 'fa-IR',
    timezoneId: 'Asia/Tehran',
    permissions: ['camera', 'microphone'],
    channel: 'chrome',
    launchOptions: {
      args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
    },
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'mobile-light', use: { colorScheme: 'light' } },
    { name: 'mobile-dark', use: { colorScheme: 'dark' } },
  ],
  webServer: {
    command: 'pnpm exec next dev --hostname localhost --port 3000',
    url: `${baseURL}/welcome/`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    env: {
      NEXT_PUBLIC_ENROLLMENT_SERVICE: 'mock',
      NEXT_PUBLIC_FIXTURES: '1',
    },
  },
});
