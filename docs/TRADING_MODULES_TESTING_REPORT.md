# Trading Modules Testing Report

## 1. Introduction

### Purpose

This document is the single reference for testing all **trading** operations in the application. It lists every Trading module, its operations (create, read, update, delete, and special flows), and concrete test scenarios so testers—or future automation—can verify behavior.

### Scope

- **In scope:** Purchases, Sales, POS, Direct Trade, Stock, Items, Vehicle Tracking, and trading-related Reports (Purchases Report, Sales Report, Inventory Report).
- **Out of scope:** Ledger, Accounts, Transaction Center, Expenses, and other financial modules, except where they interact with trading (e.g. supplier/customer balance updates, payments against purchase/sale).

### How to Use

- **Manual testing:** Execute the scenarios step-by-step; record Pass/Fail and any deviations.
- **Future automation:** This report can drive Playwright (or similar) tests; use one describe per module and each scenario as a test case. The app is Electron; tests run against the rendered window or a test build.

---

## 2. Module-by-Module Sections

### 2.1 Purchases

**Overview:** Purchases record buying scrap from suppliers. Each purchase has a destination: **vehicle** (stock on truck), **warehouse** (stock in Main/other warehouse), or **direct_sale** (no stock; used in Direct Trade). Supplier balance (payable) increases; optional Pay now creates transactions and updates cash/bank.

**Operations:**

- Create purchase (vehicle / warehouse / direct_sale; single weight or trucks; rent; Pay now or Credit)
- Update purchase (edit and save)
- Delete purchase (with reason; reverses supplier balance, stock, transactions, payables)
- List purchases (with filters: supplier, category, date, search)
- View purchase detail / bill
- Record payment against purchase (Pay now at create time or later)
- Inline: Add item, Add vehicle (create new item/vehicle from form)

**Test scenarios:**

| ID | Scenario | Steps | Expected result |
|----|----------|--------|------------------|
| P-C1 | Create purchase to warehouse | 1. Go to Purchases. 2. Add purchase: destination Warehouse, warehouse "Main", supplier, item, weight, amount. 3. Save. | Purchase saved; warehouse stock for item increases; supplier balance increases (payable). |
| P-C2 | Create purchase with trucks (vehicle destination) | 1. Add purchase: destination Vehicle, add trucks (vehicle number, weight, rent). 2. Save. | Purchase saved; vehicle-wise stock appears in Stock for each truck; supplier balance increases. |
| P-C3 | Create purchase with Pay now (cash) | 1. Add purchase; set payment Pay now, cash. 2. Save. | Purchase saved; cash balance decreases; supplier payable reduced by payment amount; transaction created. |
| P-U1 | Update purchase | 1. Open existing purchase for edit. 2. Change weight/amount. 3. Save. | Purchase updated; supplier balance adjusted (old reversed, new applied); stock adjusted if destination is vehicle/warehouse. |
| P-D1 | Delete purchase | 1. Delete a purchase; enter reason. 2. Confirm. | Purchase removed; supplier balance reversed; stock reversed; related transactions/payables handled. |
| P-L1 | List and filter | 1. Apply supplier filter, date filter, search. | List shows only matching purchases; totals consistent. |
| P-V1 | View bill | 1. Open a purchase and view/print bill. | Bill shows company info, supplier, items, trucks, amounts, reference. |

---

### 2.2 Sales

**Overview:** Sales record selling scrap to customers. Source can be **vehicle** (truck-wise; deduct from truck) or **warehouse** (weight-wise; deduct from warehouse). Customer balance (receivable) increases; Pay now updates cash/bank and creates transactions.

**Operations:**

- Create sale (item, weight, customer, vehicle(s) or warehouse source; rent; Pay now or Credit)
- Delete sale (reverses customer balance, stock, receivables, transactions)
- List sales (filters: customer, date, search)
- View sale detail

**Test scenarios:**

| ID | Scenario | Steps | Expected result |
|----|----------|--------|------------------|
| S-C1 | Create sale from warehouse (weight-wise) | 1. Go to Sales. 2. Add sale: source Warehouse, warehouse "Main", customer, item, weight. 3. Save. | Sale saved; warehouse stock for item decreases; customer balance increases (receivable). |
| S-C2 | Create sale from vehicle (truck-wise) | 1. Add sale: source Vehicle, select truck(s), item, weight. 2. Save. | Sale saved; vehicle stock for that truck decreases; customer balance increases. |
| S-C3 | Create sale with Pay now (bank) | 1. Add sale; Pay now, select bank account. 2. Save. | Sale saved; bank balance increases; customer receivable reduced; transaction created. |
| S-D1 | Delete sale | 1. Delete a sale; confirm. | Sale removed; customer balance reversed; stock restored; receivables/transactions cleaned. |
| S-L1 | List and filter | 1. Apply customer filter, date filter. | List shows only matching sales. |
| S-V1 | View sale detail | 1. Open a sale. | Detail shows customer, items, vehicles, amounts, payment info. |

---

### 2.3 POS

