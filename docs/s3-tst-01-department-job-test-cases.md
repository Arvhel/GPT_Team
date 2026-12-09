# Sprint 3 — S3-TST-01 Department and Job Management Test Cases

## Objective

Verify that authenticated users can view department and job records and that HR managers can create, edit, and delete records, including required-field and length validation, duplicate handling, and deletion restrictions for associated employee and job-history records.

## Scope and References

- Department list and inline create/edit/delete: `/departments`
- Job list and inline create/edit/delete: `/jobs`
- There are no separate `/new` or `/edit` routes for these catalogs. Create forms are on each list page; each row's Edit disclosure opens its inline edit form.
- `superadmin`, `admin`, and `hr_manager` are the HR manager roles checked by `is_hr_admin()`. Other authenticated users can view departments and jobs but do not see management controls. Unauthenticated users are redirected to `/login`.
- Departments are listed by name; jobs are listed by title. Both pages show a record count and the name/title and description fields.
- Department fields: name (required, trimmed, maximum 120 characters), description (optional, trimmed, maximum 2,000 characters; blank is saved as null).
- Job fields: title (required, trimmed, maximum 150 characters), description (optional, trimmed, maximum 2,000 characters; blank is saved as null).
- Department duplicate response: `A department with that name already exists.`
- Job duplicate response: `A job with that title already exists.` Job titles are unique after trimming and case normalization in the database.
- Department dependency response: `This department still has employees or job-history records assigned to it. Reassign or remove those records before deleting the department.`
- Job dependency response: `This job is assigned to one or more employees. Reassign them before deleting the job.`
- Implementation references: [Department page](../app/departments/page.tsx), [Department form](../app/departments/department-record-form.tsx), [Department actions](../app/actions/departments.ts), [Job page](../app/jobs/page.tsx), [Job form](../app/jobs/job-record-form.tsx), [Job actions](../app/actions/jobs.ts), [HR access checks](../utils/supabase/hr-access.ts), [Job management migration](../supabase/migration/hrm_job_management.sql), and [Employee job-history migration](../supabase/migration/hrm_employee_job_history_management.sql).

## Test Data

Use distinct values for each test. Use test employees and test job-history rows only when exercising deletion restrictions.

| Field | Valid test value | Notes |
|---|---|---|
| Department name | `Customer Success QA` | Required; maximum 120 characters |
| Department description | `QA department record` | Optional; maximum 2,000 characters |
| Job title | `Customer Support Specialist QA` | Required; maximum 150 characters |
| Job description | `QA job record` | Optional; maximum 2,000 characters |
| Duplicate department name | Existing department's exact name | Verify create and edit duplicate handling |
| Duplicate job title | Existing title with varied case or surrounding whitespace | Job uniqueness uses `lower(btrim(title))` |

## Test Cases

