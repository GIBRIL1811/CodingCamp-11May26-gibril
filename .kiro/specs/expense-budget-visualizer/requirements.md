# Requirements Document

## Introduction

The Expense & Budget Visualizer is a client-side web application built with HTML, CSS, and Vanilla JavaScript. It allows users to track personal expenses by adding transactions with a name, amount, date, and category. The app displays a running total balance, a scrollable transaction list, and a pie chart showing spending distribution by category. Additional features include custom categories, monthly filtering, transaction sorting, a configurable budget limit with visual alerts, and a dark/light mode toggle. All data is persisted in the browser's Local Storage. No backend, build tools, or test setup is required.

---

## Glossary

- **App**: The Expense & Budget Visualizer web application.
- **Transaction**: A single expense entry consisting of an item name, amount, date, and category.
- **Transaction_List**: The scrollable UI component that displays all stored transactions.
- **Input_Form**: The HTML form used to create a new transaction.
- **Category**: A label assigned to a transaction (e.g., Food, Transport, Fun, or a user-defined custom value).
- **Category_Dropdown**: The `<select>` element inside the Input_Form that lists available categories.
- **Balance_Display**: The UI element at the top of the page that shows the total sum of all transaction amounts.
- **Pie_Chart**: The Chart.js-powered chart that visualises spending distribution by category.
- **Storage**: The browser's Local Storage API used to persist all transaction and settings data.
- **Budget_Limit**: An optional numeric value set by the user representing the maximum allowed total spending.
- **Monthly_Summary**: A filtered view of transactions belonging to a single calendar month.
- **Theme**: The visual colour scheme of the App, either light or dark mode.

---

## Requirements

### Requirement 1: Transaction Input Form

**User Story:** As a user, I want to fill in a form with an item name, amount, date, and category so that I can record a new expense transaction.

#### Acceptance Criteria

1. THE Input_Form SHALL contain a text field for item name (max 100 characters), a number field for amount (positive values up to 999,999,999.99 with up to 2 decimal places), a date picker for date, and a Category_Dropdown.
2. THE Category_Dropdown SHALL include the default options: Food, Transport, and Fun.
3. WHEN the user submits the Input_Form with all fields filled and the amount is greater than 0, THE App SHALL add a new Transaction to the Transaction_List and persist it to Storage.
4. IF the user submits the Input_Form with one or more empty fields or with an amount of 0 or less, THEN THE Input_Form SHALL display a validation error message identifying each invalid field by its label and SHALL NOT add a Transaction.
5. WHEN a Transaction is successfully added, THE Input_Form SHALL reset all fields to their default empty state, including the date field (no pre-filled date).
6. IF the Input_Form submission fails validation, THEN THE Input_Form SHALL retain all previously entered field values so that the user can correct only the invalid fields.

---

### Requirement 2: Transaction List

**User Story:** As a user, I want to see a scrollable list of all my transactions so that I can review my spending history.

#### Acceptance Criteria

1. THE Transaction_List SHALL display all stored Transactions, each showing item name, amount, date, and category.
2. THE Transaction_List SHALL be scrollable when the number of Transactions exceeds the visible area.
3. WHEN the user clicks the dedicated delete button on a Transaction entry, THE App SHALL remove that Transaction from the Transaction_List and from Storage.
4. WHEN the App loads, THE Transaction_List SHALL be populated from Storage so that previously saved Transactions are visible without re-entry. IF Storage data is unreadable or corrupt, THE App SHALL treat it as empty and display no Transactions.
5. THE Transaction_List SHALL display Transactions in newest-first order by default (most recently added at the top).
6. WHEN no Transactions exist, THE Transaction_List SHALL display a visible empty-state message indicating that no transactions have been added yet.

---

### Requirement 3: Total Balance Display

**User Story:** As a user, I want to see my total spending balance at the top of the page so that I always know how much I have spent in total.

#### Acceptance Criteria

