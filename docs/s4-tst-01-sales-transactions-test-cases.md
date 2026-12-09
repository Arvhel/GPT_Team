# Sprint 4 — S4-TST-01 Sales Transactions Test Cases

## Objective

Verify Sales transaction creation and retrieval, automatic transaction numbering, customer and salesperson selection, sale line-item lifecycle, effective-dated product pricing, amount calculations, and validation. These cases distinguish observed implementation behavior from requirements that still need runtime execution.

## Scope and References

- Sales list: `/sales`
- Create sale: `/sales/new`
- Sale details and line items: `/sales/{sale-id}`
- Sales access roles: `superadmin`, `admin`, `sales_rep`, and `crm_agent`, as defined by `is_sales_manager()`.
- New transactions are created with status `pending`. The transaction date is the database-generated `sales.created_at` timestamp; the create page displays the current UTC date but does not provide an editable transaction-date field.
- Transaction number is database-generated as `SALE-` followed by the sale UUID in uppercase with hyphens removed. It is not a user-entered sequential number.
- New-sale choices include active customers, active products with positive inventory, and employees whose record status and employment status are both active.
- Price-history setup and price-as-of lookup: product details at `/products/{product-id}`; see [price-history UI](../app/products/product-price-history.tsx), [price-history validation](../app/products/product-price-validation.ts), [price-history actions](../app/actions/product-price-history.ts), and [price lookup/RPC migration](../supabase/migration/product_management_integration.sql).
- Sales implementation: [sales list](../app/sales/page.tsx), [new-sale page](../app/sales/new/page.tsx), [new-sale form](../app/sales/new/SaleForm.tsx), [sale details page](../app/sales/%5Bid%5D/page.tsx), [line-item UI](../app/sales/%5Bid%5D/SaleLineItems.tsx), [sales actions](../app/actions/sales.ts), [sales access checks](../utils/supabase/sales-access.ts), [database types](../utils/supabase/database.types.ts), and [sales schema/RPCs](../supabase/migration/sales_management.sql).
- Related regression coverage: S3-TST-05 `RG-033` requires active customer/product selections, an effective price, correct sale detail, and inventory reservation.

## Test Data and Setup

Use an isolated test database and disposable records. Sale creation and line-item mutations reserve or release inventory; do not run these cases against production or shared live inventory.

| Field | Suggested test data | Notes |
|---|---|---|
| Sales-manager account | Account with `superadmin`, `admin`, `sales_rep`, or `crm_agent` role | Account must have an authenticated session and permission to manage sales. |
| Customer | Active customer, e.g. `S4 QA Customer` | Only active customers are offered for a new sale. Keep a separate archived customer for rejection checks. |
| Salesperson | Active employee whose employment status is `active` | Both employee record status and employment status must be active. |
| Product A | Active product, SKU `S4-QA-A`, catalog unit price `$100.00`, stock 40 | Keep a separate archived/inactive product and a product with zero stock for option-filter checks. |
| Product A history | `$90.00` effective before the sale timestamp; `$120.00` effective after it | Enter effective date/time in UTC through `/products/{product-id}`. This distinguishes price-as-of behavior from catalog price. |
| Product B | Active product, SKU `S4-QA-B`, known catalog and history prices, stock 25 | Use for multi-line totals, edit-to-another-product, and inventory-release checks. |
| Sale fixture | Pending sale with known `created_at`, customer, salesperson, and line items | Use separate fixtures for pending, completed, and cancelled line-item lock checks. |
| Evidence | Synthetic IDs, screenshots with personal data redacted, app build/commit | Capture the before/after stock balance and stored line item/transaction values. |

## Calculation and Validation Rules to Verify

