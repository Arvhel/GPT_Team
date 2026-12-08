# Customer & Product Management — Developer Handoff

This handoff pairs with the [high-fidelity mockup preview](../mockups/customer-product-management.html). The preview is a self-contained HTML file: its sample records and forms are illustrative and do not read or save application data.

## Screen coverage

The preview's screen selector includes:

- Customer list, create customer, and edit customer
- Product list, create product, and edit product
- Product price history, including an add/edit record form

The mockup uses the current Hope, Inc. workspace shell and signed-in account identity. Customer and Product sample data is intentionally fictional.

## Visual system

| Token | Value | Use |
| --- | --- | --- |
| Ink | `#292a29` | Main text and headings |
| Muted | `#85877f` | Supporting labels and metadata |
| Line | `#e9e7de` | Dividers, table borders, and card outlines |
| Paper | `#f7f6f1` | Workspace canvas |
| Panel | `#fffefa` | Cards, tables, and forms |
| Accent | `#607650` | Primary actions, active states, and links |
| Accent soft | `#edf1e8` | Active status and supporting highlights |
| Sidebar | `#1d2921` | Shared workspace navigation |
| Danger | `#8e3f36` | Destructive actions and errors |

Use Georgia for display headings and the existing system sans-serif stack for controls and body copy. Keep the existing compact uppercase eyebrow treatment for section labels. Favor generous whitespace around headings and tighter spacing within data tables and forms.

## Reusable components

- **Workspace shell:** dark green sidebar, current workspace, active nav item, signed-in profile, breadcrumb bar, and responsive content region.
- **Page heading:** eyebrow, serif title, short explanatory text, and one primary action.
- **Overview cards:** concise uppercase label, large value, and one-line descriptor; four columns on desktop and two columns on narrow screens.
- **Data panel:** eyebrow/title, search and filter toolbar, horizontally scrollable table, and result count footer.
- **Record identity:** customer initials avatar or restrained product tile, with primary name and secondary email/SKU.
- **Status pill:** soft background, colored dot, and readable status text; never rely on color alone.
- **Form field:** visible label, optional/required hint, full-width control, focus ring, and inline validation message.
- **Buttons:** primary filled green, secondary white with neutral border, and danger muted red. Provide hover, focus-visible, disabled, and loading states in the application.
- **Feedback:** inline success notice after save; field-level validation and a clear form-level error message on failure.

## Layout and responsive behavior

- Maintain a maximum-width content area within the shared workspace shell. At desktop widths, retain the sidebar and use two-column form fields.
- Around tablet widths, reduce outer padding, allow toolbars to wrap, and keep tables scrollable rather than squeezing columns.
- At mobile widths, hide/collapse the full sidebar behind the application's existing menu pattern, stack headings and actions, switch forms to one column, and let button groups use available width.
- Keep keyboard focus visible, use semantic headings and table headers, and associate field errors with their corresponding controls.
- Respect reduced-motion preferences. Avoid introducing horizontal page overflow; only data tables may scroll horizontally.

## Screen behavior

### Customers

- Search by name, email, phone, or address. Status filters support all, active, and archived records.
- Customer rows expose edit and status actions. Archive/restore actions require the application's existing permission checks and confirmation behavior.
- Create and edit forms use name and email as required fields; phone and address are optional. Status defaults to active for new records.
- On validation failure, show inline field messages and focus the first invalid field. Preserve entered values on recoverable errors.
- On successful save, return to the customer list with a success notice and refreshed counts.

### Products

- Search by product name, SKU, description, and category. Status and category filters can be combined.
- Product rows show SKU, category, unit price, optional cost, stock quantity, status, last update, and view/edit actions.
- Product name, SKU, unit price, stock quantity, and status follow the existing form validation and constraints. Cost, category, and description are optional.
- New products remain associated with the authenticated account. Keep the current empty state when there are no product records; do not seed sample products.
- Product price changes should be visible in the history flow. Keep the price history entry point available from product view/edit.

### Price history

- Show effective date, unit price, optional cost, notes, editor, and row actions. Newest effective date appears first.
- Search notes/editor and allow a date range filter. The current price summary should be visually distinct from historical entries.
- Add/edit forms capture unit price, optional cost, effective date/time, and notes. Validate numeric values and date/time before save.
- Confirm destructive deletion. Removing a historical record must not silently rewrite the current catalog price.

## Existing implementation references

- Customer list and data behavior: [`app/customers/customer-list.tsx`](../../app/customers/customer-list.tsx), [`app/customers/customers.css`](../../app/customers/customers.css)
- Customer create/edit fields and validation: [`app/customers/customer-record-form.tsx`](../../app/customers/customer-record-form.tsx)
- Product list and data behavior: [`app/products/product-list.tsx`](../../app/products/product-list.tsx), [`app/products/products.css`](../../app/products/products.css)
- Product create/edit fields and validation: [`app/products/product-record-form.tsx`](../../app/products/product-record-form.tsx)
- Shared dashboard visual overrides: [`app/dashboard/dashboard-theme.css`](../../app/dashboard/dashboard-theme.css)
- Approved Product and Price History structural wireframe: [`docs/wireframes/product-price-history.html`](../wireframes/product-price-history.html)

The static mockup is a design reference, not a replacement for the production components, route authorization, server actions, or Supabase-backed persistence.

## Assets and delivery

No external assets or third-party fonts are required. The preview uses CSS-drawn initials, simple text glyphs, and inline styling so developers can open it locally without an asset build or network dependency. Link this handoff and preview together in the implementation task.
