/**
 * Seeds demo data across all business tables (5–10 entries each).
 * Top-ups missing records on every run until targets are met.
 */

const TARGETS = {
  categories: 8,
  scrap_items: 10,
  customers: 10,
  suppliers: 8,
  employees: 8,
  vehicles: 8,
  bank_accounts: 6,
  purchases: 10,
  sales: 10,
  trades: 5,
  expenses: 10,
  cash_movements: 10,
  transactions: 10,
  stock_offloads: 5,
  salary_increments: 8,
  salary_payments: 8,
  balance_change_history: 10,
  manual_payables: 8,
  manual_payments: 8,
};

function daysAgo(n) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString().split('T')[0];
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function countTable(db, table) {
  return new Promise((resolve, reject) => {
    db.db.get(`SELECT COUNT(*) as c FROM ${table}`, (err, row) => {
      if (err) reject(err);
      else resolve(row ? row.c : 0);
    });
  });
}

async function needsSeed(db) {
  const checks = await Promise.all([
    countTable(db, 'purchases'),
    countTable(db, 'sales'),
    countTable(db, 'customers'),
    countTable(db, 'scrap_items'),
    countTable(db, 'purchase_payments'),
    countTable(db, 'sale_payments'),
  ]);
  const mins = [TARGETS.purchases, TARGETS.sales, TARGETS.customers, TARGETS.scrap_items, 5, 5];
  return checks.some((c, i) => c < mins[i]);
}

async function refExists(db, table, col, value) {
  return new Promise((resolve, reject) => {
    db.db.get(`SELECT id FROM ${table} WHERE ${col} = ? LIMIT 1`, [value], (err, row) => {
      if (err) reject(err);
      else resolve(!!row);
    });
  });
}

async function findByName(db, table, name, nameCol = 'name') {
  const rows = await db.getAll(table);
  return rows.find((r) => (r[nameCol] || '').toLowerCase() === name.toLowerCase());
}

async function getOrCreateCategory(db, name, desc) {
  await db.run('INSERT OR IGNORE INTO categories (name, description) VALUES (?, ?)', [name, desc]);
  return (await db.query('categories', { name }))[0]?.id;
}

async function getOrCreateItem(db, data) {
  const found = await findByName(db, 'scrap_items', data.name);
  if (found) return found.id;
  return db.addItem(data);
}

async function getOrCreateBankAccount(db, data) {
  const found = await findByName(db, 'bank_accounts', data.name, 'account_name');
  if (found) return found.id;
  return db.addBankAccount(data);
}

async function getOrCreateCustomer(db, data) {
  const found = await findByName(db, 'customers', data.name);
  if (found) return found.id;
  return db.addCustomer(data);
}

async function getOrCreateSupplier(db, data) {
  const found = await findByName(db, 'suppliers', data.name);
  if (found) return found.id;
  return db.addSupplier(data);
}

async function getOrCreateEmployee(db, data) {
  const found = await findByName(db, 'employees', data.name);
  if (found) return found.id;
  return db.addEmployee(data);
}

async function getOrCreateVehicle(db, data) {
  const rows = await db.getAll('vehicles');
  const found = rows.find((r) => (r.plate_number || '').toUpperCase() === data.plate_number.toUpperCase());
  if (found) return found.id;
  return db.addVehicle(data);
}

// ─── Static demo datasets ───────────────────────────────────────────────────

const DEMO_CATEGORIES = [
  ['Copper', 'Copper wire and tubing'],
  ['Iron', 'Iron and steel scrap'],
  ['Aluminum', 'Aluminum cans and sheets'],
  ['Brass', 'Brass fittings and scrap'],
  ['Steel', 'Structural steel scrap'],
  ['Lead', 'Lead batteries and scrap'],
  ['Zinc', 'Zinc coated materials'],
  ['Plastic', 'Recyclable plastic scrap'],
];

const DEMO_ITEMS = [
  { name: 'Copper Wire', cat: 'Copper', price: 850, desc: 'Clean copper wire scrap' },
  { name: 'Iron Scrap', cat: 'Iron', price: 45, desc: 'Mixed iron scrap' },
  { name: 'Aluminum Cans', cat: 'Aluminum', price: 120, desc: 'Crushed aluminum cans' },
  { name: 'Brass Fittings', cat: 'Brass', price: 650, desc: 'Brass pipe fittings' },
  { name: 'Steel Beams', cat: 'Steel', price: 55, desc: 'Structural steel beams' },
  { name: 'Lead Batteries', cat: 'Lead', price: 95, desc: 'Used lead-acid batteries' },
  { name: 'Zinc Sheets', cat: 'Zinc', price: 180, desc: 'Galvanized zinc sheets' },
  { name: 'Mixed Plastic', cat: 'Plastic', price: 35, desc: 'Sorted plastic scrap' },
  { name: 'Copper Tubing', cat: 'Copper', price: 920, desc: 'Clean copper tubing' },
  { name: 'Cast Iron', cat: 'Iron', price: 38, desc: 'Cast iron scrap pieces' },
];

