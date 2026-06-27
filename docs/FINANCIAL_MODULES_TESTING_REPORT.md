# Financial Modules Testing Report

## 1. Introduction

### Purpose

This document is the single reference for testing all **financial** operations in the application. It lists every Financial module, its operations (CRUD, payments, balance updates, transactions, reports), and concrete test scenarios so testers—or future automation—can verify behavior.

### Scope

- **In scope:** Accounts (Customers, Suppliers, Employees, Banks, Vehicles), Transaction Center (Payables, Receivables, Salary Payments, Expenses, Manual Transactions, Transaction History), Ledger, Cashbook, Expenses (standalone), Balance Sheet, and financial Reports (Financial Overview, Account Statement, Cash Flow, Payables & Receivables, Payables/Receivables History, Expense Report).
- **Out of scope:** Trading modules (Purchases, Sales, POS, Direct Trade, Stock, Items, Vehicle Tracking) except where they affect balances (e.g. purchase/sale creating payables/receivables, payments at purchase/sale time).

### How to Use

- **Manual testing:** Execute the scenarios step-by-step; record Pass/Fail and any deviations.
- **Future automation:** This report can drive Playwright (or similar) tests; use one describe per module and each scenario as a test case. The app is Electron; tests run against the rendered window or a test build.

---

## 2. Module-by-Module Sections

### 2.1 Accounts

**Overview:** The Accounts module is a unified view with tabs for Customers, Suppliers, Employees, Bank Accounts, and Vehicles. Each account type supports CRUD and displays balance and payables/receivables where applicable. Balances drive payables (we owe) and receivables (they owe).

**Operations:**

- List accounts (per type: customers, suppliers, employees, bank accounts, vehicles)
- Add account (create customer, supplier, employee, bank account, vehicle)
- Update account (edit and save)
- Delete account (where supported)
- View account detail and balance
- View linked payables/receivables (from getPayablesReceivables)

**Test scenarios:**

| ID | Scenario | Steps | Expected result |
|----|----------|--------|------------------|
| A-C1 | Add customer | 1. Go to Accounts, Customers. 2. Add customer (name, phone, etc.). 3. Save. | Customer created; appears in list and in Sales/Receivables dropdowns. |
| A-C2 | Add supplier | 1. Suppliers tab. 2. Add supplier. 3. Save. | Supplier created; appears in Purchases/Payables. |
| A-C3 | Add bank account | 1. Bank Accounts tab. 2. Add account (name, type, opening balance). 3. Save. | Bank account created; balance available for payments. |
| A-U1 | Update customer | 1. Edit existing customer (name/phone). 2. Save. | Customer updated; changes reflect everywhere. |
| A-V1 | View customer balance and receivables | 1. Open a customer with positive balance. | Balance and receivables list match getPayablesReceivables / account balance. |
| A-V2 | View supplier balance and payables | 1. Open a supplier with positive balance. | Balance and payables list match. |

---

### 2.2 Transaction Center – Payables

**Overview:** Payables tab lists parties we owe (suppliers, vehicles, employees with balance). User can record a payment (cash or bank) against a payable; balance decreases and cash/bank decreases.

**Operations:**

- List payables (filter by type, status, date, amount)
- Record payment (amount, date, cash or bank account, notes)
- View payable detail (invoices, payment history)
- Pagination and search

**Test scenarios:**

| ID | Scenario | Steps | Expected result |
|----|----------|--------|------------------|
| TC-P1 | List payables | 1. Go to Transactions, Payables. | List shows suppliers/vehicles/employees with balance &gt; 0; totals consistent. |
| TC-P2 | Record payable payment (cash) | 1. Select a payable. 2. Record payment: amount, date, cash. 3. Submit. | Account balance decreases; cash balance decreases; payment record created; transaction created. |
| TC-P3 | Record payable payment (bank) | 1. Record payment with bank account selected. 2. Submit. | Account balance decreases; bank balance decreases; transaction created. |
| TC-P4 | View payment history | 1. Open a payable; view payments. | Payment history shows past payments (getPaymentHistory or equivalent). |

