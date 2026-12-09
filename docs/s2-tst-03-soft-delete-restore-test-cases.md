# Sprint 2 — S2-TST-03 Soft Delete and Restore Test Cases

## Objective

Verify that customer and product records can be soft deleted (archived), excluded from active lists without physical removal, and restored where supported. Verify confirmation prompts, related-record behavior, and error messages.

## Scope and References

- Customer list: `/customers`; customer details: `/customers/{customer-id}`
- Product list: `/products`; product details: `/products/{product-id}`
- Customer soft delete is implemented by changing `status` from `active` to `archived`. The customer list defaults to All statuses, so use its Active filter to verify exclusion.
- Product soft delete is implemented by changing `status` to `archived`. The product list defaults to Active products and also offers Archived and All statuses filters.
- Customer archive and restore controls use browser confirmation prompts. Product archive currently has no confirmation prompt.
- Customer restore is implemented. Product restore is not implemented: archived product details have no Restore control, and there is no restore handler.
- The application does not physically delete customer or product rows. The legacy `deleted_at` views in migration notes refer to other/older CRM schemas and are not the current app's archive mechanism.
- A `sales.customer_id` foreign key and `sale_items.product_id` foreign key both use `ON DELETE RESTRICT`. These constraints apply to physical deletion, not to the app's status-based archive operations.
- Customer managers: `superadmin`, `admin`, `sales_rep`, and `crm_agent`. Product managers: `superadmin`, `admin`, and `product_manager`.

Cases that identify behavior missing from the current product implementation are labeled as gaps. Keep the Actual Result column blank until a tester executes the case.

## Test Data

Use test-only records and retain their IDs for database verification.

| Record | Suggested setup |
|---|---|
| Customer A | Active customer with no related sales |
| Customer B | Active customer with at least one pending sale |
| Product A | Active product with no sale items |
| Product B | Active product used by at least one line item in a pending sale |

## Test Cases

