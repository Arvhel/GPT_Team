# Sprint 3 — S3-TST-06 Bug Report and Retest Log

## Objective

Consolidate bugs and implementation gaps found during Sprint 3 Department, Job, Employee, Job History, Salary Visibility, and HR Permission testing. Track each issue from reproducible evidence and developer assignment through fix verification and adjacent regression checks.

## Scope and References

- Department and Job Management: `/departments`, `/jobs`; HR actions are implemented in [department actions](../app/actions/departments.ts), [job actions](../app/actions/jobs.ts), and [HR access checks](../utils/supabase/hr-access.ts).
- Employee Management: `/employees`, `/employees/new`, `/employees/{employee-id}`, `/employees/{employee-id}/edit`; see [employee actions](../app/actions/employees.ts), [employee list](../app/employees/page.tsx), and [employee profile](../app/employees/%5Bid%5D/page.tsx).
- Job History: Job timeline on `/employees/{employee-id}`; see [history actions](../app/actions/employee-job-history.ts), [timeline UI](../app/employees/employee-job-history.tsx), and [history validation](../app/employees/employee-job-history-validation.ts).
- Salary and permission policies: [Salary RLS migration](../supabase/migration/hrm_employee_salary_access.sql), [employee RLS migration](../supabase/migration/hrm_employee_directory.sql), and [job-history RLS migration](../supabase/migration/hrm_employee_job_history_management.sql).
- Sprint 3 test sources: [S3-TST-01 Department/Job](./s3-tst-01-department-job-test-cases.md), [S3-TST-02 Employee](./s3-tst-02-employee-test-cases.md), [S3-TST-04 HR Permissions](./s3-tst-04-hr-permissions-test-cases.md), and [S3-TST-05 Regression](./s3-tst-05-regression-test-cases.md).
- S3-TST-03 Job History was reviewed from commit `c0b13ad` (`docs: add S3-TST-03 employee job history test cases`); that document is not present in the current `main` baseline. Its findings are referenced below by case ID (`JH-023`).
- The Sprint 3 QA docs record two failed executions of the same no-session defect (`DJ-038`, `EM-039`), not two distinct bugs. Other cases without executed results are not considered passes.

## Sprint 3 QA Review: Failed Cases, Gaps, and Risks

| Source / case | Module | Recorded result | Issue / disposition |
|---|---|---|---|
| S3-TST-01 `DJ-038` | Departments and Jobs | Fail — local browser, 2026-12-10 | Shared defect `S3-BUG-001`: unauthenticated routes rendered an error boundary instead of redirecting to `/login`. |
| S3-TST-02 `EM-039` | Employee Management | Fail — local browser, 2026-12-10 | Same `S3-BUG-001`, reproduced on `/employees`; do not count as a separate defect. |
| S3-TST-02 `EM-012` | Employee Management | Source-inspection gap; runtime not run | `S3-BUG-002`: requested employment-status filtering is absent; the existing Status filter is employee record status (`active`/`archived`). |
| S3-TST-03 `JH-023` | Salary / Job History | Code-inspection gap; no salary mutation executed | `S3-BUG-003`: no salary input/write path or salary history field exists. The current salary is read-only on the employee profile. Confirm the product requirement before treating this as a defect. |
| S3-TST-04 `HP-019` | HR Permissions | Prior no-session failure documented; no new run | Retest the shared `S3-BUG-001` on protected HR routes after a fix. No separate issue is implied. |
| S3-TST-05 `RG-021`, `RG-031` | Customer / Product Permissions | Source review only; no authenticated API test | Candidate risks only: customer status updates via direct RLS and product-manager direct RPCs may not match the stricter application permission checks. Execute safely before assigning bug IDs. |

### Findings discipline

