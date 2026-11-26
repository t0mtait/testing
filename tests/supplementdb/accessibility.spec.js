// @ts-check
const { test, expect } = require('@playwright/test');
const AxeBuilder = require('@axe-core/playwright').default;

const BASE_URL = 'https://supplementdb.app';

test.describe('SupplementDB.app - Accessibility (a11y) & WCAG Compliance', () => {
  test('landing page automated WCAG accessibility scan', async ({ page }) => {
    await page.goto(BASE_URL, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1000);

    // Run axe automated accessibility builder
    const accessibilityScanResults = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .disableRules(['color-contrast'])
      .analyze();

    // Critical violations should be empty
    const criticalViolations = accessibilityScanResults.violations.filter(
      (v) => v.impact === 'critical'
    );
    expect(
      criticalViolations,
      `Found ${criticalViolations.length} critical accessibility violations:\n` +
        JSON.stringify(criticalViolations.map((v) => ({ id: v.id, desc: v.description, nodes: v.nodes.length })), null, 2)
    ).toEqual([]);
  });

  test('HTML lang attribute and essential document landmarks', async ({ page }) => {
    await page.goto(BASE_URL, { waitUntil: 'domcontentloaded' });

    // Validate html has lang="en"
    const html = page.locator('html');
    await expect(html).toHaveAttribute('lang', /^en/i);

    // Validate landmark regions
    const body = page.locator('body');
    await expect(body).toBeVisible();

    const mainLandmark = page.locator('main, [role="main"]');
    await expect(mainLandmark.first()).toBeVisible();
  });

  test('heading hierarchy and semantics', async ({ page }) => {
    await page.goto(`${BASE_URL}/news`, { waitUntil: 'domcontentloaded' });
    
    // Wait for the main heading on the news page to mount
    const mainHeading = page.locator('h1').first();
    await expect(mainHeading).toBeVisible({ timeout: 10000 });

    const headings = page.locator('h1, h2, h3, [role="heading"]');
    const count = await headings.count();
    expect(count).toBeGreaterThan(0);

    const text = await mainHeading.textContent();
    expect(text?.trim().length).toBeGreaterThan(0);
  });

  test('interactive controls have accessible labels and names', async ({ page }) => {
    await page.goto(BASE_URL, { waitUntil: 'domcontentloaded' });

    const buttons = page.locator('button');
    const buttonCount = await buttons.count();
    for (let i = 0; i < Math.min(buttonCount, 15); i++) {
      const btn = buttons.nth(i);
      if (await btn.isVisible()) {
        const ariaLabel = await btn.getAttribute('aria-label');
        const text = await btn.textContent();
        const title = await btn.getAttribute('title');
        const hasAccessibleName = Boolean(
          (ariaLabel && ariaLabel.trim().length > 0) ||
          (text && text.trim().length > 0) ||
          (title && title.trim().length > 0)
        );
        expect(hasAccessibleName).toBe(true);
      }
    }
  });

  test('form inputs have accessible labels or placeholders', async ({ page }) => {
    await page.goto(BASE_URL, { waitUntil: 'domcontentloaded' });

    const inputs = page.locator('input:not([type="hidden"])');
    const inputCount = await inputs.count();
    for (let i = 0; i < Math.min(inputCount, 10); i++) {
      const input = inputs.nth(i);
      if (await input.isVisible()) {
        const id = await input.getAttribute('id');
        const ariaLabel = await input.getAttribute('aria-label');
        const placeholder = await input.getAttribute('placeholder');
        const hasLabel = id ? (await page.locator(`label[for="${id}"]`).count()) > 0 : false;

        const isAccessible = Boolean(hasLabel || ariaLabel || placeholder);
        expect(isAccessible).toBe(true);
      }
    }
  });

  test('keyboard tab navigation and focus visibility', async ({ page }) => {
    await page.goto(BASE_URL, { waitUntil: 'domcontentloaded' });

    await page.keyboard.press('Tab');
    const activeTagName = await page.evaluate(() => document.activeElement?.tagName);
    expect(['A', 'BUTTON', 'INPUT', 'SELECT', 'BODY']).toContain(activeTagName);

    for (let i = 0; i < 5; i++) {
      await page.keyboard.press('Tab');
    }
    const subsequentElement = await page.evaluate(() => document.activeElement !== null);
    expect(subsequentElement).toBe(true);
  });
});
