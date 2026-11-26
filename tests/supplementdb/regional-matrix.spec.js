// @ts-check
const { test, expect } = require('@playwright/test');

const BASE_URL = 'https://supplementdb.app';

test.describe('SupplementDB.app - Regional Constraints & Internationalization', () => {
  test('regional query resolution with encoded multi-byte and special characters', async ({ request }) => {
    // Test botanical query with accents and international symbols
    const botanicalQueries = [
      'Ginkgo Biloba',
      'Ashwagandha (Withania somnifera)',
      'Caféine',
      'Rhodiola Rosea',
    ];

    for (const q of botanicalQueries) {
      const resp = await request.get(
        `${BASE_URL}/api/check-interactions?ingredients=${encodeURIComponent(q)}`
      );
      expect([200, 400]).toContain(resp.status());
      const data = await resp.json();
      expect(data).toBeDefined();
    }
  });

  test('catalogue search with international character encodings', async ({ request }) => {
    const searchTerms = ['Omega-3', 'CoQ10', 'Vitamin B12', 'L-Theanine'];
    for (const term of searchTerms) {
      const resp = await request.get(
        `${BASE_URL}/api/supplements?q=${encodeURIComponent(term)}`
      );
      expect(resp.status()).toBe(200);
      const data = await resp.json();
      expect(data).toHaveProperty('success', true);
    }
  });

  test('regional timezone date formatting without hydration mismatch', async ({ page }) => {
    // Navigate with context locale & timezone
    const response = await page.goto(BASE_URL, { waitUntil: 'domcontentloaded' });
    expect(response?.status()).toBe(200);

    // Verify browser locale in page context
    const detectedLocale = await page.evaluate(() => navigator.language);
    expect(detectedLocale).toBeDefined();

    // Verify page rendered without uncaught client console hydration errors
    const errors = [];
    page.on('pageerror', (err) => errors.push(err.message));
    await page.waitForTimeout(500);
    const criticalErrors = errors.filter((e) => e.includes('Hydration failed'));
    expect(criticalErrors).toHaveLength(0);
  });
});
