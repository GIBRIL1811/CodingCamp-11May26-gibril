// js/app.js — Expense & Budget Visualizer application logic

// =============================================================================
// CONSTANTS
// =============================================================================

/** localStorage keys */
const KEYS = {
  TRANSACTIONS: 'ebv_transactions',
  CATEGORIES:   'ebv_categories',
  BUDGET:       'ebv_budget',
  THEME:        'ebv_theme',
};

/** Default categories always present in the dropdown */
const DEFAULT_CATEGORIES = ['Food', 'Transport', 'Fun'];

/** Input / data limits */
const LIMITS = {
  MAX_NAME_LENGTH:        100,
  MAX_AMOUNT:             999999999.99,
  MAX_CATEGORY_LENGTH:    50,
  MAX_CUSTOM_CATEGORIES:  20,
};

// =============================================================================
// APP STATE
// =============================================================================

/**
 * Central in-memory state object.
 * Never mutated directly from event handlers — only through state-mutation functions.
 *
 * @type {{
 *   transactions: import('./app').Transaction[],
 *   categories:   string[],
 *   budgetLimit:  number|null,
 *   theme:        'light'|'dark',
 *   filter:       string|null,
 *   sort:         string,
 * }}
 */
const AppState = {
  transactions: [],   // Transaction[]
  categories:   [],   // string[]  (custom categories only; defaults are constants)
  budgetLimit:  null, // number | null
  theme:        'light', // 'light' | 'dark'
  filter:       null, // 'YYYY-MM' string | null  (null = All Months)
  sort:         'none', // 'none' | 'amount-asc' | 'amount-desc' | 'cat-asc' | 'cat-desc'
};

// =============================================================================
// HELPERS
// =============================================================================

/**
 * Generate a unique ID for a new transaction.
 * Uses crypto.randomUUID() when available; falls back to a timestamp + random string.
 *
 * @returns {string}
 */
function generateId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return Date.now() + '-' + Math.random();
}

// =============================================================================
// STORAGE
// =============================================================================

/**
 * Thin wrappers around localStorage with JSON serialisation and safe fallbacks.
 * All three functions are exposed as properties of the Storage namespace object.
 */
const Storage = {
  /**
   * Serialise `value` with JSON.stringify and write it to localStorage under `key`.
   * Wraps setItem in a try/catch; logs a console warning if the quota is exceeded.
   *
   * @param {string} key
   * @param {*} value
   */
  save(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (err) {
      console.warn('[Storage.save] Could not write to localStorage (quota exceeded?).', err);
    }
  },

  /**
   * Read the value stored under `key` from localStorage and parse it with JSON.parse.
   * Returns `fallback` if the key is absent or if parsing throws for any reason.
   *
   * @param {string} key
   * @param {*} fallback
   * @returns {*}
   */
  load(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (raw === null) return fallback;
      return JSON.parse(raw);
    } catch (err) {
      return fallback;
    }
  },

  /**
   * Remove the given key from localStorage.
   *
   * @param {string} key
   */
  remove(key) {
    localStorage.removeItem(key);
  },
};

// =============================================================================
// VALIDATION
// =============================================================================

/**
 * Pure validation functions — no DOM access, no side effects.
 * All functions return either { valid, errors } or { valid, error }.
 */
