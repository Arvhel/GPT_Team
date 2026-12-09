# Sprint 2 — S2-TST-05 Regression Test Cases

## Objective

Retest Sprint 1 authentication, session, dashboard, navigation, and page-layout behavior after Sprint 2 integration. Include smoke coverage for the new customer/product flows and their effect on sales.

## Scope and Routes

- Public landing page: `/`
- Login entry: `/login` redirects to `/?auth=login`; there is no separate login form page.
- Registration: `/?auth=signup` or the Create an account control in the landing-page auth dialog; there is no separate signup route.
- Password recovery: `/forgot-password` redirects to `/?auth=forgot`; `/reset-password` redirects to `/?auth=reset`.
- Protected dashboard: `/dashboard`; the root `proxy.ts` redirects unauthenticated requests to `/login`.
- Customer, product, HR, and sales pages use their server-side Supabase access helpers in addition to the dashboard proxy check.
- Workspace pages use the shared `WorkspaceHeader`; dashboard, product, and sales layouts use `WorkspaceSidebar`, while customer pages render the sidebar in their page components.
- Sprint 2 customer and product detailed test cases remain in `docs/s2-tst-01-customer-test-cases.md` and `docs/s2-tst-02-product-test-cases.md`; this document focuses on regression smoke coverage.

## Known Behavior to Verify

- `app/login/page.tsx` always redirects to `/?auth=login` and does not forward its incoming query parameters. Auth actions redirect errors/notices through `/login`, so login errors, sign-up confirmation notices, logout notices, and a missing-reset-session error may be lost.
- Password-reset success redirects with `message=check-email`. The landing auth dialog maps that message to `Check your email to confirm your account.` (the reset-specific `reset-email` notice is defined but not used by the action).
- The registration dialog collects first name, last name, and company, but `signup` sends only email and password to Supabase Auth. Verify this behavior if account/profile metadata is part of the acceptance criteria.

## Test Account and Environment Preconditions

- A working Supabase test project is configured with the public URL and publishable/anon key.
- Use a confirmed test account with a known password, a disposable address for registration, and access to its inbox for recovery emails.
- Configure test account/profile roles as needed for dashboard module access. Development signups default to `superadmin`; do not assume a newly registered account is a restricted role.
- Prepare an active customer and an active in-stock product for the Sprint 2 sales smoke test.

## Test Cases

