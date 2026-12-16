import { test, expect } from '@playwright/test';

const API_URL = 'https://api.practicesoftwaretesting.com';

test.describe('Toolshop seed', () => {
  test('seed', async ({ page, request }) => {
    // The public demo site can be slow, so allow up to 2 minutes
    test.setTimeout(120_000);

    // 1. Create a fresh throwaway account via the API (the site wipes data regularly)
    const stamp = Date.now();
    const email = `qa.agent.${stamp}@example.com`;
    const password = `Qa@${stamp}x`; // upper + lower + number + symbol, 8+ chars

    const response = await request.post(`${API_URL}/users/register`, {
      data: {
        first_name: 'Test',
        last_name: 'Agent',
        email,
        password,
        dob: '1990-01-01',
        phone: '0987654321',
        address: {
          street: 'Test Street',
          house_number: '12',
          city: 'Testville',
          state: 'Test State',
          country: 'India',
          postal_code: '600054',
        },
      },
      timeout: 60_000,
    });
    expect(response.status(), await response.text()).toBe(201);

    // 2. Log in with that account in the browser
    await page.goto('/auth/login', { waitUntil: 'domcontentloaded', timeout: 60_000 });
    await page.locator('[data-test="email"]').fill(email, { timeout: 30_000 });
    await page.locator('[data-test="password"]').fill(password);
    await page.locator('[data-test="login-submit"]').click();

    // 3. Confirm login worked: the user menu appears
    await expect(page.locator('[data-test="nav-menu"]')).toBeVisible({ timeout: 30_000 });

    // Agents start every scenario from the home page, already logged in
    await page.goto('/', { waitUntil: 'domcontentloaded', timeout: 60_000 });
  });
});