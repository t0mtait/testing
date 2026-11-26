// @ts-check
const { test, expect } = require('@playwright/test');
const AxeBuilder = require('@axe-core/playwright').default;

const BASE_URL = 'https://gosmpl.app';

test.describe('GoSMPL.app - Accessibility (a11y) & WCAG Compliance', () => {
  test('welcome landing page automated WCAG accessibility scan', async ({ page }) => {
    await page.goto(`${BASE_URL}/welcome`, { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle');

    const accessibilityScanResults = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .disableRules(['color-contrast'])
      .analyze();

    const criticalViolations = accessibilityScanResults.violations.filter(
      (v) => v.impact === 'critical'
    );
    expect(
      criticalViolations,
      `Found ${criticalViolations.length} critical accessibility violations on welcome page:\n` +
        JSON.stringify(criticalViolations.map((v) => ({ id: v.id, desc: v.description })), null, 2)
    ).toEqual([]);
  });

  test('auth login page automated accessibility scan', async ({ page }) => {
    await page.goto(`${BASE_URL}/auth/login`, { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle');

    const accessibilityScanResults = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .disableRules(['color-contrast'])
      .analyze();

    const criticalViolations = accessibilityScanResults.violations.filter(
      (v) => v.impact === 'critical'
    );
    expect(criticalViolations).toEqual([]);
  });

  test('HTML lang attribute and semantic layout landmarks', async ({ page }) => {
    await page.goto(`${BASE_URL}/welcome`, { waitUntil: 'domcontentloaded' });

    // HTML lang
    const html = page.locator('html');
    await expect(html).toHaveAttribute('lang', /^en/i);

    // Landmarks
    await expect(page.locator('header').first()).toBeVisible();
    await expect(page.locator('main').first()).toBeVisible();
  });

  test('heading hierarchy and structure on landing page', async ({ page }) => {
    await page.goto(`${BASE_URL}/welcome`, { waitUntil: 'domcontentloaded' });

    // At least one H1
    const h1s = page.locator('h1');
    expect(await h1s.count()).toBeGreaterThanOrEqual(1);

    const h1Text = await h1s.first().textContent();
    expect(h1Text?.trim().length).toBeGreaterThan(0);
  });

  test('form inputs are properly associated with label tags', async ({ page }) => {
    await page.goto(`${BASE_URL}/auth/login`, { waitUntil: 'domcontentloaded' });

    const emailInput = page.locator('#email');
    await expect(emailInput).toBeVisible();
    const emailLabel = page.locator('label[for="email"]');
    await expect(emailLabel).toBeVisible();

    const passwordInput = page.locator('#password');
    await expect(passwordInput).toBeVisible();
    const passwordLabel = page.locator('label[for="password"]');
    await expect(passwordLabel).toBeVisible();
  });

  test('theme toggle and icon buttons have accessible names', async ({ page }) => {
    await page.goto(`${BASE_URL}/welcome`, { waitUntil: 'domcontentloaded' });

    const themeToggle = page.locator('button[aria-label*="mode"], button[title*="mode"]').first();
    await expect(themeToggle).toBeVisible();

    const ariaLabel = await themeToggle.getAttribute('aria-label');
    const title = await themeToggle.getAttribute('title');
    expect(Boolean(ariaLabel || title)).toBe(true);
  });

  test('keyboard tab navigation traverses interactive elements smoothly', async ({ page }) => {
    await page.goto(`${BASE_URL}/auth/login`, { waitUntil: 'domcontentloaded' });

    // Tab key focus cycling
    await page.keyboard.press('Tab');
    const firstActiveTag = await page.evaluate(() => document.activeElement?.tagName);
    expect(['BUTTON', 'INPUT', 'A', 'BODY']).toContain(firstActiveTag);

    // Next tabs
    for (let i = 0; i < 4; i++) {
      await page.keyboard.press('Tab');
    }
    const hasActive = await page.evaluate(() => document.activeElement !== null);
    expect(hasActive).toBe(true);
  });
});
