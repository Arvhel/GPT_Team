# Customer & Product Management — Developer Handoff

This handoff pairs with the [high-fidelity mockup preview](../mockups/customer-product-management.html). The preview is a self-contained HTML reference: its forms and sample customer/price-history records do not read or save application data. The Product List preview starts empty, matching the current application state.

## Screen coverage

The preview's screen selector includes:

- Customer list, create customer, and edit customer
- Product list, create product, and edit product
- Product price history, including an add/edit record form

The mockup follows the existing Hope, Inc. shell shown in the Product screen: global dark-green module header, left workspace navigation, compact breadcrumb/profile bar, and cream content canvas. Product counts remain zero and the existing empty state is shown; no sample products are invented or seeded.

## Visual system

| Token | Value | Use |
| --- | --- | --- |
| Header | `#141a16` | Global module navigation |
| Sidebar | `#1d2921` | Workspace navigation |
| Canvas | `#f4f5ef` | Workspace content background |
| Paper | `#f7f6ef` | Product module surface |
| Panel | `#fbfaf6` | Cards, list panel, and forms |
| Ink | `#20271f` | Main text and headings |
| Muted | `#858b7e` | Supporting labels and metadata |
| Line | `#e8e7dc` | Dividers, table borders, and card outlines |
| Accent | `#52694b` | Primary actions, active states, and links |
| Accent light | `#bedf9b` | Global-header active text and selected details |
| Accent soft | `#edf1e6` | Registered-product stat card |
| Inventory card | `#313e30` | Inventory-attention stat card |
| Danger | `#a63d32` | Destructive actions and errors |

Use Georgia for display headings and the existing Arial/system sans-serif stack for controls and body copy. Keep the compact uppercase eyebrow treatment for section labels. Match the live page’s green and cream surfaces; avoid introducing a brown or clay color theme.

## Reusable components

- **Workspace shell:** dark global module header, dark green left navigation, active nav item, breadcrumb/profile bar, and cream content region.
- **Page heading:** eyebrow, serif title, short explanatory text, and one primary action.
- **Overview cards:** concise uppercase label, large value, and one-line descriptor; pale-green first card and dark-green inventory card, matching the existing Product dashboard.
- **Data panel:** eyebrow/title, search and filter toolbar, horizontally scrollable table, and result count footer.
- **Record identity:** customer initials avatar or restrained product tile, with primary name and secondary email/SKU.
- **Status pill:** soft background, colored dot, and readable status text; never rely on color alone.
- **Form field:** visible label, optional/required hint, full-width control, focus ring, and inline validation message.
- **Buttons:** primary filled green, secondary white with neutral border, and danger muted red. Provide hover, focus-visible, disabled, and loading states in the application.
- **Feedback:** inline success notice after save; field-level validation and a clear form-level error message on failure.

## Layout and responsive behavior

- Maintain a maximum-width content area within the shared workspace shell. At desktop widths, retain the sidebar and use two-column form fields.
- Around tablet widths, reduce outer padding, allow toolbars to wrap, and keep tables scrollable rather than squeezing columns.
- Follow the application's existing breakpoints: wrap the global header on narrower screens, turn the workspace sidebar into a horizontal nav at 760px, and stack its brand/nav below 520px. Stack form fields and headings at phone widths.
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
- The default Product List mockup shows zero records and the existing empty state. Keep that state when there are no product records; do not seed sample products.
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
