# Reports and Audit Logs — Production UI

## Where to review

- Open **Reports** in the Hope, Inc. workspace (`/reports`) to switch among the seven live Supabase reports.
- Open **Audit Logs** (`/audit-logs`) as a superadmin to filter and review recorded activity.
- These are existing application routes and use the current ERP layout; this change adds no mockup or sample records.

## Report behavior

- Product Master List, Active Employees, All Employees, and Employee Job History read the current product and HR tables.
- Top Customers, Top Products, and Top Sales use completed sales within the selected inclusive UTC date range. Top N is limited to 5, 10, 25, or 50.
- Print and Save as PDF open the browser print dialog; choose Save as PDF there.
- Role checks control which reports are available. Loading, empty, and error states use the existing report components.

## Audit log storage and access

- Apply `supabase/migration/20261210042000_audit_logs.sql` after the core tables exist and before using the viewer.
- The migration enables RLS, restricts reads and user-filter options to superadmins, and adds triggers for profile, customer, product, HR, and sales-table changes.
- Each new log records the actor, action, module, record ID, timestamp, and changed column names. It does not store row values. Existing activity is not backfilled; entries begin when the migration is applied.
- No migration was applied to the remote Supabase project.
