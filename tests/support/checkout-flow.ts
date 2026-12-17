import { expect, type APIRequestContext, type Page } from '@playwright/test';

/**
 * Shared steps that take a fresh browser from nothing to the Payment step of the Toolshop checkout.
 *
 * Used by tests/seed.spec.ts (the starting point for the planner and generator agents) and by every
 * generated test in tests/checkout/, so the agents and the real test runs follow the exact same path.
 */

/**
 * The Toolshop REST API. Defaults to the public demo site's API; set API_URL to use another copy,
 * e.g. the local Toolshop that CI starts (http://localhost:8091). Keep it in step with BASE_URL.
 */
export const API_URL = (process.env.API_URL || 'https://api.practicesoftwaretesting.com').replace(/\/+$/, '');

export interface TestUser {
  email: string;
  password: string;
}

/** Billing location of every test user. The country is the ISO code the checkout's country dropdown uses. */
const BILLING_LOCATION = { country: 'IN', countryLabel: 'India', postal_code: '600054', house_number: '12' };

interface BillingAddress {
  street: string;
  city: string;
  state: string;
}

let billingAddress: Promise<BillingAddress> | undefined;

/**
 * Street, city and state that the site's own postcode lookup returns for BILLING_LOCATION.
 *
 * The billing step auto-fills these from the same lookup, and the order API (POST /invoices) rejects
 * any billing address that does not match it ("The city does not belong to the selected country."),
 * so the test user is registered with exactly this address. Fetched once per worker: it never changes.
 */
async function getBillingAddress(request: APIRequestContext): Promise<BillingAddress> {
  billingAddress ??= (async () => {
    const response = await request.get(`${API_URL}/postcode-lookup`, {
      params: {
        country: BILLING_LOCATION.country,
        postcode: BILLING_LOCATION.postal_code,
        house_number: BILLING_LOCATION.house_number,
      },
      timeout: 60_000,
    });
    expect(response.status(), await response.text()).toBe(200);
    const { street, city, state } = await response.json();
    return { street, city, state };
  })().catch((error) => {
    billingAddress = undefined; // let the next test retry instead of reusing a failure
    throw error;
  });
  return billingAddress;
}

/** Creates a throwaway customer through the public API (the demo site wipes its data regularly). */
export async function registerUserViaApi(request: APIRequestContext): Promise<TestUser> {
  // Unique per call, so parallel workers never collide on the same e-mail address
  const id = `${Date.now()}${Math.random().toString(36).slice(2, 7)}`;
  const email = `qa.agent.${id}@example.com`;
  // Generated at run time and never stored: upper + lower + number + symbol, 8+ chars
  const password = `Qa@${id}x`;
  const address = await getBillingAddress(request);

  const response = await request.post(`${API_URL}/users/register`, {
    data: {
      first_name: 'Test',
      last_name: 'Agent',
      email,
      password,
      dob: '1990-01-01',
      phone: '0987654321',
      address: {
        ...address,
        house_number: BILLING_LOCATION.house_number,
        country: BILLING_LOCATION.country,
        postal_code: BILLING_LOCATION.postal_code,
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
  // The shared demo API can be slow to answer the login request
  await expect(page.locator('[data-test="nav-menu"]')).toBeVisible({ timeout: 60_000 });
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
  // The product grid is loaded from the API after the page itself, which can take a while
  await expect(inStockProduct).toBeVisible({ timeout: 60_000 });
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

/**
 * Fills only the billing fields the checkout left empty, so prefilled profile data is kept.
 * The fill-in values are the same address the user was registered with, so the order API accepts them.
 */
async function fillEmptyBillingFields(page: Page): Promise<void> {
  if (!billingAddress) {
    throw new Error('Register the user with registerUserViaApi() before walking the checkout.');
  }
  const address = await billingAddress;

  const country = page.locator('[data-test="country"]');
  await expect(country).toBeVisible();
  if (!(await country.inputValue())) {
    await country.selectOption(BILLING_LOCATION.country);
  }

  const fields: Record<string, string> = {
    postal_code: BILLING_LOCATION.postal_code,
    house_number: BILLING_LOCATION.house_number,
    street: address.street,
    city: address.city,
    state: address.state,
  };
  for (const [field, value] of Object.entries(fields)) {
    const input = page.locator(`[data-test="${field}"]`);
    if (!(await input.inputValue()).trim()) {
      await input.fill(value);
    }
  }
}

/**
 * Walks the checkout wizard Cart -> Sign in -> Billing address and stops on the Payment step.
 * Returns the cart total shown on the Cart step, e.g. "$14.15".
 */
export async function proceedToPaymentStep(page: Page, productName?: string): Promise<string> {
  // Step 1: Cart
  await page.locator('[data-test="nav-cart"]').click();
  await expect(page).toHaveURL(/\/checkout/);
  const productTitle = page.locator('[data-test="product-title"]');
  await expect(productTitle).toHaveCount(1);
  if (productName) {
    await expect(productTitle).toHaveText(productName);
  }
  const cartTotalCell = page.locator('[data-test="cart-total"]');
  await expect(cartTotalCell).toHaveText(/^\$\d+\.\d{2}$/);
  const cartTotal = (await cartTotalCell.innerText()).trim();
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

  return cartTotal;
}

export interface PaymentStepContext {
  user: TestUser;
  /** Name of the product in the cart. */
  productName: string;
  /** Cart total from the Cart step, e.g. "$14.15". */
  cartTotal: string;
}

/**
 * The whole seed in one call: fresh account -> UI login -> in-stock product in cart -> Payment step.
 * Generated tests call this in test.beforeEach so each one starts exactly where the seed stops.
 */
export async function openPaymentStep(page: Page, request: APIRequestContext): Promise<PaymentStepContext> {
  const user = await registerUserViaApi(request);
  await loginViaUi(page, user);
  const productName = await addInStockProductToCart(page);
  const cartTotal = await proceedToPaymentStep(page, productName);
  return { user, productName, cartTotal };
}
