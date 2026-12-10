# Sprint 4 — S4-TST-03 Reports and Permissions Test Cases

## Objective

Verify database accuracy, report filters, access control, layout, printing, and Save as PDF behavior for all seven live ERP reports. Expected results reflect source implementation; source inspection alone is not a runtime test pass.

## Scope, Routes, and References

- Reports center: `/reports` (one route with permission-filtered tabs for each report)
- [Reports page](../app/reports/page.tsx), [report center and tables/filters](../app/reports/report-center.tsx), [report actions](../app/actions/reports.ts), [sales report actions](../app/actions/sales-reports.ts), [report types](../app/reports/report-types.ts), [report access checks](../utils/supabase/reports-access.ts), [print styles](../app/reports/reports.css), and [Reports layout](../app/reports/layout.tsx).
- Report handoff: [Reports and Audit Logs](./handoff/s4-reports-audit-logs.md).

| Report | Data represented / expected columns |
|---|---|
| Product Master List | Product rows ordered by name; SKU, Product, Category, Unit price, Stock, Status. Null category is shown as `—`; status is humanized. |
| Active Employees | Employees with record `status=active`, ordered last name then first name; Employee no., Employee, Position, Department, Hire date, Employment. |
| All Employees | All employee record statuses, same ordering and columns as Active Employees plus Separation date and Record status. |
| Employee Job History | History ordered by Effective date descending; Employee no., Employee, Position, Department, Employment type, Effective date, End date. |
| Top Customers | Completed-sale customers ranked by revenue; Rank, Customer, Completed sales, Revenue. |
| Top Products | Products on completed-sale line items ranked by revenue; Rank, SKU, Product, Units sold, Revenue. |
| Top Sales | Completed transactions ranked by total amount; Rank, Transaction #, Customer, Transaction date, Sale total. |

## Access Matrix

Role names below correspond to the current database permission functions (`is_product_manager`, `is_sales_manager`, `is_hr_admin`), not assumed UI labels.

| Account / role | Product Master List | Active Employees | All Employees | Employee Job History | Top Customers / Products / Sales |
|---|---|---|---|---|---|
| `superadmin`, `admin` | Allowed | Allowed | Allowed | All employees' histories | Allowed |
| `product_manager` | Allowed | Denied | Denied | Denied unless linked to an employee | Denied |
| `sales_rep`, `crm_agent` | Allowed | Denied | Denied | Own linked employee history only, if an employee row is linked | Allowed |
| `hr_manager` | Denied | Allowed | Allowed | All employees' histories | Denied |
| Other authenticated user linked by `employees.profile_id` | Denied | Denied | Denied | Own linked employee history only | Denied |
| Other authenticated user with no linked employee row | Denied | Denied | Denied | Denied | Denied |
| Unauthenticated | Redirected to `/login`; no report data | Same | Same | Same | Same |

The Product Master List is granted to either product managers or sales managers. HR reports are granted to HR managers only, except Employee Job History is also offered to any authenticated account with a linked employee record; Supabase row-level security limits that user's returned history to their own. Sales reports require sales-manager access. On `/reports`, reports without permission are omitted from the tabs; direct calls to a report action return `{ success: false, error: "forbidden" }`. A user with no allowed reports sees `No reports available` and `Your account does not have access to any reports. Contact an administrator if you need access.` Development signups default to `superadmin`; verify roles before using accounts for restricted-role tests.

## Filter, Empty-State, and Print Rules

- Top Customers, Top Products, and Top Sales share required `From date (UTC)`, `Through date (UTC)`, and `Top N` filters. Default date range is the current UTC month through today; Top N defaults to 10. Choices are 5, 10, 25, and 50. Dates are inclusive UTC calendar days. Only `completed` sales are included. Customer ranking is revenue descending, then completed-sale count descending, then customer ID ascending; product ranking is revenue descending, quantity descending, then product ID ascending; sales ranking is total descending, created-at descending, then sale ID ascending.
- Invalid/missing/non-calendar dates, start date after end date, or unsupported Top N are rejected by sales report actions. The report displays `Enter a valid date range and Top N value, then try again.` The UI uses required date fields and constrains start/end using `max`/`min`; verify the server validation with a controlled action test for values the browser prevents.
- Product Master List has client-side Search products (name or SKU, also matches category text) and Category filters. Active Employees has Search employees and Department filters. All Employees adds a Record status filter (`All statuses`, `Active`, `Archived`). Employee Job History has Search history and Effective from/Effective through filters on `effective_date`; blank bounds are unbounded. Search is case-insensitive and ignores surrounding whitespace.
- If the unfiltered report has no rows, the empty message is `No report records are available yet.` If it has rows but the chosen client-side filters match none, the message is `No records match the selected filters.` Sales reports with no qualifying data also show the no-records message.
- Data loading shows `Loading report data…`; forbidden-after-load shows `You no longer have permission to view this report.` Load/unexpected failures show `This report could not be loaded. Please try again.` and a Retry button. `/reports` has a module-level error boundary as well.
- Print and Save as PDF buttons are present for each ready report and both call `window.print()`. Save as PDF opens the browser print dialog; select “Save as PDF” in the browser. Print CSS hides workspace navigation, report tabs, print buttons, and filters, and styles the selected report output for paper. The active report title, count, sales filter summary, and table should remain printable.

