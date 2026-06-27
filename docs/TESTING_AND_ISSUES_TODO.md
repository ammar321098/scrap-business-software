# Testing and Issues To-Do

*Check off items as completed; add new issues under Phase 3 (Issues found) as they are discovered.*

This list ties together the three testing reports ([TRADING_MODULES_TESTING_REPORT.md](TRADING_MODULES_TESTING_REPORT.md), [FINANCIAL_MODULES_TESTING_REPORT.md](FINANCIAL_MODULES_TESTING_REPORT.md), [DASHBOARD_AND_SETTINGS_TESTING_REPORT.md](DASHBOARD_AND_SETTINGS_TESTING_REPORT.md)) and tracks execution of test scenarios and resolution of bugs and issues.

---

## Phase 1 – Create testing reports

- [x] Create [Trading Modules Testing Report](TRADING_MODULES_TESTING_REPORT.md) – Purchases, Sales, POS, Direct Trade, Stock, Items, Vehicle Tracking, Reports (trading); operations and test scenarios for each.
- [x] Create [Financial Modules Testing Report](FINANCIAL_MODULES_TESTING_REPORT.md) – Accounts, Transaction Center (Payables, Receivables, Salary, Expenses, Manual, History), Ledger, Cashbook, Expenses, Balance Sheet, Financial Reports; operations and test scenarios.
- [x] Create [Dashboard and Settings Testing Report](DASHBOARD_AND_SETTINGS_TESTING_REPORT.md) – Dashboard (metrics, filters, charts), Settings (company info, logo, validation, save/cancel); operations and test scenarios.

---

## Phase 2 – Execute test scenarios and document failures

- [ ] Run all **Trading** scenarios from [TRADING_MODULES_TESTING_REPORT.md](TRADING_MODULES_TESTING_REPORT.md): P-C1 through P-V1, S-C1 through S-V1, POS-C1 through POS-V1, DT-C1 through DT-D1, ST-V1 through ST-I2, I-L1 through I-U1, VT-V1 through VT-F1, R-P1 through R-I1. Record Pass/Fail; log failures in **Issues found** (Phase 3).
- [ ] Run all **Financial** scenarios from [FINANCIAL_MODULES_TESTING_REPORT.md](FINANCIAL_MODULES_TESTING_REPORT.md): A-C1 through A-V2, TC-P1 through TC-P4, TC-R1 through TC-R4, TC-S1 through TC-S4, TC-E1 through TC-E3, TC-M1 through TC-M4, TC-T1 through TC-T3, L-O1 through L-F1, CB-L1 through CB-F1, EX-L1 through EX-Cat1, BS-V1 through BS-V2, RF-O1 through RF-E1. Record Pass/Fail; log failures in **Issues found**.
- [ ] Run all **Dashboard and Settings** scenarios from [DASHBOARD_AND_SETTINGS_TESTING_REPORT.md](DASHBOARD_AND_SETTINGS_TESTING_REPORT.md): D-L1 through D-N2, S-L1 through S-A1. Record Pass/Fail; log failures in **Issues found**.
- [ ] Consolidate all failures into the single **Issues found** list (Phase 3) with Module, Scenario ID, Expected vs Actual, Priority (Critical / High / Medium / Low).

---

## Phase 3 – Resolve bugs and issues

### Resolved (code fixes applied)

- **Debug logging:** Removed debug comment and `console.log` in [src/database/database.js](../src/database/database.js) `addBankAccount`.
- **Purchase bill placeholder:** Replaced fake "Phone: +92 XXX XXXXXXX | Email: info@company.com" with "Contact not set" in [src/pages/Purchases.js](../src/pages/Purchases.js) when company phone/email are not set (P-V1).
- **Payables/Receivables History report (RF-H1):** Added `getBalanceChangeHistoryReport(start_date, end_date, account_type)` in database, main, and preload so [PayablesReceivablesHistory.js](../src/pages/Reports/PayablesReceivablesHistory.js) can load data.
- **Cashbook route:** Added `/cashbook` route and sidebar link so Cashbook scenarios (CB-L1, etc.) are reachable ([App.js](../src/components/App.js), [Sidebar.js](../src/components/Sidebar.js)).

### Issues found (template – fill when Phase 2 fails)

Log failures here. Add rows when a scenario fails; set Fixed = Y after fix and re-run.

| Module | Scenario ID | Expected | Actual | Priority | Fixed (Y/N) |
|--------|-------------|----------|--------|----------|-------------|
| *(example)* | P-C1 | Purchase saved; warehouse stock increases | *(describe what happened)* | High | N |
| *(example)* | TC-P2 | Account balance decreases; cash decreases | *(describe what happened)* | Critical | N |
| *(add more rows as needed)* | | | | | |

### Resolution to-dos (generic and README)