const DEMO_CUSTOMERS = [
  { name: 'Ali Traders', phone: '0300-1112233', email: 'ali@traders.demo', address: 'Karachi', balanceType: 'nil' },
  { name: 'Karachi Metals Co.', phone: '0321-4445566', email: 'sales@karachimetals.demo', address: 'SITE Area, Karachi', balanceType: 'receivable', openingBalance: 15000 },
  { name: 'Punjab Recyclers', phone: '0333-7778899', address: 'Faisalabad', balanceType: 'nil' },
  { name: 'Islamabad Scrap Hub', phone: '051-2345678', email: 'hub@isb.demo', address: 'I-9 Industrial, Islamabad', balanceType: 'nil' },
  { name: 'Sindh Metal Works', phone: '021-3456789', address: 'Karachi Port', balanceType: 'receivable', openingBalance: 22000 },
  { name: 'Green Earth Recycling', phone: '0301-2223344', email: 'green@earth.demo', address: 'Lahore', balanceType: 'nil' },
  { name: 'Rawalpindi Traders', phone: '0333-5556677', address: 'Rawalpindi', balanceType: 'payable', openingBalance: 8000 },
  { name: 'Balochistan Metals', phone: '081-2345678', address: 'Quetta', balanceType: 'nil' },
  { name: 'Hyderabad Scrap Co.', phone: '022-4567890', address: 'Hyderabad', balanceType: 'receivable', openingBalance: 12000 },
  { name: 'Peshawar Iron Dealers', phone: '091-5678901', address: 'Peshawar', balanceType: 'nil' },
];

const DEMO_SUPPLIERS = [
  { name: 'Lahore Scrap Yard', phone: '042-1234567', address: 'Bund Road, Lahore', balanceType: 'nil' },
  { name: 'Multan Collectors', phone: '061-9876543', address: 'Multan Industrial Estate', balanceType: 'payable', openingBalance: 25000 },
  { name: 'Gujranwala Scrap Depot', phone: '055-1112233', address: 'G.T. Road, Gujranwala', balanceType: 'nil' },
  { name: 'Faisalabad Metal Yard', phone: '041-2223344', address: 'Faisalabad', balanceType: 'nil' },
  { name: 'Sialkot Collectors', phone: '052-3334455', address: 'Sialkot', balanceType: 'payable', openingBalance: 18000 },
  { name: 'Sukkur Scrap Market', phone: '071-4445566', address: 'Sukkur', balanceType: 'nil' },
  { name: 'Mardan Iron Suppliers', phone: '0937-5556677', address: 'Mardan', balanceType: 'nil' },
  { name: 'Abbottabad Scrap Co.', phone: '0992-6667788', address: 'Abbottabad', balanceType: 'receivable', openingBalance: 5000 },
];

const DEMO_EMPLOYEES = [
  { name: 'Ahmed Khan', phone: '0300-5551234', position: 'Loader', salary: 35000, hireDate: '2024-01-15' },
  { name: 'Hassan Ali', phone: '0321-5555678', position: 'Driver', salary: 40000, hireDate: '2023-06-01' },
  { name: 'Bilal Ahmed', phone: '0300-9998877', position: 'Driver', salary: 38000, hireDate: '2023-09-10' },
  { name: 'Usman Malik', phone: '0333-1112233', position: 'Weighbridge Operator', salary: 32000, hireDate: '2024-03-01' },
  { name: 'Imran Shah', phone: '0345-2223344', position: 'Accountant', salary: 55000, hireDate: '2022-11-15' },
  { name: 'Tariq Mehmood', phone: '0301-3334455', position: 'Supervisor', salary: 45000, hireDate: '2023-02-20' },
  { name: 'Faisal Raza', phone: '0322-4445566', position: 'Loader', salary: 33000, hireDate: '2024-06-01' },
  { name: 'Kamran Hussain', phone: '0331-5556677', position: 'Security Guard', salary: 28000, hireDate: '2023-12-01' },
];

const DEMO_VEHICLES = [
  { plate_number: 'LEA-1234', make: 'Hino', model: 'Dutro', year: 2019, driver_name: 'Hassan Ali', driver_phone: '0321-5555678' },
  { plate_number: 'LEA-5678', make: 'Isuzu', model: 'NQR', year: 2020, driver_name: 'Bilal Ahmed', driver_phone: '0300-9998877' },
  { plate_number: 'LEA-9012', make: 'Mazda', model: 'Titan', year: 2018, driver_name: 'Tariq Mehmood', driver_phone: '0301-3334455' },
  { plate_number: 'KHI-3456', make: 'Hino', model: '300', year: 2021, driver_name: 'Hassan Ali', driver_phone: '0321-5555678' },
  { plate_number: 'KHI-7890', make: 'Isuzu', model: 'FVR', year: 2017, driver_name: 'Bilal Ahmed', driver_phone: '0300-9998877' },
  { plate_number: 'ISB-1122', make: 'Suzuki', model: 'Carry', year: 2022, driver_name: 'Faisal Raza', driver_phone: '0322-4445566' },
  { plate_number: 'FSD-3344', make: 'Mitsubishi', model: 'Canter', year: 2019, driver_name: 'Ahmed Khan', driver_phone: '0300-5551234' },
  { plate_number: 'MUL-5566', make: 'Hino', model: 'Ranger', year: 2020, driver_name: 'Kamran Hussain', driver_phone: '0331-5556677' },
];

