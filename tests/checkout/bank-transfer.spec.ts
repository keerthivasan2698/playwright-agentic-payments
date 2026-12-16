// spec: specs/payment-checkout-plan.md
// seed: tests/seed.spec.ts

import { test, expect } from '@playwright/test';
import { openPaymentStep } from '../support/checkout-flow';

test.describe('Bank Transfer', () => {
  test.beforeEach(async ({ page, request }) => {
    // Same path as the seed: fresh user -> UI login -> in-stock product in cart -> Payment step
    await openPaymentStep(page, request);
  });

  test('Positive: Bank Transfer form shows the expected fields, placeholders and help text', async ({ page }) => {
    // 1. From the seed state select option value bank-transfer in [data-test="payment-method"]
    await page.getByTestId('payment-method').selectOption('bank-transfer');

    const bankName = page.getByTestId('bank_name');
    const accountName = page.getByTestId('account_name');
    const accountNumber = page.getByTestId('account_number');

    await expect(bankName).toBeVisible();
    await expect(bankName).toHaveAttribute('placeholder', 'Bank Name');
    await expect(page.getByLabel('Bank Name')).toHaveCount(1);
    await expect(accountName).toBeVisible();
    await expect(accountName).toHaveAttribute('placeholder', 'Account Name');
    await expect(page.getByLabel('Account Name')).toHaveCount(1);
    await expect(accountNumber).toBeVisible();
    await expect(accountNumber).toHaveAttribute('placeholder', 'Account Number');
    await expect(page.getByLabel('Account Number')).toHaveCount(1);

    await expect(bankName).toHaveValue('');
    await expect(accountName).toHaveValue('');
    await expect(accountNumber).toHaveValue('');

    await expect(page.locator('#account_number_help')).toHaveText(
      "Please enter your bank account number as it appears on your bank statement. It's a unique series of numbers used to identify your individual account. Avoid including any spaces or hyphens.",
    );
    await expect(bankName).not.toHaveAttribute('aria-describedby', /.+/);
    await expect(accountName).not.toHaveAttribute('aria-describedby', /.+/);

    const finish = page.getByTestId('finish');
    await expect(finish).toHaveText('Check payment');
    await expect(finish).toBeDisabled();

    await expect(page.locator('.alert.alert-danger')).toHaveCount(0);
    await expect(page.getByTestId('payment-error-message')).toHaveCount(0);
    await expect(page.getByTestId('payment-success-message')).toHaveCount(0);
  });

  test('Positive: Valid bank details are accepted, order is confirmed with an invoice number', async ({ page }) => {
    // 1. Select bank-transfer. Fill bank_name, account_name, account_number and press Tab after each
    await page.getByTestId('payment-method').selectOption('bank-transfer');

    const bankName = page.getByTestId('bank_name');
    const accountName = page.getByTestId('account_name');
    const accountNumber = page.getByTestId('account_number');
    await bankName.fill('Test Bank');
    await bankName.press('Tab');
    await accountName.fill('Test Agent');
    await accountName.press('Tab');
    await accountNumber.fill('12345678');
    await accountNumber.press('Tab');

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

  test('Negative: Empty fields keep Check payment disabled and show inline alerts after blur', async ({ page }) => {
    // 1. Select bank-transfer and leave all three fields untouched
    await page.getByTestId('payment-method').selectOption('bank-transfer');

    const bankName = page.getByTestId('bank_name');
    const accountName = page.getByTestId('account_name');
    const accountNumber = page.getByTestId('account_number');
    const finish = page.getByTestId('finish');
    // Each inline alert sits directly after its own input (the account number has its help text in between)
    const bankNameAlert = page.locator('#bank_name + .alert.alert-danger');
    const accountNameAlert = page.locator('#account_name + .alert.alert-danger');
    const accountNumberAlert = page.locator('#account_number_help + .alert.alert-danger');

    await expect(bankName).toBeVisible();
    await expect(finish).toBeDisabled();
    await expect(bankNameAlert).toHaveCount(0);
    await expect(accountNameAlert).toHaveCount(0);
    await expect(accountNumberAlert).toHaveCount(0);

    // 2. Click into each field in turn, pressing Tab after each and leaving all three empty
    await bankName.click();
    await bankName.press('Tab');
    await accountName.press('Tab');
    await accountNumber.press('Tab');

    await expect(bankNameAlert).toBeVisible();
    await expect(accountNameAlert).toBeVisible();
    await expect(accountNumberAlert).toBeVisible();
    await expect(finish).toBeDisabled();

    // 3. Fill bank_name, account_name, account_number (press Tab after each)
    await bankName.fill('Test Bank');
    await bankName.press('Tab');
    await accountName.fill('Test Agent');
    await accountName.press('Tab');
    await accountNumber.fill('12345678');
    await accountNumber.press('Tab');

    await expect(bankNameAlert).toHaveCount(0);
    await expect(accountNameAlert).toHaveCount(0);
    await expect(accountNumberAlert).toHaveCount(0);
    await expect(finish).toBeEnabled();
  });

  test('Negative: Empty-field messages say that the field is required', async ({ page }) => {
    // BUG: empty-field alerts show character-rule messages that never say the field is required
    test.fail();
    // 1. Select bank-transfer. Click into each field in turn, pressing Tab after each and leaving all three empty
    await page.getByTestId('payment-method').selectOption('bank-transfer');

    const bankName = page.getByTestId('bank_name');
    const accountName = page.getByTestId('account_name');
    const accountNumber = page.getByTestId('account_number');

    await bankName.click();
    await bankName.press('Tab');
    await accountName.press('Tab');
    await accountNumber.press('Tab');

    // BUG: the alerts show character-rule messages ("Bank name can only contain letters and spaces.") that never say the field is required
    await expect(page.locator('#bank_name + .alert.alert-danger')).toHaveText(/bank name.*required/i);
    // BUG: the alert shows "Account name can contain letters, numbers, spaces, periods, apostrophes, and hyphens." instead of a required message
    await expect(page.locator('#account_name + .alert.alert-danger')).toHaveText(/account name.*required/i);
    // BUG: the alert shows "Account number must be numeric." instead of a required message
    await expect(page.locator('#account_number_help + .alert.alert-danger')).toHaveText(/account number.*required/i);
  });

  test('Negative: Invalid account numbers are blocked with an inline message', async ({ page }) => {
    // 1. Select bank-transfer. Fill bank_name and account_name. In account_number type abcdefgh, then press Tab
    await page.getByTestId('payment-method').selectOption('bank-transfer');
    await page.getByTestId('bank_name').fill('Test Bank');
    await page.getByTestId('account_name').fill('Test Agent');

    const accountNumber = page.getByTestId('account_number');
    const finish = page.getByTestId('finish');
    const accountNumberAlert = page.locator('#account_number_help + .alert.alert-danger');

    await accountNumber.fill('abcdefgh');
    await accountNumber.press('Tab');
    await expect(accountNumberAlert).toHaveText('Account number must be numeric.');
    await expect(finish).toBeDisabled();

    // 2. Repeat with 1234-5678, 12 345 678, !@#$%^&* and three spaces
    for (const invalidValue of ['1234-5678', '12 345 678', '!@#$%^&*', '   ']) {
      await accountNumber.fill(invalidValue);
      await accountNumber.press('Tab');
      await expect(accountNumberAlert).toHaveText('Account number must be numeric.');
      await expect(finish).toBeDisabled();
    }

    await accountNumber.fill('12345678');
    await accountNumber.press('Tab');
    await expect(accountNumberAlert).toHaveCount(0);
    await expect(finish).toBeEnabled();
  });

  test('Negative: Invalid bank names and account names are blocked with inline messages', async ({ page }) => {
    // 1. Select bank-transfer. Fill account_name and account_number. In bank_name type 12345, press Tab. Repeat with B@nk!!
    await page.getByTestId('payment-method').selectOption('bank-transfer');

    const bankName = page.getByTestId('bank_name');
    const accountName = page.getByTestId('account_name');
    const accountNumber = page.getByTestId('account_number');
    const finish = page.getByTestId('finish');
    const bankNameAlert = page.locator('#bank_name + .alert.alert-danger');
    const accountNameAlert = page.locator('#account_name + .alert.alert-danger');

    await accountName.fill('Test Agent');
    await accountNumber.fill('12345678');

    for (const invalidBankName of ['12345', 'B@nk!!']) {
      await bankName.fill(invalidBankName);
      await bankName.press('Tab');
      await expect(bankNameAlert).toHaveText('Bank name can only contain letters and spaces.');
      await expect(finish).toBeDisabled();
    }

    // 2. Fill bank_name = Test Bank. In account_name type N@me!!, press Tab
    await bankName.fill('Test Bank');
    await accountName.fill('N@me!!');
    await accountName.press('Tab');
    await expect(accountNameAlert).toHaveText(
      'Account name can contain letters, numbers, spaces, periods, apostrophes, and hyphens.',
    );
    await expect(finish).toBeDisabled();
  });

  test('Negative: Whitespace-only bank name is rejected with a clear message', async ({ page }) => {
    // BUG: a whitespace-only bank name passes the client check, POST /payment/check returns 422 and the page shows only "Unknown error"
    test.fail();
    // 1. Select bank-transfer. Fill bank_name = three spaces, account_name, account_number, press Tab after each. Click finish
    await page.getByTestId('payment-method').selectOption('bank-transfer');

    const bankName = page.getByTestId('bank_name');
    const accountName = page.getByTestId('account_name');
    const accountNumber = page.getByTestId('account_number');
    const finish = page.getByTestId('finish');

    await bankName.fill('   ');
    await bankName.press('Tab');
    await accountName.fill('Test Agent');
    await accountName.press('Tab');
    await accountNumber.fill('12345678');
    await accountNumber.press('Tab');
    await finish.click();

    // BUG: no inline alert, POST /payment/check returns 422 and payment-error-message shows only "Unknown error"
    await expect(page.locator('.alert.alert-danger').filter({ hasText: /bank name.*required/i }).first()).toBeVisible();
    await expect(page.getByText('Unknown error')).toHaveCount(0);
    await expect(page.getByTestId('payment-success-message')).toHaveCount(0);
    await expect(finish).toHaveText('Check payment');
  });

  test('Edge: Very long numeric account number is accepted and values are kept when switching method', async ({ page }) => {
    const longAccountNumber = '123456789012345678901234567890123456789012345678901234567890';
    const paymentMethod = page.getByTestId('payment-method');
    const bankName = page.getByTestId('bank_name');
    const accountName = page.getByTestId('account_name');
    const accountNumber = page.getByTestId('account_number');
    const finish = page.getByTestId('finish');

    // 1. Select bank-transfer. Fill bank_name, account_name and a 60-digit account_number, press Tab after each
    await paymentMethod.selectOption('bank-transfer');
    await bankName.fill('Test Bank');
    await bankName.press('Tab');
    await accountName.fill('Test Agent');
    await accountName.press('Tab');
    await accountNumber.fill(longAccountNumber);
    await accountNumber.press('Tab');

    await expect(page.locator('.alert.alert-danger')).toHaveCount(0);
    await expect(finish).toBeEnabled();

    // 2. Select gift-card in [data-test="payment-method"]
    await paymentMethod.selectOption('gift-card');
    await expect(bankName).toHaveCount(0);
    await expect(accountName).toHaveCount(0);
    await expect(accountNumber).toHaveCount(0);

    // 3. Select bank-transfer again
    await paymentMethod.selectOption('bank-transfer');
    await expect(bankName).toHaveValue('Test Bank');
    await expect(accountName).toHaveValue('Test Agent');
    await expect(accountNumber).toHaveValue(longAccountNumber);
    await expect(finish).toBeEnabled();
    await expect(finish).toHaveText('Check payment');

    // 4. Click [data-test="finish"] and wait up to 30 s
    await finish.click();
    await expect(page.getByTestId('payment-success-message')).toHaveText('Payment was successful');
    await expect(finish).toHaveText('Confirm');
  });

  test('Edge: Stale credit card success does not let Bank Transfer be confirmed without a bank check', async ({ page }) => {
    // BUG: after a credit card success, switching to Bank Transfer keeps "Payment was successful" and "Confirm", so the order can be placed without a bank check
    test.fail();
    const paymentMethod = page.getByTestId('payment-method');
    const bankName = page.getByTestId('bank_name');
    const accountName = page.getByTestId('account_name');
    const accountNumber = page.getByTestId('account_number');
    const finish = page.getByTestId('finish');
    const successMessage = page.getByTestId('payment-success-message');

    // 1. Select credit-card. Fill the card fields. Click finish and wait until the success message shows and the label is "Confirm"
    await paymentMethod.selectOption('credit-card');
    await page.getByTestId('credit_card_number').fill('1111-1111-1111-1111');
    await page.getByTestId('expiration_date').fill('12/2030');
    await page.getByTestId('cvv').fill('123');
    await page.getByTestId('card_holder_name').fill('Test Agent');
    await finish.click();
    await expect(successMessage).toHaveText('Payment was successful');
    await expect(finish).toHaveText('Confirm');

    // 2. Select bank-transfer in [data-test="payment-method"] and leave bank_name, account_name and account_number empty
    await paymentMethod.selectOption('bank-transfer');
    await expect(bankName).toHaveValue('');
    await expect(accountName).toHaveValue('');
    await expect(accountNumber).toHaveValue('');
    // BUG: the old card success message "Payment was successful" is still shown
    await expect(successMessage).toHaveCount(0);
    // BUG: the button is still labelled "Confirm"
    await expect(finish).toHaveText('Check payment');

    // 3. Fill the bank fields (press Tab after each) WITHOUT clicking Check payment, then click finish
    await bankName.fill('Test Bank');
    await bankName.press('Tab');
    await accountName.fill('Test Agent');
    await accountName.press('Tab');
    await accountNumber.fill('12345678');
    await accountNumber.press('Tab');
    // BUG: the button is enabled and labelled "Confirm" although the bank details were never checked
    await expect(finish).toHaveText('Check payment');
    await finish.click();
    // BUG: the click places the order directly ("Thanks for your order! Your invoice number is INV-<digits>.")
    await expect(page.getByText(/Thanks for your order! Your invoice number is INV-\d+\./)).toHaveCount(0);
  });
});
