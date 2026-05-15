# Design Document: Expense & Budget Visualizer

## Overview

The Expense & Budget Visualizer is a fully client-side single-page application (SPA) built with plain HTML, CSS, and Vanilla JavaScript. It requires no backend, no build tools, and no package manager — it runs directly in a browser as a static file.

The app lets users record expense transactions, visualise spending by category via a Chart.js pie chart, filter by month, sort the list, set a budget limit with an overspend alert, and toggle between dark and light themes. All state is persisted in `localStorage`.

### Key Design Decisions

- **No framework**: Vanilla JS with direct DOM manipulation keeps the bundle zero-dependency (except Chart.js via CDN) and the file structure minimal.
- **Single source of truth in memory**: An in-memory `AppState` object mirrors `localStorage`. All mutations go through a small set of state-management functions that update memory, persist to storage, and re-render the affected UI regions.
- **Render-on-change**: Rather than a virtual DOM, targeted re-render functions are called after each state mutation. This keeps updates fast (well within the 150 ms requirement) without the overhead of a framework.
- **Chart.js v4.x via CDN**: Loaded in `<head>` with a `defer`-compatible approach; the chart instance is created once and updated via `chart.data` + `chart.update()` to avoid re-instantiation on every change.

---

## Architecture

The application follows a simple **Model → Controller → View** layering within a single `js/app.js` file, organised by logical sections using clearly labelled comment blocks.

```
index.html          ← markup skeleton, CDN script tags, semantic structure
css/style.css       ← Neobrutalism theme, CSS custom properties for dark/light mode
js/app.js           ← all application logic
  ├── Constants       (keys, defaults, limits)
  ├── AppState        (in-memory state object)
  ├── Storage         (read/write helpers for localStorage)
  ├── Validation      (pure validation functions)
  ├── State Mutations (add/delete transaction, add category, set budget, set theme, set filter, set sort)
  ├── Renderers       (renderTransactionList, renderBalance, renderChart, renderCategories)
  └── Event Handlers  (form submit, delete click, sort change, filter change, budget save, theme toggle)
```

### Data Flow

```
User Action
    │
    ▼
Event Handler
    │  calls
    ▼
Validation (pure) ──► show/clear error messages
    │  if valid
    ▼
State Mutation
    ├── updates AppState (in-memory)
    └── writes to localStorage
    │
    ▼
Renderer(s)
    └── updates DOM / Chart.js instance
```

### Initialisation Sequence

```
DOMContentLoaded
    │
    ├── Storage.load() → populate AppState
    ├── applyTheme()   → set CSS class before first paint (prevents flash)
    ├── renderCategories()
    ├── renderTransactionList()
    ├── renderBalance()
    └── renderChart()
```

---

## Components and Interfaces

### 1. AppState (in-memory model)

Central object holding all runtime state. Never accessed directly from event handlers — only through mutation functions.

```js
const AppState = {
  transactions: [],   // Transaction[]
  categories: [],     // string[]  (custom categories only; defaults are constants)
  budgetLimit: null,  // number | null
  theme: 'light',     // 'light' | 'dark'
  filter: null,       // 'YYYY-MM' string | null  (null = All Months)
  sort: 'none',       // 'none' | 'amount-asc' | 'amount-desc' | 'cat-asc' | 'cat-desc'
};
```

### 2. Storage Module

Thin wrappers around `localStorage` with JSON serialisation and safe fallback on parse errors.

| Function | Description |
|---|---|
| `Storage.save(key, value)` | `JSON.stringify` and write to `localStorage` |
| `Storage.load(key, fallback)` | Read and `JSON.parse`; return `fallback` on error |
| `Storage.remove(key)` | Remove a key from `localStorage` |

**Storage keys** (defined as constants):

| Key | Value stored |
|---|---|
| `ebv_transactions` | `Transaction[]` |
| `ebv_categories` | `string[]` (custom only) |
| `ebv_budget` | `number` or absent |
| `ebv_theme` | `'light'` or `'dark'` |

### 3. Validation Module

Pure functions that return `{ valid: boolean, errors: Record<string, string> }`.

| Function | Validates |
|---|---|
| `validateTransaction(formData)` | name (non-empty, ≤100 chars), amount (>0, ≤999999999.99, ≤2 dp), date (non-empty), category (non-empty) |
| `validateCustomCategory(name, existing)` | non-empty, ≤50 chars, not duplicate (case-insensitive), count < 20 |
| `validateBudgetLimit(value)` | numeric, in range 0.01–999999999.99 |