---

### 2.3 Transaction Center – Receivables

**Overview:** Receivables tab lists parties that owe us (customers with balance). User can record receiving a payment (cash or bank); balance decreases and cash/bank increases.

**Operations:**

- List receivables (filter by type, status, date, amount)
- Record payment received (amount, date, cash or bank account, notes)
- View receivable detail and payment history
- Pagination and search

**Test scenarios:**

| ID | Scenario | Steps | Expected result |
|----|----------|--------|------------------|
| TC-R1 | List receivables | 1. Go to Transactions, Receivables. | List shows customers (and other account types) with balance &gt; 0. |
| TC-R2 | Record receivable payment (cash) | 1. Select a receivable. 2. Record payment received: amount, cash. 3. Submit. | Customer balance decreases; cash balance increases; payment and transaction created. |
| TC-R3 | Record receivable payment (bank) | 1. Record payment with bank account. 2. Submit. | Customer balance decreases; bank balance increases. |
| TC-R4 | View receivable detail | 1. Open a receivable. | Detail and payment history match getPayablesReceivables / getPaymentHistory. |

---

### 2.4 Transaction Center – Salary Payments

**Overview:** Salary Payments tab lists employees with salary or accumulated balance. Accumulated salary is calculated from salary increments and transactions (salary calculation service). User can pay salary from cash or bank; employee balance decreases.

**Operations:**

- List employees (with daily salary, days worked, accumulated salary, last payment)
- Pay salary (amount, date, cash or bank account, notes)
- View employee salary detail and payment history

**Test scenarios:**

| ID | Scenario | Steps | Expected result |
|----|----------|--------|------------------|
| TC-S1 | List salary payments | 1. Go to Transactions, Salary Payments. | Employees with salary or balance listed; accumulated salary and last payment date shown. |
| TC-S2 | Pay salary (cash) | 1. Select employee. 2. Enter amount, date, cash. 3. Submit. | Employee balance decreases; cash balance decreases; transaction created. |
| TC-S3 | Pay salary (bank) | 1. Pay salary with bank account. 2. Submit. | Employee balance decreases; bank balance decreases. |
| TC-S4 | Accumulated salary calculation | 1. Add salary increment for employee. 2. Open Salary Payments. | Accumulated salary reflects increments and previous payments (salary calculation service). |

---

### 2.5 Transaction Center – Expenses

**Overview:** Expenses tab (inside Transaction Center) lists expense entries. User can add an expense; payment can create a transaction and update cash/bank. Uses storage for expense list and addTransaction for payments.

**Operations:**

- List expenses
- Add expense (title, amount, category, date, payment type, account)
- Pay expense (record payment against expense)
- View expense detail

**Test scenarios:**

| ID | Scenario | Steps | Expected result |
|----|----------|--------|------------------|
| TC-E1 | List expenses | 1. Go to Transactions, Expenses. | Expense entries listed (from storage or shared expense source). |
| TC-E2 | Add expense with Pay now | 1. Add expense; set Pay now, cash or bank. 2. Save. | Expense saved; cash/bank decreased; transaction created. |
| TC-E3 | Pay existing expense | 1. Select expense; record payment. 2. Submit. | Expense status updated if applicable; cash/bank decreased; transaction created. |

---

### 2.6 Transaction Center – Manual Transactions

**Overview:** Manual Transactions allow creating a transfer (from one account to another) or an add_balance style entry. From/to can be customer, supplier, employee, vehicle, or bank. Multiple bank accounts can be used for one payment.

**Operations:**

- Create transfer (from account type/id to account type/id, amount, date, description, payment method)
- Create add_balance (single account adjustment if supported)
- Use multiple banks (split payment across bank accounts)
- View owner total balance (getOwnerTotalBalance) when configuring from bank

**Test scenarios:**

