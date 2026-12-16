# Bugs found in the Toolshop checkout (Payment step)

Found on 2026-12-16 while planning and running the payment tests against the public demo
([practicesoftwaretesting.com](https://practicesoftwaretesting.com), Toolshop v5.0) in Chromium.

Every bug below has at least one test that asserts the **correct** behaviour. Those tests are kept
and marked `test.fail()` with a `// BUG:` comment, so the suite stays green while the bug exists.
When a bug is fixed, its test fails with "Expected to fail, but passed": remove the `test.fail()` line then.

| # | Severity | Bug | Tests (marked `test.fail()`) |
|---|---|---|---|
| 1 | High | An old "Payment was successful" lets an order be confirmed with payment data that was never checked | 4 |
| 2 | High | Double-clicking Confirm places two orders | 1 |
| 3 | High | A rejected order fails silently | 1 |
| 4 | Medium | Credit Card: empty fields give only "Unknown error" | 2 |
| 5 | Medium | Names made only of spaces pass the form and end in "Unknown error" | 2 |
| 6 | Medium | Credit Card: an expiration date in the current month is refused | 1 |
| 7 | Low | Bank Transfer: empty-field messages never say the field is required | 1 |
| 8 | Low | An old error message stays after switching to another payment method | 1 |

13 tests are marked `test.fail()` for these 8 bugs. In the last full run (Chromium, 2026-12-16) each of them
failed exactly at its `// BUG:` assertion, and the other 31 tests passed.

## 1. An old "Payment was successful" lets an order be confirmed with unchecked payment data

**Severity:** High. Orders can be placed with payment details the payment check never saw.

**Steps:** on the Payment step, run a successful **Check payment** (the button turns into **Confirm**).
Then change the payment method, or change a payment detail.

**Expected:** the earlier check is discarded: the success message disappears and the button goes back
to **Check payment**, so the new data must be checked before an order can be placed.

**Actual:** "Payment was successful" stays on screen and the button stays **Confirm**. Clicking it places the
order straight away, without a new check:

- Credit Card checked, then **Bank Transfer** selected: the order is placed as Bank Transfer although no bank details were ever checked.
- Cash on Delivery checked, then Gift Card, then Cash on Delivery again: Confirm is offered again without a new check.
- Buy Now Pay Later checked with 3 installments, then 6 selected: the order is placed and the invoice shows 6 installments, which were never checked.
- Gift Card checked, then the validation code changed to 9999: the button stays **Confirm**.

**Tests:**
- `bank-transfer.spec.ts` › Edge: Stale credit card success does not let Bank Transfer be confirmed without a bank check
- `cash-on-delivery.spec.ts` › Edge: Switching away from Cash on Delivery after a successful check and back clears the old success state
- `buy-now-pay-later.spec.ts` › Edge: Changing the installments after a successful check requires a new check
- `gift-card.spec.ts` › Edge: Values are kept when switching method and a changed code does not require a new check

## 2. Double-clicking Confirm places two orders

**Severity:** High. The customer is charged twice.

**Steps:** Cash on Delivery, **Check payment**, then double-click **Confirm**. Open **My invoices**.

**Expected:** exactly one order.

**Actual:** two orders. While planning, the invoices list showed two rows with the same invoice number,
date, billing address and total, each with its own details page.

**Test:** `cash-on-delivery.spec.ts` › Negative: Double-clicking Confirm creates only one order

## 3. A rejected order fails silently

**Severity:** High. The customer believes the order went through.

**Steps:** confirm an order that the order API rejects. The real API does this with HTTP 422
("The billing_country does not match the entered address. The city does not belong to the selected country.")
when the billing address does not belong to the selected country.

**Expected:** an error message tells the customer that the order was not placed and why.

**Actual:** nothing happens on screen: no message, no confirmation, the button stays **Confirm**.

**Test:** `cash-on-delivery.spec.ts` › Negative: A rejected order shows an error instead of failing silently
(the test makes the order API return that 422 with `page.route`, so no real order is placed)

## 4. Credit Card: empty fields give only "Unknown error"

**Severity:** Medium.

**Steps:** select Credit Card, leave all four fields empty (or only the card holder name), click **Check payment**.

**Expected:** **Check payment** stays disabled, or the message names the missing fields, as the other payment methods do.

**Actual:** the button is enabled, the server answers HTTP 422, and the page shows only "Unknown error".

**Tests:**
- `credit-card.spec.ts` › Negative: Empty form shows a clear message instead of 'Unknown error'
- `credit-card.spec.ts` › Negative: A single missing field (card holder name) is reported by name

## 5. Names made only of spaces pass the form and end in "Unknown error"

**Severity:** Medium.

**Steps:** enter three spaces as the Credit Card **card holder name**, or as the Bank Transfer **bank name**,
fill the other fields with valid values, click **Check payment**.

**Expected:** an inline message says the name is required, and **Check payment** stays disabled.

**Actual:** no inline message, the button is enabled, the server answers HTTP 422 and the page shows only "Unknown error".

**Tests:**
- `credit-card.spec.ts` › Negative: Card holder name containing only spaces is rejected with a clear message
- `bank-transfer.spec.ts` › Negative: Whitespace-only bank name is rejected with a clear message

## 6. Credit Card: an expiration date in the current month is refused

**Severity:** Medium. A card is valid until the end of its expiration month.

**Steps:** enter a valid card with the current month as the expiration date (MM/YYYY), click **Check payment**.

**Expected:** "Payment was successful".

**Actual:** the form accepts the date (no inline message), but the check fails with "Unknown error".

**Test:** `credit-card.spec.ts` › Edge: Expiration date in the current month is accepted

## 7. Bank Transfer: empty-field messages never say the field is required

**Severity:** Low.

**Steps:** select Bank Transfer, click into each field and leave it empty.

**Expected:** a message that the field is required.

**Actual:** the messages describe character rules instead: "Bank name can only contain letters and spaces.",
"Account name can contain letters, numbers, spaces, periods, apostrophes, and hyphens.",
"Account number must be numeric."

**Test:** `bank-transfer.spec.ts` › Negative: Empty-field messages say that the field is required

## 8. An old error message stays after switching to another payment method

**Severity:** Low.

**Steps:** select Credit Card with empty fields, click **Check payment** ("Unknown error"), then select Cash on Delivery.

**Expected:** the Credit Card error disappears.

**Actual:** "Unknown error" stays visible while Cash on Delivery is selected (the Cash on Delivery order itself works).

**Test:** `cash-on-delivery.spec.ts` › Negative: Stale Credit Card error is cleared when switching to Cash on Delivery, and COD still succeeds with one order

## Observations (no failing test)

- **Country names are accepted at registration.** `POST /users/register` accepts `"country": "India"`, but the
  Country field on the Billing step works with ISO codes (`IN`). Such a user sees an empty, required Country field
  that still lets them continue, and their order can then be rejected (see bug 3). The tests register with `IN`.
- **Gift card data is not masked.** The invoice details page shows the full gift card number and validation code.
- **No length limit on the bank account number.** Any length of digits is accepted (60 digits were tried).
- **Two formats for the total.** The cart shows "$14.15", the invoice details page "$ 14.15".
- **The shared demo site struggles with parallel sessions.** With 8 parallel workers, tests sometimes failed
  during setup, before any payment step: registration answered HTTP 500 "Something went wrong", the login page
  said "Login failed", or add to cart did not update the cart. Every such test passed when run again. This is why
  CI runs with 1 worker and 2 retries, and why local runs are best done with `--workers=2`.
