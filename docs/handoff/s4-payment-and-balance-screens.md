# Payment and Balance Screens — Developer Handoff

## Deliverable

[Open the interactive payment and balance wireframe](../wireframes/s4-payment-and-balance-screens.html). It is a standalone, local-only preview that follows the existing Hope ERP shell, palette, typography, and spacing. The production payment flow is implemented in the existing sales transaction screen; the preview itself does not call Supabase or persist its illustrative records.

The screen picker includes:

- Transaction balance, payment recording, and payment history.
- Customer balances across multiple transactions, with links back to a transaction view.
- Loading, no-payment-history, no-customer-transactions, and request-error states.
- A payment review/confirmation dialog and inline validation feedback.

All customer names, transaction numbers, dates, and amounts shown are fictional sample data.

## Screen behavior

### Transaction balance and payment history

- Show the transaction number, customer, transaction date, and sale status.
- Present total transaction amount, amount paid, and outstanding balance together. Payment status is derived from those values: Unpaid, Partially paid, or Paid.
- List payment date, recorded-at timestamp, method, and amount in descending recorded order. Keep the empty-history message in the table when no payments exist.
- Offer payment entry only when a balance remains and the sale is not Cancelled or Deleted.
- Require a positive USD amount with at most two decimal places, a payment date, and a supported method (Cash, Bank transfer, Credit card, PayPal, or Stripe).
- Default payment date to today and validate that it is a real date. Reject amounts greater than the current outstanding balance. No future-date business rule is imposed.
- Review the transaction, date, method, amount, and resulting balance in a confirmation dialog before submission. Cancel leaves the balance unchanged.
- On success, append the payment history row, recalculate the paid and outstanding amounts, and update the status. On failure, retain the form values and show an explicit error.
- This preview confirms locally only; it does not represent a saved payment.

### Customer balance

- Show total billed, total paid, and overall outstanding across the customer's transactions.
- List transaction number/date/status, billed amount, paid amount, balance due, and payment status for each transaction.
- Link each row to that transaction's balance/history view.
- Show an explicit zero-total empty state for customers with no transactions.
- The production balance calculation currently excludes deleted sales. Keep the same scope unless product requirements change.

### Loading and error states

- Use a clear loading skeleton while transaction or customer balance data is being retrieved.
- Explain that no payment or balance was changed when loading fails, and provide a retry action.
- Never display missing records as zero balances after a request error; zero values are reserved for a successfully loaded empty account.

## Production implementation

- The existing transaction detail route now shows the payment date, recorded-at timestamp, and the payment-review confirmation in its current layout: [sale details](../../app/sales/%5Bid%5D/page.tsx) and [payment form](../../app/sales/%5Bid%5D/RecordSalePaymentForm.tsx).
- `recordSalePayment` validates and submits the entered date along with the amount and method. The new [payment-date migration](../../supabase/migration/20261210040000_sale_payment_date.sql) adds `payment_date DATE NOT NULL`, backfills existing rows from `created_at`, and updates the protected `record_sale_payment` RPC. Apply this migration before deploying the updated app code.
- Keep server-side validation authoritative: positive amount, maximum two decimal places, valid calendar date, amount no greater than the locked outstanding balance, allowed payment method, authorization, and no payments for cancelled or deleted sales. Keep `created_at` as the audit timestamp so the UI distinguishes payment date from when it was recorded.
- Recalculate monetary totals in integer cents or exact numeric values. Do not trust a client-submitted balance.
- Customer balances across multiple transactions already aggregate in [sales actions](../../app/actions/sales.ts) and are rendered by [customer balance view](../../app/customers/customer-balance-view.tsx) on the [customer profile](../../app/customers/%5Bid%5D/page.tsx).
- Existing visual tokens and responsive rules are in [Sales styles](../../app/sales/sales-management.css) and [Customer styles](../../app/customers/customers.css). The implementation preserves the existing production layout and styles.

## Prototype constraints

The preview's screen controls and payment action are local only. It uses no external fonts or images, seeds no database records, and makes no network requests.