- `S3-BUG-001` is the only Sprint 3 issue with a reproduced runtime failure recorded in the source QA docs. The observed pages exposed no employee data, but failed to provide the required login redirect.
- `S3-BUG-002` and `S3-BUG-003` are documented implementation/requirement gaps from source inspection. They have not been independently executed as runtime failures.
- `RG-021` and `RG-031` from S3-TST-05 are unverified authorization risks. Keep them in the candidate register below until direct authenticated requests confirm actual behavior.
- Do not infer a fix, assignee, severity approval, or issue-tracker status from a code change or PR merge. Record the tested build and evidence.

## Bug Status Workflow

| Status | Meaning | Required next step |
|---|---|---|
| Open | Issue has been recorded and needs triage, confirmation, or an owner. | Confirm scope, reproduction, impact, severity, priority, and developer assignment. |
| In Progress | A developer has accepted the issue and is actively working on a fix. | Record the owner and fix reference; wait for a testable build. |
| Unresolved | The issue remains after a proposed fix, the retest failed, or no acceptable fix/decision is available. | Preserve the same bug ID, attach failed retest evidence, and return it for correction or product decision. |
| Verified/Resolved | The original reproduction passes on a named build and required regression checks pass. | Record QA verifier, date, build, evidence, and final disposition. |

Retest outcome is a separate field: `Not Run`, `Pass`, `Fail`, or `Blocked`. A gap pending an acceptance decision should remain `Open` or `Unresolved`; do not mark it `Verified/Resolved` solely because the implementation is unchanged or the requirement was deferred.

## Severity and Priority

| Severity | Impact guidance |
|---|---|
| S1 — Critical | Broad outage, data loss/corruption, or a confirmed serious authorization bypass with no reasonable workaround. |
| S2 — High | Core HR workflows are unusable, unauthorized data changes/exposure are confirmed, or important employee data is incorrect. |
| S3 — Medium | Material workflow or validation defect with a workaround or limited scope. |
| S4 — Low | Cosmetic wording/layout or minor usability issue without material data/access impact. |

| Priority | Response guidance |
|---|---|
| P1 — Urgent | Immediate triage; address before further release/use where practical. |
| P2 — High | Schedule in the current sprint/release. |
| P3 — Normal | Schedule in a planned iteration. |
| P4 — Low | Backlog or bundle with related work. |

Severity and priority are separate. The existing bug entries' `Proposed: Medium / Normal` is a QA recommendation, not an approved classification. The salary gap has no priority until product acceptance is clarified.

## Confirmed / Previously Recorded Issue Register

Use synthetic accounts and records only. Keep credentials, session tokens, and real employee information out of reports and evidence.

| Bug ID | Date / source | Module / test case | Title / summary | Route / test data | Role | Severity / priority | Assigned developer | Status | Fix reference / retest |
|---|---|---|---|---|---|---|---|---|---|
| S3-BUG-001 | 2026-12-10; S3-TST-01 `DJ-038`, S3-TST-02 `EM-039`; repeated in S3-TST-04 `HP-019` | HR authentication / protected routes | No-session HR route renders an error boundary instead of redirecting to login | Fresh/private session; `/departments`, `/jobs`, `/employees` | Unauthenticated | Proposed S3 / P3 (Medium / Normal); confirm | | Open — reproduced in earlier local run | No fix/retest recorded; original console evidence, screenshot not captured |
| S3-BUG-002 | S3-TST-02 `EM-012` | Employee Management | Employee list has no employment-status filter | `/employees`; synthetic employees with varied `employment_status` | Authenticated HR user | Proposed S3 / P3 (Medium / Normal); confirm | | Open — source-inspection gap; runtime filter check pending | No fix/retest recorded |
| S3-BUG-003 | S3-TST-03 `JH-023` | Salary / Job History | Salary cannot be recorded, validated, or retained as job-history information in the application | `/employees/{employee-id}`; no salary write path/history field | HR manager | Requirement gap; severity/priority to be confirmed after acceptance | | Open — blocked pending product requirement and implementation | No salary mutation or retest executed |

## Detailed Reproduction Records

### S3-BUG-001 — No-session HR route error boundary