1. THE Balance_Display SHALL show the sum of the amounts of all Transactions currently in the Transaction_List, formatted with a currency symbol prefix and two decimal places (e.g., $0.00). WHEN no Transactions exist, THE Balance_Display SHALL show $0.00.
2. WHEN a Transaction is added, THE Balance_Display SHALL update to reflect the new formatted total without requiring a page reload.
3. WHEN a Transaction is deleted, THE Balance_Display SHALL update to reflect the new formatted total without requiring a page reload.

---

### Requirement 4: Pie Chart Visualisation

**User Story:** As a user, I want to see a pie chart of my spending by category so that I can understand where my money is going.

#### Acceptance Criteria

1. THE Pie_Chart SHALL display one segment per Category that has at least one Transaction, where each segment's arc size is proportional to that Category's total amount divided by the grand total of all displayed Transactions.
2. THE App SHALL load Chart.js exclusively via a CDN `<script>` tag in the HTML `<head>` and SHALL NOT use npm or any build tool to include Chart.js.
3. WHEN a Transaction is added or deleted, THE Pie_Chart SHALL update automatically within 150 milliseconds to reflect the current spending distribution; Categories whose total reaches zero after a deletion SHALL be removed from the chart.
4. WHEN no Transactions exist, THE Pie_Chart SHALL display a visible text message indicating that no spending data is available.

---

### Requirement 5: Custom Categories

**User Story:** As a user, I want to add custom expense categories so that I can track spending beyond the default options.

#### Acceptance Criteria

1. THE Input_Form SHALL provide a text input mechanism for the user to enter a new custom Category name (max 50 characters).
2. WHEN the user submits a non-empty custom Category name that is not a duplicate of an existing Category (comparison is case-insensitive), THE Category_Dropdown SHALL add the new Category as a selectable option and THE App SHALL persist the updated Category list to Storage.
3. THE App SHALL persist custom Categories to Storage so that they remain available after a page reload.
4. IF the user submits an empty or duplicate (case-insensitive) custom Category name, THEN THE App SHALL display a validation error and SHALL NOT add the Category.
5. IF the number of custom Categories already equals 20, THEN THE App SHALL display an error message indicating the limit has been reached and SHALL NOT add the new Category.

---

### Requirement 6: Monthly Summary View

**User Story:** As a user, I want to filter my transactions by month so that I can review my spending for a specific period.

#### Acceptance Criteria

1. THE App SHALL provide a month/year selector control that includes an "All Months" option (the default) and allows the user to choose any specific calendar month.
2. WHEN the user selects a specific month, THE Transaction_List SHALL display only Transactions whose date falls within that calendar month.
3. WHEN the user selects a specific month, THE Balance_Display SHALL reflect the sum of only the filtered Transactions.
4. WHEN the user selects a specific month, THE Pie_Chart SHALL reflect the spending distribution of only the filtered Transactions.
5. WHEN the user selects the "All Months" option, THE App SHALL restore the Transaction_List, Balance_Display, and Pie_Chart to show all Transactions.
6. WHEN the user selects a specific month that contains no Transactions, THE Transaction_List SHALL display the empty-state message, THE Balance_Display SHALL show $0.00, and THE Pie_Chart SHALL display the no-data placeholder message.

---

### Requirement 7: Transaction Sorting

**User Story:** As a user, I want to sort my transaction list by amount or category so that I can find and compare entries more easily.

#### Acceptance Criteria

1. THE App SHALL provide a sort control with a default "No Sort" option and additional options to sort Transactions by amount (ascending and descending) and by category (alphabetical ascending and descending).
2. WHEN the user selects a sort option, THE Transaction_List SHALL reorder its displayed Transactions according to the selected criterion without modifying the underlying Storage order. WHEN two Transactions have equal sort values, they SHALL be ordered by date with the most recent first.
3. WHEN a new Transaction is added while a non-default sort option is active, THE Transaction_List SHALL display the new Transaction in its correct sorted position according to the active sort criterion and tie-breaking rule.

---

### Requirement 8: Budget Limit and Overspend Alert

**User Story:** As a user, I want to set a budget limit so that I am visually alerted when my total spending exceeds it.

#### Acceptance Criteria

