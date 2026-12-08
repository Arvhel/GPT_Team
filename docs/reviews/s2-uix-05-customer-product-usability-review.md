# S2-UIX-05 - Customer and Product Usability Review

- **Issue:** [#78 - Conduct Usability Review of Customer and Product Screens](https://github.com/Arvhel/GPT_Team/issues/78)
- **Review baseline:** `main` at `77757a0` (includes merged PR #188)
- **Review date:** 2026-12-09
- **Scope:** Customer and Product list/create/edit flows, shared navigation, Price History, and comparison with the approved mockup and wireframe.

## Review limitations

The local Supabase project does not currently expose `public.customers` (the Customer list request returns `PGRST205`). The Customer empty state was reviewed using the development-only `/customers?preview=empty` view; Customer create/edit could only be reviewed from source and mockups. The Product list and create route loaded with an empty catalog, but there were no products available to exercise the edit flow. Price History has no application route or component to test.

This report reviews usability and design consistency. It does not validate customer persistence or recommend bypassing Supabase authorization.

## Summary

The Customer and Product lists use a clear page heading, summary cards, search/filter controls, and an empty-state action. The forms use field-level validation, connect errors to their inputs, and focus the first invalid field. The shared sidebar provides the module navigation, and the empty states avoid inventing records.

The main outstanding issue is the absent Price History interface. Additional improvements are needed for visible required-field cues, preserving form input after server errors, Customer palette consistency, and keeping the approved mockup aligned with the current shared header.

## Findings and recommendations

### P1 — Price History is designed but not implemented

The approved mockup and wireframe include a Product Price History screen, but the application has no Price History route or component. Product edit also has no link to that screen. This leaves an explicit issue requirement unavailable to users.

**Recommendation:** Implement the history screen and its entry point from the existing Product detail/edit flow, following the approved wireframe and existing workspace shell. Keep current Product page layout and styling unchanged while adding the missing flow.

**Evidence:** [Product list](../../app/products/product-list.tsx), [Product edit page](../../app/products/[id]/edit/page.tsx), [approved mockup](../mockups/customer-product-management.html), and [Price History wireframe](../wireframes/product-price-history.html).

### P2 — Customer accents diverge from the approved shared palette

The Customer list uses clay/brown accents for its heading, eyebrow labels, total card, and action text (for example `#b77c60` and `#f3e8df`). Product uses the approved green palette, and the mockup defines green as the shared accent. This makes the two management modules feel less like one workspace.

**Recommendation:** When a visual update is approved, use the existing green/cream tokens for Customer accents while preserving the current layout, spacing, and component structure.

**Evidence:** [Customer styles](../../app/customers/customers.css), [Product styles](../../app/products/products.css), and [mockup palette](../mockups/customer-product-management.html).

### P2 — Required fields are not identified before submission

The Customer name/email and Product name/SKU/unit price/stock fields have HTML `required` attributes, but their labels do not visibly say "Required." Both forms use `noValidate`, so users only see that requirement after submitting. The approved mockup marks required fields explicitly.

**Recommendation:** Add a visible required cue to the existing labels, consistent with the mockup; retain the current optional cues and form layout.

**Evidence:** [Customer form](../../app/customers/customer-record-form.tsx), [Product form](../../app/products/product-record-form.tsx), and [approved form mockups](../mockups/customer-product-management.html).

### P2 — Recoverable server errors discard form input

Client-side validation keeps values in place, but server actions redirect with an error query parameter after recoverable failures such as a duplicate customer email, duplicate SKU, or failed save. The forms then render from `defaultValue`, so a user's unsaved create/edit changes are lost.

**Recommendation:** Return the submitted values with recoverable action errors and repopulate the form, without changing its visual design.

**Evidence:** [Customer actions](../../app/actions/customers.ts), [Product actions](../../app/actions/products.ts), [Customer form](../../app/customers/customer-record-form.tsx), and [Product form](../../app/products/product-record-form.tsx).

### P2 — The high-fidelity mockup no longer matches the shared header

The live app uses a dark breadcrumb/profile strip and sidebar-based module navigation, following the approved direction to remove duplicate top navigation. The high-fidelity mockup still shows horizontal module links in the global header and a light breadcrumb/profile strip. This can lead future implementation work to reintroduce a design the team already removed.

**Recommendation:** Update the reference mockup and handoff to reflect the current approved header and navigation. Do not restore the removed links or change the live UI as part of this review.

**Evidence:** [Shared header](../../app/components/workspace-header.tsx), [workspace sidebar](../../app/components/workspace-sidebar.tsx), [high-fidelity mockup](../mockups/customer-product-management.html), and [developer handoff](../handoff/customer-product-management.md).

### P3 — Table and control text is very small

Customer and Product table headers are 7px, table values are 8-9px, and several controls and labels are 8-9px. This is difficult to read at normal zoom and becomes more challenging on smaller screens.

**Recommendation:** Review the smallest text at 100% browser zoom and consider raising table data, control labels, and action text to at least 11-12px while retaining the existing hierarchy and spacing.

**Evidence:** [Customer styles](../../app/customers/customers.css) and [Product styles](../../app/products/products.css).

## Reviewed strengths

- Both lists have distinct first-run empty states with a clear Add action; the Customer preview reports zero records without fabricating data.
- Search and filters are labeled, and the Product list supports combined status/category filtering.
- Form validation associates messages with inputs using `aria-describedby` and `aria-invalid`, and focuses the first invalid field.
- Save/action notices use status or alert semantics, and archive confirmations identify the action and record.
- The sidebar has clear links to Overview, Customers, and Products. The archive/restore workflows remain reversible.
- Narrow layouts allow the data tables to scroll horizontally and stack form fields rather than squeezing columns.

## Recommendation order

1. Implement Price History and connect it to Product detail/edit.
2. Preserve form values after recoverable server-side save errors.
3. Add visible required-field cues.
4. Align Customer accents and refresh the stale mockup/handoff when visual updates are approved.
5. Improve minimum text sizes after checking the revised layout at desktop and mobile widths.

No application UI changes were made as part of this review.
