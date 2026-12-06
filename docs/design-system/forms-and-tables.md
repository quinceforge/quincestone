# Forms and tables

Status: **PLANNED**. Components: `Field`, `Input`, `SearchField`, `Textarea`, `Select`, `Checkbox`, `RadioGroup`, `Switch`, `SegmentedControl`, `QuantityStepper`, `DataTable`, `FilterBar`, `DescriptionList`, `Pagination`.

## Forms

Layout:

- One column, at most 560 px (`--qs-form-width`). Related short fields (city and postcode) may share a row from 768 up.
- Label above the control, always visible. Placeholders show format only ("name@example.com"), never the label.
- Optional fields are marked "(optional)"; required is the default and is not marked with an asterisk.
- Help text sits under the control and is linked with `aria-describedby`.
- Primary action at the end of the form, aligned to the inline start. Secondary action beside it.

Validation:

- Validate on submit, then on change for fields that already showed an error. Do not validate while the person is still typing a field for the first time.
- The error replaces nothing: label, value and help stay. The message sits under the control with an error icon, sets `aria-invalid`, and is linked with `aria-describedby`.
- Messages say what to do: "Enter an email address like name@example.com", not "Invalid input".
- On submit with errors, focus moves to an error summary at the top of the form that links to each field.
- The server is the authority. Client checks are a convenience; the form renders the server's field errors in the same slots.

Values:

- Money inputs show the currency as a prefix and accept decimal input; the server stores minor units.
- Dates use the locale format for display and ISO 8601 on the wire.
- Identifiers (QSD-0000) use the mono font and are copyable.
- Choice: two to five visible options use `RadioGroup` or `SegmentedControl`; more use `Select`. An immediate on/off setting uses `Switch`; a choice applied on submit uses `Checkbox`.
- On touch devices fields are at least 44 px tall and use 16 px text so iOS does not zoom.

Consequential forms (payments, agreements, publishing, approvals) show what will happen and who will be told before the final button, disable the button while the request is in flight, and send an idempotency key. The final state comes from the server response, never from the click.

## Tables

`DataTable` renders a native `table` with a `caption`.

- Columns: text aligns to the inline start; numbers, money and dates align to the inline end and use tabular figures (`--qs-font-features-data`).
- Sorting: sortable headers are buttons that set `aria-sort`. One sort at a time.
- Selection: an optional checkbox column with a select-all header. Bulk actions appear in the toolbar only while rows are selected and state the count.
- Row links: `rowHref` makes the first cell a real link so the row is reachable by keyboard and screen reader; the whole row is a larger pointer target.
- Density: `standard` rows are 44 px; `compact` rows are 36 px for Business OS, Deals and Admin queues.
- Toolbar: `FilterBar` holds search, filters and the result count. Active filters show as removable tags.
- States: loading shows skeleton rows of the final height; empty uses `StateMessage` inside the table body with the reason and next action; an error keeps the toolbar and shows a retry.
- Small screens: tables with more than three columns scroll horizontally inside their container with the first column visible. Lists of records (orders, deals) may switch to stacked cards below 768.
- Never truncate an identifier or an amount. Truncate long names with an ellipsis and expose the full text.

## Description lists

`DescriptionList` shows the attributes of one record (reference, owner, state, dates) as term and value pairs, two columns from 768 up.
