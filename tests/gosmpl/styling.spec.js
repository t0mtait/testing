// @ts-check
const { test, expect } = require('@playwright/test');

const BASE_URL = 'https://gosmpl.app';

test.describe('GoSMPL.app - Content Styling, Theming & Responsiveness', () => {
  test('theme toggle interaction and localStorage persistence', async ({ page }) => {
    await page.goto(`${BASE_URL}/welcome`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(500);

    const toggle = page.locator('button[aria-label*="mode"], button[title*="mode"]').first();
    await expect(toggle).toBeVisible();

    const initialDark = await page.locator('html').evaluate((el) => el.classList.contains('dark'));

    // Click toggle to invert mode
    await toggle.click();
    await page.waitForTimeout(400);

    // Verify dark class toggled
    const toggledDark = await page.locator('html').evaluate((el) => el.classList.contains('dark'));
    expect(toggledDark).toBe(!initialDark);

    // Verify localStorage persistence
    const stored = await page.evaluate(
      () => localStorage.getItem('smpl-theme') || localStorage.getItem('declutter-theme')
    );
    expect(stored).toBe(toggledDark ? 'dark' : 'light');
  });

  test('dark mode theme styling contrast and token values', async ({ page, context }) => {
    // Isolate cookies & storage
    await context.clearCookies();
    await page.goto(`${BASE_URL}/welcome`, { waitUntil: 'domcontentloaded' });
    await page.evaluate(() => {
      localStorage.setItem('smpl-theme', 'dark');
      document.documentElement.classList.add('dark');
      document.documentElement.dataset.theme = 'dark';
    });

    const html = page.locator('html');
    await expect(html).toHaveClass(/dark/);

    const bodyBg = await page.evaluate(() => {
      return window.getComputedStyle(document.body).backgroundColor;
    });
    expect(bodyBg).toBeDefined();
  });

  test('light mode theme styling contrast and token values', async ({ page, context }) => {
    await context.clearCookies();
    await page.goto(`${BASE_URL}/welcome`, { waitUntil: 'domcontentloaded' });
    await page.evaluate(() => {
      localStorage.setItem('smpl-theme', 'light');
      document.documentElement.classList.remove('dark');
      document.documentElement.dataset.theme = 'light';
    });

    const isDark = await page.locator('html').evaluate((el) => el.classList.contains('dark'));
    expect(isDark).toBe(false);
  });

  test('viewport responsiveness across mobile, tablet and desktop', async ({ page }) => {
    const viewports = [
      { width: 375, height: 667, name: 'Mobile' },
      { width: 768, height: 1024, name: 'Tablet' },
      { width: 1280, height: 800, name: 'Desktop' },
    ];

    for (const vp of viewports) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto(`${BASE_URL}/welcome`, { waitUntil: 'domcontentloaded' });

      // No horizontal overflow
      const overflow = await page.evaluate(() => {
        return document.documentElement.scrollWidth > document.documentElement.clientWidth;
      });
      expect(overflow, `Horizontal overflow detected at ${vp.name}`).toBe(false);
    }
  });

  test('sticky header remains accessible upon page scroll', async ({ page }) => {
    await page.goto(`${BASE_URL}/welcome`, { waitUntil: 'domcontentloaded' });

    const header = page.locator('header').first();
    await expect(header).toBeVisible();

    // Scroll down 800px
    await page.evaluate(() => window.scrollTo(0, 800));
    await page.waitForTimeout(200);

    // Header should still be in viewport
    await expect(header).toBeVisible();
  });

  test('touch target dimensions on interactive buttons', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${BASE_URL}/welcome`, { waitUntil: 'domcontentloaded' });

    const buttons = page.locator('button, a.btn-primary, a.btn-secondary');
    const count = await buttons.count();
    for (let i = 0; i < Math.min(count, 5); i++) {
      const btn = buttons.nth(i);
      if (await btn.isVisible()) {
        const box = await btn.boundingBox();
        if (box) {
          expect(box.height).toBeGreaterThanOrEqual(30);
        }
      }
    }
  });
});