const Validation = {
  /**
   * Validate a transaction form data object.
   *
   * Rules:
   *   - name:     non-empty, ≤ LIMITS.MAX_NAME_LENGTH (100) chars
   *   - amount:   > 0, ≤ LIMITS.MAX_AMOUNT (999,999,999.99), at most 2 decimal places
   *   - date:     non-empty
   *   - category: non-empty
   *
   * @param {{ name: string, amount: string|number, date: string, category: string }} formData
   * @returns {{ valid: boolean, errors: Record<string, string> }}
   */
  validateTransaction(formData) {
    const errors = {};

    // --- name ---
    const name = (formData.name ?? '').toString().trim();
    if (name.length === 0) {
      errors.name = 'Item name is required.';
    } else if (name.length > LIMITS.MAX_NAME_LENGTH) {
      errors.name = `Item name must be ${LIMITS.MAX_NAME_LENGTH} characters or fewer.`;
    }

    // --- amount ---
    const rawAmount = formData.amount;
    const amountStr = (rawAmount ?? '').toString().trim();
    if (amountStr === '') {
      errors.amount = 'Amount is required.';
    } else {
      const amount = Number(amountStr);
      if (isNaN(amount)) {
        errors.amount = 'Amount must be a number.';
      } else if (amount <= 0) {
        errors.amount = 'Amount must be greater than 0.';
      } else if (amount > LIMITS.MAX_AMOUNT) {
        errors.amount = `Amount must be ${LIMITS.MAX_AMOUNT.toLocaleString()} or less.`;
      } else {
        // Check at most 2 decimal places
        const decimalMatch = amountStr.match(/\.(\d+)$/);
        if (decimalMatch && decimalMatch[1].length > 2) {
          errors.amount = 'Amount may have at most 2 decimal places.';
        }
      }
    }

    // --- date ---
    const date = (formData.date ?? '').toString().trim();
    if (date.length === 0) {
      errors.date = 'Date is required.';
    }

    // --- category ---
    const category = (formData.category ?? '').toString().trim();
    if (category.length === 0) {
      errors.category = 'Category is required.';
    }

    return { valid: Object.keys(errors).length === 0, errors };
  },

  /**
   * Validate a new custom category name.
   *
   * Rules:
   *   - non-empty
   *   - ≤ LIMITS.MAX_CATEGORY_LENGTH (50) chars
   *   - not a case-insensitive duplicate of any entry in existingCategories
   *     (existingCategories includes both default and custom categories)
   *   - the count of custom categories must be below LIMITS.MAX_CUSTOM_CATEGORIES (20)
   *
   * @param {string} name                  - The proposed new category name
   * @param {string[]} existingCategories  - All current categories (defaults + custom)
   * @returns {{ valid: boolean, errors: Record<string, string> }}
   */
  validateCustomCategory(name, existingCategories) {
    const errors = {};
    const trimmed = (name ?? '').toString().trim();

    if (trimmed.length === 0) {
      errors.name = 'Category name is required.';
    } else if (trimmed.length > LIMITS.MAX_CATEGORY_LENGTH) {
      errors.name = `Category name must be ${LIMITS.MAX_CATEGORY_LENGTH} characters or fewer.`;
    } else {
      // Case-insensitive duplicate check
      const lower = trimmed.toLowerCase();
      const isDuplicate = (existingCategories ?? []).some(
        (cat) => cat.toLowerCase() === lower
      );
      if (isDuplicate) {
        errors.name = 'A category with that name already exists.';
      }
    }

    // Custom category count check (only the custom ones, i.e. excluding defaults)
    const customCount = (existingCategories ?? []).filter(
      (cat) => !DEFAULT_CATEGORIES.includes(cat)
    ).length;
    if (!errors.name && customCount >= LIMITS.MAX_CUSTOM_CATEGORIES) {
      errors.name = `You can have at most ${LIMITS.MAX_CUSTOM_CATEGORIES} custom categories.`;
    }

    return { valid: Object.keys(errors).length === 0, errors };
  },

  /**
   * Validate a budget limit value.
   *
   * Rules:
   *   - must be numeric (not NaN, not empty)
   *   - in the range 0.01 – LIMITS.MAX_AMOUNT (999,999,999.99) inclusive
   *
   * @param {string|number} value
   * @returns {{ valid: boolean, error: string }}
   */
  validateBudgetLimit(value) {
    const str = (value ?? '').toString().trim();

    if (str === '') {
      return { valid: false, error: 'Budget limit is required.' };
    }

    const num = Number(str);

    if (isNaN(num)) {
      return { valid: false, error: 'Budget limit must be a number.' };
    }

    if (num < 0.01) {
      return { valid: false, error: 'Budget limit must be at least 0.01.' };
    }

    if (num > LIMITS.MAX_AMOUNT) {
      return { valid: false, error: `Budget limit must be ${LIMITS.MAX_AMOUNT.toLocaleString()} or less.` };
    }

    return { valid: true, error: '' };
  },
};

// =============================================================================
// RENDERER — CATEGORIES  (Task 10)
// =============================================================================

/**
 * Rebuild the `#category-select` options.
 *
 * Order: DEFAULT_CATEGORIES first, then AppState.categories (custom).
 * Preserves the currently selected value if it still exists in the new list.
 */
function renderCategories() {
  var selectEl = document.getElementById('category-select');
  if (!selectEl) return;

  // Remember the currently selected value so we can restore it
  var previousValue = selectEl.value;

  // Build the full list: defaults + custom
  var allCategories = DEFAULT_CATEGORIES.concat(AppState.categories);

  // Rebuild options
  var html = '';
  for (var i = 0; i < allCategories.length; i++) {
    var safeCat = escapeHtml(allCategories[i]);
    html += '<option value="' + safeCat + '">' + safeCat + '</option>';
  }
  selectEl.innerHTML = html;

  // Restore previous selection if it still exists
  if (previousValue && allCategories.indexOf(previousValue) !== -1) {
    selectEl.value = previousValue;
  }
}

// =============================================================================
// STATE MUTATIONS — CUSTOM CATEGORIES  (Task 10)
// =============================================================================

/**
 * Attempt to add a new custom category.
 *
 * Steps:
 *   1. Validate with Validation.validateCustomCategory against all current categories.
 *   2. If invalid: show #custom-cat-error; do nothing else.
 *   3. If valid:
 *      a. Push to AppState.categories.
 *      b. Persist to localStorage.
 *      c. Clear #custom-cat-error.
 *      d. Call renderCategories().
 *      e. Return true so the caller can clear the input.
 *
 * @param {string} name - The proposed category name.
 * @returns {boolean} true if the category was added, false otherwise.
 */
function addCategory(name) {
  var allExisting = DEFAULT_CATEGORIES.concat(AppState.categories);
  var result = Validation.validateCustomCategory(name, allExisting);

  var errorSpan = document.getElementById('custom-cat-error');

  if (!result.valid) {
    if (errorSpan) {
      errorSpan.textContent = result.errors.name || 'Invalid category name.';
      errorSpan.setAttribute('role', 'alert');
    }
    return false;
  }

  // Clear any previous error
  if (errorSpan) {
    errorSpan.textContent = '';
    errorSpan.removeAttribute('role');
  }

  // Add to state and persist
  AppState.categories.push(name.trim());
  Storage.save(KEYS.CATEGORIES, AppState.categories);

  // Re-render the dropdown
  renderCategories();

  return true;
}

