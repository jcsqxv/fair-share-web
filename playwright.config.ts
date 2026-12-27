import { defineConfig, devices } from '@playwright/test'

import { appUrl, mockEnv } from './e2e/addresses.ts'

const desktop = { viewport: { width: 1280, height: 800 } }

// With a fake signed-in person and a fake API. `npm run e2e:real` has its own
// settings.
export default defineConfig({
  testDir: 'e2e/mocked',
  outputDir: 'node_modules/.e2e/results',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: { baseURL: appUrl, trace: 'retain-on-failure' },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'], ...desktop } },
    // What is on a page is the same everywhere, and moving isn't.
    ...['Firefox', 'Safari'].map((name) => ({
      name: name === 'Safari' ? 'webkit' : 'firefox',
      testIgnore: /pages\.spec/,
      use: { ...devices[`Desktop ${name}`], ...desktop },
    })),
  ],
  webServer: {
    command:
      'npx vite build --outDir node_modules/.e2e/app --logLevel warn && ' +
      `npx vite preview --outDir node_modules/.e2e/app --port ${new URL(appUrl).port}`,
    url: appUrl,
    env: mockEnv,
    timeout: 120_000,
  },
})