| ID | Feature / Test Case | Preconditions | Test Steps | Expected Results | Actual Result |
|---|---|---|---|---|---|
| SD-001 | Archive an active customer | Signed in as a customer manager; Customer A is active | 1. Open `/customers`. 2. Click Archive for Customer A. 3. Inspect the browser confirmation text. 4. Confirm. | A browser confirmation displays `Archive {customerName}? You can restore this customer later.` On confirmation, the same customer record is updated to `archived`, not physically removed. Redirect is `/customers?message=archived` and the list shows `Customer archived successfully.` | |
| SD-002 | Cancel customer archive | Signed in as a customer manager; customer is active | 1. Click Archive. 2. Cancel the browser confirmation. 3. Refresh the list and inspect the record. | No archive action is submitted. The customer's status remains `active` and the record remains in the list. | |
| SD-003 | Exclude archived customer from Active filter, retain in All statuses | Customer is archived | 1. Open `/customers`. 2. Select Active. 3. Select All statuses. | The archived customer is absent while Active is selected. It is still present with status `archived` under All statuses, confirming that archive did not permanently remove it. | |
| SD-004 | Restore an archived customer | Signed in as a customer manager; customer is archived | 1. Click Restore for the customer. 2. Inspect the browser confirmation. 3. Confirm. | A browser confirmation displays `Restore {customerName} to the active customer list?` On confirmation, status changes to `active`. Redirect is `/customers?message=restored` and the list shows `Customer restored successfully.` | |
| SD-005 | Cancel customer restore | Signed in as a customer manager; customer is archived | 1. Click Restore. 2. Cancel the browser confirmation. 3. Refresh the list. | No restore action is submitted. The customer remains `archived`. | |
| SD-006 | Restored customer reappears in Active list | Customer restore completed | 1. Select Active on `/customers`. 2. Search for the restored customer. | The customer appears with status `active`; its existing ID and customer details are retained. | |
| SD-007 | Archive customer with an existing pending sale | Signed in as a customer manager; Customer B has a pending sale | 1. Archive Customer B and confirm the prompt. 2. Verify the customer status and the existing sale record. | Current behavior: archive succeeds because the action only updates customer status and contains no child-record check. The customer row and pending sale remain stored; the sale's customer reference remains valid. This is not a permanent delete. | |
| SD-008 | Hard-delete customer with a related sale | Database test access is available; Customer B has a related sale | 1. Attempt a physical `DELETE` of Customer B using a privileged database test role. 2. Verify the customer and sale afterward. | The delete is rejected by the `sales.customer_id` foreign key (`ON DELETE RESTRICT`, PostgreSQL SQLSTATE `23503`). The customer and sale remain. There is no customer hard-delete UI or application-specific child-block message; authenticated app roles are not granted DELETE on `customers`. | |
| SD-009 | Start a sale using an archived customer | Customer is archived; signed in as a sales manager | 1. Attempt to create a sale using the archived customer, including a direct server request if needed. | Sale creation is rejected. The user-facing action error is `Select an active customer and try again.` No sale is created. | |
| SD-010 | Customer archive/restore status conflict | Signed in as a customer manager; customer is already archived or missing when archive is submitted, or is active/missing when restore is submitted | 1. Submit an archive/restore action with the stale status or missing record. | The guarded update affects no row and redirects to `/customers?error=not-found`. The list message is `That customer could not be found or its status has changed.` | |
| SD-011 | Customer archive or restore database failure | Signed in as a customer manager; cause the status update request to fail in a controlled test environment | 1. Attempt Archive. 2. Repeat with Restore. | Archive redirects with `error=archive-failed` and shows `The customer could not be archived. Please try again.` Restore redirects with `error=restore-failed` and shows `The customer could not be restored. Please try again.` | |
| SD-012 | Archive an active product | Signed in as a product manager; Product A is active | 1. Open `/products/{product-id}`. 2. Click Archive product. | The product is updated to status `archived` and is not physically removed. Redirect is `/products?message=archived`; the list shows `Product archived.` Current product UI submits immediately and does not display a confirmation prompt. | |
| SD-013 | Product archive confirmation requirement | Signed in as a product manager; Product A is active | 1. Open the product details page. 2. Click Archive product. 3. Observe whether a confirmation is shown. | Acceptance expectation: show a confirmation before archiving and leave status unchanged if canceled. Current implementation has no confirmation dialog or cancel step; clicking immediately archives the product. Record this as a confirmation requirement gap. | |
| SD-014 | Exclude archived product from Active list, retain under Archived | Product A is archived | 1. Open `/products` with the default Active products filter. 2. Select Archived. 3. Select All statuses. | The archived product is absent from Active products and visible with status `archived` under Archived and All statuses. The same product record remains stored. | |
| SD-015 | Restore an archived product | Signed in as a product manager; Product A is archived | 1. Select Archived on `/products`. 2. Open Product A's details. 3. Look for a Restore action. | **Implementation gap:** no product restore handler or Restore control exists. The product cannot currently be returned to `active` through the UI or app actions, so it cannot reappear in Active products through a restore flow. | |
| SD-016 | Restored product reappears in Active list | Product restore functionality is available in the tested build; product is archived | 1. Restore the product. 2. Open `/products` with Active products selected. | Requirement expectation: the same product record reappears with status `active`, retaining its ID, SKU, history, inventory, and related sales. Blocked on the current baseline because product restore is not implemented. | |
| SD-017 | Archive product with an existing pending sale item | Signed in as a product manager; Product B has a sale item in a pending sale | 1. Archive Product B from its details page. 2. Verify product status and the existing sale item. | Current behavior: archive succeeds because `archive_product` only updates product status and does not check child records. The product and existing sale item remain; their reference is preserved. | |
| SD-018 | Hard-delete product with a related sale item | Database test access is available; Product B has a related sale item | 1. Attempt a physical `DELETE` of Product B using a privileged database test role. 2. Verify the product and sale item afterward. | The delete is rejected by the `sale_items.product_id` foreign key (`ON DELETE RESTRICT`, PostgreSQL SQLSTATE `23503`). The product and sale item remain. There is no product hard-delete UI or application-specific child-block message; authenticated app roles are not granted product DELETE. | |
| SD-019 | Start a sale using an archived product | Product is archived; signed in as a sales manager | 1. Attempt to create a sale using the archived product, including a direct server request if needed. | Sale creation is rejected. The user-facing action error is `A selected product is no longer active. Refresh the page and try again.` No new sale item is created. | |
| SD-020 | Archive missing product | Signed in as a product manager; use an invalid or non-existent product ID | 1. Submit the archive action. | An invalid UUID or missing product results in `/products?error=not-found`. The product list displays `This product could not be found. Refresh the catalog and try again.` | |
| SD-021 | Product archive database failure | Signed in as a product manager; cause the `archive_product` request to fail in a controlled test environment | 1. Attempt to archive a product. 2. Observe the error state. | The action logs the `[products.archive-save]` failure and throws `The product could not be archived. Please try again.` The products error boundary displays `This section couldn’t load. Your data is safe. Try again, or return to the module overview.` There is no archive-specific query-string error message. | |
| SD-022 | Verify child-record blocking scope | Database test access is available; customer has a pending sale and product has a pending sale item | 1. Run the application Archive actions for each record. 2. In a separate controlled database check, attempt physical deletion of each parent. | Archive status changes are not blocked by child rows in the current app. Physical deletes are blocked by the respective `ON DELETE RESTRICT` foreign keys. These rules apply to any referencing row, not only pending sales; there is no app-level check/message saying that active children prevent archival. | |
| SD-023 | Archive/restore access restrictions | Authenticated accounts are available for manager and non-manager roles | 1. Test customer archive/restore as `superadmin`, `admin`, `sales_rep`, and `crm_agent`. 2. Test product archive as `superadmin`, `admin`, and `product_manager`. 3. Repeat with a `user` or another non-manager role and attempt direct action invocation. | Customer actions require a customer-manager role. Non-manager attempts redirect to `/customers?error=forbidden` and show `You do not have permission to manage customer records.` Product archive requires a product-manager role; non-manager attempts redirect to `/products?error=forbidden` and show `You don’t have permission to manage products. Contact an administrator if you need access.` No status changes occur. Product restore remains unavailable to all roles on the current baseline. | |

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
