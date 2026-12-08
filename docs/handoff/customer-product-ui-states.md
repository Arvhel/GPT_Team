# Customer and Product UI States — Developer Handoff

This handoff pairs with the [interactive state mockup](../mockups/customer-product-ui-states.html). The preview is static HTML with local state switching only; it does not call application actions or change Supabase data.

## Coverage

The preview includes Customer and Product examples for:

- Empty lists with a clear first action
- Failed saves with plain-language recovery guidance
- Field-level validation examples
- Destructive-action confirmation dialogs
- Success feedback after a completed save

The same dashboard navigation and route-aware breadcrumb/profile strip are used throughout. The shared header and context strip use the dark workspace theme; module content retains the approved green-and-cream treatment. The mockup starts on an empty Customer list and does not seed live or sample catalog records.

## Interaction and accessibility

- Keep the error message close to the affected form or action. Describe what failed, preserve recoverable input, and provide a specific next step.
- Associate each field error with its input using `aria-describedby`; set `aria-invalid` only while the field is invalid. Keep visible labels and identify required fields in text.
- Put save confirmation in a polite status region. Reserve alert semantics for errors needing immediate attention.
- Confirmation dialogs must name the affected record, state the consequence, and provide a clearly safe cancel action. Move focus into the dialog on open, keep it within the dialog, and restore focus to the trigger on close.
- The mockup and live Customer and Product modules use archive/restore workflows. Do not introduce permanent deletion without explicit product approval.
- Keep keyboard focus visible, use buttons for actions, and honor reduced-motion preferences.
- On small screens, stack form fields and actions, preserve readable dialog spacing, and keep the breadcrumb/profile identity visible without horizontal overflow.

## Visual system

Use the approved Hope workspace palette without introducing a brown theme:

| Token | Value | Use |
| --- | --- | --- |
| Global header and context strip | `#141a16` | Brand, account, breadcrumb, and profile |
| Sidebar | `#1d2921` | Workspace navigation rail |
| Canvas | `#f4f5ef` | Page background |
| Surface | `#fbfaf6` | Cards, forms, and dialog |
| Text | `#263027` | Headings and primary copy |
| Muted text | `#788076` | Supporting copy |
| Divider | `#e5e8de` | Borders and separators |
| Green accent | `#607650` | Primary action and active navigation |
| Soft green | `#eaf0e4` | Success and supportive empty-state accents |
| Error | `#a63d32` | Validation and destructive-action emphasis |

Use Georgia for display headings and the existing Arial/system sans-serif stack for body copy and controls. Keep the shared dark breadcrumb/profile strip compact, with a small module caption, signed-in profile name/email, and initials avatar. Use the dashboard and existing workspace sidebar for module navigation rather than duplicating links in the global header.

## Recommended implementation mapping

- Empty-state actions should open the existing create routes: `/customers/new` and `/products/new`.
- In development, `/customers?preview=empty` renders the empty customer list without reading Supabase; it is a visual preview only and is not available in production.
- Reuse existing Customer and Product form constraints and preserve entered values on recoverable server errors.
- Keep the live module's existing archive/restore behavior unless product requirements explicitly approve permanent deletion.
- Reuse the shared `WorkspaceHeader` context strip for Dashboard, People, Customer, Product, Sales, Employee, and Department routes; do not reintroduce route-local copies.
- Keep success/error feedback in the route/component that owns the action result and announce it with the appropriate status semantics.

## Existing implementation references

- Shared global header and route-aware context strip: [`app/components/workspace-header.tsx`](../../app/components/workspace-header.tsx), [`app/globals.css`](../../app/globals.css)
- Customer list and notices: [`app/customers/customer-list.tsx`](../../app/customers/customer-list.tsx), [`app/customers/customers.css`](../../app/customers/customers.css)
- Customer form validation: [`app/customers/customer-record-form.tsx`](../../app/customers/customer-record-form.tsx)
- Product list and notices: [`app/products/product-list.tsx`](../../app/products/product-list.tsx), [`app/products/products.css`](../../app/products/products.css)
- Product form validation: [`app/products/product-record-form.tsx`](../../app/products/product-record-form.tsx)

The preview illustrates design states and copy. Production routes, validation, authorization, server actions, and persistence remain owned by the application.
