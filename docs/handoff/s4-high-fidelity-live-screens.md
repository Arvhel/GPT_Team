# Sprint 4 Live UI Handoff

This handoff points to the implemented Hope, Inc. application screens. No standalone mockups or sample data are part of this deliverable; keep the existing UI design unchanged.

## Review in the application

- **Sales workspace** (`/sales`): live transaction list and payment status.
- **New Sale** (`/sales/new`): customer, salesperson, and line-item entry.
- **Transaction details** (`/sales/[id]`): customer and sale details, balance summary, line items, payment history, and status actions. The payment form and review dialog are in [RecordSalePaymentForm](../../app/sales/%5Bid%5D/RecordSalePaymentForm.tsx).
- **Customer profile** (`/customers/[id]`): balance summary across the customer's sales in [customer balance view](../../app/customers/customer-balance-view.tsx).
- **Reports** (`/reports`): seven live reports in [ReportCenter](../../app/reports/report-center.tsx), with date range and Top N controls for sales reports and browser print/Save as PDF actions.
- **Audit Logs** (`/audit-logs`): superadmin-only activity viewer with user, action, module, and date filters in [Audit Logs](../../app/audit-logs/page.tsx).

## Existing interaction and visual states

- Sales payment entry includes amount/date/method validation and a confirmation dialog. Payment history distinguishes the payment date from its recorded timestamp.
- Reports show loading, empty, permission, and retryable error states.
- Audit Logs show paginated results, empty and invalid-filter states, and a reload link for data errors.
- Existing Hope, Inc. styles remain in [Sales CSS](../../app/sales/sales-management.css), [Reports CSS](../../app/reports/reports.css), and [Audit Logs CSS](../../app/audit-logs/audit-logs.css).

## Data requirements

- These screens use Supabase data; they do not contain demo rows. If Supabase tables or functions are unavailable, the pages show their existing error states rather than fabricated records.
- Payment dates require `supabase/migration/20261210040000_sale_payment_date.sql`.
- Audit log entries require `supabase/migration/20261210042000_audit_logs.sql`; it records activity after installation and does not backfill older events.
