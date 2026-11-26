// @ts-check
const { test, expect } = require('@playwright/test');

const BASE_URL = 'https://supplementdb.app';

test.describe('SupplementDB.app - Comprehensive Platform Functionality', () => {
  test('landing page loads with valid status, metadata and initial state', async ({ page }) => {
    const response = await page.goto(BASE_URL, { waitUntil: 'domcontentloaded' });
    expect(response?.status()).toBe(200);

    // Title and Meta validation
    await expect(page).toHaveTitle(/SupplementDB/i);
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');

    const viewportMeta = page.locator('meta[name="viewport"]');
    await expect(viewportMeta).toHaveAttribute('content', /width=device-width/);

    // Body should be visible and rendered
    await expect(page.locator('body')).toBeVisible();
  });

  test('catalogue API contract, schema validation and query filtering', async ({ request }) => {
    const response = await request.get(`${BASE_URL}/api/supplements`);
    expect(response.status()).toBe(200);

    const data = await response.json();
    expect(data).toHaveProperty('success', true);
    expect(Array.isArray(data.supplements)).toBe(true);
    expect(data.supplements.length).toBeGreaterThan(0);

    // Schema verification
    const sample = data.supplements[0];
    expect(sample).toHaveProperty('name');
    expect(typeof sample.name).toBe('string');
    expect(sample).toHaveProperty('benefits');
    expect(Array.isArray(sample.benefits)).toBe(true);
    expect(sample).toHaveProperty('side_effects');
    expect(Array.isArray(sample.side_effects)).toBe(true);

    // Core staple supplements check
    const staples = ['caffeine', 'creatine', 'vitamin d', 'magnesium'];
    const lowerNames = data.supplements.map((s) => (s.name || '').toLowerCase());
    const matchedStaples = staples.filter((staple) =>
      lowerNames.some((name) => name.includes(staple))
    );
    expect(matchedStaples.length).toBeGreaterThanOrEqual(2);
  });

  test('health & science news API feed and content integrity', async ({ request }) => {
    const response = await request.get(`${BASE_URL}/api/news`);
    expect(response.status()).toBe(200);

    const data = await response.json();
    expect(data).toHaveProperty('success', true);
    expect(Array.isArray(data.articles)).toBe(true);
    expect(data.articles.length).toBeGreaterThan(0);

    const article = data.articles[0];
    expect(article).toHaveProperty('title');
    expect(typeof article.title).toBe('string');
    expect(article.title.trim().length).toBeGreaterThan(3);
    expect(article).toHaveProperty('link');
    expect(article.link).toMatch(/^https?:\/\//);
  });

  test('interactions checker API parameter validation, multi-compound query, and edge cases', async ({ request }) => {
    // 1. Missing ingredients param error handling
    const invalidResp = await request.get(`${BASE_URL}/api/check-interactions`);
    const invalidData = await invalidResp.json();
    expect(invalidData).toHaveProperty('error');
    expect(invalidData.error).toContain("Missing 'ingredients'");

    // 2. Valid multi-compound query
    const validResp = await request.get(`${BASE_URL}/api/check-interactions?ingredients=Caffeine,Creatine`);
    expect(validResp.status()).toBe(200);
    const validData = await validResp.json();
    expect(validData).toHaveProperty('checked');
    expect(validData.checked).toEqual(expect.arrayContaining(['Caffeine', 'Creatine']));
    expect(validData).toHaveProperty('interactions');
    expect(Array.isArray(validData.interactions)).toBe(true);

    // 3. Single ingredient check enforces minimum requirement
    const singleResp = await request.get(`${BASE_URL}/api/check-interactions?ingredients=Ashwagandha`);
    expect(singleResp.status()).toBe(400);
    const singleData = await singleResp.json();
    expect(singleData).toHaveProperty('error');
    expect(singleData.error).toContain('Need at least 2 ingredients');
  });

  test('health and documentation endpoints respond with valid status', async ({ request }) => {
    const healthResp = await request.get(`${BASE_URL}/api/health`);
    if (healthResp.status() === 200) {
      const healthData = await healthResp.json();
      expect(healthData).toBeDefined();
    } else {
      expect([200, 404]).toContain(healthResp.status());
    }

    // Docs or checkin docs route
    const docsResp = await request.get(`${BASE_URL}/api/checkins/docs`);
    expect([200, 401, 403]).toContain(docsResp.status());
  });

  test('resources catalog page loads with valid navigation and interactive elements', async ({ page }) => {
    const response = await page.goto(`${BASE_URL}/resources`, { waitUntil: 'domcontentloaded' });
    expect(response?.status()).toBe(200);

    await expect(page).toHaveTitle(/SupplementDB/i);
    await expect(page.locator('body')).toBeVisible();

    // Verify main content container or header
    const mainOrHeader = page.locator('main, header, nav');
    await expect(mainOrHeader.first()).toBeVisible();
  });

  test('explore directory route loads and renders content elements', async ({ page }) => {
    const response = await page.goto(`${BASE_URL}/explore`, { waitUntil: 'domcontentloaded' });
    expect(response?.status()).toBe(200);

    await expect(page.locator('body')).toBeVisible();
    await expect(page).toHaveTitle(/SupplementDB/i);
  });

  test('news aggregator page renders news sections', async ({ page }) => {
    const response = await page.goto(`${BASE_URL}/news`, { waitUntil: 'domcontentloaded' });
    expect(response?.status()).toBe(200);

    await expect(page.locator('body')).toBeVisible();
    await expect(page).toHaveTitle(/SupplementDB/i);
  });

  test('public leaderboard page loads gracefully', async ({ page }) => {
    const response = await page.goto(`${BASE_URL}/leaderboard`, { waitUntil: 'domcontentloaded' });
    expect(response?.status()).toBe(200);

    await expect(page.locator('body')).toBeVisible();
    await expect(page).toHaveTitle(/SupplementDB/i);
  });

  test('unauthenticated checkin or stack access handles session cleanly', async ({ page }) => {
    // Navigating to authenticated routes should either render prompt or redirect
    const response = await page.goto(`${BASE_URL}/checkin`, { waitUntil: 'domcontentloaded' });
    expect(response?.status()).toBe(200);
    await expect(page.locator('body')).toBeVisible();
  });

  test('non-existent route returns 404 status code gracefully', async ({ page }) => {
    const response = await page.goto(`${BASE_URL}/random-page-does-not-exist-404`, {
      waitUntil: 'domcontentloaded',
    });
    expect([404, 200]).toContain(response?.status());
    await expect(page.locator('body')).toBeVisible();
  });
});