### 4. State Mutation Functions

Each function follows the pattern: validate → update `AppState` → persist → re-render.

| Function | Triggers re-render of |
|---|---|
| `addTransaction(formData)` | list, balance, chart |
| `deleteTransaction(id)` | list, balance, chart |
| `addCategory(name)` | category dropdown |
| `setBudgetLimit(value)` | balance (colour check) |
| `clearBudgetLimit()` | balance |
| `setTheme(theme)` | CSS class on `<body>` |
| `setFilter(monthStr)` | list, balance, chart |
| `setSort(sortKey)` | list |

### 5. Renderer Functions

Renderers read from `AppState` and write to the DOM. They are pure with respect to state (no side effects other than DOM mutation).

| Function | Output |
|---|---|
| `renderTransactionList()` | Rebuilds `#transaction-list` innerHTML; applies active filter and sort; shows empty-state if needed |
| `renderBalance()` | Updates `#balance-amount` text; applies red colour if over budget |
| `renderChart()` | Updates Chart.js instance data and calls `chart.update('none')` for instant re-render |
| `renderCategories()` | Rebuilds `<select>` options in the transaction form |

### 6. Chart.js Integration

- A single `Chart` instance is created on `DOMContentLoaded` and stored in a module-level variable.
- On each update, `chartInstance.data.labels` and `chartInstance.data.datasets[0].data` are replaced, then `chartInstance.update('none')` is called (animation mode `'none'` ensures the 150 ms constraint is met).
- When no transactions exist (or the filtered set is empty), the chart canvas is hidden and a `#chart-empty` message element is shown instead.

### 7. HTML Structure (index.html skeleton)

```html
<body class="theme-light">
  <header>
    <h1>Expense & Budget Visualizer</h1>
    <button id="theme-toggle">🌙 Dark Mode</button>
  </header>

  <main>
    <!-- Balance + Budget card -->
    <section id="summary-card">
      <div id="balance-display">Total: <span id="balance-amount">$0.00</span></div>
      <div id="budget-section">
        <input id="budget-input" type="number" />
        <button id="budget-save">Save</button>
        <button id="budget-clear">Clear</button>
      </div>
    </section>

    <!-- Input form card -->
    <section id="form-card">
      <form id="transaction-form">
        <input id="item-name" type="text" maxlength="100" />
        <input id="item-amount" type="number" step="0.01" />
        <input id="item-date" type="date" />
        <select id="category-select"></select>
        <button type="submit">Add Transaction</button>
      </form>
      <!-- Custom category sub-form -->
      <div id="custom-category-section">
        <input id="custom-cat-input" type="text" maxlength="50" />
        <button id="custom-cat-add">Add Category</button>
        <span id="custom-cat-error"></span>
      </div>
    </section>

    <!-- Filter + Sort controls -->
    <section id="controls-card">
      <select id="month-filter"></select>
      <select id="sort-select"></select>
    </section>

    <!-- Transaction list card -->
    <section id="list-card">
      <ul id="transaction-list"></ul>
      <p id="list-empty" hidden>No transactions added yet.</p>
    </section>

    <!-- Chart card -->
    <section id="chart-card">
      <canvas id="spending-chart"></canvas>
      <p id="chart-empty" hidden>No spending data available.</p>
    </section>
  </main>
</body>
```

### 8. CSS Architecture (css/style.css)

- CSS custom properties on `:root` define the light-mode palette; a `body.theme-dark` block overrides them for dark mode.
- Neobrutalism tokens: `--border: 2px solid #000`, `--shadow: 4px 4px 0 #000`, bold accent colours (`--accent-yellow`, `--accent-pink`).
- Each card section uses `border`, `box-shadow`, and `background-color` from the custom properties.
- Font size baseline: `font-size: 16px` on `body`; minimum `14px` enforced on transaction entries.

---

## Data Models

### Transaction

```js
/**
 * @typedef {Object} Transaction
 * @property {string} id          - UUID v4 (crypto.randomUUID())
 * @property {string} name        - Item name (1–100 chars)
 * @property {number} amount      - Positive number, max 2 decimal places
 * @property {string} date        - ISO date string 'YYYY-MM-DD'
 * @property {string} category    - Category label string
 */
```

### AppState shape (runtime)

