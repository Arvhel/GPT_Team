# Sprint 4 — S4-TST-04 End-to-End System Test Cases

## Objective

Verify that authentication, account provisioning and role access, customer/product/employee setup, sales, payments, balances, and reporting work together using persisted records. Cases are based on the checked-in implementation; source inspection alone is not a runtime pass.

## Scope, Routes, and References

- Landing/authentication: `/`, sign-up and login dialogs; `/login` redirects to the appropriate auth dialog on `/`.
- Workspace: `/dashboard`; Products `/products`; Customers `/customers`; People & HR `/people` and `/employees`; Sales `/sales`; Reports `/reports`; superadmin-only Audit Logs `/audit-logs`.
- [Auth actions](../app/actions/auth.ts), [landing/auth dialog](../app/landing-auth.tsx), [auth route proxy](../proxy.ts), [profile/auth migration](../supabase/migration/auth%20n%20prof), and [profile policy migration](../supabase/migration/S4-DBA-02%20PROFILE%20RLS%20RECURSION%20FIX.sql).
- [Dashboard](../app/dashboard/page.tsx), [workspace navigation](../app/components/workspace-sidebar.tsx), [product access](../utils/supabase/product-access.ts), [customer access](../utils/supabase/customer-access.ts), [HR access](../utils/supabase/hr-access.ts), [sales access](../utils/supabase/sales-access.ts), and [report access](../utils/supabase/reports-access.ts).
- [Sales transaction and line-item cases](./s4-tst-01-sales-transactions-test-cases.md), [payment and balance cases](./s4-tst-02-payment-balance-test-cases.md), and [report and permission cases](./s4-tst-03-reports-and-permissions-test-cases.md) contain detailed module-level scenarios.

## Workflow and Role Rules

| Workflow / role | Implemented behavior relevant to end-to-end testing |
|---|---|
| Registration | Sign-up is opened from `/` (or `/login?auth=signup`). The form asks for first name, last name, company, work email, and password. The server action currently reads and passes only email/password to Supabase Auth; the database `handle_new_user` trigger creates a profile with role `employee` and `full_name` from auth metadata or `Development User`. The employee-account cap is 25. |
| Email confirmation | With confirmation enabled and no session returned, signup redirects to `/login?auth=signup&message=check-email` and shows `Check your email to confirm your account.` If Supabase returns a session, signup redirects to `/dashboard`. Email confirmation is not an administrator approval workflow. |
| Administrator approval / role assignment | No approval status, approval route, or in-app user/role-management page was found in the inspected `app/` or actions. The profiles RLS policy grants full profile control to a `superadmin`; users may update only their own profile without changing their role. Test any approval or role change through a controlled, authenticated administrative procedure only. A plain `admin` is not a superadmin. |
| Shared customer and sales access | `superadmin`, `admin`, `sales_rep`, and `crm_agent` satisfy `is_sales_manager()` and `is_customer_manager()`. They can manage customers and sales. |
| Product access | `superadmin`, `admin`, and `product_manager` satisfy `is_product_manager()` and can manage products. Sales managers can view products and inventory for sales selection. Product deletion additionally requires customer-manager access. |
| HR access | `superadmin`, `admin`, and `hr_manager` satisfy `is_hr_admin()` and can manage employee records and HR data. A linked employee may view only their own employee/history data as allowed by RLS; that link does not grant management access. |
| Reports | Product Master List: product managers or sales managers. Active Employees and All Employees: HR managers. Employee Job History: HR managers and authenticated users linked to an employee, scoped to their own history. Top Customers, Top Products, Top Sales: sales managers. |

Development signups may be configured differently in a deployed environment; verify the created profile role and actual database migrations before using an account as a restricted-role fixture. Do not assume that a newly created account has `superadmin` access.

## Test Data and Setup

Use an isolated QA Supabase project with synthetic records; registration, profile-role updates, inventory reservations, sale status changes, and payments persist data. Do not use production or shared live inventory/customer records.