// =============================================================================
// EVENT HANDLER — CUSTOM CATEGORY ADD  (Task 10)
// =============================================================================

document.addEventListener('DOMContentLoaded', function () {
  var addBtn   = document.getElementById('custom-cat-add');
  var catInput = document.getElementById('custom-cat-input');

  if (!addBtn || !catInput) return;

  addBtn.addEventListener('click', function () {
    var name = catInput.value;
    var added = addCategory(name);
    if (added) {
      catInput.value = '';
    }
  });

  // Clear error when user starts typing in the custom category input
  catInput.addEventListener('input', function () {
    var errorSpan = document.getElementById('custom-cat-error');
    if (errorSpan) {
      errorSpan.textContent = '';
      errorSpan.removeAttribute('role');
    }
  });
});

// =============================================================================
// PIE CHART — TASK 9
// =============================================================================

/**
 * Module-level Chart.js instance.
 * Created once on DOMContentLoaded and updated in-place on every renderChart() call.
 *
 * @type {import('chart.js').Chart|null}
 */
var chartInstance = null;

/**
 * Consistent colour palette for chart segments.
 * At least 6 distinct, high-saturation colours (Neobrutalism-friendly).
 */
var CHART_COLOURS = [
  '#FF6B6B', // red-pink
  '#FFD93D', // yellow
  '#6BCB77', // green
  '#4D96FF', // blue
  '#FF922B', // orange
  '#CC5DE8', // purple
  '#20C997', // teal
  '#F06595', // pink
  '#74C0FC', // light blue
  '#A9E34B', // lime
];

/**
 * Group an array of transactions by category and sum their amounts.
 *
 * @param {Array<{category: string, amount: number}>} transactions
 * @returns {{ labels: string[], data: number[], colours: string[] }}
 */
function groupByCategory(transactions) {
  /** @type {Record<string, number>} */
  var totals = {};

  for (var i = 0; i < transactions.length; i++) {
    var t = transactions[i];
    if (totals[t.category] === undefined) {
      totals[t.category] = 0;
    }
    totals[t.category] += t.amount;
  }

  var labels  = [];
  var data    = [];
  var colours = [];
  var colourIndex = 0;

  var keys = Object.keys(totals);
  for (var j = 0; j < keys.length; j++) {
    var cat = keys[j];
    if (totals[cat] > 0) {
      labels.push(cat);
      data.push(parseFloat(totals[cat].toFixed(2)));
      colours.push(CHART_COLOURS[colourIndex % CHART_COLOURS.length]);
      colourIndex++;
    }
  }

  return { labels: labels, data: data, colours: colours };
}

/**
 * Render (or update) the spending pie/doughnut chart.
 *
 * - Computes the filtered transaction set.
 * - If empty: hides the canvas and shows #chart-empty.
 * - If non-empty: shows the canvas, hides #chart-empty, updates chartInstance data,
 *   and calls chartInstance.update('none') for an instant (< 150 ms) re-render.
 */
function renderChart() {
  var canvasEl  = document.getElementById('spending-chart');
  var emptyEl   = document.getElementById('chart-empty');

  if (!canvasEl) return;

  var filtered = getFilteredTransactions(AppState.transactions);

  if (filtered.length === 0) {
    // No data — hide chart, show placeholder
    canvasEl.setAttribute('hidden', '');
    if (emptyEl) emptyEl.removeAttribute('hidden');
    return;
  }

  // Data available — show chart, hide placeholder
  canvasEl.removeAttribute('hidden');
  if (emptyEl) emptyEl.setAttribute('hidden', '');

  var grouped = groupByCategory(filtered);

  if (!chartInstance) {
    // Chart was not created yet (CDN may have loaded after DOMContentLoaded guard ran)
    // Attempt to create it now.
    if (typeof Chart === 'undefined') {
      // CDN failed — keep showing empty message
      canvasEl.setAttribute('hidden', '');
      if (emptyEl) emptyEl.removeAttribute('hidden');
      console.error('[renderChart] Chart.js is not available (CDN load failure?).');
      return;
    }
    chartInstance = new Chart(canvasEl.getContext('2d'), {
      type: 'doughnut',
      data: {
        labels:   grouped.labels,
        datasets: [{
          data:            grouped.data,
          backgroundColor: grouped.colours,
          borderWidth:     2,
          borderColor:     '#000',
        }],
      },
      options: {
        responsive: true,
        plugins: {
          legend: {
            position: 'bottom',
            labels: {
              font:      { size: 14 },
              boxWidth:  16,
              padding:   12,
            },
          },
          tooltip: {
            callbacks: {
              label: function (context) {
                var value = context.parsed;
                return ' ' + context.label + ': $' + value.toFixed(2);
              },
            },
          },
        },
      },
    });
    return;
  }

  // Update existing instance in-place (avoids re-instantiation)
  chartInstance.data.labels                        = grouped.labels;
  chartInstance.data.datasets[0].data              = grouped.data;
  chartInstance.data.datasets[0].backgroundColor   = grouped.colours;
  chartInstance.update('none'); // 'none' animation mode → instant update
}

// =============================================================================
// RENDERER — BALANCE DISPLAY  (Task 8)
// =============================================================================

/**
 * Compute the sum of all currently filtered transactions' amounts.
 * Returns 0 when there are no displayed transactions.
 *
 * @returns {number}
 */
