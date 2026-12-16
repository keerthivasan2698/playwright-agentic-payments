# Toolshop Checkout and Payment Test Plan

## Application Overview

Test plan for Cart -> Sign in -> Billing address -> Payment on https://practicesoftwaretesting.com. VERIFICATION STATUS: Only the guest cart (single item, qty 1, line total = unit price, 4-step header CART/SIGN IN/BILLING ADDRESS/PAYMENT, Continue Shopping and Proceed to checkout buttons) and the login page were observed live. The login page did not display demo credentials, and attempts with the commonly published demo account failed with "Invalid email or password", so the signed-in steps (billing, payment forms) were NOT explored live. Expected results for those steps are based on known Toolshop behaviour and are marked [VERIFY]. Assumption: all scenarios start from a fresh browser state with a valid demo customer login supplied by the team (do not register new accounts).

## Test Scenarios

### 1. Cart quantity and totals

**Seed:** `tests/seed.spec.ts`

#### 1.1. Single item line total and cart total

**File:** `tests/checkout/cart-totals.spec.ts`

**Steps:**
  1. Open a product (e.g. Combination Pliers) and click Add to cart, then open /checkout
    - expect: Cart step shows 1 row, quantity 1, price $14.15, line total $14.15, cart total $14.15

#### 1.2. Increase quantity updates line and cart total

**File:** `tests/checkout/cart-totals.spec.ts`

**Steps:**
  1. Change quantity input to 3 and blur/press Enter
    - expect: Line total = 3 x unit price
    - expect: Cart total equals line total
    - expect: Header cart badge shows 3 [VERIFY]

#### 1.3. Multiple products sum correctly

**File:** `tests/checkout/cart-totals.spec.ts`

**Steps:**
  1. Add two different products with different quantities
    - expect: Each line total = qty x price
    - expect: Cart total = sum of line totals

#### 1.4. Remove one item

**File:** `tests/checkout/cart-totals.spec.ts`

**Steps:**
  1. Click the remove (x) icon on one row
    - expect: Row disappears
    - expect: Cart total recalculated
    - expect: Other rows unchanged

#### 1.5. Remove last item gives empty cart

**File:** `tests/checkout/cart-totals.spec.ts`

**Steps:**
  1. Remove the only item
    - expect: Empty cart message shown and Proceed to checkout not available [VERIFY]

#### 1.6. Quantity edge values: 0, negative, non-numeric, very large

**File:** `tests/checkout/cart-totals.spec.ts`

**Steps:**
  1. Enter 0, -1, abc, 999999 in quantity field one by one
    - expect: Invalid values are rejected, reset, or item removed; total never negative or NaN [VERIFY exact behaviour]

#### 1.7. Cart persists after reload

**File:** `tests/checkout/cart-totals.spec.ts`

**Steps:**
  1. Reload /checkout
    - expect: Items and quantities preserved

### 2. Sign in and billing address

**Seed:** `tests/seed.spec.ts`

#### 2.1. Proceed to checkout as guest requires sign in

**File:** `tests/checkout/signin-billing.spec.ts`

**Steps:**
  1. With an item in cart click Proceed to checkout
    - expect: Step 2 SIGN IN shows login form (email, password, Login button)

#### 2.2. Invalid login rejected

**File:** `tests/checkout/signin-billing.spec.ts`

**Steps:**
  1. Submit wrong password; then empty fields
    - expect: Wrong password shows "Invalid email or password" (verified)
    - expect: Empty fields show required validation [VERIFY]

#### 2.3. Valid demo customer login continues to billing

**File:** `tests/checkout/signin-billing.spec.ts`

**Steps:**
  1. Login with demo customer credentials supplied by the team, then Proceed to checkout
    - expect: Logged in message, Billing address step shown with prefilled/empty fields: street, city, state, country, postal code

#### 2.4. Billing address required fields

**File:** `tests/checkout/signin-billing.spec.ts`

**Steps:**
  1. Clear all billing fields and click Proceed to checkout
    - expect: Required validation errors per field; cannot advance [VERIFY messages]

#### 2.5. Billing address valid data advances to Payment

**File:** `tests/checkout/signin-billing.spec.ts`

**Steps:**
  1. Fill street, city, state, country, postal code with valid values and continue
    - expect: Payment step shown with Payment Method dropdown

### 3. Bank Transfer

**Seed:** `tests/seed.spec.ts`

#### 3.1. Positive: valid bank transfer

**File:** `tests/checkout/payment-bank-transfer.spec.ts`

**Steps:**
  1. Select Bank Transfer; fill Bank Name, Account Name, Account Number with valid values (e.g. Test Bank, Jane Doe, 12345678); click Confirm
    - expect: Payment was successful message shown [VERIFY]
    - expect: Confirm leads to order confirmation with invoice number

#### 3.2. Negative: all fields empty

**File:** `tests/checkout/payment-bank-transfer.spec.ts`

**Steps:**
  1. Select Bank Transfer, leave fields empty, click Confirm
    - expect: Required errors on Bank Name, Account Name, Account Number [VERIFY text]
    - expect: No order created

#### 3.3. Negative: invalid account number format

**File:** `tests/checkout/payment-bank-transfer.spec.ts`

**Steps:**
  1. Enter letters/symbols in Account Number
    - expect: Validation error shown, e.g. only digits allowed [VERIFY]

#### 3.4. Edge: boundary lengths and special characters

