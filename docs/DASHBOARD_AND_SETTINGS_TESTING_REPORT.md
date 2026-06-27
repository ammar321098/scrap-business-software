# Dashboard and Settings Testing Report

## 1. Introduction

### Purpose

This document is the single reference for testing the **Dashboard** and **Settings** modules. It lists their operations (view, filter, edit, save, logo) and concrete test scenarios so testers—or future automation—can verify behavior.

### Scope

- **Dashboard:** Home page (/) showing company name, key metrics (total sales, total purchases, total payable, total receivable, stock value, cash in hand, cash in bank), monthly performance chart, top performers, recent transactions, recent vehicles, and trends. Filters: time (today, this week, this month, 6 months), customer, supplier, category, min/max amount, transaction type (all / sales / purchases). Read-only; no write APIs.
- **Settings:** Company information and branding: company name, address, phone, email, website, logo. View mode vs edit mode; save updates storage and fires `companySettingsUpdated` so App/Sidebar/other pages refresh.

### How to Use

- **Manual testing:** Execute the scenarios step-by-step; record Pass/Fail and any deviations.
- **Future automation:** This report can drive Playwright (or similar) tests; use one describe per module. The app is Electron; tests run against the rendered window or a test build.

---

## 2. Dashboard Section

### Overview

The Dashboard is the home page. It shows:

- **Company name** (from company settings; displayed in header).
- **Key metrics:** Total sales, total purchases, total payable, total receivable, stock value, cash in hand, cash in bank. Totals are computed from sales, purchases, items, payables/receivables (BalanceHelper including employees and vehicles), and bank accounts for the selected **time filter** and **filters** (customer, supplier, category, amount range, transaction type).
- **Monthly performance chart:** Granularity depends on time filter—hourly (today), daily (this week / this month), or monthly (6 months). Shows sales, purchases, and profit per period.
- **Top performers:** Customers and suppliers with sales/purchases in the filtered period.
- **Recent transactions:** Latest transactions in the filtered set.
- **Recent vehicles:** Last 5 vehicles by activity/creation.
- **Trends:** Sales trend, purchases trend, stock trend (e.g. +0%).

Data is loaded from: `storageGetCompanySettings`, `getSales`, `getPurchases`, `getItems`, `getCustomers`, `getSuppliers`, `getPayablesReceivables`, `getTransactions`, `getEmployees`, `getVehicles`, `getBankAccounts`, `getCategories`. No write APIs; read-only aggregation and filtering.

### Operations

- **Load dashboard data:** Fetch sales, purchases, items, customers, suppliers, payables/receivables, transactions, employees, vehicles, bank accounts; apply filters; compute metrics and chart data.
- **Apply time filter:** today, this week, this month, 6 months. Affects date range for metrics and performance chart granularity (hourly / daily / monthly).
- **Apply filters:** customer (for sales), supplier (for purchases), category, min/max amount, transaction type (all / sales / purchases).
- **View metrics cards:** Total sales, total purchases, total payable, total receivable, stock value, cash in hand, cash in bank.
- **View performance chart:** Pie or other chart type; period labels and values match filtered data.
- **View top performers list:** Customers and suppliers with sales/purchases in period.
- **View recent transactions list:** Latest transactions.
- **View recent vehicles list:** Last 5 vehicles.
- **Navigate:** Use links/buttons to go to Sales, Purchases, Transactions, etc.

### Test Scenarios

| ID | Scenario | Steps | Expected result |
|----|----------|--------|------------------|
| D-L1 | Load dashboard with no data | 1. Start app with empty or fresh database. 2. Go to Dashboard (/). | All metrics show 0 (or default); empty lists; chart empty or zeros. |
| D-L2 | Load dashboard with data | 1. Ensure sales, purchases, payables, receivables, bank data exist. 2. Go to Dashboard. | Metrics show non-zero where data exists; lists and chart populated. |
| D-T1 | Time filter: this month | 1. Set time filter to "This month". | Totals = sum of sales/purchases in current month; performance chart shows daily buckets for month to date. |
| D-T2 | Time filter: today | 1. Set time filter to "Today". | Totals = sum for today only; performance chart shows hourly buckets (00:00–23:00). |
| D-T3 | Time filter: 6 months | 1. Set time filter to "6 months". | Totals = sum over last 6 months; performance chart shows monthly buckets. |
| D-F1 | Filter by customer | 1. Set customer filter to a specific customer. | Sales total and top performers reflect only that customer's sales; purchases unaffected or filtered per implementation. |
| D-F2 | Filter by supplier | 1. Set supplier filter to a specific supplier. | Purchases total and top performers reflect only that supplier's purchases. |
| D-F3 | Filter by transaction type (sales only) | 1. Set transaction type to "Sales". | Only sales data included in metrics and chart; purchases excluded. |
| D-F4 | Filter by amount range | 1. Set min amount and/or max amount. | Only transactions in range included in metrics. |
| D-V1 | Company name in header | 1. Open Dashboard. | Header shows company name from company settings (same as Settings). |
| D-N1 | Navigate to Sales | 1. Click link/button to Sales (if present). | Navigates to /sales. |
| D-N2 | Navigate to Transactions | 1. Click link/button to Transactions. | Navigates to /transactions or /transaction-center. |

---

## 3. Settings Section

### Overview

Settings (/settings) manages company information and branding: **company name**, **address**, **phone**, **email**, **website**, **logo**. Two modes:

- **View mode:** Fields displayed read-only; "Edit Company Info" enters edit mode.
- **Edit mode:** Fields editable; Upload/Remove logo; Save (validates then `storageUpdateCompanySettings`, then dispatches `companySettingsUpdated`); Cancel (reloads settings, exits edit, discards changes).