| ID | Scenario | Steps | Expected result |
|----|----------|--------|------------------|
| TC-M1 | Manual transfer (customer to supplier) | 1. Go to Transactions, Manual Transactions. 2. From: customer A, To: supplier B, amount. 3. Submit. | Customer A balance decreases; supplier B balance decreases (or payable reduced); transaction created. |
| TC-M2 | Manual transfer (bank to supplier) | 1. From: bank account, To: supplier, amount. 2. Submit. | Bank balance decreases; supplier balance decreases; transaction created. |
| TC-M3 | Multiple banks for one payment | 1. Enable multiple banks; add from_accounts (e.g. two bank accounts with amounts). 2. Submit. | Sum of amounts debited from respective banks; recipient balance updated; transactions created. |
| TC-M4 | Owner balance display | 1. Select from bank or multiple banks. | Owner total balance (getOwnerTotalBalance) shown; validation prevents overpayment. |

---

### 2.7 Transaction Center – Transaction History

**Overview:** Transaction History tab lists all transactions. Read-only; supports filtering and search. Data from getTransactions.

**Operations:**

- List transactions (all types)
- Filter by date, account, type
- View transaction detail
- Pagination

**Test scenarios:**

| ID | Scenario | Steps | Expected result |
|----|----------|--------|------------------|
| TC-T1 | List transaction history | 1. Go to Transactions, Transaction History. | All transactions listed; newest first (or per sort). |
| TC-T2 | Filter by date range | 1. Set date from/to. | List shows only transactions in range. |
| TC-T3 | View transaction detail | 1. Open a transaction. | Detail shows from/to, amount, date, description, payment method. |

---

### 2.8 Ledger

**Overview:** Ledger aggregates financial data into Overview (totals: assets, liabilities, equity, profit), Receivables tab, Payables tab, Balance Sheet tab, and Income Statement tab. Data is derived from customers, suppliers, sales, purchases, transactions, expenses, bank accounts; no direct write API from Ledger UI.

**Operations:**

- View Overview (totals, formulas, ledger entries)
- View Receivables tab (receivables list/breakdown)
- View Payables tab (payables list/breakdown)
- View Balance Sheet tab (assets, liabilities, equity)
- View Income Statement tab (revenue, expenses, profit)
- Filter by date range, category, type, account type
- Pagination on entries

**Test scenarios:**

| ID | Scenario | Steps | Expected result |
|----|----------|--------|------------------|
| L-O1 | Ledger Overview totals | 1. Go to Ledger, Overview. | Total assets, liabilities, equity, profit match derived data (customers, suppliers, bank, cash, receivables, payables). |
| L-R1 | Receivables tab | 1. Open Receivables tab. | Receivables list matches getPayablesReceivables receivables and balance logic. |
| L-P1 | Payables tab | 1. Open Payables tab. | Payables list matches getPayablesReceivables payables. |
| L-B1 | Balance Sheet tab | 1. Open Balance Sheet tab. | Assets/liabilities/equity breakdown consistent with Overview. |
| L-I1 | Income Statement tab | 1. Open Income Statement tab. | Revenue and expenses derived from sales, purchases, transactions, expenses. |
| L-F1 | Ledger filters | 1. Apply date range, account type. | Entries and totals filter correctly. |

---

### 2.9 Cashbook

**Overview:** Cashbook manages cash movements (income, expense, transfer in/out, adjustment). Data stored in storage (`cash_movements`). CRUD via storageCreate, storageUpdate, storageDelete, storageGetAll.

**Operations:**

- List cash movements (with filters: type, category, date range)
- Add cash movement (type, category, amount, description, date, reference, payment method)
- Edit cash movement
- Delete cash movement
- View summary (list vs summary view mode)

**Test scenarios:**

