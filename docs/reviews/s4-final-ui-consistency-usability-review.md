# S4-UIX-05: Final UI Consistency and Usability Review

**Review date:** 2026-12-10
**Source reviewed:** `origin/main` at `38dcdb5`
**UI update:** Added a permission-gated “Add department” entry point to the existing People & HR overview, using the current department form for team groupings.
**Design changes made:** No redesign; the existing visual style is retained.

## Summary

The dashboard, customer, product, sales, reports, and audit-log areas share a recognizable Hope, Inc. workspace shell, light content surfaces, and muted green accent. The main opportunities are completing the shared navigation across employee-management routes, aligning control and type scales, improving keyboard access in People & HR, and validating the newest screens against a current running build.

## Scope and method

Reviewed the dashboard, People & HR, employee directory/profile, departments, jobs, customers, products, sales list/new-sale/detail and payment form, reports, and Audit Logs. Compared route structure and styles in the source with the signed-in local application at `http://localhost:3000`.

The local application is not the source revision under review: it was served from the older `fix/sales-new-options-fallback-live` worktree, while this review branch is based on the newer `origin/main`. This affected the ability to verify Reports and Audit Logs live; details are recorded below.

## Findings

### F-01 — High: Local preview does not match the reviewed source

The local `/reports` page showed four report choices, while the reviewed [`report-center.tsx`](../../app/reports/report-center.tsx) defines seven. The local `/audit-logs` route returned 404, although the reviewed source includes an Audit Logs route and a superadmin-only layout. These are stale-preview results, not confirmed defects in the reviewed source.

**Recommendation:** Run the app from the latest feature branch before sign-off. Verify all seven report choices, the superadmin Audit Logs navigation link, and `/audit-logs` with a superadmin account.

### F-02 — High: Missing Supabase schema blocks real workflow testing

The local New Sale page reported that customers and salespeople could not load, and its customer, salesperson, product, and submit controls were disabled. The local People/Employees and Jobs pages reported missing employee/job schema and showed read-only demo records. Consequently, sale creation, payment/balance updates, employee-management actions, and live report data could not be fully validated in that environment.

**Recommendation:** Apply the existing Supabase migrations, refresh the API schema cache if needed, and confirm the required tables, functions, permissions, and RLS policies before functional acceptance. Keep the existing error states; do not substitute demo data for production records.

### F-03 — Medium: Employee-management routes leave the shared navigation shell

The People workspace uses the shared [`WorkspaceSidebar`](../../app/components/workspace-sidebar.tsx), but `/employees`, `/departments`, and `/jobs` render as standalone HRM pages. In the local review, `/departments` had only back links to Employees and Jobs and no workspace sidebar. Moving from People & HR into management routes therefore changes the page frame and makes other modules less discoverable. The People overview and Departments view expose an authorized “Add department” action that routes to the existing department form; departments remain the app's team grouping. The Departments management view now uses the People & Culture light paper-and-sage palette without changing its form or route behavior; its separate page frame remains a shell-consistency recommendation.

**Recommendation:** Reuse the existing workspace shell and People & HR navigation context on these routes while retaining their current page styling.

### F-04 — Medium: Employee profile dialog needs complete keyboard behavior

The profile in [`people/page.tsx`](../../app/people/page.tsx) has `role="dialog"` and `aria-modal="true"`, but its implementation only closes from the close button or a backdrop click. It does not move focus into the dialog, contain keyboard focus, handle Escape, or restore focus to the teammate that opened it.

**Recommendation:** Use a native dialog or add the expected focus, Escape, and focus-restoration behavior without changing the visual treatment.

### F-05 — Medium: People workspace view switcher lacks tab semantics

The overview, People, and Departments views are buttons inside a navigation landmark and mark the active button with `aria-current`. They do not expose tablist/tab/tabpanel semantics or keyboard arrow-key navigation, so assistive technology may not understand that the buttons switch a single view.

**Recommendation:** Implement the WAI-ARIA tabs pattern with selected state and keyboard behavior, or use actual links if these should be separate navigable pages.

### F-06 — Medium: Typography and control sizing vary between modules

The customer, product, and People styles use many 7–10px labels and 8–10px table/control text, while the HRM and Sales forms use rem-based labels and larger controls. Border radii and button heights also differ. The page-specific accents can remain, but the varying text and control scales make the application feel less consistent and may reduce readability.

**Recommendation:** Agree on shared minimum text sizes, input/button heights, focus rings, and corner radii; keep each module's existing color accent and overall visual design.

### F-07 — Low: Wide tables require horizontal scrolling on small screens

The People, customer, product, and report tables use horizontal overflow wrappers. Audit Logs sets a 58rem minimum table width, including at the mobile breakpoint. This preserves table columns but requires substantial horizontal panning on a phone.

**Recommendation:** Test at 320px and 375px widths. Consider a clear scroll cue, a sticky first column, or a compact responsive presentation so primary identifiers and row actions remain easy to reach.

### F-08 — Low: Signed-in identity is repeated in the shared header and module context

The shared [`WorkspaceHeader`](../../app/components/workspace-header.tsx) displays the account email and sign-out action. Several module pages also show the person's name, email, and avatar in their context bar, repeating identity information and using additional vertical space.

**Recommendation:** Keep one prominent account identity treatment and use the module context area for page-specific information, if this can be done without disrupting the approved layout.

## Module coverage

| Area | Reviewed | Notes |
|---|---|---|
| Dashboard | Yes | Shared workspace navigation and overview metrics. |
| People & HR | Yes | Overview, directory, department views, profile dialog, employee and job-history entry points, and department/team creation actions. |
| Customers | Yes | Search, status filter, list, customer details, and empty/data presentation. |
| Products | Yes | Search, status/category filters, catalog summary, and empty state. |
| Sales | Yes | List and filters, New Sale form, transaction details, payment entry and confirmation. |
| Payments and balances | Yes | Source review completed; live end-to-end testing blocked by unavailable schema/data. |
| Reports | Yes | Source defines seven reports and permission-based visibility; local preview showed an older four-report page. |
| Audit Logs | Yes | Source contains filters, pagination, and superadmin restriction; local preview returned 404. |

## Final recommendation

Preserve the current visual direction. Before calling the UI fully verified, run the reviewed revision with the required Supabase schema, confirm the Reports and Audit Logs routes in that build, then address the navigation and keyboard-accessibility findings.