| Field | Report details |
|---|---|
| Preconditions | Open a fresh/private browser session with no Supabase auth session. The local app was available at `http://localhost:3000` during the previously recorded execution. |
| Test Steps / reproduction steps | 1. Navigate to `/departments`. 2. Observe the page and browser console. 3. Repeat at `/jobs` and `/employees`. |
| Expected Results | Protected routes redirect to `/login`; no protected HR data is rendered. |
| Actual Result | `/departments`, `/jobs`, and `/employees` rendered `This section couldn’t load.` The browser console reported `AuthSessionMissingError: Auth session missing!` and `Unable to verify your account. Please try again.` No employee data was observed. |
| Evidence reference | S3-TST-01 `DJ-038` and S3-TST-02 `EM-039`; browser console events dated 2026-12-10; screenshot not captured. |

### S3-BUG-002 — Employment-status filter gap

| Field | Report details |
|---|---|
| Preconditions | Employee records exist with different `employment_status` values; authenticated session and safe test records are available. |
| Test Steps / reproduction steps | 1. Open `/employees`. 2. Inspect the Status selector. 3. Request `/employees?status=on_leave`. 4. Compare the resulting records and filter value to the requested employment-status cases. |
| Expected Results | If S3-TST-02's requirement is accepted, the list should filter by employment status (`active`, `on_leave`, `terminated`, `suspended`) and show only matching employees. |
| Actual Result | Source inspection confirms the current selector and query accept employee record status only (`active`, `archived`); an unsupported value is reset to All statuses with `An unknown filter was ignored.` Runtime filter execution was not recorded. |
| Evidence reference | S3-TST-02 `EM-012`; [employee list](../app/employees/page.tsx) and [employee actions](../app/actions/employees.ts). |

### S3-BUG-003 — Salary entry/history gap (acceptance decision required)

| Field | Report details |
|---|---|
| Preconditions | Salary display exists; no salary form, mutation action, or salary field on job-history rows is present in the inspected application/schema. |
| Test Steps / reproduction steps | 1. Open an employee profile as HR. 2. Inspect Salary and Job timeline. 3. Inspect the employee salary/history actions and schema. 4. If salary entry/history is an accepted requirement, obtain the expected fields and validation rules before attempting a mutation. |
| Expected Results | Only if required by the accepted S3-TST-03 scope: provide a defined salary input, validation, and salary-history behavior; do not infer salary rules from the read-only display. |
| Actual Result | Code inspection confirms salary is held in separate `employee_salaries` rows (`NUMERIC(12,2) NOT NULL`) and read on the employee profile; no application write path, app-level salary validation, nonnegative schema check, or salary field in job history is present. No salary mutation was executed. |
| Evidence reference | S3-TST-03 `JH-023`; [employee profile](../app/employees/%5Bid%5D/page.tsx), [employee actions](../app/actions/employees.ts), and [salary RLS migration](../supabase/migration/hrm_employee_salary_access.sql). |

## Unverified Permission-Risk Candidates

Do not assign a formal bug ID or mark these as confirmed defects until a safe authenticated test demonstrates the behavior. Any direct API/RPC check must use a disposable record and the normal authenticated test account, never a service-role key.

| Candidate | Source test | Preconditions | Test Steps | Expected Results | Actual Result | Owner / status |
|---|---|---|---|---|---|---|
| Candidate A — customer status RLS boundary | S3-TST-05 `RG-021` | Authenticated `sales_rep` or `crm_agent`; disposable customer; current customer RLS migration applied | 1. Verify app archive/restore control is absent and direct server action is denied. 2. Separately attempt authenticated table UPDATE changing only `status`. 3. Verify the customer row and record the API/RLS response. | A role restricted from archive/restore by the app should also be unable to change status directly. | Not runtime-tested. Source inspection: customer UPDATE RLS policy checks `is_customer_manager()`, which includes `sales_rep`/`crm_agent`; app status changes require the stricter customer-manager/product-manager intersection. | Unassigned; execution required |
| Candidate B — product RPC permission boundary | S3-TST-05 `RG-031` | Authenticated `product_manager`; disposable product and price-history rows; current product-management migration applied | 1. Attempt archive/restore and price-history delete through app actions; record denials. 2. Invoke `archive_product`, `restore_product`, and `delete_product_price_history` individually through the authenticated RPC API, using disposable rows. 3. Verify final row states. | Direct RPC authorization should match the application's intended archive/restore/delete role restrictions; a denied role must not change data. | Not runtime-tested. Source inspection: the SECURITY DEFINER RPCs check `is_product_manager()` while the application gates these operations on the product-manager/customer-manager intersection. | Unassigned; execution required |

