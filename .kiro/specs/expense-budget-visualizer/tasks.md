# Tasks: Expense & Budget Visualizer

## Task Dependency Graph

```
Task 1 (Project Scaffolding)
  └── Task 2 (Constants & AppState)
        └── Task 3 (Storage Module)
              └── Task 4 (Validation Module)
                    ├── Task 5 (Transaction Input Form – UI)
                    │     └── Task 6 (Transaction Input Form – Logic)
                    │           └── Task 7 (Transaction List – Render & Delete)
                    │                 └── Task 8 (Total Balance Display)
                    │                       └── Task 9 (Pie Chart Integration)
                    │                             ├── Task 10 (Custom Categories)
                    │                             ├── Task 11 (Monthly Summary / Filter)
                    │                             ├── Task 12 (Transaction Sorting)
                    │                             └── Task 13 (Budget Limit & Overspend Alert)
                    └── Task 14 (Dark/Light Mode Toggle)
                          └── Task 15 (Initialisation & Data Persistence)
                                ├── Task 16 (Neobrutalism CSS – Light Theme)
                                └── Task 17 (Neobrutalism CSS – Dark Theme)
```

---

## Tasks

- [x] 1. Project Scaffolding
  - Create the project file structure: `index.html` at the project root, `css/style.css`, and `js/app.js`.
  - `index.html` must include the Chart.js v4.x CDN `<script>` tag in `<head>`, a `<link>` to `css/style.css`, and a `<script src="js/app.js" defer>` tag.
  - Populate `index.html` with the full semantic HTML skeleton as specified in the design document (header, main, all section cards, all IDs).
  - Create empty stub files: `css/style.css` and `js/app.js`.
  - Verify the file structure matches Requirement 11.2 exactly: one `index.html` at root, one `css/style.css`, one `js/app.js`.

- [x] 2. Constants and AppState
  - In `js/app.js`, define all storage key constants: `KEYS.TRANSACTIONS`, `KEYS.CATEGORIES`, `KEYS.BUDGET`, `KEYS.THEME`.
  - Define the `DEFAULT_CATEGORIES` constant array: `['Food', 'Transport', 'Fun']`.
  - Define the `AppState` object with all fields: `transactions: []`, `categories: []`, `budgetLimit: null`, `theme: 'light'`, `filter: null`, `sort: 'none'`.
  - Define the `LIMITS` constants: `MAX_NAME_LENGTH = 100`, `MAX_AMOUNT = 999999999.99`, `MAX_CATEGORY_LENGTH = 50`, `MAX_CUSTOM_CATEGORIES = 20`.
  - Add a `generateId()` helper that uses `crypto.randomUUID()` with a fallback to `Date.now() + '-' + Math.random()`.

- [x] 3. Storage Module
  - Implement `Storage.save(key, value)`: serialises `value` with `JSON.stringify` and writes to `localStorage`; wraps `setItem` in a `try/catch` that logs a console warning on quota errors.
  - Implement `Storage.load(key, fallback)`: reads from `localStorage`, parses with `JSON.parse` inside a `try/catch`, and returns `fallback` on any error.
  - Implement `Storage.remove(key)`: removes the given key from `localStorage`.
  - Ensure all three functions are accessible as properties of a single `Storage` object/namespace.

- [x] 4. Validation Module
  - Implement `Validation.validateTransaction(formData)`: returns `{ valid, errors }` where `errors` is a map of field name to error string. Validates: `name` non-empty and ≤ 100 chars; `amount` > 0, ≤ 999,999,999.99, and has at most 2 decimal places; `date` non-empty; `category` non-empty.
  - Implement `Validation.validateCustomCategory(name, existingCategories)`: validates non-empty, ≤ 50 chars, not a case-insensitive duplicate of any entry in `existingCategories` (which includes both defaults and custom), and that the count of custom categories is below 20.
  - Implement `Validation.validateBudgetLimit(value)`: validates the value is numeric and in the range 0.01–999,999,999.99; returns `{ valid, error }`.
  - All validation functions must be pure (no side effects, no DOM access).