**File:** `tests/checkout/payment-bank-transfer.spec.ts`

**Steps:**
  1. Use 1 char, very long (255+) strings, whitespace-only, unicode in names
    - expect: Whitespace-only rejected; long input handled without crash

#### 3.5. Edge: switch method away and back

**File:** `tests/checkout/payment-bank-transfer.spec.ts`

**Steps:**
  1. Fill bank fields, switch to Cash on Delivery, switch back
    - expect: Fields cleared or retained consistently; no stale validation errors

### 4. Cash on Delivery

**Seed:** `tests/seed.spec.ts`

#### 4.1. Positive: COD order

**File:** `tests/checkout/payment-cod.spec.ts`

**Steps:**
  1. Select Cash on Delivery and click Confirm
    - expect: No extra fields required
    - expect: Payment was successful message and order confirmation [VERIFY]

#### 4.2. Negative: no payment method selected

**File:** `tests/checkout/payment-cod.spec.ts`

**Steps:**
  1. Leave Payment Method on placeholder and click Confirm
    - expect: Confirm disabled or required error on Payment Method [VERIFY]

#### 4.3. Edge: double click Confirm

**File:** `tests/checkout/payment-cod.spec.ts`

**Steps:**
  1. Double-click Confirm quickly
    - expect: Only one order created

#### 4.4. Edge: switch from card form to COD

**File:** `tests/checkout/payment-cod.spec.ts`

**Steps:**
  1. Select Credit Card with invalid data, switch to COD, Confirm
    - expect: Card validation does not block COD

### 5. Credit Card

**Seed:** `tests/seed.spec.ts`

#### 5.1. Positive: valid credit card

**File:** `tests/checkout/payment-credit-card.spec.ts`

**Steps:**
  1. Select Credit Card; fill Credit Card Number (e.g. 1234-5678-9012-3456), Expiration Date (future MM/YYYY), CVV (3 digits), Card Holder Name; Confirm
    - expect: Payment was successful message [VERIFY]

#### 5.2. Negative: empty fields

**File:** `tests/checkout/payment-credit-card.spec.ts`

**Steps:**
  1. Select Credit Card and Confirm with all fields empty
    - expect: Required errors on card number, expiration date, CVV, card holder name [VERIFY text]

#### 5.3. Negative: invalid card number format

**File:** `tests/checkout/payment-credit-card.spec.ts`

**Steps:**
  1. Enter letters or too few digits in card number
    - expect: Invalid format error [VERIFY]

#### 5.4. Negative: expired date and invalid date format

**File:** `tests/checkout/payment-credit-card.spec.ts`

**Steps:**
  1. Enter past date (01/2020), then 13/2030, then abc
    - expect: Each rejected with expiry/format error [VERIFY]

#### 5.5. Negative: invalid CVV

**File:** `tests/checkout/payment-credit-card.spec.ts`

**Steps:**
  1. Enter 12, 12345, abc as CVV
    - expect: Rejected; CVV must be 3 (or 4) digits [VERIFY]

#### 5.6. Edge: boundary - expiry this month and next month

**File:** `tests/checkout/payment-credit-card.spec.ts`

**Steps:**
  1. Use current month/year then next month
    - expect: Current month behaviour documented; next month accepted

#### 5.7. Edge: switch methods keeps state consistent

**File:** `tests/checkout/payment-credit-card.spec.ts`

**Steps:**
  1. Fill card, switch to Gift Card and back
    - expect: No leaked fields between forms

### 6. Buy Now Pay Later

**Seed:** `tests/seed.spec.ts`

#### 6.1. Positive: valid installment plan

**File:** `tests/checkout/payment-bnpl.spec.ts`

**Steps:**
  1. Select Buy Now Pay Later; choose Monthly Installments (e.g. 3, 6, 9, 12) option
    - expect: Payment was successful message [VERIFY]

#### 6.2. Negative: no installment selected

**File:** `tests/checkout/payment-bnpl.spec.ts`

**Steps:**
  1. Select method, leave installments on placeholder, Confirm
    - expect: Required validation error [VERIFY]

#### 6.3. Edge: each installment option and switching away

**File:** `tests/checkout/payment-bnpl.spec.ts`

**Steps:**
  1. Iterate options, then switch to Bank Transfer and back
    - expect: All options accepted; selection state consistent

### 7. Gift Card

**Seed:** `tests/seed.spec.ts`

#### 7.1. Positive: valid gift card

**File:** `tests/checkout/payment-gift-card.spec.ts`

**Steps:**
  1. Select Gift Card; fill Gift Card Number and Validation Code with valid values; Confirm
    - expect: Payment was successful message [VERIFY]

#### 7.2. Negative: empty fields

**File:** `tests/checkout/payment-gift-card.spec.ts`

**Steps:**
  1. Select Gift Card and Confirm with empty fields
    - expect: Required errors on Gift Card Number and Validation Code [VERIFY text]

#### 7.3. Negative: wrong card number or validation code

**File:** `tests/checkout/payment-gift-card.spec.ts`

**Steps:**
  1. Enter non-existent number/code and special characters
    - expect: Invalid/rejected message, no order [VERIFY]

#### 7.4. Edge: long values, spaces, switching methods

**File:** `tests/checkout/payment-gift-card.spec.ts`

**Steps:**
  1. Enter very long and whitespace-padded values; switch to Credit Card and back
    - expect: Handled gracefully; no stale state
