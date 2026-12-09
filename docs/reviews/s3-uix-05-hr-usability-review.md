# S3-UIX-05 — Sprint 3 HR Usability Review

- **Issue:** [#116 — Conduct Usability Review of Implemented HR Screens](https://github.com/Arvhel/GPT_Team/issues/116)
- **Review baseline:** `main` at `b4f74d1` (includes merged PR #237)
- **Review date:** 2026-12-10
- **Scope:** Department management, job management, employee list and profile, search/filter behavior, forms, navigation, and responsive layouts.

## Review limitations

The local Supabase project does not expose `public.jobs` and is missing required employee-directory columns (`employees.first_name` returns `42703`). The development app therefore shows read-only demo data for Jobs and Employees. The department route loads four real departments and its edit and delete-confirmation interactions were reviewed. Employee create shows the read-only migration notice; job and employee write flows could not be exercised. No forms were submitted, no destructive action was confirmed, and no database migrations or writes were performed.

## Summary

The HR routes use the shared Hope workspace shell and provide clear navigation between Employees, Jobs, and Departments. Search returned the expected employee, department edit disclosure opened correctly, and the delete confirmation could be canceled without changing data. Narrow layouts stack the filters and form fields and provide labeled table cells.

The most important usability issue is very low contrast for text inside white HR cards and tables. The employee table also needs horizontal scrolling at a common laptop-width viewport. A few labels and destructive-action messages could be clearer.

## Findings and recommendations

### P1 — Text on white HR surfaces is nearly unreadable

Table body text and employee-profile values inherit the global light `--paper` text color (`rgb(240, 242, 233)`) while their table/card backgrounds are white. The measured contrast ratio was **1.13:1**, far below the **4.5:1** WCAG AA target for normal text. This affects the department/job/employee table values and profile details; screenshots show names and values that are difficult to distinguish from the white surface.

**Recommendation:** Set a dark foreground color for HR table cells and profile values, and check other text nested in white HR surfaces. Preserve the existing layout and palette while ensuring normal text reaches at least 4.5:1 contrast.

**Evidence:** [Global text color](../../app/globals.css), [HR table and detail styles](../../app/hrm.css), [employee profile](../../app/employees/[id]/page.tsx).

### P2 — Employee directory columns require horizontal scrolling at laptop widths

At a 1,295px browser content width, the employee table measured 1,285px while its visible wrapper was 1,214px wide. The trailing columns are therefore clipped until the user scrolls the table horizontally, and the page does not explain that more columns are available.

**Recommendation:** Prioritize the most-used columns at intermediate widths and provide a visible scroll cue if horizontal scrolling remains necessary. Keep the labeled, stacked-cell behavior on narrow screens.

**Evidence:** [Employee directory](../../app/employees/page.tsx), [responsive table styles](../../app/hrm.css).

### P3 — Status filter labels do not match status display labels

The employee status filter shows lowercase `active` and `archived`, while status badges and employment details use title case. This makes the same concepts look inconsistent while scanning and filtering.

**Recommendation:** Keep the existing filter values but present their labels as “Active” and “Archived.”

**Evidence:** [Employee directory filters](../../app/employees/page.tsx).

### P3 — Delete confirmation gives no record-specific dependency context

The department confirmation explains that deletion is blocked when employee or job-history records depend on the department, but every row still offers the same enabled Delete action and the dialog does not say whether this department currently has dependents. The server checks dependencies after confirmation, so a blocked attempt can still require an extra round trip and error-state recovery. The job flow follows the same general pattern.

**Recommendation:** Where feasible, show the current dependency count or explain in the dialog that confirmation may be rejected and point to reassignment. Keep the server-side dependency check as the source of truth.

**Evidence:** [Department deletion action](../../app/actions/departments.ts), [department confirmation](../../app/departments/page.tsx), [job deletion action](../../app/actions/jobs.ts), [job confirmation](../../app/jobs/page.tsx).

## Reviewed strengths

- Shared workspace branding, breadcrumbs, and links between the three HR areas are consistent.
- Employee search and department/job/status filters are labeled; the “Nina” search returned the matching employee.
- The employee list distinguishes employment status from record status and links each person to a profile.
- Employee profiles keep salary restricted and show the job timeline separately from current employment details.
- Department edits are disclosed in place; delete confirmation is explicit, keyboard-accessible, and cancelable.
- At narrow widths, filters and forms stack and table cells receive visible labels.

## Recommendation order

1. Fix text contrast on white HR surfaces.
2. Reduce or clearly signal employee-table horizontal scrolling at intermediate widths.
3. Standardize visible status labels.
4. Add record-specific dependency context to destructive confirmations.
5. Re-run create/edit and dependency-blocked flows in a staging environment after the employee-directory and job migrations are applied.

This is a usability review only. No application UI or database changes were made.