function computeBalance() {
  var filtered = getFilteredTransactions(AppState.transactions);
  return filtered.reduce(function (sum, t) {
    return sum + t.amount;
  }, 0);
}

/**
 * Render the balance display.
 *
 * Steps:
 *   1. Compute the sum of all currently filtered transactions.
 *   2. Format the total as "$X.XX" (always two decimal places).
 *   3. Set the text content of #balance-amount.
 *   4. Apply the "over-budget" CSS class when AppState.budgetLimit > 0 and
 *      the total exceeds AppState.budgetLimit; remove it otherwise.
 *
 * Called after every addTransaction, deleteTransaction, setFilter, and
 * setBudgetLimit / clearBudgetLimit operation.
 */
function renderBalance() {
  var amountEl = document.getElementById('balance-amount');
  if (!amountEl) return;

  var total = computeBalance();

  // Format as $X.XX
  amountEl.textContent = formatAmount(total);

  // Apply or remove the over-budget indicator
  var isOverBudget =
    AppState.budgetLimit !== null &&
    AppState.budgetLimit > 0 &&
    total > AppState.budgetLimit;

  if (isOverBudget) {
    amountEl.classList.add('over-budget');
  } else {
    amountEl.classList.remove('over-budget');
  }
}

// =============================================================================
// RENDERER — TRANSACTION LIST  (Task 7)
// =============================================================================

/**
 * Format a numeric amount as a currency string with a $ prefix and 2 decimal places.
 *
 * @param {number} amount
 * @returns {string}  e.g. "$12.50"
 */
function formatAmount(amount) {
  return '$' + Number(amount).toFixed(2);
}

/**
 * Return the subset of transactions that match the active filter.
 * When `AppState.filter` is null, all transactions are returned.
 *
 * @param {import('./app').Transaction[]} transactions
 * @returns {import('./app').Transaction[]}
 */
function getFilteredTransactions(transactions) {
  if (!AppState.filter) return transactions;
  return transactions.filter(function (t) {
    // t.date is 'YYYY-MM-DD'; AppState.filter is 'YYYY-MM'
    return t.date.startsWith(AppState.filter);
  });
}

/**
 * Return a sorted copy of the given transactions array according to `AppState.sort`.
 * The original array is NOT mutated.
 *
 * Sort keys:
 *   'none'        → preserve insertion order (newest-first, already guaranteed by unshift)
 *   'amount-asc'  → ascending by amount; tie-break: date descending
 *   'amount-desc' → descending by amount; tie-break: date descending
 *   'cat-asc'     → alphabetical ascending by category (case-insensitive); tie-break: date descending
 *   'cat-desc'    → alphabetical descending by category (case-insensitive); tie-break: date descending
 *
 * @param {import('./app').Transaction[]} transactions
 * @returns {import('./app').Transaction[]}
 */
function getSortedTransactions(transactions) {
  if (AppState.sort === 'none') return transactions;

  var copy = transactions.slice();

  copy.sort(function (a, b) {
    var primary = 0;

    switch (AppState.sort) {
      case 'amount-asc':
        primary = a.amount - b.amount;
        break;
      case 'amount-desc':
        primary = b.amount - a.amount;
        break;
      case 'cat-asc':
        primary = a.category.toLowerCase().localeCompare(b.category.toLowerCase());
        break;
      case 'cat-desc':
        primary = b.category.toLowerCase().localeCompare(a.category.toLowerCase());
        break;
      default:
        primary = 0;
    }

    if (primary !== 0) return primary;

    // Tie-break: most recent date first
    if (a.date > b.date) return -1;
    if (a.date < b.date) return 1;
    return 0;
  });

  return copy;
}

/**
 * Rebuild the `#transaction-list` element to reflect the current AppState.
 *
 * Steps:
 *   1. Apply the active filter (AppState.filter).
 *   2. Apply the active sort (AppState.sort).
 *   3. Rebuild the <ul> innerHTML with one <li> per transaction.
 *   4. Show #list-empty when the displayed list is empty; hide it otherwise.
 *
 * Each <li> shows: name, amount ($X.XX), date, category, and a delete button
 * with a data-id attribute set to the transaction's id.
 */
function renderTransactionList() {
  var listEl  = document.getElementById('transaction-list');
  var emptyEl = document.getElementById('list-empty');

  if (!listEl) return;

  var filtered = getFilteredTransactions(AppState.transactions);
  var sorted   = getSortedTransactions(filtered);

  if (sorted.length === 0) {
    listEl.innerHTML = '';
    if (emptyEl) emptyEl.removeAttribute('hidden');
    return;
  }

  if (emptyEl) emptyEl.setAttribute('hidden', '');

  // Build HTML string — avoids repeated DOM reflows
  var html = '';
  for (var i = 0; i < sorted.length; i++) {
    var t = sorted[i];
    // Escape user-supplied strings to prevent XSS
    var safeName     = escapeHtml(t.name);
    var safeCategory = escapeHtml(t.category);
    var safeDate     = escapeHtml(t.date);
    var safeId       = escapeHtml(t.id);

    html +=
      '<li class="transaction-item" data-id="' + safeId + '">' +
        '<span class="t-name">'     + safeName     + '</span>' +
        '<span class="t-amount">'   + formatAmount(t.amount) + '</span>' +
        '<span class="t-date">'     + safeDate     + '</span>' +
        '<span class="t-category">' + safeCategory + '</span>' +
        '<button class="btn-delete" data-id="' + safeId + '" aria-label="Delete ' + safeName + '">Delete</button>' +
      '</li>';
  }

  listEl.innerHTML = html;
}

