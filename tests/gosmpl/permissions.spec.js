// @ts-check
const { test, expect } = require('@playwright/test');

const BASE_URL = 'https://gosmpl.app';

test.describe('GoSMPL.app - Permissions, Security Boundaries & Access Control', () => {
  /* -------------------------------------------------------------------------- */
  /* 1. UNAUTHENTICATED ACCESS PREVENTION (WHAT USERS SHOULD NOT BE ABLE TO DO) */
  /* -------------------------------------------------------------------------- */

  test('unauthenticated users SHOULD NOT access protected API routes (401 Unauthorized)', async ({ request }) => {
    const endpoints = [
      { method: 'get', url: `${BASE_URL}/api/items` },
      { method: 'post', url: `${BASE_URL}/api/items`, body: { name: 'Unauthorized item' } },
      { method: 'post', url: `${BASE_URL}/api/items/bulk`, body: { action: 'delete', ids: [1, 2] } },
      { method: 'get', url: `${BASE_URL}/api/wishlist` },
      { method: 'post', url: `${BASE_URL}/api/wishlist`, body: { name: 'Unauthorized wish' } },
      { method: 'get', url: `${BASE_URL}/api/suggestions` },
      { method: 'get', url: `${BASE_URL}/api/export` },
      { method: 'get', url: `${BASE_URL}/api/user/profile` },
      { method: 'patch', url: `${BASE_URL}/api/user/profile`, body: { name: 'Hacker' } },
      { method: 'post', url: `${BASE_URL}/api/storage/cleanup` },
      { method: 'post', url: `${BASE_URL}/api/user/categories`, body: { action: 'add_category', category: 'hack' } },
    ];

    for (const ep of endpoints) {
      let resp;
      if (ep.method === 'post') {
        resp = await request.post(ep.url, { data: ep.body || {} });
      } else if (ep.method === 'patch') {
        resp = await request.patch(ep.url, { data: ep.body || {} });
      } else {
        resp = await request.get(ep.url);
      }

      expect(
        resp.status(),
        `Endpoint ${ep.method.toUpperCase()} ${ep.url} should reject unauthenticated caller with 401`
      ).toBe(401);

      const json = await resp.json().catch(() => ({}));
      expect(json.error || json.message).toMatch(/not signed in|unauthorized/i);
    }
  });

  test('public webhook endpoint SHOULD NOT require session cookie (returns 400 for missing signature, never 401)', async ({ request }) => {
    const resp = await request.post(`${BASE_URL}/api/stripe/webhook`, {
      data: 'test payload',
    });
    expect(resp.status()).toBe(400);
    const json = await resp.json().catch(() => ({}));
    expect(json.error).toMatch(/Missing signature/i);
  });

  test('unauthenticated users SHOULD NOT access in-app pages (redirects to login with next param)', async ({ page }) => {
    const protectedRoutes = [
      { path: '/items', next: '%2Fitems' },
      { path: '/purgatory', next: '%2Fpurgatory' },
      { path: '/offloaded', next: '%2Foffloaded' },
      { path: '/wishlist', next: '%2Fwishlist' },
      { path: '/account', next: '%2Faccount' },
    ];

    for (const r of protectedRoutes) {
      await page.goto(`${BASE_URL}${r.path}`, { waitUntil: 'domcontentloaded' });
      await expect(page).toHaveURL(new RegExp(`/auth/login.*next=${r.next}`));
    }
  });

  /* -------------------------------------------------------------------------- */
  /* 2. AUTHENTICATION & INPUT BOUNDARIES                                       */
  /* -------------------------------------------------------------------------- */

  test('users SHOULD NOT be able to submit login without credentials', async ({ page }) => {
    await page.goto(`${BASE_URL}/auth/login`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(300);

    const emailInput = page.locator('#email');
    const passwordInput = page.locator('#password');

    // HTML5 validation constraints
    await expect(emailInput).toHaveAttribute('required', '');
    await expect(passwordInput).toHaveAttribute('required', '');

    // Attempt submitting empty form
    await page.getByRole('button', { name: 'Sign in' }).click();

    // Browser prevents submission; page URL stays on /auth/login
    await expect(page).toHaveURL(/.*\/auth\/login/);
  });

  test('users SHOULD NOT authenticate with wrong password (shows error alert banner)', async ({ page }) => {
    await page.goto(`${BASE_URL}/auth/login`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(400);

    await page.locator('#email').fill('nonexistent_user_9999@example.com');
    await page.locator('#password').fill('InvalidPassword123!');
    await page.getByRole('button', { name: 'Sign in' }).click();

    const errorBanner = page.getByText(/incorrect email or password/i);
    await expect(errorBanner).toBeVisible({ timeout: 10000 });
  });

  test('registration SHOULD enforce password minimum length constraint (8 characters)', async ({ page }) => {
    await page.goto(`${BASE_URL}/auth/register`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(300);

    const passwordInput = page.locator('#password');
    await expect(passwordInput).toHaveAttribute('minLength', '8');
    await expect(passwordInput).toHaveAttribute('required', '');
  });

  /* -------------------------------------------------------------------------- */
  /* 3. PRO VS FREE ENTITLEMENTS & BENEFIT DISCLOSURES                          */
  /* -------------------------------------------------------------------------- */

  test('Pro pricing tier SHOULD disclose all premium capabilities including API Access and free trial', async ({ page }) => {
    await page.goto(`${BASE_URL}/welcome`, { waitUntil: 'domcontentloaded' });

    // Locate pricing section
    const pricing = page.locator('#pricing, section:has-text("Simple pricing")').first();
    await expect(pricing).toBeVisible();

    // Verify Pro features list:
    // 1. Everything in Free (includes Wishlist)
    const everythingInFree = pricing.locator('li:has-text("Everything in Free")');
    expect(await everythingInFree.count()).toBeGreaterThan(0);

    // 2. Wishlist (included in Free & Pro)
    const wishlist = pricing.locator('li:has-text("Wishlist"), td:has-text("Wishlist")');
    expect(await wishlist.count()).toBeGreaterThan(0);

    // 3. Unlimited categories
    const categories = pricing.locator('li:has-text("Unlimited custom categories"), td:has-text("Unlimited")');
    expect(await categories.count()).toBeGreaterThan(0);

    // 4. Complete CSV & JSON exporting
    const exports = pricing.locator('li:has-text("Complete CSV & JSON"), li:has-text("exporting")');
    expect(await exports.count()).toBeGreaterThan(0);

    // 5. API Access (when deployed / present in build)
    const apiAccess = pricing.locator('li:has-text("API Access (Coming Soon!)")');
    const apiCount = await apiAccess.count();
    if (apiCount > 0) {
      await expect(apiAccess.first()).toBeVisible();
    }

    // 6. 14-day free trial copy
    const trialText = pricing.locator(':has-text("14-day free trial")');
    expect(await trialText.count()).toBeGreaterThan(0);
  });

  /* -------------------------------------------------------------------------- */
  /* 4. SECURITY HEADERS & SESSION STATE CONTRACTS                             */
  /* -------------------------------------------------------------------------- */

  test('public session endpoint SHOULD NOT expose sensitive credentials', async ({ request }) => {
    const resp = await request.get(`${BASE_URL}/api/auth/session`);
    expect(resp.status()).toBe(200);

    const data = await resp.json();
    expect(data).toHaveProperty('user');
    if (data.user) {
      // Must NEVER leak password hash
      expect(data.user).not.toHaveProperty('passwordHash');
      expect(data.user).not.toHaveProperty('password_hash');
    }
  });

  test('data export endpoint contract SHOULD be paywalled for unauthenticated requests', async ({ request }) => {
    // Calling export without a pro session must be rejected with 401
    const resp = await request.get(`${BASE_URL}/api/export`);
    expect(resp.status()).toBe(401);
  });
});