| ID | Scenario | Steps | Expected result |
|----|----------|--------|------------------|
| CB-L1 | List cash movements | 1. Go to Cashbook. | Movements listed (storageGetAll('cash_movements')). |
| CB-C1 | Add income movement | 1. Add movement: type Income, category e.g. Sales, amount, date. 2. Save. | Movement saved; appears in list. |
| CB-U1 | Edit cash movement | 1. Edit existing movement (amount/date). 2. Save. | Movement updated. |
| CB-D1 | Delete cash movement | 1. Delete a movement. 2. Confirm. | Movement removed from list. |
| CB-F1 | Filter by type and date | 1. Set type (Income/Expense) and date range. | List shows only matching movements. |

---

### 2.10 Expenses (Standalone Page)

**Overview:** Expenses page (/expenses) provides full expense CRUD, categories, and payment. Expenses can be Pay now (cash/bank) or Credit. Pay now uses addTransaction and updates cash/bank balance.

**Operations:**

- List expenses (filters: category, status, date range)
- Add expense (title, description, amount, category, date, payment type, payment account, status, vendor, receipt)
- Edit expense
- Delete expense
- Record payment against expense (payment form)
- Manage categories (add, edit category)

**Test scenarios:**

| ID | Scenario | Steps | Expected result |
|----|----------|--------|------------------|
| EX-L1 | List expenses | 1. Go to Expenses. | Expenses listed; filters work. |
| EX-C1 | Add expense (Pay now, cash) | 1. Add expense; Pay now, cash account. 2. Save. | Expense saved; cash balance decreases; transaction created. |
| EX-C2 | Add expense (Credit) | 1. Add expense; Credit. 2. Save. | Expense saved; no immediate cash/bank change. |
| EX-U1 | Edit expense | 1. Edit expense (amount/title). 2. Save. | Expense updated. |
| EX-P1 | Record payment for expense | 1. Select expense; open payment form. 2. Enter amount, account. 3. Submit. | Payment recorded; cash/bank decreased; transaction created. |
| EX-Cat1 | Add expense category | 1. Add category (name, description). 2. Save. | Category available in expense form. |

---

### 2.11 Balance Sheet (Standalone Page)

**Overview:** Balance Sheet page aggregates assets (cash, bank, receivables, inventory), liabilities (payables, loans), and equity (opening balance, retained earnings). Read-only; data from accounts, receivables, payables, bank, inventory.

**Operations:**

- View balance sheet (assets, liabilities, equity breakdown)
- View detailed data (customers, suppliers, bank accounts, inventory)
- Export (if implemented)

**Test scenarios:**

| ID | Scenario | Steps | Expected result |
|----|----------|--------|------------------|
| BS-V1 | View balance sheet | 1. Go to Balance Sheet (if routed). | Assets = cash + bank + receivables + inventory; Liabilities = payables + loans; Equity = opening + retained earnings; totals consistent. |
| BS-V2 | View detailed breakdown | 1. Expand or view detailed data. | Customer/supplier/bank/inventory breakdown matches source data. |

---

### 2.12 Reports (Financial)

**Overview:** Financial reports under Reports: Financial Overview, Account Statement, Cash Flow, Payables & Receivables, Payables/Receivables History, Expense Report. All read-only; data from getPayablesReceivables, getBalanceChangeHistory, getAgingAnalysis, getTransactions, expenses, etc.

**Operations:**

- View Financial Overview (totals, summary)
- View Account Statement (per account, date range)
- View Cash Flow Report (inflows/outflows)
- View Payables & Receivables Report (totals, list)
- View Payables/Receivables History (balance change history)
- View Expense Report (expenses in range)
- Set date range and filters
- Export/print (if implemented)

**Test scenarios:**

| ID | Scenario | Steps | Expected result |
|----|----------|--------|------------------|
| RF-O1 | Financial Overview report | 1. Go to Reports; select Financial Overview. 2. Set date range. | Totals and summary match underlying data. |
| RF-A1 | Account Statement report | 1. Select Account Statement; choose account type and account. 2. Set date range. | Statement shows movements/balance for that account (getBalanceChangeHistory or equivalent). |
| RF-C1 | Cash Flow report | 1. Select Cash Flow Report. 2. Set date range. | Inflows and outflows from transactions/cash movements. |
| RF-P1 | Payables & Receivables report | 1. Select Payables & Receivables. | Totals and list match getPayablesReceivables. |
| RF-H1 | Payables/Receivables History | 1. Select History report; set date range, account type. | Balance change history (getBalanceChangeHistory) or aging (getAgingAnalysis) shown correctly. |
| RF-E1 | Expense report | 1. Select Expense Report. 2. Set date range. | Expenses in range; totals correct. |