**Overview:** POS is the point-of-sale flow embedded in Sales. It supports **truck-wise** (source = vehicle) and **weight-wise** (source = warehouse) sales. User can add items/trucks to cart, set payment (Pay now / Credit), then complete sale. Editing an existing sale and balance settlement are also supported.

**Operations:**

- Add sale (truck-wise or weight-wise; cart; payment; balance settlement)
- Update sale (edit existing sale and save)
- Balance settlement (receive payment from customer against receivable)

**Test scenarios:**

| ID | Scenario | Steps | Expected result |
|----|----------|--------|------------------|
| POS-C1 | Complete truck-wise sale | 1. Open Sales, POS. 2. Select truck-wise; add vehicle, item, weight. 3. Set customer, payment. 4. Complete. | Sale created with source=vehicle; vehicle stock deducted; customer balance updated. |
| POS-C2 | Complete weight-wise sale | 1. Select weight-wise; select warehouse "Main", item, weight. 2. Complete. | Sale created with source=warehouse; warehouse stock deducted. |
| POS-C3 | Sale with balance settlement (Pay now) | 1. In POS summary, set receiving account (cash/bank), amount. 2. Complete. | Cash/bank increases; customer balance decreases by settlement amount; transaction created. |
| POS-U1 | Update existing sale | 1. Open POS in edit mode for a sale. 2. Change items/weight/customer. 3. Save. | Sale updated; old customer/stock reversed; new customer/stock applied. |
| POS-V1 | Truck-wise validates vehicle stock | 1. Try to sell more than available on a vehicle. | Validation error or clear message; sale not completed until qty ≤ vehicle stock. |

---

### 2.4 Direct Trade

**Overview:** Direct trade is purchase and sale in one step: same truck, same time; no stock is added or deducted. Backend creates a purchase with `destination=direct_sale` and a sale with `skipStockUpdate`; both are linked in `trades`. Supplier and customer balances are updated; no inventory_lots change.

**Operations:**

- Create trade (supplier, customer, trucks, purchase/sale rates, payment scenarios)
- List trade records
- View trade bills (purchase + sale)
- Rollback (delete linked purchase and sale)

**Test scenarios:**

| ID | Scenario | Steps | Expected result |
|----|----------|--------|------------------|
| DT-C1 | Create direct trade | 1. Go to Direct Trade. 2. Fill supplier, customer, trucks, purchase/sale rates, payment options. 3. Submit. | Trade created; one purchase (destination=direct_sale) and one sale (skipStockUpdate); trade record links both; supplier balance increases (payable); customer balance increases (receivable); no stock change. |
| DT-L1 | List trade records | 1. Open Direct Trade, view records. | List shows all trades with reference, date, net amount, linked purchase/sale. |
| DT-V1 | View trade bills | 1. Open a trade; view bills. | Purchase bill and sale bill display correctly with company info. |
| DT-D1 | Rollback trade | 1. Delete/cancel a trade (delete purchase + sale). | Purchase and sale deleted; supplier and customer balances reversed; no orphan records. |

---

### 2.5 Stock

**Overview:** Stock shows inventory by **vehicle** and by **warehouse** (e.g. Main). Vehicle stock = purchases (destination=vehicle) − sales (source=vehicle) − offloads. Warehouse stock comes from `inventory_lots` (and offloads). User can **offload** from vehicle to warehouse (vehicle qty decreases, warehouse qty increases). Inline add/update item is supported.

**Operations:**

- View stock by vehicle (per truck)
- View stock by warehouse
- Offload to warehouse (select vehicle, item, quantity, warehouse)
- Add item (inline)
- Update item (inline)

**Test scenarios:**

| ID | Scenario | Steps | Expected result |
|----|----------|--------|------------------|
| ST-V1 | View vehicle-wise stock | 1. Go to Stock. 2. View by vehicle. | Each vehicle shows items and quantities; matches purchases (vehicle) − sales (vehicle) − offloads. |
| ST-V2 | View warehouse stock | 1. View by warehouse (e.g. Main). | Warehouse shows items and quantities from inventory_lots / getWarehouseStockFromLots. |
| ST-O1 | Offload to warehouse | 1. Select vehicle, add offload rows (item, quantity). 2. Set warehouse "Main". 3. Submit. | stock_offloads rows created; warehouse lot increased; vehicle stock derivation shows reduced qty for that truck. |
| ST-I1 | Add item from Stock | 1. Use inline add item (name, etc.). 2. Save. | New item in scrap_items; available in dropdowns. |
| ST-I2 | Update item from Stock | 1. Edit item (name/category). 2. Save. | Item updated in scrap_items. |

---

### 2.6 Items

**Overview:** Items (scrap items) are the products traded. They have name, category, and aggregate weight/value. Purchases and sales reference items; stock is computed per item (and per location in Stock module).

**Operations:**

- List items (with optional filters from purchases/sales context)
- Add item
- Update item (name, category, etc.)

**Test scenarios:**

| ID | Scenario | Steps | Expected result |
|----|----------|--------|------------------|
| I-L1 | List items | 1. Go to Items. | All scrap items listed; weight/value shown. |
| I-C1 | Add item | 1. Add new item (name, category). 2. Save. | Item created; appears in Purchases/Sales/Stock dropdowns. |
| I-U1 | Update item | 1. Edit item name or category. 2. Save. | Item updated everywhere it is referenced. |