- [x] 5. Transaction Input Form – HTML & Error Display
  - In `index.html`, ensure the `#transaction-form` contains: `#item-name` (text, `maxlength="100"`), `#item-amount` (number, `step="0.01"`, `min="0.01"`), `#item-date` (date), `#category-select` (select), and a submit button labelled "Add Transaction".
  - Add inline error `<span>` elements below each form field: `#error-name`, `#error-amount`, `#error-date`, `#error-category`.
  - Ensure the `#custom-category-section` contains `#custom-cat-input` (text, `maxlength="50"`), `#custom-cat-add` button, and `#custom-cat-error` span.
  - Add `#budget-input` (number), `#budget-save` button, `#budget-clear` button, and `#budget-error` span inside `#summary-card`.
  - Verify all IDs match the design document's HTML skeleton exactly.

- [x] 6. Transaction Input Form – Submit Logic
  - In `js/app.js`, implement the `addTransaction(formData)` state mutation: call `Validation.validateTransaction`, show/clear inline errors, and if valid: create a `Transaction` object with `generateId()`, push to `AppState.transactions`, call `Storage.save(KEYS.TRANSACTIONS, AppState.transactions)`, reset the form, and call `renderTransactionList()`, `renderBalance()`, `renderChart()`.
  - Implement the `#transaction-form` `submit` event handler: prevent default, read field values, call `addTransaction`.
  - On validation failure, retain all field values and display error messages adjacent to each invalid field.
  - On validation success, reset all form fields to empty/default (including the date field).
  - Implement error clearing: attach `input` event listeners to each form field that clear the corresponding error span when the user starts typing.

- [x] 7. Transaction List – Render and Delete
  - Implement `renderTransactionList()`: reads `AppState.transactions`, applies the active `AppState.filter` (month match on `YYYY-MM`), applies the active `AppState.sort`, then rebuilds `#transaction-list` innerHTML with one `<li>` per transaction showing name, amount (formatted `$X.XX`), date, and category.
  - Each `<li>` must include a delete `<button>` with a `data-id` attribute set to the transaction's `id`.
  - Show `#list-empty` (remove `hidden`) when the displayed list is empty; hide it otherwise.
  - Implement the `deleteTransaction(id)` state mutation: remove the transaction from `AppState.transactions`, call `Storage.save`, then call `renderTransactionList()`, `renderBalance()`, `renderChart()`.
  - Attach a delegated `click` event listener on `#transaction-list` that calls `deleteTransaction` when a delete button is clicked.
  - Default display order is newest-first (most recently added at the top) when `AppState.sort === 'none'`.

- [x] 8. Total Balance Display
  - Implement `renderBalance()`: computes the sum of all currently filtered transactions' amounts, formats it as `$X.XX` (always two decimal places), and sets `#balance-amount` text content.
  - When no transactions are displayed, show `$0.00`.
  - Apply red text colour to `#balance-amount` when `AppState.budgetLimit > 0` and the computed total exceeds `AppState.budgetLimit`; otherwise use the default theme text colour (via a CSS class, not inline style).
  - `renderBalance()` must be called after every `addTransaction`, `deleteTransaction`, `setFilter`, and `setBudgetLimit`/`clearBudgetLimit` operation.