| Fixture | Suggested setup |
|---|---|
| Auth accounts | A first-time signup email, a confirmed account, a superadmin, an `admin`, `product_manager`, `sales_rep` or `crm_agent`, `hr_manager`, a regular `employee`, and an employee-linked account. Verify each stored `profiles.role` and employee `profile_id`. |
| Customer | Active QA customer with unique name/email; a second customer to confirm transaction separation. |
| Employees | Active employee for salesperson selection; one employee-linked user for self-scope checks; optionally archived employee for HR/report checks. |
| Products | Two active products with known SKU, catalog/effective prices, and sufficient stock; one inactive or out-of-stock product for selection/filter checks. |
| Sales | Sale fixture with known items and total; use distinct transaction/customer/product IDs. Complete one sale for completed-only report checks. |
| Payments | Two distinguishable valid payment amounts/dates/methods against one transaction, leaving a known balance or paying it in full. |
| Evidence | Environment, build/commit, sanitized IDs, role/session type, before/after inventory and balances, and screenshots with personal data redacted. Never record passwords, tokens, or real personal data. |

## End-to-End Test Cases

Leave Actual Result empty until runtime execution. Execute only against the isolated QA project. For role checks, record both visible UI and direct server/database access outcomes; hidden controls alone do not prove authorization.