/**
 * Minimal HTML-escape helper to prevent XSS when inserting user data into innerHTML.
 *
 * @param {string} str
 * @returns {string}
 */
function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// =============================================================================
// STATE MUTATIONS — DELETE TRANSACTION  (Task 7)
// =============================================================================

/**
 * Remove the transaction with the given `id` from AppState and localStorage,
 * then re-render the affected UI regions.
 *
 * @param {string} id - The id of the transaction to remove.
 */
function deleteTransaction(id) {
  AppState.transactions = AppState.transactions.filter(function (t) {
    return t.id !== id;
  });

  Storage.save(KEYS.TRANSACTIONS, AppState.transactions);

  populateMonthFilter();
  renderTransactionList();
  renderBalance();
  renderChart();
}

// =============================================================================
// EVENT HANDLER — DELEGATED DELETE  (Task 7)
// =============================================================================

document.addEventListener('DOMContentLoaded', function () {
  var listEl = document.getElementById('transaction-list');
  if (!listEl) return;

  // Delegated click: only act when a .btn-delete button is clicked
  listEl.addEventListener('click', function (event) {
    var target = event.target;
    if (target && target.classList.contains('btn-delete')) {
      var id = target.getAttribute('data-id');
      if (id) {
        deleteTransaction(id);
      }
    }
  });
});

// =============================================================================
// CHART INITIALISATION  (Task 9)
// =============================================================================

document.addEventListener('DOMContentLoaded', function () {
  var canvasEl = document.getElementById('spending-chart');
  var emptyEl  = document.getElementById('chart-empty');

  // Guard: if Chart.js CDN failed to load, hide canvas and show placeholder
  if (typeof Chart === 'undefined') {
    console.error('[Chart init] Chart.js is not available (CDN load failure?).');
    if (canvasEl) canvasEl.setAttribute('hidden', '');
    if (emptyEl)  emptyEl.removeAttribute('hidden');
    return;
  }

  if (!canvasEl) return;

  // Create the Chart instance once; renderChart() will update it in-place
  chartInstance = new Chart(canvasEl.getContext('2d'), {
    type: 'doughnut',
    data: {
      labels:   [],
      datasets: [{
        data:            [],
        backgroundColor: [],
        borderWidth:     2,
        borderColor:     '#000',
      }],
    },
    options: {
      responsive: true,
      plugins: {
        legend: {
          position: 'bottom',
          labels: {
            font:     { size: 14 },
            boxWidth: 16,
            padding:  12,
          },
        },
        tooltip: {
          callbacks: {
            label: function (context) {
              var value = context.parsed;
              return ' ' + context.label + ': $' + value.toFixed(2);
            },
          },
        },
      },
    },
  });

  // Initial render: show empty state since no transactions are loaded yet
  // (the full init() in Task 15 will call renderChart() after loading storage)
  if (canvasEl) canvasEl.setAttribute('hidden', '');
  if (emptyEl)  emptyEl.removeAttribute('hidden');
});

// =============================================================================
// DOM HELPERS
// =============================================================================

/**
 * Show an inline validation error message for a form field.
 *
 * @param {string} spanId  - The id of the <span> element to populate.
 * @param {string} message - The error text to display.
 */
function showFieldError(spanId, message) {
  const span = document.getElementById(spanId);
  if (span) {
    span.textContent = message;
    span.setAttribute('role', 'alert');
  }
}

/**
 * Clear an inline validation error message.
 *
 * @param {string} spanId - The id of the <span> element to clear.
 */
function clearFieldError(spanId) {
  const span = document.getElementById(spanId);
  if (span) {
    span.textContent = '';
    span.removeAttribute('role');
  }
}

/**
 * Clear all transaction-form inline error spans.
 */
function clearAllTransactionErrors() {
  clearFieldError('error-name');
  clearFieldError('error-amount');
  clearFieldError('error-date');
  clearFieldError('error-category');
}

// =============================================================================
// STATE MUTATIONS — TRANSACTIONS
// =============================================================================

/**
 * Attempt to add a new transaction from the given form data.
 *
 * Steps:
 *   1. Validate the form data with Validation.validateTransaction.
 *   2. If invalid: display inline errors for each failing field; retain field values.
 *   3. If valid:
 *      a. Create a Transaction object with a generated id.
 *      b. Push it to AppState.transactions (newest-first: unshift).
 *      c. Persist the updated array to localStorage.
 *      d. Reset the form.
 *      e. Call renderTransactionList(), renderBalance(), renderChart().
 *
 * @param {{
 *   name:     string,
 *   amount:   string,
 *   date:     string,
 *   category: string,
 *   formEl:   HTMLFormElement
 * }} formData
 */
