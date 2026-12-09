# Sprint 2 — S2-TST-02 Product Management and Price History Test Cases

## Objective

Verify Product Management catalog behavior and define verification coverage for product price history, including effective-dated pricing. This document distinguishes behavior currently available in the application from requested behavior that is not yet implemented on the `main` baseline.

## Scope and References

- Product list: `/products`
- Product details: `/products/{product-id}`
- Create product: `/products/new`
- Edit product: `/products/{product-id}/edit`
- Product manager roles: `superadmin`, `admin`, and `product_manager`
- Product statuses: `draft`, `active`, `out_of_stock`, and `archived`
- Product archive (soft delete): available from the product details page; it sets status to `archived`.
- Price history: described in `docs/wireframes/product-price-history.html` and supporting SQL notes, but no price-history page, application handler, or price-history table definition is present in the current application/migrations. No effective-date input validation rules are implemented in the app.

Price history cases below are therefore requirements-based and blocked until the page, persistence layer, and validation rules are implemented. They do not assume an application route or unimplemented effective-date restrictions.

## Test Data

Use distinct SKUs and product records for each test where possible.

| Field | Valid test value | Notes |
|---|---|---|
| Product name | `Modular Storage Rack` | Required; maximum 200 characters |
| SKU | `HWF-204` | Required; maximum 64 characters; saved uppercase; must be unique |
| Description | `Steel storage rack, four shelves` | Optional; maximum 2,000 characters |
| Category | An existing category UUID | Optional; blank means Uncategorized |
| Unit price | `128.00` | Required; non-negative, up to 2 decimal places; maximum `9999999999.99` |
| Cost price | `82.00` | Optional; same numeric limits as unit price |
| Stock quantity | `20` | Required integer from `0` to `2,147,483,647` |
| Status | `active` | New-product form defaults to Active |
| Price effective time | `2026-12-01T09:00` | Illustrative wireframe value; price-history validation is not implemented |

## Test Cases

