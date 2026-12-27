import { defineConfig, devices } from '@playwright/test'

// Against the real API and Keycloak on this machine. `npm run e2e:real` checks
// that they run first. Never part of CI.
export default defineConfig({
  testDir: 'e2e/real',
  outputDir: 'node_modules/.e2e/real',
  // The people share one group, so nothing runs side by side or twice.
  workers: 1,
  retries: 0,
  timeout: 90_000,
  expect: { timeout: 10_000 },
  reporter: 'list',
  use: {
    ...devices['Desktop Chrome'],
    baseURL: 'http://localhost:3000',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:3000',
    // The API answers only this port, where a dev server may be up already.
    reuseExistingServer: true,
  },
})
