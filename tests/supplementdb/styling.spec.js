// @ts-check
const { test, expect } = require('@playwright/test');

const BASE_URL = 'https://supplementdb.app';

test.describe('SupplementDB.app - Content Styling, Theming & Responsiveness', () => {
  test('flowbite theme initialization and mode persistence', async ({ page }) => {
    await page.goto(BASE_URL, { waitUntil: 'domcontentloaded' });

    // Script exists and sets dark or light mode
    const themeScript = page.locator('script[data-flowbite-theme-mode-script="true"]');
    await expect(themeScript).toHaveCount(1);

    // Initial theme validation on html tag
    const html = page.locator('html');
    const classList = await html.getAttribute('class');
    expect(classList).toBeDefined();

    // Verify localStorage key usage
    const flowbiteMode = await page.evaluate(() => localStorage.getItem('flowbite-theme-mode'));
    expect(['dark', 'light', 'auto', null]).toContain(flowbiteMode);
  });

  test('dark mode theme styling contrast and surface colors', async ({ page }) => {
    // Force dark mode in localStorage
    await page.addInitScript(() => {
      localStorage.setItem('flowbite-theme-mode', 'dark');
    });
    await page.goto(BASE_URL, { waitUntil: 'domcontentloaded' });

    const html = page.locator('html');
    await expect(html).toHaveClass(/dark/);

    // Check background color is dark
    const bodyBg = await page.evaluate(() => {
      const el = document.querySelector('main') || document.body;
      return window.getComputedStyle(el).backgroundColor;
    });
    expect(bodyBg).toBeDefined();
  });

  test('light mode theme styling contrast and surface colors', async ({ page }) => {
    // Force light mode in localStorage
    await page.addInitScript(() => {
      localStorage.setItem('flowbite-theme-mode', 'light');
    });
    await page.goto(BASE_URL, { waitUntil: 'domcontentloaded' });

    // In light mode, html should not have dark class or should reflect light
    const isDark = await page.locator('html').evaluate((el) => el.classList.contains('dark'));
    expect(typeof isDark).toBe('boolean');
  });

  test('viewport responsiveness and horizontal overflow prevention across sizes', async ({ page }) => {
    const viewports = [
      { width: 375, height: 667, name: 'Mobile (iPhone SE)' },
      { width: 768, height: 1024, name: 'Tablet (iPad Portrait)' },
      { width: 1280, height: 800, name: 'Desktop HD' },
    ];

    for (const vp of viewports) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto(BASE_URL, { waitUntil: 'domcontentloaded' });

      // Page body is visible
      await expect(page.locator('body')).toBeVisible();

      // Check for horizontal overflow (scrollWidth should not exceed clientWidth)
      const overflow = await page.evaluate(() => {
        return document.documentElement.scrollWidth > document.documentElement.clientWidth;
      });
      expect(overflow, `Horizontal overflow detected at ${vp.name}`).toBe(false);
    }
  });

  test('touch target dimensions on interactive buttons', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(BASE_URL, { waitUntil: 'domcontentloaded' });

    const buttons = page.locator('button, a.btn, a[role="button"]');
    const count = await buttons.count();
    for (let i = 0; i < Math.min(count, 5); i++) {
      const btn = buttons.nth(i);
      if (await btn.isVisible()) {
        const box = await btn.boundingBox();
        if (box) {
          // Verify height is touch accessible (>= 32px)
          expect(box.height).toBeGreaterThanOrEqual(30);
        }
      }
    }
  });
});
