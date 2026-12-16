import { test, expect } from '@playwright/test';
import {
  addInStockProductToCart,
  loginViaUi,
  proceedToPaymentStep,
  registerUserViaApi,
} from './support/checkout-flow';

/**
 * Seed for the planner and generator agents: it stops on the Payment step of the checkout.
 * Each step lives in tests/support/checkout-flow.ts so generated tests can replay the same path
 * (they call openPaymentStep() in test.beforeEach).
 */
test.describe('Toolshop seed', () => {
  test('seed', async ({ page, request }) => {
    // 1. Create a fresh throwaway account via the API (the site wipes data regularly)
    const user = await registerUserViaApi(request);

    // 2. Log in with that account in the browser; the user menu proves the login worked
    await loginViaUi(page, user);

    // 3. Add the first product that is not "Out of stock" to the cart
    const productName = await addInStockProductToCart(page);

    // 4. Cart -> Sign in -> Billing address (empty required fields get dummy data) -> Payment
    await proceedToPaymentStep(page, productName);

    // 5. Agents start every scenario here: on the Payment step, with the payment method dropdown shown
    await expect(page.locator('[data-test="payment-method"]')).toBeVisible();
  });
});
