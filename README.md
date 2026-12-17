# Playwright agentic payments

End-to-end tests for the **Payment step of the checkout** in the Toolshop demo shop
([practicesoftwaretesting.com](https://practicesoftwaretesting.com)), covering all five payment
methods: Credit Card, Bank Transfer, Cash on Delivery, Buy Now Pay Later and Gift Card.

The project's goal is to show an agentic test pipeline end to end. Starting from a single seed test, the
Playwright Test Agents (planner, generator, healer), run from Claude Code, wrote the test plan and the tests,
then ran and healed them. Each agent's output was checked (diffs, early runs and a final full run) before the
next stage started, and these rules applied throughout:

- A test may be fixed for locators and timing only. An assertion is never weakened or deleted to make a test pass.
- When the app itself is wrong, the test keeps asserting the correct behaviour, is marked `test.fail()`
  with a `// BUG:` comment, and the bug is listed in [BUGS.md](BUGS.md).
- No passwords or secrets are stored anywhere: each test registers its own throwaway account.
- No load or security testing against the public site.

## Architecture

```mermaid
flowchart LR
    seed["Seed<br/>tests/seed.spec.ts"] --> planner["Planner agent<br/>specs/payment-checkout-plan.md"]
    planner --> generator["Generator agent<br/>tests/checkout/*.spec.ts"]
    generator --> healer["Healer agent<br/>locator and timing fixes,<br/>app bugs marked test.fail()"]
    healer --> ci["GitHub Actions<br/>local Toolshop in Docker,<br/>Chromium, 3 shards x 2 workers"]
```

1. **Seed:** [tests/seed.spec.ts](tests/seed.spec.ts), with the shared steps in
   [tests/support/checkout-flow.ts](tests/support/checkout-flow.ts).
   - Registers a fresh throwaway user through the API (`POST /users/register`). The email and password
     are generated at run time and never written anywhere.
   - Logs in through the UI and adds the first product that is not "Out of stock" to the cart.
   - Walks Cart → Sign in → Billing address, filling any empty required field, and stops on the
     Payment step with the payment method dropdown visible.

   The billing address comes from the app's own postcode lookup for country `IN`, because the order API
   rejects an address that does not belong to the country.
2. **Planner** (`playwright-test-planner`): started from the seed and explored the five payment methods one
   at a time: fields, help texts, empty-field and invalid-value messages, the success message and the placed
   order. It saved [specs/payment-checkout-plan.md](specs/payment-checkout-plan.md) after each method,
   44 scenarios in all, with Positive, Negative and Edge cases for every method. The expected results
   describe correct behaviour; where the app behaved differently, the plan notes "OBSERVED BUG".
3. **Generator** (`playwright-test-generator`): worked through the scenarios in a live browser to find and
   check the locators, then wrote the tests, one file per payment method in [tests/checkout/](tests/checkout/). Each test
   reaches the Payment step through `openPaymentStep()` in `beforeEach`, which runs the same steps as the seed.
4. **Healer** (`playwright-test-healer`): ran each file and fixed locators and timing only. A test that fails
   because the app is wrong keeps every assertion and is marked `test.fail()` with a `// BUG:` comment.
5. **CI:** [.github/workflows/playwright.yml](.github/workflows/playwright.yml) runs on every push and pull
   request to `main`, against a private copy of Toolshop started inside the runner (see
   [Why CI uses a local Toolshop](#why-ci-uses-a-local-toolshop)): Chromium only, 3 parallel shards with
   2 workers each, and 2 retries. Each shard uploads its HTML report as an artifact.

The agents are defined in [.claude/agents/](.claude/agents/) and drive the browser through the Playwright Test MCP
server in [.mcp.json](.mcp.json) (`npx playwright run-test-mcp-server`). That server has a single browser
context, so the agents run one at a time.

## How to run

You need Node.js (LTS) and internet access to practicesoftwaretesting.com. No account, `.env` file or secret
is needed: every test registers its own throwaway user.

```bash
npm ci
npx playwright install chromium          # on Linux: npx playwright install --with-deps chromium

# the seed: logs in and stops on the Payment step
npx playwright test tests/seed.spec.ts --project=chromium

# all payment tests (2 workers are gentle on the shared demo site)
npx playwright test tests/checkout --project=chromium --workers=2

# one payment method
npx playwright test tests/checkout/gift-card.spec.ts --project=chromium

# open the last HTML report
npx playwright show-report
```

Good to know:

- The tests use the live public demo site, which is shared, slow at times and resets its data now and then.
  Timeouts are generous: 3 minutes per test and 30 seconds per assertion.
- With many parallel workers the site sometimes fails during setup (registration HTTP 500, "Login failed").
  Use `--workers=2` locally. On CI a failed test is retried twice.
- `BASE_URL` (the shop) and `API_URL` (its REST API) choose which Toolshop the tests use. They default to
  the public site, `https://practicesoftwaretesting.com` and `https://api.practicesoftwaretesting.com`.
  Set both together, e.g. for a Toolshop you started with Docker:
  `BASE_URL=http://localhost:4200 API_URL=http://localhost:8091 npx playwright test --project=chromium`.
  With `CI` set, the run uses 1 worker against the public site and 2 against any other copy.
- Some tests place real orders, always on their own throwaway account.
- A test marked `test.fail()` shows a known app bug and counts as passed while the bug exists. If it reports
  "Expected to fail, but passed", the bug has been fixed: remove its `test.fail()` line.
- Firefox and WebKit projects are still configured for local runs, but the suite was healed on Chromium only.

## Why CI uses a local Toolshop

The public site is behind Cloudflare bot protection. Requests from GitHub-hosted runners get a
"Performing security verification" page instead of the shop, so the login never completes and every test
fails in setup, while the same tests pass from a normal machine.

So each CI shard starts its own Toolshop inside the runner and tests that instead:

1. Clones [testsmith-io/practice-software-testing](https://github.com/testsmith-io/practice-software-testing)
   at a pinned commit (`TOOLSHOP_COMMIT` in the workflow; bump it on purpose to test a newer Toolshop).
2. Starts it as its README says, with `SPRINT=sprint5` (the version the public site runs):
   `docker compose -f docker-compose.yml up -d`, then waits for the PHP dependencies (the compose file's
   `composer` service) and for the database.
3. Creates and seeds the database: `php artisan migrate:fresh --seed --force` in the `laravel-api` container.
4. Waits until the API (`http://localhost:8091/status`) and the UI (`http://localhost:4200`) both answer.
5. Runs its shard with `BASE_URL=http://localhost:4200` and `API_URL=http://localhost:8091`.

The private copy is not shared with anyone, so each shard runs 2 workers. If a step fails, the container
logs are printed in the job. Setup takes several minutes, mostly building the containers and compiling the
Angular UI.

The local copy is built from the Toolshop source at the pinned commit, while the public site runs a released build, so the two can
differ slightly. A `test.fail()` test that reports "Expected to fail, but passed" on CI only means the bug
is fixed in the newer source. Check it against the public site before removing the mark.

## Folder structure

```text
.claude/agents/                  planner, generator and healer agent definitions
.github/workflows/playwright.yml CI workflow: starts a local Toolshop, then runs 3 shards
.mcp.json                        Playwright Test MCP server the agents use
specs/payment-checkout-plan.md   test plan written by the planner (Positive / Negative / Edge per method)
tests/seed.spec.ts               seed: logs in and stops on the Payment step
tests/support/checkout-flow.ts   shared steps: API registration, UI login, cart, checkout wizard
tests/checkout/                  generated tests, one file per payment method
BUGS.md                          app bugs found, with the tests that show them
playwright.config.ts             BASE_URL, timeouts, data-test ids, CI settings
```

## Test coverage

| Payment method | Spec file | Tests | Positive | Negative | Edge | Marked `test.fail()` (app bug) |
|---|---|---:|---:|---:|---:|---:|
| Credit Card | [credit-card.spec.ts](tests/checkout/credit-card.spec.ts) | 11 | 3 | 6 | 2 | 4 |
| Bank Transfer | [bank-transfer.spec.ts](tests/checkout/bank-transfer.spec.ts) | 9 | 2 | 5 | 2 | 3 |
| Cash on Delivery | [cash-on-delivery.spec.ts](tests/checkout/cash-on-delivery.spec.ts) | 9 | 3 | 4 | 2 | 4 |
| Buy Now Pay Later | [buy-now-pay-later.spec.ts](tests/checkout/buy-now-pay-later.spec.ts) | 7 | 3 | 2 | 2 | 1 |
| Gift Card | [gift-card.spec.ts](tests/checkout/gift-card.spec.ts) | 8 | 3 | 3 | 2 | 1 |
| **Total** | | **44** | **14** | **20** | **10** | **13** |

The seed adds one more test, 45 in all. For every payment method the tests check:

- **The form:** the fields, labels, placeholders and help texts the method shows, and when **Check payment** is enabled.
- **Validation:** inline messages for empty and invalid values, and the message after a failed payment check.
- **The order:** **Check payment** → **Confirm** → "Thanks for your order! Your invoice number is INV-…", then the
  order in **My invoices** and on its details page (payment method, amount, method-specific details).
- **Edge cases:** boundary values (4-digit CVV, an expiry in the current month, a 60-digit account number,
  maximum input lengths), switching between methods (typed values, leftover success or error state),
  a double-click on **Confirm**, and an order the API rejects.

Last full run (Chromium, 2026-12-16): **44 passed** in 4.5 minutes. 31 tests pass outright; the other 13 are
expected failures (`test.fail()`), each failing at its `// BUG:` assertion.

## Bugs found

The tests found 8 bugs in the Payment step. [BUGS.md](BUGS.md) has the steps, the expected and actual
behaviour, and the tests that show each one, plus observations that have no failing test.

| # | Severity | Bug |
|---|---|---|
| 1 | High | An old "Payment was successful" lets an order be confirmed with payment data that was never checked |
| 2 | High | Double-clicking **Confirm** places two orders |
| 3 | High | A rejected order fails silently: no message, no confirmation |
| 4 | Medium | Credit Card: empty fields give only "Unknown error" |
| 5 | Medium | Names made only of spaces pass the form and end in "Unknown error" |
| 6 | Medium | Credit Card: an expiration date in the current month is refused |
| 7 | Low | Bank Transfer: empty-field messages never say the field is required |
| 8 | Low | An old error message stays after switching to another payment method |