---

### 2.7 Vehicle Tracking

**Overview:** Vehicle Tracking shows each vehicle and its linked purchases/sales (and optionally rent payment status). It is read-only: aggregates data from vehicles, purchases, sales, and payables/receivables.

**Operations:**

- View vehicles list
- View per-vehicle: linked purchases, sales, rent status
- Expand/collapse vehicle detail

**Test scenarios:**

| ID | Scenario | Steps | Expected result |
|----|----------|--------|------------------|
| VT-V1 | View vehicle list | 1. Go to Vehicle Tracking. | All vehicles listed. |
| VT-V2 | View vehicle detail | 1. Expand a vehicle. | Shows related purchases, sales, rent payer, payment status (e.g. on bill, paid). |
| VT-F1 | Search/filter | 1. Use search if available. | List filters by vehicle number or similar. |

---

### 2.8 Reports (Trading)

**Overview:** Trading reports are Purchases Report, Sales Report, and Inventory Report under Reports. They filter and display data from the same APIs (getPurchases, getSales, getItems / stock); no write operations.

**Operations:**

- View Purchases Report (date range, filters; totals and list)
- View Sales Report (date range, filters; totals and list)
- View Inventory Report (stock items, value, weight)
- Export/print (if implemented)

**Test scenarios:**

| ID | Scenario | Steps | Expected result |
|----|----------|--------|------------------|
| R-P1 | Purchases report | 1. Go to Reports; select Purchases. 2. Set date range. | Total purchases and list match filtered getPurchases data. |
| R-S1 | Sales report | 1. Select Sales report; set date range. | Total sales and list match filtered getSales data. |
| R-I1 | Inventory report | 1. Select Inventory report. | Items with stock value/weight; matches current stock data. |

---

## 3. Operations Summary (Quick Reference)

| Module | Operations | Main API / side effects |
|--------|------------|-------------------------|
| **Purchases** | Add, Update, Delete, List, View bill, Payments (Pay now / Credit), Inline add item/vehicle | `addPurchase`, `updatePurchase`, `deletePurchase`, `getPurchases`, `getPurchase`; supplier balance, payables, transactions, bank/cash |
| **Sales** | Add, Delete, List, View detail | `addSale`, `deleteSale`, `getSales`, `getSale`; customer balance, receivables, cash/bank |
| **POS** | Add sale (truck-wise / weight-wise), Update sale, Balance settlement | Same as Sales + source validation (vehicle vs warehouse) |
| **Direct Trade** | Create trade, List records, View bills, Rollback (delete purchase + sale) | `addTrade` (calls `addPurchase` + `addSale` with direct_sale/skipStockUpdate), `getTrades`; no stock change |
| **Stock** | View by vehicle, View by warehouse, Offload to warehouse, Add item, Update item | `getPurchases`, `getSales`, `getOffloads`, `getWarehouseStockFromLots`, `addOffload`, `addItem`, `updateItem` |
| **Items** | List, Add, Update (name/category) | `getItems`, `addItem`, `updateItem` |
| **Vehicle Tracking** | View vehicles and linked purchases/sales, rent status | Read-only: `getVehicles`, `getPurchases`, `getSales`, `getPayablesReceivables` |
| **Reports (trading)** | Purchases report, Sales report, Inventory report | Filters and display only; data from same APIs |

---

## 4. Cross-Cutting Test Themes

- **Supplier/Customer balances:** After any purchase, sale, or direct trade, supplier payable and customer receivable (and balances) match expectations. After Pay now or record payment, balances and cash/bank are consistent.
- **Stock consistency:** Vehicle stock = purchases (vehicle) − sales (vehicle) − offloads. Warehouse stock = inventory_lots (and offloads). After offload, vehicle qty decreases and warehouse qty increases (same item). Aggregate scrap_items weight aligns with location totals where used.
- **Payment flows:** Pay now (cash/bank) vs Credit; rent payer (you / customer / supplier / pay_from_customer / pay_from_supplier) — verify correct balance and transaction creation for each.
- **Direct trade:** Single `addTrade` creates one purchase (destination=direct_sale) and one sale (skipStockUpdate); no inventory_lots change; trade record links purchase_id and sale_id; supplier and customer balances updated.

Design reference: [STOCK_AND_SALE_DESIGN.md](STOCK_AND_SALE_DESIGN.md).

---

## 5. Future Automation

This report can drive automated E2E tests (e.g. Playwright):

- **Structure:** One `describe` per module (Purchases, Sales, POS, Direct Trade, Stock, Items, Vehicle Tracking, Reports); each scenario above becomes a `test()` with steps and assertions.
- **Environment:** The app is Electron; run tests against the rendered window or a packaged test build. Use IPC or window exposure for test hooks if needed.
- **Data:** Use a dedicated test database or seed data so scenarios (e.g. “create purchase to warehouse”, “offload to warehouse”) run in a known state and can assert on balances and stock.