function addTransaction(formData) {
  // 1. Validate
  const { valid, errors } = Validation.validateTransaction(formData);

  // 2. Always clear previous errors first, then show new ones
  clearAllTransactionErrors();

  if (!valid) {
    // Show an error for each invalid field
    if (errors.name)     showFieldError('error-name',     errors.name);
    if (errors.amount)   showFieldError('error-amount',   errors.amount);
    if (errors.date)     showFieldError('error-date',     errors.date);
    if (errors.category) showFieldError('error-category', errors.category);
    // Field values are retained automatically (we do NOT reset the form)
    return;
  }

  // 3a. Build the Transaction object
  /** @type {import('./app').Transaction} */
  const transaction = {
    id:       generateId(),
    name:     formData.name.trim(),
    amount:   parseFloat(parseFloat(formData.amount).toFixed(2)),
    date:     formData.date,
    category: formData.category,
  };

  // 3b. Add to state (unshift keeps newest-first order)
  AppState.transactions.unshift(transaction);

  // 3c. Persist
  Storage.save(KEYS.TRANSACTIONS, AppState.transactions);

  // 3d. Reset the form (all fields back to empty/default)
  if (formData.formEl) {
    formData.formEl.reset();
  }

  // 3e. Re-render affected UI regions
  populateMonthFilter();
  renderTransactionList();
  renderBalance();
  renderChart();
}

// =============================================================================
// EVENT HANDLERS — TRANSACTION FORM
// =============================================================================

document.addEventListener('DOMContentLoaded', function () {
  const form        = document.getElementById('transaction-form');
  const nameInput   = document.getElementById('item-name');
  const amountInput = document.getElementById('item-amount');
  const dateInput   = document.getElementById('item-date');
  const catSelect   = document.getElementById('category-select');

  if (!form) return; // Guard: form must exist in the DOM

  // ── Submit handler ──────────────────────────────────────────────────────────
  form.addEventListener('submit', function (event) {
    event.preventDefault();

    addTransaction({
      name:     nameInput   ? nameInput.value   : '',
      amount:   amountInput ? amountInput.value : '',
      date:     dateInput   ? dateInput.value   : '',
      category: catSelect   ? catSelect.value   : '',
      formEl:   form,
    });
  });

  // ── Error-clearing input listeners ─────────────────────────────────────────
  // Each field clears its own error span as soon as the user starts correcting it.

  if (nameInput) {
    nameInput.addEventListener('input', function () {
      clearFieldError('error-name');
    });
  }

  if (amountInput) {
    amountInput.addEventListener('input', function () {
      clearFieldError('error-amount');
    });
  }

  if (dateInput) {
    dateInput.addEventListener('input', function () {
      clearFieldError('error-date');
    });
    // <input type="date"> fires 'change' when cleared via keyboard; cover both
    dateInput.addEventListener('change', function () {
      clearFieldError('error-date');
    });
  }

  if (catSelect) {
    catSelect.addEventListener('change', function () {
      clearFieldError('error-category');
    });
  }
});

// =============================================================================
// MONTHLY SUMMARY / FILTER  (Task 11)
// =============================================================================

/**
 * Map of month number (1-based) to full English month name.
 * Used to format 'YYYY-MM' values as 'Month YYYY' in the filter dropdown.
 */
var MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

/**
 * Format a 'YYYY-MM' string as a human-readable 'Month YYYY' label.
 * Returns the raw string unchanged if it does not match the expected format.
 *
 * @param {string} yyyyMM  e.g. '2025-01'
 * @returns {string}       e.g. 'January 2025'
 */
function formatMonthLabel(yyyyMM) {
  var parts = yyyyMM.split('-');
  if (parts.length !== 2) return yyyyMM;
  var year  = parts[0];
  var month = parseInt(parts[1], 10);
  if (isNaN(month) || month < 1 || month > 12) return yyyyMM;
  return MONTH_NAMES[month - 1] + ' ' + year;
}

/**
 * Rebuild the `#month-filter` `<select>` options.
 *
 * Steps:
 *   1. Collect all unique 'YYYY-MM' values from AppState.transactions.
 *   2. Sort them in descending order (most recent month first).
 *   3. Rebuild the options: "All Months" (value="") first, then one option
 *      per unique month with a human-readable label ("January 2025", etc.).
 *   4. Restore the previously selected value if it still exists; otherwise
 *      reset to "All Months" and update AppState.filter accordingly.
 *
 * Called on init and after every addTransaction / deleteTransaction.
 */
function populateMonthFilter() {
  var selectEl = document.getElementById('month-filter');
  if (!selectEl) return;

  // Remember the currently selected value so we can try to restore it
  var previousValue = selectEl.value;

  // Collect unique YYYY-MM values
  var seen = {};
  var months = [];
  for (var i = 0; i < AppState.transactions.length; i++) {
    var date = AppState.transactions[i].date; // 'YYYY-MM-DD'
    if (typeof date === 'string' && date.length >= 7) {
      var yyyyMM = date.substring(0, 7);
      if (!seen[yyyyMM]) {
        seen[yyyyMM] = true;
        months.push(yyyyMM);
      }
    }
  }

  // Sort descending (most recent first)
  months.sort(function (a, b) {
    if (a > b) return -1;
    if (a < b) return 1;
    return 0;
  });

  // Rebuild options
  var html = '<option value="">All Months</option>';
  for (var j = 0; j < months.length; j++) {
    var val   = escapeHtml(months[j]);
    var label = escapeHtml(formatMonthLabel(months[j]));
    html += '<option value="' + val + '">' + label + '</option>';
  }
  selectEl.innerHTML = html;

  // Restore previous selection if it still exists in the new option list
  if (previousValue && seen[previousValue]) {
    selectEl.value = previousValue;
  } else {
    // The previously selected month no longer exists (e.g., all its transactions
    // were deleted) — reset to "All Months" and clear the filter
    selectEl.value = '';
    if (AppState.filter !== null) {
      AppState.filter = null;
      // Re-render is handled by the caller (deleteTransaction already calls renderers)
    }
  }
}