```js
/**
 * @typedef {Object} AppState
 * @property {Transaction[]} transactions
 * @property {string[]}      categories    - Custom categories only
 * @property {number|null}   budgetLimit
 * @property {'light'|'dark'} theme
 * @property {string|null}   filter        - 'YYYY-MM' or null
 * @property {string}        sort          - sort key
 */
```

### Persisted shape (localStorage)

Only serialisable data is persisted. `filter` and `sort` are session-only (reset on reload to defaults).

| Key | Type | Notes |
|---|---|---|
| `ebv_transactions` | `Transaction[]` | Full array, written on every add/delete |
| `ebv_categories` | `string[]` | Custom categories only |
| `ebv_budget` | `number` | Absent when no budget set |
| `ebv_theme` | `'light'\|'dark'` | Written on every toggle |

### Derived / computed values

These are never stored; always computed from `AppState` at render time:

- **Filtered transactions**: `AppState.transactions.filter(t => matchesFilter(t, AppState.filter))`
- **Sorted transactions**: `[...filtered].sort(comparatorFor(AppState.sort))`
- **Balance**: `filtered.reduce((sum, t) => sum + t.amount, 0)`
- **Chart data**: `groupByCategory(filtered)` → `{ labels: string[], data: number[] }`

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

---

### Property 1: Valid transaction submission adds to list and storage

*For any* valid transaction input (non-empty name ≤ 100 chars, amount > 0 with ≤ 2 decimal places, non-empty date, non-empty category), submitting the form SHALL add exactly one new transaction to the transaction list and write the updated transaction array to `localStorage`.

**Validates: Requirements 1.3, 10.1**

---

### Property 2: Invalid transaction submission is rejected and shows errors

*For any* form submission where at least one field is empty or the amount is ≤ 0, the transaction list SHALL remain unchanged, `localStorage` SHALL remain unchanged, and a validation error message SHALL be visible for each invalid field.

**Validates: Requirements 1.4**

---

### Property 3: Successful add resets form; failed validation retains values

*For any* valid transaction submission, all form fields SHALL be empty/reset after the add. Conversely, *for any* invalid submission, all previously entered field values SHALL be retained in the form.

**Validates: Requirements 1.5, 1.6**

---

### Property 4: Transaction list renders all transactions with required fields in newest-first order

*For any* array of transactions in `AppState`, the rendered transaction list SHALL contain exactly one entry per transaction, each entry displaying the item name, amount, date, and category, and the entries SHALL appear in newest-first insertion order when no sort is active.

**Validates: Requirements 2.1, 2.5**

---

### Property 5: Delete removes transaction from list and storage

*For any* transaction currently in the transaction list, clicking its delete button SHALL remove exactly that transaction from the rendered list and from the `localStorage` transaction array, leaving all other transactions unchanged.

**Validates: Requirements 2.3, 10.1**

---

### Property 6: App state round-trip through localStorage

*For any* combination of transactions, custom categories, budget limit, and theme written to `localStorage`, re-initialising the app (re-running the init sequence against that storage) SHALL restore the transaction list, category dropdown, budget limit, and theme to match the persisted values exactly.

**Validates: Requirements 2.4, 5.3, 8.2, 9.3, 10.5**

---

### Property 7: Balance equals formatted sum of displayed transactions

*For any* set of displayed (filtered) transactions, the balance display SHALL show the value equal to the sum of all their amounts, formatted with a `$` prefix and exactly two decimal places. When the displayed set is empty, the balance SHALL show `$0.00`.

**Validates: Requirements 3.1, 3.2, 3.3**

---

### Property 8: Chart data matches category proportions of displayed transactions

*For any* set of displayed transactions, the chart data SHALL contain exactly one entry per category that has a non-zero total, with each entry's value equal to that category's total amount. Categories whose total reaches zero (e.g., after deletion) SHALL be absent from the chart data.

**Validates: Requirements 4.1, 4.3**

---

### Property 9: Valid custom category is added to dropdown and persisted

*For any* non-empty category name (≤ 50 chars) that is not a case-insensitive duplicate of an existing category and when the custom category count is below 20, adding it SHALL make it appear as a selectable option in the category dropdown and SHALL write the updated category list to `localStorage`.

**Validates: Requirements 5.2, 5.3, 10.2**

---

### Property 10: Invalid or duplicate custom category is rejected

*For any* category submission that is empty, a case-insensitive duplicate of an existing category, or submitted when 20 custom categories already exist, the category dropdown SHALL remain unchanged, `localStorage` SHALL remain unchanged, and a validation error SHALL be displayed.

