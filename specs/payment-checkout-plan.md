# Toolshop Payment Checkout Test Plan

## Application Overview

Toolshop demo shop (https://practicesoftwaretesting.com) checkout is a 4-step wizard: Cart, Sign in, Billing Address, Payment. Seed (tests/seed.spec.ts, helper tests/support/checkout-flow.ts) registers a fresh user via API, logs in through the UI, adds one in-stock product to the cart and stops on the Payment step at /checkout. Starting state for every test: Payment heading visible, logged-in fresh user, one product in cart, [data-test="payment-method"] select showing the disabled placeholder "Choose your payment method", and [data-test="finish"] ("Check payment") disabled. Payment method option values: bank-transfer (Bank Transfer), cash-on-delivery (Cash on Delivery), credit-card (Credit Card), buy-now-pay-later (Buy Now Pay Later), gift-card (Gift Card). Flow: choose method, fill fields, click Check payment ([data-test="finish"]) which calls POST api.practicesoftwaretesting.com/payment/check; on success [data-test="payment-success-message"] shows "Payment was successful" and the button label becomes "Confirm"; clicking Confirm places the order and the page shows "Thanks for your order! Your invoice number is INV-<digits>." (e.g. INV-2026000016). Server-side failures appear in [data-test="payment-error-message"] (an alert alert-danger). Client-side field validation appears as an inline "alert alert-danger" under the field and disables the Check payment button. The site is slow: use generous timeouts (up to 30 s). Placing orders is allowed (demo app). Observed quirks of the shared UI: the payment-error-message and payment-success-message are NOT cleared when the form is edited or the payment method is switched, so assertions must be made right after a fresh click on Check payment; switching to another method and back to Credit Card keeps the typed values. Bank Transfer (bank-transfer) shows three text inputs, bank_name, account_name and account_number; unlike Credit Card, Check payment stays disabled until all three fields pass the client-side validation, and the server answers POST /payment/check with 200 {"message":"Payment was successful"} or 422 for values the form wrongly accepted. Cash on Delivery (cash-on-delivery) shows no extra fields, help texts or notes: Check payment is enabled immediately, and after a successful check and Confirm the account's invoices page (/account/invoices) lists the order with the invoice number, billing street, date and total (observed $14.15 for the one-item cart) and the invoice details page shows payment-method "Cash on Delivery". Buy Now Pay Later (buy-now-pay-later) shows one select [data-test="monthly_installments"] (3, 6, 9 or 12 monthly installments); Check payment stays disabled until an installment option is chosen, the check request sends {"payment_method":"buy-now-pay-later","payment_details":{"monthly_installments":"<n>"}} and the invoice details page shows payment-method "Buy Now Pay Later" plus the chosen installments in an input with id monthly_installments (no data-test). No amount per installment is shown anywhere. Gift Card (gift-card) shows two text inputs, [data-test="gift_card_number"] (maxlength 16) and [data-test="validation_code"] (maxlength 4); Check payment stays disabled until both pass the client-side validation, the check request sends {"payment_method":"gift-card","payment_details":{"gift_card_number":"<16 chars>","validation_code":"<4 chars>"}}, and the invoice details page shows payment-method "Gift Card" plus both values in inputs with ids gift_card_number and validation_code (no data-test).

## Test Scenarios

### 1. Credit Card

**Seed:** `tests/seed.spec.ts`

#### 1.1. Positive: Credit Card form shows the expected fields, placeholders and help texts

**File:** `tests/checkout/credit-card.spec.ts`

**Steps:**
  1. From the seed state select option value credit-card in [data-test="payment-method"]
    - expect: Four inputs appear: [data-test="credit_card_number"] (label "Credit Card Number", placeholder "Credit Card Number"), [data-test="expiration_date"] (label "Expiration Date", placeholder "Expiration Date"), [data-test="cvv"] (label "CVV", placeholder "CVV"), [data-test="card_holder_name"] (label "Card Holder Name", placeholder "Card Holder Name")
    - expect: All four inputs are empty
    - expect: [data-test="finish"] is labelled "Check payment" and is enabled
    - expect: Help text under the card number: "Enter your 16-digit credit card number as it appears on the card, in the format 0000-0000-0000-0000. Ensure that you include the hyphens for proper formatting."
    - expect: Help text under CVV: "The CVV is a 3-digit or 4-digit number. It's used for added security during card-not-present transactions."
    - expect: Expiration Date and Card Holder Name have no help text
    - expect: No payment-error-message and no payment-success-message is shown

#### 1.2. Positive: Valid card is accepted, order is confirmed with an invoice number

**File:** `tests/checkout/credit-card.spec.ts`

**Steps:**
  1. Select credit-card. Fill [data-test="credit_card_number"] = 1111-1111-1111-1111, [data-test="expiration_date"] = 12/2030, [data-test="cvv"] = 123, [data-test="card_holder_name"] = Test Agent
    - expect: No inline validation message appears; Check payment stays enabled
  2. Click [data-test="finish"] (Check payment) and wait up to 30 s
    - expect: [data-test="payment-success-message"] shows exactly "Payment was successful"
    - expect: No payment-error-message is shown
    - expect: The button [data-test="finish"] label changes from "Check payment" to "Confirm" and is enabled
  3. Click [data-test="finish"] (Confirm) and wait up to 30 s
    - expect: The page shows the text matching /Thanks for your order! Your invoice number is INV-\d+\./ (e.g. "Thanks for your order! Your invoice number is INV-2026000016.")
    - expect: The payment form is no longer displayed

#### 1.3. Positive: 4-digit CVV is accepted

**File:** `tests/checkout/credit-card.spec.ts`

**Steps:**
  1. Select credit-card. Fill card number 1111-1111-1111-1111, expiration date 12/2030, CVV 1234, card holder name Test Agent. Click Check payment
    - expect: No inline validation message appears for CVV
    - expect: [data-test="payment-success-message"] shows "Payment was successful" and the button label becomes "Confirm" (observed: POST /payment/check returns 200)

#### 1.4. Negative: Empty form shows a clear message instead of 'Unknown error'

**File:** `tests/checkout/credit-card.spec.ts`

**Steps:**
  1. Select credit-card and leave all four fields empty. Click [data-test="finish"] (Check payment) and wait up to 30 s
    - expect: [data-test="payment-error-message"] is visible and tells the user which fields are required (names card number, expiration date, CVV and card holder name) and does NOT contain the text "Unknown error". OBSERVED BUG: the button is enabled, POST /payment/check returns 422 and [data-test="payment-error-message"] shows only "Unknown error"; no inline message appears under any field
    - expect: No payment-success-message is shown, button label stays "Check payment"

#### 1.5. Negative: A single missing field (card holder name) is reported by name

**File:** `tests/checkout/credit-card.spec.ts`

**Steps:**
  1. Select credit-card. Fill card number 1111-1111-1111-1111, expiration date 12/2030, CVV 123 and leave [data-test="card_holder_name"] empty. Click Check payment and wait up to 30 s
    - expect: [data-test="payment-error-message"] states that the card holder name is required (mentions "card holder name") and does NOT say "Unknown error". OBSERVED BUG: it shows only "Unknown error" (POST /payment/check returns 422), no inline message under Card Holder Name. The same "Unknown error" was seen when only the card number, expiration date or CVV was empty
    - expect: No payment-success-message is shown, button label stays "Check payment"

#### 1.6. Negative: Invalid card number format is blocked with an inline message

**File:** `tests/checkout/credit-card.spec.ts`

**Steps:**
  1. Select credit-card. Fill expiration date 12/2030, CVV 123, name Test Agent. In [data-test="credit_card_number"] type 1234567890123456 (no hyphens), then press Tab
    - expect: An inline alert directly under the card number field shows exactly "Invalid card number format."
    - expect: [data-test="finish"] becomes disabled
  2. Repeat with card number abcd-abcd-abcd-abcd, then 1111-1111 (too short), then " 1111-1111-1111-1111 " (leading and trailing spaces)
    - expect: Each value shows "Invalid card number format." under the card number field and Check payment is disabled
    - expect: Replacing the value with 1111-1111-1111-1111 removes the message and re-enables Check payment

#### 1.7. Negative: Invalid expiration date formats and past dates are blocked

**File:** `tests/checkout/credit-card.spec.ts`

**Steps:**
  1. Select credit-card. Fill valid card number 1111-1111-1111-1111, CVV 123, name Test Agent. Type 13/2030 in [data-test="expiration_date"] and press Tab. Repeat with 1/30 and then abc
    - expect: For each value an inline alert under Expiration Date shows exactly "Invalid date format. Use MM/YYYY."
    - expect: [data-test="finish"] is disabled
  2. Type the past date 01/2020 in [data-test="expiration_date"] and press Tab
    - expect: An inline alert under Expiration Date shows exactly "Expiration date must be in the future."
    - expect: [data-test="finish"] is disabled

#### 1.8. Negative: Invalid CVV values are blocked with an inline message

**File:** `tests/checkout/credit-card.spec.ts`

**Steps:**
  1. Select credit-card. Fill valid card number 1111-1111-1111-1111, expiration date 12/2030, name Test Agent. Type 12 in [data-test="cvv"] and press Tab. Repeat with 12345 and then abc
    - expect: For each value an inline alert under CVV shows exactly "CVV must be 3 or 4 digits."
    - expect: [data-test="finish"] is disabled
    - expect: The CVV help text "The CVV is a 3-digit or 4-digit number. It's used for added security during card-not-present transactions." remains visible

#### 1.9. Negative: Card holder name containing only spaces is rejected with a clear message

**File:** `tests/checkout/credit-card.spec.ts`

**Steps:**
  1. Select credit-card. Fill card number 1111-1111-1111-1111, expiration date 12/2030, CVV 123 and type three spaces in [data-test="card_holder_name"]. Press Tab, click Check payment and wait up to 30 s
    - expect: A clear message says the card holder name is required/invalid and payment-error-message does NOT show "Unknown error"; no success message appears. OBSERVED BUG: no inline message, the button stays enabled and [data-test="payment-error-message"] shows only "Unknown error" (POST /payment/check returns 422)

#### 1.10. Edge: Expiration date in the current month is accepted

**File:** `tests/checkout/credit-card.spec.ts`

**Steps:**
  1. Select credit-card. Fill card number 1111-1111-1111-1111, expiration date = the current month as MM/YYYY computed at run time (12/2026 when planned), CVV 123, name Test Agent. Press Tab
    - expect: No inline message appears under Expiration Date (the form's own check accepts the current month) and Check payment stays enabled
  2. Click [data-test="finish"] (Check payment) and wait up to 30 s
    - expect: [data-test="payment-success-message"] shows "Payment was successful": a card stays valid until the end of its expiry month, and the form already accepted the date. OBSERVED BUG: [data-test="payment-error-message"] shows only "Unknown error" (the server rejects a date the form accepted, without saying why)

#### 1.11. Edge: Typed values are kept when switching to another method and back

**File:** `tests/checkout/credit-card.spec.ts`

**Steps:**
  1. Select credit-card, fill card number 1111-1111-1111-1111, expiration date 12/2030, CVV 123, name Test Agent. Select gift-card in [data-test="payment-method"]
    - expect: The four credit card inputs are no longer present on the page
  2. Select credit-card again
    - expect: The four credit card inputs reappear with the previously typed values 1111-1111-1111-1111, 12/2030, 123 and Test Agent (observed behaviour)
    - expect: [data-test="finish"] is enabled and still labelled "Check payment" (no check was run yet)

### 2. Bank Transfer

**Seed:** `tests/seed.spec.ts`

#### 2.1. Positive: Bank Transfer form shows the expected fields, placeholders and help text

**File:** `tests/checkout/bank-transfer.spec.ts`

**Steps:**
  1. From the seed state select option value bank-transfer in [data-test="payment-method"]
    - expect: Three text inputs appear: [data-test="bank_name"] (label "Bank Name", placeholder "Bank Name"), [data-test="account_name"] (label "Account Name", placeholder "Account Name"), [data-test="account_number"] (label "Account Number", placeholder "Account Number")
    - expect: All three inputs are empty
    - expect: Help text under the account number: "Please enter your bank account number as it appears on your bank statement. It's a unique series of numbers used to identify your individual account. Avoid including any spaces or hyphens."
    - expect: Bank Name and Account Name have no help text
    - expect: [data-test="finish"] is labelled "Check payment" and is DISABLED (observed: unlike Credit Card, it stays disabled while the fields are empty)
    - expect: No inline alert, no payment-error-message and no payment-success-message is shown

#### 2.2. Positive: Valid bank details are accepted, order is confirmed with an invoice number

**File:** `tests/checkout/bank-transfer.spec.ts`

**Steps:**
  1. Select bank-transfer. Fill [data-test="bank_name"] = Test Bank, [data-test="account_name"] = Test Agent, [data-test="account_number"] = 12345678 and press Tab after each
    - expect: No inline validation message appears
    - expect: [data-test="finish"] becomes enabled
  2. Click [data-test="finish"] (Check payment) and wait up to 30 s
    - expect: [data-test="payment-success-message"] shows exactly "Payment was successful" (POST /payment/check returns 200)
    - expect: No payment-error-message is shown
    - expect: The button [data-test="finish"] label changes from "Check payment" to "Confirm" and is enabled
  3. Click [data-test="finish"] (Confirm) and wait up to 30 s
    - expect: The page shows the text matching /Thanks for your order! Your invoice number is INV-\d+\./ (observed e.g. "Thanks for your order! Your invoice number is INV-2026000018.")
    - expect: The payment form is no longer displayed

#### 2.3. Negative: Empty fields keep Check payment disabled and show inline alerts after blur

**File:** `tests/checkout/bank-transfer.spec.ts`

**Steps:**
  1. Select bank-transfer and leave all three fields untouched
    - expect: [data-test="finish"] is disabled and no inline alert is shown yet
  2. Click into [data-test="bank_name"], [data-test="account_name"] and [data-test="account_number"] in turn, pressing Tab after each and leaving all three empty
    - expect: An inline alert appears under each of the three fields
    - expect: [data-test="finish"] stays disabled, so no payment check or order is possible
  3. Fill bank_name = Test Bank, account_name = Test Agent, account_number = 12345678 (press Tab after each)
    - expect: The inline alerts disappear and [data-test="finish"] becomes enabled

#### 2.4. Negative: Empty-field messages say that the field is required

**File:** `tests/checkout/bank-transfer.spec.ts`

**Steps:**
  1. Select bank-transfer. Click into [data-test="bank_name"], [data-test="account_name"] and [data-test="account_number"] in turn, pressing Tab after each and leaving all three empty
    - expect: Each inline alert says that its field is required: the bank name alert matches /bank name.*required/i, the account name alert matches /account name.*required/i and the account number alert matches /account number.*required/i. OBSERVED BUG: the empty fields get character-rule messages that never say the field is required: "Bank name can only contain letters and spaces.", "Account name can contain letters, numbers, spaces, periods, apostrophes, and hyphens." and "Account number must be numeric."

#### 2.5. Negative: Invalid account numbers are blocked with an inline message

**File:** `tests/checkout/bank-transfer.spec.ts`

**Steps:**
  1. Select bank-transfer. Fill bank_name = Test Bank and account_name = Test Agent. In [data-test="account_number"] type abcdefgh, then press Tab
    - expect: An inline alert shows exactly "Account number must be numeric."
    - expect: [data-test="finish"] is disabled
  2. Repeat with account number 1234-5678, then 12 345 678, then !@#$%^&*, then three spaces
    - expect: Each value shows exactly "Account number must be numeric." and [data-test="finish"] is disabled
    - expect: Replacing the value with 12345678 removes the message and enables Check payment

#### 2.6. Negative: Invalid bank names and account names are blocked with inline messages

**File:** `tests/checkout/bank-transfer.spec.ts`

**Steps:**
  1. Select bank-transfer. Fill account_name = Test Agent and account_number = 12345678. In [data-test="bank_name"] type 12345, press Tab. Repeat with B@nk!!
    - expect: For each value an inline alert shows exactly "Bank name can only contain letters and spaces."
    - expect: [data-test="finish"] is disabled
  2. Fill bank_name = Test Bank. In [data-test="account_name"] type N@me!!, press Tab
    - expect: An inline alert shows exactly "Account name can contain letters, numbers, spaces, periods, apostrophes, and hyphens."
    - expect: [data-test="finish"] is disabled

#### 2.7. Negative: Whitespace-only bank name is rejected with a clear message

**File:** `tests/checkout/bank-transfer.spec.ts`

**Steps:**
  1. Select bank-transfer. Fill bank_name = three spaces, account_name = Test Agent, account_number = 12345678, press Tab after each. Click [data-test="finish"] and wait up to 30 s
    - expect: A message says the bank name is required (text matching /bank name.*required/i, inline or in [data-test="payment-error-message"]) and no message says "Unknown error". OBSERVED BUG: no inline alert, the button is enabled, POST /payment/check returns 422 ("The payment details.bank name field is required.") and [data-test="payment-error-message"] shows only "Unknown error". An account name of only spaces behaves the same way ("The payment details.account name field is required." from the server, "Unknown error" on screen)
    - expect: No payment-success-message is shown and the button label stays "Check payment"

#### 2.8. Edge: Very long numeric account number is accepted and values are kept when switching method

**File:** `tests/checkout/bank-transfer.spec.ts`

**Steps:**
  1. Select bank-transfer. Fill bank_name = Test Bank, account_name = Test Agent, account_number = 123456789012345678901234567890123456789012345678901234567890 (60 digits), press Tab after each
    - expect: No inline alert appears and [data-test="finish"] is enabled (a single digit "1" was also accepted by the form; no minimum or maximum length is enforced)
  2. Select gift-card in [data-test="payment-method"]
    - expect: The three bank inputs are no longer present on the page
  3. Select bank-transfer again
    - expect: The three inputs reappear with the previously typed values Test Bank, Test Agent and the 60-digit account number (observed behaviour)
    - expect: [data-test="finish"] is enabled and labelled "Check payment"
  4. Click [data-test="finish"] and wait up to 30 s
    - expect: [data-test="payment-success-message"] shows "Payment was successful" (POST /payment/check returns 200) and the button label becomes "Confirm"

#### 2.9. Edge: Stale credit card success does not let Bank Transfer be confirmed without a bank check

**File:** `tests/checkout/bank-transfer.spec.ts`

**Steps:**
  1. Select credit-card. Fill credit_card_number = 1111-1111-1111-1111, expiration_date = 12/2030, cvv = 123, card_holder_name = Test Agent. Click [data-test="finish"] and wait up to 30 s until [data-test="payment-success-message"] shows "Payment was successful" and the button label is "Confirm"
    - expect: Success message "Payment was successful" is shown and [data-test="finish"] is labelled "Confirm"
  2. Select bank-transfer in [data-test="payment-method"] and leave bank_name, account_name and account_number empty
    - expect: The three bank inputs are empty
    - expect: Correct behaviour: the old card success message is cleared and the button is labelled "Check payment". OBSERVED BUG: [data-test="payment-success-message"] still shows "Payment was successful" and the button is still labelled "Confirm" (it is disabled while the bank fields are empty, so no order can be placed yet)
  3. Fill bank_name = Test Bank, account_name = Test Agent, account_number = 12345678 (press Tab after each) WITHOUT clicking Check payment, then click [data-test="finish"]
    - expect: Correct behaviour: the bank details must be checked first, the button is labelled "Check payment" and no order is placed by the click. OBSERVED BUG: the button is enabled and labelled "Confirm", and clicking it places the order directly ("Thanks for your order! Your invoice number is INV-<digits>." appears) although the bank details were never checked via POST /payment/check

### 3. Cash on Delivery

**Seed:** `tests/seed.spec.ts`

#### 3.1. Positive: Cash on Delivery shows no extra fields and Check payment is enabled

**File:** `tests/checkout/cash-on-delivery.spec.ts`

**Steps:**
  1. From the seed state select option value cash-on-delivery in [data-test="payment-method"]
    - expect: No additional input fields, help texts or notes appear below the payment method select (no credit_card_number, bank_name or other payment inputs exist on the page)
    - expect: [data-test="finish"] is labelled "Check payment" and is ENABLED immediately (observed: unlike Bank Transfer, no field has to be filled first)
    - expect: No payment-error-message, no payment-success-message and no inline alert is shown

#### 3.2. Positive: Cash on Delivery is accepted and the order is confirmed with an invoice number

**File:** `tests/checkout/cash-on-delivery.spec.ts`

**Steps:**
  1. Select cash-on-delivery in [data-test="payment-method"] and click [data-test="finish"] (Check payment). Wait up to 30 s
    - expect: [data-test="payment-success-message"] shows exactly "Payment was successful"
    - expect: No payment-error-message is shown
    - expect: The button [data-test="finish"] label changes from "Check payment" to "Confirm" and is enabled
  2. Click [data-test="finish"] (Confirm) ONCE and wait up to 30 s
    - expect: The page shows the text matching /Thanks for your order! Your invoice number is INV-\d+\./ (observed e.g. "Thanks for your order! Your invoice number is INV-2026000022."); the text has no data-test attribute
    - expect: The payment form ([data-test="payment-method"] and [data-test="finish"]) is no longer displayed

#### 3.3. Positive: Invoices page lists exactly one Cash on Delivery order after a single Confirm

**File:** `tests/checkout/cash-on-delivery.spec.ts`

**Steps:**
  1. Select cash-on-delivery, click [data-test="finish"] (Check payment), wait up to 30 s for "Payment was successful", click [data-test="finish"] (Confirm) ONCE and note the invoice number from "Thanks for your order! Your invoice number is INV-<digits>."
    - expect: The confirmation text with an invoice number appears
  2. Open https://practicesoftwaretesting.com/account/invoices and wait up to 30 s for a table row to appear
    - expect: The table has the column headers "Invoice Number", "Billing Address", "Invoice Date" and "Total" and an action link "Details" per row (rows and cells have no data-test attributes; only [data-test="page-title"] exists)
    - expect: The table body contains exactly ONE row for this fresh user (observed: one row)
    - expect: The row's Invoice Number equals the number shown in the confirmation text (observed e.g. INV-2026000022), the Billing Address and Invoice Date cells are not empty (the street is generated by the billing step's postcode lookup, so it differs per run), and the Total equals the cart total shown on the Cart step in [data-test="cart-total"] (observed "$14.15" for Combination Pliers)

#### 3.4. Negative: Check payment is disabled while no payment method is selected

**File:** `tests/checkout/cash-on-delivery.spec.ts`

**Steps:**
  1. From the seed state do NOT select any method. Inspect [data-test="payment-method"] and [data-test="finish"]
    - expect: [data-test="payment-method"] shows the disabled placeholder "Choose your payment method"
    - expect: [data-test="finish"] is labelled "Check payment" and is disabled, so no payment check or order can be started
    - expect: No payment-error-message and no payment-success-message is shown
  2. Select cash-on-delivery in [data-test="payment-method"]
    - expect: [data-test="finish"] becomes enabled and keeps the label "Check payment"

#### 3.5. Negative: Stale Credit Card error is cleared when switching to Cash on Delivery, and COD still succeeds with one order

**File:** `tests/checkout/cash-on-delivery.spec.ts`

**Steps:**
  1. Select credit-card, leave all four fields empty, click [data-test="finish"] (Check payment) and wait up to 30 s until [data-test="payment-error-message"] is visible
    - expect: [data-test="payment-error-message"] is visible (observed text: "Unknown error"; see the Credit Card suite for that separate bug)
  2. Select cash-on-delivery in [data-test="payment-method"] WITHOUT clicking anything else
    - expect: The credit card inputs are no longer present
    - expect: Correct behaviour: the old credit card error message is cleared, so no [data-test="payment-error-message"] is shown for Cash on Delivery. OBSERVED BUG: [data-test="payment-error-message"] still shows "Unknown error" while Cash on Delivery is selected (the button is enabled and labelled "Check payment")
  3. Click [data-test="finish"] (Check payment) and wait up to 30 s
    - expect: [data-test="payment-success-message"] shows exactly "Payment was successful" and the button label becomes "Confirm"
    - expect: The payment-error-message is no longer shown (observed: it disappears after the successful check)
  4. Click [data-test="finish"] (Confirm) ONCE, wait up to 30 s for the text "Thanks for your order! Your invoice number is INV-<digits>.", then open https://practicesoftwaretesting.com/account/invoices and wait for a table row
    - expect: The failed Credit Card attempt created no order: the invoices table has exactly ONE row (observed: one row)

#### 3.6. Negative: Double-clicking Confirm creates only one order

**File:** `tests/checkout/cash-on-delivery.spec.ts`

**Steps:**
  1. Select cash-on-delivery, click [data-test="finish"] (Check payment) and wait up to 30 s for "Payment was successful" and the label "Confirm"
    - expect: The button [data-test="finish"] is labelled "Confirm" and is enabled
  2. Perform ONE double-click (dblclick, two clicks within a few milliseconds, no further clicks) on [data-test="finish"] (Confirm) and wait up to 30 s for "Thanks for your order! Your invoice number is INV-<digits>."
    - expect: The confirmation text appears once with one invoice number (observed e.g. INV-2026000021)
  3. Open https://practicesoftwaretesting.com/account/invoices and wait up to 30 s for the table rows to load
    - expect: Correct behaviour: the table has exactly ONE row for this fresh user. OBSERVED BUG: the table has TWO rows with the identical invoice number (INV-2026000021), the same date, the same billing address and the same total $14.15, each with its own Details link (different /account/invoices/<id> URLs), i.e. the double-click placed two orders

#### 3.7. Edge: Switching away from Cash on Delivery after a successful check and back clears the old success state

**File:** `tests/checkout/cash-on-delivery.spec.ts`

**Steps:**
  1. Select cash-on-delivery, click [data-test="finish"] (Check payment) and wait up to 30 s for "Payment was successful" and the label "Confirm"
    - expect: [data-test="payment-success-message"] shows "Payment was successful" and [data-test="finish"] is labelled "Confirm" and enabled
  2. Select gift-card in [data-test="payment-method"]
    - expect: The Gift Card form is shown (do not fill it) and Correct behaviour: the Cash on Delivery success message is cleared and [data-test="finish"] is labelled "Check payment". OBSERVED BUG: [data-test="payment-success-message"] still shows "Payment was successful" and the button is still labelled "Confirm" (it is disabled because the Gift Card fields are empty)
  3. Select cash-on-delivery again without clicking anything else
    - expect: Correct behaviour: the earlier check was discarded, [data-test="finish"] is labelled "Check payment" and no success message is shown. OBSERVED BUG: [data-test="payment-success-message"] still shows "Payment was successful" and [data-test="finish"] is labelled "Confirm" and enabled, so the order can be confirmed without a new check

#### 3.8. Edge: Invoice details page shows Cash on Delivery and the amount matches the cart price

**File:** `tests/checkout/cash-on-delivery.spec.ts`

**Steps:**
  1. Select cash-on-delivery, click [data-test="finish"] (Check payment), wait up to 30 s for "Payment was successful", click [data-test="finish"] (Confirm) ONCE and note the invoice number from the confirmation text
    - expect: The confirmation text "Thanks for your order! Your invoice number is INV-<digits>." appears
  2. Open https://practicesoftwaretesting.com/account/invoices, wait for the table row and click its "Details" link
    - expect: The URL matches /account/invoices/<id> and the page title starts with "Invoice: INV-" followed by the invoice number
  3. Read the invoice details elements
    - expect: [data-test="invoice-number"] equals the invoice number from the confirmation text (observed e.g. INV-2026000021)
    - expect: [data-test="payment-method"] shows exactly "Cash on Delivery"
    - expect: [data-test="total"] shows the same amount as the cart total from the Cart step [data-test="cart-total"] (observed "$ 14.15", with a space after the dollar sign, for a cart total of "$14.15")
    - expect: [data-test="invoice-date"] (format YYYY-MM-DD HH:MM:SS), [data-test="street"], [data-test="postal_code"], [data-test="city"], [data-test="state"] and [data-test="country"] are visible and not empty; a [data-test="download-invoice"] button labelled "Download PDF" exists

#### 3.9. Negative: A rejected order shows an error instead of failing silently

**File:** `tests/checkout/cash-on-delivery.spec.ts`

**Steps:**
  1. Select cash-on-delivery, click [data-test="finish"] (Check payment) and wait up to 30 s for "Payment was successful" and the label "Confirm"
    - expect: [data-test="finish"] is labelled "Confirm" and is enabled
  2. Make the order API reject the order: intercept POST https://api.practicesoftwaretesting.com/invoices in the test (page.route) and answer HTTP 422 with the body the real API returned during seed development for a billing city that did not match the country: {"billing_country":["The billing_country does not match the entered address. The city does not belong to the selected country."]}. Then click [data-test="finish"] (Confirm) once
    - expect: The intercepted order request was sent once
    - expect: An error is shown to the user on the Payment step: [data-test="payment-error-message"] is visible and not empty. OBSERVED BUG: nothing is shown at all; the button stays "Confirm", no message appears and the user gets no feedback (seen with the real API, which answered 422 for a billing city that did not match the selected country)
    - expect: No order confirmation ("Thanks for your order!") is shown

### 4. Buy Now Pay Later

**Seed:** `tests/seed.spec.ts`

#### 4.1. Positive: Buy Now Pay Later shows the monthly installments select and its help text

**File:** `tests/checkout/buy-now-pay-later.spec.ts`

**Steps:**
  1. From the seed state select option value buy-now-pay-later in [data-test="payment-method"]
    - expect: One extra control appears: the select [data-test="monthly_installments"] with label "Monthly Installments" and no other payment inputs (no credit_card_number, bank_name or gift card inputs)
    - expect: Its options (value / label): "" / "Choose your monthly installments" (disabled, selected), 3 / "3 Monthly Installments", 6 / "6 Monthly Installments", 9 / "9 Monthly Installments", 12 / "12 Monthly Installments"
    - expect: Help text below the select: "This option allows you to spread the cost of your purchase over several months."
    - expect: [data-test="finish"] is labelled "Check payment" and is DISABLED while no installment option is chosen
    - expect: No inline alert, no payment-error-message and no payment-success-message is shown, and no amount per installment is displayed anywhere

#### 4.2. Positive: 3 monthly installments are accepted and the order is confirmed with an invoice number

**File:** `tests/checkout/buy-now-pay-later.spec.ts`

**Steps:**
  1. Select buy-now-pay-later in [data-test="payment-method"], then select value 3 in [data-test="monthly_installments"]
    - expect: No inline alert appears and [data-test="finish"] becomes enabled with the label "Check payment"
  2. Click [data-test="finish"] (Check payment) and wait up to 30 s
    - expect: [data-test="payment-success-message"] shows exactly "Payment was successful" (POST /payment/check returns 200)
    - expect: No payment-error-message is shown
    - expect: The button [data-test="finish"] label changes from "Check payment" to "Confirm" and is enabled
  3. Click [data-test="finish"] (Confirm) ONCE and wait up to 30 s
    - expect: The page shows the text matching /Thanks for your order! Your invoice number is INV-\d+\./ (the text has no data-test attribute)
    - expect: The payment form ([data-test="payment-method"] and [data-test="finish"]) is no longer displayed

#### 4.3. Positive: Invoice details show Buy Now Pay Later, the chosen installments and the cart total

**File:** `tests/checkout/buy-now-pay-later.spec.ts`

**Steps:**
  1. On the Cart step note the cart total from [data-test="cart-total"] (observed "$14.15"). Continue to the Payment step, select buy-now-pay-later, select value 6 in [data-test="monthly_installments"], click [data-test="finish"] (Check payment), wait up to 30 s for "Payment was successful", click [data-test="finish"] (Confirm) ONCE and note the invoice number from the confirmation text
    - expect: The confirmation text "Thanks for your order! Your invoice number is INV-<digits>." appears
  2. Open https://practicesoftwaretesting.com/account/invoices, wait up to 30 s for the table row and click its "Details" link
    - expect: The invoices table has exactly one row whose Invoice Number equals the confirmation number
    - expect: The URL matches /account/invoices/<id> and the page title starts with "Invoice: INV-"
  3. Read the invoice details inputs
    - expect: [data-test="invoice-number"] equals the invoice number from the confirmation text
    - expect: [data-test="payment-method"] shows exactly "Buy Now Pay Later"
    - expect: The input with id monthly_installments (under "Payment Information", it has no data-test attribute) has the value 6
    - expect: [data-test="total"] shows the same amount as the cart total from the Cart step (observed "$ 14.15" with a space after the dollar sign, for a cart total of "$14.15"); no amount per installment is shown on the invoice

#### 4.4. Negative: No installment option chosen keeps Check payment disabled and shows an inline alert after blur

**File:** `tests/checkout/buy-now-pay-later.spec.ts`

**Steps:**
  1. Select buy-now-pay-later in [data-test="payment-method"] and do not choose any installment option
    - expect: [data-test="monthly_installments"] shows the disabled placeholder "Choose your monthly installments"
    - expect: [data-test="finish"] is disabled, labelled "Check payment", and no inline alert is shown yet
  2. Focus [data-test="monthly_installments"] and then move the focus away (blur / press Tab) without choosing an option
    - expect: An inline alert under the select shows exactly "Please select the number of monthly installments."
    - expect: [data-test="finish"] stays disabled, so no payment check or order is possible and no payment-error-message appears

#### 4.5. Negative: Choosing an installment option removes the alert and the placeholder cannot be selected again

**File:** `tests/checkout/buy-now-pay-later.spec.ts`

**Steps:**
  1. Select buy-now-pay-later, focus and blur [data-test="monthly_installments"] without a choice so that the alert "Please select the number of monthly installments." is shown
    - expect: The inline alert is visible and [data-test="finish"] is disabled
  2. Select value 12 in [data-test="monthly_installments"]
    - expect: The inline alert disappears and [data-test="finish"] becomes enabled with the label "Check payment"
  3. Inspect the placeholder option "Choose your monthly installments" (value "") of [data-test="monthly_installments"]
    - expect: The placeholder option is disabled, so the choice cannot be reset to empty through the UI; [data-test="finish"] remains enabled

#### 4.6. Edge: The chosen installments are kept when switching to another method and back

**File:** `tests/checkout/buy-now-pay-later.spec.ts`

**Steps:**
  1. Select buy-now-pay-later and select value 12 in [data-test="monthly_installments"]. Then select cash-on-delivery in [data-test="payment-method"]
    - expect: [data-test="monthly_installments"] is no longer present on the page
  2. Select buy-now-pay-later again
    - expect: [data-test="monthly_installments"] is present again with value 12 still selected (observed behaviour)
    - expect: [data-test="finish"] is enabled and labelled "Check payment" (no check was run yet)
  3. Click [data-test="finish"] and wait up to 30 s
    - expect: [data-test="payment-success-message"] shows "Payment was successful" (the POST /payment/check body contains {"payment_method":"buy-now-pay-later","payment_details":{"monthly_installments":"12"}} and returns 200) and the button label becomes "Confirm"

#### 4.7. Edge: Changing the installments after a successful check requires a new check

**File:** `tests/checkout/buy-now-pay-later.spec.ts`

**Steps:**
  1. Select buy-now-pay-later, select value 3 in [data-test="monthly_installments"], click [data-test="finish"] (Check payment) and wait up to 30 s for "Payment was successful" and the label "Confirm"
    - expect: [data-test="payment-success-message"] shows "Payment was successful" and [data-test="finish"] is labelled "Confirm"
  2. Select value 6 in [data-test="monthly_installments"] WITHOUT clicking anything else
    - expect: Correct behaviour: the earlier check is discarded because the checked data changed, [data-test="finish"] is labelled "Check payment" and no success message is shown. OBSERVED BUG: [data-test="payment-success-message"] still shows "Payment was successful" and [data-test="finish"] is still labelled "Confirm" and enabled
  3. Click [data-test="finish"] ONCE and wait up to 30 s
    - expect: Correct behaviour: the click runs a new payment check (POST /payment/check with monthly_installments 6) and no order is placed yet. OBSERVED BUG: no new check is sent, the order is placed directly ("Thanks for your order! Your invoice number is INV-<digits>." appears) and the invoice details input with id monthly_installments shows 6, although only 3 was ever checked

### 5. Gift Card

**Seed:** `tests/seed.spec.ts`

#### 5.1. Positive: Gift Card form shows the expected fields, placeholders and help texts

**File:** `tests/checkout/gift-card.spec.ts`

**Steps:**
  1. From the seed state select option value gift-card in [data-test="payment-method"]
    - expect: Two text inputs appear: [data-test="gift_card_number"] (label "Gift Card Number", placeholder "Gift Card Number", maxlength 16) and [data-test="validation_code"] (label "Validation Code", placeholder "Validation Code", maxlength 4); no credit_card_number, bank_name or monthly_installments control exists
    - expect: Both inputs are empty
    - expect: Help text under the gift card number: "Enter the unique number found on your gift card. This number is usually located on the back of the card and consists of 16 letters and/or digits."
    - expect: Help text under the validation code: "The validation code is a security feature found on your gift card, often located near the gift card number. Enter this 4-character code exactly as it appears on your card."
    - expect: [data-test="finish"] is labelled "Check payment" and is DISABLED while both fields are empty
    - expect: No inline alert, no payment-error-message and no payment-success-message is shown yet

#### 5.2. Positive: Valid gift card is accepted and the order is confirmed with an invoice number

**File:** `tests/checkout/gift-card.spec.ts`

**Steps:**
  1. On the Cart step note the cart total from [data-test="cart-total"]. Continue to the Payment step, select gift-card, fill [data-test="gift_card_number"] = GIFT1234ABCD5678 and [data-test="validation_code"] = 1234, press Tab after each
    - expect: No inline validation message appears
    - expect: [data-test="finish"] becomes enabled and keeps the label "Check payment"
  2. Click [data-test="finish"] (Check payment) and wait up to 30 s
    - expect: [data-test="payment-success-message"] shows exactly "Payment was successful" (POST /payment/check returns 200 with {"message":"Payment was successful"} and the request body contains {"payment_method":"gift-card","payment_details":{"gift_card_number":"GIFT1234ABCD5678","validation_code":"1234"}})
    - expect: No payment-error-message is shown
    - expect: The button [data-test="finish"] label changes from "Check payment" to "Confirm" and is enabled
  3. Click [data-test="finish"] (Confirm) ONCE and wait up to 30 s
    - expect: The page shows the text matching /Thanks for your order! Your invoice number is INV-\d+\./ (observed e.g. "Thanks for your order! Your invoice number is INV-2026000005."); the text has no data-test attribute
    - expect: The payment form ([data-test="payment-method"] and [data-test="finish"]) is no longer displayed

#### 5.3. Positive: Invoice details show Gift Card and the cart total

**File:** `tests/checkout/gift-card.spec.ts`

**Steps:**
  1. On the Cart step note the cart total from [data-test="cart-total"] (observed "$14.15"). Continue to the Payment step, select gift-card, fill gift_card_number = GIFT1234ABCD5678 and validation_code = 1234, click [data-test="finish"] (Check payment), wait up to 30 s for "Payment was successful", click [data-test="finish"] (Confirm) ONCE and note the invoice number from the confirmation text
    - expect: The confirmation text "Thanks for your order! Your invoice number is INV-<digits>." appears
  2. Open https://practicesoftwaretesting.com/account/invoices, wait up to 30 s for the table row and click its "Details" link
    - expect: The invoices table has exactly one row whose Invoice Number equals the confirmation number; its Billing Address and Invoice Date are not empty and its Total equals the cart total from the Cart step (observed "$14.15")
    - expect: The URL matches /account/invoices/<id> and the page title starts with "Invoice: INV-"
  3. Read the invoice details inputs
    - expect: [data-test="invoice-number"] equals the invoice number from the confirmation text
    - expect: [data-test="payment-method"] shows exactly "Gift Card"
    - expect: Under "Payment Information" the inputs with id gift_card_number and id validation_code (no data-test attributes) exist; observed values: GIFT1234ABCD5678 (shown in full, not masked) and 1234
    - expect: [data-test="total"] shows the same amount as the cart total from the Cart step (observed "$ 14.15" with a space after the dollar sign, for a cart total of "$14.15")

#### 5.4. Negative: Empty fields show inline alerts after blur and Check payment stays disabled

**File:** `tests/checkout/gift-card.spec.ts`

**Steps:**
  1. Select gift-card and leave both fields untouched
    - expect: [data-test="finish"] is disabled and no inline alert is shown yet
  2. Click into [data-test="gift_card_number"], press Tab (focus moves to validation_code), press Tab again, leaving both empty
    - expect: An inline alert under the gift card number shows exactly "Please enter a valid gift card number: exactly 16 letters and/or digits."
    - expect: An inline alert under the validation code shows exactly "Please enter a valid validation code: exactly 4 letters and/or digits."
    - expect: The alerts have no data-test attribute
    - expect: [data-test="finish"] stays disabled, so no payment check or order is possible; no payment-error-message appears
  3. Fill gift_card_number = GIFT1234ABCD5678 and press Tab
    - expect: Only the gift card number alert disappears; the validation code alert stays and [data-test="finish"] is still disabled
  4. Fill validation_code = 1234 and press Tab
    - expect: Both alerts are gone and [data-test="finish"] becomes enabled

#### 5.5. Negative: Invalid gift card numbers are blocked with an inline message

**File:** `tests/checkout/gift-card.spec.ts`

**Steps:**
  1. Select gift-card. Fill validation_code = 1234. In [data-test="gift_card_number"] type !@#$%^&*!@#$%^&* (16 symbols), then press Tab
    - expect: An inline alert under the gift card number shows exactly "Please enter a valid gift card number: exactly 16 letters and/or digits."
    - expect: [data-test="finish"] is disabled
  2. Repeat with GIFT1234 (too short, 8 characters), then "GIFT 1234 ABCD 56" (16 characters including spaces), then 16 spaces, then "GIFT1234ABCD567-" (a hyphen as 16th character)
    - expect: Each value shows exactly "Please enter a valid gift card number: exactly 16 letters and/or digits." under the gift card number and [data-test="finish"] is disabled
    - expect: No payment-error-message appears
    - expect: Replacing the value with GIFT1234ABCD5678 removes the alert and enables Check payment

#### 5.6. Negative: Invalid validation codes are blocked with an inline message

**File:** `tests/checkout/gift-card.spec.ts`

**Steps:**
  1. Select gift-card. Fill gift_card_number = GIFT1234ABCD5678. In [data-test="validation_code"] type 12 (too short), then press Tab
    - expect: An inline alert under the validation code shows exactly "Please enter a valid validation code: exactly 4 letters and/or digits."
    - expect: [data-test="finish"] is disabled
  2. Repeat with ab!@ (symbols), then "12 3" (space inside), then four spaces
    - expect: Each value shows exactly "Please enter a valid validation code: exactly 4 letters and/or digits." under the validation code and [data-test="finish"] is disabled
    - expect: The validation code help text "The validation code is a security feature found on your gift card, often located near the gift card number. Enter this 4-character code exactly as it appears on your card." remains visible
    - expect: Replacing the value with 1234 removes the alert and enables Check payment

#### 5.7. Edge: Inputs are limited to 16 and 4 characters and lowercase and letter-only values are accepted

**File:** `tests/checkout/gift-card.spec.ts`

**Steps:**
  1. Select gift-card. Click [data-test="gift_card_number"] and type character by character (keyboard typing, not fill) GIFT1234ABCD56789XYZ (19 characters). Click [data-test="validation_code"] and type 12345 (5 characters). Press Tab
    - expect: The gift card number input value is exactly GIFT1234ABCD5678 (16 characters, the extra characters are ignored)
    - expect: The validation code input value is exactly 1234 (4 characters)
    - expect: No inline alert appears and [data-test="finish"] is enabled
  2. Replace the values with gift_card_number = gift1234abcd5678 (lowercase) and validation_code = ab12 (letters and digits), press Tab, click [data-test="finish"] (Check payment) and wait up to 30 s
    - expect: No inline alert appears
    - expect: [data-test="payment-success-message"] shows exactly "Payment was successful" (POST /payment/check returns 200) and the button label becomes "Confirm"
  3. Type two leading spaces and then gift1234abcd5678 character by character into [data-test="gift_card_number"] (clear it first), press Tab
    - expect: The input keeps only the first 16 characters (two spaces plus gift1234abcd56) and an inline alert "Please enter a valid gift card number: exactly 16 letters and/or digits." appears; [data-test="finish"] is disabled

#### 5.8. Edge: Values are kept when switching method and a changed code does not require a new check

**File:** `tests/checkout/gift-card.spec.ts`

**Steps:**
  1. Select gift-card, fill gift_card_number = GIFT1234ABCD5678 and validation_code = 1234. Select cash-on-delivery in [data-test="payment-method"]
    - expect: The gift_card_number and validation_code inputs are no longer present on the page
  2. Select gift-card again
    - expect: Both inputs reappear with the previously typed values GIFT1234ABCD5678 and 1234 (observed behaviour)
    - expect: [data-test="finish"] is enabled and labelled "Check payment" (no check was run yet); no success or error message is shown
  3. Click [data-test="finish"] (Check payment) and wait up to 30 s for "Payment was successful" and the label "Confirm"
    - expect: [data-test="payment-success-message"] shows "Payment was successful" and [data-test="finish"] is labelled "Confirm"
  4. Change [data-test="validation_code"] to 9999 WITHOUT clicking anything else
    - expect: Correct behaviour: the earlier check is discarded because the checked data changed, [data-test="finish"] is labelled "Check payment" and no success message is shown. OBSERVED BUG: [data-test="payment-success-message"] still shows "Payment was successful" and [data-test="finish"] is still labelled "Confirm" and enabled, so an order could be confirmed with a code (9999) that was never checked