- Product price lookup uses the latest `product_price_history` row whose `effective_at <= sales.created_at`, ordered by `effective_at DESC, created_at DESC`. The cutoff is inclusive. If there is no eligible history row, the lookup falls back to `products.unit_price`.
- The existing-sale line-item RPC resolves price using the saved sale's `created_at`; a later price effective date must not change that sale's unit price.
- Quantity is a positive whole number, at most `2,147,483,647`, and cannot exceed available inventory. New-sale UI also constrains quantity to the selected product's current stock.
- A sale contains 1–100 line items. Each product can be selected once in the new-sale draft; line-item controls on an existing sale allow product selection for an add/edit operation.
- Each line subtotal is `round(unit_price * quantity, 2)`. The transaction total is the sum of stored line subtotals and is limited to `9,999,999,999.99`.
- Sale line items can only be changed while the sale is `pending`. Adding/editing uses the price effective at the transaction timestamp; deleting a line restores its reserved stock and recalculates the total.
- The new-sale form displays a catalog price and currently sends `products.unit_price` to the creation RPC. See candidate `S4-CAND-001` below; its expected effective-date result requires runtime confirmation.

## Test Cases

Leave Actual Result empty until the test has been executed. Record `Not Run`, `Blocked`, `Pass`, or `Fail` in the execution summary; source inspection alone is not a runtime pass.