## Test Data and Setup

Use an isolated QA environment and synthetic records. Do not edit actual employee, customer, product, or sales data.

| Fixture | Suggested setup |
|---|---|
| Role accounts | Authenticated accounts with verified profile roles for `superadmin`, `admin`, `product_manager`, `sales_rep`, `crm_agent`, `hr_manager`, a non-report user linked to an employee, an unlinked non-report user, and a signed-out browser. Avoid relying on a signup's default role. |
| Products | Several products with distinct name/SKU/category/status/price/stock, including one null category and one product with no inventory row if valid in the environment. |
| Employees/history | Active and archived employee rows across departments, distinct job-history entries with dates before/on/after the chosen boundaries, and a linked employee plus an unlinked employee. |
| Sales | Completed and non-completed sales inside and outside the test UTC range; multiple customers/products; known line quantities/subtotals; tied values if verifying ranking tie-breaks. |
| Evidence | Environment/build, test role, sanitized fixture IDs, printed page/PDF, and result. Never record passwords, tokens, or real personal data. |

## Test Cases

Leave Actual Result empty until runtime execution. For permission tests, use a separate authenticated session per role and verify both hidden tabs and direct report-action access. For accuracy tests, compare every rendered row to the isolated database fixture set.

| ID | Feature / Test Case | Preconditions | Test Steps | Expected Results | Actual Result |
|---|---|---|---|---|---|
| S4-REP-001 | Verify Product Master List records and columns | Product-manager or sales-manager account; known products, categories, and inventory | 1. Open `/reports` and select Product Master List. 2. Compare rows, order, and columns to database fixtures. | All products visible to the authorized account are present once, ordered by product name. SKU, name, category, price, stock quantity, and humanized status match source records. Null category displays `—`; absent inventory is represented as stock `0`. | |
| S4-REP-002 | Verify Active Employees records and columns | HR-manager account; active and archived employees in distinct departments | 1. Select Active Employees. 2. Compare result IDs and displayed fields with employee records. | Only employee records with `status=active` appear, ordered by last name then first name. Employee number, name, position, department, hire date, and employment status match; nullable employee number/department display `—`. | |
| S4-REP-003 | Verify All Employees records and columns | HR-manager account; active and archived employees with differing statuses | 1. Select All Employees. 2. Compare rows and columns against all employee records. | Both active and archived employee records appear, ordered by last name then first name. Employee number, name, position, department, hire date, separation date, record status, and employment status match; absent nullable values display `—`. | |
| S4-REP-004 | Verify Employee Job History accuracy and order | HR-manager account; multiple employees with distinct history rows and effective dates | 1. Select Employee Job History. 2. Compare rows and fields to history records and referenced employee/department rows. | All authorized history records appear once, ordered by effective date descending, with correct employee number/name, job title, department, employment type, effective date, and end date. Nullable employee number/department/type/end date display `—`. | |
| S4-REP-005 | Verify Top Customers rankings and values | Sales-manager account; completed and non-completed sale fixtures with known customer totals | 1. Set a date range containing the fixtures. 2. Generate Top Customers. 3. Recompute completed-sale count and revenue per customer from fixture data. | Only customers with completed sales in the range appear. Revenue and completed-sale counts match the fixture sums, ordered by the documented ranking and limited by Top N. | |
| S4-REP-006 | Verify Top Products rankings and values | Sales-manager account; completed sales with known product quantities and subtotals | 1. Set a date range containing the fixtures. 2. Generate Top Products. 3. Sum quantity and line subtotal by product for completed sales. | Each qualifying product appears with correct SKU, product name, units sold, revenue, and rank. Non-completed sales do not contribute. Order and row limit match ranking/Top N rules. | |
| S4-REP-007 | Verify Top Sales records and ranking | Sales-manager account; completed and non-completed sales with known totals/timestamps | 1. Set a date range containing the fixtures. 2. Generate Top Sales. 3. Compare rows and rank with sales records. | Only completed sales in range appear. Transaction number, customer, transaction date, and sale total match source records. Rows are ranked by total descending, then created-at descending, then sale ID; limited by Top N. | |
| S4-REP-008 | Verify report-tab visibility and direct action permissions | All role fixtures from Access Matrix are available | 1. Sign in as each role and record available tabs. 2. Invoke each report action directly as its allowed and denied roles. 3. Repeat without a session. | Tabs follow the Access Matrix. Each denied direct action returns `{ success: false, error: "forbidden" }`; no restricted report rows are returned. Unauthenticated users are redirected to `/login`. A user without any report permission sees the exact no-reports message. | |
| S4-REP-009 | Product Master List permission boundaries | Product-manager, sales-manager, HR-only, and other authenticated accounts | 1. Inspect Product Master List tab as each account. 2. Call `getProductMasterReport` with each session. | Product managers (`superadmin`, `admin`, `product_manager`) and sales managers (`superadmin`, `admin`, `sales_rep`, `crm_agent`) are allowed. HR-only (`hr_manager`) and other roles are denied. | |
| S4-REP-010 | Active Employees permission boundaries | HR-manager, product-manager, sales-manager, and other authenticated accounts | 1. Inspect Active Employees tab for each account. 2. Call `getActiveEmployeesReport` with each session. | Only `superadmin`, `admin`, and `hr_manager` are allowed. Others do not see the tab and direct actions return `forbidden`. | |
| S4-REP-011 | All Employees permission boundaries | HR-manager, product-manager, sales-manager, and other authenticated accounts | 1. Inspect All Employees tab for each account. 2. Call `getAllEmployeesReport` with each session. | Only `superadmin`, `admin`, and `hr_manager` are allowed. Others do not see the tab and direct actions return `forbidden`. | |
| S4-REP-012 | Employee Job History permission and self-scope | HR-manager, linked non-HR employee, unlinked non-HR account, and other role accounts; separate histories for Employee A and B | 1. Open report as each account. 2. Call `getEmployeeJobHistoryReport` directly. 3. Compare returned history IDs. | HR roles can see all employee histories. Any authenticated linked employee can see the tab but only their own history through RLS. Unlinked users and unauthenticated users cannot see another employee's history; denied action returns `forbidden` or redirects to `/login`. | |
| S4-REP-013 | Top Customers permission boundaries | Sales-manager, HR-only, product-manager-only, and other authenticated accounts | 1. Inspect tab visibility. 2. Call `getTopCustomersReport` using each session. | Only sales managers (`superadmin`, `admin`, `sales_rep`, `crm_agent`) can access the report. Other roles' tabs are hidden and direct actions return `forbidden`. | |
| S4-REP-014 | Top Products permission boundaries | Sales-manager, HR-only, product-manager-only, and other authenticated accounts | 1. Inspect tab visibility. 2. Call `getTopProductsReport` using each session. | Only sales managers can access the report. Other roles' tabs are hidden and direct actions return `forbidden`. | |
| S4-REP-015 | Top Sales permission boundaries | Sales-manager, HR-only, product-manager-only, and other authenticated accounts | 1. Inspect tab visibility. 2. Call `getTopSalesReport` using each session. | Only sales managers can access the report. Other roles' tabs are hidden and direct actions return `forbidden`. | |
| S4-REP-016 | Apply inclusive UTC sales date range | Completed sales exactly at start/end UTC day boundaries and just outside the date range | 1. Set From date and Through date. 2. Generate each of the three sales reports. 3. Compare included sales and derived totals. | Selected dates are inclusive UTC calendar days; the start uses midnight UTC and the end includes the whole date. Sales just before/after the range are excluded. Non-completed sales are excluded. The summary shows `{startDate} through {endDate} (UTC) · Top {N}`. | |
| S4-REP-017 | Validate sales date ranges | Sales-manager account | 1. Try blank dates, malformed dates, impossible calendar dates, and a start date later than end date via a controlled report-action call. 2. In the UI, verify required/date min/max constraints. | Invalid inputs are rejected by server action; the report displays `Enter a valid date range and Top N value, then try again.` The browser prevents missing or reversed-date submissions when native constraints apply. | |
| S4-REP-018 | Verify Top N options, default, and row limits | Sales-manager account; fixture rankings contain at least 25 results | 1. Inspect default filter and choices. 2. Generate each sales report for Top N values 5, 10, 25, and 50. 3. Compare count and ranking. | Default is 10; only 5, 10, 25, and 50 are offered. Each report returns no more than the chosen number, ranked correctly; fewer than N qualifying records returns all qualifying records. Unsupported values are rejected and show the invalid-filter message. | |
| S4-REP-019 | Filter Product Master List by search and category | Product Master List has products with known SKU/name/category | 1. Search by full and partial SKU/name and by category text. 2. Select a category. 3. Combine search and category filters. | Search is case-insensitive and matches SKU, product name, or category text; category selection further restricts results. Matching rows remain accurate. If none match but source rows exist, display `No records match the selected filters.` | |
| S4-REP-020 | Filter Active Employees and All Employees | HR-manager account; distinct employees by name/code/position/department and active/archived statuses | 1. Search by name, employee number, position, and department. 2. Select a department. 3. In All Employees, select Active and Archived status. 4. Repeat in Active Employees. | Search and department selection combine; All Employees status filter shows only the chosen record status. Active Employees remains limited to active records and has no status selector. No matches show `No records match the selected filters.` | |
| S4-REP-021 | Filter Employee Job History | HR-manager account; history entries span dates and employees/positions | 1. Search employee number/name/position/department. 2. Set Effective from and Effective through. 3. Test inclusive boundary dates and one-sided/blank ranges. | Search matches the listed fields, case-insensitively. Date filters apply inclusively to `effective_date`; blank bounds are unbounded. No matching rows show `No records match the selected filters.` | |
| S4-REP-022 | Empty report and empty-filter messages | Authorized accounts and fixtures that yield zero source rows or zero filter matches | 1. Open a report with no source rows. 2. For reports with rows, set a filter that matches none. 3. For sales reports, select a range without completed sales. | Zero source/qualifying rows show `No report records are available yet.` Existing rows filtered to zero show `No records match the selected filters.` Sales reports show the no-records message when no completed sales qualify. | |
| S4-REP-023 | Loading, error, and retry states | Controlled test environment can delay/fail report data requests | 1. Load a report under delayed response. 2. Simulate an action failure and a revoked permission. 3. Click Retry after a failure. | Loading state reads `Loading report data…`. Failed load displays `This report could not be loaded. Please try again.` with Retry. Revoked permission displays `You no longer have permission to view this report.` Retry requests data again; no failed load is represented as an empty successful result. | |
| S4-REP-024 | Print Product Master List | Product Master List has multiple rows and optional filters applied | 1. Select Product Master List and apply filters. 2. Click Print. 3. Inspect print preview and printed page. | Browser print dialog opens. The selected report title/count and filtered table rows/columns print legibly. Workspace header/sidebar, report tabs, print controls, and filters are hidden. | |
| S4-REP-025 | Print Active Employees | Active Employees has multiple rows | 1. Select Active Employees. 2. Click Print and inspect preview. | Print dialog opens and the selected Active Employees title/count/table are readable and complete; navigation, report tabs, buttons, and filters are hidden. | |
| S4-REP-026 | Print All Employees | All Employees has records with nullable dates/status fields | 1. Select All Employees. 2. Click Print and inspect preview. | Print dialog opens and all displayed columns/rows, including separation date and record status, remain readable; navigation, report tabs, buttons, and filters are hidden. | |
| S4-REP-027 | Print Employee Job History | Employee Job History has rows and optional date/search filters | 1. Select Employee Job History and apply filters. 2. Click Print and inspect preview. | Print dialog opens and the active report's title/count and filtered table print legibly; navigation, report tabs, buttons, and filters are hidden. | |
| S4-REP-028 | Print Top Customers | Top Customers has ranked rows and a date range/Top N selection | 1. Generate Top Customers. 2. Click Print and inspect preview. | Print dialog opens with report title/count, selected UTC range and Top N summary, and ranked table. Controls and filters are hidden; data remains legible. | |
| S4-REP-029 | Print Top Products | Top Products has ranked rows and a date range/Top N selection | 1. Generate Top Products. 2. Click Print and inspect preview. | Print dialog opens with report title/count, selected UTC range and Top N summary, and ranked table. Controls and filters are hidden; data remains legible. | |
| S4-REP-030 | Print Top Sales | Top Sales has ranked rows and a date range/Top N selection | 1. Generate Top Sales. 2. Click Print and inspect preview. | Print dialog opens with report title/count, selected UTC range and Top N summary, and ranked table. Controls and filters are hidden; data remains legible. | |
| S4-REP-031 | Save Product Master List as PDF | Product Master List has data | 1. Select Product Master List. 2. Click Save as PDF. 3. Select Save as PDF in browser print destination and save to an approved QA location. 4. Open and inspect the saved file. | Browser print dialog opens; PDF contains the selected report's title/count and table without workspace navigation, report tabs, filters, or action buttons. The saved PDF opens and all columns/rows are readable. | |
| S4-REP-032 | Save Active Employees as PDF | Active Employees has data | 1. Select Active Employees. 2. Click Save as PDF. 3. Choose Save as PDF and inspect the saved file. | PDF contains the selected report title/count and complete, readable employee table; navigation, tabs, filters, and action buttons are absent. | |
| S4-REP-033 | Save All Employees as PDF | All Employees has active and archived data | 1. Select All Employees. 2. Click Save as PDF. 3. Choose Save as PDF and inspect the saved file. | PDF includes the record status and separation date columns with readable data and excludes navigation, tabs, filters, and action buttons. | |
| S4-REP-034 | Save Employee Job History as PDF | Employee Job History has data | 1. Select Employee Job History. 2. Click Save as PDF. 3. Choose Save as PDF and inspect the saved file. | PDF contains readable job-history rows and columns for the selected report; navigation, tabs, filters, and action buttons are absent. | |
| S4-REP-035 | Save Top Customers as PDF | Top Customers has ranked data and filters applied | 1. Generate Top Customers. 2. Click Save as PDF. 3. Choose Save as PDF and inspect the saved file. | PDF contains the report title/count, UTC range and Top N summary, and readable ranked customer table; controls and filters are absent. | |
| S4-REP-036 | Save Top Products as PDF | Top Products has ranked data and filters applied | 1. Generate Top Products. 2. Click Save as PDF. 3. Choose Save as PDF and inspect the saved file. | PDF contains the report title/count, UTC range and Top N summary, and readable ranked product table; controls and filters are absent. | |
| S4-REP-037 | Save Top Sales as PDF | Top Sales has ranked data and filters applied | 1. Generate Top Sales. 2. Click Save as PDF. 3. Choose Save as PDF and inspect the saved file. | PDF contains the report title/count, UTC range and Top N summary, and readable ranked sales table; controls and filters are absent. | |

