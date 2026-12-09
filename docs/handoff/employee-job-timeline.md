# Employee Job Timeline Design Handoff

## Deliverable

- [Interactive job timeline wireframe](../wireframes/employee-job-timeline.html)
- The standalone preview requires no Supabase connection and does not read or write application data.
- The example employee, career events, dates, and salary amount are fictional. The salary view control is only a static design-state demonstration, not authentication.

## Design specification

The vertical timeline uses the existing HRM profile visual language: white cards, light green-gray borders, the current HR green, muted supporting text, and existing typography. It is a design handoff, not a change to the employee profile or dashboard UI.

- Entries are ordered oldest to newest by effective date. Each entry presents its date, resulting job title, department, and the previous-to-new job/department details.
- Promotion, department transfer, and initial assignment use text labels as well as different marker and badge colors. Meaning is therefore not conveyed by color alone.
- The profile summary keeps the current assignment distinct from historical entries.
- Desktop uses a date column, vertical connector, and event card. Narrow/mobile layouts move the date above the card while retaining the vertical chronology and all event details.
- Empty history and restricted-history states are included. Empty history must not be used to represent a failed data request.
- Compensation is separate from the timeline. Restricted mode displays no salary amount; the authorized preview shows a clearly fictional value. In production, salary data must only be sent/rendered for authorized HR access.

## Data and access alignment

| Design area | Existing implementation reference | Notes |
| --- | --- | --- |
| Timeline rendering and empty/restricted states | [Employee job history component](../../app/employees/employee-job-history.tsx) | Existing component already handles view/manage permission, history records, and an empty state. This deliverable specifies the visual timeline presentation without replacing that component. |
| Effective-date ordering | [Job history actions](../../app/actions/employee-job-history.ts) | History is queried ascending by `effective_date`, then `created_at`. Keep this order for the oldest-to-newest presentation. |
| Employee profile and salary | [Employee profile route](<../../app/employees/[id]/page.tsx>), [HR access rules](../../utils/supabase/hr-access.ts) | The profile requests salary only when `canViewSalary` allows it. Keep compensation separate from job-history records and retain the restricted state for unauthorized users. |
| Current styling | [HRM styles](../../app/hrm.css) | Existing job-history card, border, spacing, responsive, and form styles are the visual baseline. |
| History schema | [Employee job history migration](../../supabase/migration/hrm_employee_job_history_management.sql) | Records have effective/end dates, previous/new job and department references, and notes. There is no per-history salary or explicit promotion/transfer-type field. |

### Classification and salary constraints

The wireframe's “Promotion” and “Department transfer” labels are illustrative examples, not fields currently stored on a history record. Do not infer that every job-title change is a promotion. Production classification should follow a confirmed business rule or a separately approved data-model change. The existing history schema has no salary-history field; do not imply that compensation changes are stored in the timeline.

The authorized/restricted switch is present only to demonstrate two static appearances. Production authorization must come from the server-side access result and must not rely on a client-side toggle. The timeline should continue to respect the current job-history access rules; salary remains controlled independently by `canViewSalary`.

## Review and revisions

Initial design draft is ready for development-team feedback. No reviewer feedback has been recorded yet. Record requested revisions and their resolution here in the next handoff revision.