| ID | Feature / Test Case | Preconditions | Test Steps | Expected Results | Actual Result |
|---|---|---|---|---|---|
| S4-SALE-001 | Open sales list | Authenticated sales manager; existing sales or empty dataset | 1. Open `/sales`. 2. Review the transaction list and New Sale control. | The sales list loads for an authorized role. Each row identifies transaction number, customer, salesperson, transaction date, total, and status. New Sale is available to sales managers. | |
| S4-SALE-002 | Open create-sale page | Authenticated sales manager | 1. Open `/sales/new`. 2. Review transaction details and form controls. | The page displays transaction number as “Assigned on save,” a non-editable transaction date, initial Pending status, required customer and salesperson selectors, and one initial line item. There is no editable transaction-date or transaction-number input. | |
| S4-SALE-003 | Restrict sales access | Signed-out browser and authenticated non-sales-manager account | 1. Open `/sales` and `/sales/new` while signed out. 2. Repeat as an authenticated role outside the sales-manager set. | Signed-out access must not return sale data and should redirect to `/login`. A signed-in user without sales-manager permission is redirected to `/sales?error=forbidden`; no sale data or mutation is returned. Record a generic route error instead of redirect as a failure and link it to `S4-CAND-002`. | |
| S4-SALE-004 | Filter new-sale choices | Active and archived customers; active/inactive employees; active, archived, and out-of-stock products exist | 1. Open `/sales/new`. 2. Inspect Customer, Salesperson, and Product options. | Only active customers, employees with both `status=active` and `employment_status=active`, and active products with positive inventory are offered. The page shows its applicable empty-state message if no active customer, product, or salesperson exists. | |
| S4-SALE-005 | Select customer and salesperson | At least two eligible customers and salespeople exist | 1. Open `/sales/new`. 2. Select a customer and salesperson. 3. Confirm the selected values remain visible before save. | The selected customer and salesperson are associated with the transaction on successful save. Customer options show name/email; salesperson options show full name and email when available. | |
| S4-SALE-006 | Automatic transaction number generation | Authorized user; valid new-sale fixture | 1. Before saving, confirm no editable transaction number is offered. 2. Create the sale. 3. Open its detail page and list row. | The database assigns a unique number of the form `SALE-` plus 32 uppercase hexadecimal characters derived from the generated UUID. The same number appears in the list and details; the user cannot choose or edit it. | |
| S4-SALE-007 | Transaction timestamp and displayed date | Authorized user; record the test time in UTC | 1. Open `/sales/new` and record the displayed UTC date. 2. Create a sale. 3. Compare the detail/list timestamp with the saved `sales.created_at`. | The saved database `created_at` is the authoritative transaction timestamp used for price lookup. The create page has no user-editable date. Account for local-time rendering when comparing a timestamp close to midnight UTC. | |
| S4-SALE-008 | Add products to a new-sale draft | Active products with positive stock; at least two products available | 1. Select an item product. 2. Click Add item. 3. Select a second product and set valid quantities. | Each draft row has Product and Quantity controls and shows Unit price and Line amount. A product already selected in another draft row is not offered again. Add item is disabled at the available-product count or 100 rows, whichever comes first. | |
| S4-SALE-009 | Required customer, salesperson, product, and line | Authorized user; new-sale form open | 1. Leave customer or salesperson unselected, then leave a line product unselected. 2. Try to submit using the UI. 3. Separately test a direct invalid server-action invocation in a controlled test harness. | The Create sale button remains disabled unless all required selections and line quantities are valid. Invalid direct server input is rejected with `Choose an active customer, an active salesperson, and valid products and quantities.` No sale or stock reservation is created. | |
| S4-SALE-010 | Validate positive whole-number quantity | Authorized user; active product with known stock | 1. Try blank, zero, negative, fractional, and greater-than-`2,147,483,647` quantities. 2. Try a value greater than available stock. 3. Observe submit eligibility and attempt server validation in a controlled test. | Invalid quantities cannot be submitted by the UI. Quantity must be a positive safe integer no greater than `2,147,483,647` or available stock. An insufficient-stock save is rejected with `Some selected products do not have enough stock. Update the quantities and try again.` No partial sale or reservation remains. | |
| S4-SALE-011 | Require at least one line item | Authorized user; controlled test harness for direct RPC validation | 1. Submit an empty item array directly to `create_sale_transaction`. 2. Verify sale and inventory state. | The database rejects a sale with zero items (`A sale must contain between 1 and 100 line items.`). No sale is saved and no inventory changes. The UI starts with one line and prevents removing the final draft line. | |
| S4-SALE-012 | Create a sale with valid selections and line items | Active customer and salesperson; active product with sufficient stock; isolated test fixture | 1. Select customer and salesperson. 2. Add one or more products with valid quantities. 3. Record stock before save. 4. Click Create sale. | Sale saves with pending status, selected customer/salesperson, at least one line, calculated total, and generated transaction number. Reserved inventory decreases by each saved quantity. The app returns to `/sales?message=created` and shows `Sale created successfully.` | |
| S4-SALE-013 | Price as of transaction date on initial creation | Product has catalog price different from an effective history price; known transaction timestamp can be captured | 1. Add a history record effective before the sale and another effective after it. 2. Open `/sales/new`; note the displayed unit price. 3. Create a sale with the history-bearing product. 4. Compare stored line `unit_price` with the latest history row effective at or before `sales.created_at`. | Initial sale line uses the price resolved as of the saved transaction timestamp, not a different current catalog price or future history price. | |
| S4-SALE-014 | Effective-date lookup for an existing sale line | Pending sale with known `created_at`; product has history records before and after that timestamp | 1. Open `/sales/{sale-id}`. 2. Inspect available product prices. 3. Add a history-bearing product as a line item. 4. Compare saved unit price with the history rows. | The most recent history record where `effective_at <= sales.created_at` is selected; a later/future record is ignored. The same result is persisted by the server-side save operation. | |
| S4-SALE-015 | Inclusive cutoff, tie-break, and fallback price | Products have (a) a price effective exactly at sale timestamp, (b) multiple records at the same effective time, and (c) no history effective before the sale | 1. Add/edit a line for each fixture. 2. Compare the result to `get_product_prices_as_of` at the sale's `created_at`. | A record effective exactly at the timestamp is eligible. Equal effective timestamps resolve to the later-created row. With no eligible history, the product's base `unit_price` is used. | |
| S4-SALE-016 | Price change after sale does not rewrite saved line | Existing sale has a saved line; add a newer price-history row effective after its transaction timestamp | 1. Record the original line price. 2. Add a later-effective history entry. 3. Refresh the sale details. 4. Edit the existing line quantity or reselect its product and save. | The saved sale line continues to use the price effective at the original transaction timestamp. A later price history entry does not retroactively alter the sale or its line amount. | |
| S4-SALE-017 | Verify line amount calculation | Product price has at most two decimal places; known integer quantity | 1. Add a product at a known applicable unit price. 2. Set quantity to a known positive integer. 3. Compare preview and saved subtotal. | Line amount equals `round(unit_price * quantity, 2)` and is displayed in USD. The saved quantity, unit price, and subtotal agree with the preview and stored sale-item record. | |
| S4-SALE-018 | Verify transaction total calculation | Pending sale with multiple line items and known prices/quantities | 1. Add at least two items. 2. Sum each stored line subtotal. 3. Compare the sum with the displayed Order total and `sales.total_amount`. | Transaction total equals the sum of the line subtotals and is displayed in USD. | |
| S4-SALE-019 | Edit line-item quantity | Pending sale with a line item and sufficient stock for the adjusted quantity | 1. Open the sale detail page and choose Edit. 2. Change quantity. 3. Save changes. 4. Verify unit price, subtotal, transaction total, and inventory. | The line item updates successfully with the transaction-date price, recalculated subtotal and total, and stock reservation adjusted by the quantity difference. The UI shows `Line item updated successfully.` | |
| S4-SALE-020 | Edit line-item product | Pending sale has a line; replacement product is active and has sufficient stock | 1. Edit the line and choose another product. 2. Save. 3. Verify product, SKU, price-as-of-date, subtotal, total, and both inventory balances. | The line is associated with the selected active product; its unit price is resolved for the sale timestamp. The previous reservation is released, the new one reserved, and totals are recalculated. | |
| S4-SALE-021 | Delete line item | Pending sale with at least one item and sufficient inventory headroom | 1. Click Delete on a line and confirm the prompt. 2. Verify remaining lines, transaction total, and inventory. | The selected item is removed, its reserved quantity is restored to stock, and the total is recomputed. The UI shows `Line item deleted successfully.` Cancelling the confirmation leaves data unchanged. | |
| S4-SALE-022 | Keep line items locked for non-pending sales | Sale fixtures with `completed` and `cancelled` statuses; sales manager account | 1. Open each sale. 2. Inspect add/edit/delete controls. 3. Attempt a direct line-item RPC mutation in a controlled test. | Line-item controls are hidden for completed/cancelled sales and a notice says `Line items are locked after a sale is completed or cancelled.` Server-side mutation is rejected with `Line items can only be changed while the sale is pending.` No sale, line, or inventory data changes. | |
| S4-SALE-023 | Enforce the 100-line limit | Pending sale with 99 line items and sufficient active products/inventory | 1. Add the 100th item. 2. Try to add a 101st item through UI and controlled direct action. | The 100th line is allowed. The UI stops further additions and shows `This sale has reached the 100-line-item limit.` A direct over-limit request is rejected with `A sale cannot contain more than 100 line items.` | |
| S4-SALE-024 | Reject unavailable product, customer, or salesperson | Controlled test fixture where an option becomes inactive after page load, or direct invalid-ID request | 1. Open the form with valid options. 2. Deactivate or replace one option before submit, or submit an invalid/inactive selection directly. 3. Check transaction and inventory state. | The server rejects the stale/inactive selection. Customer/salesperson errors are surfaced as `Select an active customer and try again.` / `Select an active salesperson and try again.` An inactive product yields `A selected product is no longer active. Refresh the page and try again.` Nothing is partially committed. | |
| S4-SALE-025 | Handle catalog price change between load and save | Product's catalog `unit_price` changes after the create form loads; isolated fixture | 1. Open `/sales/new` and note the offered price. 2. Change the product catalog price before submitting. 3. Submit the sale and inspect saved state. | The stale price is rejected with `A product price changed. Refresh the page and try again.` Refreshing provides the new option value. No sale or inventory reservation is left behind. | |
| S4-SALE-026 | Save and retrieve a transaction | Sale created successfully with known customer, salesperson, date, items, and total | 1. Return to `/sales`. 2. Locate the transaction row. 3. Open `/sales/{sale-id}`. 4. Refresh both views. | The row and detail page show the same transaction number, customer, salesperson, transaction timestamp, status, total, and line items. Saved unit prices, quantities, and subtotals persist after refresh. | |
| S4-SALE-027 | Refresh list and details after line mutation | Pending sale was edited or a line was added/deleted | 1. Complete a successful add, edit, or delete. 2. Refresh `/sales/{sale-id}` and `/sales`. | Refreshed data reflects persisted line contents, recalculated transaction total, and current inventory. No stale preview or duplicate line is shown. | |
| S4-SALE-028 | Handle missing stock information or database failure | Controlled test environment can simulate missing inventory or a failed database call | 1. Add/edit a line with a product lacking an inventory row, or simulate a save failure. 2. Verify user feedback and persistence. | Missing stock information is reported as `Stock information is unavailable for a selected product.` Unexpected failures display the operation-specific retry message. The transaction, line item, total, and inventory remain consistent with the transaction rollback. | |