**Validates: Requirements 5.4, 5.5**

---

### Property 11: Month filter applies consistently to list, balance, and chart

*For any* set of transactions spanning multiple months and any selected month filter value, the transaction list SHALL display only transactions whose date falls within that month, the balance SHALL equal the sum of those filtered transactions, and the chart data SHALL reflect only those filtered transactions' category distribution.

**Validates: Requirements 6.2, 6.3, 6.4**

---

### Property 12: "All Months" restores full unfiltered view

*For any* transaction set and any previously applied month filter, selecting "All Months" SHALL restore the transaction list, balance, and chart to reflect all transactions as if no filter were active.

**Validates: Requirements 6.5**

---

### Property 13: Sort produces correctly ordered list with tie-breaking

*For any* transaction set and any active sort option (amount ascending/descending, category ascending/descending), the rendered transaction list SHALL be ordered according to the selected criterion. When two transactions have equal sort values, they SHALL be ordered by date with the most recent first. The underlying `localStorage` order SHALL remain unchanged.

**Validates: Requirements 7.2, 7.3**

---

### Property 14: Budget limit controls balance colour

*For any* total spending amount and budget limit value: if the total exceeds the budget limit (and the budget limit is > 0), the balance amount text SHALL have a red colour; if the total is ≤ the budget limit or no budget limit is set, the balance amount text SHALL NOT have a red colour.

**Validates: Requirements 8.3, 8.4, 8.5**

---

### Property 15: Invalid budget input is rejected

*For any* budget input value that is non-numeric, negative, or zero, the stored budget limit SHALL remain unchanged and a validation error SHALL be displayed.

**Validates: Requirements 8.6**

---

### Property 16: Theme toggle is idempotent and reversible

*For any* current theme state (`light` or `dark`), toggling the theme SHALL switch the `<body>` class to the opposite theme. Toggling twice SHALL return to the original theme. The selected theme SHALL be written to `localStorage` on each toggle.

**Validates: Requirements 9.2, 9.3, 10.4**

---

## Error Handling

### Validation Errors

All validation errors are surfaced inline, adjacent to the relevant field or control. No modal dialogs or alerts are used.

| Scenario | Error location | Behaviour |
|---|---|---|
| Transaction form field empty | Below the relevant `<input>` or `<select>` | Error text shown; form not submitted |
| Amount ≤ 0 or invalid format | Below `#item-amount` | Error text shown; form not submitted |
| Custom category empty | Below `#custom-cat-input` | Error text shown; category not added |
| Custom category duplicate | Below `#custom-cat-input` | Error text shown; category not added |
| Custom category limit (20) reached | Below `#custom-cat-input` | Error text shown; category not added |
| Budget limit invalid (non-numeric, ≤ 0) | Below `#budget-input` | Error text shown; budget not updated |

Error messages are cleared when the user begins correcting the relevant field (on `input` event).

### localStorage Errors

- **Corrupt / unreadable data**: `Storage.load()` wraps `JSON.parse` in a `try/catch`. On failure it returns the provided fallback value (empty array, null, `'light'`, etc.). The app initialises as if no data was stored.
- **Storage quota exceeded**: `Storage.save()` wraps `localStorage.setItem` in a `try/catch`. On failure, a non-blocking console warning is logged. The in-memory state is still updated so the UI remains consistent for the current session.

### Chart.js Errors

- If `Chart` is not defined (CDN load failure), the chart canvas is hidden and the `#chart-empty` message is shown. A console error is logged.
- Chart updates are guarded: `if (chartInstance) { ... }` before any `chartInstance.update()` call.

### Edge Cases

| Scenario | Handling |
|---|---|
| All transactions deleted | Balance shows `$0.00`; list shows empty-state message; chart shows no-data message |
| Filter selects month with no transactions | Same as above, scoped to filtered view |
| `crypto.randomUUID()` unavailable | Fallback to `Date.now() + Math.random()` string for ID generation |
| Amount with more than 2 decimal places entered | Validation rejects; error shown |

---

## Testing Strategy

### Overview

This is a client-side Vanilla JS application with no build tools or test runner pre-configured. The testing strategy uses **Jasmine** (loaded via CDN, no npm required) for both unit/example tests and property-based tests, keeping the zero-build-tool constraint.

For property-based testing, **fast-check** (loaded via CDN) is used. It runs in the browser alongside Jasmine.

