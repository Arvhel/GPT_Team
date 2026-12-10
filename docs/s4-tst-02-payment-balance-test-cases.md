# Sprint 4 — S4-TST-02 Payment Recording and Balance Test Cases

## Objective

Verify recording payments against sales transactions, payment validation and transaction linkage, payment history, and payment-status and outstanding-balance calculations. These cases are based on the current implementation; source inspection is not a runtime test pass.

## Scope and References

- Sales list and payment totals: `/sales`
- Transaction balance, payment entry, and payment history: `/sales/{sale-id}`
- Customer transaction balance summary: `/customers/{customer-id}` (visible to users who can manage sales)
- Payment form and confirmation dialog: [payment form](../app/sales/%5Bid%5D/RecordSalePaymentForm.tsx)
- Transaction details and payment history display: [sale details](../app/sales/%5Bid%5D/page.tsx)
- Payment recording, balance aggregation, and customer balances: [sales actions](../app/actions/sales.ts)
- Sales authorization: [sales access checks](../utils/supabase/sales-access.ts)
- Payment types: [database types](../utils/supabase/database.types.ts)
- Payment date and database validation: [payment-date migration](../supabase/migration/20261210040000_sale_payment_date.sql); initial payment table and RPC: [sales migration](../supabase/migration/sales_management.sql)
- Related transaction setup: [S4-TST-01 sales transaction cases](./s4-tst-01-sales-transactions-test-cases.md)

The payment-date migration must be applied in the test environment. It adds `sale_payments.payment_date` and updates the `record_sale_payment` RPC signature and validation.

## Test Data and Setup

Use an isolated test database and disposable sales/payment records. Do not execute payment mutations against production or shared live data.

| Fixture | Suggested test data | Notes |
|---|---|---|
| Sales-manager account | Authenticated account accepted by `is_sales_manager()` | Use an account authorized to manage sales. |
| Sale A | Sale total `$100.00`, active status, no payments | Use for amount validation, partial-payment, overpayment, and status transitions. |
| Sale B | Sale total `$150.25`, active status, no payments | Use as a second transaction to confirm payment linkage and independent balances. |
| Sale C | Sale total `$0.00` only if a zero-total sale can be validly created; otherwise use a normal sale with no payment rows | Confirm no-payment behavior without assuming zero-value sales can be created. |
| Existing payments | Known payment amounts, dates, methods, and `created_at` timestamps | Use for payment-history order and exact aggregate comparisons. |
| Sale status fixtures | A cancelled and a deleted sale with an outstanding balance | Confirm restricted payment behavior if those lifecycle states are in scope. |
| Evidence | Sanitized transaction IDs, environment/build, and screenshots or database verification | Do not include real customer or payment information in evidence. |

## Calculation and Validation Rules to Verify

- The payment form is on `/sales/{sale-id}`. It accepts `amount` in USD, `payment_date`, and `payment_method`. Its date defaults to the current UTC date; the form offers Cash, Bank transfer, Credit card, PayPal, and Stripe.
- The form requires an amount of at least `$0.01`, at most the current outstanding balance, and a step of `$0.01`; it requires a date and method. The form opens a “Confirm payment” dialog before submission. Cancel must leave saved data unchanged.
- Server-side validation is authoritative: amount must be greater than zero, no more than `$9,999,999,999.99`, and have no more than two decimal places; date must be a real `YYYY-MM-DD` calendar date; method must be one of the five supported values. There is no future-payment-date restriction in the current validation.
- The database RPC locks the sale row, sums existing payments, and rejects an amount greater than `max(total_amount - total payments, 0)`. Cancelled and deleted sales cannot receive payments.
- Amounts are converted to integer cents for aggregation. `outstanding_balance = max(total_amount - amount_paid, 0)`. Payment status is `Unpaid` when amount paid is zero, `Partially paid` when amount paid is positive and a balance remains, and `Paid` when outstanding balance is zero.
- Payment totals and payment status are shown on the sales list and transaction detail. Customer balance totals include transactions other than those with sale status `deleted`; the per-sale outstanding amount is capped at zero.
- Payment history shows Payment date, Recorded at, Method, and Amount. Rows are ordered by `created_at` descending (most recently recorded first), not by payment date. With no payments it shows `No payments have been recorded for this transaction.`
- Success redirects to the transaction detail with `Payment recorded successfully. The balance has been updated.` Server validation errors show `Enter a valid payment amount, date, and method.` Overpayment shows `The payment is greater than the outstanding balance. Refresh and try again.` The form's client-side overpayment message is `Payment cannot exceed the outstanding balance.` Invalid date feedback is `Enter a valid payment date.` Browser-native constraint-validation text can vary by browser.