## Source-Review Candidates for Runtime Confirmation

These are candidates for execution and triage, not confirmed runtime defects. Do not mark a test failed or assign a developer until the behavior is reproduced against an isolated test deployment.

| Candidate ID | Case | Preconditions | Test Steps / reproduction steps | Expected Results | Actual Result | Severity / priority | Status / evidence |
|---|---|---|---|---|---|---|---|
| S4-CAND-001 | S4-SALE-013 | Active product whose `products.unit_price` differs from the history price effective at the expected sale timestamp; active customer and salesperson; isolated database | 1. Ensure Product A has a history price effective before the sale timestamp and a future-effective price after it. 2. Open `/sales/new` and note the product's displayed unit price. 3. Create a sale with quantity 1. 4. Open sale details and compare the stored line price to `get_product_prices_as_of` at `sales.created_at`. | The initial line item should use the most recent product price effective at or before the transaction timestamp. | Runtime not executed. Source inspection: `getSaleCreationOptions()` selects `products.unit_price`; `SaleForm` sends that value as `unitPrice`; `create_sale_transaction` compares it to `products.unit_price` and stores the catalog value. That initial creation path does not call `get_product_prices_as_of`. Later add/edit operations resolve price as of `sale.created_at`. | Triage pending; do not assign until runtime confirmation | Source references: [sales actions](../app/actions/sales.ts), [new-sale form](../app/sales/new/SaleForm.tsx), [sales RPC](../supabase/migration/sales_management.sql), and [price lookup RPC](../supabase/migration/product_management_integration.sql). Screenshot not captured. |
| S4-CAND-002 | S4-SALE-003 | Fresh/private browser context with no Supabase session; local or test app available | 1. Open `/sales`. 2. Repeat at `/sales/new` and a known `/sales/{sale-id}` route. 3. Observe whether each route redirects, displays an error, or returns any sale data. | Unauthenticated requests must not return sales data and should redirect to `/login`. | Runtime not executed. Source inspection: `getSalesAccess()` throws `Unable to verify your account. Please try again.` when `auth.getUser()` returns an error, before checking for a missing user; this may render the Sales module error state instead of reaching the `/login` redirect. The equivalent HR helper has a previously recorded no-session failure, but Sales routes have not been tested. | Triage pending; do not assign until runtime confirmation | Source references: [sales access checks](../utils/supabase/sales-access.ts) and [Sales error boundary](../app/sales/error.tsx). Screenshot not captured. |

