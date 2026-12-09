# Payment and Balance Screens — Developer Handoff

## Deliverable

[Open the interactive payment and balance wireframe](../wireframes/s4-payment-and-balance-screens.html). It is a standalone, local-only preview that follows the existing Hope ERP shell, palette, typography, and spacing. It does not change production screens, call Supabase, or persist the illustrative records.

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
- Default payment date to today. Allow past dates and reject future dates. Reject amounts greater than the current outstanding balance.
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

## Implementation handoff and existing behavior

- The transaction detail route already displays the three balance values, payment status, payment form, and per-sale payment history: [sale details](../../app/sales/%5Bid%5D/page.tsx).
- `recordSalePayment` currently accepts `amount` and `payment_method`, and the database records `created_at`; there is no user-entered payment date in the current action/schema.
- To persist the requested editable Payment date, add a `payment_date DATE NOT NULL` field to `sale_payments`, update generated database types, and extend `record_sale_payment` plus `recordSalePayment` to validate and store it. Keep `created_at` as the audit timestamp so the UI can distinguish payment date from recorded-at time.
- Keep server-side validation authoritative: positive amount, maximum two decimal places, amount no greater than the locked outstanding balance, allowed payment method, authorization, and no payments for cancelled or deleted sales.
- Recalculate monetary totals in integer cents or exact numeric values. Do not trust a client-submitted balance.
- Customer balances already aggregate sales and payments in [sales actions](../../app/actions/sales.ts) and are rendered by [customer balance view](../../app/customers/customer-balance-view.tsx) on the [customer profile](../../app/customers/%5Bid%5D/page.tsx).
- Existing visual tokens and responsive rules are in [Sales styles](../../app/sales/sales-management.css) and [Customer styles](../../app/customers/customers.css). Preserve the current production layout and use this preview as the design/handoff reference.

## Prototype constraints

The preview's screen controls and payment action are local only. It uses no external fonts or images, seeds no database records, and makes no network requests.