## Test Cases

Leave Actual Result empty until the test has been executed. For database/RPC checks, use an approved controlled test harness and verify that rejected requests create no payment row and do not change balances.

| ID | Feature / Test Case | Preconditions | Test Steps | Expected Results | Actual Result |
|---|---|---|---|---|---|
| S4-PAY-001 | Open transaction balance and payment form | Authenticated sales manager; active Sale A with a positive outstanding balance | 1. Open `/sales/{sale-a-id}`. 2. Review Transaction balance and Record a payment. | The detail shows Total transaction amount, Total recorded payments, Outstanding balance, and payment status. The form contains Amount (USD), Payment date, Payment method, and Review payment. The default date is today in UTC and default method is Cash. | |
| S4-PAY-002 | Review, confirm, and record a valid payment | Sale A has `$100.00` outstanding | 1. Enter `$25.25`, a valid date, and a supported method. 2. Click Review payment. 3. Check transaction number, date, method, amount, and balance-after-payment in the dialog. 4. Click Confirm payment. | The confirmation dialog shows the selected details and `$74.75` balance after payment. One payment is saved and linked to Sale A. The detail page shows `Payment recorded successfully. The balance has been updated.` and updated totals. | |
| S4-PAY-003 | Cancel payment confirmation | Sale A with known outstanding balance | 1. Enter a valid amount, date, and method. 2. Click Review payment, then Cancel in the dialog. 3. Refresh the detail page and check payment rows and balance. | No payment is recorded. Total recorded payments and outstanding balance remain unchanged. | |
| S4-PAY-004 | Reject blank, zero, negative, excessive-precision, and out-of-range amounts | Sale A has a positive outstanding balance; controlled server-action/RPC test available for values that the browser blocks | 1. Try blank, `0`, a negative amount, more than two decimal places, and an amount above the supported maximum. 2. Attempt submission using the UI where possible, then submit invalid values through the controlled server test. | The UI prevents invalid required/minimum/step values from confirmation. Server-side invalid values are rejected and display `Enter a valid payment amount, date, and method.` No payment is inserted and the balance is unchanged. | |
| S4-PAY-005 | Reject invalid dates and accept a valid calendar date | Sale A has a positive outstanding balance; controlled server-action test available | 1. Try an empty date and invalid calendar strings such as `2026-02-30` through the controlled test. 2. Submit an otherwise valid payment. 3. Repeat with a valid date. | Missing or invalid dates are rejected; an invalid date in the form receives `Enter a valid payment date.` and invalid server input displays `Enter a valid payment amount, date, and method.` No invalid-date payment is saved. A valid date can be recorded. No future-date restriction is applied. | |
| S4-PAY-006 | Verify a payment is linked only to the selected sale | Sale A and Sale B both have outstanding balances; record separate distinguishable payment amounts | 1. Record a payment on Sale A. 2. Open Sale A and Sale B details and the `/sales` list. 3. Compare each payment history and computed total with the recorded fixture. | The payment appears only in Sale A's history and contributes only to Sale A's paid amount and balance. Sale B's payments and balance remain unchanged. The sales list shows each transaction's own correct amounts. | |
| S4-PAY-007 | Record multiple partial payments against one transaction | Sale A total is `$100.00` with no existing payments | 1. Record `$25.25`. 2. Record a second payment of `$25.25`. 3. Record a final payment of `$49.50`. 4. Refresh after each payment and compare the saved payment rows and summary. | The three distinct payments are associated with Sale A. Paid/balance values are `$25.25`/`$74.75`, then `$50.50`/`$49.50`, then `$100.00`/`$0.00`. No rounding drift or duplicate submission occurs. | |
| S4-PAY-008 | Reject a payment greater than the current outstanding balance | Sale A has `$100.00` outstanding, or has prior payments leaving a known balance | 1. Enter an amount greater than the outstanding balance by `$0.01`. 2. Observe client validation. 3. In a controlled server test, submit an amount greater than the current balance, including a stale balance case where another payment has already reduced the balance. | Client validation reports `Payment cannot exceed the outstanding balance.` Server-side rejection displays `The payment is greater than the outstanding balance. Refresh and try again.` No excess payment is recorded and saved totals remain accurate. | |
| S4-PAY-009 | Display a transaction with zero recorded payments | Sale A has no rows in `sale_payments` | 1. Open `/sales/{sale-a-id}` and `/sales`. 2. Inspect payment summary, payment status, and payment history. | Total recorded payments / Amount paid is `$0.00`; outstanding balance equals the transaction total; payment status is `Unpaid`. The history table displays `No payments have been recorded for this transaction.` | |
| S4-PAY-010 | Verify payment totals and outstanding balance calculations | Sale A has multiple known payment rows; include amounts with cents. Sale B has separate payment rows. | 1. Calculate each sale's payment sum in integer cents from its fixture rows. 2. Compare Amount paid and Outstanding balance on detail and sales list. 3. Compare customer totals on `/customers/{customer-id}`. | For each sale, amount paid equals the sum of its payments and outstanding equals `max(total amount - amount paid, 0)`. Customer Total billed, Total paid, and Overall outstanding equal the sums for that customer's non-deleted transactions. Currency is displayed in USD with two decimal places. | |
| S4-PAY-011 | Verify payment status transitions | Sale A total is `$100.00` and can receive successive payments | 1. Confirm no-payment status. 2. Record a payment smaller than `$100.00`. 3. Pay the exact remaining balance. 4. Check status on the detail page, sales list, and customer balance table. | Status labels progress from `Unpaid` to `Partially paid` to `Paid` as the balance reaches zero. The same label and corresponding values appear consistently in all applicable views. | |
| S4-PAY-012 | View payment history and recorded order | One transaction has at least three payments with different `created_at` values; use dates that are not in the same order as recorded timestamps | 1. Open the transaction detail. 2. Review Payment date, Recorded at, Method, and Amount for each row. 3. Compare displayed order to recorded timestamps. | History includes every payment for the transaction, with payment date distinct from recorded-at timestamp, correct method labels (Cash, Bank transfer, Credit card, PayPal, Stripe), and USD amounts. Rows appear in descending recorded-at (`created_at`) order. | |
| S4-PAY-013 | Verify exact-balance payment and completed status | Sale A has a positive outstanding balance | 1. Record a payment equal to the exact outstanding balance. 2. Refresh the transaction detail and sales list. 3. Check whether payment entry remains available. | The payment is accepted; outstanding balance is `$0.00` and status is `Paid`. Payment entry is no longer offered while no balance remains. | |
| S4-PAY-014 | Prevent payments on cancelled or deleted sales | A cancelled sale and a deleted sale each have an outstanding balance; manager account | 1. Open each detail page. 2. Confirm payment entry is unavailable and the status-specific note is displayed. 3. In a controlled server test, attempt a valid payment against each sale. | Cancelled sale displays `Payments cannot be recorded for a cancelled sale.` Deleted sale displays `Payments cannot be recorded while this sale is deleted.` Server-side attempts fail with the corresponding error and create no payment rows. | |
| S4-PAY-015 | Record payments for a completed sale with a remaining balance | Completed sale has a positive outstanding balance; manager account | 1. Open the completed sale detail. 2. Verify payment entry is available. 3. Record a valid payment within the outstanding balance. | A completed sale with a remaining balance can receive a payment (only cancelled/deleted sales are blocked). Payment history, total paid, outstanding balance, and payment status update normally. | |