### New Bug Report Template

Create one report per distinct confirmed defect. Include the environment/build, role, sanitized IDs, evidence, and severity/priority proposal. Do not include credentials, session tokens, or real customer/employee personal information.

| Bug ID / title | Module / test case | Environment / build / role | Preconditions | Test Steps / reproduction steps | Expected Results | Actual Result | Severity / priority | Assigned developer / status | Screenshot / evidence reference |
|---|---|---|---|---|---|---|---|---|---|
| | | | | | | | | | |

## Test Execution Record

| ID | Test Case | Environment / build | Tester / date | Outcome (Pass / Fail / Blocked / Not Run) | Actual Result / defect ID | Screenshot / evidence |
|---|---|---|---|---|---|---|
| S4-SALE-001–028 | Sales transaction and line-item cases above | | | Not Run pending isolated test account/database | | |

### Screenshot and Evidence References

| Evidence ID | Test / candidate ID | Route / sanitized record IDs / role | Description | File path or approved link | Captured by / date |
|---|---|---|---|---|---|
| | | | | | |

## Execution Summary

No sale-creation or line-item mutation was executed while preparing this document. Those operations change inventory, and no isolated test account/database or disposable transaction fixtures were confirmed. Treat the cases as not run until a tester can safely execute them; record measured results rather than assuming the source implementation passed.

| Item | Result |
|---|---|
| Environment URL / Supabase project | |
| Build / release / commit tested | |
| Tester / test dates | |
| Test case count | 28 |
| Pass count | 0 |
| Fail count | 0 |
| Blocked / not run count | 28 |
| Confirmed bugs | None recorded by runtime execution |
| Source-review candidates requiring execution | S4-CAND-001, S4-CAND-002 |
| Notes / additional defects | |
