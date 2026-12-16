// spec: specs/payment-checkout-plan.md
// seed: tests/seed.spec.ts

import { test, expect } from '@playwright/test';
import { openPaymentStep } from '../support/checkout-flow';

test.describe('Credit Card', () => {
  test.beforeEach(async ({ page, request }) => {
    // Same path as the seed: fresh user -> UI login -> in-stock product in cart -> Payment step
    await openPaymentStep(page, request);
  });

  test('Positive: Credit Card form shows the expected fields, placeholders and help texts', async ({ page }) => {
    // 1. From the seed state select option value credit-card in [data-test="payment-method"]
    await page.getByTestId('payment-method').selectOption('credit-card');

    const cardNumber = page.getByTestId('credit_card_number');
    const expiration = page.getByTestId('expiration_date');
    const cvv = page.getByTestId('cvv');
    const holder = page.getByTestId('card_holder_name');

    await expect(cardNumber).toBeVisible();
    await expect(cardNumber).toHaveAttribute('placeholder', 'Credit Card Number');
    await expect(page.getByLabel('Credit Card Number')).toHaveCount(1);
    await expect(expiration).toBeVisible();
    await expect(expiration).toHaveAttribute('placeholder', 'Expiration Date');
    await expect(page.getByLabel('Expiration Date')).toHaveCount(1);
    await expect(cvv).toBeVisible();
    await expect(cvv).toHaveAttribute('placeholder', 'CVV');
    await expect(page.getByLabel('CVV')).toHaveCount(1);
    await expect(holder).toBeVisible();
    await expect(holder).toHaveAttribute('placeholder', 'Card Holder Name');
    await expect(page.getByLabel('Card Holder Name')).toHaveCount(1);

    await expect(cardNumber).toHaveValue('');
    await expect(expiration).toHaveValue('');
    await expect(cvv).toHaveValue('');
    await expect(holder).toHaveValue('');

    const finish = page.getByTestId('finish');
    await expect(finish).toHaveText('Check payment');
    await expect(finish).toBeEnabled();

    await expect(page.locator('#credit_card_number_help')).toHaveText(
      'Enter your 16-digit credit card number as it appears on the card, in the format 0000-0000-0000-0000. Ensure that you include the hyphens for proper formatting.',
    );
    await expect(page.locator('#cvv_help')).toHaveText(
      "The CVV is a 3-digit or 4-digit number. It's used for added security during card-not-present transactions.",
    );
    await expect(expiration).not.toHaveAttribute('aria-describedby', /.+/);
    await expect(holder).not.toHaveAttribute('aria-describedby', /.+/);

    await expect(page.getByTestId('payment-error-message')).toHaveCount(0);
    await expect(page.getByTestId('payment-success-message')).toHaveCount(0);
  });

  test('Positive: Valid card is accepted, order is confirmed with an invoice number', async ({ page }) => {
    // 1. Select credit-card. Fill card number, expiration date, CVV and card holder name
    await page.getByTestId('payment-method').selectOption('credit-card');
    await page.getByTestId('credit_card_number').fill('1111-1111-1111-1111');
    await page.getByTestId('expiration_date').fill('12/2030');
    await page.getByTestId('cvv').fill('123');
    await page.getByTestId('card_holder_name').fill('Test Agent');

    const finish = page.getByTestId('finish');
    await expect(page.locator('.alert.alert-danger')).toHaveCount(0);
    await expect(finish).toBeEnabled();

    // 2. Click [data-test="finish"] (Check payment) and wait up to 30 s
    await finish.click();
    await expect(page.getByTestId('payment-success-message')).toHaveText('Payment was successful');
    await expect(page.getByTestId('payment-error-message')).toHaveCount(0);
    await expect(finish).toHaveText('Confirm');
    await expect(finish).toBeEnabled();

    // 3. Click [data-test="finish"] (Confirm) and wait up to 30 s
    await finish.click();
    await expect(page.getByText(/Thanks for your order! Your invoice number is INV-\d+\./)).toBeVisible();
    await expect(page.getByTestId('payment-method')).toHaveCount(0);
    await expect(finish).toHaveCount(0);
  });

  test('Positive: 4-digit CVV is accepted', async ({ page }) => {
    // 1. Select credit-card. Fill card number, expiration date, CVV 1234 and card holder name. Click Check payment
    await page.getByTestId('payment-method').selectOption('credit-card');
    await page.getByTestId('credit_card_number').fill('1111-1111-1111-1111');
    await page.getByTestId('expiration_date').fill('12/2030');
    await page.getByTestId('cvv').fill('1234');
    await page.getByTestId('card_holder_name').fill('Test Agent');

    const finish = page.getByTestId('finish');
    await finish.click();

    await expect(page.locator('.alert.alert-danger')).toHaveCount(0);
    await expect(page.getByTestId('payment-success-message')).toHaveText('Payment was successful');
    await expect(finish).toHaveText('Confirm');
  });

  test("Negative: Empty form shows a clear message instead of 'Unknown error'", async ({ page }) => {
    // BUG: with all four fields empty the app shows only "Unknown error" (POST /payment/check returns 422) and names no field
    test.fail();
    // 1. Select credit-card and leave all four fields empty. Click [data-test="finish"] (Check payment) and wait up to 30 s
    await page.getByTestId('payment-method').selectOption('credit-card');

    const finish = page.getByTestId('finish');
    await finish.click();

    const errorMessage = page.getByTestId('payment-error-message');
    await expect(errorMessage).toBeVisible();
    // BUG: the form shows only "Unknown error" (POST /payment/check returns 422), no field is named
    await expect(errorMessage).not.toContainText('Unknown error');
    await expect(errorMessage).toContainText(/card number/i);
    await expect(errorMessage).toContainText(/expiration date/i);
    await expect(errorMessage).toContainText(/cvv/i);
    await expect(errorMessage).toContainText(/card holder name/i);

    await expect(page.getByTestId('payment-success-message')).toHaveCount(0);
    await expect(finish).toHaveText('Check payment');
  });

  test('Negative: A single missing field (card holder name) is reported by name', async ({ page }) => {
    // BUG: a missing card holder name gives only "Unknown error" (POST /payment/check returns 422), the field is not named
    test.fail();
    // 1. Select credit-card. Fill card number, expiration date, CVV and leave card holder name empty. Click Check payment
    await page.getByTestId('payment-method').selectOption('credit-card');
    await page.getByTestId('credit_card_number').fill('1111-1111-1111-1111');
    await page.getByTestId('expiration_date').fill('12/2030');
    await page.getByTestId('cvv').fill('123');

    const finish = page.getByTestId('finish');
    await finish.click();

    const errorMessage = page.getByTestId('payment-error-message');
    await expect(errorMessage).toBeVisible();
    // BUG: only "Unknown error" is shown (POST /payment/check returns 422), the card holder name is not named
    await expect(errorMessage).toContainText(/card holder name/i);
    await expect(errorMessage).not.toContainText('Unknown error');

    await expect(page.getByTestId('payment-success-message')).toHaveCount(0);
    await expect(finish).toHaveText('Check payment');
  });

  test('Negative: Invalid card number format is blocked with an inline message', async ({ page }) => {
    // 1. Select credit-card. Fill expiration date, CVV, name. Type 1234567890123456 in the card number, then press Tab
    await page.getByTestId('payment-method').selectOption('credit-card');
    await page.getByTestId('expiration_date').fill('12/2030');
    await page.getByTestId('cvv').fill('123');
    await page.getByTestId('card_holder_name').fill('Test Agent');

    const cardNumber = page.getByTestId('credit_card_number');
    const finish = page.getByTestId('finish');
    // The inline alert sits directly under the card number help text
    const cardNumberAlert = page.locator('#credit_card_number_help + .alert.alert-danger');

    await cardNumber.fill('1234567890123456');
    await cardNumber.press('Tab');
    await expect(cardNumberAlert).toHaveText('Invalid card number format.');
    await expect(finish).toBeDisabled();

    // 2. Repeat with abcd-abcd-abcd-abcd, 1111-1111 and " 1111-1111-1111-1111 "
    for (const invalidValue of ['abcd-abcd-abcd-abcd', '1111-1111', ' 1111-1111-1111-1111 ']) {
      await cardNumber.fill(invalidValue);
      await cardNumber.press('Tab');
      await expect(cardNumberAlert).toHaveText('Invalid card number format.');
      await expect(finish).toBeDisabled();
    }

    await cardNumber.fill('1111-1111-1111-1111');
    await cardNumber.press('Tab');
    await expect(cardNumberAlert).toHaveCount(0);
    await expect(finish).toBeEnabled();
  });

  test('Negative: Invalid expiration date formats and past dates are blocked', async ({ page }) => {
    // 1. Select credit-card. Fill valid card number, CVV, name. Type 13/2030, 1/30 and abc in the expiration date, press Tab
    await page.getByTestId('payment-method').selectOption('credit-card');
    await page.getByTestId('credit_card_number').fill('1111-1111-1111-1111');
    await page.getByTestId('cvv').fill('123');
    await page.getByTestId('card_holder_name').fill('Test Agent');

    const expiration = page.getByTestId('expiration_date');
    const finish = page.getByTestId('finish');
    const expirationAlert = page.locator('#expiration_date + .alert.alert-danger');

    for (const invalidValue of ['13/2030', '1/30', 'abc']) {
      await expiration.fill(invalidValue);
      await expiration.press('Tab');
      await expect(expirationAlert).toHaveText('Invalid date format. Use MM/YYYY.');
      await expect(finish).toBeDisabled();
    }

    // 2. Type the past date 01/2020 in the expiration date and press Tab
    await expiration.fill('01/2020');
    await expiration.press('Tab');
    await expect(expirationAlert).toHaveText('Expiration date must be in the future.');
    await expect(finish).toBeDisabled();
  });

  test('Negative: Invalid CVV values are blocked with an inline message', async ({ page }) => {
    // 1. Select credit-card. Fill valid card number, expiration date, name. Type 12, 12345 and abc in the CVV, press Tab
    await page.getByTestId('payment-method').selectOption('credit-card');
    await page.getByTestId('credit_card_number').fill('1111-1111-1111-1111');
    await page.getByTestId('expiration_date').fill('12/2030');
    await page.getByTestId('card_holder_name').fill('Test Agent');

    const cvv = page.getByTestId('cvv');
    const finish = page.getByTestId('finish');
    const cvvAlert = page.locator('#cvv_help + .alert.alert-danger');
    const cvvHelp = page.locator('#cvv_help');

    for (const invalidValue of ['12', '12345', 'abc']) {
      await cvv.fill(invalidValue);
      await cvv.press('Tab');
      await expect(cvvAlert).toHaveText('CVV must be 3 or 4 digits.');
      await expect(finish).toBeDisabled();
      await expect(cvvHelp).toBeVisible();
      await expect(cvvHelp).toHaveText(
        "The CVV is a 3-digit or 4-digit number. It's used for added security during card-not-present transactions.",
      );
    }
  });

  test('Negative: Card holder name containing only spaces is rejected with a clear message', async ({ page }) => {
    // BUG: a spaces-only card holder name passes the client check and the 422 is shown only as "Unknown error"
    test.fail();
    // 1. Select credit-card. Fill card number, expiration date, CVV and type three spaces in the card holder name. Press Tab, click Check payment
    await page.getByTestId('payment-method').selectOption('credit-card');
    await page.getByTestId('credit_card_number').fill('1111-1111-1111-1111');
    await page.getByTestId('expiration_date').fill('12/2030');
    await page.getByTestId('cvv').fill('123');

    const holder = page.getByTestId('card_holder_name');
    await holder.fill('   ');
    await holder.press('Tab');

    const finish = page.getByTestId('finish');
    await finish.click();

    const errorMessage = page.getByTestId('payment-error-message');
    await expect(errorMessage).toBeVisible();
    // BUG: no inline message and the button stays enabled; the error message shows only "Unknown error" (POST /payment/check returns 422)
    await expect(errorMessage).toContainText(/card holder name/i);
    await expect(errorMessage).not.toContainText('Unknown error');

    await expect(page.getByTestId('payment-success-message')).toHaveCount(0);
  });

  test('Edge: Expiration date in the current month is accepted', async ({ page }) => {
    // BUG: the form accepts the current month (MM/YYYY) but the server rejects it with "Unknown error"
    test.fail();
    // 1. Select credit-card. Fill card number, the current month as MM/YYYY (computed at run time), CVV and name. Press Tab
    const now = new Date();
    const currentMonth = `${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()}`;

    await page.getByTestId('payment-method').selectOption('credit-card');
    await page.getByTestId('credit_card_number').fill('1111-1111-1111-1111');
    const expiration = page.getByTestId('expiration_date');
    await expiration.fill(currentMonth);
    await page.getByTestId('cvv').fill('123');
    await page.getByTestId('card_holder_name').fill('Test Agent');
    await expiration.press('Tab');

    const finish = page.getByTestId('finish');
    await expect(page.locator('#expiration_date + .alert.alert-danger')).toHaveCount(0);
    await expect(finish).toBeEnabled();

    // 2. Click [data-test="finish"] (Check payment) and wait up to 30 s
    await finish.click();
    // BUG: [data-test="payment-error-message"] shows only "Unknown error": the server rejects a date the form accepted
    await expect(page.getByTestId('payment-success-message')).toHaveText('Payment was successful');
  });

  test('Edge: Typed values are kept when switching to another method and back', async ({ page }) => {
    // 1. Select credit-card, fill all four fields. Select gift-card in [data-test="payment-method"]
    const paymentMethod = page.getByTestId('payment-method');
    await paymentMethod.selectOption('credit-card');

    const cardNumber = page.getByTestId('credit_card_number');
    const expiration = page.getByTestId('expiration_date');
    const cvv = page.getByTestId('cvv');
    const holder = page.getByTestId('card_holder_name');

    await cardNumber.fill('1111-1111-1111-1111');
    await expiration.fill('12/2030');
    await cvv.fill('123');
    await holder.fill('Test Agent');

    await paymentMethod.selectOption('gift-card');
    await expect(cardNumber).toHaveCount(0);
    await expect(expiration).toHaveCount(0);
    await expect(cvv).toHaveCount(0);
    await expect(holder).toHaveCount(0);

    // 2. Select credit-card again
    await paymentMethod.selectOption('credit-card');
    await expect(cardNumber).toHaveValue('1111-1111-1111-1111');
    await expect(expiration).toHaveValue('12/2030');
    await expect(cvv).toHaveValue('123');
    await expect(holder).toHaveValue('Test Agent');

    const finish = page.getByTestId('finish');
    await expect(finish).toBeEnabled();
    await expect(finish).toHaveText('Check payment');
  });
});
