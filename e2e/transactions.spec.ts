import { test, expect } from '@playwright/test';
import { loginAsE2EUser } from './helpers';

test.describe('Transactions Journey (QA-6 / CORE-1 / PERF-4 / UX-5)', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsE2EUser(page);
    await page.goto('/');
    // Navigate to Transactions tab via desktop rail
    await page.locator('aside button[data-tab="transactions"]').click();
    await expect(page.getByRole('heading', { level: 1, name: 'Transactions' })).toBeVisible();
  });

  test('uses topbar Add transaction CTA without duplicate page heading or + New button', async ({ page }) => {
    await expect(page.locator('#txNewBtn')).toHaveCount(0);
    await expect(page.getByRole('heading', { level: 1, name: 'Transactions' })).toHaveCount(1);

    const topbarAddBtn = page.getByRole('button', { name: /Add transaction/i });
    await expect(topbarAddBtn).toBeVisible();
    await topbarAddBtn.click();

    await expect(page.getByRole('heading', { level: 1, name: 'Add Transaction' })).toBeVisible();
    await page.locator('#cancelTransactionBtn').click();
    await expect(page.getByRole('heading', { level: 1, name: 'Transactions' })).toBeVisible();
  });

  test('adds an expense transaction with math expression in amount via topbar CTA', async ({ page }) => {
    await page.getByRole('button', { name: /Add transaction/i }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Add Transaction' })).toBeVisible();

    const amountInput = page.locator('#amount');
    await amountInput.fill('150 + 350');
    await amountInput.blur();
    await expect(amountInput).toHaveValue('500');

    // Select category via CreatableCombobox
    const categoryInput = page.getByLabel(/Category/i);
    await categoryInput.click();
    await page.getByRole('option').first().click();

    await page.locator('#description').fill('Organic Groceries');
    await page.locator('#submitTransactionBtn').click();

    await expect(page.getByRole('heading', { level: 1, name: 'Transactions' })).toBeVisible();
    await expect(page.getByText('Organic Groceries').first()).toBeVisible();
  });

  test('debounces search input by 300ms and filters transactions', async ({ page }) => {
    // Seeded E2E transactions include Electricity Bill Payment and Dinner at Bistro
    await expect(page.getByText('Electricity Bill Payment').first()).toBeVisible();
    await expect(page.getByText('Dinner at Bistro').first()).toBeVisible();

    // Search for "Electricity"
    const searchInput = page.locator('#txSearch');
    await searchInput.fill('Electricity');

    // Filter settles after 300ms debounce
    await expect(page.getByText('Electricity Bill Payment').first()).toBeVisible();
    await expect(page.getByText('Dinner at Bistro')).toHaveCount(0);

    // Clear search
    await page.getByLabel('Clear search').click();
    await expect(page.getByText('Dinner at Bistro').first()).toBeVisible();
  });
});