- [x] 9. Pie Chart Integration (Chart.js via CDN)
  - In `js/app.js`, after `DOMContentLoaded`, create a single `Chart` instance on `#spending-chart` with type `'doughnut'` or `'pie'` and store it in a module-level `chartInstance` variable.
  - Guard chart creation with `if (typeof Chart !== 'undefined')` to handle CDN load failure gracefully; if Chart is unavailable, hide the canvas and show `#chart-empty`.
  - Implement `renderChart()`: compute `groupByCategory(filteredTransactions)` to produce `{ labels, data }`, update `chartInstance.data.labels` and `chartInstance.data.datasets[0].data`, then call `chartInstance.update('none')`.
  - When the filtered transaction set is empty, hide `#spending-chart` canvas and show `#chart-empty`; otherwise show the canvas and hide `#chart-empty`.
  - Assign a consistent colour palette array for chart segments (at least 6 distinct colours).
  - Verify Chart.js is loaded exclusively via the CDN `<script>` tag in `<head>` — no npm, no local copy.

- [x] 10. Custom Categories
  - Implement `addCategory(name)` state mutation: call `Validation.validateCustomCategory(name, [...DEFAULT_CATEGORIES, ...AppState.categories])`, show/clear `#custom-cat-error`, and if valid: push to `AppState.categories`, call `Storage.save(KEYS.CATEGORIES, AppState.categories)`, call `renderCategories()`.
  - Implement `renderCategories()`: rebuild `#category-select` options with `DEFAULT_CATEGORIES` first, then `AppState.categories`; preserve the currently selected value if it still exists.
  - Attach a `click` event listener on `#custom-cat-add` that reads `#custom-cat-input` value and calls `addCategory`; clear `#custom-cat-input` on success.
  - Display `#custom-cat-error` for: empty name, duplicate (case-insensitive), or limit of 20 custom categories reached.
  - Custom categories must survive page reload (persisted to `localStorage`).

- [x] 11. Monthly Summary / Filter
  - Implement `populateMonthFilter()`: scan `AppState.transactions` for unique `YYYY-MM` values, sort them descending, and rebuild `#month-filter` options with "All Months" as the first/default option followed by each unique month formatted as `Month YYYY` (e.g., "January 2025").
  - Implement `setFilter(monthStr)` state mutation: set `AppState.filter` to the selected `YYYY-MM` string or `null` for "All Months", then call `renderTransactionList()`, `renderBalance()`, `renderChart()`.
  - Attach a `change` event listener on `#month-filter` that calls `setFilter`.
  - `renderTransactionList()`, `renderBalance()`, and `renderChart()` must all respect `AppState.filter` when computing their output (already covered in Tasks 7, 8, 9 — verify integration here).
  - When a filtered month has no transactions, all three views must show their respective empty states.
  - Call `populateMonthFilter()` after every `addTransaction` and `deleteTransaction` to keep the filter options current.

- [x] 12. Transaction Sorting
  - Implement `setSort(sortKey)` state mutation: set `AppState.sort` to the given key (`'none'`, `'amount-asc'`, `'amount-desc'`, `'cat-asc'`, `'cat-desc'`), then call `renderTransactionList()`.
  - In `renderTransactionList()`, after filtering, apply sorting: for `amount-asc`/`amount-desc` sort numerically by `amount`; for `cat-asc`/`cat-desc` sort alphabetically by `category` (case-insensitive). Tie-break on all non-`'none'` sorts by date descending (most recent first).
  - Sorting must NOT modify `AppState.transactions` or `localStorage` — operate on a shallow copy.
  - Populate `#sort-select` in `index.html` with options: "No Sort" (`value="none"`), "Amount ↑" (`value="amount-asc"`), "Amount ↓" (`value="amount-desc"`), "Category A–Z" (`value="cat-asc"`), "Category Z–A" (`value="cat-desc"`).
  - Attach a `change` event listener on `#sort-select` that calls `setSort`.

