# Sprint 3 — S3-TST-04 HR Information Permission Test Cases

## Objective

Verify that employee records, employee job history, and salary details are only returned to the HR roles or linked employee accounts permitted by the application and Supabase row-level security (RLS). Confirm that hidden controls are backed by server-side checks and that authorized HR workflows continue to work.

## Scope and Permission Matrix

| Account / condition | Employee profiles and directory | Job history | Salary | Employee/history management |
|---|---|---|---|---|
| `superadmin`, `admin`, or `hr_manager` | All employee records | All employees' history | All salary rows | Allowed by the HR manager check |
| Any authenticated non-HR role linked by `employees.profile_id = auth.uid()` | Own linked employee record only | Own linked employee's history only | Restricted | Denied |
| Authenticated non-HR role with no linked employee record | No employee rows | No history rows | Restricted | Denied |
| Unauthenticated | No protected data | No protected data | No protected data | Denied |

- In the current implementation, “View Job History” is not a separate configurable permission or database role. HR roles are authorized by `public.is_hr_admin()`. A non-HR authenticated user can view job history only when RLS exposes that employee row through `employees.profile_id = auth.uid()`. The role name alone does not grant access to another employee's records.
- `public.is_hr_admin()` recognizes `superadmin`, `admin`, and `hr_manager`. `getHrAccess()` uses this check for employee management and salary visibility. `getEmployeeHrAccess()` additionally enables history viewing when the requested employee record is visible to the current account.
- Employee profile SELECT RLS allows HR roles to view all rows and other authenticated users to view only their linked row. Job-history SELECT RLS allows HR roles or the linked employee; its INSERT/UPDATE/DELETE policy is HR-only. Salary-table RLS is HR-only for all operations.
- `/employees/{employee-id}` is the employee profile and job-history route. A non-HR user who requests another employee's profile should receive not found because the employee row is hidden by RLS. A linked employee may see their own profile and timeline, but not salary or management controls.
- The reports surface is another job-history read path. HR roles can view all employee and history reports; a linked employee can view only their own history report. The employee reports do not include salary.
- There is no separate `middleware` file or custom `app/api` route for these features. Access is enforced by server-side access helpers/actions and Supabase RLS. Use authenticated test clients for direct database/API checks; never use a service-role key for a permission test.
- Development signups default to `superadmin`. Assign and verify each test account's `profiles.role` before testing; do not assume a new signup is a restricted account.

### Routes and implementation references

- Employee directory: `/employees`; employee profile: `/employees/{employee-id}`; create: `/employees/new`; edit: `/employees/{employee-id}/edit`; reports: `/reports`.
- [HR access helpers](../utils/supabase/hr-access.ts), [employee directory and profile RLS](../supabase/migration/hrm_employee_directory.sql), [job-history table and RLS](../supabase/migration/hrm_employee_job_history_management.sql), and [salary table and RLS](../supabase/migration/hrm_employee_salary_access.sql).
- [Employee profile page](../app/employees/%5Bid%5D/page.tsx), [employee list page](../app/employees/page.tsx), [employee actions](../app/actions/employees.ts), [job-history timeline](../app/employees/employee-job-history.tsx), and [job-history actions](../app/actions/employee-job-history.ts).
- [Report access helper](../utils/supabase/reports-access.ts), [report actions](../app/actions/reports.ts), and [prior employee test cases](./s3-tst-02-employee-test-cases.md).

## Test Account and Data Setup

1. Create separate authenticated accounts for each HR role (`superadmin`, `admin`, `hr_manager`), a non-HR account linked to an employee, and a non-HR account with no employee link. If supported by the deployed role enum, also test a non-HR role other than `employee` linked to an employee to verify that ownership—not the role label—controls self-history access.
2. Verify each account's actual `profiles.role` and `auth.uid()`. Link only the designated self-service account to Employee A through `employees.profile_id`; leave Employee B linked to neither non-HR test account.
3. Use synthetic Employee A and Employee B records, distinct history rows for each, and a salary row for at least one employee. Keep one HR-only salary fixture and one no-salary fixture.
4. Use separate browser sessions and authenticated Supabase clients for each account. Exercise read/write APIs with the normal authenticated role, not a service-role client. Use an isolated test database or disposable fixtures; do not alter real employee or salary data.
5. Record test account role, linked employee ID, fixture IDs, environment, test date, request result, and screenshot/evidence reference. Do not put credentials, session tokens, or real employee data in this document.

