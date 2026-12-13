import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  timeout: 30000,
  fullyParallel: false,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:8100',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    geolocation: { latitude: -33.51648, longitude: -70.75877 },
    permissions: ['geolocation'],
  },
  projects: [
    {
      name: 'Android-Pixel-7',
      use: { ...devices['Pixel 7'] },
    },
    {
      name: 'iOS-iPhone-14',
      use: { ...devices['iPhone 14'], browserName: 'chromium' },
    },
  ],
  webServer: {
    command: 'npm start',
    url: 'http://localhost:8100',
    reuseExistingServer: true,
    timeout: 120000,
  },
});