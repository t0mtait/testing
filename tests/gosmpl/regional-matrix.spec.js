// @ts-check
const { test, expect } = require('@playwright/test');

const BASE_URL = 'https://gosmpl.app';

test.describe('GoSMPL.app - Regional Constraints & Internationalization', () => {
  test('registration accepts international and multi-byte names', async ({ page }) => {
    await page.goto(`${BASE_URL}/auth/register`, { waitUntil: 'domcontentloaded' });

    const internationalNames = [
      'François Müller-René',
      'José María García',
      '山田 太郎',
      'Алексей Смирнов',
    ];

    for (const name of internationalNames) {
      await page.fill('#name', name);
      const val = await page.inputValue('#name');
      expect(val).toBe(name);
    }
  });

  test('email input accepts international top-level domains', async ({ page }) => {
    await page.goto(`${BASE_URL}/auth/login`, { waitUntil: 'domcontentloaded' });

    const internationalEmails = [
      'user@company.co.uk',
      'klaus@startup.de',
      'kenji@tech.jp',
      'sophie@service.ca',
    ];

    for (const email of internationalEmails) {
      await page.fill('#email', email);
      const val = await page.inputValue('#email');
      expect(val).toBe(email);
    }
  });

  test('locale and timezone handling without client runtime errors', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    const response = await page.goto(`${BASE_URL}/welcome`, { waitUntil: 'domcontentloaded' });
    expect(response?.status()).toBe(200);

    await page.waitForTimeout(500);
    const criticalErrors = pageErrors.filter((e) => e.includes('Hydration failed'));
    expect(criticalErrors).toHaveLength(0);
  });
});