| ID | Feature / Test Case | Preconditions | Test Steps | Expected Results | Actual Result | Outcome / Evidence |
|---|---|---|---|---|---|---|
| DJ-001 | View department records | Authenticated user; at least two departments exist | 1. Open `/departments`. 2. Review the heading, count, rows, and descriptions. | The department page loads with a correct singular/plural count. Records are ordered by name. Department name and description are shown; a blank description is shown as `No description` to managers or `—` to read-only users. Managers see Add, Edit, and Delete controls. | | |
| DJ-002 | View empty department list | Authenticated user; no department records exist | 1. Open `/departments`. 2. Review the list's empty state. | The page shows `0 departments` and `No departments yet.` Managers also see `Add a department` and the prompt to add one. | | |
| DJ-003 | View department list without management access | Authenticated non-HR-manager account; department records exist | 1. Open `/departments`. 2. Review each row and page controls. | The user can view the list and descriptions. Add, Edit, and Delete controls are not rendered. | | |
| DJ-004 | Create department with valid values | HR manager authenticated; chosen name is not already in use | 1. Open `/departments`. 2. Enter a unique name and a description. 3. Select Create department. | One department is created, trimmed field values are saved, and the page redirects to `/departments?message=created` with `Department created successfully.` The new row appears in name order. | | |
| DJ-005 | Create department without optional description | HR manager authenticated; chosen name is unique | 1. Leave Description blank. 2. Enter a valid department name. 3. Select Create department. | The department is created; the blank description is stored as null and displayed as `No description`. The success message is shown. | | |
| DJ-006 | Department name is required | HR manager authenticated | 1. Submit the create form with Name empty. 2. Repeat with only spaces in Name. | Client validation prevents submission, shows `Enter a department name.`, marks the name field invalid, and focuses it. No department is created. | | |
| DJ-007 | Department name length boundary | HR manager authenticated; unused test name available | 1. Submit a name exactly 120 characters long. 2. Verify it is saved. | A 120-character trimmed name is accepted and saved. | | |
| DJ-008 | Department name exceeds maximum | HR manager authenticated | 1. Submit a name longer than 120 characters directly to the server action, bypassing the input's `maxLength`. | The server rejects the input and redirects to `/departments?error=invalid-input`. The page shows `Enter a department name and check that all fields are within their limits.` No department is created or changed. | | |
| DJ-009 | Department description length boundary and maximum | HR manager authenticated | 1. Submit a description exactly 2,000 characters long with a unique valid name. 2. Verify it is saved. | A description of 2,000 characters is accepted. | | |
| DJ-010 | Department description exceeds maximum | HR manager authenticated | 1. Submit a description longer than 2,000 characters directly to the server action, bypassing the textarea's `maxLength`. | The server rejects the input and redirects to `/departments?error=invalid-input` with `Enter a department name and check that all fields are within their limits.` No department is created or changed. | | |
| DJ-011 | Duplicate department name on create | HR manager authenticated; department with the test name exists | 1. Create another department using the existing name. 2. Submit. | No duplicate is created. The page shows `A department with that name already exists.` | | |
| DJ-012 | Edit department with valid values | HR manager authenticated; department exists | 1. Open `/departments`. 2. Expand that row's Edit control. 3. Change the name and/or description to valid values. 4. Select Save changes. | The existing record is updated, the page redirects to `/departments?message=updated`, and `Department updated successfully.` is shown. The row reflects the saved values. | | |
| DJ-013 | Edit department to a duplicate name | HR manager authenticated; two departments exist | 1. Expand Edit for one department. 2. Change its name to the other department's existing name. 3. Save changes. | The update is rejected, the original department remains unchanged, and `A department with that name already exists.` is shown. | | |
| DJ-014 | Edit department with invalid fields | HR manager authenticated; department exists | 1. Expand Edit. 2. Clear the name or enter only spaces and submit. 3. Separately submit a description over 2,000 characters directly to the server action. | Client validation blocks a blank/whitespace-only name with `Enter a department name.` Server-side invalid values return the invalid-input message. Existing data remains unchanged. | | |
| DJ-015 | Delete department with no dependents | HR manager authenticated; department has no employee or job-history references | 1. Select Delete for the department. 2. Verify the confirmation dialog's title and warning. 3. Select Delete department. | The confirmation dialog identifies the department and says it will be permanently removed. The department is deleted; the page redirects to `/departments?message=deleted` and shows `Department deleted successfully.` The row is absent. | | |
| DJ-016 | Cancel department deletion | HR manager authenticated; department exists | 1. Select Delete. 2. Select Cancel in the confirmation dialog. | The dialog closes, the department remains unchanged, and no success message is shown. | | |
| DJ-017 | Block department deletion for current employee assignment | HR manager authenticated; an employee has the department as `employees.department_id` | 1. Open `/departments`. 2. Select Delete for the assigned department. 3. Confirm deletion. | The department is not deleted. The page shows `This department still has employees or job-history records assigned to it. Reassign or remove those records before deleting the department.` | | |
| DJ-018 | Block department deletion for job-history-only reference | HR manager authenticated; a job-history row references the test department, for example through `previous_department_id`; no employee currently has it as `employees.department_id` | 1. Select Delete for the department. 2. Confirm deletion. | The database's restrictive history reference prevents deletion. The department remains, and the page shows the department dependency-blocked message from DJ-017. | | |
| DJ-019 | View job records | Authenticated user; at least two jobs exist | 1. Open `/jobs`. 2. Review the heading, count, rows, and descriptions. | The jobs page loads with a correct singular/plural count. Jobs are ordered by title. Job title and description are shown; a blank description is displayed as `No description` to managers or `—` to read-only users. Managers see Add, Edit, and Delete controls. | | |
| DJ-020 | View empty job list | Authenticated user; no job records exist | 1. Open `/jobs`. 2. Review the list's empty state. | The page shows `0 jobs` and `No jobs yet.` Managers also see `Add a job` and the prompt to add a job title before assigning jobs. | | |
| DJ-021 | View job list without management access | Authenticated non-HR-manager account; job records exist | 1. Open `/jobs`. 2. Review each row and page controls. | The user can view the list and descriptions. Add, Edit, and Delete controls are not rendered. | | |
| DJ-022 | Create job with valid values | HR manager authenticated; chosen title is not already in use | 1. Open `/jobs`. 2. Enter a unique title and a description. 3. Select Create job. | One job is created, trimmed field values are saved, and the page redirects to `/jobs?message=created` with `Job created successfully.` The new row appears in title order. | | |
| DJ-023 | Create job without optional description | HR manager authenticated; chosen title is unique | 1. Leave Description blank. 2. Enter a valid job title. 3. Select Create job. | The job is created; the blank description is stored as null and displayed as `No description`. The success message is shown. | | |
| DJ-024 | Job title is required | HR manager authenticated | 1. Submit the create form with Title empty. 2. Repeat with only spaces in Title. | Client validation prevents submission, shows `Enter a job title.`, marks the title field invalid, and focuses it. No job is created. | | |
| DJ-025 | Job title length boundary | HR manager authenticated; unused test title available | 1. Submit a title exactly 150 characters long. 2. Verify it is saved. | A 150-character trimmed title is accepted and saved. | | |
| DJ-026 | Job title exceeds maximum | HR manager authenticated | 1. Submit a title longer than 150 characters directly to the server action, bypassing the input's `maxLength`. | The server rejects the input and redirects to `/jobs?error=invalid-input`. The page shows `Enter a job title and check that all fields are within their limits.` No job is created or changed. | | |
| DJ-027 | Job description length boundary and maximum | HR manager authenticated | 1. Submit a description exactly 2,000 characters long with a unique valid title. 2. Verify it is saved. | A description of 2,000 characters is accepted. | | |
| DJ-028 | Job description exceeds maximum | HR manager authenticated | 1. Submit a description longer than 2,000 characters directly to the server action, bypassing the textarea's `maxLength`. | The server rejects the input and redirects to `/jobs?error=invalid-input` with `Enter a job title and check that all fields are within their limits.` No job is created or changed. | | |
| DJ-029 | Duplicate job title on create | HR manager authenticated; a job with the test title exists | 1. Create another job using the existing title with different capitalization and/or surrounding whitespace. 2. Submit. | Trimming and case-insensitive uniqueness prevent the duplicate. The page shows `A job with that title already exists.` | | |
| DJ-030 | Edit job with valid values | HR manager authenticated; job exists | 1. Open `/jobs`. 2. Expand that row's Edit control. 3. Change the title and/or description to valid values. 4. Select Save changes. | The existing record is updated, including its updated timestamp; the page redirects to `/jobs?message=updated` and shows `Job updated successfully.` The row reflects the saved values. | | |
| DJ-031 | Edit job to a duplicate title | HR manager authenticated; two jobs exist | 1. Expand Edit for one job. 2. Change its title to the other job's title, including a case/whitespace variation. 3. Save changes. | The update is rejected, the original job remains unchanged, and `A job with that title already exists.` is shown. | | |
| DJ-032 | Edit job with invalid fields | HR manager authenticated; job exists | 1. Expand Edit. 2. Clear the title or enter only spaces and submit. 3. Separately submit a description over 2,000 characters directly to the server action. | Client validation blocks a blank/whitespace-only title with `Enter a job title.` Server-side invalid values return the invalid-input message. Existing data remains unchanged. | | |
| DJ-033 | Delete job with no dependents | HR manager authenticated; job has no employee or job-history references | 1. Select Delete for the job. 2. Verify the confirmation dialog's title and warning. 3. Select Delete job. | The dialog identifies the job and says deletion is blocked while employees are assigned. The job is deleted; the page redirects to `/jobs?message=deleted` and shows `Job deleted successfully.` The row is absent. | | |
| DJ-034 | Cancel job deletion | HR manager authenticated; job exists | 1. Select Delete. 2. Select Cancel in the confirmation dialog. | The dialog closes, the job remains unchanged, and no success message is shown. | | |
| DJ-035 | Block job deletion for current employee assignment | HR manager authenticated; an employee has the job as `employees.job_id` | 1. Open `/jobs`. 2. Select Delete for the assigned job. 3. Confirm deletion. | The job is not deleted. The page shows `This job is assigned to one or more employees. Reassign them before deleting the job.` | | |
| DJ-036 | Block job deletion for job-history-only reference | HR manager authenticated; a job-history row references the test job through `previous_job_id` or `new_job_id`; no employee currently has it as `employees.job_id` | 1. Select Delete for the job. 2. Confirm deletion. | The database's restrictive history reference prevents deletion. The job remains, and the page shows `This job is assigned to one or more employees. Reassign them before deleting the job.` | | |
| DJ-037 | Block department/job management for a non-manager | Authenticated non-HR-manager account; test department/job and direct action invocation are available | 1. Confirm Add, Edit, and Delete are absent on `/departments` and `/jobs`. 2. Attempt a create, update, and delete action directly for each catalog. | Direct actions do not change records. The department route shows `You don’t have permission to manage departments.` and the jobs route shows `You don’t have permission to manage jobs.` | | |
| DJ-038 | Unauthenticated catalog access | User is signed out with no Supabase session | 1. Open `/departments`. 2. Open `/jobs`. | Each route redirects to `/login` rather than rendering protected HR content or a generic failure state. | Both routes rendered `This section couldn’t load.`; the browser console reported `AuthSessionMissingError: Auth session missing!` and `Unable to verify your account. Please try again.` Neither route redirected to `/login`. | Fail — local browser, 2026-12-10; see S3-BUG-001 |
| DJ-039 | Department dependency check failure | HR manager authenticated; arrange for the employee dependency query to fail without deleting the department | 1. Submit department deletion while the dependency check fails. | The department is not deleted. The page shows `Employee assignments could not be checked, so the department was not deleted. Please try again.` | | |
| DJ-040 | Job dependency check failure | HR manager authenticated; arrange for the employee dependency query to fail without deleting the job | 1. Submit job deletion while the dependency check fails. | The job is not deleted. The page shows `Employee assignments could not be checked, so the job was not deleted. Please try again.` | | |

