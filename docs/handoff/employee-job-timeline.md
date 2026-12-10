# Employee Job Timeline Design Handoff

## Deliverable

- [Interactive job timeline wireframe](../wireframes/employee-job-timeline.html)
- The standalone preview requires no Supabase connection and does not read or write application data.
- The People dashboard reads employees, departments, and job-history records from Supabase. It does not seed or display example people or history.
- If Supabase is not configured, the dashboard shows an unconfigured empty state. Employees with no recorded job history show an empty history state.
- Fictional content appears only in the standalone wireframe as a design illustration; it is not shown in the application UI.

## Design specification

The vertical timeline uses the existing People/HR profile visual language: warm white cards, light neutral borders, muted supporting text, and the dashboard's existing typography and palette. It is added within the existing teammate profile modal; the surrounding dashboard layout and design remain unchanged.

- Entries are ordered oldest to newest by effective date. Each entry presents its date, resulting job title, department, and the previous-to-new job/department details.
- Promotion, department transfer, and initial assignment use text labels as well as different marker and badge colors. Meaning is therefore not conveyed by color alone.
- The profile summary keeps the current assignment distinct from historical entries.
- The standalone desktop preview uses a date column, vertical connector, and event card. The compact People profile keeps the date in each event card; narrow layouts stack event details while retaining the vertical chronology.
- Empty history and restricted-history states are included. Empty history must not be used to represent a failed data request.
- Compensation is separate from the timeline. Restricted mode displays no salary amount; the authorized preview shows a clearly fictional value. In production, salary data must only be sent/rendered for authorized HR access.

## Data and access alignment

| Design area | Existing implementation reference | Notes |
| --- | --- | --- |
| Timeline rendering and empty/restricted states | [Employee job history component](../../app/employees/employee-job-history.tsx) | Existing component already handles view/manage permission, history records, and an empty state. This deliverable specifies the visual timeline presentation without replacing that component. |
| People dashboard integration | [People dashboard](../../app/people/page.tsx), [People dashboard data action](../../app/actions/people-dashboard.ts), [People job timeline](../../app/people/people-job-timeline.tsx) | The directory reads employee and department records from Supabase; the profile timeline reads that employee's authorized job-history records. No sample records are rendered. |
| Effective-date ordering | [Job history actions](../../app/actions/employee-job-history.ts) | History is queried ascending by `effective_date`, then `created_at`. Keep this order for the oldest-to-newest presentation. |
| Employee profile and salary | [Employee profile route](<../../app/employees/[id]/page.tsx>), [HR access rules](../../utils/supabase/hr-access.ts) | The profile requests salary only when `canViewSalary` allows it. Keep compensation separate from job-history records and retain the restricted state for unauthorized users. |
| Current styling | [People styles](../../app/people/people.css), [HRM styles](../../app/hrm.css) | The People profile uses its existing modal palette and spacing; the standalone employee-history route retains its HRM styling. |
| History schema | [Employee job history migration](../../supabase/migration/hrm_employee_job_history_management.sql) | Records have effective/end dates, previous/new job and department references, and notes. There is no per-history salary or explicit promotion/transfer-type field. |

### Classification and salary constraints

The wireframe's “Promotion” and “Department transfer” labels are illustrative examples, not fields currently stored on a history record. Do not infer that every job-title change is a promotion. Production classification should follow a confirmed business rule or a separately approved data-model change. The existing history schema has no salary-history field; do not imply that compensation changes are stored in the timeline.

The authorized/restricted switch in the standalone wireframe is present only to demonstrate two static appearances. Production authorization must come from the server-side access result and must not rely on a client-side toggle. The People dashboard preview displays no salary. A production timeline should continue to respect the current job-history access rules; salary remains controlled independently by `canViewSalary`.

## Review and revisions

Initial design draft is ready for development-team feedback. No reviewer feedback has been recorded yet. Record requested revisions and their resolution here in the next handoff revision.