A dedicated `tests/index.html` file loads Jasmine, fast-check, and the test files. Running tests requires only opening `tests/index.html` in a browser.

### Test File Structure

```
tests/
  index.html          ← Jasmine + fast-check CDN, loads all spec files
  validation.spec.js  ← Unit + property tests for Validation module
  state.spec.js       ← Unit + property tests for State Mutations
  render.spec.js      ← Unit + property tests for Renderer functions
  storage.spec.js     ← Unit + property tests for Storage round-trips
```

### Unit Tests (Example-Based)

Focus on specific, concrete scenarios:

- Default category dropdown contains Food, Transport, Fun (Req 1.2)
- Empty transaction list shows empty-state message (Req 2.6)
- Empty chart shows no-data message (Req 4.4)
- Clearing budget limit reverts balance colour (Req 8.5)
- Theme applied on init from storage before render (Req 9.4)
- Corrupt localStorage data treated as empty (Req 2.4 edge case)
- Custom category limit of 20 enforced (Req 5.5)
- Filter to empty month shows all empty states (Req 6.6)

### Property-Based Tests

Each property test uses fast-check with a minimum of **100 iterations**. Each test is tagged with a comment referencing the design property.

| Test | Property | fast-check arbitraries |
|---|---|---|
| Valid transaction adds to list and storage | Property 1 | `fc.record({ name: fc.string({minLength:1, maxLength:100}), amount: fc.float({min:0.01, max:999999999.99}), date: fc.date(), category: fc.constantFrom(...categories) })` |
| Invalid transaction rejected | Property 2 | `fc.record({ name: fc.oneof(fc.constant(''), fc.string()), amount: fc.oneof(fc.constant(0), fc.float({max:0})), ... })` |
| Form reset on success / retain on failure | Property 3 | Same arbitraries as Properties 1 & 2 |
| Transaction list renders all fields newest-first | Property 4 | `fc.array(transactionArbitrary, {minLength:0, maxLength:50})` |
| Delete removes correct transaction | Property 5 | `fc.array(transactionArbitrary, {minLength:1, maxLength:20})` + `fc.nat()` for index |
| State round-trip through localStorage | Property 6 | `fc.record({ transactions: fc.array(...), categories: fc.array(...), budget: fc.option(fc.float({min:0.01})), theme: fc.constantFrom('light','dark') })` |
| Balance equals formatted sum | Property 7 | `fc.array(fc.float({min:0.01, max:999999}), {minLength:0, maxLength:100})` |
| Chart data matches category proportions | Property 8 | `fc.array(transactionArbitrary, {minLength:1, maxLength:50})` |
| Valid custom category added | Property 9 | `fc.string({minLength:1, maxLength:50})` filtered to non-duplicates |
| Invalid/duplicate category rejected | Property 10 | `fc.oneof(fc.constant(''), existingCategoryArbitrary)` |
| Month filter applies to list, balance, chart | Property 11 | `fc.array(transactionArbitrary)` + `fc.string()` month selector |
| All Months restores full view | Property 12 | `fc.array(transactionArbitrary)` + `fc.string()` month |
| Sort produces correct order with tie-breaking | Property 13 | `fc.array(transactionArbitrary)` + `fc.constantFrom('amount-asc','amount-desc','cat-asc','cat-desc')` |
| Budget limit controls balance colour | Property 14 | `fc.tuple(fc.float({min:0}), fc.float({min:0.01}))` for (total, budget) pairs |
| Invalid budget rejected | Property 15 | `fc.oneof(fc.constant('abc'), fc.constant(0), fc.float({max:0}))` |
| Theme toggle idempotent and reversible | Property 16 | `fc.constantFrom('light','dark')` |

### Tag Format

Each property test includes a comment:

```js
// Feature: expense-budget-visualizer, Property 1: Valid transaction submission adds to list and storage
```

### Integration / Smoke Tests

- Open `index.html` directly as a `file://` URL and verify all features render without JS errors (Req 11.3)
- Verify Chart.js CDN script tag in `<head>` (Req 4.2)
- Verify file structure: `index.html`, `css/style.css`, `js/app.js` (Req 11.2)
- Cross-browser manual testing in Chrome 120+, Firefox 120+, Edge 120+, Safari 17+ (Req 11.4)
- Visual inspection of Neobrutalism styles (Req 12.1, 12.2)
- Performance check: UI updates within 150 ms (Req 12.3)