## Defect Intake Template

Duplicate this record for every newly discovered, confirmed issue. Use one issue ID across related test cases and link repeated occurrences rather than creating duplicate bugs.

| Field | Report details |
|---|---|
| Bug ID / title | |
| Module / feature | Department / Job / Employee / Job History / Salary / HR Permissions |
| Source test case(s) | |
| Date found / reporter | |
| Environment URL / build / commit | |
| Browser / OS | |
| Account role / safe account identifier | |
| Affected route / operation / record IDs | |
| Preconditions | |
| Test Steps / reproduction steps | |
| Expected Results | |
| Actual Result | |
| Reproducibility / frequency | |
| Severity / priority (proposed and approved) | |
| User / data / permission impact | |
| Workaround, if any | |
| Screenshot / logs / evidence reference | |
| Assigned developer | |
| Developer diagnosis / fix reference | |
| Status | Open / In Progress / Unresolved / Verified/Resolved |
| Retest outcome / verifier / date | Not Run / Pass / Fail / Blocked |

## Retest Verification Log

Retest the original reproduction on the fix build. Record the actual outcome, not the expected outcome. For a gap that needs product acceptance, keep the retest blocked until there is an agreed expected result.

| Bug ID | Fix build / commit / PR | Retested by / date | Preconditions | Test Steps | Expected Results | Actual Result | Outcome | Status | Evidence |
|---|---|---|---|---|---|---|---|---|---|
| S3-BUG-001 | | | Fresh/private session with no Supabase auth session; HR routes available | 1. Open `/departments`. 2. Repeat `/jobs` and `/employees`. 3. Confirm no protected data renders before redirect. | Each protected route redirects to `/login`; no error boundary or protected data is shown. | | Not Run | Open | |
| S3-BUG-002 | | | Product owner has accepted employment-status filtering; authenticated HR test account and synthetic status variants exist | 1. Filter for each employment status. 2. Request a single status directly. 3. Verify returned employee IDs and selected filter. | Only employees matching each selected employment status are shown; record status and employment status are not conflated. | | Blocked pending acceptance/fix | Open | |
| S3-BUG-003 | | | Product owner has defined salary entry/history requirements and validation; isolated test database and authorized fixtures available | 1. Enter and save a salary value using the delivered path. 2. Exercise agreed boundary/invalid cases. 3. Verify current salary and history visibility by HR/non-HR role. | Behavior matches the approved field, validation, persistence, history, and permission requirements. | | Blocked pending acceptance/fix | Open | |
| Candidate A | | | Authenticated `sales_rep` or `crm_agent`; disposable customer; migrated test database | 1. Confirm application status action is denied. 2. Attempt direct authenticated status UPDATE. 3. Verify whether stored status changed. | Direct status mutation is also denied for roles without app archive/restore permission. | | Not Run | Unresolved only if confirmed | |
| Candidate B | | | Authenticated `product_manager`; disposable product and history rows | 1. Confirm application archive/restore/delete actions are denied. 2. Invoke the corresponding RPCs directly, one at a time. 3. Verify each row. | RPC results match the intended role restrictions; unauthorized rows remain unchanged. | | Not Run | Unresolved only if confirmed | |

## Regression Check Log

After an issue's original reproduction passes, run the adjacent checks below and any relevant S3-TST-01 through S3-TST-05 cases. A bug is not `Verified/Resolved` until the original case and required regression checks pass on the recorded build.

