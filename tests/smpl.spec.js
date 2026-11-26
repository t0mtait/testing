// @ts-check
const { test, expect } = require('@playwright/test');

const BASE_URL = 'https://gosmpl.app';

test.describe('gosmpl.app - Declutter & Personal Inventory Functionality & Accessibility', () => {
  test('unauthenticated route protection redirects to login or welcome', async ({ page }) => {
    // Navigating to root / unauthenticated renders welcome
    await page.goto(BASE_URL, { waitUntil: 'domcontentloaded' });
    await expect(page).toHaveTitle(/smpl\./i);

    // Navigating directly to protected sections should redirect to /auth/login
    const protectedRoutes = ['/items', '/wishlist', '/suggestions', '/offloaded', '/purgatory', '/account'];
    for (const route of protectedRoutes) {
      await page.goto(`${BASE_URL}${route}`, { waitUntil: 'domcontentloaded' });
      await expect(page).toHaveURL(/.*\/auth\/login/);
    }
  });

  test('login page branding, accessibility, and form attributes', async ({ page }) => {
    await page.goto(`${BASE_URL}/auth/login`, { waitUntil: 'domcontentloaded' });

    // Validate page title
    await expect(page).toHaveTitle(/smpl\./i);

    // Validate main brand mark
    const brandBadge = page.locator('span.display:has-text("S")');
    await expect(brandBadge.first()).toBeVisible();

    const welcomeHeading = page.getByRole('heading', { level: 1, name: 'Welcome back' });
    await expect(welcomeHeading).toBeVisible();

    // Verify form exists
    const form = page.locator('form');
    await expect(form).toBeVisible();

    // Email input field
    const emailInput = page.locator('#email');
    await expect(emailInput).toBeVisible();
    await expect(emailInput).toHaveAttribute('type', 'email');
    await expect(emailInput).toHaveAttribute('required', '');

    // Password input field
    const passwordInput = page.locator('#password');
    await expect(passwordInput).toBeVisible();
    await expect(passwordInput).toHaveAttribute('type', 'password');
    await expect(passwordInput).toHaveAttribute('required', '');

    // Sign in submit button
    const submitBtn = page.getByRole('button', { name: 'Sign in' });
    await expect(submitBtn).toBeVisible();

    // Google OAuth integration button
    const googleBtn = page.locator('a[href*="/api/auth/oauth/google"]');
    await expect(googleBtn).toBeVisible();
    await expect(googleBtn).toContainText('Continue with Google');

    // Registration link
    const registerLink = page.getByRole('link', { name: 'Create one' });
    await expect(registerLink).toBeVisible();
  });

  test('authentication rejection with invalid credentials displays error banner', async ({ page }) => {
    await page.goto(`${BASE_URL}/auth/login`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(500);

    // Fill invalid credentials
    await page.locator('#email').click();
    await page.locator('#email').pressSequentially('nonexistent_test_user@example.com');
    await page.locator('#password').click();
    await page.locator('#password').pressSequentially('WrongPassword123!');
    await page.getByRole('button', { name: 'Sign in' }).click();

    // Error feedback message should be displayed to the user
    const errorBanner = page.getByText('Incorrect email or password');
    await expect(errorBanner).toBeVisible({ timeout: 10000 });
  });

  test('navigation to register page and registration form validation', async ({ page }) => {
    await page.goto(`${BASE_URL}/auth/login`, { waitUntil: 'domcontentloaded' });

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
    await page.goto(`${BASE_URL}/auth/login`, { waitUntil: 'domcontentloaded' });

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
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto(`${BASE_URL}/auth/login`, { waitUntil: 'domcontentloaded' });

    // Form card should remain fully visible
    const card = page.locator('form');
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
