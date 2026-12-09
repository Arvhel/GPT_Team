# Department & Job Management — Developer Handoff

This handoff pairs with the [interactive Department and Job Management wireframes](../wireframes/department-job-management.html). The HTML preview switches screens and list states locally; example data and form submissions do not read or change application data.

## Wireframe coverage

The preview includes:

- Department list, create department, and edit department
- Job list, create job, and edit job
- Loading, empty, and error states for both lists
- Search and department filtering, row actions, required-field labels, and save feedback

All screens use the existing Hope workspace shell, navigation, breadcrumb/profile strip, green accent, dark header/sidebar, and cream content background. No production pages, login/signup screens, or application colors were changed for this issue.

## Departments

The current Department implementation supports a department name and optional description. Use the existing constraints:

- Department name is required and limited to 120 characters.
- Description is optional and limited to 2,000 characters.
- Department edits preserve the existing record and should report duplicate names and save failures clearly.
- The list should show department name and description. A team-member count is a useful proposed addition, but must be derived from employee assignments rather than stored as hand-entered data.
- Existing departments with employees cannot be deleted; preserve that dependency behavior and explain the blocker rather than presenting a misleading destructive action.

The illustrative list names and member counts in the preview are design-only examples, not seeded records.

## Job catalog proposal

The current Employee model stores a position/job title on the employee record; there is no separate job catalog table in the current implementation. The Job Management list and forms in this wireframe are therefore a proposed catalog flow, not a claim about existing persisted jobs.

Proposed fields shown:

- Job title (required)
- Department (required, selected from existing departments)
- Description (optional)
- Status (active or archived)

Before implementation, confirm whether jobs should be a reusable catalog entity or remain employee-level `position` text. If a separate catalog is approved, agree on migration, assignment/rename/archive behavior, and whether current employee counts are included in queries. Avoid implying salary bands, reporting lines, or other fields that have not been specified.

## States and behavior

- **Loading:** preserve the table layout with non-interactive skeleton rows and an accessible loading status.
- **Empty:** explain what belongs on the page and provide the relevant create action.
- **Error:** state what failed and offer retry. Do not display a blank table as though no records exist.
- **Validation:** use native required-field checks and retain labels, then add inline server-side errors for duplicate/invalid values without discarding recoverable inputs.
- **Success:** announce the completed create/update in a status region and return to the relevant list.
- Keep actions permission-gated using the existing HR access policy.
- Make data tables horizontally scrollable on narrow screens; stack form fields and keep all actions keyboard accessible.

## Existing implementation references

- Department list and edit/create actions: [`app/departments/page.tsx`](../../app/departments/page.tsx), [`app/actions/departments.ts`](../../app/actions/departments.ts)
- Employee directory and position/department display: [`app/employees/page.tsx`](../../app/employees/page.tsx), [`app/actions/employees.ts`](../../app/actions/employees.ts)
- Shared workspace shell and colors: [`app/components/workspace-header.tsx`](../../app/components/workspace-header.tsx), [`app/components/workspace-sidebar.tsx`](../../app/components/workspace-sidebar.tsx), [`app/globals.css`](../../app/globals.css)
- Existing HR form and table styles: [`app/hrm.css`](../../app/hrm.css)

The static wireframe is a reviewable design reference. It does not create job routes, database tables, employee assignments, or seeded sample data.
