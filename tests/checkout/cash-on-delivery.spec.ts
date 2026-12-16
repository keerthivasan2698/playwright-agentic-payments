// spec: specs/payment-checkout-plan.md
// seed: tests/seed.spec.ts

import { test, expect } from '@playwright/test';
import { openPaymentStep } from '../support/checkout-flow';

test.describe('Cash on Delivery', () => {
  let cartTotal: string;

  test.beforeEach(async ({ page, request }) => {
    // Same path as the seed: fresh user -> UI login -> in-stock product in cart -> Payment step
    ({ cartTotal } = await openPaymentStep(page, request));
  });

  test('Positive: Cash on Delivery shows no extra fields and Check payment is enabled', async ({ page }) => {
    // 1. From the seed state select option value cash-on-delivery in [data-test="payment-method"]
    await page.getByTestId('payment-method').selectOption('cash-on-delivery');

    const finish = page.getByTestId('finish');
    await expect(finish).toHaveText('Check payment');
    await expect(finish).toBeEnabled();

    await expect(page.getByTestId('credit_card_number')).toHaveCount(0);
    await expect(page.getByTestId('bank_name')).toHaveCount(0);
    await expect(page.getByTestId('monthly_installments')).toHaveCount(0);
    await expect(page.getByTestId('gift_card_number')).toHaveCount(0);
    await expect(page.locator('input[type="text"]:visible')).toHaveCount(0);

    await expect(page.getByTestId('payment-error-message')).toHaveCount(0);
    await expect(page.getByTestId('payment-success-message')).toHaveCount(0);
    await expect(page.locator('.alert.alert-danger')).toHaveCount(0);
  });

  test('Positive: Cash on Delivery is accepted and the order is confirmed with an invoice number', async ({ page }) => {
    // 1. Select cash-on-delivery in [data-test="payment-method"] and click [data-test="finish"] (Check payment)
    await page.getByTestId('payment-method').selectOption('cash-on-delivery');
    const finish = page.getByTestId('finish');
    await finish.click();

    await expect(page.getByTestId('payment-success-message')).toHaveText('Payment was successful');
    await expect(page.getByTestId('payment-error-message')).toHaveCount(0);
    await expect(finish).toHaveText('Confirm');
    await expect(finish).toBeEnabled();

    // 2. Click [data-test="finish"] (Confirm) ONCE and wait up to 30 s
    await finish.click();
    await expect(page.getByText(/Thanks for your order! Your invoice number is INV-\d+\./)).toBeVisible();
    await expect(page.getByTestId('payment-method')).toHaveCount(0);
    await expect(finish).toHaveCount(0);
  });

  test('Positive: Invoices page lists exactly one Cash on Delivery order after a single Confirm', async ({ page }) => {
    // 1. Select cash-on-delivery, Check payment, wait for success, Confirm ONCE and note the invoice number
    await page.getByTestId('payment-method').selectOption('cash-on-delivery');
    const finish = page.getByTestId('finish');
    await finish.click();
    await expect(page.getByTestId('payment-success-message')).toHaveText('Payment was successful');
    await expect(finish).toHaveText('Confirm');
    await finish.click();

    const confirmation = page.getByText(/Thanks for your order! Your invoice number is INV-\d+\./);
    await expect(confirmation).toBeVisible();
    const invoiceNumber = (await confirmation.innerText()).match(/INV-\d+/)![0];

    // 2. Open /account/invoices and wait for a table row to appear
    await page.goto('/account/invoices');
    const headers = page.locator('table thead th');
    await expect(headers.nth(0)).toHaveText('Invoice Number');
    await expect(headers.nth(1)).toHaveText('Billing Address');
    await expect(headers.nth(2)).toHaveText('Invoice Date');
    await expect(headers.nth(3)).toHaveText('Total');

    const rows = page.locator('table tbody tr');
    await expect(rows).toHaveCount(1);
    const cells = rows.first().locator('td');
    await expect(cells.nth(0)).toHaveText(invoiceNumber);
    await expect(cells.nth(1)).not.toBeEmpty();
    await expect(cells.nth(2)).not.toBeEmpty();
    await expect(cells.nth(3)).toHaveText(cartTotal);
    await expect(rows.first().getByRole('link', { name: 'Details' })).toBeVisible();
  });

  test('Negative: Check payment is disabled while no payment method is selected', async ({ page }) => {
    // 1. From the seed state do NOT select any method. Inspect [data-test="payment-method"] and [data-test="finish"]
    const paymentMethod = page.getByTestId('payment-method');
    const finish = page.getByTestId('finish');

    await expect(paymentMethod.locator('option:checked')).toHaveText('Choose your payment method');
    await expect(paymentMethod.locator('option:checked')).toBeDisabled();
    await expect(finish).toHaveText('Check payment');
    await expect(finish).toBeDisabled();
    await expect(page.getByTestId('payment-error-message')).toHaveCount(0);
    await expect(page.getByTestId('payment-success-message')).toHaveCount(0);

    // 2. Select cash-on-delivery in [data-test="payment-method"]
    await paymentMethod.selectOption('cash-on-delivery');
    await expect(finish).toBeEnabled();
    await expect(finish).toHaveText('Check payment');
  });

  test('Negative: Stale Credit Card error is cleared when switching to Cash on Delivery, and COD still succeeds with one order', async ({ page }) => {
    // BUG: the stale credit card "Unknown error" stays visible after switching to Cash on Delivery
    test.fail();
    const paymentMethod = page.getByTestId('payment-method');
    const finish = page.getByTestId('finish');
    const errorMessage = page.getByTestId('payment-error-message');

    // 1. Select credit-card, leave all four fields empty, click Check payment and wait for the error message
    await paymentMethod.selectOption('credit-card');
    await finish.click();
    await expect(errorMessage).toBeVisible();

    // 2. Select cash-on-delivery in [data-test="payment-method"] WITHOUT clicking anything else
    await paymentMethod.selectOption('cash-on-delivery');
    await expect(page.getByTestId('credit_card_number')).toHaveCount(0);
    await expect(page.getByTestId('expiration_date')).toHaveCount(0);
    await expect(page.getByTestId('cvv')).toHaveCount(0);
    await expect(page.getByTestId('card_holder_name')).toHaveCount(0);
    // BUG: the old credit card error "Unknown error" is still shown while Cash on Delivery is selected
    await expect(errorMessage).toHaveCount(0);

    // 3. Click [data-test="finish"] (Check payment) and wait up to 30 s
    await finish.click();
    await expect(page.getByTestId('payment-success-message')).toHaveText('Payment was successful');
    await expect(finish).toHaveText('Confirm');
    await expect(errorMessage).toHaveCount(0);

    // 4. Click [data-test="finish"] (Confirm) ONCE, wait for the confirmation, then open the invoices page
    await finish.click();
    await expect(page.getByText(/Thanks for your order! Your invoice number is INV-\d+\./)).toBeVisible();

    await page.goto('/account/invoices');
    await expect(page.locator('table tbody tr')).toHaveCount(1);
  });

  test('Negative: Double-clicking Confirm creates only one order', async ({ page }) => {
    // BUG: a double-click on Confirm places two orders
    test.fail();
    // 1. Select cash-on-delivery, click Check payment and wait for "Payment was successful" and the label "Confirm"
    await page.getByTestId('payment-method').selectOption('cash-on-delivery');
    const finish = page.getByTestId('finish');
    await finish.click();
    await expect(page.getByTestId('payment-success-message')).toHaveText('Payment was successful');
    await expect(finish).toHaveText('Confirm');
    await expect(finish).toBeEnabled();

    // 2. Perform ONE double-click on Confirm and wait for the confirmation text
    await finish.dblclick();
    await expect(page.getByText(/Thanks for your order! Your invoice number is INV-\d+\./)).toBeVisible();

    // 3. Open /account/invoices and wait for the table rows to load
    await page.goto('/account/invoices');
    await expect(page.locator('table tbody tr').first()).toBeVisible();
    // BUG: the table has two rows with the identical invoice number, i.e. the double-click placed two orders
    await expect(page.locator('table tbody tr')).toHaveCount(1);
  });

  test('Edge: Switching away from Cash on Delivery after a successful check and back clears the old success state', async ({ page }) => {
    // BUG: after switching payment method the old "Payment was successful" and "Confirm" state is kept
    test.fail();
    const paymentMethod = page.getByTestId('payment-method');
    const finish = page.getByTestId('finish');
    const successMessage = page.getByTestId('payment-success-message');

    // 1. Select cash-on-delivery, click Check payment and wait for "Payment was successful" and the label "Confirm"
    await paymentMethod.selectOption('cash-on-delivery');
    await finish.click();
    await expect(successMessage).toHaveText('Payment was successful');
    await expect(finish).toHaveText('Confirm');
    await expect(finish).toBeEnabled();

    // 2. Select gift-card in [data-test="payment-method"]
    await paymentMethod.selectOption('gift-card');
    await expect(page.getByTestId('gift_card_number')).toBeVisible();
    // BUG: the success message "Payment was successful" is still shown after switching to Gift Card
    await expect(successMessage).toHaveCount(0);
    // BUG: the button is still labelled "Confirm" (disabled because the Gift Card fields are empty)
    await expect(finish).toHaveText('Check payment');

    // 3. Select cash-on-delivery again without clicking anything else
    await paymentMethod.selectOption('cash-on-delivery');
    // BUG: the button is labelled "Confirm" and enabled again, so the order can be confirmed without a new check
    await expect(finish).toHaveText('Check payment');
    // BUG: the success message "Payment was successful" is still shown
    await expect(successMessage).toHaveCount(0);
  });

  test('Edge: Invoice details page shows Cash on Delivery and the amount matches the cart price', async ({ page }) => {
    // 1. Select cash-on-delivery, Check payment, wait for success, Confirm ONCE and note the invoice number
    await page.getByTestId('payment-method').selectOption('cash-on-delivery');
    const finish = page.getByTestId('finish');
    await finish.click();
    await expect(page.getByTestId('payment-success-message')).toHaveText('Payment was successful');
    await expect(finish).toHaveText('Confirm');
    await finish.click();

    const confirmation = page.getByText(/Thanks for your order! Your invoice number is INV-\d+\./);
    await expect(confirmation).toBeVisible();
    const invoiceNumber = (await confirmation.innerText()).match(/INV-\d+/)![0];

    // 2. Open /account/invoices, wait for the table row and click its "Details" link
    await page.goto('/account/invoices');
    await page.locator('table tbody tr').first().getByRole('link', { name: 'Details' }).click();
    await expect(page).toHaveURL(/\/account\/invoices\/[^/]+$/);
    await expect(page).toHaveTitle(new RegExp(`^Invoice: ${invoiceNumber}`));

    // 3. Read the invoice details elements (they are read-only input fields)
    await expect(page.getByTestId('invoice-number')).toHaveValue(invoiceNumber);
    await expect(page.getByTestId('payment-method')).toHaveValue('Cash on Delivery');
    // The invoice shows "$ 14.15" (with a space) for a cart total of "$14.15": compare by amount
    const amount = cartTotal.replace('$', '').trim().replace('.', '\\.');
    await expect(page.getByTestId('total')).toHaveValue(new RegExp(`^\\$\\s*${amount}$`));

    await expect(page.getByTestId('invoice-date')).toHaveValue(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/);
    for (const field of ['street', 'postal_code', 'city', 'state', 'country']) {
      await expect(page.getByTestId(field)).not.toHaveValue('');
    }
    await expect(page.getByTestId('download-invoice')).toBeVisible();
    await expect(page.getByTestId('download-invoice')).toHaveText('Download PDF');
  });

  test('Negative: A rejected order shows an error instead of failing silently', async ({ page }) => {
    // BUG: when the order API rejects the order (422) the page shows no error and the button stays "Confirm"
    test.fail();
    const finish = page.getByTestId('finish');

    // 1. Select cash-on-delivery, click Check payment and wait for "Payment was successful" and the label "Confirm"
    await page.getByTestId('payment-method').selectOption('cash-on-delivery');
    await finish.click();
    await expect(page.getByTestId('payment-success-message')).toHaveText('Payment was successful');
    await expect(finish).toHaveText('Confirm');
    await expect(finish).toBeEnabled();

    // 2. Make the order API reject the order (HTTP 422), then click Confirm once. No real order is placed.
    let orderRequests = 0;
    await page.route('**/invoices', async (route) => {
      if (route.request().method() !== 'POST') return route.fallback();
      orderRequests++;
      await route.fulfill({
        status: 422,
        contentType: 'application/json',
        body: JSON.stringify({
          billing_country: [
            'The billing_country does not match the entered address. The city does not belong to the selected country.',
          ],
        }),
      });
    });
    await finish.click();

    await expect.poll(() => orderRequests).toBe(1);
    // BUG: nothing is shown at all; the button stays "Confirm" and the user gets no feedback
    await expect(page.getByTestId('payment-error-message')).toBeVisible();
    await expect(page.getByTestId('payment-error-message')).not.toBeEmpty();
    await expect(page.getByText('Thanks for your order!')).toHaveCount(0);
  });
});
