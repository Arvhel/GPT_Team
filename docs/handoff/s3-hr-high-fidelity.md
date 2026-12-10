# Sprint 3 People & HR High-Fidelity Handoff

## Deliverable

- [Interactive high-fidelity mockup](../mockups/s3-hr-high-fidelity.html)
- Static HTML preview only. It has no Supabase connection, performs no network requests, and does not read or change application data.
- The screen selector covers department management, job management, the employee directory, and an employee profile with job history.
- List controls demonstrate loaded, loading, empty, and error states. Forms use browser validation; confirmation dialogs demonstrate dependency-blocked deletion. The profile timeline can show available, empty, error, and restricted states.
- All names, employee numbers, dates, descriptions, and counts are illustrative. Email addresses use the reserved `example.test` domain.

## Visual and responsive direction

The mockup follows the current Hope workspace visual language: dark-green workspace shell and sidebar, moss accents, warm neutral content surfaces, Georgia headings, restrained borders, and compact tables and forms. The HTML preview remains a standalone handoff artifact; the live HR routes are implemented separately in the existing application UI and retain its current branding and component styles.

At narrower widths, the sidebar becomes a horizontally scrollable navigation row, tables remain horizontally scrollable, profile cards stack, and form fields become one column. Keyboard focus is visible, dialog controls have accessible names, and reduced-motion preferences are respected.

## Screen and interaction notes

### Department directory

- Show department name, optional description, and employee count derived from assignments. Counts in the preview are examples, not seeded records.
- Department name is required and limited to 120 characters; description is optional and limited to 2,000 characters.
- Keep create/edit actions permission-gated. A department with assigned employees cannot be deleted; explain the dependency and require reassignment first.

### Job catalog

- Jobs are persisted records in the current implementation, with a required title (maximum 150 characters) and optional description (maximum 2,000 characters).
- Employee job assignments are managed on employee records. The current job model does not attach a department, status, salary band, or reporting line to the job itself.
- A job with assigned employees cannot be deleted; explain the dependency and require reassignment first.

### Employee directory and profile

- Directory search and filters cover employee number/name/email, department, job, and employee record status.
- Create/edit fields align to the current employee validation: employee number, first and last name, email, department, job, hire date, employment type, and employment status are required; phone is optional. Terminated employment requires a separation date that cannot precede the hire date.
- Keep employment status (active, on leave, terminated, or suspended) distinct from employee-record status (active or archived).
- Profile details group contact information separately from current job, department, hire date, employment type/status, and record status. Salary is not shown.

### Job-history timeline

- Display history oldest to newest by effective date, with the current assignment kept separate from historical entries.
- Empty history, request failure, and restricted access are different states; do not present a failed or unauthorized request as an empty timeline.
- History records do not contain a per-event promotion/transfer classification or salary history. Example labels are illustrative only; do not infer a promotion from a title change or compensation change from any timeline entry.
- Keep salary separate and render it only when the server-side HR permission allows it. A client-side preview control must never become a production authorization mechanism.

## State and validation behavior

- **Loading:** preserve the list layout and announce that records are loading.
- **Empty:** explain the purpose of the page and offer the relevant create action.
- **Error:** explain what failed and provide retry. An error is not an empty result.
- **Forms:** retain visible labels, required-field indicators, and native validation; show server-side failures without losing recoverable values.
- **Confirmation:** prevent deletion when employee assignments exist and explain the required reassignment. Do not report a preview action as a successful data change.
- **Access:** keep all production read/write actions behind the existing HR access policies.
- The mockup's “Retry preview,” form submit, and confirmation actions are local demonstrations only; the preview explicitly reports that no request or data change occurred.

## Implementation references

- Department CRUD and assigned-employee deletion check: [`app/actions/departments.ts`](../../app/actions/departments.ts)
- Job CRUD and assigned-employee deletion check: [`app/actions/jobs.ts`](../../app/actions/jobs.ts)
- Employee record fields and status: [`app/actions/employees.ts`](../../app/actions/employees.ts), [`app/employees/employee-form-validation.ts`](../../app/employees/employee-form-validation.ts)
- Employee job-history permissions and fields: [`app/employees/employee-job-history.tsx`](../../app/employees/employee-job-history.tsx), [`app/actions/employee-job-history.ts`](../../app/actions/employee-job-history.ts)
- HR access policy: [`utils/supabase/hr-access.ts`](../../utils/supabase/hr-access.ts)
- Shared workspace tokens and shell: [`app/globals.css`](../../app/globals.css), [`app/hrm.css`](../../app/hrm.css)

## Existing-route development fallback

- The existing `/employees`, `/employees/[id]`, `/employees/new`, and `/jobs` routes show clearly labeled, read-only demo records in development only when a recognized employee-directory or job-catalog schema error is returned.
- Demo records are local fixtures and are never inserted into Supabase. Management controls are hidden while the fallback is active; salary remains restricted by the existing HR permission check.
- Production behavior is unchanged: unrelated Supabase errors still surface, and the fallback is disabled outside development. Apply the repository's HR migrations separately before using employee/job CRUD.
- The employee list exposes contact, employment, separation, record-status, and last-updated details for every listed employee. Selecting a name opens the existing profile and its timeline.

The static handoff remains a reviewable design reference. Demo records do not add database fields or replace production data; capture stakeholder feedback before treating illustrative classifications or other data requirements as production scope.