**Validation:** Company name required; email must be valid format; phone 9–16 digits (optional + and spaces/dashes); website must be valid URL (e.g. https or www). Logo: image only, max 5MB.

**APIs:** `storageGetCompanySettings` (load), `storageUpdateCompanySettings` (save). Save triggers `companySettingsUpdated` event so App and Sidebar refresh company name (and logo if used).

### Operations

- **Load settings:** Call `storageGetCompanySettings`; populate form (name, address, phone, email, website, logo_path).
- **View mode:** Display only; button "Edit Company Info" to enter edit mode.
- **Edit mode:** Change name, address, phone, email, website; upload logo (image only, max 5MB); remove logo; Cancel (reload settings, exit edit); Save (validate → `storageUpdateCompanySettings` → dispatch `companySettingsUpdated`).
- **Validation:** Company name required; email format; phone 9–16 digits; website URL format.
- **Logo upload:** Accept image files only; reject &gt; 5MB; preview via data URL.
- **Logo remove:** Clear logo_path; confirm; on Save, logo cleared in storage.

### Test Scenarios

| ID | Scenario | Steps | Expected result |
|----|----------|--------|------------------|
| S-L1 | Load settings | 1. Go to Settings (/settings). | Form shows current company name, address, phone, email, website, logo (if set). |
| S-V1 | View mode display | 1. Open Settings (view mode). | All fields read-only; "Edit Company Info" visible. |
| S-E1 | Enter edit mode | 1. Click "Edit Company Info". | Fields become editable; Save and Cancel visible; logo upload/remove available. |
| S-S1 | Save with valid data | 1. Edit mode. 2. Change company name (valid). 3. Click Save. 4. Confirm in dialog. | Success message; edit mode exits; header and Sidebar show new company name (after `companySettingsUpdated`). |
| S-S2 | Save with empty company name | 1. Edit mode. 2. Clear company name. 3. Click Save. | Validation error (company name required); Save disabled or error shown; no save to storage. |
| S-Va1 | Invalid email | 1. Edit mode. 2. Enter invalid email (e.g. "notanemail"). | Validation error; form invalid; save prevented. |
| S-Va2 | Invalid phone | 1. Enter phone with &lt; 9 digits (after stripping spaces/dashes). | Validation error (9–16 digits). |
| S-Va3 | Invalid website | 1. Enter website that does not start with https?:// or www. | Validation error (valid URL). |
| S-Lo1 | Upload non-image | 1. Edit mode. 2. Select a non-image file (e.g. .txt). | Error message: "Please select an image file"; logo not changed. |
| S-Lo2 | Upload image &gt; 5MB | 1. Select image file &gt; 5MB. | Error message: "File size must be less than 5MB"; logo not changed. |
| S-Lo3 | Upload valid image | 1. Select image (e.g. JPG, &lt; 5MB). 2. Save. | Preview shown; on Save, logo_path saved; other pages (e.g. bills) can show logo. |
| S-Lo4 | Remove logo and save | 1. Edit mode. 2. Click Remove logo; confirm. 3. Save. | Logo cleared in form and storage; other pages see update. |
| S-C1 | Cancel edit | 1. Edit mode. 2. Change name. 3. Click Cancel. | Edit mode exits; form resets to loaded values; no change in storage. |
| S-A1 | API unavailable | 1. Simulate or assume backend unavailable on load. | Error message; user informed to restart app or check connection. |

---

## 4. Operations Summary (Quick Reference)

| Module | Operations | Main API / side effects |
|--------|------------|-------------------------|
| **Dashboard** | Load data, Apply time filter (today / this week / this month / 6 months), Apply customer/supplier/category/amount/type filters, View metrics/charts/lists, Navigate | `storageGetCompanySettings`, `getSales`, `getPurchases`, `getItems`, `getCustomers`, `getSuppliers`, `getPayablesReceivables`, `getTransactions`, `getEmployees`, `getVehicles`, `getBankAccounts`, `getCategories`. No writes. |
| **Settings** | Load settings, View/Edit toggle, Edit fields (name, address, phone, email, website), Upload/Remove logo, Validate form, Save, Cancel | `storageGetCompanySettings`, `storageUpdateCompanySettings`. Save triggers `companySettingsUpdated` event. |

---

## 5. Cross-Cutting Themes

- **Company name and logo:** Dashboard header and Sidebar show company name (and logo if used). Source is company settings. Changing in Settings and saving updates storage and dispatches `companySettingsUpdated`; App and Sidebar should reflect the new name (and logo) after the event or refresh.
- **Dashboard data consistency:** Dashboard totals (sales, purchases, payables, receivables, stock, cash) should match underlying data for the selected time and filters. Payables/receivables use BalanceHelper and include employees and vehicles; no double-counting. Cash in hand = sum of cash accounts; cash in bank = sum of owner bank accounts.

---

## 6. Future Automation

This report can drive automated E2E tests (e.g. Playwright):

- **Structure:** One `describe` for Dashboard, one for Settings; each scenario above becomes a `test()` with steps and assertions.
- **Environment:** The app is Electron; run tests against the rendered window or a packaged test build.
- **Dashboard:** Assert on metrics (0 with empty DB; non-zero with seed data); change time filter and assert chart/period labels; apply customer/supplier filter and assert totals; assert header company name matches Settings.
- **Settings:** Load and assert form values; enter edit, change name, save, assert success and header update; validation tests (empty name, invalid email/phone/website); logo tests (non-image, &gt; 5MB, valid image, remove); cancel discards changes.
