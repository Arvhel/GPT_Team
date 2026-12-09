# Sprint 2 — S2-TST-01 Customer Management Test Cases

## Objective

Verify the Customer Management module for listing and viewing records, search and filtering, create and edit operations, soft delete and restore actions, required-field validation, and role-based permission restrictions.

## Scope and References

- Customer list: `/customers`
- Customer details: `/customers/{customer-id}`
- Create customer: `/customers/new`
- Edit customer: `/customers/{customer-id}/edit`
- Customer roles with management access: `superadmin`, `admin`, `sales_rep`, and `crm_agent`
- Roles without management access: `user` and unauthenticated users
- Customer status values: `active` and `archived`

## Test Data

Use distinct records for each test where possible.

| Field | Valid test value | Notes |
|---|---|---|
| Name | `Jordan Santos` | Maximum 200 characters |
| Email | `jordan.santos@example.com` | Maximum 254 characters; normalized to lowercase when saved |
| Phone | `+63 917 123 4567` | Optional; maximum 30 characters |
| Address | `100 Hope Street, Manila` | Optional; maximum 1,000 characters |
| Status | `active` or `archived` | Defaults to `active` |

## Test Cases

| ID | Feature / Test Case | Preconditions | Test Steps | Expected Results | Actual Result |
|---|---|---|---|---|---|
| CM-001 | View customer list | User is authenticated; at least one customer exists | 1. Open `/customers`. 2. Review the page summary and table. | The Customer management page loads. The overview shows total, active, and archived counts plus the latest registration date. The table shows customer name, email, phone, address, status, and registered date. | |
| CM-002 | View empty customer list | User is authenticated; no customer records exist | 1. Open `/customers`. 2. Review the empty state. | The page shows an empty-customer state instead of table rows. Customer managers see an Add customer action; users without management access do not. | |
| CM-003 | Open customer details | User is authenticated; a valid customer record exists | 1. Open `/customers`. 2. Select the customer name. | The browser opens `/customers/{customer-id}`. The profile shows name, email, phone or “Not provided,” address or “Not provided,” status, and profile history. | |
| CM-004 | Open invalid customer details URL | User is authenticated | 1. Open `/customers/not-a-valid-id`. 2. Open `/customers/{valid-id-that-does-not-exist}` if available. | The page returns a not-found result for an invalid UUID or missing customer. | |
| CM-005 | Search by name | User is authenticated; customers with distinct names exist | 1. Open `/customers`. 2. Enter part of a customer name in Search name, email, phone, or address. 3. Wait for the 300 ms client-side debounce. | Matching customer rows remain visible; nonmatching rows are hidden. The footer updates the showing and total counts. Search is case-insensitive and includes partial matches. | |
| CM-006 | Search by email | User is authenticated; customers with distinct email addresses exist | 1. Enter part or all of an email address in the search field. | Rows with matching email values remain visible. If no record matches, “No customers match these filters” is shown. | |
| CM-007 | Search by phone | User is authenticated; a customer has a populated phone field | 1. Enter part of the phone number in the search field. | The customer with the matching phone value remains visible and nonmatching rows are hidden. | |
| CM-008 | Search by address | User is authenticated; a customer has an address | 1. Enter part of the address in the search field. | The customer with the matching address remains visible and nonmatching rows are hidden. | |
| CM-009 | Filter by All statuses | User is authenticated; active and archived customers exist | 1. Open `/customers`. 2. Select All statuses. | Both active and archived customers are visible. | |
| CM-010 | Filter by Active | User is authenticated; active and archived customers exist | 1. Select Active in the status filter. | Only customers with status `active` are shown. | |
| CM-011 | Filter by Archived | User is authenticated; active and archived customers exist | 1. Select Archived in the status filter. | Only customers with status `archived` are shown. | |
| CM-012 | Combine search and status filter | User is authenticated; matching and nonmatching active/archived records exist | 1. Enter a search term. 2. Select a status filter. | The list contains only records that match both the search and status criteria. | |
| CM-013 | Clear filters | A search term or status filter is applied | 1. Click Clear filters. | The search field is cleared and the status filter returns to All statuses. The full customer list is restored. | |
| CM-014 | Search no results | User is authenticated | 1. Enter text that does not match name, email, phone, or address. | “No customers match these filters” is displayed with a Clear filters action. | |
| CM-015 | Create customer with valid required fields | User has `superadmin`, `admin`, `sales_rep`, or `crm_agent` role; no duplicate email exists | 1. Open `/customers/new` or click Add customer. 2. Enter a name and valid email. 3. Leave optional fields empty or enter valid optional values. 4. Select Active or Archived. 5. Click Create customer. | No validation error appears. The email is saved lowercase and trimmed. The customer is created. The user is redirected to `/customers/{id}?message=created` with “Customer created successfully.” | |
| CM-016 | Name is required | User can manage customers | 1. Open `/customers/new`. 2. Leave Name empty. 3. Enter a valid email. 4. Submit. | Submission is stopped locally. “Enter a customer name.” is shown and the Name field receives focus. | |
| CM-017 | Name exceeds maximum length | User can manage customers | 1. Enter 201 characters in Name. 2. Submit the form. | Submission is stopped. “Customer names must be 200 characters or fewer.” is shown. | |
| CM-018 | Email is required | User can manage customers | 1. Open `/customers/new`. 2. Enter a valid name. 3. Leave Email empty. 4. Submit. | Submission is stopped locally. “Enter an email address.” is shown and the Email field receives focus. | |
| CM-019 | Email format is invalid | User can manage customers | 1. Enter `invalid-email` or another malformed value in Email. 2. Submit. | Submission is stopped. “Enter a valid email address.” is shown. | |
| CM-020 | Email exceeds maximum length | User can manage customers | 1. Enter more than 254 characters in Email. 2. Submit. | Submission is stopped. “Email addresses must be 254 characters or fewer.” is shown. | |
| CM-021 | Phone exceeds maximum length | User can manage customers | 1. Enter 31 or more characters in Phone. 2. Submit. | Submission is stopped. “Phone numbers must be 30 characters or fewer.” is shown. | |
| CM-022 | Address exceeds maximum length | User can manage customers | 1. Enter 1,001 or more characters in Address. 2. Submit. | Submission is stopped. “Addresses must be 1,000 characters or fewer.” is shown. | |
| CM-023 | Status is valid | User can manage customers | 1. Open the Status selector. 2. Confirm its options. | Only Active and Archived options are available. Active is the default for a new customer. | |
| CM-024 | Duplicate email | User can manage customers; a unique email constraint exists and a customer already uses the test email | 1. Open `/customers/new`. 2. Enter a new name and the existing email. 3. Submit. | The action does not create a duplicate. The form shows “A customer with that email address already exists.” | |
| CM-025 | Server rejects invalid input | User can manage customers and can bypass client validation | 1. Submit invalid Name, Email, Phone, Address, or Status values directly to the create or update server action. | The server redirects to the applicable form with `error=invalid-input`. The form displays “The customer details did not pass validation. Review the fields and try again.” | |
| CM-026 | Edit customer with valid values | User has a customer-management role; selected customer exists | 1. Open a customer details page. 2. Click Edit customer. 3. Change one or more fields to valid values. 4. Click Save changes. | The customer is updated. The user is redirected to `/customers/{id}?message=updated` with “Customer details updated successfully.” The detail page reflects the changes and profile history shows last updated only if the timestamp changed. | |
| CM-027 | Edit customer with invalid required fields | User can manage customers | 1. Open `/customers/{id}/edit`. 2. Clear Name or enter an invalid Email. 3. Submit. | Local validation stops submission and shows the applicable required or format message. | |
| CM-028 | Cancel creation | User can manage customers | 1. Open `/customers/new`. 2. Change fields. 3. Click Cancel. | No customer is created and the browser returns to `/customers`. | |
| CM-029 | Cancel editing | User can manage customers | 1. Open `/customers/{id}/edit`. 2. Change fields. 3. Click Cancel. | No changes are saved and the browser returns to the customer profile. | |
| CM-030 | Archive active customer | User has a customer-management role; customer status is `active` | 1. Open `/customers` or the customer profile. 2. Click Archive. 3. Confirm the browser prompt. | The customer status changes to `archived`. The user is redirected to `/customers?message=archived` with “Customer archived successfully.” The row/action reflects Archived and the Restore action becomes available. | |
| CM-031 | Cancel archive confirmation | User can manage customers; customer is active | 1. Click Archive. 2. Cancel the browser confirmation prompt. | The status does not change and the customer remains active. | |
| CM-032 | Restore archived customer | User has a customer-management role; customer status is `archived` | 1. Open `/customers` or the customer profile. 2. Click Restore. 3. Confirm the browser prompt. | The customer status changes to `active`. The user is redirected to `/customers?message=restored` with “Customer restored successfully.” The row/action reflects Active and the Archive action becomes available. | |
| CM-033 | Cancel restore confirmation | User can manage customers; customer is archived | 1. Click Restore. 2. Cancel the browser confirmation prompt. | The status does not change and the customer remains archived. | |
| CM-034 | Archive status race or missing record | User can manage customers | 1. Archive a customer that was already archived or whose record was removed after the page loaded. | The action redirects to `/customers?error=not-found` and shows “That customer could not be found or its status has changed.” | |
| CM-035 | Create action permission restriction | User is authenticated with role `user` | 1. Attempt to open `/customers/new`. | `/customers/new` calls the customer-manager restriction and redirects to `/customers?error=forbidden`. The page shows “You do not have permission to manage customer records.” | |
| CM-036 | Edit action permission restriction | User is authenticated with role `user`; valid customer exists | 1. Attempt to open `/customers/{id}/edit`. | The page calls the customer-manager restriction and redirects to `/customers?error=forbidden`. The page shows “You do not have permission to manage customer records.” | |
| CM-037 | Management UI hidden for restricted user | Authenticated user has role `user` | 1. Open `/customers` and open a valid customer details page. | Add customer, Edit, Archive, and Restore controls are not displayed. Viewing the list and customer profile remains permitted only under the Customer RLS policy; the UI may show permissions/load errors if RLS denies access. | |
| CM-038 | Direct server action permission restriction | Authenticated user has role `user` | 1. Directly invoke or request create, update, archive, or restore customer actions. | The server calls `requireCustomerManager()` and redirects to `/customers?error=forbidden`. No create, update, archive, or restore occurs. | |
| CM-039 | Unauthenticated access | User is signed out | 1. Open `/customers`. 2. Open `/customers/new`. 3. Open a customer details or edit URL. | Customer pages redirect unauthenticated users to `/login`. | |
| CM-040 | Save failure handling | User can manage customers; database save is unavailable or fails unexpectedly | 1. Create or update a customer while the database request fails. | The create/update action redirects to the applicable form with `error=save-failed` and displays “The customer could not be saved. Please try again.” | |
| CM-041 | Archive failure handling | User can manage customers; database update fails unexpectedly | 1. Attempt to archive a customer while the database request fails. | The action redirects to `/customers?error=archive-failed` and shows “The customer could not be archived. Please try again.” | |
| CM-042 | Restore failure handling | User can manage customers; database update fails unexpectedly | 1. Attempt to restore a customer while the database request fails. | The action redirects to `/customers?error=restore-failed` and shows “The customer could not be restored. Please try again.” | |
| CM-043 | No JavaScript local search behavior | JavaScript is unavailable or disabled | 1. Open `/customers`. 2. Enter a search or change the status filter. | The client-side list search/filter controls require JavaScript. This is a browser-compatibility edge case and should be recorded as a limitation rather than expected server-side filtering. | |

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
