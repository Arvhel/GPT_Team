# Sprint 3 — S3-TST-03 Employee Job History Test Cases

## Objective

Verify that job history entries are correctly associated with employees, recorded with valid effective dates, displayed chronologically, and added, edited, and deleted only by permitted users. Verify promotion and department-transfer presentation and document the separate current-salary display and validation limitations.

## Scope and References

- Job history is displayed in the **Job timeline** section of `/employees/{employee-id}`. There is no separate job-history route.
- HR managers (`superadmin`, `admin`, and `hr_manager`) can add, edit, and delete entries. A non-manager can view the timeline only for their own linked employee profile; add/edit/delete controls are not shown and server actions require an HR manager.
- The timeline lists entries by `effective_date` ascending, then `created_at` ascending. Each entry displays the selected new job and department, effective date, previous-to-new job and department changes, and nonblank notes.
- Job history fields: employee ID (bound from the profile route), optional previous job, required new job, optional previous department, required new department, required effective date, and optional notes (maximum 2,000 characters). Blank optional selections/notes are stored as null.
- Effective date must be a real `YYYY-MM-DD` date. The same employee cannot have two entries with the same effective date; the database enforces uniqueness on `(employee_id, effective_date)`. A different employee may have an entry on that date.
- The application has no general effective-date restriction against past/future dates or dates before the employee's hire date. When editing an existing history row with a non-null `end_date`, the effective date may not be after that end date. The database also checks `end_date >= effective_date`.
- Job history does **not** have a salary field in the current application types or migration. Salary is stored separately in `employee_salaries`, whose `employee_id` primary key allows one current salary row per employee. It is shown on the employee profile and has no application input/update form or application-level validation. The salary table column is `NUMERIC(12,2) NOT NULL`; the migration defines no nonnegative salary check. Do not infer additional salary business rules without an approved requirement.
- Implementation references: [Employee profile](../app/employees/%5Bid%5D/page.tsx), [Job history timeline and forms](../app/employees/employee-job-history.tsx), [History validation](../app/employees/employee-job-history-validation.ts), [History server actions](../app/actions/employee-job-history.ts), [HR access checks](../utils/supabase/hr-access.ts), [Database row types](../utils/supabase/database.types.ts), [Job history migration and constraints](../supabase/migration/hrm_employee_job_history_management.sql), and [Salary table and RLS migration](../supabase/migration/hrm_employee_salary_access.sql).

## Test Data

Use synthetic employees and test-only job history entries. Record the employee IDs and entry IDs used in each test.

| Record / field | Suggested setup | Notes |
|---|---|---|
| Employee A | HR-visible employee with current job `Junior Analyst` in `Finance` | Use for promotion and transfer scenarios |
| Employee B | A different HR-visible employee | Use to verify per-employee effective-date uniqueness |
| Promotion | Previous job `Junior Analyst`; new job `Senior Analyst`; same department `Finance`; effective date `2026-03-01` | Expected to display as a job change |
| Department transfer | Previous and new departments `Finance` and `Operations`; same job; effective date `2026-04-01` | Expected to display as a department change |
| Notes | `Promotion after annual review` | Optional; maximum 2,000 characters |
| Current salary | `72500.50` | Seed only through an approved test database fixture; display is currency formatted |

## Test Cases

