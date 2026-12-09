# Sprint 2 — S2-TST-06 Bug Report and Retest Log

## Objective

Record defects found while testing Customer Management, Product Management, Price History, and role-based permissions. Track each issue from discovery through developer correction and verify fixes with reproducible retests and regression checks.

## Scope and References

- Customer Management routes: `/customers`, `/customers/new`, `/customers/{customer-id}`, and `/customers/{customer-id}/edit`. Customer records use `active` and `archived` statuses. Management roles are `superadmin`, `admin`, `sales_rep`, and `crm_agent`.
- Product Management routes: `/products`, `/products/new`, `/products/{product-id}`, and `/products/{product-id}/edit`. Product statuses are `draft`, `active`, `out_of_stock`, and `archived`. Management roles are `superadmin`, `admin`, and `product_manager`.
- Price History is not wired into the current application: no application page, server action, or database types are present. `supabase/migration/S2-DBA-02 PRODUCT PRICE HISTORY TABLE.txt` is a SQL note defining `product_price_history`, an `effective_at` timestamp, and RLS policies; verify whether it has actually been applied before reporting database behavior.
- Price History SQL-note permissions allow authenticated reads and management by `superadmin`, `admin`, `product_manager`, and `sales_rep` through `is_product_admin()`. The note does not include explicit table `GRANT` statements; verify effective table privileges before attributing a database denial to RLS.
- Customer and Product application "Delete" actions archive records; they do not permanently delete them. The current Product implementation has no restore handler. Record these implementation gaps separately from defects in behavior that exists.
- Reference test cases: `docs/s2-tst-01-customer-test-cases.md` through `docs/s2-tst-05-regression-test-cases.md`. Keep actual observations in this log and leave all blank fields empty until testing occurs.

## Bug Report Instructions

1. Assign each newly confirmed defect a unique ID in the form `S2-BUG-001`. Do not reuse IDs when an issue is returned for correction or reopened.
2. Record the affected module, test-case ID, exact environment/build, account role, and relevant record IDs. Use test data only; do not include passwords, tokens, or real customer personal information.
3. Write preconditions so another tester can recreate the same state. Number the reproduction steps and state the actual result separately from the expected result.
4. Attach screenshots, logs, network/database evidence, or links using references that do not expose credentials or personal data.
5. Classify severity by user/data/security impact and priority by urgency. The tester proposes both; the QA lead or product owner confirms priority.
6. Log an implementation gap or blocked Price History scenario as such. Do not mark an unimplemented path as a verified functional failure unless the requirement has been accepted and its expected behavior is defined.

## Severity Classification

| Severity | Classification | Guidance |
|---|---|---|
| S1 - Critical | Critical | Data loss/corruption, broad outage, or a confirmed security/permission bypass with serious exposure. No reasonable workaround. Escalate immediately. |
| S2 - High | High | A core customer/product workflow is unusable, unauthorized data changes are possible, or important data is incorrect. Workaround is absent or costly. |
| S3 - Medium | Medium | A material feature or validation behavior is incorrect, but the main workflow remains usable or a reasonable workaround exists. |
| S4 - Low | Low | Cosmetic, wording, layout, or minor usability issue with no material data, access, or workflow impact. |

## Priority Classification

| Priority | Response target | Guidance |
|---|---|---|
| P1 - Urgent | Immediate triage; fix before further release/use where practical | Active security/data-integrity incident, critical outage, or widespread blocker. |
| P2 - High | Schedule for the current sprint/release | Major module flow or permission defect affecting multiple users or important work. |
| P3 - Normal | Schedule into a planned iteration | Limited-scope functional issue with a viable workaround. |
| P4 - Low | Backlog or bundle with related work | Cosmetic or low-impact issue without an operational blocker. |

Severity and priority are separate fields; for example, a serious defect can have a lower immediate priority if it is not present in the release under test.

## Bug Status Workflow

| Status | Meaning | Next action |
|---|---|---|
| Open | Reported with enough information to triage; no active fix is in progress. | Confirm reproducibility, severity, priority, owner, and scope. |
| In Progress | Accepted and actively being investigated or fixed by development. | Record the fix reference/build and hand back for retest when ready. |
| Returned for Correction | Retest failed, the issue persists, or the fix introduced a related failure. | Keep the same bug ID, add failed retest evidence, and return it to development. |
| Resolved | The original reproduction passes on the identified fix build and required regression checks pass. | Record tester, date, build, evidence, and final regression outcome. |

Use the separate retest outcome `Not Run`, `Pass`, `Fail`, or `Blocked`; it is not a bug status. A failed retest changes the bug status to `Returned for Correction`. Do not set `Resolved` based only on a developer statement or code merge.

## Module Bug Registers

Create one row per issue. Use the detailed report below for reproduction and investigation. Add rows as needed.