- [ ] Fix each issue listed in **Issues found** (implement fix, then set Fixed = Y and re-run scenario).
- [ ] **Database connection / permissions:** Ensure app has write access to user data directory; verify SQLite setup (see [README.md](../README.md) – Database Connection Error).
- [ ] **Google Drive sync** (if used): Verify OAuth credentials, internet connection, and Google Drive API (see [README.md](../README.md) – Google Drive Sync Issues).
- [ ] **Build errors:** Document or fix: clear `node_modules`, reinstall dependencies, Node.js LTS, webpack config (see [README.md](../README.md) – Build Errors).
- [ ] Re-run previously failed scenarios after fixes; confirm Pass and mark resolved in Issues found.

### Scenario-based verify/fix to-dos (from the reports)

**Trading – Purchases**

- [ ] Verify and fix if needed: P-C1 (create purchase to warehouse), P-C2 (create purchase with trucks), P-C3 (Pay now cash), P-U1 (update purchase), P-D1 (delete purchase), P-L1 (list and filter), P-V1 (view bill).

**Trading – Sales**

- [ ] Verify and fix if needed: S-C1 (sale from warehouse), S-C2 (sale from vehicle), S-C3 (Pay now bank), S-D1 (delete sale), S-L1 (list and filter), S-V1 (view sale detail).

**Trading – POS**

- [ ] Verify and fix if needed: POS-C1 (truck-wise sale), POS-C2 (weight-wise sale), POS-C3 (balance settlement Pay now), POS-U1 (update existing sale), POS-V1 (truck-wise validates vehicle stock).

**Trading – Direct Trade**

- [ ] Verify and fix if needed: DT-C1 (create direct trade), DT-L1 (list trade records), DT-V1 (view trade bills), DT-D1 (rollback trade).

**Trading – Stock**

- [ ] Verify and fix if needed: ST-V1 (view vehicle-wise stock), ST-V2 (view warehouse stock), ST-O1 (offload to warehouse), ST-I1 (add item from Stock), ST-I2 (update item from Stock).

**Trading – Items**

- [ ] Verify and fix if needed: I-L1 (list items), I-C1 (add item), I-U1 (update item).

**Trading – Vehicle Tracking**

- [ ] Verify and fix if needed: VT-V1 (view vehicle list), VT-V2 (view vehicle detail), VT-F1 (search/filter).

**Trading – Reports**

- [ ] Verify and fix if needed: R-P1 (Purchases report), R-S1 (Sales report), R-I1 (Inventory report).

**Financial – Accounts**

- [ ] Verify and fix if needed: A-C1 (add customer), A-C2 (add supplier), A-C3 (add bank account), A-U1 (update customer), A-V1 (view customer balance/receivables), A-V2 (view supplier balance/payables).

**Financial – Transaction Center (Payables, Receivables, Salary, Expenses, Manual, History)**

- [ ] Verify and fix if needed: TC-P1 through TC-P4 (Payables), TC-R1 through TC-R4 (Receivables), TC-S1 through TC-S4 (Salary), TC-E1 through TC-E3 (Expenses), TC-M1 through TC-M4 (Manual), TC-T1 through TC-T3 (Transaction History).

**Financial – Ledger**

- [ ] Verify and fix if needed: L-O1 (Overview totals), L-R1 (Receivables tab), L-P1 (Payables tab), L-B1 (Balance Sheet tab), L-I1 (Income Statement tab), L-F1 (Ledger filters).

**Financial – Cashbook**

- [ ] Verify and fix if needed: CB-L1 (list), CB-C1 (add income), CB-U1 (edit), CB-D1 (delete), CB-F1 (filter).

**Financial – Expenses (standalone page)**

- [ ] Verify and fix if needed: EX-L1 (list), EX-C1 (add Pay now cash), EX-C2 (add Credit), EX-U1 (edit), EX-P1 (record payment), EX-Cat1 (add category).

**Financial – Balance Sheet**

- [ ] Verify and fix if needed: BS-V1 (view balance sheet), BS-V2 (view detailed breakdown).

**Financial – Reports**

- [ ] Verify and fix if needed: RF-O1 (Financial Overview), RF-A1 (Account Statement), RF-C1 (Cash Flow), RF-P1 (Payables & Receivables), RF-H1 (P/R History), RF-E1 (Expense report).

**Dashboard and Settings**

- [ ] Verify and fix if needed: D-L1 through D-N2 (Dashboard load, time filters, filters, company name, navigate), S-L1 through S-A1 (Settings load, view/edit, save, validation, logo, cancel, API unavailable).

---

## Follow-ups (optional)

- [ ] Add automated tests (e.g. Playwright) for high-priority flows; link to the three testing reports.
- [ ] Review and fix TODO/FIXME/debug in code (e.g. [src/database/database.js](../src/database/database.js) ~line 2605, placeholder in [src/pages/Purchases.js](../src/pages/Purchases.js) ~line 5219).