| Check ID | Bug ID | Module / related case | Preconditions | Test Steps | Expected Results | Actual Result | Outcome | Tester / date | Evidence |
|---|---|---|---|---|---|---|---|---|---|
| RT-001 | S3-BUG-001 | HR route/session regression; DJ-038, EM-039, HP-019 | Signed-in HR manager and signed-out browser contexts | 1. Verify signed-in HR can access department, job, and employee routes. 2. Sign out/open fresh context and repeat protected routes. 3. Check direct mutations remain protected. | Authorized flows continue working; signed-out access redirects to login without data exposure or broken authenticated access. | | Not Run | | |
| RT-002 | S3-BUG-002 | Employee list and profile; EM-001–EM-039 | HR account; synthetic employees spanning record and employment statuses | 1. Test new employment-status filter. 2. Recheck search, department/job filters, record-status filter, profile, edit, archive, and restore. | New filter returns exact matching employees and does not regress existing list filters or employee lifecycle behavior. | | Not Run | | |
| RT-003 | S3-BUG-003 | Salary display and permissions; JH-021–JH-024, HP-012–HP-014 | Approved salary acceptance criteria; HR and linked non-HR accounts; synthetic salaries | 1. Add/update salary as permitted. 2. Verify HR display and persistence. 3. Verify non-HR profile and direct reads remain restricted. 4. Verify any accepted salary history. | Salary changes persist and format as specified; non-HR users cannot read or change salary; agreed salary history is accurate. | | Blocked | | |
| RT-004 | Candidate A | Customer status access; RG-021 | Test accounts for `sales_rep`, `crm_agent`, `superadmin`, and `admin`; disposable customer | 1. Compare UI, server action, and direct authenticated table update for each role. 2. Verify status and record after each attempt. | Only roles authorized by the agreed policy can archive/restore; allowed customer create/edit/read workflows continue to work. | | Not Run | | |
| RT-005 | Candidate B | Product and Price History permissions; RG-024–RG-031 | Test accounts for `product_manager`, `sales_rep`, `superadmin`, and `admin`; disposable product/history | 1. Compare UI, server action, RPC, and RLS outcomes for view/add/edit/archive/restore/history delete. 2. Verify product/history rows and effective price. | UI, server actions, database RPCs, and RLS enforce the same approved role matrix; authorized product/price workflows still work. | | Not Run | | |

## Screenshot and Evidence Register

Record a secure reference, not credentials or unredacted employee data. For permission defects, retain separate evidence for UI visibility, server-action/API outcome, and database/RLS result.

| Evidence ID | Bug / case ID | Environment / build | Route / safe record IDs / role | Evidence description | File path or approved link | Captured by / date |
|---|---|---|---|---|---|---|
| | | | | | | |

## Verification Checklist

| Check | Result / evidence |
|---|---|
| Original reproduction steps were executed on a named fix build | |
| Expected and actual results are recorded separately | |
| Relevant department, job, employee, job-history, and salary records were checked for unintended changes | |
| Role restrictions were checked at UI, server-action, and applicable RLS/API layers | |
| Adjacent regression checks passed or linked follow-up issues were created | |
| Screenshot/log references are secure and contain no credentials or real employee data | |
| Developer owner, fix reference, status, verifier, date, and build are complete | |
| Status changed to Verified/Resolved only after retest and regression checks passed | |

## Execution Summary

Current source QA records two failed test-case executions (`DJ-038` and `EM-039`) that map to one shared bug, plus two source-inspection gaps and two unverified permission-risk candidates. Update counts after additional testing; do not count a source review as an executed pass.

| Item | Result |
|---|---|
| Environment URL / Supabase project | |
| Build / release / commit tested | |
| Tester / test dates | |
| Total confirmed issues: Open / In Progress / Unresolved / Verified/Resolved | |
| Confirmed runtime defects | |
| Source-inspection gaps pending decision | |
| Permission-risk candidates executed / confirmed | |
| Retests: Pass / Fail / Blocked / Not Run | |
| Regression checks: Pass / Fail / Blocked / Not Run | |
| Outstanding risks / notes | |