/**
 * Set the active month filter and re-render all affected UI regions.
 *
 * @param {string} monthStr  'YYYY-MM' to filter by a specific month,
 *                           or '' / null to show all months.
 */
function setFilter(monthStr) {
  // Normalise: treat empty string as "no filter"
  AppState.filter = (monthStr && monthStr.trim() !== '') ? monthStr.trim() : null;

  renderTransactionList();
  renderBalance();
  renderChart();
}

// =============================================================================
// EVENT HANDLER — MONTH FILTER  (Task 11)
// =============================================================================

document.addEventListener('DOMContentLoaded', function () {
  var monthFilterEl = document.getElementById('month-filter');
  if (!monthFilterEl) return;

  monthFilterEl.addEventListener('change', function () {
    setFilter(monthFilterEl.value);
  });
});

// =============================================================================
// STATE MUTATION — SORT  (Task 12)
// =============================================================================

/**
 * Set the active sort key and re-render the transaction list.
 *
 * Valid sort keys:
 *   'none'        → preserve insertion order (newest-first)
 *   'amount-asc'  → ascending by amount; tie-break: date descending
 *   'amount-desc' → descending by amount; tie-break: date descending
 *   'cat-asc'     → alphabetical ascending by category (case-insensitive); tie-break: date descending
 *   'cat-desc'    → alphabetical descending by category (case-insensitive); tie-break: date descending
 *
 * Sorting operates on a shallow copy — AppState.transactions and localStorage
 * order are never modified.
 *
 * @param {string} sortKey
 */
function setSort(sortKey) {
  AppState.sort = sortKey;
  renderTransactionList();
}

// =============================================================================
// EVENT HANDLER — SORT SELECT  (Task 12)
// =============================================================================

document.addEventListener('DOMContentLoaded', function () {
  var sortSelectEl = document.getElementById('sort-select');
  if (!sortSelectEl) return;

  sortSelectEl.addEventListener('change', function () {
    setSort(sortSelectEl.value);
  });
});

// =============================================================================
// STATE MUTATIONS — BUDGET LIMIT  (Task 13)
// =============================================================================

/**
 * Attempt to set the budget limit from the given input value.
 *
 * Steps:
 *   1. Validate with Validation.validateBudgetLimit.
 *   2. If invalid: show #budget-error; do nothing else.
 *   3. If valid:
 *      a. Clear #budget-error.
 *      b. Set AppState.budgetLimit to the parsed float.
 *      c. Persist to localStorage.
 *      d. Call renderBalance() to apply/remove the over-budget colour.
 *
 * @param {string|number} value - The raw value from the budget input field.
 */
function setBudgetLimit(value) {
  var errorSpan = document.getElementById('budget-error');
  var result = Validation.validateBudgetLimit(value);

  if (!result.valid) {
    if (errorSpan) {
      errorSpan.textContent = result.error;
      errorSpan.setAttribute('role', 'alert');
    }
    return;
  }

  // Clear any previous error
  if (errorSpan) {
    errorSpan.textContent = '';
    errorSpan.removeAttribute('role');
  }

  // Update state and persist
  AppState.budgetLimit = parseFloat(parseFloat(value).toFixed(2));
  Storage.save(KEYS.BUDGET, AppState.budgetLimit);

  // Re-render balance to apply/remove over-budget colour
  renderBalance();
}

/**
 * Clear the budget limit.
 *
 * Steps:
 *   1. Set AppState.budgetLimit to null.
 *   2. Remove the budget key from localStorage.
 *   3. Clear #budget-error.
 *   4. Call renderBalance() to revert the balance to its default colour.
 */
function clearBudgetLimit() {
  AppState.budgetLimit = null;
  Storage.remove(KEYS.BUDGET);

  // Clear any displayed error
  var errorSpan = document.getElementById('budget-error');
  if (errorSpan) {
    errorSpan.textContent = '';
    errorSpan.removeAttribute('role');
  }

  // Re-render balance to remove over-budget colour
  renderBalance();
}

// =============================================================================
// EVENT HANDLERS — BUDGET LIMIT  (Task 13)
// =============================================================================

document.addEventListener('DOMContentLoaded', function () {
  var budgetInput = document.getElementById('budget-input');
  var budgetSave  = document.getElementById('budget-save');
  var budgetClear = document.getElementById('budget-clear');

  // Save button: validate and set the budget limit
  if (budgetSave) {
    budgetSave.addEventListener('click', function () {
      var value = budgetInput ? budgetInput.value : '';
      setBudgetLimit(value);
    });
  }

  // Clear button: remove the budget limit and clear the input field
  if (budgetClear) {
    budgetClear.addEventListener('click', function () {
      clearBudgetLimit();
      if (budgetInput) {
        budgetInput.value = '';
      }
    });
  }

  // Clear error when user starts typing in the budget input
  if (budgetInput) {
    budgetInput.addEventListener('input', function () {
      var errorSpan = document.getElementById('budget-error');
      if (errorSpan) {
        errorSpan.textContent = '';
        errorSpan.removeAttribute('role');
      }
    });

    // Also support pressing Enter to save the budget limit
    budgetInput.addEventListener('keydown', function (event) {
      if (event.key === 'Enter') {
        event.preventDefault();
        setBudgetLimit(budgetInput.value);
      }
    });
  }
});