- [x] 13. Budget Limit and Overspend Alert
  - Implement `setBudgetLimit(value)` state mutation: call `Validation.validateBudgetLimit(value)`, show/clear `#budget-error`, and if valid: set `AppState.budgetLimit` to the parsed float, call `Storage.save(KEYS.BUDGET, AppState.budgetLimit)`, call `renderBalance()`.
  - Implement `clearBudgetLimit()` state mutation: set `AppState.budgetLimit = null`, call `Storage.remove(KEYS.BUDGET)`, call `renderBalance()`.
  - Attach a `click` event listener on `#budget-save` that reads `#budget-input` value and calls `setBudgetLimit`.
  - Attach a `click` event listener on `#budget-clear` that calls `clearBudgetLimit` and clears `#budget-input`.
  - `renderBalance()` (Task 8) must apply the red-colour CSS class when `AppState.budgetLimit > 0` and total > `AppState.budgetLimit`, and remove it otherwise.
  - Display `#budget-error` for non-numeric, negative, or zero budget input values.

- [x] 14. Dark/Light Mode Toggle
  - Implement `setTheme(theme)` state mutation: set `AppState.theme`, toggle `body.theme-dark` / `body.theme-light` CSS classes, call `Storage.save(KEYS.THEME, theme)`, and update the `#theme-toggle` button label (e.g., "🌙 Dark Mode" / "☀️ Light Mode").
  - Attach a `click` event listener on `#theme-toggle` that calls `setTheme` with the opposite of `AppState.theme`.
  - Theme must be applied before any visible content renders (in the initialisation sequence, before renderers run) to prevent a flash of the wrong theme.

- [x] 15. Initialisation and Data Persistence
  - Implement the `init()` function called on `DOMContentLoaded`:
    1. `AppState.transactions = Storage.load(KEYS.TRANSACTIONS, [])`
    2. `AppState.categories = Storage.load(KEYS.CATEGORIES, [])`
    3. `AppState.budgetLimit = Storage.load(KEYS.BUDGET, null)`
    4. `AppState.theme = Storage.load(KEYS.THEME, 'light')`
    5. `applyTheme(AppState.theme)` — apply CSS class immediately (before renderers)
    6. `renderCategories()`
    7. `populateMonthFilter()`
    8. `renderTransactionList()`
    9. `renderBalance()`
    10. `renderChart()`
  - Verify that corrupt or missing `localStorage` data causes the app to initialise with empty/default state without throwing errors.
  - Verify that `filter` and `sort` are NOT persisted — they reset to `null` and `'none'` on every page load.
  - Confirm all write operations (add transaction, delete transaction, add category, set budget, set theme) call the appropriate `Storage.save`/`Storage.remove` as specified in Requirements 10.1–10.4.

- [x] 16. Neobrutalism CSS – Light Theme
  - In `css/style.css`, define CSS custom properties on `:root` for the light theme palette: `--bg`, `--surface`, `--text`, `--border-color`, `--shadow-color`, `--accent-yellow`, `--accent-pink`, `--accent-blue`, `--danger`.
  - Apply Neobrutalism base rules: all card sections (`#summary-card`, `#form-card`, `#controls-card`, `#list-card`, `#chart-card`) must have `border: 2px solid var(--border-color)` and `box-shadow: 4px 4px 0 var(--shadow-color)`.
  - Style interactive elements (buttons, inputs, selects) with the same border and box-shadow treatment; add a `:hover` / `:active` state that shifts the box-shadow offset.
  - Set `body { font-size: 16px; }` and ensure all transaction entry text is at least `14px`.
  - Style `#balance-amount.over-budget { color: var(--danger); }` for the overspend alert.
  - Ensure the layout is responsive and readable at viewport widths from 320px to 1440px.

- [x] 17. Neobrutalism CSS – Dark Theme
  - In `css/style.css`, add a `body.theme-dark` block that overrides all CSS custom properties defined in Task 16 with dark-mode equivalents (dark background, light text, adjusted accent colours).
  - Ensure the dark theme maintains the same Neobrutalism border and shadow treatment.
  - Verify that switching themes (adding/removing `theme-dark` class on `<body>`) instantly updates all visible UI elements without a page reload.
  - Ensure `#balance-amount.over-budget` remains visually distinct (red or equivalent danger colour) in dark mode.
