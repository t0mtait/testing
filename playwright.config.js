// @ts-check
const { defineConfig, devices } = require('@playwright/test');

/**
 * Enhanced Cross-Platform, Device, Locale & Theme Test Matrix
 * @see https://playwright.dev/docs/test-configuration
 */
module.exports = defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 1,
  workers: process.env.CI ? 2 : 4,
  timeout: 30000,
  expect: {
    timeout: 7000,
  },
  reporter: [
    ['list'],
    ['html', { outputFolder: 'playwright-report', open: 'never' }],
    ['json', { outputFile: 'test-results/results.json' }],
  ],
  use: {
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    actionTimeout: 10000,
    navigationTimeout: 15000,
  },

  projects: [
    /* Desktop Chrome - Light Theme */
    {
      name: 'desktop-chrome-light',
      use: {
        ...devices['Desktop Chrome'],
        colorScheme: 'light',
      },
    },

    /* Desktop Chrome - Dark Theme */
    {
      name: 'desktop-chrome-dark',
      use: {
        ...devices['Desktop Chrome'],
        colorScheme: 'dark',
      },
    },

    /* Desktop Firefox */
    {
      name: 'desktop-firefox',
      use: {
        ...devices['Desktop Firefox'],
        colorScheme: 'dark',
      },
    },

    /* Mobile Android - Pixel 7 */
    {
      name: 'mobile-chrome-pixel',
      use: {
        ...devices['Pixel 7'],
        colorScheme: 'dark',
      },
    },

    /* Mobile iOS - iPhone 14 (Chromium touch & viewport emulation) */
    {
      name: 'mobile-safari-iphone',
      use: {
        ...devices['iPhone 14'],
        defaultBrowserType: 'chromium',
        colorScheme: 'light',
      },
    },

    /* Tablet - iPad Pro 11 */
    {
      name: 'tablet-ipad-pro',
      use: {
        ...devices['iPad Pro 11'],
        defaultBrowserType: 'chromium',
        colorScheme: 'dark',
      },
    },

    /* Regional Constraints: United Kingdom (en-GB, London timezone & locale) */
    {
      name: 'regional-en-gb',
      use: {
        ...devices['Desktop Chrome'],
        locale: 'en-GB',
        timezoneId: 'Europe/London',
        geolocation: { latitude: 51.5074, longitude: -0.1278 },
        permissions: ['geolocation'],
      },
    },

    /* Regional Constraints: Germany / EU (de-DE, Berlin timezone & locale) */
    {
      name: 'regional-de-de',
      use: {
        ...devices['Desktop Chrome'],
        locale: 'de-DE',
        timezoneId: 'Europe/Berlin',
        geolocation: { latitude: 52.5200, longitude: 13.4050 },
        permissions: ['geolocation'],
      },
    },

    /* Regional Constraints: Japan / Asia (ja-JP, Tokyo timezone & locale) */
    {
      name: 'regional-ja-jp',
      use: {
        ...devices['Desktop Chrome'],
        locale: 'ja-JP',
        timezoneId: 'Asia/Tokyo',
        geolocation: { latitude: 35.6762, longitude: 139.6503 },
        permissions: ['geolocation'],
      },
    },

    /* Regional Constraints: Canada (fr-CA, Toronto timezone & locale) */
    {
      name: 'regional-fr-ca',
      use: {
        ...devices['Desktop Chrome'],
        locale: 'fr-CA',
        timezoneId: 'America/Toronto',
        geolocation: { latitude: 43.6532, longitude: -79.3832 },
        permissions: ['geolocation'],
      },
    },
  ],
});