## Test Execution Record

Record a measurable result; source inspection alone is not a runtime pass.

| ID | Test Case | Environment / build | Tester / date | Outcome (Pass / Fail / Blocked / Not Run) | Actual Result / defect ID | Screenshot / evidence |
|---|---|---|---|---|---|---|
| S4-PAY-001–015 | Payment recording, validation, linkage, history, and balance cases above | | | Not Run pending isolated test environment | | |

### Screenshot and Evidence References

| Evidence ID | Test / bug ID | Route / sanitized record IDs / role | Description | File path or approved link | Captured by / date |
|---|---|---|---|---|---|
| | | | | | |

## Bug Report and Retest Log

Create one row per reproduced defect. Include enough detail for another tester to reproduce it; do not report source-review observations as confirmed bugs without runtime evidence.

| Bug ID | Test Case | Severity / priority | Environment / build | Preconditions | Test Steps / reproduction steps | Expected Results | Actual Result | Evidence / status / retest |
|---|---|---|---|---|---|---|---|---|
| | | | | | | | | |

## Execution Summary

No payment was recorded while preparing these cases. No isolated test deployment, account, or disposable payment fixtures were confirmed. Treat the cases as not run until executed in an approved test environment and enter measured results above.

| Item | Result |
|---|---|
| Environment URL / Supabase project | |
| Build / release / commit tested | |
| Tester / test dates | |
| Test case count | 15 |
| Pass count | 0 |
| Fail count | 0 |
| Blocked / not run count | 15 |
| Confirmed bugs | None recorded by runtime execution |
| Notes / additional defects | |
