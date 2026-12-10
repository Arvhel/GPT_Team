# Sales Entry and Line Items — Developer Handoff

## Deliverable

[Open the interactive Sales wireframe](../wireframes/s4-sales-entry-and-line-items.html). It is a standalone, local-only HTML preview that follows the existing Hope ERP shell, palette, typography, and spacing. It does not change the live Sales UI, call Supabase, or persist the illustrative records.

The prototype screen picker covers:

- Sales list with search by transaction number, customer, salesperson, or status; status filtering; and a filtered-empty result.
- New Sale with customer, salesperson, date, pending status, catalog-priced line items, quantity validation, and calculated subtotal/total.
- Sale details with transaction metadata, line-item add/edit/delete, recalculated amounts and total, plus locked completed/cancelled examples.
- Loading, no-sales, and request-error states.

All names, product records, transaction numbers, dates, and amounts in the preview are fictional sample data.

## Behavior and field guidance

### Sales list

- Keep the existing six-column table: transaction number, customer, salesperson, transaction date, total, and status.
- Search should match transaction number, customer, salesperson, and status. Status filtering should be combinable with search.
- Selecting a transaction number opens its details. The New Sale action opens the entry form.
- Show loading feedback while retrieving records, an empty-state call to action when there are no sales, and an explicit recoverable error with retry when retrieval fails. A search with no matches should explain how to clear or adjust filters.

### New sale

- Transaction number is assigned on successful save; it is not user-entered.
- Require customer, salesperson, transaction date, and at least one valid product line.
- Default the date to today and the status to Pending.
- Product selection provides the unit price resolved for the transaction date. Keep that value read-only; calculate each line amount as unit price × quantity and the order total as the sum of line amounts.
- Quantity must be a positive whole number and cannot exceed available stock. Recalculate amounts and total as products or quantities change.
- Creating or cancelling should preserve the application’s existing action and error-feedback patterns. Do not treat a failed save as success.

### Sale details and line items

- Show transaction number, customer, salesperson, date, and status in the metadata area.
- Each line shows product, SKU, unit price, quantity, and computed line amount.
- Allow add, edit, and delete while the transaction is Pending. Keep line items read-only for Completed or Cancelled sales, consistent with the existing flow.
- Recalculate the order total after every successful line-item mutation. Confirm destructive deletion using the project’s established confirmation pattern. Respect the existing 100-line-item limit.
- Surface validation and mutation failures in the page; do not silently discard edits.

## Existing implementation references

- [Sales list](../../app/sales/page.tsx)
- [New-sale page](../../app/sales/new/page.tsx)
- [New-sale form](../../app/sales/new/SaleForm.tsx)
- [Sale details](../../app/sales/%5Bid%5D/page.tsx)
- [Sale line-item management](../../app/sales/%5Bid%5D/SaleLineItems.tsx)
- [Sales styles](../../app/sales/sales-management.css)

The wireframe is a design/handoff deliverable, not a replacement for the existing routes or their server actions.