| ID | Feature / Test Case | Preconditions | Test Steps | Expected Results | Actual Result |
|---|---|---|---|---|---|
| S4-E2E-001 | Register a new Hope account | Isolated project; unique email; fewer than 25 profiles with role `employee` | 1. Open `/` and choose Create an account. 2. Enter first name, last name, company, unique work email, and password meeting the UI's 8-character minimum. 3. Submit. 4. Verify Supabase Auth and the corresponding profile using an authorized test procedure. | Signup creates an auth user and trigger-created profile. With email confirmation enabled and no session, the app shows `Check your email to confirm your account.` and instructs the user to confirm. If a session is returned, the app redirects to `/dashboard`. Verify stored role and full name rather than assuming form values were saved. | |
| S4-E2E-002 | Verify signup validation and account limit | Isolated project; controlled duplicate/invalid signup and, if safe, a fixture at the 25-employee-profile limit | 1. Try missing/invalid email, missing password, and a password shorter than the form's 8-character minimum. 2. Try a duplicate email. 3. If at the cap, submit another signup. | Browser-required fields block missing/invalid inputs. Server rejects missing values and passwords shorter than 6 characters. Generic signup failure displays `We couldn't create your account. Please try again.` At the account cap it displays `The workspace has reached its limit of 25 employee accounts. Contact a superadmin for help.` No duplicate/failed auth profile is silently presented as created. | |
| S4-E2E-003 | Confirm account email and sign in | Signup completed with confirmation enabled; access to the test mailbox | 1. Open the confirmation email and follow its Supabase confirmation link. 2. Sign in at `/login` or the `/` sign-in dialog using the new account. 3. Refresh `/dashboard`. | The confirmation link establishes/activates the expected account according to Supabase settings. Valid credentials redirect to `/dashboard`; the session persists through refresh. A confirmation email is not represented as an administrator approval. | |
| S4-E2E-004 | Test administrator approval workflow availability | New signup/profile exists; authorized administrator account; test deployment has no undocumented admin extension | 1. Sign in as administrator and inspect workspace navigation/routes for a user approval queue. 2. Inspect the new profile's available approval state through an authorized test procedure. 3. Record whether approval can be performed in the deployed product. | The checked-in app has no approval status, route, or admin UI. Do not record this workflow as passed unless the deployed system supplies an approval mechanism; mark Blocked / not implemented and record the deployment behavior. Email confirmation alone does not satisfy administrator approval. | |
| S4-E2E-005 | Assign role and verify profile policy enforcement | Superadmin account; new QA profile; authenticated clients for superadmin and non-superadmin | 1. Using an approved authenticated admin procedure, assign a supported role to the QA profile as superadmin. 2. Verify the stored role and effective module permissions. 3. As a non-superadmin, try changing their own role and another user's role. | Superadmin-authorized role change persists and role-specific capabilities update after a fresh session/request. Non-superadmins cannot promote/change their role or other profiles through RLS. There is no role-management page in the checked-in app; record any out-of-app administration separately. | |
| S4-E2E-006 | Login, logout, and protected route access | One valid confirmed account; one signed-out browser | 1. Open `/login`; confirm it redirects to `/?auth=login`. 2. Sign in with valid credentials. 3. Open `/dashboard`, then log out. 4. As signed out, request `/dashboard` directly and then request `/sales`, `/customers`, and `/reports`. | Valid sign-in redirects to `/dashboard`. Sign-out redirects to `/login?message=signed-out` and shows `You have been signed out.` Signed-out dashboard access redirects to `/login`; protected server access must not return protected records and follows the module's `/login` redirect. | |
| S4-E2E-007 | Reject invalid login and verify role-specific workspace | Valid and invalid credentials; accounts with known roles | 1. Submit an incorrect email/password. 2. Sign in as each role fixture and review dashboard quick actions/sidebar and target routes. 3. Try a forbidden direct route/action. | Invalid credentials display `Email or password is incorrect.` Dashboard modules/metrics reflect the current role checks. Unauthorized operations are denied server-side; examples include `/sales?error=forbidden`, `/products?error=forbidden-view` or permission-specific product errors, `/customers?error=forbidden-view`, and HR routes returning their documented denial/not-found behavior. | |
| S4-E2E-008 | Create linked customer, employee, and product setup | Sales manager, HR manager, and product manager accounts as needed; isolated data | 1. Create an active customer at `/customers/new`. 2. Create an active employee at `/employees/new`, with active employment status. 3. Create/activate products at `/products/new` or product management controls and set up stock. 4. Verify each record on its list/detail page. | The records persist once and retain their IDs and field values. Active customer, active employee, and active in-stock product are available to the sale-creation workflow. Each role can perform only its permitted module operations. | |
| S4-E2E-009 | Create a sale using linked records and products | Sales-manager account; active customer, active salesperson employee, active products with stock | 1. Open `/sales/new`. 2. Select the QA customer and salesperson. 3. Add two active products and valid positive whole quantities. 4. Confirm line and transaction totals. 5. Create the sale and open its detail page. | `/sales` shows `Sale created successfully.` A pending transaction is created with an assigned `SALE-` transaction number and database transaction timestamp. Sale customer/salesperson IDs and sale-item product IDs match the selected records. Line subtotal is `round(unit_price × quantity, 2)`; total is the sum of line subtotals. Reserved inventory decreases by the line quantities. | |
| S4-E2E-010 | Reject invalid or unavailable sale selections | Sales-manager account; inactive/out-of-stock product and/or stale customer/employee fixture | 1. Attempt a sale with a missing/inactive customer, inactive salesperson, unavailable product, invalid quantity, or insufficient stock using the UI and a controlled server-action test where required. 2. Recheck sale, line items, and inventory. | The UI prevents invalid draft submission. Server errors are surfaced, including `Choose an active customer, an active salesperson, and valid products and quantities.`, `Select an active customer and try again.`, `Select an active salesperson and try again.`, `A selected product is no longer active. Refresh the page and try again.`, or `Some selected products do not have enough stock. Update the quantities and try again.` Rejected creation leaves no partial sale or inventory reservation. | |
| S4-E2E-011 | Add, edit, and remove sale line items | Pending sale; sufficient stock; manager account | 1. Open `/sales/{sale-id}`. 2. Add another active product, edit a quantity/product, then delete a line. 3. Refresh and verify totals and inventory after each successful operation. | Only pending sales are editable. Saved product links, quantities, transaction-time unit prices, line subtotals, and sale total are consistent. Inventory reservations adjust for edits and are restored on delete. Refreshed details and `/sales` show persisted values; completed/cancelled sales are locked. | |
| S4-E2E-012 | Complete or cancel a sale and preserve transaction data | Pending sale with customer, items, and known total | 1. Mark one sale completed and cancel a separate test sale through its detail actions. 2. Reopen each detail and list. 3. Attempt line-item mutation on a completed/cancelled sale. | Status changes are reflected in list/detail. Transaction/customer/item information remains linked. Line items cannot be changed after completion/cancellation; rejected mutation does not alter records or inventory. Completed sales are eligible for Top reports; cancelled sales are not. | |
| S4-E2E-013 | Record partial and final payments against the sale | Completed or other payable sale with positive outstanding balance; sales-manager account | 1. Open `/sales/{sale-id}`. 2. Enter a valid amount, payment date, and method. 3. Review the confirmation and confirm payment. 4. Record a second payment that settles the remaining amount. 5. Refresh. | Each payment is linked to this sale and appears in payment history with payment date, recorded-at timestamp, method, and amount. `amount_paid` is the integer-cent sum of payments; `outstanding_balance = max(total_amount - amount_paid, 0)`. Payment status moves `Unpaid` → `Partially paid` → `Paid`; payment entry disappears at zero balance. | |
| S4-E2E-014 | Reject invalid, over-balance, or restricted payments | Payable sale with known balance; cancelled and deleted sale fixtures; authorized manager account | 1. Try zero, negative, invalid-date, and over-balance payments. 2. Attempt payment against cancelled and deleted sales through the UI and controlled server call. 3. Recheck payment rows and balances. | Invalid values show `Enter a valid payment amount, date, and method.`; overpayment shows `The payment is greater than the outstanding balance. Refresh and try again.` Cancelled/deleted payments are rejected with their status-specific messages. No failed attempt creates a payment or changes totals. | |
| S4-E2E-015 | Verify balances and links across customer and sale views | Customer has at least two sales, including one with a payment; sales-manager account | 1. Open `/customers/{customer-id}` and note Transaction balances. 2. Follow each transaction link to `/sales/{sale-id}`. 3. Compare customer totals and per-sale details with underlying sales and payment fixtures. | Each customer row links to the correct sale. Total billed, total paid, and overall outstanding aggregate that customer's non-deleted sales. Per-sale paid amount, balance due, sale status, and payment status match transaction details. Deleted sales are excluded from customer balances. | |
| S4-E2E-016 | Generate reports from completed transactions | Sales-manager account; completed and non-completed sales, products, and customers with known data | 1. Open `/reports`. 2. Generate Top Customers, Top Products, and Top Sales for a date range covering the completed QA sale. 3. Compare customer, product, amount, and transaction values to sales/details. 4. Open Product Master List and verify created/updated product and stock data. | Top reports include completed sales only and use inclusive UTC date filters and Top N 5/10/25/50. Top Customers uses completed-sale revenue/count, Top Products uses completed-sale item subtotal/quantity, and Top Sales uses completed transaction totals. Product Master List fields match product/catalog/inventory data. | |
| S4-E2E-017 | Verify HR and employee-linked data consistency | HR manager and employee-linked account; employee with current and historical job data | 1. As HR, create/update an employee and add a job-history entry. 2. Review `/employees/{employee-id}` and Employee Job History in `/reports`. 3. Sign in as the linked employee and repeat the read. | HR detail and report reflect the same employee/history data. A linked non-HR account can access only its own allowed profile/history; it cannot manage records or see salary. Other employees' records remain hidden by authorization/RLS. | |
| S4-E2E-018 | Verify refresh, retry, and persistence across sessions | Successfully created customer/product/sale/payment fixtures; test can reload pages | 1. Refresh sales, customer, product, and report pages. 2. Sign out and sign back in. 3. Reopen the linked records by their saved IDs. 4. If a controlled request failure is available, use Retry on the report error state. | Committed records remain persisted and linked after refresh/re-authentication. Report failures are explicit (`This report could not be loaded. Please try again.`) and Retry requests the report again; a failure is not displayed as an empty successful result. | |

## Test Execution Record

Runtime outcomes must be recorded with the environment and build tested. A source-based expected result or a prepared fixture is not a Pass.

| ID | Test Case | Environment / build | Tester / date | Outcome (Pass / Fail / Blocked / Not Run) | Actual Result / defect ID | Screenshot / evidence |
|---|---|---|---|---|---|---|
| S4-E2E-001–018 | Registration through cross-module persistence cases above | | | Not Run pending isolated QA environment | | |

### Screenshot and Evidence References

| Evidence ID | Test / bug ID | Route / sanitized fixture IDs / role | Description | File path or approved link | Captured by / date |
|---|---|---|---|---|---|
| | | | | | |

## Bug Report and Retest Log

Log each runtime-reproduced issue with sufficient details for independent reproduction. Keep source-review gaps separate from confirmed bugs.

| Bug ID | Test Case | Severity / priority | Environment / build | Preconditions | Test Steps / reproduction steps | Expected Results | Actual Result | Evidence / status / retest |
|---|---|---|---|---|---|---|---|---|
| | | | | | | | | |

### Source-Review Candidates / Workflow Gaps

These are observations from source inspection, not confirmed runtime defects. Execute only where the deployed environment or product requirements define expected behavior, then record evidence in the bug log if reproduced.

| Candidate ID | Related case | Preconditions | Reproduction / verification steps | Expected Results / requirement | Source observation / actual result | Status |
|---|---|---|---|---|---|---|
| S4-E2E-CAND-001 | S4-E2E-001, S4-E2E-004 | Signup dialog and auth-triggered profile creation are available | 1. Register with distinct first name, last name, and company. 2. Inspect Auth metadata and `profiles.full_name`. | Registration should preserve the submitted identity fields if that is the intended product requirement. | The server action submits only email/password; the profile trigger reads `raw_user_meta_data.full_name` and otherwise stores `Development User`. Verify deployed behavior before confirming a defect. | Needs runtime / product decision |
| S4-E2E-CAND-002 | S4-E2E-004, S4-E2E-005 | New account and administrator credentials exist | 1. Search the deployed app for a pending-approval queue/action and in-app role assignment. 2. Attempt approval and role assignment as authorized roles. | If account approval and admin role management are required, there must be a defined authorized flow and persisted approval/role state. | No approval field/route or in-app role-management workflow was found. Profiles policy gives full profile control only to superadmins; role changes must be done via an authorized external admin procedure. | Not implemented in inspected app; runtime scope confirmation required |
| S4-E2E-CAND-003 | S4-E2E-002 | Controlled signup test client | Submit a password of exactly six or seven characters directly to the server action in an isolated test. | Client and server password minimums should match documented product policy. | UI sets `minLength=8`; server action accepts a password of at least 6 characters. Verify actual Supabase password policy and assess requirement. | Needs runtime / product decision |

## Execution Summary

No end-to-end workflow was run while preparing this document. The test environment, accounts, and disposable data were not confirmed. All runtime cases remain Not Run; account approval and role assignment have explicit inspected workflow gaps that require product/deployment confirmation.

| Item | Result |
|---|---|
| Environment URL / Supabase project | |
| Build / release / commit tested | |
| Tester / test dates | |
| Test case count | 18 |
| Pass count | 0 |
| Fail count | 0 |
| Blocked / not run count | 18 |
| Confirmed bugs | None recorded by runtime execution |
| Source-review candidates / workflow gaps | S4-E2E-CAND-001–003 |
| Notes / additional defects | |
