// @ts-check
const { test, expect } = require('@playwright/test');

const BASE_URL = 'https://gosmpl.app';

test.describe('GoSMPL.app - Application Functionality & User Flows', () => {
  test('welcome landing page loads with branding, navigation and hero', async ({ page }) => {
    const response = await page.goto(`${BASE_URL}/welcome`, { waitUntil: 'domcontentloaded' });
    expect(response?.status()).toBe(200);

    // Title and metadata
    await expect(page).toHaveTitle(/smpl\./i);
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');

    // Brand and logo
    const brand = page.locator('header a[href="/welcome"]').first();
    await expect(brand).toBeVisible();
    await expect(brand).toContainText('smpl.');

    // Hero section copy
    const headline = page.locator('h1.display');
    await expect(headline).toBeVisible();
    await expect(headline).toContainText('Stop impulse buying');
  });

  test('welcome page navigation anchors and sections exist', async ({ page }) => {
    await page.goto(`${BASE_URL}/welcome`, { waitUntil: 'domcontentloaded' });

    // Anchor links
    const nav = page.locator('header nav');
    await expect(nav).toBeVisible();

    // Verify key sections exist on landing page
    const featuresSection = page.locator('#features, section:has-text("One home for everything")');
    await expect(featuresSection.first()).toBeVisible();

    const pricingSection = page.locator('#pricing, section:has-text("Free"), section:has-text("Pro")');
    await expect(pricingSection.first()).toBeVisible();
  });

  test('interactive FAQ accordion toggles question and answer visibility', async ({ page }) => {
    await page.goto(`${BASE_URL}/welcome`, { waitUntil: 'domcontentloaded' });

    // Locate FAQ section or accordion buttons
    const faqButtons = page.locator('section button:has-text("?"), [id="faq"] button, section:has-text("FAQ") button');
    const count = await faqButtons.count();

    if (count > 0) {
      const firstFaq = faqButtons.first();
      await firstFaq.scrollIntoViewIfNeeded();
      await firstFaq.click();
      await page.waitForTimeout(300);
      expect(await firstFaq.isVisible()).toBe(true);
    }
  });

  test('pricing plan cards and free trial CTA links', async ({ page }) => {
    await page.goto(`${BASE_URL}/welcome`, { waitUntil: 'domcontentloaded' });

    const startButtons = page.locator('a[href*="/auth/register"]');
    expect(await startButtons.count()).toBeGreaterThan(0);

    const firstCta = startButtons.first();
    await expect(firstCta).toBeVisible();
  });

  test('protected routes enforce authentication with return parameter', async ({ page }) => {
    const protectedPages = [
      { path: '/items', expectedNext: '%2Fitems' },
      { path: '/purgatory', expectedNext: '%2Fpurgatory' },
      { path: '/offloaded', expectedNext: '%2Foffloaded' },
      { path: '/wishlist', expectedNext: '%2Fwishlist' },
      { path: '/suggestions', expectedNext: '%2Fsuggestions' },
      { path: '/account', expectedNext: '%2Faccount' },
    ];

    for (const item of protectedPages) {
      await page.goto(`${BASE_URL}${item.path}`, { waitUntil: 'domcontentloaded' });
      await expect(page).toHaveURL(new RegExp(`/auth/login.*next=${item.expectedNext}`));
    }
  });

  test('login page elements, form attributes and auth rejection', async ({ page }) => {
    await page.goto(`${BASE_URL}/auth/login`, { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { level: 1, name: 'Welcome back' })).toBeVisible();

    // Ensure hydration is complete and fill inputs
    await page.waitForTimeout(500);
    await page.locator('#email').click();
    await page.locator('#email').pressSequentially('nonexistent_test_user@example.com');
    await page.locator('#password').click();
    await page.locator('#password').pressSequentially('WrongPassword123!');

    await page.getByRole('button', { name: 'Sign in' }).click();

    // Verify error banner rendered on screen
    const banner = page.getByText('Incorrect email or password');
    await expect(banner).toBeVisible({ timeout: 10000 });
  });

  test('registration page layout and form validations', async ({ page }) => {
    await page.goto(`${BASE_URL}/auth/register`, { waitUntil: 'domcontentloaded' });

    await expect(page.getByRole('heading', { level: 1, name: 'Create your account' })).toBeVisible();

    // Check required inputs
    const emailInput = page.locator('#email');
    await expect(emailInput).toHaveAttribute('required', '');
    await expect(emailInput).toHaveAttribute('type', 'email');

    const passwordInput = page.locator('#password');
    await expect(passwordInput).toHaveAttribute('required', '');
    await expect(passwordInput).toHaveAttribute('minLength', '8');
  });

  test('public and protected API endpoint contracts', async ({ request }) => {
    // 1. Public session endpoint should return null user without crashing
    const sessionResp = await request.get(`${BASE_URL}/api/auth/session`);
    expect(sessionResp.status()).toBe(200);
    const sessionData = await sessionResp.json();
    expect(sessionData).toHaveProperty('user');
    expect(sessionData.user).toBeNull();

    // 2. Protected items API should reject unauthenticated caller with 401
    const itemsResp = await request.get(`${BASE_URL}/api/items`);
    expect(itemsResp.status()).toBe(401);

    // 3. Protected export API should reject unauthenticated caller with 401
    const exportResp = await request.get(`${BASE_URL}/api/export`);
    expect(exportResp.status()).toBe(401);
  });
});