## Test Cases

Leave Actual Result and Outcome blank until the case is executed. For direct server-action and Supabase API checks, record the returned status/error and verify that no unauthorized data was read or changed.

| ID | Feature / Test Case | Preconditions | Test Steps | Expected Results | Actual Result | Outcome / Evidence |
|---|---|---|---|---|---|---|
| HP-001 | Verify test account roles and ownership links | Test accounts and synthetic Employee A/B exist | 1. Check each test account's `profiles.role` and `auth.uid()`. 2. Check Employee A's `profile_id` matches only the designated linked non-HR account. 3. Confirm Employee B has no non-HR test-account link. | HR test accounts use `superadmin`, `admin`, or `hr_manager`. Linked-account access tests use the exact `profile_id` relationship. A development signup that still has the default `superadmin` role is not used as a restricted-role test. | | |
| HP-002 | HR roles view the complete employee directory | Synthetic active and archived employees exist; sign in separately as each HR role | 1. Open `/employees`. 2. Review active and archived filters. 3. Open Employee A and Employee B profiles. | Each HR role can see both employees and their profile details. The directory exposes Add and Edit controls to HR roles. | | |
| HP-003 | Linked non-HR account sees only its own employee record | Employee A is linked to the signed-in non-HR account; Employee B is not | 1. Open `/employees`. 2. Review listed rows and visible details. 3. Open Employee A's profile. | The directory and profile show only Employee A, as allowed by employee RLS. Employee B and other records are not returned. Add, Edit, Archive, Restore, and job-history management controls are absent. | | |
| HP-004 | Direct profile and employee-directory access cannot expose another employee | Signed in as a non-HR account linked to Employee A; Employee B exists | 1. Navigate directly to `/employees/{employee-B-id}`. 2. Request employee rows through the authenticated Supabase client without filtering by the linked ID. 3. Inspect the returned employee data. | Employee B's profile resolves to not found. The employee SELECT query returns only rows permitted by RLS (Employee A), never Employee B's email, phone, employee number, employment details, or other profile fields. | | |
| HP-005 | HR roles view all employee job histories | Employee A and B each have a synthetic history row; sign in separately as each HR role | 1. Open each employee profile. 2. Review Job timeline. 3. Open the employee job-history report. | Both profiles show their associated timelines. The report includes history for both employees. HR users see Add, Edit entry, and Delete entry controls on profiles. | | |
| HP-006 | Linked non-HR account views only its own job history | Employee A is linked to the account and has history; Employee B has distinct history | 1. Open Employee A's profile and Job timeline. 2. Open `/reports` and select Employee Job History. 3. Compare returned rows with the fixture IDs. | Employee A's timeline and report show only A's history. Employee B's history and identity do not appear. The linked employee has read access, not add/edit/delete controls. | | |
| HP-007 | Non-HR account without employee link cannot read history | Authenticated non-HR account has no employee row linked; Employee A/B have history | 1. Open `/employees/{employee-A-id}` directly. 2. Invoke the job-history read action for A using the authenticated session. 3. Try the Employee Job History report. | Employee profile is not found; the direct job-history read redirects to `/employees?error=forbidden-job-history`; the report action returns `{ success: false, error: "forbidden" }`. No history data is returned. | | |
| HP-008 | Direct job-history SELECT is constrained by RLS | HR, linked non-HR, and unlinked non-HR authenticated clients are available | 1. Select job-history rows without an employee filter using each client. 2. Compare returned employee IDs with A/B fixture IDs. | HR clients can select A and B rows. The linked non-HR client can select only A's rows. The unlinked non-HR client receives no history rows. Do not treat an empty RLS-filtered result as proof that the table itself is empty. | | |
| HP-009 | Direct job-history writes are HR-only | Synthetic history fixtures exist; authenticated clients for HR and linked non-HR roles are available | 1. As the linked non-HR account, attempt INSERT, UPDATE, and DELETE against disposable job-history rows using the authenticated API. 2. Confirm stored rows are unchanged. 3. Repeat one permitted operation as an HR role on a disposable fixture and clean it up. | Non-HR writes are rejected or affect no rows under RLS; no unauthorized history change occurs. HR-authorized writes succeed under the policy. Record the actual API response rather than assuming a specific PostgREST error string. | | |
| HP-010 | History mutation server actions reject non-HR users | Linked non-HR account can access Employee A's profile; a history fixture exists | 1. Confirm Add, Edit entry, and Delete entry controls are absent. 2. Submit direct add, update, and delete server-action requests with valid fixture IDs. 3. Recheck the history row. | Each action is rejected by `requireHrManager()` before mutation and redirects to `/employees?error=forbidden`. No history row is added, changed, or deleted. | | |
| HP-011 | HR roles can manage employee job history | Sign in separately as each HR role; disposable employee and history fixtures available | 1. Add a history entry. 2. Edit it. 3. Delete it. 4. Verify the timeline after each operation. | Each HR role can use the existing history actions and sees the expected success states: `Job history entry added successfully.`, `Job history entry updated successfully.`, and `Job history entry deleted successfully.` Only the selected test row is changed. | | |
| HP-012 | HR salary display and missing-salary state | Sign in separately as each HR role; Employee A has a salary row and Employee B does not | 1. Open both employee profiles. 2. Review Salary. 3. If testing an authorized direct SELECT, use the same authenticated HR client. | HR roles can read the stored salary. The profile formats it as USD (for example, `72500.50` as `$72,500.50`); the employee without a salary row shows `Not recorded`. | | |
| HP-013 | Non-HR salary is hidden on own profile | Employee A is linked to a signed-in non-HR account and has a salary row | 1. Open Employee A's own profile. 2. Review the Salary field and page data. | Salary amount is not rendered. The profile displays `Restricted` and `Salary information is limited to HR roles.` The page does not load the salary row for this account. | | |
| HP-014 | Direct salary action and salary-table access reject non-HR | Non-HR linked account and salary fixture exist | 1. Invoke `getEmployeeSalary(EmployeeA)` directly using the authenticated session. 2. Select the salary row through the authenticated Supabase API. 3. Attempt disposable INSERT/UPDATE/DELETE operations and verify the fixture. | The server action redirects to `/employees?error=forbidden-salary`; the employee list displays `Salary information is restricted to HR roles.` RLS returns no salary data and denies or filters unauthorized writes; the salary fixture remains unchanged. | | |
| HP-015 | Employee reports remain role-scoped | Employee A/B exist; HR, linked non-HR, and unlinked non-HR accounts are available | 1. Open `/reports` with each account and inspect report options. 2. Invoke Active Employees and All Employees report actions directly as non-HR. 3. Invoke Employee Job History report as linked and unlinked non-HR. | HR roles can access Active Employees, All Employees, and Employee Job History reports across the directory. Non-HR users do not see Active Employees or All Employees options, and direct actions return `{ success: false, error: "forbidden" }`. A linked employee sees the Employee Job History report option and can access only their own history rows; an unlinked account gets `forbidden`. No report contains salary. | | |
| HP-016 | HR employee creation, editing, archiving, and restoration still work | HR test account for each HR role; disposable employee fixtures and valid separation date available | 1. Create a synthetic employee. 2. Edit a field. 3. Archive with a valid separation date. 4. Restore the employee. | Each HR role can complete the authorized employee actions. The record's changes are reflected in the profile and directory, and the record is restored to active status. No unrelated employee record changes. | | |
| HP-017 | Employee management routes and actions reject non-HR users | Non-HR linked and unlinked accounts available; disposable employee fixture exists | 1. Navigate directly to `/employees/new` and `/employees/{employee-A-id}/edit`. 2. Directly invoke create, update, archive, and restore actions. 3. Verify the record and status. | Routes and actions require HR manager access and redirect to `/employees?error=forbidden`. No employee is created or modified. The employee list displays `You don't have permission to manage employees.` when the forbidden error is present. | | |
| HP-018 | Cross-employee history identifiers cannot bypass ownership | Non-HR account linked to Employee A; Employee B history ID known | 1. Request Employee B's profile and history directly. 2. As the linked account, attempt history read/report access with B's identifiers. 3. Confirm no B data is returned. | Employee RLS and job-history RLS limit results to A. The profile is not found, and direct read/report paths do not reveal B's history. A linked account's access to its own timeline does not grant access to other employee IDs. | | |
| HP-019 | Unauthenticated routes and actions fail closed | Fresh browser context with no Supabase session; no valid test session cookies | 1. Open `/employees`, `/employees/{employee-id}`, `/employees/new`, and `/reports`. 2. Attempt protected history and salary reads without a session. | No protected information is returned. The expected route behavior is redirect to `/login`; record any error-boundary behavior separately. Unauthenticated Supabase API requests must not read or mutate employee, history, or salary rows. | `/employees` previously rendered `This section couldn’t load.` and logged `AuthSessionMissingError: Auth session missing!` / `Unable to verify your account. Please try again.` rather than redirecting to `/login`; see S3-BUG-001. | Known failure; retest |
| HP-020 | Permission-check failures do not fall back to access | In an isolated test environment, permission RPC failure can be safely simulated | 1. Cause `is_hr_admin()` permission lookup to fail for a protected page/action. 2. Attempt to load or mutate an employee/history/salary record. | Access is not granted on lookup failure. `getHrAccess()` logs the permission-check failure and throws `HR permissions could not be checked. Please try again.` No protected data is returned and no write occurs. | | |
| HP-021 | Confirm no hidden salary route/report exposes salary | HR and non-HR sessions available; synthetic salary row exists | 1. Inspect `/employees`, employee profiles, `/reports`, and the application's registered routes/actions. 2. Search report results and non-HR page responses for the fixture salary. | Salary is displayed only in the employee profile for HR roles. The current app has no salary report, salary form, or salary write action. No salary value appears in the employee directory, job-history report, or non-HR responses. | | |

