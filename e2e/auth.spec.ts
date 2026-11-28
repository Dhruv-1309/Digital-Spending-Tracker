import { test, expect } from '@playwright/test';
import { MOCK_USER } from './helpers';

test.describe('Authentication & Legal Navigation (QA-6 / AUTH-1 / UX-4)', () => {
  test('renders 50/50 split with Continue with Google above inline email + Continue and footer', async ({ page }) => {
    await page.goto('/');

    const authModal = page.locator('#authModal');
    await expect(authModal).toBeVisible();

    // No Sign In / Sign Up segmented toggle
    await expect(page.getByRole('radiogroup')).toHaveCount(0);

    // Neutral-bordered Continue with Google above inline Email + primary Continue
    const googleBtn = page.locator('#googleSignInBtn');
    const emailInput = page.locator('#authEmail');
    const continueBtn = page.locator('#signInBtn');
    await expect(googleBtn).toContainText('Continue with Google');
    await expect(emailInput).toBeVisible();
    await expect(continueBtn).toContainText('Continue');

    const googleBox = await googleBtn.boundingBox();
    const emailBox = await emailInput.boundingBox();
    expect(googleBox && emailBox && googleBox.y < emailBox.y).toBe(true);

    // Password input stays hidden until valid email + Continue
    await expect(page.locator('#authPassword')).toHaveCount(0);
    await emailInput.fill('alex@example.com');
    await continueBtn.click();
    await expect(page.locator('#authPassword')).toBeVisible();
    await expect(page.locator('#forgotPasswordBtn')).toBeVisible();
    await expect(continueBtn).toContainText('Continue');

    // Footer with legal links
    const footer = page.getByRole('contentinfo', { name: 'Website Footer' });
    await expect(footer).toBeVisible();
    await expect(footer).toContainText('PocketLog');
  });

  test('displays unified auth copy, no redundant mode toggle, and legal agreement', async ({ page }) => {
    await page.goto('/');

    await expect(page.locator('#authHeading')).toContainText('Open your ledger');
    await expect(page.getByText('Continue privately with Google or email.')).toBeVisible();
    await expect(page.locator('#toggleEmailModeBtn')).toHaveCount(0);
    await expect(page.getByText('By continuing, you agree to our')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Terms and Conditions' }).first()).toBeVisible();
    await expect(page.getByRole('link', { name: 'Privacy Policy' }).first()).toBeVisible();
  });

  test('navigates to Terms & Conditions and returns to app', async ({ page }) => {
    await page.goto('/#terms');

    // Terms page heading
    await expect(page.getByRole('heading', { level: 1, name: 'Terms and Conditions' })).toBeVisible();
    await expect(page.getByText('Plain-Language Policy')).toBeVisible();
    await expect(page.getByText('Personal Project & “As-Is” Availability')).toBeVisible();

    // Click Back to App
    const backBtn = page.getByRole('button', { name: 'Back to App' });
    await expect(backBtn).toBeVisible();
    await backBtn.click();

    // Returns to main app
    await expect(page.locator('#authModal')).toBeVisible();
  });

  test('navigates to Privacy Policy and returns to app', async ({ page }) => {
    await page.goto('/#privacy');

    // Privacy page heading
    await expect(page.getByRole('heading', { level: 1, name: 'Privacy Policy' })).toBeVisible();
    await expect(page.getByText('Privacy First — No Trackers, No Data Selling')).toBeVisible();

    // Click Back to App
    const backBtn = page.getByRole('button', { name: 'Back to App' });
    await expect(backBtn).toBeVisible();
    await backBtn.click();

    // Returns to main app
    await expect(page.locator('#authModal')).toBeVisible();
  });

  test('shows 404 Not Found screen on unrecognized routes and allows returning home', async ({ page }) => {
    await page.goto('/some-nonexistent-path-12345');

    // 404 badge and heading
    await expect(page.getByText('404')).toBeVisible();
    await expect(page.getByRole('heading', { level: 1, name: 'Page Not Found' })).toBeVisible();

    // Return to dashboard button
    const returnBtn = page.getByRole('button', { name: 'Return to Dashboard' });
    await expect(returnBtn).toBeVisible();
    await returnBtn.click();

    // Navigates back
    await expect(page).toHaveURL(/localhost:5173/);
  });
});

test.describe('15-Day Persistent Session & Last Used Indicator', () => {
  test('(a) stays logged in across reloads within 15 days and hides Last used badge on fresh browser', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#authModal')).toBeVisible();
    await expect(page.getByTestId('last-used-badge')).toHaveCount(0);

    await page.evaluate((user) => {
      localStorage.setItem('e2e_mock_user', JSON.stringify(user));
      localStorage.setItem('moneytracker_session_started_at', String(Date.now()));
      localStorage.setItem('moneytracker_last_auth_method', 'google');
      localStorage.setItem(`moneytracker_onboarding_dismissed_${user.uid}`, 'true');
    }, MOCK_USER);

    await page.reload();
    await expect(page.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeVisible();

    await page.reload();
    await expect(page.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeVisible();
  });

  test('(b) backdating session timestamp >15 days forces clean sign-out to /login with notice and keeps Last used badge', async ({ page }) => {
    await page.goto('/');
    await page.evaluate((user) => {
      localStorage.setItem('e2e_mock_user', JSON.stringify(user));
      localStorage.setItem('moneytracker_session_started_at', String(Date.now()));
      localStorage.setItem('moneytracker_last_auth_method', 'google');
      localStorage.setItem(`moneytracker_onboarding_dismissed_${user.uid}`, 'true');
    }, MOCK_USER);

    await page.reload();
    await expect(page.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeVisible();

    await page.evaluate(() => {
      const expiredStart = Date.now() - 16 * 24 * 60 * 60 * 1000;
      localStorage.setItem('moneytracker_session_started_at', String(expiredStart));
    });

    await page.reload();
    await expect(page.locator('#authModal')).toBeVisible();
    await expect.poll(() => new URL(page.url()).pathname).toBe('/login');
    await expect(page.getByTestId('session-expired-notice')).toContainText(
      'Your session expired after 15 days. Please sign in again.',
    );
    await expect(page.getByTestId('last-used-badge')).toHaveText('Last used');

    const storageState = await page.evaluate(() => ({
      startedAt: localStorage.getItem('moneytracker_session_started_at'),
      lastMethod: localStorage.getItem('moneytracker_last_auth_method'),
    }));
    expect(storageState.startedAt).toBeNull();
    expect(storageState.lastMethod).toBe('google');
  });

  test('(c) explicit Logout clears session while preserving Last used badge on /login', async ({ page }) => {
    await page.goto('/');
    await page.evaluate((user) => {
      localStorage.setItem('e2e_mock_user', JSON.stringify(user));
      localStorage.setItem('moneytracker_session_started_at', String(Date.now()));
      localStorage.setItem('moneytracker_last_auth_method', 'password');
      localStorage.setItem(`moneytracker_onboarding_dismissed_${user.uid}`, 'true');
    }, MOCK_USER);

    await page.reload();
    await expect(page.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeVisible();

    await page.locator('#signOutBtn').click();
    await expect(page.locator('#authModal')).toBeVisible();
    await expect.poll(() => new URL(page.url()).pathname).toBe('/login');
    await expect(page.getByTestId('last-used-badge')).toHaveText('Last used');

    const storageState = await page.evaluate(() => ({
      startedAt: localStorage.getItem('moneytracker_session_started_at'),
      lastMethod: localStorage.getItem('moneytracker_last_auth_method'),
    }));
    expect(storageState.startedAt).toBeNull();
    expect(storageState.lastMethod).toBe('password');
  });

  test('(d) Last used badge renders cleanly without overlap or console errors in light, dark, and 390px mobile', async ({ page }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });

    for (const viewport of [
      { width: 1440, height: 900 },
      { width: 390, height: 844 },
    ]) {
      await page.setViewportSize(viewport);
      for (const theme of ['light', 'dark']) {
        for (const method of ['google', 'password']) {
          await page.goto('/');
          await page.evaluate(
            ({ t, m }) => {
              localStorage.setItem('mt_theme', t);
              localStorage.setItem('moneytracker_last_auth_method', m);
            },
            { t: theme, m: method },
          );
          await page.reload();
          await expect(page.locator('#authModal')).toBeVisible();
          const badge = page.getByTestId('last-used-badge');
          await expect(badge).toBeVisible();
          const box = await badge.boundingBox();
          expect(box && box.width > 0 && box.height > 0).toBe(true);
        }
      }
    }

    expect(consoleErrors).toEqual([]);
  });

  test('(e) visiting /login with an active 15-day session redirects to / (or validated ?redirect= target) using replaceState', async ({ page }) => {
    await page.addInitScript((user) => {
      localStorage.setItem('e2e_mock_user', JSON.stringify(user));
      localStorage.setItem('moneytracker_session_started_at', String(Date.now()));
      localStorage.setItem(`moneytracker_onboarding_dismissed_${user.uid}`, 'true');
    }, MOCK_USER);

    await page.goto('/login');
    await expect(page.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeVisible();
    await expect.poll(() => new URL(page.url()).pathname).toBe('/');
    await expect.poll(() => new URL(page.url()).search).toBe('');

    await page.goto('/login?redirect=/transactions');
    await expect(page.getByRole('heading', { level: 1, name: 'Transactions' })).toBeVisible();
    await expect.poll(() => new URL(page.url()).pathname).toBe('/transactions');
    await expect.poll(() => new URL(page.url()).search).toBe('');
  });
});
