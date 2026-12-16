// spec: specs/payment-checkout-plan.md
// seed: tests/seed.spec.ts

import { test, expect } from '@playwright/test';
import { openPaymentStep } from '../support/checkout-flow';

test.describe('Buy Now Pay Later', () => {
  let cartTotal: string;

  test.beforeEach(async ({ page, request }) => {
    // Same path as the seed: fresh user -> UI login -> in-stock product in cart -> Payment step
    ({ cartTotal } = await openPaymentStep(page, request));
  });

  test('Positive: Buy Now Pay Later shows the monthly installments select and its help text', async ({ page }) => {
    // 1. From the seed state select option value buy-now-pay-later in [data-test="payment-method"]
    await page.getByTestId('payment-method').selectOption('buy-now-pay-later');

    const installments = page.getByTestId('monthly_installments');
    await expect(installments).toBeVisible();
    await expect(page.getByLabel('Monthly Installments')).toBeAttached();

    const options = installments.locator('option');
    await expect(options).toHaveCount(5);
    await expect(options.nth(0)).toHaveAttribute('value', '');
    await expect(options.nth(0)).toHaveText('Choose your monthly installments');
    await expect(options.nth(0)).toBeDisabled();
    await expect(installments.locator('option:checked')).toHaveText('Choose your monthly installments');
    for (const [index, months] of [3, 6, 9, 12].entries()) {
      await expect(options.nth(index + 1)).toHaveAttribute('value', String(months));
      await expect(options.nth(index + 1)).toHaveText(`${months} Monthly Installments`);
    }

    await expect(
      page.getByText('This option allows you to spread the cost of your purchase over several months.')
    ).toBeVisible();

    await expect(page.getByTestId('credit_card_number')).toHaveCount(0);
    await expect(page.getByTestId('bank_name')).toHaveCount(0);
    await expect(page.getByTestId('gift_card_number')).toHaveCount(0);
    await expect(page.locator('input[type="text"]:visible')).toHaveCount(0);

    const finish = page.getByTestId('finish');
    await expect(finish).toHaveText('Check payment');
    await expect(finish).toBeDisabled();

    await expect(installments.locator('..').locator('.alert')).toHaveCount(0);
    await expect(page.getByTestId('payment-error-message')).toHaveCount(0);
    await expect(page.getByTestId('payment-success-message')).toHaveCount(0);
    await expect(page.getByText(/per month|per installment|\/\s*month/i)).toHaveCount(0);
  });

  test('Positive: 3 monthly installments are accepted and the order is confirmed with an invoice number', async ({ page }) => {
    const finish = page.getByTestId('finish');

    // 1. Select buy-now-pay-later in [data-test="payment-method"], then select value 3 in [data-test="monthly_installments"]
    await page.getByTestId('payment-method').selectOption('buy-now-pay-later');
    const installments = page.getByTestId('monthly_installments');
    await installments.selectOption('3');
    await expect(installments.locator('..').locator('.alert')).toHaveCount(0);
    await expect(finish).toBeEnabled();
    await expect(finish).toHaveText('Check payment');

    // 2. Click [data-test="finish"] (Check payment) and wait up to 30 s
    await finish.click();
    await expect(page.getByTestId('payment-success-message')).toHaveText('Payment was successful');
    await expect(page.getByTestId('payment-error-message')).toHaveCount(0);
    await expect(finish).toHaveText('Confirm');
    await expect(finish).toBeEnabled();

    // 3. Click [data-test="finish"] (Confirm) ONCE and wait up to 30 s
    await finish.click();
    await expect(page.getByText(/Thanks for your order! Your invoice number is INV-\d+\./)).toBeVisible();
    await expect(page.getByTestId('payment-method')).toHaveCount(0);
    await expect(finish).toHaveCount(0);
  });

  test('Positive: Invoice details show Buy Now Pay Later, the chosen installments and the cart total', async ({ page }) => {
    // 1. Note the cart total (from beforeEach), select buy-now-pay-later, 6 installments, Check payment, Confirm ONCE
    await page.getByTestId('payment-method').selectOption('buy-now-pay-later');
    await page.getByTestId('monthly_installments').selectOption('6');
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
    const rows = page.locator('table tbody tr');
    await expect(rows).toHaveCount(1);
    await expect(rows.first().locator('td').nth(0)).toHaveText(invoiceNumber);
    await rows.first().getByRole('link', { name: 'Details' }).click();
    await expect(page).toHaveURL(/\/account\/invoices\/[^/]+$/);
    await expect(page).toHaveTitle(/^Invoice: INV-/);

    // 3. Read the invoice details inputs
    await expect(page.getByTestId('invoice-number')).toHaveValue(invoiceNumber);
    await expect(page.getByTestId('payment-method')).toHaveValue('Buy Now Pay Later');
    await expect(page.locator('#monthly_installments')).toHaveValue('6');
    // The invoice shows "$ 14.15" (with a space) for a cart total of "$14.15": compare by amount
    const amount = cartTotal.replace('$', '').trim().replace('.', '\\.');
    await expect(page.getByTestId('total')).toHaveValue(new RegExp(`^\\$\\s*${amount}$`));
    await expect(page.getByText(/per month|per installment|\/\s*month/i)).toHaveCount(0);
  });

  test('Negative: No installment option chosen keeps Check payment disabled and shows an inline alert after blur', async ({ page }) => {
    const installments = page.getByTestId('monthly_installments');
    const finish = page.getByTestId('finish');
    const alert = installments.locator('..').locator('.alert');

    // 1. Select buy-now-pay-later in [data-test="payment-method"] and do not choose any installment option
    await page.getByTestId('payment-method').selectOption('buy-now-pay-later');
    await expect(installments.locator('option:checked')).toHaveText('Choose your monthly installments');
    await expect(finish).toBeDisabled();
    await expect(finish).toHaveText('Check payment');
    await expect(alert).toHaveCount(0);

    // 2. Focus [data-test="monthly_installments"] and then move the focus away (blur / press Tab)
    await installments.focus();
    await installments.blur();
    await expect(alert).toBeVisible();
    await expect(alert).toHaveText('Please select the number of monthly installments.');
    await expect(finish).toBeDisabled();
    await expect(page.getByTestId('payment-error-message')).toHaveCount(0);
  });

  test('Negative: Choosing an installment option removes the alert and the placeholder cannot be selected again', async ({ page }) => {
    const installments = page.getByTestId('monthly_installments');
    const finish = page.getByTestId('finish');
    const alert = installments.locator('..').locator('.alert');

    // 1. Select buy-now-pay-later, focus and blur [data-test="monthly_installments"] without a choice
    await page.getByTestId('payment-method').selectOption('buy-now-pay-later');
    await installments.focus();
    await installments.blur();
    await expect(alert).toHaveText('Please select the number of monthly installments.');
    await expect(finish).toBeDisabled();

    // 2. Select value 12 in [data-test="monthly_installments"]
    await installments.selectOption('12');
    await expect(alert).toHaveCount(0);
    await expect(finish).toBeEnabled();
    await expect(finish).toHaveText('Check payment');

    // 3. Inspect the placeholder option "Choose your monthly installments" (value "")
    const placeholder = installments.locator('option[value=""]');
    await expect(placeholder).toHaveText('Choose your monthly installments');
    await expect(placeholder).toBeDisabled();
    await expect(finish).toBeEnabled();
  });

  test('Edge: The chosen installments are kept when switching to another method and back', async ({ page }) => {
    const paymentMethod = page.getByTestId('payment-method');
    const installments = page.getByTestId('monthly_installments');
    const finish = page.getByTestId('finish');

    // 1. Select buy-now-pay-later and value 12 in [data-test="monthly_installments"]. Then select cash-on-delivery
    await paymentMethod.selectOption('buy-now-pay-later');
    await installments.selectOption('12');
    await paymentMethod.selectOption('cash-on-delivery');
    await expect(installments).toHaveCount(0);

    // 2. Select buy-now-pay-later again
    await paymentMethod.selectOption('buy-now-pay-later');
    await expect(installments).toBeVisible();
    await expect(installments).toHaveValue('12');
    await expect(finish).toBeEnabled();
    await expect(finish).toHaveText('Check payment');

    // 3. Click [data-test="finish"] and wait up to 30 s
    await finish.click();
    await expect(page.getByTestId('payment-success-message')).toHaveText('Payment was successful');
    await expect(finish).toHaveText('Confirm');
  });

  test('Edge: Changing the installments after a successful check requires a new check', async ({ page }) => {
    // BUG: after a successful check, changing the installments keeps "Payment was successful" and "Confirm" instead of requiring a new check
    test.fail();
    const finish = page.getByTestId('finish');
    const successMessage = page.getByTestId('payment-success-message');

    // 1. Select buy-now-pay-later, value 3, click Check payment and wait for "Payment was successful" and "Confirm"
    await page.getByTestId('payment-method').selectOption('buy-now-pay-later');
    await page.getByTestId('monthly_installments').selectOption('3');
    await finish.click();
    await expect(successMessage).toHaveText('Payment was successful');
    await expect(finish).toHaveText('Confirm');

    // 2. Select value 6 in [data-test="monthly_installments"] WITHOUT clicking anything else
    await page.getByTestId('monthly_installments').selectOption('6');
    // BUG: the success message "Payment was successful" is still shown after changing the installments
    await expect(successMessage).toHaveCount(0);
    // BUG: the button is still labelled "Confirm" and enabled, so the old check is reused
    await expect(finish).toHaveText('Check payment');

    // 3. Click [data-test="finish"] ONCE and wait up to 30 s
    await finish.click();
    // BUG: no new check is sent, the order is placed directly and the invoice shows installments 6 although only 3 was checked
    await expect(successMessage).toHaveText('Payment was successful');
    await expect(finish).toHaveText('Confirm');
    await expect(page.getByText('Thanks for your order!')).toHaveCount(0);
  });
});