### Customer Management

| Bug ID | Date Found | Test Case ID | Title / Summary | Route / Customer ID | Role | Severity | Priority | Status | Owner | Retest Outcome / Build |
|---|---|---|---|---|---|---|---|---|---|---|
| | | | | | | | | | | |

### Product Management

| Bug ID | Date Found | Test Case ID | Title / Summary | Route / Product ID / SKU | Role | Severity | Priority | Status | Owner | Retest Outcome / Build |
|---|---|---|---|---|---|---|---|---|---|---|
| | | | | | | | | | | |

### Price History

| Bug ID | Date Found | Test Case ID | Title / Summary or Gap | Product ID / Price Record ID | Role | SQL Note Applied? | Severity | Priority | Status | Retest Outcome / Build |
|---|---|---|---|---|---|---|---|---|---|---|
| | | | | | | | | | | |

For Price History reports, record whether the SQL note was applied, whether the table exists, effective table grants, RLS policy state, and the exact operation attempted (read/add/edit/delete). If UI or action coverage is unavailable, mark the test execution as `Blocked` and document the missing prerequisite rather than inventing a route or expected validation rule.

### Permissions

| Bug ID | Date Found | Test Case ID | Module / Operation | Role and Account ID | UI Control Result | Server Action / RLS Result | Severity | Priority | Status | Retest Outcome / Build |
|---|---|---|---|---|---|---|---|---|---|---|
| | | | | | | | | | | |

For permission reports, distinguish a hidden/disabled UI control from server-side enforcement. Record direct action/API results separately from table/RLS results. Confirm the test account's `profiles.role`; development signups default to `superadmin`. Do not treat a UI-only restriction as proof that the server or database rejects an unauthorized write.

## Detailed Bug Report

Duplicate this record for each issue in a module register. Use exact observed values and leave fields blank until known.

| Field | Report Details |
|---|---|
| Bug ID / title | |
| Module / feature | Customer Management / Product Management / Price History / Permissions |
| Test case ID and source | |
| Date found / reporter | |
| Environment URL / release or commit | |
| Browser, OS, and device | |
| Account role / test account identifier | |
| Affected route, operation, and record IDs | |
| Preconditions | |
| Test Steps / reproduction steps | |
| Expected Results | |
| Actual Result | |
| Reproducibility / frequency | |
| Severity / priority | |
| User, data, or security impact | |
| Workaround, if any | |
| Evidence / logs / linked issue | |
| Developer owner / diagnosis | |
| Fix commit, PR, or build | |
| Current status | Open / In Progress / Returned for Correction / Resolved |
| Retest outcome and evidence reference | Not Run / Pass / Fail / Blocked |

## Retest Verification Log

Run the original reproduction steps on the developer's stated fix build. Verify the affected data and permission boundary, then record evidence. If the original failure remains or the fix causes a new failure, set the bug status to `Returned for Correction` and link the new evidence.

| Bug ID | Fix commit / PR / build | Retested by / date | Preconditions | Test Steps | Expected Results | Actual Result | Outcome | Bug Status | Evidence |
|---|---|---|---|---|---|---|---|---|---|
| | | | | | | | Not Run / Pass / Fail / Blocked | | |

## Regression Check Log

After a fix passes its original reproduction, check adjacent paths to ensure the correction did not break related customer, product, price-history, or permission behavior. Use the associated S2-TST-01 through S2-TST-05 cases where applicable, plus any focused boundary or role cases identified during triage.

| Check ID | Bug ID | Module / related case | Preconditions | Test Steps | Expected Results | Actual Result | Outcome | Tester / date | Evidence |
|---|---|---|---|---|---|---|---|---|---|
| | | | | | | | Not Run / Pass / Fail / Blocked | | |

## Verification Checklist

| Check | Result / Evidence |
|---|---|
| Original reproduction no longer occurs on the recorded fix build | |
| Expected success, validation, and error behavior is confirmed | |
| No unexpected customer, product, price, inventory, or sale data changes occurred | |
| Allowed and restricted roles were retested where permissions changed | |
| UI controls, server actions, and applicable RLS behavior agree | |
| Related regression checks passed or have linked follow-up bugs | |
| Final status, tester, date, build, and evidence are recorded | |

## Execution Summary

| Item | Result |
|---|---|
| Environment URL | |
| Build / release tested | |
| Tester / test dates | |
| Customer Management issues: Open / In Progress / Returned for Correction / Resolved | |
| Product Management issues: Open / In Progress / Returned for Correction / Resolved | |
| Price History issues or blocked gaps | |
| Permission issues: Open / In Progress / Returned for Correction / Resolved | |
| Retests: Pass / Fail / Blocked / Not Run | |
| Regression checks: Pass / Fail / Blocked / Not Run | |
| Notes / outstanding risks | |