## Execution Summary

This document records expected checks from the current source and database policies. Do not mark a case Pass based only on source inspection. Execute against an isolated environment with correctly assigned roles and synthetic fixtures.

| Item | Result |
|---|---|
| Environment URL / Supabase project | |
| Build / release / commit tested | |
| Database migrations applied | |
| Tester / test dates | |
| HR roles tested | |
| Linked and unlinked non-HR accounts tested | |
| Pass count | |
| Fail count | |
| Blocked / not executed count | |
| Notes / outstanding risks | |

## Screenshot and Evidence References

Store evidence only in the team's approved location. Do not capture credentials, access tokens, or real employee/salary information.

| Evidence ID | Test Case ID | Route / fixture ID / role | Description | File path or link | Captured by / date |
|---|---|---|---|---|---|
| | | | | | |

## Discovered Security Issues and Reproduction Log

Record confirmed defects with enough detail to reproduce them. The known no-session failure below is an authentication-handling issue: the observed route failed closed and did not reveal employee data, but it did not provide the expected login redirect.

| Issue ID | Test Case ID | Summary | Preconditions | Test Steps / reproduction steps | Expected Results | Actual Result | Severity / priority | Status / evidence |
|---|---|---|---|---|---|---|---|---|
| S3-BUG-001 (shared with S3-TST-01 and S3-TST-02) | HP-019 | No-session HR route renders an error boundary instead of redirecting to login | Fresh/private browser context with no Supabase auth session; local app at `http://localhost:3000` | 1. Navigate to `/employees`. 2. Observe the page and browser console. 3. Repeat with other protected HR routes. | Redirect to `/login`; no protected data is returned. | Previously reproduced: `/employees` renders `This section couldn’t load.` Console logs `AuthSessionMissingError: Auth session missing!` followed by `Unable to verify your account. Please try again.` No employee data was observed. | Proposed: Medium / Normal | Open; reproduced 2026-12-10 in prior local run; screenshot not captured |
| | | | | | | | | |

## Retest Log

| Issue ID | Fix build / commit | Retested by / date | Preconditions | Test Steps | Expected Results | Actual Result | Outcome / Evidence |
|---|---|---|---|---|---|---|---|
| S3-BUG-001 | | | Fresh/private browser context with no Supabase session | Repeat HP-019 on `/employees` and protected HR routes. | Protected routes redirect to `/login` without returning data or rendering an error boundary. | | Not Run |
