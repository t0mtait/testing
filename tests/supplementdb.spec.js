// @ts-check
const { test, expect } = require('@playwright/test');

const BASE_URL = 'https://supplementdb.app';

test.describe('supplementdb.app - Supplement Platform Functionality & Accessibility', () => {
  test('landing page load, metadata, and theme initialization', async ({ page }) => {
    const response = await page.goto(BASE_URL);
    expect(response?.status()).toBe(200);

    await expect(page).toHaveTitle(/SupplementDB/i);

    // Verify HTML lang attribute and viewport meta tag
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    const viewportMeta = page.locator('meta[name="viewport"]');
    await expect(viewportMeta).toHaveAttribute('content', /width=device-width/);

    // Flowbite theme script exists in DOM
    const themeScript = page.locator('script[data-flowbite-theme-mode-script="true"]');
    await expect(themeScript).toHaveCount(1);
  });

  test('supplements catalogue API contract and data integrity', async ({ request }) => {
    const response = await request.get(`${BASE_URL}/api/supplements`);
    expect(response.status()).toBe(200);

    const data = await response.json();
    expect(data).toHaveProperty('success', true);
    expect(Array.isArray(data.supplements)).toBe(true);
    expect(data.supplements.length).toBeGreaterThan(0);

    // Verify schema of first supplement
    const sample = data.supplements[0];
    expect(sample).toHaveProperty('name');
    expect(typeof sample.name).toBe('string');
    expect(sample).toHaveProperty('benefits');
    expect(Array.isArray(sample.benefits)).toBe(true);
    expect(sample).toHaveProperty('side_effects');
    expect(Array.isArray(sample.side_effects)).toBe(true);

    // Verify Caffeine exists in the database
    const caffeine = data.supplements.find(
      (s) => s.name.toLowerCase() === 'caffeine'
    );
    expect(caffeine).toBeDefined();
    expect(caffeine?.benefits.length).toBeGreaterThan(0);
  });

  test('health & science news feed API verification', async ({ request }) => {
    const response = await request.get(`${BASE_URL}/api/news`);
    expect(response.status()).toBe(200);

    const data = await response.json();
    expect(data).toHaveProperty('success', true);
    expect(Array.isArray(data.articles)).toBe(true);
    expect(data.articles.length).toBeGreaterThan(0);

    const firstArticle = data.articles[0];
    expect(firstArticle).toHaveProperty('title');
    expect(firstArticle.title.length).toBeGreaterThan(0);
    expect(firstArticle).toHaveProperty('link');
    expect(firstArticle.link).toMatch(/^https?:\/\//);
    expect(firstArticle).toHaveProperty('description');
  });

  test('check-interactions API parameter validation and query resolution', async ({ request }) => {
    // Missing ingredients parameter should return 400 or JSON error
    const invalidResp = await request.get(`${BASE_URL}/api/check-interactions`);
    const invalidData = await invalidResp.json();
    expect(invalidData).toHaveProperty('error');
    expect(invalidData.error).toContain("Missing 'ingredients' query parameter");

    // Valid query with two ingredients
    const validResp = await request.get(`${BASE_URL}/api/check-interactions?ingredients=Caffeine,Creatine`);
    expect(validResp.status()).toBe(200);
    const validData = await validResp.json();
    expect(validData).toHaveProperty('checked');
    expect(validData.checked).toEqual(expect.arrayContaining(['Caffeine', 'Creatine']));
    expect(validData).toHaveProperty('interactions');
    expect(Array.isArray(validData.interactions)).toBe(true);
  });

  test('resources catalog page loads with valid status and interactive elements', async ({ page }) => {
    const response = await page.goto(`${BASE_URL}/resources`);
    expect(response?.status()).toBe(200);

    await expect(page).toHaveTitle(/SupplementDB/i);
    // Page body is rendered and contains content
    const body = page.locator('body');
    await expect(body).toBeVisible();

    // Verify main interactive container or navigation
    const nav = page.locator('nav, header');
    if (await nav.count() > 0) {
      await expect(nav.first()).toBeVisible();
    }
  });

  test('mobile viewport rendering and responsive behavior', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto(BASE_URL);

    // Ensure page renders cleanly on mobile screen
    const body = page.locator('body');
    await expect(body).toBeVisible();

    // Verify no unexpected horizontal page overflow
    const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    const clientWidth = await page.evaluate(() => document.documentElement.clientWidth);
    expect(scrollWidth).toBeLessThanOrEqual(clientWidth + 2); // allowance for subpixel rounding
  });
});