---

## 3. Operations Summary (Quick Reference)

| Module | Operations | Main API / side effects |
|--------|------------|-------------------------|
| **Accounts (per type)** | List, Add, Update, Delete, View balance/detail | getCustomers/addCustomer/updateCustomer/deleteCustomer (and equivalents for suppliers, employees, banks, vehicles); getPayablesReceivables for P/R; balance from account entity |
| **Transaction Center – Payables** | List, Record payment, View details | getPayablesReceivables, recordPayment, addTransaction, updateAccountBalance, updateCashBalance, updateBankAccountBalance |
| **Transaction Center – Receivables** | List, Record payment received, View details | Same; payment increases cash/bank, decreases customer balance |
| **Transaction Center – Salary** | List employees, Pay salary | getEmployees, getSalaryIncrements, getTransactions, addTransaction, updateAccountBalance('employee', …) |
| **Transaction Center – Expenses** | List, Add expense, Pay expense | storageGetAll('expenses'), storage CRUD, addTransaction, cash/bank |
| **Transaction Center – Manual** | Create transfer, Multiple banks | addTransaction, updateAccountBalance, getOwnerTotalBalance |
| **Transaction Center – History** | List, Filter transactions | getTransactions |
| **Ledger** | Overview, Receivables, Payables, Balance Sheet, Income Statement tabs | Derived from customers, suppliers, sales, purchases, transactions, expenses, bank accounts; no direct write |
| **Cashbook** | List, Add, Edit, Delete cash movements | storageGetAll/storageCreate/storageUpdate/storageDelete('cash_movements') |
| **Expenses (page)** | List, Add, Edit, Delete, Record payment, Categories | storage + addTransaction, getBankAccounts, updateCashBalance, updateBankAccountBalance |
| **Balance Sheet (page)** | View assets/liabilities/equity | Read-only aggregation from accounts, receivables, payables, bank, cash, inventory |
| **Reports (financial)** | Financial Overview, Account Statement, Cash Flow, P/R, P/R History, Expense | getPayablesReceivables, getBalanceChangeHistory, getAgingAnalysis, getPaymentHistory, etc. |

---

## 4. Cross-Cutting Test Themes

- **Balance consistency:** After any payment or manual transaction, supplier/customer/employee/vehicle balances and cash/bank balances match expectations; payables/receivables list reflects current balances.
- **Payment flow:** Record payment (payable) → account balance decreases, cash/bank decreases. Record payment (receivable) → account balance decreases, cash/bank increases.
- **Manual transfer:** From A to B → A balance down, B balance up; cash/bank movement as configured; no double-counting.
- **Salary:** Pay from cash/bank → employee balance decreases, transaction created; salary calculation (daily salary, increments) used for display and payment amount; last payment date updated.
- **Aging / history:** getAgingAnalysis, getPaymentHistory, getBalanceChangeHistory (and report views) show correct groupings, dates, and amounts.

---

## 5. Future Automation

This report can drive automated E2E tests (e.g. Playwright):

- **Structure:** One `describe` per module (Accounts, Transaction Center tabs, Ledger, Cashbook, Expenses, Balance Sheet, Financial Reports); each scenario above becomes a `test()` with steps and assertions.
- **Environment:** The app is Electron; run tests against the rendered window or a packaged test build. Use IPC or window exposure for test hooks if needed.
- **Data:** Use a dedicated test database or seed data so balance and payment scenarios run in a known state; assert on balances before/after payments and manual transactions.