| ID | Feature / Test Case | Preconditions | Test Steps | Expected Results | Actual Result | Outcome / Evidence |
|---|---|---|---|---|---|---|
| JH-001 | View employee job timeline | HR manager authenticated; employee has at least two history entries with different effective dates | 1. Open `/employees/{employee-id}`. 2. Locate Job timeline. 3. Review each entry and order. | Entries belong to the requested employee and appear oldest to newest by effective date; equal dates (if legacy data exists) are ordered by created date. Each entry shows new job and department, effective date, and job/department transitions. Nonblank notes are shown. | | |
| JH-002 | View empty job timeline | Authenticated user may view the employee profile; no job-history rows exist for that employee | 1. Open the employee profile. 2. Review Job timeline. | The timeline shows `No job timeline entries yet` and the message that promotions and transfers recorded for the employee will appear there. HR managers see Add job history entry; read-only viewers do not. | | |
| JH-003 | Verify entry is linked to the correct employee | Employee A and Employee B exist; HR manager authenticated | 1. Open Employee A's profile and add an entry. 2. Verify it appears in A's timeline. 3. Open B's profile and confirm the entry is absent. 4. In an authorized test database query, verify the row's `employee_id` equals A's ID. | The entry is associated with Employee A only. It is not shown on Employee B's timeline, and its stored `employee_id` matches the profile route used to create it. | | |
| JH-004 | Record and display a promotion | HR manager authenticated; Employee A currently has a job and department | 1. Expand Add job history entry on A's profile. 2. Select current job as Previous job, `Senior Analyst` as New job, and the same department for previous/new. 3. Enter a valid effective date and optional note. 4. Select Add entry. | The entry is saved with the correct employee, previous/new job, department, effective date, and note. The timeline shows `Junior Analyst → Senior Analyst`, the unchanged department, the new job/department heading, and the effective date. The profile shows `Job history entry added successfully.` | | |
| JH-005 | Record and display a department transfer | HR manager authenticated; Employee A has a current job and department | 1. Add an entry with the same previous/new job and different previous/new departments. 2. Use a valid effective date and submit. | The timeline shows no job change (same job on both sides) and the correct department transition, e.g. `Finance → Operations`. The entry is linked to A and displays its effective date. | | |
| JH-006 | Add valid entry with optional previous values and notes | HR manager authenticated; employee, new job, and new department exist | 1. Leave Previous job and Previous department at `Not recorded`. 2. Select required New job and New department. 3. Enter a valid effective date. 4. Leave Notes blank and submit. | The entry is created. Optional prior values and blank notes are stored as null and displayed as `Not recorded` or omitted as appropriate. The profile shows `Job history entry added successfully.` | | |
| JH-007 | Require new job, new department, and effective date | HR manager authenticated; employee profile is open | 1. Expand Add job history entry. 2. Leave New job, New department, or Effective date empty in turn and submit. 3. Repeat with direct server-action submissions bypassing browser constraints. | The browser prevents an empty required control from submitting. Server submissions with missing values redirect to `/employees/{employee-id}?historyError=invalid-input` and show `Check the job and department selections, effective date, and notes.` No entry is created. | | |
| JH-008 | Reject malformed or impossible effective dates | HR manager authenticated; valid new job and department selected | 1. Enter a malformed date or impossible date such as `2026-02-30`. 2. Submit. 3. Repeat through a direct server-action request. | Client validation shows `Enter a valid effective date.` Direct invalid input returns `historyError=invalid-input` with `Check the job and department selections, effective date, and notes.` No entry is saved. | | |
| JH-009 | Reject duplicate effective date for the same employee | Employee A already has a history entry for the selected date | 1. Add another entry to Employee A using the same effective date. 2. Submit. | No second entry is created. The timeline shows `An employee can have only one job history entry for this effective date.` The database unique constraint also rejects duplicate `(employee_id, effective_date)` values. | | |
| JH-010 | Allow same effective date for different employees | Employee A and Employee B exist; neither has an entry on the chosen date | 1. Add an entry for Employee A on a chosen effective date. 2. Add an entry for Employee B on that same date. | Both entries are accepted because effective-date uniqueness is per employee, not global. Each profile shows only its own entry. | | |
| JH-011 | Edit entry without changing its effective date | HR manager authenticated; selected history entry exists | 1. Expand Edit entry for the selected row. 2. Change notes or job/department selections but keep its current effective date. 3. Select Save changes. | The edit succeeds; the entry retains its ID and employee association, displays updated values, and the profile shows `Job history entry updated successfully.` An entry is not treated as a duplicate of itself. | | |
| JH-012 | Edit entry to another entry's effective date | HR manager authenticated; the same employee has two entries on distinct dates | 1. Edit one entry and change its effective date to the other entry's date. 2. Save. | The update is rejected; no entry data changes. The timeline shows `An employee can have only one job history entry for this effective date.` | | |
| JH-013 | Effective date and existing end-date rule | HR manager authenticated; selected existing history entry has a non-null `end_date` | 1. Edit the entry with an effective date on or before its end date. 2. Save. 3. Try a date after its end date. | A valid date not after the entry's end date can be saved. A later date is rejected with `The effective date cannot be after this entry's end date.` in client validation; a direct server action returns `historyError=invalid-input` and the history form error. | | |
| JH-014 | Effective dates outside the current date or hire-date range | HR manager authenticated; valid job and department selections exist | 1. Add a valid future effective date. 2. If test data allows, add a valid date before the employee's hire date. | Current application validation has no future-date or hire-date comparison; valid calendar dates are accepted unless the existing entry's end-date rule applies. Record any separately specified product rule as a requirement gap, not as current validation. | | |
| JH-015 | Reject unavailable job or department selection | HR manager authenticated; use a valid-format UUID that does not identify an existing job or department | 1. Submit an entry with a missing job/department selection. 2. Repeat with a deleted/nonexistent selection using a direct server action. | The entry is not saved. A selection that cannot be looked up redirects with `historyError=invalid-selection` and shows `A selected job or department is no longer available. Refresh and try again.` Missing required selections are covered by JH-007. | | |
| JH-016 | Notes length and optional blank notes | HR manager authenticated; valid entry selections available | 1. Add an entry with a 2,000-character Notes value. 2. Verify it saves. 3. Submit more than 2,000 characters directly to the action. 4. Submit blank notes. | Up to 2,000 characters is accepted. Blank notes are stored as null and omitted from the timeline. Over-limit client values are constrained by `maxLength`; a direct invalid submission returns `historyError=invalid-input` with `Check the job and department selections, effective date, and notes.` | | |
| JH-017 | Delete entry when permitted | HR manager authenticated; employee has at least two history entries | 1. Select Delete entry on one row. 2. Verify the confirmation title and warning. 3. Select Delete entry in the dialog. | The dialog says `Delete this job history entry?` and explains that only this entry is permanently removed. The selected history row is deleted, other entries and the employee remain, and the profile shows `Job history entry deleted successfully.` | | |
| JH-018 | Cancel history-entry deletion | HR manager authenticated; employee has a history entry | 1. Select Delete entry. 2. Select Cancel. | The dialog closes without submitting a deletion; the history entry and employee remain unchanged. | | |
| JH-019 | Restrict history mutations for a non-HR employee | Authenticated non-HR employee is viewing their own profile and timeline | 1. Confirm the employee can view their timeline. 2. Confirm Add, Edit entry, and Delete entry controls are absent. 3. Attempt add, update, and delete server actions directly. | The employee can read their own timeline but cannot manage entries. Direct actions fail the HR-manager check, redirect to `/employees?error=forbidden`, and show `You don't have permission to manage employees.` No history row changes. HR managers retain add/edit/delete access. | | |
| JH-020 | Prevent cross-employee history mutation | HR manager authenticated; entry belongs to Employee A and Employee B exists | 1. Attempt to update or delete A's entry using B's employee ID with the history ID. | The action scopes mutations to both employee ID and history ID; it does not change or delete A's row and returns a not-found history error for the requested profile. | | |
| JH-021 | Salary display for HR and missing salary | HR manager authenticated; seed a current salary row for one employee and no salary row for another through an approved test fixture | 1. Open each employee profile. 2. Review Salary. | The salary is displayed as USD using `en-US` currency formatting (for example, `72500.50` appears as `$72,500.50`). An HR-visible employee without a salary row shows `Not recorded`. | | |
| JH-022 | Salary visibility restriction | Authenticated non-HR employee can view their own profile; salary row exists | 1. Open the employee profile. 2. Review Salary. 3. If permitted by the test environment, attempt a direct read of `employee_salaries` as that user. | The profile shows `Restricted` and `Salary information is limited to HR roles.` The HR-only salary policy denies direct non-HR reads. | | |
| JH-023 | Salary recording/validation and salary history scope | HR manager authenticated; test environment has access to application and an approved database fixture | 1. Inspect the employee profile, job-history forms/actions, and salary schema for an application salary entry/update path. 2. Inspect the history row/schema for salary fields. 3. If a salary input is an approved acceptance requirement, attempt its boundary/invalid-value cases only after rules are specified. | **Current implementation gap:** there is no salary input, write action, or salary validation in the app, and job-history entries have no salary field. Current salary is held in the separate `employee_salaries` table (`NUMERIC(12,2) NOT NULL`) and is read-only in the profile. The schema contains no nonnegative salary check. Mark salary entry/history validation as blocked until an application path and acceptance rules are defined; do not invent pass criteria. | Code inspection confirms no app salary write path or history salary field; no salary mutation executed. | Gap / blocked |
| JH-024 | Salary database constraints (test database only) | Salary migration is applied; isolated test database and authorized fixture access are available | 1. Insert a valid test salary within `NUMERIC(12,2)` range. 2. Attempt a null salary and a value outside the column's precision. 3. If salary policy is specified, separately attempt a negative value. | A valid numeric salary is stored; null and values exceeding `NUMERIC(12,2)` are rejected by the database. The current schema has no nonnegative check, so a negative value is not rejected by that schema alone; treat any required nonnegative rule as a product/schema gap. Do not run these writes against production data. | | |
| JH-025 | History access and missing employee/entry errors | HR manager authenticated; one valid profile/entry and one nonexistent ID are available | 1. Open a valid employee profile and timeline. 2. Try a nonexistent employee profile. 3. Submit an update/delete using a nonexistent history ID. | A valid profile shows only entries for that employee. Missing profile is not found. Missing history returns `historyError=not-found` with `The employee or job history entry could not be found. Refresh and try again.` | | |