const DEMO_BANK_ACCOUNTS = [
  { name: 'Main Cash', accountType: 'cash', openingBalance: 500000 },
  { name: 'Petty Cash', accountType: 'cash', openingBalance: 50000 },
  { name: 'HBL Business Account', accountType: 'bank', bankName: 'HBL', accountNumber: '1234567890123', openingBalance: 250000 },
  { name: 'UBL Current Account', accountType: 'bank', bankName: 'UBL', accountNumber: '9876543210987', openingBalance: 180000 },
  { name: 'MCB Savings', accountType: 'bank', bankName: 'MCB', accountNumber: '5555666677778', openingBalance: 120000 },
  { name: 'Allied Bank Account', accountType: 'bank', bankName: 'Allied Bank', accountNumber: '1111222233334', openingBalance: 95000 },
];

const DEMO_EXPENSES = [
  { ref: 'EXP-DEMO-001', days: 5, category: 'Office Supplies', desc: 'Stationery and printing', amount: 2500, method: 'cash', status: 'paid' },
  { ref: 'EXP-DEMO-002', days: 10, category: 'Transportation', desc: 'Fuel for delivery vehicles', amount: 8500, method: 'bank', status: 'paid' },
  { ref: 'EXP-DEMO-003', days: 2, category: 'Maintenance', desc: 'Vehicle maintenance — LEA-1234', amount: 12000, method: 'cash', status: 'pending' },
  { ref: 'EXP-DEMO-004', days: 15, category: 'Utilities', desc: 'Electricity bill — warehouse', amount: 18500, method: 'bank', status: 'paid' },
  { ref: 'EXP-DEMO-005', days: 20, category: 'Rent', desc: 'Warehouse rent — June', amount: 75000, method: 'bank', status: 'paid' },
  { ref: 'EXP-DEMO-006', days: 8, category: 'Insurance', desc: 'Vehicle insurance renewal', amount: 22000, method: 'bank', status: 'paid' },
  { ref: 'EXP-DEMO-007', days: 25, category: 'Marketing', desc: 'Business cards and flyers', amount: 4500, method: 'cash', status: 'paid' },
  { ref: 'EXP-DEMO-008', days: 12, category: 'Equipment', desc: 'Weighbridge calibration', amount: 15000, method: 'bank', status: 'paid' },
  { ref: 'EXP-DEMO-009', days: 3, category: 'Legal', desc: 'Trade license renewal', amount: 8000, method: 'cash', status: 'pending' },
  { ref: 'EXP-DEMO-010', days: 18, category: 'Software', desc: 'Accounting software subscription', amount: 6000, method: 'bank', status: 'paid' },
];

const DEMO_CASH_MOVEMENTS = [
  { type: 'Income', category: 'Sales', amount: 100000, desc: 'Partial payment from Ali Traders', days: 7, ref: 'CM-DEMO-001', method: 'cash', acct: 0 },
  { type: 'Transfer In', category: 'Bank Transfer', amount: 50000, desc: 'Bank deposit from cash', days: 14, ref: 'CM-DEMO-002', method: 'bank', acct: 2 },
  { type: 'Transfer Out', category: 'Cash Withdrawal', amount: 15000, desc: 'Petty cash withdrawal', days: 7, ref: 'CM-DEMO-003', method: 'cash', acct: 0 },
  { type: 'Income', category: 'Commission', amount: 8500, desc: 'Brokerage commission received', days: 11, ref: 'CM-DEMO-004', method: 'cash', acct: 0 },
  { type: 'Transfer In', category: 'Cash Deposit', amount: 75000, desc: 'Daily cash deposit', days: 9, ref: 'CM-DEMO-005', method: 'bank', acct: 2 },
  { type: 'Transfer Out', category: 'Bank Transfer', amount: 30000, desc: 'Supplier payment via bank', days: 6, ref: 'CM-DEMO-006', method: 'bank', acct: 2 },
  { type: 'Income', category: 'Other Income', amount: 5000, desc: 'Scrap container rental income', days: 20, ref: 'CM-DEMO-007', method: 'cash', acct: 1 },
  { type: 'Transfer Out', category: 'Loan Repayment', amount: 25000, desc: 'Monthly loan installment', days: 22, ref: 'CM-DEMO-008', method: 'bank', acct: 3 },
  { type: 'Adjustment', category: 'Correction', amount: 1200, desc: 'Cash count adjustment', days: 4, ref: 'CM-DEMO-009', method: 'cash', acct: 0 },
  { type: 'Transfer In', category: 'Investment', amount: 100000, desc: 'Owner capital injection', days: 30, ref: 'CM-DEMO-010', method: 'bank', acct: 2 },
];