| ID | Feature / Test Case | Preconditions | Test Steps | Expected Results | Actual Result |
|---|---|---|---|---|---|
| PM-001 | View product list | Authenticated user has `superadmin`, `admin`, or `product_manager` role; products exist | 1. Open `/products`. 2. Review overview and product table. | The catalog loads with product/SKU, category, unit price, cost price, stock, status, and updated date. Overview counts reflect loaded products and statuses. | |
| PM-002 | View empty product list | Product manager is authenticated; no products exist | 1. Open `/products`. 2. Review the empty state. | “No products in the catalog yet” is displayed with an Add product action. | |
| PM-003 | View product details | Product manager is authenticated; product exists | 1. Open `/products`. 2. Select a product name or View. | `/products/{product-id}` displays SKU, name, description or “No description provided,” unit price, cost price or “Not set,” stock, status, and creation date. | |
| PM-004 | Invalid or missing product details | Product manager is authenticated | 1. Open `/products/not-a-valid-id`. 2. Open `/products/{valid-id-that-does-not-exist}` if available. | The details page returns a not-found result. | |
| PM-005 | Search by product name | Product manager is authenticated; products with distinct names exist | 1. Open `/products`. 2. Enter part of a product name. | Search is case-insensitive and partial; only matching products remain. Search applies as the input changes. | |
| PM-006 | Search by SKU | Product manager is authenticated; products have distinct SKUs | 1. Search for part or all of an SKU. | Products with matching SKUs remain visible; nonmatching products are hidden. | |
| PM-007 | Search by description | Product manager is authenticated; at least one product has a description | 1. Search for a word in the description. | Products with matching descriptions remain visible. | |
| PM-008 | Search by category | Product manager is authenticated; products belong to named categories | 1. Search for a category name. | Products whose category name matches remain visible. Uncategorized products are searched using the “uncategorized” value. | |
| PM-009 | Default Active status filter | Product manager is authenticated; products in multiple statuses exist | 1. Open `/products` without changing filters. | The status filter defaults to Active products and only `active` products are displayed. Overview counts still include all loaded statuses. | |
| PM-010 | Filter all statuses | Product manager is authenticated; products in each status exist | 1. Select All statuses. | Products with `draft`, `active`, `out_of_stock`, and `archived` statuses are shown. | |
| PM-011 | Filter each individual status | Product manager is authenticated; products in the selected statuses exist | 1. Select Draft, Active, Out of stock, and Archived in turn. | Each selection shows only products with that exact status. | |
| PM-012 | Filter by category | Product manager is authenticated; products exist in multiple categories and without a category | 1. Select a category. 2. Select Uncategorized. 3. Select All categories. | Each selection shows products assigned to the chosen category, products with no category, or products from any category, respectively. | |
| PM-013 | Combine search, status, and category filters | Product manager is authenticated; matching and nonmatching products exist | 1. Enter a search term. 2. Select a status. 3. Select a category. | Only products matching all selected criteria remain visible. | |
| PM-014 | Clear filters | Search or non-default filters are applied | 1. Click Clear filters. | Search clears, status returns to Active products, and category returns to All categories. | |
| PM-015 | Search/filter has no matches | Product manager is authenticated | 1. Enter a term or choose filters that match no products. | “No products match these filters” is displayed with filter reset options. | |
| PM-016 | Create product with valid values | Product manager is authenticated; chosen SKU is unused; optional category exists if selected | 1. Open `/products/new` or click Add product. 2. Enter valid required values. 3. Optionally enter description, cost, and category. 4. Submit Create product. | Product and its starting inventory are saved. SKU is trimmed and uppercased, optional blank description/cost are stored as null, and the user returns to `/products?message=created` with the success notice. | |
| PM-017 | Required name and SKU validation | Product manager is authenticated | 1. Submit the create form with a blank name. 2. Repeat with a blank SKU. | Submission is stopped; the corresponding field displays “Enter a product name.” or “Enter a SKU.” and receives focus. | |
| PM-018 | Name and SKU maximum lengths | Product manager is authenticated | 1. Enter a name longer than 200 characters and submit. 2. Enter an SKU longer than 64 characters and submit. | Submission is stopped with the corresponding 200-character name or 64-character SKU validation message. | |
| PM-019 | Description maximum length | Product manager is authenticated | 1. Enter more than 2,000 characters in Description. 2. Submit. | Submission is stopped with “Descriptions must be 2,000 characters or fewer.” | |
| PM-020 | Unit price validation | Product manager is authenticated | 1. Try blank, negative, more than two fractional digits, and a value above `9999999999.99`. 2. Submit each case. | Blank input shows “Enter a unit price.” Invalid numeric values show “Enter a non-negative price with no more than 2 decimal places.” | |
| PM-021 | Cost price validation | Product manager is authenticated | 1. Leave Cost price blank and submit a valid product. 2. Repeat with a negative, more-than-two-decimal, or over-limit value. | A blank cost is accepted as optional. Invalid cost values show the non-negative/two-decimal validation message. | |
| PM-022 | Stock quantity validation | Product manager is authenticated | 1. Try blank, negative, decimal, non-numeric, and greater-than-`2147483647` stock values. 2. Submit each case. | Invalid input is rejected with “Stock quantity must be a whole number between 0 and 2,147,483,647.” Zero and valid whole numbers are accepted. | |
| PM-023 | Category and status validation | Product manager is authenticated | 1. Confirm the form offers Uncategorized and available categories. 2. Confirm status options. 3. Submit an invalid category UUID or status directly to the server action. | Uncategorized is accepted; a valid category can be selected. Status choices are Draft, Active, Out of stock, and Archived, with Active as the create default. Invalid category/status is rejected. | |
| PM-024 | Duplicate SKU | Product manager is authenticated; an existing product uses the test SKU | 1. Create a product with the existing SKU, including a different letter case. | No duplicate is created. The form shows “That SKU is already in use. Choose a unique SKU.” | |
| PM-025 | Edit product | Product manager is authenticated; product exists | 1. Open `/products/{id}`. 2. Click Edit product. 3. Change product fields to valid values. 4. Click Save changes. | `/products/{id}/edit` is prefilled; product and inventory changes save; user returns to `/products?message=updated` and the list reflects the changes. | |
| PM-026 | Cancel product create or edit | Product manager is authenticated | 1. Change values on the create or edit form. 2. Click Cancel. | No changes are saved. Create returns to `/products`; edit returns to `/products/{id}`. | |
| PM-027 | Archive product (soft delete) | Product manager is authenticated; product is not already archived | 1. Open `/products/{id}`. 2. Click Archive product. | The record remains in the database with status `archived`; it is not physically deleted. The user returns to `/products?message=archived`. The active catalog excludes it by default, while the Archived filter can show it. No confirmation prompt is currently implemented. | |
| PM-028 | Restore archived product | Product manager is authenticated; product is archived | 1. Find the archived product using the Archived filter. 2. Open its details. 3. Look for and use Restore. | **Blocked on current implementation:** there is no restore handler or Restore control. The requested behavior is to set status back to `active` without creating a duplicate and show the product in Active products. | |
| PM-029 | Add price-history record | Product manager is authenticated; product exists; price-history implementation is deployed | 1. Open the product's Price history screen from its details. 2. Choose Add price record. 3. Enter unit price, optional cost price, effective date/time, and notes. 4. Save. | **Blocked on current implementation:** no price-history screen or add handler exists. The wireframe describes unit price, optional cost, effective date/time, and notes; successful implementation should save a record associated with the product and show it in the history. | |
| PM-030 | Edit price-history record | Product manager is authenticated; a price-history record exists; implementation is deployed | 1. Open Price history. 2. Edit a record's unit price, cost price, effective date/time, or notes. 3. Save. | **Blocked on current implementation:** no price-history screen or edit handler exists. After implementation, the selected record should be updated without changing other history records. | |
| PM-031 | Delete price-history record | Product manager is authenticated; a price-history record exists; implementation is deployed | 1. Choose Delete on a history row. 2. Confirm deletion. | **Blocked on current implementation:** no price-history delete handler exists. The wireframe requires confirmation; deleting a history row should not hard-delete or otherwise remove the product, and should not directly change the product's base catalog price. | |
| PM-032 | Effective date/time validation | Product manager is authenticated; price-history implementation is deployed | 1. Try a missing or malformed effective date/time. 2. Try valid past, current, and future timestamps. 3. Record how duplicate timestamps are handled. | **Blocked pending implementation and validation rules:** the wireframe uses a date-time field and the SQL lookup note defines `effective_at` as `TIMESTAMPTZ`; no application/server validation, duplicate-date policy, or past/future restriction is implemented in this branch. Do not treat any additional restriction as a pass criterion until specified. | |
| PM-033 | Current price uses latest effective history record | Product and price-history data exist; a history lookup is available | 1. Create history entries before, at, and after the as-of time. 2. Request current price at a time between entries. | The SQL design note for `get_product_price_as_of` selects the latest record with `effective_at <= as_of time`; a future-dated record must not become current before its effective time. **Blocked in app:** this lookup is not wired to an application page or handler on the current baseline. | |
| PM-034 | Current price fallback and equal effective timestamps | Product exists; history lookup and relevant records exist | 1. Query a time before any history record. 2. Add two records with the same effective timestamp and query at/after that timestamp. | The SQL design note falls back to the product's base unit/cost price when no history entry is yet effective. For equal effective times it selects the later-created record. **Blocked in app:** the lookup and history persistence are not wired into the current application. | |
| PM-035 | Add/Edit/Archive permissions | Authenticated accounts are available for each role | 1. Sign in as `superadmin`, `admin`, and `product_manager`; inspect Add product, Edit, and Archive controls and perform each action. 2. Repeat as `user`, `sales_rep`, `crm_agent`, and `hr_manager`. | The three product-manager roles can add, edit, and archive. Other authenticated roles cannot manage products; `/products` shows the access-denied message and direct create/update/archive actions do not change data. | |
| PM-036 | Unauthenticated product access | User is signed out | 1. Open `/products`, `/products/new`, and a product details/edit URL. | Product access checks redirect the unauthenticated user to `/login`. | |
| PM-037 | Price-history Add/Edit/Delete permissions | Product manager and non-manager authenticated accounts are available; price-history feature is deployed | 1. Sign in as each manager role and inspect Add, Edit, and Delete. 2. Repeat as non-manager roles. 3. Attempt each operation directly, bypassing hidden controls. | **Blocked on current implementation:** no price-history actions or access handler exists. Once implemented, Add/Edit/Delete must be available only to `superadmin`, `admin`, and `product_manager`; direct requests by other roles must be rejected server-side and must not change data. | |

## Execution Summary

| Item | Result |
|---|---|
| Environment URL | |
| Build / release tested | |
| Tester | |
| Test date | |
| Pass count | |
| Fail count | |
| Blocked / not executed count | |
| Notes / defects | |
