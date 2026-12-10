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

## Job catalog

The current implementation includes a persisted `jobs` catalog. Job records have a required title and optional description; employees reference a job separately from their department. The job management preview in this wireframe predates that implementation and its department/status fields should not be treated as current job fields.

- Job title is required and limited to 150 characters.
- Description is optional and limited to 2,000 characters.
- A job with assigned employees cannot be deleted; explain the dependency and require reassignment first.
- Keep department assignment on the employee record. Do not imply that a job itself has a department, active/archive status, salary band, or reporting line.
- Before adding further job fields or lifecycle behavior, agree on the data model and migration with stakeholders.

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