async function seedDemoData(db) {
  try {
    if (!(await needsSeed(db))) {
      console.log('ℹ️ Demo data complete — all tables meet minimum targets');
      return false;
    }

    console.log('🌱 Seeding / topping up demo data (5–10 entries per table)...');
    const d30 = daysAgo(30);
    const today = daysAgo(0);
    const monthStart = today.slice(0, 8) + '01';

    await db.run(`CREATE TABLE IF NOT EXISTS salary_payments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      employee_id INTEGER NOT NULL REFERENCES employees(id),
      payment_date DATE NOT NULL,
      amount REAL NOT NULL,
      salary_period_start DATE,
      salary_period_end DATE,
      notes TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    await db.run(
      `UPDATE company_settings SET name = ?, address = ?, phone = ?, email = ?, website = ?, cashbook_opening_balance = ? WHERE id = 1`,
      ['MH Traders (Demo)', '123 Industrial Area, Lahore, Pakistan', '+92-300-1234567', 'info@mhtraders.demo', 'www.mhtraders.demo', 500000]
    ).catch(() =>
      db.run(
        `INSERT INTO company_settings (name, address, phone, email, website, cashbook_opening_balance, currency) VALUES (?, ?, ?, ?, ?, ?, 'PKR')`,
        ['MH Traders (Demo)', '123 Industrial Area, Lahore, Pakistan', '+92-300-1234567', 'info@mhtraders.demo', 'www.mhtraders.demo', 500000]
      )
    );

    // Categories
    const categoryIds = {};
    for (const [name, desc] of DEMO_CATEGORIES) {
      categoryIds[name] = await getOrCreateCategory(db, name, desc);
    }

    // Items
    const itemIds = {};
    for (const item of DEMO_ITEMS) {
      itemIds[item.name] = await getOrCreateItem(db, {
        name: item.name,
        category_id: categoryIds[item.cat],
        weight: 0,
        unit: 'kg',
        unit_price: item.price,
        description: item.desc,
      });
    }
    const itemNames = DEMO_ITEMS.map((i) => i.name);
    const getItemId = (i) => itemIds[itemNames[i % itemNames.length]];

    // Bank accounts
    const accountIds = [];
    for (const acct of DEMO_BANK_ACCOUNTS) {
      accountIds.push(await getOrCreateBankAccount(db, { ...acct, openingBalanceDate: d30 }));
    }
    const cashId = accountIds[0];
    const bankId = accountIds[2];

    // Customers
    const customerIds = [];
    for (const c of DEMO_CUSTOMERS) {
      customerIds.push(
        await getOrCreateCustomer(db, {
          ...c,
          type: 'customer',
          openingBalanceDate: c.openingBalance ? d30 : undefined,
        })
      );
    }

    // Suppliers
    const supplierIds = [];
    for (const s of DEMO_SUPPLIERS) {
      supplierIds.push(
        await getOrCreateSupplier(db, {
          ...s,
          openingBalanceDate: s.openingBalance ? d30 : undefined,
        })
      );
    }

    // Employees
    const employeeIds = [];
    for (const e of DEMO_EMPLOYEES) {
      employeeIds.push(await getOrCreateEmployee(db, { ...e, balanceType: 'nil' }));
    }

    // Vehicles
    const vehiclePlates = [];
    for (const v of DEMO_VEHICLES) {
      await getOrCreateVehicle(db, v);
      vehiclePlates.push(v.plate_number);
    }

    // Purchases (top up to TARGETS.purchases)
    const purchaseCount = await countTable(db, 'purchases');
    const purchaseTemplates = [
      { item: 'Copper Wire', weight: 500, price: 800, rent: 5000, dest: 'vehicle', pay: 'credit', days: 14 },
      { item: 'Iron Scrap', weight: 1000, price: 42, rent: 3000, dest: 'warehouse', pay: 'partial', payAmt: 20000, days: 7 },
      { item: 'Aluminum Cans', weight: 800, price: 110, rent: 2500, dest: 'warehouse', pay: 'credit', days: 12 },
      { item: 'Brass Fittings', weight: 300, price: 620, rent: 2000, dest: 'warehouse', pay: 'cash', payAmt: 188600, days: 9 },
      { item: 'Steel Beams', weight: 2000, price: 50, rent: 8000, dest: 'vehicle', pay: 'credit', days: 18 },
      { item: 'Lead Batteries', weight: 400, price: 90, rent: 1500, dest: 'warehouse', pay: 'partial', payAmt: 15000, days: 6 },
      { item: 'Zinc Sheets', weight: 600, price: 170, rent: 2200, dest: 'warehouse', pay: 'credit', days: 21 },
      { item: 'Mixed Plastic', weight: 1500, price: 32, rent: 3500, dest: 'warehouse', pay: 'credit', days: 16 },
      { item: 'Copper Tubing', weight: 350, price: 900, rent: 1800, dest: 'vehicle', pay: 'partial', payAmt: 100000, days: 11 },
      { item: 'Cast Iron', weight: 1200, price: 36, rent: 4000, dest: 'warehouse', pay: 'credit', days: 24 },
    ];

    for (let i = purchaseCount; i < TARGETS.purchases; i++) {
      const t = purchaseTemplates[i];
      const ref = `PUR-DEMO-${String(i + 1).padStart(3, '0')}`;
      if (await refExists(db, 'purchases', 'reference_no', ref)) continue;

      const itemId = itemIds[t.item];
      const supplierId = supplierIds[i % supplierIds.length];
      const supplier = DEMO_SUPPLIERS[i % DEMO_SUPPLIERS.length];
      const plate = vehiclePlates[i % vehiclePlates.length];
      const itemsTotal = t.weight * t.price;
      const total = itemsTotal + t.rent;
      const payAmt = t.pay === 'cash' ? total : (t.payAmt || 0);

      try {
        await db.addPurchase({
          reference_no: ref,
          supplierId,
          supplierName: supplier.name,
          itemName: t.item,
          selectedItemId: itemId,
          isNewItem: false,
          date: daysAgo(t.days),
          weight: t.weight,
          unit: 'kg',
          unitPrice: t.price,
          totalAmount: total,
          vehicleRent: t.rent,
          paymentType: t.pay,
          paymentAmount: payAmt,
          paymentAccountId: payAmt > 0 ? cashId : undefined,
          destination: t.dest,
          warehouseName: 'Main',
          rentPayer: 'owner',
          trucks: [{ vehicleNumber: plate, weight: t.weight, vehicleRent: t.rent }],
        });
      } catch (e) {
        console.warn(`Purchase ${ref} skipped:`, e.message);
      }
      await sleep(250);
    }

    // Offload first vehicle purchase to warehouse for sales stock
    const offloadCount = await countTable(db, 'stock_offloads');
    const offloadTemplates = [
      { plate: 'LEA-1234', items: [{ name: 'Copper Wire', qty: 300 }], days: 14 },
      { plate: 'LEA-9012', items: [{ name: 'Steel Beams', qty: 500 }], days: 17 },
      { plate: 'KHI-3456', items: [{ name: 'Iron Scrap', qty: 400 }, { name: 'Cast Iron', qty: 200 }], days: 20 },
      { plate: 'FSD-3344', items: [{ name: 'Aluminum Cans', qty: 300 }], days: 11 },
      { plate: 'MUL-5566', items: [{ name: 'Copper Tubing', qty: 200 }], days: 10 },
    ];
    for (let i = offloadCount; i < TARGETS.stock_offloads; i++) {
      const t = offloadTemplates[i];
      try {
        await db.addOffload({
          vehicleNumber: t.plate,
          warehouseName: 'Main',
          offloadDate: daysAgo(t.days),
          items: t.items.map((it) => ({ itemName: it.name, quantity: it.qty })),
        });
      } catch (e) {
        console.warn(`Offload ${i + 1} skipped:`, e.message);
      }
      await sleep(150);
    }

    // Sales (top up to TARGETS.sales)
    const saleCount = await countTable(db, 'sales');
    const saleTemplates = [
      { item: 'Copper Wire', weight: 100, price: 900, rent: 3000, pay: 'partial', payAmt: 50000, days: 7, source: 'warehouse' },
      { item: 'Iron Scrap', weight: 150, price: 55, rent: 2000, pay: 'credit', days: 7, source: 'warehouse' },
      { item: 'Aluminum Cans', weight: 200, price: 135, rent: 2500, pay: 'credit', days: 10, source: 'warehouse' },
      { item: 'Brass Fittings', weight: 80, price: 720, rent: 1500, pay: 'partial', payAmt: 30000, days: 8, source: 'warehouse' },
      { item: 'Steel Beams', weight: 200, price: 62, rent: 5000, pay: 'credit', days: 15, source: 'vehicle' },
      { item: 'Lead Batteries', weight: 100, price: 110, rent: 1200, pay: 'cash', payAmt: 12200, days: 5, source: 'warehouse' },
      { item: 'Zinc Sheets', weight: 120, price: 200, rent: 1800, pay: 'credit', days: 13, source: 'warehouse' },
      { item: 'Mixed Plastic', weight: 300, price: 42, rent: 2800, pay: 'partial', payAmt: 10000, days: 9, source: 'warehouse' },
      { item: 'Copper Tubing', weight: 80, price: 980, rent: 1000, pay: 'credit', days: 6, source: 'warehouse' },
      { item: 'Cast Iron', weight: 200, price: 48, rent: 3500, pay: 'credit', days: 19, source: 'warehouse' },
    ];

    for (let i = saleCount; i < TARGETS.sales; i++) {
      const t = saleTemplates[i];
      const ref = `SALE-DEMO-${String(i + 1).padStart(3, '0')}`;
      if (await refExists(db, 'sales', 'reference_no', ref)) continue;

      const itemId = itemIds[t.item];
      const customerId = customerIds[i % customerIds.length];
      const customer = DEMO_CUSTOMERS[i % DEMO_CUSTOMERS.length];
      const plate = vehiclePlates[(i + 2) % vehiclePlates.length];
      const itemsTotal = t.weight * t.price;
      const total = itemsTotal + t.rent;

      try {
        await db.addSale({
          reference_no: ref,
          customerId,
          customerName: customer.name,
          itemName: t.item,
          itemId,
          date: daysAgo(t.days),
          weight: t.weight,
          unit: 'kg',
          unitPrice: t.price,
          totalAmount: total,
          vehicleRent: t.rent,
          paymentType: t.pay,
          paymentAmount: t.payAmt || (t.pay === 'cash' ? total : 0),
          paymentAccountId: (t.payAmt || t.pay === 'cash') ? cashId : undefined,
          source: t.source || 'warehouse',
          warehouseName: 'Main',
          rentPayer: 'owner',
          trucks: [{ vehicleNumber: plate, weight: t.weight, vehicleRent: t.rent }],
        });
      } catch (e) {
        console.warn(`Sale ${ref} skipped:`, e.message);
      }
      await sleep(250);
    }

    // Direct trades (top up to TARGETS.trades)
    const tradeCount = await countTable(db, 'trades');
    const tradePairs = [
      { item: 'Iron Scrap', weight: 200, buy: 40, sell: 52, rent: 2000, days: 7 },
      { item: 'Aluminum Cans', weight: 300, buy: 105, sell: 130, rent: 1800, days: 11 },
      { item: 'Mixed Plastic', weight: 500, buy: 30, sell: 40, rent: 2200, days: 14 },
      { item: 'Cast Iron', weight: 400, buy: 35, sell: 47, rent: 2500, days: 16 },
      { item: 'Zinc Sheets', weight: 150, buy: 165, sell: 195, rent: 1200, days: 9 },
    ];
    for (let i = tradeCount; i < TARGETS.trades; i++) {
      const t = tradePairs[i];
      const ref = `TRADE-DEMO-${String(i + 1).padStart(3, '0')}`;
      if (await refExists(db, 'trades', 'trade_reference_no', ref)) continue;

      const itemId = itemIds[t.item];
      const buyTotal = t.weight * t.buy + t.rent;
      const sellTotal = t.weight * t.sell + t.rent;
      const plate = vehiclePlates[i % vehiclePlates.length];

      try {
        await db.addTrade({
          tradeReferenceNo: ref,
          tradeNotes: `Demo direct trade #${i + 1} — ${t.item}`,
          purchaseData: {
            supplierId: supplierIds[i % supplierIds.length],
            supplierName: DEMO_SUPPLIERS[i % DEMO_SUPPLIERS.length].name,
            itemName: t.item,
            selectedItemId: itemId,
            isNewItem: false,
            date: daysAgo(t.days),
            weight: t.weight,
            unit: 'kg',
            unitPrice: t.buy,
            totalAmount: buyTotal,
            vehicleRent: t.rent,
            paymentType: 'credit',
            rentPayer: 'owner',
            trucks: [{ vehicleNumber: plate, weight: t.weight, vehicleRent: t.rent }],
          },
          saleData: {
            customerId: customerIds[(i + 3) % customerIds.length],
            customerName: DEMO_CUSTOMERS[(i + 3) % DEMO_CUSTOMERS.length].name,
            itemName: t.item,
            itemId,
            weight: t.weight,
            unit: 'kg',
            unitPrice: t.sell,
            totalAmount: sellTotal,
            vehicleRent: t.rent,
            paymentType: 'credit',
            rentPayer: 'owner',
            trucks: [{ vehicleNumber: plate, weight: t.weight, vehicleRent: t.rent }],
          },
        });
      } catch (e) {
        console.warn(`Trade ${ref} skipped:`, e.message);
      }
      await sleep(300);
    }

    // Expenses
    for (const exp of DEMO_EXPENSES) {
      if (await refExists(db, 'expenses', 'reference_no', exp.ref)) continue;
      await db.addExpense({
        reference_no: exp.ref,
        date: daysAgo(exp.days),
        category: exp.category,
        description: exp.desc,
        amount: exp.amount,
        payment_method: exp.method,
        bank_account_id: exp.method === 'bank' ? bankId : null,
        status: exp.status,
        notes: 'Demo expense',
      });
    }

    // Cash movements
    for (let i = 0; i < DEMO_CASH_MOVEMENTS.length; i++) {
      const cm = DEMO_CASH_MOVEMENTS[i];
      if (await refExists(db, 'cash_movements', 'reference', cm.ref)) continue;
      const acctIdx = cm.acct < accountIds.length ? cm.acct : 0;
      await db.run(
        `INSERT INTO cash_movements (type, category, amount, description, date, reference, paymentMethod, account_id, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [cm.type, cm.category, cm.amount, cm.desc, daysAgo(cm.days), cm.ref, cm.method, accountIds[acctIdx], 'Demo cashbook']
      );
    }

    // Transactions
    const txnTemplates = [
      { ref: 'TXN-DEMO-001', type: 'payment', desc: 'Partial payment to Multan Collectors', amount: 20000, days: 7, from: 'bank_account', fromId: 0, to: 'supplier', toId: 1 },
      { ref: 'TXN-DEMO-002', type: 'receipt', desc: 'Partial receipt from Ali Traders', amount: 100000, days: 7, from: 'customer', fromId: 0, to: 'bank_account', toId: 0 },
      { ref: 'TXN-DEMO-003', type: 'payment', desc: 'Supplier payment — Gujranwala Scrap', amount: 35000, days: 10, from: 'bank_account', fromId: 0, to: 'supplier', toId: 2 },
      { ref: 'TXN-DEMO-004', type: 'receipt', desc: 'Customer receipt — Sindh Metal Works', amount: 45000, days: 12, from: 'customer', fromId: 4, to: 'bank_account', toId: 0 },
      { ref: 'TXN-DEMO-005', type: 'payment', desc: 'Vehicle rent payment', amount: 8000, days: 8, from: 'bank_account', fromId: 0, to: 'vehicle', toId: 0 },
      { ref: 'TXN-DEMO-006', type: 'receipt', desc: 'Cash sale receipt', amount: 23200, days: 5, from: 'customer', fromId: 3, to: 'bank_account', toId: 0 },
      { ref: 'TXN-DEMO-007', type: 'payment', desc: 'Employee advance payment', amount: 10000, days: 15, from: 'bank_account', fromId: 0, to: 'employee', toId: 0 },
      { ref: 'TXN-DEMO-008', type: 'receipt', desc: 'Commission income', amount: 8500, days: 11, from: 'customer', fromId: 1, to: 'bank_account', toId: 0 },
      { ref: 'TXN-DEMO-009', type: 'payment', desc: 'Bank transfer to supplier', amount: 55000, days: 18, from: 'bank_account', fromId: 2, to: 'supplier', toId: 4 },
      { ref: 'TXN-DEMO-010', type: 'receipt', desc: 'Bulk sale receipt', amount: 150000, days: 20, from: 'customer', fromId: 2, to: 'bank_account', toId: 2 },
    ];
    for (const txn of txnTemplates) {
      if (await refExists(db, 'transactions', 'reference_no', txn.ref)) continue;
      const resolveId = (kind, idx) => {
        if (kind === 'bank_account') return accountIds[idx] || cashId;
        if (kind === 'customer') return customerIds[idx] || customerIds[0];
        if (kind === 'supplier') return supplierIds[idx] || supplierIds[0];
        if (kind === 'employee') return employeeIds[idx] || employeeIds[0];
        if (kind === 'vehicle') {
          return db.getAll('vehicles').then((rows) => rows[idx]?.id || rows[0]?.id);
        }
        return null;
      };
      const fromId = txn.from === 'vehicle' ? await resolveId('vehicle', txn.fromId) : resolveId(txn.from, txn.fromId);
      const toId = txn.to === 'vehicle' ? await resolveId('vehicle', txn.toId) : resolveId(txn.to, txn.toId);
      await db.addTransaction({
        type: txn.type,
        reference_no: txn.ref,
        date: daysAgo(txn.days),
        description: txn.desc,
        amount: txn.amount,
        total_amount: txn.amount,
        balance_amount: 0,
        payment_method: txn.type === 'receipt' ? 'cash' : 'cash',
        status: 'completed',
        from_account_type: txn.from,
        from_account_id: fromId,
        to_account_type: txn.to,
        to_account_id: toId,
        notes: 'Demo transaction',
      });
    }

    // Salary increments
    const incCount = await countTable(db, 'salary_increments');
    for (let i = incCount; i < TARGETS.salary_increments; i++) {
      const empId = employeeIds[i % employeeIds.length];
      const emp = DEMO_EMPLOYEES[i % DEMO_EMPLOYEES.length];
      const oldSal = emp.salary - 3000;
      await db.addSalaryIncrement({
        employee_id: empId,
        increment_date: daysAgo(60 - i * 5),
        old_salary: oldSal,
        new_salary: emp.salary,
        increment_amount: 3000,
        increment_percentage: ((3000 / oldSal) * 100).toFixed(2),
        notes: `Demo increment #${i + 1}`,
      });
    }

    // Salary payments
    const salPayCount = await countTable(db, 'salary_payments');
    for (let i = salPayCount; i < TARGETS.salary_payments; i++) {
      const empId = employeeIds[i % employeeIds.length];
      const emp = DEMO_EMPLOYEES[i % DEMO_EMPLOYEES.length];
      await db.addSalaryPayment({
        employee_id: empId,
        payment_date: daysAgo(i * 3),
        amount: emp.salary,
        salary_period_start: monthStart,
        salary_period_end: daysAgo(i * 3),
        notes: `Demo salary payment #${i + 1}`,
      });
    }

    // Manual payables + payments
    const manualPrCount = await new Promise((resolve, reject) => {
      db.db.get(`SELECT COUNT(*) as c FROM payables_receivables WHERE invoice_number LIKE 'INV-DEMO-%'`, (err, row) => {
        if (err) reject(err);
        else resolve(row ? row.c : 0);
      });
    });
    for (let i = manualPrCount; i < TARGETS.manual_payables; i++) {
      const isPayable = i % 2 === 0;
      const inv = `INV-DEMO-${String(i + 1).padStart(3, '0')}`;
      if (await refExists(db, 'payables_receivables', 'invoice_number', inv)) continue;

      const prId = await db.createPayableReceivable({
        type: isPayable ? 'payable' : 'receivable',
        account_type: isPayable ? 'supplier' : 'customer',
        account_id: isPayable ? supplierIds[i % supplierIds.length] : customerIds[i % customerIds.length],
        invoice_number: inv,
        original_amount: 5000 + i * 2500,
        due_date: daysAgo(-(i + 7)),
        description: `Demo manual ${isPayable ? 'payable' : 'receivable'} #${i + 1}`,
        notes: 'Seeded for Payables page',
      });

      if (i < TARGETS.manual_payments) {
        const payAmt = Math.floor((5000 + i * 2500) / 2);
        await db.recordPayment({
          payable_receivable_id: prId,
          amount: payAmt,
          payment_date: daysAgo(i + 2),
          payment_method: i % 2 === 0 ? 'cash' : 'bank',
          reference_number: `PAY-DEMO-${String(i + 1).padStart(3, '0')}`,
          bank_account_id: i % 2 === 0 ? cashId : bankId,
          notes: 'Partial demo payment',
        });
        await db.updatePayableReceivable(prId, {
          paid_amount: payAmt,
          balance_amount: 5000 + i * 2500 - payAmt,
          status: 'partial',
        });
      }
    }

    // Balance change history
    const histCount = await countTable(db, 'balance_change_history');
    const histTemplates = [
      { acct: 'customer', id: 0, type: 'sale', ref: 'HIST-DEMO-001', days: 7, prev: 0, change: 83000, new: 83000, ct: 'credit' },
      { acct: 'supplier', id: 0, type: 'purchase', ref: 'HIST-DEMO-002', days: 14, prev: 0, change: 400000, new: 400000, ct: 'credit' },
      { acct: 'customer', id: 1, type: 'sale', ref: 'HIST-DEMO-003', days: 10, prev: 15000, change: 16500, new: 31500, ct: 'credit' },
      { acct: 'supplier', id: 1, type: 'payment', ref: 'HIST-DEMO-004', days: 7, prev: 25000, change: -20000, new: 5000, ct: 'debit' },
      { acct: 'employee', id: 0, type: 'salary', ref: 'HIST-DEMO-005', days: 3, prev: 0, change: -35000, new: -35000, ct: 'debit' },
      { acct: 'vehicle', id: 0, type: 'rent', ref: 'HIST-DEMO-006', days: 14, prev: 0, change: 5000, new: 5000, ct: 'credit' },
      { acct: 'customer', id: 2, type: 'receipt', ref: 'HIST-DEMO-007', days: 12, prev: 0, change: -45000, new: -45000, ct: 'debit' },
      { acct: 'supplier', id: 2, type: 'purchase', ref: 'HIST-DEMO-008', days: 18, prev: 0, change: 85000, new: 85000, ct: 'credit' },
      { acct: 'customer', id: 3, type: 'sale', ref: 'HIST-DEMO-009', days: 8, prev: 0, change: 54000, new: 54000, ct: 'credit' },
      { acct: 'bank_account', id: 0, type: 'deposit', ref: 'HIST-DEMO-010', days: 14, prev: 500000, change: 50000, new: 550000, ct: 'credit' },
    ];
    for (let i = histCount; i < TARGETS.balance_change_history; i++) {
      const h = histTemplates[i];
      if (await refExists(db, 'balance_change_history', 'reference_no', h.ref)) continue;
      let acctId;
      if (h.acct === 'customer') acctId = customerIds[h.id];
      else if (h.acct === 'supplier') acctId = supplierIds[h.id];
      else if (h.acct === 'employee') acctId = employeeIds[h.id];
      else if (h.acct === 'bank_account') acctId = accountIds[h.id];
      else {
        const vehicles = await db.getAll('vehicles');
        acctId = vehicles[h.id]?.id;
      }
      await db.run(
        `INSERT INTO balance_change_history
         (account_type, account_id, transaction_type, reference_no, date, previous_balance, change_amount, new_balance, change_type, description)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [h.acct, acctId, h.type, h.ref, daysAgo(h.days), h.prev, h.change, h.new, h.ct, `Demo balance history #${i + 1}`]
      );
    }

    // Resolve cash account for payment top-up
    const allAccounts = await db.getAll('bank_accounts');
    const cashAccountForPayments = cashId || (allAccounts.find((a) => a.account_type === 'cash') || allAccounts[0])?.id;

    // Extra purchase_payments for partial/cash purchases
    const purchasesNeedingPay = await new Promise((resolve, reject) => {
      db.db.all(
        `SELECT p.id, p.payment_amount, p.payment_type, p.date, p.payment_account_id
         FROM purchases p
         WHERE p.payment_amount > 0
         AND NOT EXISTS (SELECT 1 FROM purchase_payments pp WHERE pp.purchase_id = p.id)
         LIMIT 10`,
        (err, rows) => (err ? reject(err) : resolve(rows || []))
      );
    });
    for (const p of purchasesNeedingPay) {
      await db.run(
        `INSERT INTO purchase_payments (purchase_id, payment_type, amount, payment_date, payment_method, bank_account_id, reference_number, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [p.id, p.payment_type || 'partial', p.payment_amount, p.date, 'cash', p.payment_account_id || cashAccountForPayments, `PP-DEMO-${p.id}`, 'Demo purchase payment']
      );
    }

    // Extra sale_payments for partial/cash sales
    const salesNeedingPay = await new Promise((resolve, reject) => {
      db.db.all(
        `SELECT s.id, s.payment_amount, s.payment_type, s.date, s.payment_account_id
         FROM sales s
         WHERE s.payment_amount > 0
         AND NOT EXISTS (SELECT 1 FROM sale_payments sp WHERE sp.sale_id = s.id)
         LIMIT 10`,
        (err, rows) => (err ? reject(err) : resolve(rows || []))
      );
    });
    for (const s of salesNeedingPay) {
      await db.run(
        `INSERT INTO sale_payments (sale_id, payment_type, amount, payment_date, payment_method, bank_account_id, reference_number, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [s.id, s.payment_type || 'partial', s.payment_amount, s.date, 'cash', s.payment_account_id || cashAccountForPayments, `SP-DEMO-${s.id}`, 'Demo sale payment']
      );
    }

    // Additional sale_payments on credit sales (follow-up payments)
    const salePayCount = await countTable(db, 'sale_payments');
    if (salePayCount < 5) {
      const creditSales = await new Promise((resolve, reject) => {
        db.db.all(
          `SELECT s.id, s.total_amount, s.date FROM sales s
           WHERE s.payment_type = 'credit'
           AND NOT EXISTS (SELECT 1 FROM sale_payments sp WHERE sp.sale_id = s.id)
           LIMIT ?`,
          [5 - salePayCount],
          (err, rows) => (err ? reject(err) : resolve(rows || []))
        );
      });
      for (const s of creditSales) {
        const amt = Math.round((parseFloat(s.total_amount) || 0) * 0.3);
        if (amt <= 0) continue;
        await db.run(
          `INSERT INTO sale_payments (sale_id, payment_type, amount, payment_date, payment_method, bank_account_id, reference_number, notes)
           VALUES (?, 'partial', ?, ?, 'cash', ?, ?, ?)`,
          [s.id, amt, s.date, cashAccountForPayments, `SP-CREDIT-${s.id}`, 'Demo follow-up payment on credit sale']
        );
      }
    }

    console.log('✅ Demo data seeded successfully (all tables at 5–10+ entries)');
    return true;
  } catch (err) {
    console.error('❌ Demo data seed failed:', err);
    return false;
  }
}

module.exports = seedDemoData;