1. THE App SHALL provide an input field where the user can enter a numeric Budget_Limit in the range 0.01 to 999,999,999.99.
2. THE App SHALL persist the Budget_Limit to Storage so that it is retained after a page reload.
3. WHILE the total spending equals or is below the Budget_Limit, THE Balance_Display SHALL render its amount text in the same colour as the rest of the summary text.
4. WHEN the total spending exceeds the Budget_Limit and the Budget_Limit is greater than zero, THE Balance_Display SHALL change its amount text colour to red to indicate overspending.
5. WHEN the Budget_Limit input field is emptied and confirmed (e.g., by pressing Enter or clicking a Save button), THE Balance_Display SHALL revert to its default text colour regardless of the current total, and the Budget_Limit SHALL be removed from Storage.
6. IF the user enters a non-numeric value, a negative number, or zero in the Budget_Limit field, THEN THE App SHALL display a validation error and SHALL NOT update the stored Budget_Limit.

---

### Requirement 9: Dark/Light Mode Toggle

**User Story:** As a user, I want to switch between dark and light mode so that I can use the app comfortably in different lighting conditions.

#### Acceptance Criteria

1. THE App SHALL provide a toggle control that switches the Theme between light mode and dark mode.
2. WHEN the user activates the toggle, THE App SHALL apply the selected Theme to all visible UI elements immediately without a page reload.
3. THE App SHALL persist the user's Theme preference to Storage so that the selected Theme is applied on the next page load.
4. WHEN the App initialises and a Theme preference exists in Storage, THE App SHALL apply that Theme before rendering any visible content to prevent a flash of the wrong theme.

---

### Requirement 10: Data Persistence

**User Story:** As a user, I want my transactions, categories, budget limit, and preferences to be saved automatically so that I do not lose data when I close or refresh the browser.

#### Acceptance Criteria

1. THE App SHALL write all Transactions to Storage whenever a Transaction is added or deleted.
2. THE App SHALL write all custom Categories to Storage whenever a custom Category is successfully added.
3. THE App SHALL write the Budget_Limit to Storage whenever the Budget_Limit is successfully changed.
4. THE App SHALL write the Theme preference to Storage whenever the Theme is changed.
5. WHEN the App initialises, THE App SHALL read all persisted data from Storage and restore the Transaction_List, Category_Dropdown, Budget_Limit, and Theme to their last saved state.

---

### Requirement 11: Technical Stack and File Structure

**User Story:** As a developer, I want the app to follow a strict file structure and technology constraints so that the codebase remains simple, portable, and maintainable.

#### Acceptance Criteria

1. THE App SHALL be implemented using only HTML, CSS, and Vanilla JavaScript with no frameworks, libraries (other than Chart.js v4.x via CDN), or build tools.
2. THE App SHALL consist of exactly one HTML file at the project root (`index.html`), one CSS file at `css/style.css`, and one JavaScript file at `js/app.js`.
3. THE App SHALL require no backend server and SHALL function correctly — meaning all features render and execute without JavaScript errors — when opened directly in a browser as a local file or served as a static page.
4. THE App SHALL function correctly in Chrome 120+, Firefox 120+, Edge 120+, and Safari 17+.

---

### Requirement 12: Visual Design and Performance

**User Story:** As a user, I want the app to look visually distinctive and respond instantly to my interactions so that using it feels polished and effortless.

#### Acceptance Criteria

1. THE App SHALL apply a Neobrutalism visual style: interactive elements SHALL have a border of at least 2px solid black and a box-shadow offset of at least 4px on both axes, and the colour palette SHALL use at least two bold, high-saturation accent colours.
2. THE App SHALL maintain a clear visual hierarchy: the Balance_Display, Input_Form, Transaction_List, and Pie_Chart SHALL each be rendered in a visually distinct container (e.g., separate bordered card or section) so that no two components share an identical visual treatment.
3. WHEN the user interacts with any UI control (add, delete, sort, filter, toggle), THE App SHALL reflect the change in the UI within 150 milliseconds on a modern desktop browser.
4. THE App SHALL use a readable font size of at least 14px for all body text and transaction entries.