## Test Execution Record

Record a measurable result; do not mark a case Pass based only on source inspection.

| ID | Test Case | Environment / build | Tester / date | Outcome (Pass / Fail / Blocked / Not Run) | Actual Result / defect ID | Screenshot / evidence |
|---|---|---|---|---|---|---|
| S4-REP-001–037 | Accuracy, permission, filtering, empty/error, print, and PDF cases above | | | Not Run pending isolated QA environment | | |

### Screenshot and Evidence References

| Evidence ID | Test / bug ID | Route / sanitized fixture IDs / role | Description | File path or approved link | Captured by / date |
|---|---|---|---|---|---|
| | | | | | |

## Bug Report and Retest Log

Record one row for each defect reproduced at runtime. Include precise setup and enough steps for another tester to reproduce it. Do not report source-review observations as confirmed bugs without runtime evidence.

| Bug ID | Test Case | Severity / priority | Environment / build | Preconditions | Test Steps / reproduction steps | Expected Results | Actual Result | Evidence / status / retest |
|---|---|---|---|---|---|---|---|---|
| | | | | | | | | |

## Execution Summary

No report runtime or print/PDF tests were run while preparing this document. Test accounts, database fixtures, and a deployed QA environment were not confirmed. Treat all cases as not run until executed and record measured outcomes and any reproducible defects above.

| Item | Result |
|---|---|
| Environment URL / Supabase project | |
| Build / release / commit tested | |
| Tester / test dates | |
| Test case count | 37 |
| Pass count | 0 |
| Fail count | 0 |
| Blocked / not run count | 37 |
| Confirmed bugs | None recorded by runtime execution |
| Notes / additional defects | |