## Execution Summary

Leave results blank until execution. If test credentials, a deployed migration, or safe test data are unavailable, mark the affected cases `Blocked` and record the missing prerequisite rather than inferring a pass.

| Item | Result |
|---|---|
| Environment URL | `http://localhost:3000` |
| Build / release / commit tested | Local Next.js dev server; `docs/s3-tst-01-department-job-test-cases` |
| Database migrations applied | Not verified |
| Tester / test dates | Copilot / 2026-12-10 |
| Test account roles used | Signed out (no Supabase session) |
| Pass count | 0 |
| Fail count | 1 (DJ-038) |
| Blocked / not executed count | 39 not run; authenticated CRUD and dependency cases require test accounts, deployed migrations, and safe seeded data |
| Notes / outstanding risks | Only unauthenticated access was exercised. Do not treat the remaining cases as passed. |

## Screenshot and Evidence References

Use test data only. Do not include passwords, tokens, or real employee personal information. Store evidence in the team's approved location and reference the path or link here.

| Evidence ID | Test Case ID | Route / record ID | Description | File path or link | Captured by / date |
|---|---|---|---|---|---|
| | | | | | |

## Discovered Bugs

Create a separate row for each confirmed issue. Leave blank until a defect is reproduced; do not report an unexecuted case as a discovered bug. Include enough detail for another tester to repeat the issue.

| Bug ID | Test Case ID | Title / summary | Preconditions | Test Steps / reproduction steps | Expected Results | Actual Result | Severity / priority | Status | Screenshot / evidence reference |
|---|---|---|---|---|---|---|---|---|---|
| S3-BUG-001 | DJ-038 | No-session HR catalog routes render an error boundary instead of redirecting to login | Open a fresh/private browser session with no Supabase auth session; local app running at `http://localhost:3000` | 1. Navigate to `/departments`. 2. Observe the page and browser console. 3. Repeat at `/jobs`. | Both routes redirect to `/login` when there is no authenticated user. | Both routes render `This section couldn’t load.` The console reports `AuthSessionMissingError: Auth session missing!`; `getHrAccess()` then surfaces `Unable to verify your account. Please try again.` | Proposed: Medium / Normal | Open — reproduced locally; application fix not part of this QA documentation task | Browser console events on local routes, 2026-12-10; screenshot not captured |

## Retest Log

| Bug ID | Fix build / commit | Retested by / date | Preconditions | Test Steps | Expected Results | Actual Result | Outcome | Evidence reference |
|---|---|---|---|---|---|---|---|---|
| | | | | | | | Not Run / Pass / Fail / Blocked | |
