// spec: specs/payment-checkout-plan.md
// seed: tests/seed.spec.ts

import { test, expect } from '@playwright/test';
import { openPaymentStep } from '../support/checkout-flow';

test.describe('Gift Card', () => {
  let cartTotal: string;

  test.beforeEach(async ({ page, request }) => {
    // Same path as the seed: fresh user -> UI login -> in-stock product in cart -> Payment step
    ({ cartTotal } = await openPaymentStep(page, request));
  });

  test('Positive: Gift Card form shows the expected fields, placeholders and help texts', async ({ page }) => {
    // 1. From the seed state select option value gift-card in [data-test="payment-method"]
    await page.getByTestId('payment-method').selectOption('gift-card');

    const cardNumber = page.getByTestId('gift_card_number');
    const code = page.getByTestId('validation_code');
    await expect(cardNumber).toBeVisible();
    await expect(code).toBeVisible();
    await expect(page.locator('label[for="gift_card_number"]')).toHaveText('Gift Card Number');
    await expect(cardNumber).toHaveAttribute('placeholder', 'Gift Card Number');
    await expect(cardNumber).toHaveAttribute('maxlength', '16');
    await expect(page.locator('label[for="validation_code"]')).toHaveText('Validation Code');
    await expect(code).toHaveAttribute('placeholder', 'Validation Code');
    await expect(code).toHaveAttribute('maxlength', '4');

    await expect(page.getByTestId('credit_card_number')).toHaveCount(0);
    await expect(page.getByTestId('bank_name')).toHaveCount(0);
    await expect(page.getByTestId('monthly_installments')).toHaveCount(0);

    await expect(cardNumber).toHaveValue('');
    await expect(code).toHaveValue('');

    await expect(page.locator('#gift_card_number_help')).toHaveText(
      'Enter the unique number found on your gift card. This number is usually located on the back of the card and consists of 16 letters and/or digits.'
    );
    await expect(page.locator('#validation_code_help')).toHaveText(
      'The validation code is a security feature found on your gift card, often located near the gift card number. Enter this 4-character code exactly as it appears on your card.'
    );

    const finish = page.getByTestId('finish');
    await expect(finish).toHaveText('Check payment');
    await expect(finish).toBeDisabled();

    await expect(page.locator('form .alert.alert-danger')).toHaveCount(0);
    await expect(page.getByTestId('payment-error-message')).toHaveCount(0);
    await expect(page.getByTestId('payment-success-message')).toHaveCount(0);
  });

  test('Positive: Valid gift card is accepted and the order is confirmed with an invoice number', async ({ page }) => {
    // 1. Note the cart total (done in beforeEach), select gift-card, fill both fields, press Tab after each
    await page.getByTestId('payment-method').selectOption('gift-card');
    await page.getByTestId('gift_card_number').fill('GIFT1234ABCD5678');
    await page.keyboard.press('Tab');
    await page.getByTestId('validation_code').fill('1234');
    await page.keyboard.press('Tab');

    await expect(page.locator('form .alert.alert-danger')).toHaveCount(0);
    const finish = page.getByTestId('finish');
    await expect(finish).toBeEnabled();
    await expect(finish).toHaveText('Check payment');

    // 2. Click [data-test="finish"] (Check payment) and wait up to 30 s
    const checkRequest = page.waitForRequest(r => r.url().includes('/payment/check') && r.method() === 'POST');
    await finish.click();

    await expect(page.getByTestId('payment-success-message')).toHaveText('Payment was successful');
    expect((await checkRequest).postDataJSON()).toMatchObject({
      payment_method: 'gift-card',
      payment_details: { gift_card_number: 'GIFT1234ABCD5678', validation_code: '1234' },
    });
    await expect(page.getByTestId('payment-error-message')).toHaveCount(0);
    await expect(finish).toHaveText('Confirm');
    await expect(finish).toBeEnabled();

    // 3. Click [data-test="finish"] (Confirm) ONCE and wait up to 30 s
    await finish.click();
    await expect(page.getByText(/Thanks for your order! Your invoice number is INV-\d+\./)).toBeVisible();
    await expect(page.getByTestId('payment-method')).toHaveCount(0);
    await expect(finish).toHaveCount(0);
  });

  test('Positive: Invoice details show Gift Card and the cart total', async ({ page }) => {
    // 1. Select gift-card, fill both fields, Check payment, wait for success, Confirm ONCE and note the invoice number
    await page.getByTestId('payment-method').selectOption('gift-card');
    await page.getByTestId('gift_card_number').fill('GIFT1234ABCD5678');
    await page.getByTestId('validation_code').fill('1234');
    const finish = page.getByTestId('finish');
    await expect(finish).toBeEnabled();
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
    const cells = rows.first().locator('td');
    await expect(cells.nth(0)).toHaveText(invoiceNumber);
    await expect(cells.nth(1)).not.toBeEmpty();
    await expect(cells.nth(2)).not.toBeEmpty();
    await expect(cells.nth(3)).toHaveText(cartTotal);

    await rows.first().getByRole('link', { name: 'Details' }).click();
    await expect(page).toHaveURL(/\/account\/invoices\/[^/]+$/);
    await expect(page).toHaveTitle(/^Invoice: INV-/);

    // 3. Read the invoice details inputs
    await expect(page.getByTestId('invoice-number')).toHaveValue(invoiceNumber);
    await expect(page.getByTestId('payment-method')).toHaveValue('Gift Card');
    await expect(page.locator('#gift_card_number')).toHaveValue('GIFT1234ABCD5678');
    await expect(page.locator('#validation_code')).toHaveValue('1234');
    // The invoice shows "$ 12.01" (with a space) for a cart total of "$12.01": compare by amount
    const amount = cartTotal.replace('$', '').trim().replace('.', '\\.');
    await expect(page.getByTestId('total')).toHaveValue(new RegExp(`^\\$\\s*${amount}$`));
  });

  test('Negative: Empty fields show inline alerts after blur and Check payment stays disabled', async ({ page }) => {
    const finish = page.getByTestId('finish');
    const numberAlert = page.locator('#gift_card_number_help + .alert.alert-danger');
    const codeAlert = page.locator('#validation_code_help + .alert.alert-danger');

    // 1. Select gift-card and leave both fields untouched
    await page.getByTestId('payment-method').selectOption('gift-card');
    await expect(page.getByTestId('gift_card_number')).toBeVisible();
    await expect(finish).toBeDisabled();
    await expect(page.locator('form .alert.alert-danger')).toHaveCount(0);

    // 2. Click into gift_card_number, press Tab (focus moves to validation_code), press Tab again, leaving both empty
    await page.getByTestId('gift_card_number').click();
    await page.keyboard.press('Tab');
    await expect(page.getByTestId('validation_code')).toBeFocused();
    await page.keyboard.press('Tab');

    await expect(numberAlert).toHaveText('Please enter a valid gift card number: exactly 16 letters and/or digits.');
    await expect(codeAlert).toHaveText('Please enter a valid validation code: exactly 4 letters and/or digits.');
    await expect(finish).toBeDisabled();
    await expect(page.getByTestId('payment-error-message')).toHaveCount(0);

    // 3. Fill gift_card_number = GIFT1234ABCD5678 and press Tab
    await page.getByTestId('gift_card_number').fill('GIFT1234ABCD5678');
    await page.keyboard.press('Tab');
    await expect(numberAlert).toHaveCount(0);
    await expect(codeAlert).toHaveText('Please enter a valid validation code: exactly 4 letters and/or digits.');
    await expect(finish).toBeDisabled();

    // 4. Fill validation_code = 1234 and press Tab
    await page.getByTestId('validation_code').fill('1234');
    await page.keyboard.press('Tab');
    await expect(numberAlert).toHaveCount(0);
    await expect(codeAlert).toHaveCount(0);
    await expect(finish).toBeEnabled();
  });

  test('Negative: Invalid gift card numbers are blocked with an inline message', async ({ page }) => {
    const finish = page.getByTestId('finish');
    const cardNumber = page.getByTestId('gift_card_number');
    const numberAlert = page.locator('#gift_card_number_help + .alert.alert-danger');
    const message = 'Please enter a valid gift card number: exactly 16 letters and/or digits.';

    // 1. Select gift-card. Fill validation_code = 1234. In gift_card_number type !@#$%^&*!@#$%^&* (16 symbols), then press Tab
    await page.getByTestId('payment-method').selectOption('gift-card');
    await page.getByTestId('validation_code').fill('1234');
    await cardNumber.fill('!@#$%^&*!@#$%^&*');
    await page.keyboard.press('Tab');
    await expect(numberAlert).toHaveText(message);
    await expect(finish).toBeDisabled();

    // 2. Repeat with GIFT1234, "GIFT 1234 ABCD 56", 16 spaces, "GIFT1234ABCD567-"
    for (const value of ['GIFT1234', 'GIFT 1234 ABCD 56', ' '.repeat(16), 'GIFT1234ABCD567-']) {
      await cardNumber.fill(value);
      await page.keyboard.press('Tab');
      await expect(numberAlert).toHaveText(message);
      await expect(finish).toBeDisabled();
      await expect(page.getByTestId('payment-error-message')).toHaveCount(0);
    }

    await cardNumber.fill('GIFT1234ABCD5678');
    await page.keyboard.press('Tab');
    await expect(numberAlert).toHaveCount(0);
    await expect(finish).toBeEnabled();
  });

  test('Negative: Invalid validation codes are blocked with an inline message', async ({ page }) => {
    const finish = page.getByTestId('finish');
    const code = page.getByTestId('validation_code');
    const codeAlert = page.locator('#validation_code_help + .alert.alert-danger');
    const message = 'Please enter a valid validation code: exactly 4 letters and/or digits.';

    // 1. Select gift-card. Fill gift_card_number = GIFT1234ABCD5678. In validation_code type 12, then press Tab
    await page.getByTestId('payment-method').selectOption('gift-card');
    await page.getByTestId('gift_card_number').fill('GIFT1234ABCD5678');
    await code.fill('12');
    await page.keyboard.press('Tab');
    await expect(codeAlert).toHaveText(message);
    await expect(finish).toBeDisabled();

    // 2. Repeat with ab!@, "12 3", four spaces
    for (const value of ['ab!@', '12 3', '    ']) {
      await code.fill(value);
      await page.keyboard.press('Tab');
      await expect(codeAlert).toHaveText(message);
      await expect(finish).toBeDisabled();
      await expect(page.locator('#validation_code_help')).toHaveText(
        'The validation code is a security feature found on your gift card, often located near the gift card number. Enter this 4-character code exactly as it appears on your card.'
      );
    }

    await code.fill('1234');
    await page.keyboard.press('Tab');
    await expect(codeAlert).toHaveCount(0);
    await expect(finish).toBeEnabled();
  });

  test('Edge: Inputs are limited to 16 and 4 characters and lowercase and letter-only values are accepted', async ({ page }) => {
    const finish = page.getByTestId('finish');
    const cardNumber = page.getByTestId('gift_card_number');
    const code = page.getByTestId('validation_code');

    // 1. Select gift-card, type 19 characters and 5 characters character by character, press Tab
    await page.getByTestId('payment-method').selectOption('gift-card');
    await cardNumber.click();
    await cardNumber.pressSequentially('GIFT1234ABCD56789XYZ');
    await code.click();
    await code.pressSequentially('12345');
    await page.keyboard.press('Tab');
    await expect(cardNumber).toHaveValue('GIFT1234ABCD5678');
    await expect(code).toHaveValue('1234');
    await expect(page.locator('form .alert.alert-danger')).toHaveCount(0);
    await expect(finish).toBeEnabled();

    // 2. Replace with lowercase gift1234abcd5678 and ab12, press Tab, click Check payment
    await cardNumber.fill('gift1234abcd5678');
    await code.fill('ab12');
    await page.keyboard.press('Tab');
    await expect(page.locator('form .alert.alert-danger')).toHaveCount(0);
    await finish.click();
    await expect(page.getByTestId('payment-success-message')).toHaveText('Payment was successful');
    await expect(finish).toHaveText('Confirm');

    // 3. Clear gift_card_number, type two leading spaces and gift1234abcd5678 character by character, press Tab
    await cardNumber.clear();
    await cardNumber.pressSequentially('  gift1234abcd5678');
    await page.keyboard.press('Tab');
    await expect(cardNumber).toHaveValue('  gift1234abcd56');
    await expect(page.locator('#gift_card_number_help + .alert.alert-danger')).toHaveText(
      'Please enter a valid gift card number: exactly 16 letters and/or digits.'
    );
    await expect(finish).toBeDisabled();
  });

  test('Edge: Values are kept when switching method and a changed code does not require a new check', async ({ page }) => {
    // BUG: after a successful check, changing the validation code keeps "Payment was successful" and the "Confirm" button instead of requiring a new check
    test.fail();
    const finish = page.getByTestId('finish');
    const method = page.getByTestId('payment-method');
    const cardNumber = page.getByTestId('gift_card_number');
    const code = page.getByTestId('validation_code');

    // 1. Select gift-card, fill both fields, then select cash-on-delivery
    await method.selectOption('gift-card');
    await cardNumber.fill('GIFT1234ABCD5678');
    await code.fill('1234');
    await method.selectOption('cash-on-delivery');
    await expect(cardNumber).toHaveCount(0);
    await expect(code).toHaveCount(0);

    // 2. Select gift-card again
    await method.selectOption('gift-card');
    await expect(cardNumber).toHaveValue('GIFT1234ABCD5678');
    await expect(code).toHaveValue('1234');
    await expect(finish).toBeEnabled();
    await expect(finish).toHaveText('Check payment');
    await expect(page.getByTestId('payment-success-message')).toHaveCount(0);
    await expect(page.getByTestId('payment-error-message')).toHaveCount(0);

    // 3. Click Check payment and wait for success and the label Confirm
    await finish.click();
    await expect(page.getByTestId('payment-success-message')).toHaveText('Payment was successful');
    await expect(finish).toHaveText('Confirm');

    // 4. Change validation_code to 9999 without clicking anything else
    await code.fill('9999');
    // BUG: the earlier check is not discarded; "Payment was successful" stays shown and the button stays "Confirm" (enabled), so 9999 could be confirmed without ever being checked
    await expect(finish).toHaveText('Check payment');
    // BUG: payment-success-message is still visible with "Payment was successful" after the code changed
    await expect(page.getByTestId('payment-success-message')).toHaveCount(0);
  });
});