## Execution Summary

Leave actual results blank until execution. Use only synthetic employee data. If a salary write/validation requirement has no application path or defined rule, mark it blocked rather than treating an assumed rule as a test failure.

| Item | Result |
|---|---|
| Environment URL | |
| Build / release / commit tested | |
| Database migrations applied | |
| Tester / test dates | |
| Account roles tested | |
| Pass count | |
| Fail count | |
| Blocked / not executed count | |
| Notes / outstanding risks | |

## Screenshot and Evidence References

Do not include passwords, tokens, or real employee personal information. Store screenshots and logs in the team's approved location and reference the path or link here.

| Evidence ID | Test Case ID | Route / employee ID / history ID | Description | File path or link | Captured by / date |
|---|---|---|---|---|---|
| | | | | | |

## Discovered Bugs and Gaps

Add a row for each reproduced defect or confirmed implementation gap. Record source-inspection-only findings as gaps and leave runtime results unclaimed.

| Bug ID | Test Case ID | Title / summary | Preconditions | Test Steps / reproduction steps | Expected Results | Actual Result | Severity / priority | Status | Screenshot / evidence reference |
|---|---|---|---|---|---|---|---|---|---|
| S3-BUG-003 | JH-023 | Salary cannot be recorded or validated in the application or job-history timeline | Salary display is implemented; no salary form, mutation action, or salary property exists on job-history rows | 1. Open an employee profile as HR. 2. Inspect Salary and Job timeline. 3. Inspect the salary and job-history schema/actions. | If recording salary changes is required by S3-TST-03, provide a defined salary input, validation rules, and a way to retain/show salary history. | Current app only reads and displays a separate employee salary; job-history schema has no salary field. `employee_salaries.salary` is `NUMERIC(12,2) NOT NULL` with no nonnegative check; no app-level salary validation or write path exists. | Requirement gap; priority to be confirmed | Open / blocked pending product acceptance and implementation | Code references listed in Scope and References; screenshot not captured |

## Retest Log

| Bug ID | Fix build / commit | Retested by / date | Preconditions | Test Steps | Expected Results | Actual Result | Outcome | Evidence reference |
|---|---|---|---|---|---|---|---|---|
| | | | | | | | Not Run / Pass / Fail / Blocked | |