// =============================================================================
// THEME — DARK/LIGHT MODE TOGGLE  (Task 14)
// =============================================================================

/**
 * Apply a theme to the <body> element by toggling CSS classes.
 * This is a pure DOM operation — it does NOT update AppState or localStorage.
 * Call this during initialisation (before renderers run) to prevent a flash
 * of the wrong theme.
 *
 * @param {'light'|'dark'} theme
 */
function applyTheme(theme) {
  var body = document.body;
  if (!body) return;

  if (theme === 'dark') {
    body.classList.add('theme-dark');
    body.classList.remove('theme-light');
  } else {
    body.classList.add('theme-light');
    body.classList.remove('theme-dark');
  }
}

/**
 * Set the active theme, persist it to localStorage, and update the toggle button label.
 *
 * Steps:
 *   1. Update AppState.theme.
 *   2. Apply the CSS class change to <body> via applyTheme().
 *   3. Persist to localStorage.
 *   4. Update the #theme-toggle button label:
 *        dark  → "☀️ Light Mode"
 *        light → "🌙 Dark Mode"
 *
 * @param {'light'|'dark'} theme
 */
function setTheme(theme) {
  AppState.theme = theme;

  // Apply CSS classes to <body>
  applyTheme(theme);

  // Persist the preference
  Storage.save(KEYS.THEME, theme);

  // Update the toggle button label to reflect the *opposite* (what clicking will switch to)
  var toggleBtn = document.getElementById('theme-toggle');
  if (toggleBtn) {
    if (theme === 'dark') {
      toggleBtn.textContent = '☀️ Light Mode';
    } else {
      toggleBtn.textContent = '🌙 Dark Mode';
    }
  }
}

// =============================================================================
// EVENT HANDLER — THEME TOGGLE  (Task 14)
// =============================================================================

document.addEventListener('DOMContentLoaded', function () {
  var toggleBtn = document.getElementById('theme-toggle');
  if (!toggleBtn) return;

  // Sync the button label with the theme that was applied by the inline script
  // (the inline script may have already set theme-dark on <body> before this runs)
  var savedTheme = Storage.load(KEYS.THEME, 'light');
  AppState.theme = savedTheme;
  // Apply the CSS class (in case the inline script didn't run or localStorage was unavailable)
  applyTheme(savedTheme);
  // Update the button label to reflect the current theme
  if (savedTheme === 'dark') {
    toggleBtn.textContent = '☀️ Light Mode';
  } else {
    toggleBtn.textContent = '🌙 Dark Mode';
  }

  toggleBtn.addEventListener('click', function () {
    // Switch to the opposite of the current theme
    var newTheme = AppState.theme === 'dark' ? 'light' : 'dark';
    setTheme(newTheme);
  });
});

// =============================================================================
// INITIALISATION & DATA PERSISTENCE  (Task 15)
// =============================================================================

/**
 * Initialise the application.
 *
 * Sequence (matches design document "Initialisation Sequence"):
 *   1. Load all persisted data from localStorage into AppState.
 *      - filter and sort are NOT persisted; they always reset to defaults.
 *   2. Apply the saved theme immediately (before any renderer runs) to prevent
 *      a flash of the wrong theme.
 *   3. Sync the theme-toggle button label with the loaded theme.
 *   4. Run all renderers to populate the UI from the restored state.
 *
 * Corrupt or missing localStorage data is handled gracefully by Storage.load():
 * each field falls back to its default value so the app always starts cleanly.
 *
 * Validates: Requirements 10.5, 2.4, 5.3, 8.2, 9.3, 9.4
 */
function init() {
  // ── 1. Restore persisted state ─────────────────────────────────────────────
  AppState.transactions = Storage.load(KEYS.TRANSACTIONS, []);
  AppState.categories   = Storage.load(KEYS.CATEGORIES,   []);
  AppState.budgetLimit  = Storage.load(KEYS.BUDGET,       null);
  AppState.theme        = Storage.load(KEYS.THEME,        'light');

  // filter and sort are session-only — always reset to defaults on load
  AppState.filter = null;
  AppState.sort   = 'none';

  // ── 2. Apply theme before any renderer touches the DOM ─────────────────────
  applyTheme(AppState.theme);

  // ── 3. Sync the theme-toggle button label ──────────────────────────────────
  var toggleBtn = document.getElementById('theme-toggle');
  if (toggleBtn) {
    toggleBtn.textContent = AppState.theme === 'dark' ? '☀️ Light Mode' : '🌙 Dark Mode';
  }

  // ── 4. Restore the budget input field to the saved value (UX convenience) ──
  var budgetInput = document.getElementById('budget-input');
  if (budgetInput && AppState.budgetLimit !== null) {
    budgetInput.value = AppState.budgetLimit;
  }

  // ── 5. Run all renderers ───────────────────────────────────────────────────
  renderCategories();
  populateMonthFilter();
  renderTransactionList();
  renderBalance();
  renderChart();
}

// Wire up the single DOMContentLoaded entry point that calls init().
// All other DOMContentLoaded listeners (event handlers for form, delete, sort,
// filter, budget, theme, chart, custom category) are registered independently
// above and will also fire on the same event — this is intentional and safe
// because DOMContentLoaded fires once and all listeners run in registration order.
document.addEventListener('DOMContentLoaded', init);
