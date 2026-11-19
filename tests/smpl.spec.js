// @ts-check
const { test, expect } = require('@playwright/test');

const BASE_URL = 'https://smpl.tomjt.com';

test.describe('smpl.tomjt.com - Declutter & Personal Inventory Functionality & Accessibility', () => {
  test('unauthenticated route protection redirects to login', async ({ page }) => {
    // Navigating to root / should be intercepted by middleware and redirected to /auth/login
    await page.goto(BASE_URL);
    await expect(page).toHaveURL(/.*\/auth\/login/);

    // Navigating directly to protected sections should also redirect
    const protectedRoutes = ['/items', '/wishlist', '/suggestions', '/offloaded', '/purgatory', '/account'];
    for (const route of protectedRoutes) {
      await page.goto(`${BASE_URL}${route}`);
      await expect(page).toHaveURL(/.*\/auth\/login/);
    }
  });

  test('login page branding, accessibility, and form attributes', async ({ page }) => {
    const response = await page.goto(`${BASE_URL}/auth/login`);
    expect(response?.status()).toBe(200);

    // Page metadata
    await expect(page).toHaveTitle('smpl.');

    // Brand icon mark
    const brandMark = page.locator('span.display:has-text("S")');
    await expect(brandMark).toBeVisible();

    // Headings and description
    await expect(page.getByRole('heading', { level: 1, name: 'Welcome back' })).toBeVisible();
    await expect(page.getByText('Sign in to pick up where you left off.')).toBeVisible();

    // Form inputs and attributes
    const emailInput = page.locator('#email');
    await expect(emailInput).toBeVisible();
    await expect(emailInput).toHaveAttribute('type', 'email');
    await expect(emailInput).toHaveAttribute('required', '');
    await expect(emailInput).toHaveAttribute('placeholder', 'you@example.com');

    const passwordInput = page.locator('#password');
    await expect(passwordInput).toBeVisible();
    await expect(passwordInput).toHaveAttribute('type', 'password');
    await expect(passwordInput).toHaveAttribute('required', '');

    // Submit button
    const submitBtn = page.getByRole('button', { name: 'Sign in' });
    await expect(submitBtn).toBeVisible();
    await expect(submitBtn).toHaveAttribute('type', 'submit');

    // Register navigation link
    const registerLink = page.getByRole('link', { name: 'Create one' });
    await expect(registerLink).toBeVisible();
    await expect(registerLink).toHaveAttribute('href', '/auth/register');
  });

  test('authentication rejection with invalid credentials displays error banner', async ({ page }) => {
    await page.goto(`${BASE_URL}/auth/login`);

    // Listen for auth API response
    const authResponsePromise = page.waitForResponse(
      (resp) => resp.url().includes('/api/auth/login') && resp.request().method() === 'POST'
    );

    // Fill invalid credentials
    await page.fill('#email', 'nonexistent_test_user@example.com');
    await page.fill('#password', 'WrongPassword123!');
    await page.getByRole('button', { name: 'Sign in' }).click();

    // Server should reject with 401
    const authResponse = await authResponsePromise;
    expect(authResponse.status()).toBe(401);

    // Error feedback message should be displayed to the user
    const errorBanner = page.locator('div.text-danger, :has-text("Incorrect email or password")');
    await expect(errorBanner.first()).toBeVisible({ timeout: 5000 });
  });

  test('navigation to register page and registration form validation', async ({ page }) => {
    await page.goto(`${BASE_URL}/auth/login`);

    // Click link to navigate to registration
    await page.getByRole('link', { name: 'Create one' }).click();
    await expect(page).toHaveURL(/.*\/auth\/register/);

    // Verify registration screen
    await expect(page.getByRole('heading', { level: 1, name: 'Create your account' })).toBeVisible();
    await expect(page.getByText('Your inventory, stats and suggestions belong to you alone.')).toBeVisible();

    // Verify inputs: Name, Email, Password
    const nameInput = page.locator('#name');
    await expect(nameInput).toBeVisible();
    await expect(nameInput).toHaveAttribute('placeholder', 'Optional');

    const emailInput = page.locator('#email');
    await expect(emailInput).toBeVisible();
    await expect(emailInput).toHaveAttribute('type', 'email');
    await expect(emailInput).toHaveAttribute('required', '');

    const passwordInput = page.locator('#password');
    await expect(passwordInput).toBeVisible();
    await expect(passwordInput).toHaveAttribute('type', 'password');
    await expect(passwordInput).toHaveAttribute('required', '');
    await expect(passwordInput).toHaveAttribute('minLength', '8');

    // Submit button
    const createBtn = page.getByRole('button', { name: 'Create account' });
    await expect(createBtn).toBeVisible();

    // Link back to Sign in
    const signInLink = page.getByRole('link', { name: 'Sign in' });
    await expect(signInLink).toBeVisible();
    await signInLink.click();
    await expect(page).toHaveURL(/.*\/auth\/login/);
  });

  test('theme toggle functionality and storage persistence', async ({ page }) => {
    await page.goto(`${BASE_URL}/auth/login`);

    const themeToggleBtn = page.locator('button[aria-label*="mode"], button[title*="mode"]');
    await expect(themeToggleBtn).toBeVisible();

    // Read initial theme on html element
    const initialIsDark = await page.locator('html').evaluate((el) => el.classList.contains('dark'));

    // Click toggle to switch mode
    await themeToggleBtn.click();

    // Verify html class toggled
    const newIsDark = await page.locator('html').evaluate((el) => el.classList.contains('dark'));
    expect(newIsDark).toBe(!initialIsDark);

    // Verify theme persisted in localStorage
    const storedTheme = await page.evaluate(
      () => localStorage.getItem('smpl-theme') || localStorage.getItem('declutter-theme')
    );
    expect(storedTheme).toBe(newIsDark ? 'dark' : 'light');

    // Toggle back
    await themeToggleBtn.click();
    const finalIsDark = await page.locator('html').evaluate((el) => el.classList.contains('dark'));
    expect(finalIsDark).toBe(initialIsDark);
  });

  test('public session API endpoint returns null for unauthenticated client', async ({ request }) => {
    const response = await request.get(`${BASE_URL}/api/auth/session`);
    expect(response.status()).toBe(200);

    const body = await response.json();
    expect(body).toHaveProperty('user');
    expect(body.user).toBeNull();
  });

  test('mobile viewport responsiveness and layout integrity', async ({ page }) => {
    // Set mobile viewport (iPhone SE size)
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto(`${BASE_URL}/auth/login`);

    // Brand and card should remain fully visible and centered
    const card = page.locator('form.card');
    await expect(card).toBeVisible();

    // Ensure no horizontal window scrollbar
    const hasHorizontalScroll = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    );
    expect(hasHorizontalScroll).toBe(false);

    // Inputs are touch-friendly
    const emailBox = await page.locator('#email').boundingBox();
    expect(emailBox?.height).toBeGreaterThanOrEqual(36);

    const buttonBox = await page.getByRole('button', { name: 'Sign in' }).boundingBox();
    expect(buttonBox?.height).toBeGreaterThanOrEqual(34);
  });
});