| ID | Feature / Test Case | Preconditions | Test Steps | Expected Results | Actual Result |
|---|---|---|---|---|---|
| REG-001 | Public landing layout and auth entry points | User is signed out | 1. Open `/`. 2. Inspect the landing page header, hero, module cards, footer, and navigation. 3. Open Sign in and Create an account. 4. Close with Close, Escape, and backdrop click. | Landing content renders without a workspace header. The auth dialog opens in the requested mode and closes using each supported method. `/?auth=login` and `/?auth=signup` open the corresponding dialog. | |
| REG-002 | Login with valid credentials | Confirmed test account exists; user is signed out | 1. Open the Sign in dialog. 2. Enter the test email and correct password. 3. Submit. | Supabase accepts the credentials and redirects to `/dashboard`. The authenticated session is available to server pages and the workspace header. | |
| REG-003 | Login with invalid credentials | User is signed out | 1. Open the Sign in dialog. 2. Enter an incorrect password. 3. Submit. | Expected: return to the login dialog with `Email or password is incorrect.` Current route behavior to verify: the action sends `/login?error=login-failed`, but `/login` redirects to `/?auth=login` without forwarding `error`, so the alert may be missing. Record as a regression if lost. | |
| REG-004 | Registration with email confirmation enabled | Disposable email address is unused; Supabase email confirmation is enabled | 1. Open the registration dialog. 2. Enter required first name, last name, company, work email, and a password of at least 8 characters. 3. Submit and check the inbox. | Supabase creates the auth account and sends its confirmation email. If no session is returned, the action redirects through `/login?message=check-email`. Expected: confirmation notice is shown. Current `/login` redirect may drop that notice; record the actual route and display. | |
| REG-005 | Registration when Supabase returns a session | Disposable email address is unused; Supabase is configured to return a session immediately | 1. Submit valid registration details. 2. Observe the redirect and workspace state. | When `signUp` returns a session, the action redirects to `/dashboard` and the new account is signed in. | |
| REG-006 | Registration validation and submitted fields | Registration dialog is open | 1. Try submitting with a required field missing and with a password shorter than the UI minimum. 2. In an authorized test setup, invoke the server action directly with missing credentials and a password shorter than 6 characters. 3. Verify account metadata if first/last/company persistence is required. | Browser validation requires the displayed fields and at least 8 password characters. The action rejects missing email/password and passwords under 6 characters with `invalid-input`. Note: 6–7 characters pass the action's own minimum check and are left to Supabase policy; first name, last name, and company are not passed to `signUp`. | |
| REG-007 | Login route and auth error/notice query preservation | User is signed out | 1. Open `/login?error=login-failed`. 2. Open `/login?message=signed-out`. 3. Note the resulting URL and dialog text. | Expected: `/login` opens the login dialog and preserves recognized query state so its notice can render. Current implementation redirects to `/?auth=login` without forwarding parameters; record missing notices as a regression candidate. | |
| REG-008 | Open password recovery | User is signed out; landing page is open | 1. Open Sign in. 2. Click Forgot password? 3. Alternatively open `/forgot-password`. | The dialog changes to the forgot-password view. `/forgot-password` redirects to `/?auth=forgot`; the email field and Send reset instructions button are shown. | |
| REG-009 | Request password reset | Test account and inbox are available; request origin is configured | 1. Submit the account email in the forgot-password dialog. 2. Check the inbox for the reset email. | `resetPasswordForEmail` receives a redirect target of `{origin}/reset-password`. Success returns through `/forgot-password?message=check-email` to the forgot dialog. Verify the notice text; current mapping says `Check your email to confirm your account.` rather than the reset-specific notice. | |
| REG-010 | Password-reset request validation and failure | Forgot-password dialog is open | 1. Submit an empty email. 2. In a controlled environment, simulate a missing request origin and a Supabase reset-email error. | Empty email redirects with `error=invalid-input`; missing origin uses `error=request-failed`; Supabase failure uses `error=reset-failed`. The forgot-password route forwards the error to the dialog, which shows the corresponding alert. | |
| REG-011 | Complete password reset with a valid link | User has a valid reset email link and is signed out | 1. Open the link containing the Supabase `code` on `/reset-password`. 2. Verify the proxy exchanges the code and redirects back to `/reset-password`. 3. Enter matching new passwords of at least 8 characters and submit. | The proxy exchanges the code, preserves refreshed cookies on redirect, and the reset dialog opens with a session. `updateUser` saves the new password and redirects to `/dashboard?message=password-updated`; dashboard shows `Your password was updated.` The new password works on the next login. | |
| REG-012 | Invalid or expired password-reset link | User has an invalid or expired reset code | 1. Open `/reset-password?code={invalid-code}`. 2. Observe the destination and dialog. | The proxy redirects to `/forgot-password?error=invalid-reset-link`; that route forwards the error to `/?auth=forgot`, showing `That reset link is invalid or expired. Request a new one.` | |
| REG-013 | Reset password route without a recovery session | User is signed out and has no recovery session | 1. Open `/reset-password` directly without a code/session. | The proxy redirects to `/login?error=reset-session-missing`. Expected: the login dialog explains `Open the password reset link from your email first.` Current `/login` behavior may drop the error; record whether it is visible. | |
| REG-014 | Reject mismatched or too-short new password | User has a valid recovery session | 1. Submit different password and confirmation values. 2. Repeat with matching values under 8 characters. | The action redirects to `/reset-password?error=invalid-password`, the route opens the reset dialog, and the alert says `Passwords must match and be at least 8 characters long.` Password is not changed. | |
| REG-015 | Sign out and confirm session ends | User is signed in and on a workspace page | 1. Click Sign out in the workspace header. 2. Inspect the landing page and account state. 3. Reopen `/dashboard`. | Supabase signs the user out and redirects through `/login?message=signed-out`. The session is cleared and the protected dashboard cannot be viewed. Expected: signed-out notice appears; current `/login` redirect may drop it. | |
| REG-016 | Sign-out failure handling | User is signed in; simulate `auth.signOut()` failure in a controlled environment | 1. Submit Sign out. 2. Observe the page and session state. | The action logs the error and redirects to `/login?error=logout-failed`. Expected: `We couldn't sign you out. Please try again.` is shown. Current `/login` redirect may drop the error; the session state should be recorded rather than assumed. | |
| REG-017 | Login route redirects an existing session | User is signed in | 1. Navigate directly to `/login`. | The proxy redirects the authenticated user to `/dashboard`. | |
| REG-018 | Protect dashboard from unauthenticated access | User is signed out | 1. Open `/dashboard` directly in a fresh tab. 2. Repeat after signing out. | The root proxy redirects to `/login`, which redirects to the landing page login dialog. Dashboard content is not returned to the signed-out user. | |
| REG-019 | Protect workspace module routes from unauthenticated access | User is signed out | 1. Open `/customers`, `/products`, `/sales`, `/people`, `/employees`, and `/departments` directly. | The corresponding customer, product, sales, and HR access helpers redirect unauthenticated requests to `/login`; the login route then opens the landing-page auth dialog. No protected data is displayed. | |
| REG-020 | Preserve session across refresh and navigation | User is signed in with permissions for multiple modules | 1. Open `/dashboard`. 2. Refresh. 3. Navigate to Customers, Products, Sales, People/HR, and Departments using workspace navigation. 4. Refresh a nested detail route. | Session cookies continue to authenticate server and browser clients. Pages remain signed in without unexpected login redirects; workspace header shows the signed-in email and Sign out. | |
| REG-021 | Workspace header session states | User can sign in and out; controlled session-read failure can be simulated | 1. Load a workspace page while signed out. 2. Sign in, then sign out. 3. In a controlled test, cause `getUser()` to fail. | Header transitions through Checking session to Not signed in or the account email; a signed-in account has Sign out and a signed-out account has Sign in. On session lookup error it shows Session unavailable. | |
| REG-022 | Dashboard content and role-based quick actions | User is signed in; expected role permissions and metric data are prepared | 1. Open `/dashboard`. 2. Verify welcome banner, user initials/email, metrics, and Quick actions. 3. Compare visible modules with the account's permission RPC results. | Dashboard renders for the signed-in user. Employees, active customers, completed sales, and active products metrics appear only for permissions granted; Quick actions show only permitted modules. The footer identifies the signed-in email. | |
| REG-023 | Dashboard permission/metric warning behavior | User is signed in; simulate a permission RPC or metric query failure in a controlled environment | 1. Open `/dashboard`. 2. Observe metrics, Quick actions, and warnings. | Permission-check failure is logged, suppresses role-based metrics and Quick actions, and displays `Some dashboard information is temporarily unavailable. Please refresh or contact your administrator.` Metric query failures display the same warning; failed metrics are not shown as successful values. | |
| REG-024 | Workspace navigation and page-layout smoke test | User is signed in with access to the selected modules | 1. Navigate via the header and sidebar to Dashboard, Products, People/HR, Customers, Sales, Employees, and Departments. 2. Use breadcrumbs/back links and open a detail page in each available module. | Workspace header and module navigation render without broken layout, overlap, blank pages, or lost session. Header links include Products, People/HR, Customers, Sales, and Departments; sidebar links include Overview, People & HR, Customers, Sales, and Products, with the current item indicated where applicable. | |
| REG-025 | Sprint 2 customer/product regression smoke | User is signed in with customer- and product-manager permissions; active and archived test records exist | 1. Open Customers and Products from workspace navigation. 2. Verify each list, status/search filters, and a detail page. 3. Complete one valid customer update and one valid product update in disposable data. | Both modules load inside the shared workspace layout; existing session remains active; list/detail routes and Sprint 2 form actions function. Customer and product-specific search/filter/CRUD details are covered by S2-TST-01 and S2-TST-02. | |
| REG-026 | Sprint 2 sales/customer/product integration smoke | Signed in as a sales manager; active customer and active in-stock product exist; product/customer may also have archived fixtures | 1. Open `/sales/new`. 2. Verify the selector contains active customers and active products with stock, but not archived or zero-stock products. 3. Create a sale with a valid quantity. 4. Open the resulting sale detail and check inventory. | Sale creation succeeds and redirects to `/sales/{sale-id}`. Sale detail shows the customer and line item; stock is reduced by the quantity sold. Archived records are not offered as active sale options. | |
| REG-027 | Regression result and reproduction details | A test case fails or behaves unexpectedly | 1. Record the failing test ID and environment. 2. Repeat from a clean session and capture the exact route, role, data, and action sequence. 3. Attach screenshots/logs and create or link a defect. | Actual Result records what happened, not an assumed outcome. Reproduction steps are sufficient for another tester to repeat the issue; include expected vs actual behavior, severity, evidence, and issue/PR reference in the log below. | |

## Regression Defect / Reproduction Log

| Defect ID | Test Case ID | Severity | Reproducible? | Exact Reproduction Steps | Expected Result | Actual Result | Evidence / Issue Link |
|---|---|---|---|---|---|---|---|
| | | | | | | | |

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
| Notes | |
