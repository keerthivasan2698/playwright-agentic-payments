import { expect, type APIRequestContext, type Page } from '@playwright/test';

/**
 * Shared steps that take a fresh browser from nothing to the Payment step of the Toolshop checkout.
 *
 * Used by tests/seed.spec.ts (the starting point for the planner and generator agents) and by every
 * generated test in tests/checkout/, so the agents and the real test runs follow the exact same path.
 */

export const API_URL = 'https://api.practicesoftwaretesting.com';

export interface TestUser {
  email: string;
  password: string;
}

/** Dummy billing data, used only for fields the checkout leaves empty. */
const BILLING_DEFAULTS: Record<string, string> = {
  postal_code: '600054',
  house_number: '12',
  street: 'Test Street',
  city: 'Testville',
  state: 'Test State',
};
const BILLING_DEFAULT_COUNTRY = 'India';

/** Creates a throwaway customer through the public API (the demo site wipes its data regularly). */
export async function registerUserViaApi(request: APIRequestContext): Promise<TestUser> {
  // Unique per call, so parallel workers never collide on the same e-mail address
  const id = `${Date.now()}${Math.random().toString(36).slice(2, 7)}`;
  const email = `qa.agent.${id}@example.com`;
  // Generated at run time and never stored: upper + lower + number + symbol, 8+ chars
  const password = `Qa@${id}x`;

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

  return { email, password };
}

/** Logs in through the login page and waits until the user menu proves the session is active. */
export async function loginViaUi(page: Page, user: TestUser): Promise<void> {
  await page.goto('/auth/login', { waitUntil: 'domcontentloaded' });
  await page.locator('[data-test="email"]').fill(user.email);
  await page.locator('[data-test="password"]').fill(user.password);
  await page.locator('[data-test="login-submit"]').click();
  await expect(page.locator('[data-test="nav-menu"]')).toBeVisible();
}

/**
 * Opens the first product on the home page that is NOT marked "Out of stock" and adds one to the cart.
 * Returns the product name.
 */
export async function addInStockProductToCart(page: Page): Promise<string> {
  await page.goto('/', { waitUntil: 'domcontentloaded' });

  const inStockProduct = page
    .locator('a[data-test^="product-"]')
    .filter({ hasNot: page.locator('[data-test="out-of-stock"]') })
    .first();
  const productName = (await inStockProduct.locator('[data-test="product-name"]').innerText()).trim();
  await inStockProduct.click();

  await expect(page.locator('[data-test="product-name"]')).toHaveText(productName);
  await expect(page.locator('[data-test="out-of-stock"]')).toHaveCount(0);
  const addToCart = page.locator('[data-test="add-to-cart"]');
  await expect(addToCart).toBeEnabled();
  await addToCart.click();
  await expect(page.locator('[data-test="cart-quantity"]')).toHaveText('1');

  return productName;
}

/** Fills only the billing fields the checkout left empty, so prefilled profile data is kept. */
async function fillEmptyBillingFields(page: Page): Promise<void> {
  const country = page.locator('[data-test="country"]');
  await expect(country).toBeVisible();
  if (!(await country.inputValue())) {
    await country.selectOption({ label: BILLING_DEFAULT_COUNTRY });
  }

  for (const [field, value] of Object.entries(BILLING_DEFAULTS)) {
    const input = page.locator(`[data-test="${field}"]`);
    if (!(await input.inputValue()).trim()) {
      await input.fill(value);
    }
  }
}

/** Walks the checkout wizard Cart -> Sign in -> Billing address and stops on the Payment step. */
export async function proceedToPaymentStep(page: Page, productName?: string): Promise<void> {
  // Step 1: Cart
  await page.locator('[data-test="nav-cart"]').click();
  await expect(page).toHaveURL(/\/checkout/);
  const productTitle = page.locator('[data-test="product-title"]');
  await expect(productTitle).toHaveCount(1);
  if (productName) {
    await expect(productTitle).toHaveText(productName);
  }
  await page.locator('[data-test="proceed-1"]').click();

  // Step 2: Sign in (the session is already logged in)
  await expect(page.getByText('you are already logged in')).toBeVisible();
  await page.locator('[data-test="proceed-2"]').click();

  // Step 3: Billing address
  await fillEmptyBillingFields(page);
  const proceedToPayment = page.locator('[data-test="proceed-3"]');
  await expect(proceedToPayment).toBeEnabled();
  await proceedToPayment.click();

  // Step 4: Payment
  await expect(page.locator('[data-test="payment-method"]')).toBeVisible();
}

/**
 * The whole seed in one call: fresh account -> UI login -> in-stock product in cart -> Payment step.
 * Generated tests call this in test.beforeEach so each one starts exactly where the seed stops.
 */
export async function openPaymentStep(
  page: Page,
  request: APIRequestContext,
): Promise<{ user: TestUser; productName: string }> {
  const user = await registerUserViaApi(request);
  await loginViaUi(page, user);
  const productName = await addInStockProductToCart(page);
  await proceedToPaymentStep(page, productName);
  return { user, productName };
}
