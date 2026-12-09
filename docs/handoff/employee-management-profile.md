# Employee Management and Profile Wireframes

## Deliverable

- [Interactive employee-management wireframe](../wireframes/employee-management-profile.html)
- Static HTML only: the preview uses illustrative records, has no Supabase connection, and never reads or writes application data.
- The screen and list-state controls demonstrate the directory, create and edit forms, employee profile, and loaded/loading/empty/error states.
- The signed-in account label is a visual placeholder; it does not represent or synchronize an authenticated user.

## Design and scope

The wireframe follows the current Hope, Inc. workspace shell, navigation, palette, typography, and card/table/form styling. It is a handoff artifact, not an application UI change. No application routes, styles, or components were changed.

The employee directory preview provides search by employee number, name, or email, with department, job, and record-status filters. Employee rows link to a profile or edit-form view. The profile groups contact and personal details separately from employment details and includes a job-history section.

All names, email addresses, phone numbers, dates, employee numbers, and history entries in the preview are fictional layout examples. The `example.test` email domain is reserved for examples. The create/edit forms only run browser validation and show a preview-only message; they do not save records.

## Existing implementation alignment

| Wireframe area | Existing implementation reference | Handoff notes |
| --- | --- | --- |
| Directory and filters | [Employee directory](../../app/employees/page.tsx) | Existing route lists employees and provides search and department/job/status filtering. |
| Create/edit form | [Employee record form](../../app/employees/employee-record-form.tsx), [Employee validation](../../app/employees/employee-form-validation.ts) | Employee number, first and last name, email, department, job, hire date, employment type, and employment status are required. Phone is optional. Separation date is required for terminated employment and cannot precede hire date. |
| Profile and access | [Employee profile route](../../app/employees/[id]/page.tsx), [HR access rules](../../utils/supabase/hr-access.ts) | Salary and job-history visibility are permission-aware; do not expose restricted data to unauthorized users. |
| Job timeline | [Employee job history component](../../app/employees/employee-job-history.tsx) | The profile preview shows history as a section; the existing history workflow has separate permission and management rules. |
| Local People workspace | [People page](../../app/people/page.tsx) | This route is a local-state workspace and is not the employee CRUD data source. |

### Status distinction

The application has two separate status concepts:

- **Employment status:** active, on leave, terminated, or suspended.
- **Employee record status:** active or archived.

The form/profile preview shows employment status as a field and record status as a separate value. The directory's status filter follows the current employee-record status behavior.

## State and interaction behavior

- **Loaded:** illustrative rows; search and filters operate only on those static rows.
- **Loading:** skeleton rows with an accessible status label.
- **Empty:** separate first-employee guidance and an add-employee action.
- **Error:** explicit retrieval failure and retry action; the error state is not represented as an empty list.
- **Create/edit:** native required-field and email validation; terminated status makes separation date required. Submitting only returns to the list and states that no data was saved.
- **Profile:** shows contact, department, job, employment dates/type/status, record status, and job-history examples. Salary remains restricted and no salary value is shown.

These are illustrative states and interactions, not a promise of backend behavior. Production error messages, permission checks, form persistence, and transitions should continue to follow the existing application actions and access rules.

## Acceptance-criteria handoff

- Employee list, search, filters, and create/edit entry points: shown on the directory screen.
- Create and edit forms: shown with fields and required/optional states aligned to current validation.
- Profile personal/contact, department/job, and employment status details: shown, with employment and record status distinguished.
- Loading, empty, and error states: selectable from the preview controls.
- Existing ERP visual language: retained in the static handoff; application design was not modified.
- Review and revisions: the first draft is ready for stakeholder feedback. No reviewer feedback has been recorded yet; capture requested changes and their resolution here in the next revision.
