const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const { app } = require('electron');
const fs = require('fs');
const seedDemoData = require('./seedDemoData');

class DatabaseManager {
  constructor() {
    const userDataPath = app.getPath('userData');
    this.dbPath = path.join(userDataPath, 'scrap_manager.db');
    this.db = null;
  }

  async initialize() {
    return new Promise((resolve, reject) => {
      // Ensure userData directory exists
      const dbDir = path.dirname(this.dbPath);
      if (!fs.existsSync(dbDir)) {
        fs.mkdirSync(dbDir, { recursive: true });
      }

      // Configure SQLite for better concurrency handling
      this.db = new sqlite3.Database(this.dbPath, sqlite3.OPEN_READWRITE | sqlite3.OPEN_CREATE, (err) => {
        if (err) {
          console.error('Error opening database:', err);
          reject(err);
        } else {
          console.log('Connected to SQLite database');
          
          // Configure database for better concurrency with higher timeout
          this.db.configure('busyTimeout', 60000); // Wait up to 60 seconds if locked
          
          // Run PRAGMAs serially before creating tables
          this.db.serialize(() => {
            // Enable WAL mode for better concurrency (Write-Ahead Logging)
            this.db.run('PRAGMA journal_mode = WAL;', (err) => {
              if (err) {
                console.warn('Warning: Could not enable WAL mode:', err);
              } else {
                console.log('WAL mode enabled for better concurrency');
              }
            });
            
            // Set synchronous mode to NORMAL for better performance
            this.db.run('PRAGMA synchronous = NORMAL;', (err) => {
              if (err) {
                console.warn('Warning: Could not set synchronous mode:', err);
              }
            });
            
            // Enable foreign keys
            this.db.run('PRAGMA foreign_keys = ON;', (err) => {
              if (err) {
                console.warn('Warning: Could not enable foreign keys:', err);
              }
            });
            
            // Now create tables after all PRAGMAs are set
            this.createTables().then(resolve).catch(reject);
          });
        }
      });
    });
  }

  async createTables() {
    const tables = [
      // Company settings
      `CREATE TABLE IF NOT EXISTS company_settings (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT,
        address TEXT,
        phone TEXT,
        email TEXT,
        logo_path TEXT,
        currency TEXT DEFAULT 'PKR',
        timezone TEXT DEFAULT 'UTC',
        date_format TEXT DEFAULT 'YYYY-MM-DD',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )`,

      // Categories
      `CREATE TABLE IF NOT EXISTS categories (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL UNIQUE,
        description TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )`,

      // Scrap items / Inventory
      `CREATE TABLE IF NOT EXISTS scrap_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        category_id INTEGER,
        weight REAL DEFAULT 0,
        unit TEXT DEFAULT 'kg',
        unit_price REAL DEFAULT 0,
        value REAL DEFAULT 0,
        description TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (category_id) REFERENCES categories(id)
      )`,

      // Customers
      `CREATE TABLE IF NOT EXISTS customers (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        phone TEXT,
        email TEXT,
        address TEXT,
        opening_balance REAL DEFAULT 0,
        opening_balance_type TEXT,
        opening_balance_date DATE,
        current_balance REAL DEFAULT 0,
        type TEXT DEFAULT 'customer',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )`,

      // Suppliers
      `CREATE TABLE IF NOT EXISTS suppliers (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        phone TEXT,
        email TEXT,
        address TEXT,
        opening_balance REAL DEFAULT 0,
        opening_balance_type TEXT,
        opening_balance_date DATE,
        current_balance REAL DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )`,

      // Employees
      `CREATE TABLE IF NOT EXISTS employees (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        phone TEXT,
        email TEXT,
        address TEXT,
        position TEXT,
        salary REAL DEFAULT 0,
        hire_date DATE,
        opening_balance REAL DEFAULT 0,
        opening_balance_type TEXT,
        opening_balance_date DATE,
        current_balance REAL DEFAULT 0,
        last_payment_date DATE,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )`,

      // Vehicles
      `CREATE TABLE IF NOT EXISTS vehicles (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        plate_number TEXT NOT NULL UNIQUE,
        make TEXT,
        model TEXT,
        year INTEGER,
        driver_name TEXT,
        driver_phone TEXT,
        current_balance REAL DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )`,

      // Bank Accounts
      `CREATE TABLE IF NOT EXISTS bank_accounts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        account_name TEXT NOT NULL,
        account_number TEXT,
        bank_name TEXT,
        account_type TEXT DEFAULT 'bank',
        current_balance REAL DEFAULT 0,
        is_owner INTEGER DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )`,

      // Transactions
      `CREATE TABLE IF NOT EXISTS transactions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        type TEXT NOT NULL,
        reference_no TEXT,
        date DATE NOT NULL,
        description TEXT,
        amount REAL DEFAULT 0,
        total_amount REAL DEFAULT 0,
        balance_amount REAL DEFAULT 0,
        payment_method TEXT,
        status TEXT DEFAULT 'pending',
        notes TEXT,
        from_account_type TEXT,
        from_account_id INTEGER,
        to_account_type TEXT,
        to_account_id INTEGER,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )`,

      // Sales
      `CREATE TABLE IF NOT EXISTS sales (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        reference_no TEXT UNIQUE,
        date DATE NOT NULL,
        customer_id INTEGER,
        customer_name TEXT,
        item_id INTEGER,
        item_name TEXT,
        quantity REAL DEFAULT 0,
        unit TEXT,
        unit_price REAL DEFAULT 0,
        total_amount REAL DEFAULT 0,
        items_total REAL DEFAULT 0,
        vehicle_rent_total REAL DEFAULT 0,
        paid_amount REAL DEFAULT 0,
        balance_amount REAL DEFAULT 0,
        payment_type TEXT DEFAULT 'credit',
        payment_amount REAL DEFAULT 0,
        payment_account_id INTEGER,
        rent_payer TEXT,
        rent_payment_type TEXT,
        rent_payment_amount REAL DEFAULT 0,
        rent_payment_account_id INTEGER,
        status TEXT DEFAULT 'pending',
        notes TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (customer_id) REFERENCES customers(id),
        FOREIGN KEY (item_id) REFERENCES scrap_items(id) ON DELETE SET NULL
      )`,

      // Purchases
      `CREATE TABLE IF NOT EXISTS purchases (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        reference_no TEXT UNIQUE,
        date DATE NOT NULL,
        supplier_id INTEGER,
        supplier_name TEXT,
        item_id INTEGER,
        item_name TEXT,
        quantity REAL DEFAULT 0,
        unit TEXT,
        unit_price REAL DEFAULT 0,
        total_amount REAL DEFAULT 0,
        items_total REAL DEFAULT 0,
        vehicle_rent_total REAL DEFAULT 0,
        paid_amount REAL DEFAULT 0,
        balance_amount REAL DEFAULT 0,
        payment_type TEXT DEFAULT 'credit',
        payment_amount REAL DEFAULT 0,
        payment_account_id INTEGER,
        rent_payer TEXT,
        rent_payment_type TEXT,
        rent_payment_amount REAL DEFAULT 0,
        rent_payment_account_id INTEGER,
        status TEXT DEFAULT 'pending',
        notes TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (supplier_id) REFERENCES suppliers(id),
        FOREIGN KEY (item_id) REFERENCES scrap_items(id) ON DELETE SET NULL
      )`,

      // Purchase Vehicles - Relationship table for vehicles used in purchases
      `CREATE TABLE IF NOT EXISTS purchase_vehicles (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        purchase_id INTEGER NOT NULL,
        vehicle_id INTEGER,
        vehicle_number TEXT NOT NULL,
        weight REAL DEFAULT 0,
        vehicle_rent REAL DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (purchase_id) REFERENCES purchases(id) ON DELETE CASCADE,
        FOREIGN KEY (vehicle_id) REFERENCES vehicles(id) ON DELETE SET NULL
      )`,

      // Sales Vehicles - Relationship table for vehicles used in sales
      `CREATE TABLE IF NOT EXISTS sales_vehicles (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        sale_id INTEGER NOT NULL,
        vehicle_id INTEGER,
        vehicle_number TEXT NOT NULL,
        weight REAL DEFAULT 0,
        vehicle_rent REAL DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (sale_id) REFERENCES sales(id) ON DELETE CASCADE,
        FOREIGN KEY (vehicle_id) REFERENCES vehicles(id) ON DELETE SET NULL
      )`,

      // Trades - Direct trade (purchase + sale in one transaction)
      `CREATE TABLE IF NOT EXISTS trades (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        trade_reference_no TEXT UNIQUE,
        date DATE NOT NULL,
        purchase_id INTEGER,
        sale_id INTEGER,
        net_amount REAL DEFAULT 0,
        status TEXT DEFAULT 'pending',
        notes TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (purchase_id) REFERENCES purchases(id) ON DELETE SET NULL,
        FOREIGN KEY (sale_id) REFERENCES sales(id) ON DELETE SET NULL
      )`,

      // Inventory lots - stock by location (vehicle or warehouse) for contradiction-free vehicle/warehouse sales
      `CREATE TABLE IF NOT EXISTS inventory_lots (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        item_id INTEGER NOT NULL,
        location_type TEXT NOT NULL,
        location_key TEXT NOT NULL,
        quantity REAL NOT NULL DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (item_id) REFERENCES scrap_items(id) ON DELETE CASCADE,
        UNIQUE(item_id, location_type, location_key)
      )`,

      // Stock offloads - truck offload to warehouse (vehicle stock -> warehouse stock)
      `CREATE TABLE IF NOT EXISTS stock_offloads (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        vehicle_number TEXT NOT NULL,
        item_id INTEGER,
        item_name TEXT NOT NULL,
        quantity REAL NOT NULL,
        warehouse_name TEXT NOT NULL DEFAULT 'Main',
        offload_date DATE NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (item_id) REFERENCES scrap_items(id) ON DELETE SET NULL
      )`,

      // Purchase Payments - Track payment transactions for purchases
      `CREATE TABLE IF NOT EXISTS purchase_payments (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        purchase_id INTEGER NOT NULL,
        payment_type TEXT NOT NULL,
        amount REAL NOT NULL,
        payment_date DATE NOT NULL,
        payment_method TEXT DEFAULT 'cash',
        bank_account_id INTEGER,
        reference_number TEXT,
        notes TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (purchase_id) REFERENCES purchases(id) ON DELETE CASCADE,
        FOREIGN KEY (bank_account_id) REFERENCES bank_accounts(id) ON DELETE SET NULL
      )`,

      // Sale Payments - Track payment transactions for sales
      `CREATE TABLE IF NOT EXISTS sale_payments (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        sale_id INTEGER NOT NULL,
        payment_type TEXT NOT NULL,
        amount REAL NOT NULL,
        payment_date DATE NOT NULL,
        payment_method TEXT DEFAULT 'cash',
        bank_account_id INTEGER,
        reference_number TEXT,
        notes TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (sale_id) REFERENCES sales(id) ON DELETE CASCADE,
        FOREIGN KEY (bank_account_id) REFERENCES bank_accounts(id) ON DELETE SET NULL
      )`,

      // Payables and Receivables
      `CREATE TABLE IF NOT EXISTS payables_receivables (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        type TEXT NOT NULL,
        account_type TEXT NOT NULL,
        account_id INTEGER NOT NULL,
        transaction_id INTEGER,
        invoice_number TEXT,
        original_amount REAL NOT NULL,
        paid_amount REAL DEFAULT 0,
        balance_amount REAL NOT NULL,
        due_date DATE,
        status TEXT DEFAULT 'pending',
        priority TEXT DEFAULT 'normal',
        description TEXT,
        notes TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )`,

      // Payments
      `CREATE TABLE IF NOT EXISTS payments (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        payable_receivable_id INTEGER NOT NULL,
        amount REAL NOT NULL,
        payment_date DATE NOT NULL,
        payment_method TEXT DEFAULT 'cash',
        reference_number TEXT,
        bank_account_id INTEGER,
        notes TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (payable_receivable_id) REFERENCES payables_receivables(id)
      )`,

      // Balance Change History
      `CREATE TABLE IF NOT EXISTS balance_change_history (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        account_type TEXT NOT NULL,
        account_id INTEGER NOT NULL,
        transaction_type TEXT,
        transaction_id INTEGER,
        reference_no TEXT,
        date DATE NOT NULL,
        previous_balance REAL DEFAULT 0,
        change_amount REAL DEFAULT 0,
        new_balance REAL DEFAULT 0,
        change_type TEXT,
        description TEXT,
        notes TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )`,

      // Expenses
      `CREATE TABLE IF NOT EXISTS expenses (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        reference_no TEXT,
        date DATE NOT NULL,
        category TEXT,
        description TEXT,
        amount REAL NOT NULL,
        payment_method TEXT DEFAULT 'cash',
        bank_account_id INTEGER,
        status TEXT DEFAULT 'pending',
        notes TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )`,

      // Expense Categories
      `CREATE TABLE IF NOT EXISTS expense_categories (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL UNIQUE,
        description TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )`,

      // Salary Increments
      `CREATE TABLE IF NOT EXISTS salary_increments (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        employee_id INTEGER NOT NULL,
        increment_date DATE NOT NULL,
        old_salary REAL NOT NULL,
        new_salary REAL NOT NULL,
        increment_amount REAL NOT NULL,
        increment_percentage REAL,
        notes TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (employee_id) REFERENCES employees(id)
      )`,

      // Cashbook – categories by type (Income, Transfer In/Out, Adjustment); Expense uses expense_categories
      `CREATE TABLE IF NOT EXISTS cashbook_categories (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        type TEXT NOT NULL,
        name TEXT NOT NULL,
        sort_order INTEGER DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )`,

      // Cashbook – cash flow movements (Income, Expense, Transfers, Adjustments)
      `CREATE TABLE IF NOT EXISTS cash_movements (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        type TEXT NOT NULL,
        category TEXT NOT NULL,
        amount REAL NOT NULL DEFAULT 0,
        description TEXT NOT NULL,
        date TEXT NOT NULL,
        reference TEXT,
        paymentMethod TEXT,
        account_id INTEGER,
        notes TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (account_id) REFERENCES bank_accounts(id)
      )`
    ];

    return new Promise((resolve, reject) => {
      let completed = 0;
      let hasError = false;

      // Create all tables in parallel - sqlite handles IF NOT EXISTS
      tables.forEach((sql) => {
        this.db.run(sql, (err) => {
          if (err && !hasError) {
            hasError = true;
            console.error('Error creating table:', err);
            reject(err);
          } else {
            completed++;
            if (completed === tables.length && !hasError) {
              // All tables created, initialize defaults with a delay to ensure serialize is released
              setTimeout(() => {
                this.initializeDefaults().then(resolve).catch(reject);
              }, 100);
            }
          }
        });
      });
    });
  }

  async initializeDefaults() {
    return new Promise((resolve, reject) => {
      this.db.get('SELECT COUNT(*) as count FROM company_settings', (err, row) => {
        if (err) {
          console.error('Error checking company_settings:', err);
          reject(err);
        } else {
          console.log('Company settings count:', row.count);
          if (row.count === 0) {
            this.db.run(
              'INSERT INTO company_settings (name, currency) VALUES (?, ?)',
              ['MH Traders', 'PKR'],
              (err) => {
                if (err) {
                  console.error('Error inserting company_settings:', err);
                  reject(err);
                }
                else {
                  console.log('Running migrations...');
                  // Run migrations for existing databases
                  this.runMigrations().then(resolve).catch(reject);
                }
              }
            );
          } else {
            console.log('Running migrations...');
            // Run migrations for existing databases
            this.runMigrations().then(resolve).catch(reject);
          }
        }
      });
    });
  }

  async runMigrations() {
    try {
      // Add unit_price/value to scrap_items for older databases
      for (const col of [
        { name: 'unit_price', type: 'REAL', default: 'DEFAULT 0' },
        { name: 'value', type: 'REAL', default: 'DEFAULT 0' },
      ]) {
        try {
          await this.run(`ALTER TABLE scrap_items ADD COLUMN ${col.name} ${col.type} ${col.default}`);
          console.log(`✅ Added ${col.name} column to scrap_items table`);
        } catch (err) {
          if (err.message && err.message.includes('duplicate column')) {
            console.log(`ℹ️ ${col.name} column already exists in scrap_items table`);
          } else {
            console.warn(`⚠️ Could not add ${col.name} column to scrap_items:`, err.message);
          }
        }
      }

      // Create expense_categories table if it doesn't exist (for existing databases)
      try {
        await this.run(`CREATE TABLE IF NOT EXISTS expense_categories (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL UNIQUE,
          description TEXT,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )`);
        console.log('✅ Created expense_categories table (if it did not exist)');
      } catch (err) {
        console.warn('⚠️ Could not create expense_categories table:', err.message);
      }

      // Create cashbook_categories table if it doesn't exist (for Cashbook – dynamic categories)
      try {
        await this.run(`CREATE TABLE IF NOT EXISTS cashbook_categories (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          type TEXT NOT NULL,
          name TEXT NOT NULL,
          sort_order INTEGER DEFAULT 0,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )`);
        console.log('✅ Created cashbook_categories table (if it did not exist)');
        const cashbookCatCount = await new Promise((res, rej) => {
          this.db.get('SELECT COUNT(*) as c FROM cashbook_categories', (err, row) => err ? rej(err) : res(row ? row.c : 0));
        }).catch(() => 0);
        if (cashbookCatCount === 0) {
          const defaults = [
            ['Income', 'Sales'], ['Income', 'Commission'], ['Income', 'Interest'], ['Income', 'Refund'], ['Income', 'Other Income'],
            ['Transfer In', 'Bank Transfer'], ['Transfer In', 'Cash Deposit'], ['Transfer In', 'Loan'], ['Transfer In', 'Investment'],
            ['Transfer Out', 'Bank Transfer'], ['Transfer Out', 'Cash Withdrawal'], ['Transfer Out', 'Loan Repayment'], ['Transfer Out', 'Investment'], ['Transfer Out', 'Capital Drawing'],
            ['Adjustment', 'Stock Adjustment'], ['Adjustment', 'Correction'], ['Adjustment', 'Opening Balance'], ['Adjustment', 'Closing Balance']
          ];
          for (let i = 0; i < defaults.length; i++) {
            await this.run('INSERT INTO cashbook_categories (type, name, sort_order) VALUES (?, ?, ?)', [defaults[i][0], defaults[i][1], i]);
          }
          console.log('✅ Seeded default cashbook_categories');
        }
      } catch (err) {
        console.warn('⚠️ Could not create/seed cashbook_categories:', err.message);
      }

      // Create cash_movements table if it doesn't exist (for Cashbook)
      try {
        await this.run(`CREATE TABLE IF NOT EXISTS cash_movements (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          type TEXT NOT NULL,
          category TEXT NOT NULL,
          amount REAL NOT NULL DEFAULT 0,
          description TEXT NOT NULL,
          date TEXT NOT NULL,
          reference TEXT,
          paymentMethod TEXT,
          account_id INTEGER,
          notes TEXT,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )`);
        console.log('✅ Created cash_movements table (if it did not exist)');
      } catch (err) {
        console.warn('⚠️ Could not create cash_movements table:', err.message);
      }

      // Add account_id to cash_movements if missing (for linking to bank/cash account)
      try {
        await this.run('ALTER TABLE cash_movements ADD COLUMN account_id INTEGER REFERENCES bank_accounts(id)');
        console.log('✅ Added account_id to cash_movements');
      } catch (err) {
        if (err.message && err.message.includes('duplicate column')) {
          console.log('ℹ️ cash_movements.account_id already exists');
        } else {
          console.warn('⚠️ Could not add account_id to cash_movements:', err.message);
        }
      }

      // Add status column to expenses table if it doesn't exist
      try {
        await this.run('ALTER TABLE expenses ADD COLUMN status TEXT DEFAULT "pending"');
        console.log('✅ Added status column to expenses table');
      } catch (err) {
        // Column might already exist, which is fine
        if (err.message && err.message.includes('duplicate column')) {
          console.log('ℹ️ Status column already exists in expenses table');
        } else {
          console.warn('⚠️ Could not add status column to expenses:', err.message);
        }
      }

      // Add opening_balance columns to customers table if they don't exist
      try {
        await this.run('ALTER TABLE customers ADD COLUMN opening_balance REAL DEFAULT 0');
        console.log('✅ Added opening_balance column to customers table');
      } catch (err) {
        if (err.message && err.message.includes('duplicate column')) {
          console.log('ℹ️ opening_balance column already exists in customers table');
        } else {
          console.warn('⚠️ Could not add opening_balance column to customers:', err.message);
        }
      }

      try {
        await this.run('ALTER TABLE customers ADD COLUMN opening_balance_type TEXT');
        console.log('✅ Added opening_balance_type column to customers table');
      } catch (err) {
        if (err.message && err.message.includes('duplicate column')) {
          console.log('ℹ️ opening_balance_type column already exists in customers table');
        } else {
          console.warn('⚠️ Could not add opening_balance_type column to customers:', err.message);
        }
      }

      try {
        await this.run('ALTER TABLE customers ADD COLUMN opening_balance_date DATE');
        console.log('✅ Added opening_balance_date column to customers table');
      } catch (err) {
        if (err.message && err.message.includes('duplicate column')) {
          console.log('ℹ️ opening_balance_date column already exists in customers table');
        } else {
          console.warn('⚠️ Could not add opening_balance_date column to customers:', err.message);
        }
      }

      // Add opening_balance columns to suppliers table if they don't exist
      try {
        await this.run('ALTER TABLE suppliers ADD COLUMN opening_balance REAL DEFAULT 0');
        console.log('✅ Added opening_balance column to suppliers table');
      } catch (err) {
        if (err.message && err.message.includes('duplicate column')) {
          console.log('ℹ️ opening_balance column already exists in suppliers table');
        } else {
          console.warn('⚠️ Could not add opening_balance column to suppliers:', err.message);
        }
      }

      try {
        await this.run('ALTER TABLE suppliers ADD COLUMN opening_balance_type TEXT');
        console.log('✅ Added opening_balance_type column to suppliers table');
      } catch (err) {
        if (err.message && err.message.includes('duplicate column')) {
          console.log('ℹ️ opening_balance_type column already exists in suppliers table');
        } else {
          console.warn('⚠️ Could not add opening_balance_type column to suppliers:', err.message);
        }
      }

      try {
        await this.run('ALTER TABLE suppliers ADD COLUMN opening_balance_date DATE');
        console.log('✅ Added opening_balance_date column to suppliers table');
      } catch (err) {
        if (err.message && err.message.includes('duplicate column')) {
          console.log('ℹ️ opening_balance_date column already exists in suppliers table');
        } else {
          console.warn('⚠️ Could not add opening_balance_date column to suppliers:', err.message);
        }
      }

      // Add opening_balance columns to employees table if they don't exist
      try {
        await this.run('ALTER TABLE employees ADD COLUMN opening_balance REAL DEFAULT 0');
        console.log('✅ Added opening_balance column to employees table');
      } catch (err) {
        if (err.message && err.message.includes('duplicate column')) {
          console.log('ℹ️ opening_balance column already exists in employees table');
        } else {
          console.warn('⚠️ Could not add opening_balance column to employees:', err.message);
        }
      }

      try {
        await this.run('ALTER TABLE employees ADD COLUMN opening_balance_type TEXT');
        console.log('✅ Added opening_balance_type column to employees table');
      } catch (err) {
        if (err.message && err.message.includes('duplicate column')) {
          console.log('ℹ️ opening_balance_type column already exists in employees table');
        } else {
          console.warn('⚠️ Could not add opening_balance_type column to employees:', err.message);
        }
      }

      try {
        await this.run('ALTER TABLE employees ADD COLUMN opening_balance_date DATE');
        console.log('✅ Added opening_balance_date column to employees table');
      } catch (err) {
        if (err.message && err.message.includes('duplicate column')) {
          console.log('ℹ️ opening_balance_date column already exists in employees table');
        } else {
          console.warn('⚠️ Could not add opening_balance_date column to employees:', err.message);
        }
      }

      // Add opening_balance_date column to bank_accounts table if it doesn't exist
      try {
        await this.run('ALTER TABLE bank_accounts ADD COLUMN opening_balance_date DATE');
        console.log('✅ Added opening_balance_date column to bank_accounts table');
      } catch (err) {
        if (err.message.includes('duplicate column name') || err.message.includes('already exists')) {
          console.log('ℹ️ opening_balance_date column already exists in bank_accounts table');
        } else {
          console.warn('⚠️ Could not add opening_balance_date column to bank_accounts:', err.message);
        }
      }

      // Add notes column to bank_accounts table if it doesn't exist
      try {
        await this.run('ALTER TABLE bank_accounts ADD COLUMN notes TEXT');
        console.log('✅ Added notes column to bank_accounts table');
      } catch (err) {
        if (err.message && (err.message.includes('duplicate column') || err.message.includes('already exists'))) {
          console.log('ℹ️ notes column already exists in bank_accounts table');
        } else {
          console.warn('⚠️ Could not add notes column to bank_accounts:', err.message);
        }
      }

      // Add notes column to customers table if it doesn't exist
      try {
        await this.run('ALTER TABLE customers ADD COLUMN notes TEXT');
        console.log('✅ Added notes column to customers table');
      } catch (err) {
        if (err.message && (err.message.includes('duplicate column') || err.message.includes('already exists'))) {
          console.log('ℹ️ notes column already exists in customers table');
        } else {
          console.warn('⚠️ Could not add notes column to customers:', err.message);
        }
      }

      // Add website column to company_settings table if it doesn't exist
      try {
        await this.run('ALTER TABLE company_settings ADD COLUMN website TEXT');
        console.log('✅ Added website column to company_settings table');
      } catch (err) {
        if (err.message && (err.message.includes('duplicate column') || err.message.includes('already exists'))) {
          console.log('ℹ️ website column already exists in company_settings table');
        } else {
          console.warn('⚠️ Could not add website column to company_settings:', err.message);
        }
      }

      try {
        await this.run('ALTER TABLE company_settings ADD COLUMN cashbook_opening_balance REAL');
        console.log('✅ Added cashbook_opening_balance to company_settings');
      } catch (err) {
        if (err.message && (err.message.includes('duplicate column') || err.message.includes('already exists'))) {
          console.log('ℹ️ cashbook_opening_balance already exists in company_settings');
        } else {
          console.warn('⚠️ Could not add cashbook_opening_balance:', err.message);
        }
      }

      // Add new columns to purchases table for normalization
      const purchaseColumns = [
        { name: 'quantity', type: 'REAL', default: 'DEFAULT 0' },
        { name: 'unit_price', type: 'REAL', default: 'DEFAULT 0' },
        { name: 'item_id', type: 'INTEGER', default: null },
        { name: 'items_total', type: 'REAL', default: 'DEFAULT 0' },
        { name: 'vehicle_rent_total', type: 'REAL', default: 'DEFAULT 0' },
        { name: 'payment_type', type: 'TEXT', default: "DEFAULT 'credit'" },
        { name: 'payment_amount', type: 'REAL', default: 'DEFAULT 0' },
        { name: 'payment_account_id', type: 'INTEGER', default: null },
        { name: 'rent_payer', type: 'TEXT', default: null },
        { name: 'rent_payment_type', type: 'TEXT', default: null },
        { name: 'rent_payment_amount', type: 'REAL', default: 'DEFAULT 0' },
        { name: 'rent_payment_account_id', type: 'INTEGER', default: null },
        { name: 'destination', type: 'TEXT', default: "DEFAULT 'vehicle'" },
        { name: 'warehouse_name', type: 'TEXT', default: null },
        { name: 'trade_id', type: 'INTEGER', default: null },
        { name: 'from_address', type: 'TEXT', default: null }
      ];

      for (const col of purchaseColumns) {
        try {
          const defaultClause = col.default ? ` ${col.default}` : '';
          await this.run(`ALTER TABLE purchases ADD COLUMN ${col.name} ${col.type}${defaultClause}`);
          console.log(`✅ Added ${col.name} column to purchases table`);
        } catch (err) {
          if (err.message && err.message.includes('duplicate column')) {
            console.log(`ℹ️ ${col.name} column already exists in purchases table`);
          } else {
            console.warn(`⚠️ Could not add ${col.name} column to purchases:`, err.message);
          }
        }
      }

      // Add new columns to sales table for normalization
      const salesColumns = [
        { name: 'item_id', type: 'INTEGER', default: null },
        { name: 'items_total', type: 'REAL', default: 'DEFAULT 0' },
        { name: 'vehicle_rent_total', type: 'REAL', default: 'DEFAULT 0' },
        { name: 'payment_type', type: 'TEXT', default: "DEFAULT 'credit'" },
        { name: 'payment_amount', type: 'REAL', default: 'DEFAULT 0' },
        { name: 'payment_account_id', type: 'INTEGER', default: null },
        { name: 'rent_payer', type: 'TEXT', default: null },
        { name: 'rent_payment_type', type: 'TEXT', default: null },
        { name: 'rent_payment_amount', type: 'REAL', default: 'DEFAULT 0' },
        { name: 'rent_payment_account_id', type: 'INTEGER', default: null },
        { name: 'source', type: 'TEXT', default: "DEFAULT 'vehicle'" },
        { name: 'warehouse_name', type: 'TEXT', default: null },
        { name: 'trade_id', type: 'INTEGER', default: null },
        { name: 'shipping_address', type: 'TEXT', default: null }
      ];

      for (const col of salesColumns) {
        try {
          const defaultClause = col.default ? ` ${col.default}` : '';
          await this.run(`ALTER TABLE sales ADD COLUMN ${col.name} ${col.type}${defaultClause}`);
          console.log(`✅ Added ${col.name} column to sales table`);
        } catch (err) {
          if (err.message && err.message.includes('duplicate column')) {
            console.log(`ℹ️ ${col.name} column already exists in sales table`);
          } else {
            console.warn(`⚠️ Could not add ${col.name} column to sales:`, err.message);
          }
        }
      }

      // Backfill trade_id for existing direct trade purchases and sales
      try {
        const trades = await this.getAll('trades');
        for (const t of trades || []) {
          if (t.purchase_id) await this.run('UPDATE purchases SET trade_id = ? WHERE id = ?', [t.id, t.purchase_id]).catch(() => {});
          if (t.sale_id) await this.run('UPDATE sales SET trade_id = ? WHERE id = ?', [t.id, t.sale_id]).catch(() => {});
        }
      } catch (e) { console.warn('Trade backfill skipped:', e?.message); }

      // Backfill from_address/shipping_address from notes Additional Data for existing records
      try {
        const purchases = await this.getAll('purchases');
        for (const p of purchases || []) {
          if (!p.from_address && p.notes) {
            const m = p.notes.match(/Additional Data: (\{[\s\S]*\})/);
            if (m) {
              try {
                const ad = JSON.parse(m[1]);
                if (ad.fromAddress) {
                  await this.run('UPDATE purchases SET from_address = ? WHERE id = ?', [ad.fromAddress, p.id]).catch(() => {});
                }
              } catch (_) {}
            }
          }
        }
        const sales = await this.getAll('sales');
        for (const s of sales || []) {
          if (!s.shipping_address && s.notes) {
            const m = s.notes.match(/Additional Data: (\{[\s\S]*\})/);
            if (m) {
              try {
                const ad = JSON.parse(m[1]);
                if (ad.shippingAddress) {
                  await this.run('UPDATE sales SET shipping_address = ? WHERE id = ?', [ad.shippingAddress, s.id]).catch(() => {});
                }
              } catch (_) {}
            }
          }
        }
        console.log('✅ Backfilled from_address/shipping_address from notes');
      } catch (e) { console.warn('Address backfill skipped:', e?.message); }

      // One-time backfill: warehouse lots from current scrap_items (treat existing stock as Main warehouse)
      try {
        const lotCount = await new Promise((resolve, reject) => {
          this.db.get('SELECT COUNT(*) as c FROM inventory_lots', [], (err, r) => {
            if (err) reject(err);
            else resolve(r && (r.c != null) ? r.c : 0);
          });
        });
        if (lotCount === 0) {
          console.log('🔄 Backfilling inventory_lots (warehouse Main) from scrap_items...');
          await this.backfillWarehouseLots();
          console.log('✅ inventory_lots backfill done');
        }
      } catch (e) {
        console.warn('⚠️ inventory_lots backfill failed:', e?.message);
      }

      // Backfill opening_balance from payables_receivables for existing accounts
      // This migrates data for accounts created before opening_balance columns were added
      try {
        console.log('🔄 Backfilling opening balances from payables_receivables...');
        
        // Backfill suppliers
        const supplierPRs = await new Promise((resolve, reject) => {
          this.db.all(
            `SELECT pr.account_id, pr.type, pr.original_amount, pr.due_date, pr.description
             FROM payables_receivables pr
             WHERE pr.account_type = 'supplier' 
             AND pr.invoice_number LIKE 'OPEN-BAL-SUP-%'
             AND pr.paid_amount = 0
             AND pr.balance_amount = pr.original_amount`,
            [],
            (err, rows) => {
              if (err) reject(err);
              else resolve(rows || []);
            }
          );
        });

        for (const pr of supplierPRs) {
          const supplierId = pr.account_id;
          const openingBalance = parseFloat(pr.original_amount || 0);
          const openingBalanceType = pr.type; // 'receivable' or 'payable'
          const openingBalanceDate = pr.due_date;

          if (openingBalance > 0 && supplierId) {
            // Check if supplier already has opening_balance set
            const supplier = await new Promise((resolve, reject) => {
              this.db.get(
                'SELECT opening_balance, opening_balance_type FROM suppliers WHERE id = ?',
                [supplierId],
                (err, row) => {
                  if (err) reject(err);
                  else resolve(row);
                }
              );
            });

            // Only update if opening_balance is NULL or 0
            if (!supplier || !supplier.opening_balance || supplier.opening_balance === 0) {
              await this.run(
                'UPDATE suppliers SET opening_balance = ?, opening_balance_type = ?, opening_balance_date = ? WHERE id = ?',
                [openingBalance, openingBalanceType, openingBalanceDate, supplierId]
              );
              console.log(`✅ Backfilled opening balance for supplier ${supplierId}: ${openingBalance} (${openingBalanceType})`);
            }
          }
        }

        // Backfill customers
        const customerPRs = await new Promise((resolve, reject) => {
          this.db.all(
            `SELECT pr.account_id, pr.type, pr.original_amount, pr.due_date, pr.description
             FROM payables_receivables pr
             WHERE pr.account_type = 'customer' 
             AND pr.invoice_number LIKE 'OPEN-BAL-CUST-%'
             AND pr.paid_amount = 0
             AND pr.balance_amount = pr.original_amount`,
            [],
            (err, rows) => {
              if (err) reject(err);
              else resolve(rows || []);
            }
          );
        });

        for (const pr of customerPRs) {
          const customerId = pr.account_id;
          const openingBalance = parseFloat(pr.original_amount || 0);
          const openingBalanceType = pr.type;
          const openingBalanceDate = pr.due_date;

          if (openingBalance > 0 && customerId) {
            const customer = await new Promise((resolve, reject) => {
              this.db.get(
                'SELECT opening_balance, opening_balance_type FROM customers WHERE id = ?',
                [customerId],
                (err, row) => {
                  if (err) reject(err);
                  else resolve(row);
                }
              );
            });

            if (!customer || !customer.opening_balance || customer.opening_balance === 0) {
              await this.run(
                'UPDATE customers SET opening_balance = ?, opening_balance_type = ?, opening_balance_date = ? WHERE id = ?',
                [openingBalance, openingBalanceType, openingBalanceDate, customerId]
              );
              console.log(`✅ Backfilled opening balance for customer ${customerId}: ${openingBalance} (${openingBalanceType})`);
            }
          }
        }

        // Backfill employees
        const employeePRs = await new Promise((resolve, reject) => {
          this.db.all(
            `SELECT pr.account_id, pr.type, pr.original_amount, pr.due_date, pr.description
             FROM payables_receivables pr
             WHERE pr.account_type = 'employee' 
             AND pr.invoice_number LIKE 'OPEN-BAL-EMP-%'
             AND pr.paid_amount = 0
             AND pr.balance_amount = pr.original_amount`,
            [],
            (err, rows) => {
              if (err) reject(err);
              else resolve(rows || []);
            }
          );
        });

        for (const pr of employeePRs) {
          const employeeId = pr.account_id;
          const openingBalance = parseFloat(pr.original_amount || 0);
          const openingBalanceType = pr.type;
          const openingBalanceDate = pr.due_date;

          if (openingBalance > 0 && employeeId) {
            const employee = await new Promise((resolve, reject) => {
              this.db.get(
                'SELECT opening_balance, opening_balance_type FROM employees WHERE id = ?',
                [employeeId],
                (err, row) => {
                  if (err) reject(err);
                  else resolve(row);
                }
              );
            });

            if (!employee || !employee.opening_balance || employee.opening_balance === 0) {
              await this.run(
                'UPDATE employees SET opening_balance = ?, opening_balance_type = ?, opening_balance_date = ? WHERE id = ?',
                [openingBalance, openingBalanceType, openingBalanceDate, employeeId]
              );
              console.log(`✅ Backfilled opening balance for employee ${employeeId}: ${openingBalance} (${openingBalanceType})`);
            }
          }
        }

        console.log('✅ Opening balance backfill completed');
      } catch (err) {
        console.warn('⚠️ Error during opening balance backfill:', err.message);
      }

      // Clean up duplicate opening balance entries (e.g. when pay type was edited receivable<->payable)
      // Keep only the PR that matches account's opening_balance_type; delete mismatched OPEN-BAL entries
      try {
        for (const [accountType, prefix, table] of [
          ['customer', 'OPEN-BAL-CUST-', 'customers'],
          ['supplier', 'OPEN-BAL-SUP-', 'suppliers'],
          ['employee', 'OPEN-BAL-EMP-', 'employees']
        ]) {
          const accounts = await this.getAll(table);
          for (const acc of accounts || []) {
            const accountId = acc.id;
            const expectedType = acc.opening_balance_type || acc.type || 'nil';
            if (!expectedType || expectedType === 'nil') continue;
            const openBalPRs = await new Promise((resolve, reject) => {
              this.db.all(
                `SELECT * FROM payables_receivables WHERE account_type = ? AND account_id = ? AND invoice_number LIKE ?`,
                [accountType, accountId, prefix + '%'],
                (err, rows) => { if (err) reject(err); else resolve(rows || []); }
              );
            });
            const toDelete = openBalPRs.filter(pr => pr.type !== expectedType);
            for (const pr of toDelete) {
              await this.run('DELETE FROM payments WHERE payable_receivable_id = ?', [pr.id]);
              await this.run('DELETE FROM payables_receivables WHERE id = ?', [pr.id]);
              console.log(`✅ Removed mismatched OPEN-BAL ${pr.type} for ${accountType} ${accountId}`);
            }
          }
        }
      } catch (err) {
        console.warn('⚠️ Error during OPEN-BAL cleanup:', err.message);
      }

      // Initialize default expense categories if table is empty
      try {
        const categoryCount = await new Promise((resolve, reject) => {
          this.db.get('SELECT COUNT(*) as count FROM expense_categories', (err, row) => {
            if (err) reject(err);
            else resolve(row ? row.count : 0);
          });
        });

        if (categoryCount === 0) {
          const defaultCategories = [
            'Office Supplies',
            'Utilities',
            'Rent',
            'Insurance',
            'Maintenance',
            'Transportation',
            'Marketing',
            'Legal',
            'Accounting',
            'Equipment',
            'Software',
            'Other'
          ];

          for (const categoryName of defaultCategories) {
            await this.run(
              'INSERT INTO expense_categories (name) VALUES (?)',
              [categoryName]
            );
          }
          console.log('✅ Initialized default expense categories');
        }
      } catch (err) {
        console.warn('⚠️ Error initializing expense categories:', err.message);
      }

      // Seed demo data when database has no business records yet
      try {
        await seedDemoData(this);
      } catch (err) {
        console.warn('⚠️ Demo data seed skipped:', err.message);
      }
    } catch (error) {
      console.warn('⚠️ Migration error:', error.message);
    }
    return Promise.resolve();
  }

  // Generic CRUD operations
  async getAll(table) {
    return new Promise((resolve, reject) => {
      const retry = (attempts = 3) => {
        this.db.all(`SELECT * FROM ${table} ORDER BY id DESC`, (err, rows) => {
          if (err) {
            if (err.code === 'SQLITE_BUSY' && attempts > 0) {
              setTimeout(() => retry(attempts - 1), 100);
            } else {
              reject(err);
            }
          } else {
            resolve(rows || []);
          }
        });
      };
      retry();
    });
  }

  async get(table, id) {
    return new Promise((resolve, reject) => {
      const retry = (attempts = 3) => {
        this.db.get(`SELECT * FROM ${table} WHERE id = ?`, [id], (err, row) => {
          if (err) {
            if (err.code === 'SQLITE_BUSY' && attempts > 0) {
              setTimeout(() => retry(attempts - 1), 100);
            } else {
              reject(err);
            }
          } else {
            resolve(row || null);
          }
        });
      };
      retry();
    });
  }

  async query(table, filters = {}) {
    return new Promise((resolve, reject) => {
      let sql = `SELECT * FROM ${table}`;
      const conditions = [];
      const params = [];

      Object.keys(filters).forEach((key) => {
        conditions.push(`${key} = ?`);
        params.push(filters[key]);
      });

      if (conditions.length > 0) {
        sql += ' WHERE ' + conditions.join(' AND ');
      }

      const retry = (attempts = 3) => {
        this.db.all(sql, params, (err, rows) => {
          if (err) {
            if (err.code === 'SQLITE_BUSY' && attempts > 0) {
              setTimeout(() => retry(attempts - 1), 100);
            } else {
              reject(err);
            }
          } else {
            resolve(rows || []);
          }
        });
      };
      retry();
    });
  }

  async run(sql, params = []) {
    return new Promise((resolve, reject) => {
      const retry = (attempts = 5, delay = 100) => {
        this.db.run(sql, params, function(err) {
          if (err) {
            if (err.code === 'SQLITE_BUSY' && attempts > 0) {
              // Exponential backoff: 100ms, 200ms, 400ms, 800ms, 1600ms
              setTimeout(() => retry(attempts - 1, delay * 2), delay);
            } else {
              reject(err);
            }
          } else {
            resolve({ id: this.lastID, changes: this.changes });
          }
        });
      };
      retry();
    });
  }

  // Customer operations
  async getCustomers() {
    return this.getAll('customers');
  }

  async getCustomer(id) {
    return this.get('customers', id);
  }

  async addCustomer(data) {
    const { name, phone, email, address, type, openingBalance, balanceType, openingBalanceDate, notes } = data;
    
    // Validate required fields
    // 1. Name is always required
    if (!name || !name.trim()) {
      throw new Error('Name is required');
    }

    // 2. Balance Type is always required
    if (!balanceType) {
      throw new Error('Balance Type is required');
    }

    // Validate balanceType value
    if (!['nil', 'receivable', 'payable'].includes(balanceType)) {
      throw new Error('Balance Type must be "nil", "receivable", or "payable"');
    }

    // 3. If balanceType is not 'nil', openingBalance and openingBalanceDate are required
    if (balanceType !== 'nil') {
      if (!openingBalance || openingBalance === '' || openingBalance === null || openingBalance === undefined) {
        throw new Error('Opening Balance Amount is required when Balance Type is selected');
      }

      const openingBalanceAmount = parseFloat(openingBalance);
      if (isNaN(openingBalanceAmount) || openingBalanceAmount < 0) {
        throw new Error('Opening Balance Amount must be a valid positive number');
      }

      if (!openingBalanceDate || openingBalanceDate === '' || openingBalanceDate === null || openingBalanceDate === undefined) {
        throw new Error('Date of Opening Balance is required when Balance Type is selected');
      }

      // Validate date format
      const dateObj = new Date(openingBalanceDate);
      if (isNaN(dateObj.getTime())) {
        throw new Error('Date of Opening Balance must be a valid date');
      }
    }

    // Use explicit transaction to ensure atomic operations and prevent locks
    // Capture db reference to avoid context issues in callbacks
    const db = this.db;
    
    return new Promise((resolve, reject) => {
        // Add a small delay to allow any pending operations to complete
        setTimeout(() => {
          db.serialize(() => {
            // Begin transaction
            db.run('BEGIN TRANSACTION', function(err) {
              if (err) {
                console.error('Error beginning transaction:', err);
                reject(err);
                return;
              }

            // Create customer record
            // Use retry logic for INSERT operation
            const insertCustomer = (attempts = 5, delay = 200) => {
              // Calculate opening balance values
              let openingBalanceValue = 0;
              let openingBalanceTypeValue = null;
              let openingBalanceDateValue = null;
              let initialCurrentBalance = 0;

              if (balanceType && balanceType !== 'nil' && openingBalance && openingBalanceDate) {
                const openingBalanceAmount = parseFloat(openingBalance);
                openingBalanceValue = openingBalanceAmount;
                openingBalanceTypeValue = balanceType;
                openingBalanceDateValue = openingBalanceDate;
                
                // Initialize current_balance from opening_balance
                // For customers: receivable = positive, payable = negative
                if (balanceType === 'receivable') {
                  initialCurrentBalance = openingBalanceAmount; // Customer owes us
                } else if (balanceType === 'payable') {
                  initialCurrentBalance = -openingBalanceAmount; // We owe customer
                }
              }

              db.run(
                'INSERT INTO customers (name, phone, email, address, type, opening_balance, opening_balance_type, opening_balance_date, current_balance, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
                [name.trim(), phone || null, email || null, address || null, type || 'customer', openingBalanceValue, openingBalanceTypeValue, openingBalanceDateValue, initialCurrentBalance, notes || null],
                function(err) {
                  if (err) {
                    if (err.code === 'SQLITE_BUSY' && attempts > 0) {
                      // Retry with exponential backoff
                      setTimeout(() => insertCustomer(attempts - 1, delay * 2), delay);
                      return;
                    }
                    console.error('Error creating customer:', err);
                    db.run('ROLLBACK', () => {
                      reject(err);
                    });
                    return;
                  }

                  const customerId = this.lastID;

                  // Create payables/receivables entry for opening balance (for audit trail)
                  // Note: opening_balance is already stored in the customers table, and current_balance is already initialized
                  if (balanceType && balanceType !== 'nil' && openingBalance && openingBalanceDate) {
                    const openingBalanceAmount = parseFloat(openingBalance);
                    const prType = balanceType; // receivable or payable
                    
                    db.run(
                      `INSERT INTO payables_receivables (
                        type, account_type, account_id, transaction_id, invoice_number,
                        original_amount, paid_amount, balance_amount, due_date, status, priority, description, notes
                      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                      [
                        prType, 'customer', customerId, null, `OPEN-BAL-CUST-${customerId}`,
                        openingBalanceAmount, 0, openingBalanceAmount, openingBalanceDate, 'pending', 'normal',
                        `Opening balance for ${name.trim()}`, notes || 'Opening balance entry'
                      ],
                      function(err) {
                        if (err) {
                          console.error('Error creating payables/receivables entry:', err);
                          db.run('ROLLBACK', () => {
                            reject(err);
                          });
                          return;
                        }

                        // Commit transaction
                        // Note: current_balance was already initialized from opening_balance during INSERT
                        db.run('COMMIT', (err) => {
                          if (err) {
                            console.error('Error committing transaction:', err);
                            db.run('ROLLBACK', () => {
                              reject(err);
                            });
                            return;
                          }
                          resolve(customerId);
                        });
                      }
                    );
                  } else {
                    // No opening balance - just commit
                    db.run('COMMIT', (err) => {
                      if (err) {
                        console.error('Error committing transaction:', err);
                        db.run('ROLLBACK', () => {
                          reject(err);
                        });
                        return;
                      }
                      resolve(customerId);
                    });
                  }
                });
              };
              insertCustomer();
            });
          });
        }, 100); // Small delay to allow pending operations to complete
      });
  }

  async updateCustomer(id, data) {
    // Only allow fields that exist in the customers table schema
    // Opening balance can be updated if explicitly provided (for accounts with no transactions)
    const allowedFields = ['name', 'phone', 'email', 'address', 'type', 'current_balance', 'opening_balance', 'opening_balance_type', 'opening_balance_date', 'notes'];
    const fields = [];
    const values = [];
    
    // Check if opening balance fields are being updated (including when only type/balanceType changes receivable<->payable)
    const hasBalanceAmount = ('openingBalance' in data || 'opening_balance' in data) && (data.openingBalance !== undefined || data.opening_balance !== undefined);
    const hasBalanceType = ('openingBalanceType' in data || 'opening_balance_type' in data || 'type' in data) && 
      (data.openingBalanceType !== undefined || data.opening_balance_type !== undefined || (data.type && ['receivable','payable','nil'].includes(data.type)));
    const updateOpeningBalance = hasBalanceAmount || hasBalanceType;
    const openingBalance = data.openingBalance !== undefined ? data.openingBalance : (data.opening_balance !== undefined ? data.opening_balance : null);
    const openingBalanceType = data.openingBalanceType ?? data.opening_balance_type ?? (data.type && ['receivable','payable','nil'].includes(data.type) ? data.type : null);
    const openingBalanceDate = data.openingBalanceDate !== undefined ? data.openingBalanceDate : (data.opening_balance_date !== undefined ? data.opening_balance_date : null);

    // If opening balance is being updated, fetch existing customer data to preserve type/date if not provided
    let existingCustomer = null;
    if (updateOpeningBalance && (openingBalanceType === null || openingBalanceType === undefined || openingBalanceDate === null || openingBalanceDate === undefined)) {
      existingCustomer = await this.getCustomer(id);
    }

    Object.keys(data).forEach((key) => {
      // Skip 'id' but allow opening balance fields if provided
      // Only include fields that exist in the schema and are allowed to be updated
      if (key !== 'id' && allowedFields.includes(key)) {
        // Map camelCase to snake_case for database
        const dbKey = key === 'openingBalance' ? 'opening_balance' :
                     key === 'openingBalanceType' ? 'opening_balance_type' :
                     key === 'openingBalanceDate' ? 'opening_balance_date' : key;
        fields.push(`${dbKey} = ?`);
        // Explicitly handle null values for opening_balance_date
        if (dbKey === 'opening_balance_date' && (data[key] === null || data[key] === '')) {
          values.push(null);
        } else if (dbKey === 'opening_balance') {
          // Ensure opening_balance is always a number
          const numValue = typeof data[key] === 'string' ? parseFloat(data[key]) || 0 : (data[key] || 0);
          values.push(numValue);
        } else {
          values.push(data[key]);
        }
      }
    });
    
    // If opening balance is being updated, ensure all three fields are included
    if (updateOpeningBalance) {
      // Check if opening_balance field is already in the update
      const hasOpeningBalance = fields.some(f => f.includes('opening_balance ='));
      const hasOpeningBalanceType = fields.some(f => f.includes('opening_balance_type ='));
      const hasOpeningBalanceDate = fields.some(f => f.includes('opening_balance_date ='));
      
      // Add missing opening balance fields, using existing values if not provided
      // Always ensure opening_balance is included in the update
      if (!hasOpeningBalance) {
        fields.push('opening_balance = ?');
        // Ensure we use the provided value, or 0 if not provided
        const finalAmount = openingBalance !== null && openingBalance !== undefined 
          ? (typeof openingBalance === 'string' ? parseFloat(openingBalance) || 0 : openingBalance)
          : 0;
        values.push(finalAmount);
      } else {
        // If already in fields, ensure the value is a number
        const index = fields.findIndex(f => f.includes('opening_balance ='));
        if (index !== -1) {
          const valueIndex = fields.slice(0, index).reduce((acc, f) => acc + 1, 0);
          if (values[valueIndex] !== undefined) {
            values[valueIndex] = typeof values[valueIndex] === 'string' 
              ? parseFloat(values[valueIndex]) || 0 
              : values[valueIndex];
          }
        }
      }
      if (!hasOpeningBalanceType) {
        fields.push('opening_balance_type = ?');
        // Use existing type if not provided, otherwise default to 'nil'
        const finalType = openingBalanceType !== null && openingBalanceType !== undefined 
          ? openingBalanceType 
          : (existingCustomer?.opening_balance_type || existingCustomer?.type || 'nil');
        values.push(finalType);
      }
      if (!hasOpeningBalanceDate) {
        fields.push('opening_balance_date = ?');
        // Use existing date if not provided
        const finalDate = openingBalanceDate !== null && openingBalanceDate !== undefined 
          ? openingBalanceDate 
          : (existingCustomer?.opening_balance_date || null);
        values.push(finalDate);
      }
    }

    if (fields.length === 0) return { id, ...data };

    fields.push('updated_at = CURRENT_TIMESTAMP');
    values.push(id);

    await this.run(
      `UPDATE customers SET ${fields.join(', ')} WHERE id = ?`,
      values
    );
    
    // If opening balance is being updated, also update the payables/receivables entry and recalculate current balance
    if (updateOpeningBalance) {
      // Get existing customer data to use existing values if not provided
      const customer = await this.getCustomer(id);
      const finalOpeningBalanceType = openingBalanceType !== null && openingBalanceType !== undefined 
        ? openingBalanceType 
        : (customer?.opening_balance_type || customer?.type || 'nil');
      const finalOpeningBalanceDate = openingBalanceDate !== null && openingBalanceDate !== undefined 
        ? openingBalanceDate 
        : (customer?.opening_balance_date || null);
      const todayDate = new Date().toISOString().split('T')[0];
      const effectiveDate = finalOpeningBalanceDate || todayDate;
      const openingBalanceAmount = parseFloat(openingBalance ?? customer?.opening_balance ?? 0) || 0;
      
      // Delete old opening balance PR entries (must remove before creating new one to avoid duplicates)
      await this.run(
        `DELETE FROM payables_receivables 
         WHERE account_type = 'customer' 
         AND account_id = ? 
         AND invoice_number LIKE 'OPEN-BAL-CUST-%'`,
        [id]
      );
      
      // Check if there are any other PR entries besides opening balance (to determine if we should recalculate)
      const otherPRs = await new Promise((resolve, reject) => {
        this.db.all(
          `SELECT COUNT(*) as count FROM payables_receivables 
           WHERE account_type = 'customer' 
           AND account_id = ? 
           AND invoice_number NOT LIKE 'OPEN-BAL-CUST-%'`,
          [id],
          (err, rows) => {
            if (err) reject(err);
            else resolve(rows && rows[0] ? (rows[0].count ?? 0) : 0);
          }
        );
      });
      
      // Create new opening balance PR entry if not nil (use fallback date so we always create when needed)
      if (finalOpeningBalanceType && finalOpeningBalanceType !== 'nil') {
        if (openingBalanceAmount > 0) {
          const prType = finalOpeningBalanceType; // receivable or payable
          
          await this.run(
            `INSERT INTO payables_receivables (
              type, account_type, account_id, transaction_id, invoice_number,
              original_amount, paid_amount, balance_amount, due_date, status, priority, description, notes
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              prType, 'customer', id, null, `OPEN-BAL-CUST-${id}`,
              openingBalanceAmount, 0, openingBalanceAmount, effectiveDate, 'pending', 'normal',
              `Opening balance for ${customer?.name || 'Customer'}`, 'Opening balance entry'
            ]
          );
        }
        
        // If no other transactions, recalculate current balance based on opening balance
        if (otherPRs === 0) {
          let newCurrentBalance = 0;
          if (finalOpeningBalanceType === 'receivable') {
            newCurrentBalance = openingBalanceAmount; // They owe us
          } else if (finalOpeningBalanceType === 'payable') {
            newCurrentBalance = -openingBalanceAmount; // We owe them
          }
          await this.run(
            'UPDATE customers SET current_balance = ? WHERE id = ?',
            [newCurrentBalance, id]
          );
        }
      } else if (finalOpeningBalanceType === 'nil' || finalOpeningBalanceType === null) {
        // If set to nil, reset current balance to 0 if no other transactions
        if (otherPRs === 0) {
          await this.run(
            'UPDATE customers SET current_balance = 0 WHERE id = ?',
            [id]
          );
        }
      }
    }
    
    return { id, ...data };
  }

  async deleteCustomer(id) {
    // First, get all payables/receivables entries for this customer
    const prEntries = await new Promise((resolve, reject) => {
      this.db.all(
        'SELECT id FROM payables_receivables WHERE account_type = ? AND account_id = ?',
        ['customer', id],
        (err, rows) => {
          if (err) reject(err);
          else resolve(rows);
        }
      );
    });
    
    // Delete payments linked to these payables/receivables entries
    for (const pr of prEntries) {
      await this.run('DELETE FROM payments WHERE payable_receivable_id = ?', [pr.id]);
    }
    
    // Delete related payables/receivables entries
    await this.run(
      'DELETE FROM payables_receivables WHERE account_type = ? AND account_id = ?',
      ['customer', id]
    );
    
    // Delete related balance change history
    await this.run(
      'DELETE FROM balance_change_history WHERE account_type = ? AND account_id = ?',
      ['customer', id]
    );
    
    // Update transactions to remove customer references (set to null)
    await this.run(
      'UPDATE transactions SET from_account_id = NULL WHERE from_account_type = ? AND from_account_id = ?',
      ['customer', id]
    );
    await this.run(
      'UPDATE transactions SET to_account_id = NULL WHERE to_account_type = ? AND to_account_id = ?',
      ['customer', id]
    );
    
    // Delete the customer
    await this.run('DELETE FROM customers WHERE id = ?', [id]);
    return true;
  }

  // Supplier operations
  async getSuppliers() {
    return this.getAll('suppliers');
  }

  async getSupplier(id) {
    return this.get('suppliers', id);
  }

  async addSupplier(data) {
    // Extract fields - note: email is not in the frontend form, so it will be undefined
    const { name, phone, address, openingBalance, balanceType, openingBalanceDate, notes } = data;

      // Validate required fields
      // 1. Name is always required
      if (!name || !name.trim()) {
        throw new Error('Name is required');
      }

      // 2. Balance Type is always required
      if (!balanceType) {
        throw new Error('Balance Type is required');
      }

      // Validate balanceType value
      if (!['nil', 'receivable', 'payable'].includes(balanceType)) {
        throw new Error('Balance Type must be "nil", "receivable", or "payable"');
      }

      // 3. If balanceType is not 'nil', openingBalance and openingBalanceDate are required
      if (balanceType !== 'nil') {
        if (!openingBalance || openingBalance === '' || openingBalance === null || openingBalance === undefined) {
          throw new Error('Opening Balance Amount is required when Balance Type is selected');
        }

        const openingBalanceAmount = parseFloat(openingBalance);
        if (isNaN(openingBalanceAmount) || openingBalanceAmount < 0) {
          throw new Error('Opening Balance Amount must be a valid positive number');
        }

        if (!openingBalanceDate || openingBalanceDate === '' || openingBalanceDate === null || openingBalanceDate === undefined) {
          throw new Error('Date of Opening Balance is required when Balance Type is selected');
        }

        // Validate date format
        const dateObj = new Date(openingBalanceDate);
        if (isNaN(dateObj.getTime())) {
          throw new Error('Date of Opening Balance must be a valid date');
        }
      }

      // Use explicit transaction to ensure atomic operations and prevent locks
      // Capture db reference to avoid context issues in callbacks
      const db = this.db;
      
      return new Promise((resolve, reject) => {
        // Add a small delay to allow any pending operations to complete
        setTimeout(() => {
          db.serialize(() => {
            // Begin transaction
            db.run('BEGIN TRANSACTION', function(err) {
              if (err) {
                console.error('Error beginning transaction:', err);
                reject(err);
                return;
              }

              // Create supplier record (email is not in frontend form, so we set it to null)
              // Use retry logic for INSERT operation
              const insertSupplier = (attempts = 5, delay = 200) => {
                // Calculate opening balance values
                let openingBalanceValue = 0;
                let openingBalanceTypeValue = null;
                let openingBalanceDateValue = null;
                let initialCurrentBalance = 0;

                if (balanceType && balanceType !== 'nil' && openingBalance && openingBalanceDate) {
                  const openingBalanceAmount = parseFloat(openingBalance);
                  openingBalanceValue = openingBalanceAmount;
                  openingBalanceTypeValue = balanceType;
                  openingBalanceDateValue = openingBalanceDate;
                  
                  // Initialize current_balance from opening_balance
                  // For suppliers: payable = positive, receivable = negative
                  if (balanceType === 'payable') {
                    initialCurrentBalance = openingBalanceAmount; // We owe supplier
                  } else if (balanceType === 'receivable') {
                    initialCurrentBalance = -openingBalanceAmount; // Supplier owes us
                  }
                }

                db.run(
                  'INSERT INTO suppliers (name, phone, email, address, opening_balance, opening_balance_type, opening_balance_date, current_balance) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
                  [name.trim(), phone || null, null, address || null, openingBalanceValue, openingBalanceTypeValue, openingBalanceDateValue, initialCurrentBalance],
                  function(err) {
                    if (err) {
                      if (err.code === 'SQLITE_BUSY' && attempts > 0) {
                        // Retry with exponential backoff
                        setTimeout(() => insertSupplier(attempts - 1, delay * 2), delay);
                        return;
                      }
                      console.error('Error creating supplier:', err);
                      db.run('ROLLBACK', () => {
                        reject(err);
                      });
                      return;
                    }

                  const supplierId = this.lastID;

                  // Create payables/receivables entry for opening balance (for audit trail)
                  // Note: opening_balance is already stored in the suppliers table, and current_balance is already initialized
                  if (balanceType && balanceType !== 'nil' && openingBalance && openingBalanceDate) {
                    const openingBalanceAmount = parseFloat(openingBalance);
                    const prType = balanceType; // receivable or payable
                    
                    db.run(
                      `INSERT INTO payables_receivables (
                        type, account_type, account_id, transaction_id, invoice_number,
                        original_amount, paid_amount, balance_amount, due_date, status, priority, description, notes
                      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                      [
                        prType, 'supplier', supplierId, null, `OPEN-BAL-SUP-${supplierId}`,
                        openingBalanceAmount, 0, openingBalanceAmount, openingBalanceDate, 'pending', 'normal',
                        `Opening balance for ${name.trim()}`, notes || 'Opening balance entry'
                      ],
                      function(err) {
                        if (err) {
                          console.error('Error creating payables/receivables entry:', err);
                          db.run('ROLLBACK', () => {
                            reject(err);
                          });
                          return;
                        }

                        // Commit transaction
                        // Note: current_balance was already initialized from opening_balance during INSERT
                        db.run('COMMIT', (err) => {
                          if (err) {
                            console.error('Error committing transaction:', err);
                            db.run('ROLLBACK', () => {
                              reject(err);
                            });
                            return;
                          }
                          resolve(supplierId);
                        });
                      }
                    );
                  } else {
                    // No opening balance - just commit
                    db.run('COMMIT', (err) => {
                      if (err) {
                        console.error('Error committing transaction:', err);
                        db.run('ROLLBACK', () => {
                          reject(err);
                        });
                        return;
                      }
                      resolve(supplierId);
                    });
                  }
                });
              };
              insertSupplier();
            });
          });
        }, 100); // Small delay to allow pending operations to complete
      });
  }

  async updateSupplier(id, data) {
    // Only allow fields that exist in the suppliers table schema
    // Opening balance can be updated if explicitly provided (for accounts with no transactions)
    const allowedFields = ['name', 'phone', 'email', 'address', 'current_balance', 'opening_balance', 'opening_balance_type', 'opening_balance_date'];
    const fields = [];
    const values = [];
    
    // Check if opening balance fields are being updated (including when only type changes receivable<->payable)
    const hasBalanceAmount = ('openingBalance' in data || 'opening_balance' in data) && (data.openingBalance !== undefined || data.opening_balance !== undefined);
    const hasBalanceType = ('openingBalanceType' in data || 'opening_balance_type' in data) && (data.openingBalanceType !== undefined || data.opening_balance_type !== undefined);
    const updateOpeningBalance = hasBalanceAmount || hasBalanceType;
    const openingBalance = data.openingBalance !== undefined ? data.openingBalance : (data.opening_balance !== undefined ? data.opening_balance : null);
    const openingBalanceType = data.openingBalanceType ?? data.opening_balance_type ?? null;
    const openingBalanceDate = data.openingBalanceDate !== undefined ? data.openingBalanceDate : (data.opening_balance_date !== undefined ? data.opening_balance_date : null);

    // If opening balance is being updated, fetch existing supplier data to preserve type/date if not provided
    let existingSupplier = null;
    if (updateOpeningBalance && (openingBalanceType === null || openingBalanceType === undefined || openingBalanceDate === null || openingBalanceDate === undefined)) {
      existingSupplier = await this.getSupplier(id);
    }

    Object.keys(data).forEach((key) => {
      // Skip 'id' but allow opening balance fields if provided
      // Only include fields that exist in the schema and are allowed to be updated
      if (key !== 'id' && allowedFields.includes(key)) {
        // Map camelCase to snake_case for database
        const dbKey = key === 'openingBalance' ? 'opening_balance' :
                     key === 'openingBalanceType' ? 'opening_balance_type' :
                     key === 'openingBalanceDate' ? 'opening_balance_date' : key;
        fields.push(`${dbKey} = ?`);
        // Explicitly handle null values for opening_balance_date
        if (dbKey === 'opening_balance_date' && (data[key] === null || data[key] === '')) {
          values.push(null);
        } else if (dbKey === 'opening_balance') {
          // Ensure opening_balance is always a number
          const numValue = typeof data[key] === 'string' ? parseFloat(data[key]) || 0 : (data[key] || 0);
          values.push(numValue);
        } else {
          values.push(data[key]);
        }
      }
    });
    
    // If opening balance is being updated, ensure all three fields are included
    if (updateOpeningBalance) {
      // Check if opening_balance field is already in the update
      const hasOpeningBalance = fields.some(f => f.includes('opening_balance ='));
      const hasOpeningBalanceType = fields.some(f => f.includes('opening_balance_type ='));
      const hasOpeningBalanceDate = fields.some(f => f.includes('opening_balance_date ='));
      
      // Add missing opening balance fields, using existing values if not provided
      // Always ensure opening_balance is included in the update
      if (!hasOpeningBalance) {
        fields.push('opening_balance = ?');
        // Ensure we use the provided value, or 0 if not provided
        const finalAmount = openingBalance !== null && openingBalance !== undefined 
          ? (typeof openingBalance === 'string' ? parseFloat(openingBalance) || 0 : openingBalance)
          : 0;
        values.push(finalAmount);
      } else {
        // If already in fields, ensure the value is a number
        const index = fields.findIndex(f => f.includes('opening_balance ='));
        if (index !== -1) {
          const valueIndex = fields.slice(0, index).reduce((acc, f) => acc + 1, 0);
          if (values[valueIndex] !== undefined) {
            values[valueIndex] = typeof values[valueIndex] === 'string' 
              ? parseFloat(values[valueIndex]) || 0 
              : values[valueIndex];
          }
        }
      }
      if (!hasOpeningBalanceType) {
        fields.push('opening_balance_type = ?');
        // Use existing type if not provided, otherwise default to 'nil'
        const finalType = openingBalanceType !== null && openingBalanceType !== undefined 
          ? openingBalanceType 
          : (existingSupplier?.opening_balance_type || 'nil');
        values.push(finalType);
      }
      if (!hasOpeningBalanceDate) {
        fields.push('opening_balance_date = ?');
        // Use existing date if not provided
        const finalDate = openingBalanceDate !== null && openingBalanceDate !== undefined 
          ? openingBalanceDate 
          : (existingSupplier?.opening_balance_date || null);
        values.push(finalDate);
      }
    }

    if (fields.length === 0) return { id, ...data };

    fields.push('updated_at = CURRENT_TIMESTAMP');
    values.push(id);

    await this.run(
      `UPDATE suppliers SET ${fields.join(', ')} WHERE id = ?`,
      values
    );
    
    // If opening balance is being updated, also update the payables/receivables entry and recalculate current balance
    if (updateOpeningBalance) {
      // Get existing supplier data to use existing type/date if not provided
      const supplier = await this.getSupplier(id);
      const finalOpeningBalanceType = openingBalanceType !== null && openingBalanceType !== undefined 
        ? openingBalanceType 
        : (supplier?.opening_balance_type || 'nil');
      const finalOpeningBalanceDate = openingBalanceDate !== null && openingBalanceDate !== undefined 
        ? openingBalanceDate 
        : (supplier?.opening_balance_date || null);
      const todayDate = new Date().toISOString().split('T')[0];
      const effectiveDate = finalOpeningBalanceDate || todayDate;
      const openingBalanceAmount = parseFloat(openingBalance ?? supplier?.opening_balance ?? 0) || 0;
      
      // Delete old opening balance PR entry
      await this.run(
        `DELETE FROM payables_receivables 
         WHERE account_type = 'supplier' 
         AND account_id = ? 
         AND invoice_number LIKE 'OPEN-BAL-SUP-%'`,
        [id]
      );
      
      // Check if there are any other PR entries besides opening balance (to determine if we should recalculate)
      const otherPRs = await new Promise((resolve, reject) => {
        this.db.all(
          `SELECT COUNT(*) as count FROM payables_receivables 
           WHERE account_type = 'supplier' 
           AND account_id = ? 
           AND invoice_number NOT LIKE 'OPEN-BAL-SUP-%'`,
          [id],
          (err, rows) => {
            if (err) reject(err);
            else resolve(rows && rows[0] ? (rows[0].count ?? 0) : 0);
          }
        );
      });
      
      // Create new opening balance PR entry if not nil (use fallback date so we always create when needed)
      if (finalOpeningBalanceType && finalOpeningBalanceType !== 'nil') {
        if (openingBalanceAmount > 0) {
          const prType = finalOpeningBalanceType; // receivable or payable
          
          await this.run(
            `INSERT INTO payables_receivables (
              type, account_type, account_id, transaction_id, invoice_number,
              original_amount, paid_amount, balance_amount, due_date, status, priority, description, notes
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              prType, 'supplier', id, null, `OPEN-BAL-SUP-${id}`,
              openingBalanceAmount, 0, openingBalanceAmount, effectiveDate, 'pending', 'normal',
              `Opening balance for ${supplier?.name || 'Supplier'}`, 'Opening balance entry'
            ]
          );
        }
        
        // If no other transactions, recalculate current balance based on opening balance
        if (otherPRs === 0) {
          let newCurrentBalance = 0;
          if (finalOpeningBalanceType === 'payable') {
            newCurrentBalance = openingBalanceAmount; // We owe them
          } else if (finalOpeningBalanceType === 'receivable') {
            newCurrentBalance = -openingBalanceAmount; // They owe us
          }
          await this.run(
            'UPDATE suppliers SET current_balance = ? WHERE id = ?',
            [newCurrentBalance, id]
          );
        }
      } else if (finalOpeningBalanceType === 'nil' || finalOpeningBalanceType === null) {
        // If set to nil, reset current balance to 0 if no other transactions
        if (otherPRs === 0) {
          await this.run(
            'UPDATE suppliers SET current_balance = 0 WHERE id = ?',
            [id]
          );
        }
      }
    }
    
    return { id, ...data };
  }

  async deleteSupplier(id) {
    // First, get all payables/receivables entries for this supplier
    const prEntries = await new Promise((resolve, reject) => {
      this.db.all(
        'SELECT id FROM payables_receivables WHERE account_type = ? AND account_id = ?',
        ['supplier', id],
        (err, rows) => {
          if (err) reject(err);
          else resolve(rows);
        }
      );
    });
    
    // Delete payments linked to these payables/receivables entries
    for (const pr of prEntries) {
      await this.run('DELETE FROM payments WHERE payable_receivable_id = ?', [pr.id]);
    }
    
    // Delete related payables/receivables entries
    await this.run(
      'DELETE FROM payables_receivables WHERE account_type = ? AND account_id = ?',
      ['supplier', id]
    );
    
    // Delete related balance change history
    await this.run(
      'DELETE FROM balance_change_history WHERE account_type = ? AND account_id = ?',
      ['supplier', id]
    );
    
    // Update transactions to remove supplier references (set to null)
    await this.run(
      'UPDATE transactions SET from_account_id = NULL WHERE from_account_type = ? AND from_account_id = ?',
      ['supplier', id]
    );
    await this.run(
      'UPDATE transactions SET to_account_id = NULL WHERE to_account_type = ? AND to_account_id = ?',
      ['supplier', id]
    );
    
    // Delete the supplier
    await this.run('DELETE FROM suppliers WHERE id = ?', [id]);
    return true;
  }

  // Employee operations
  async getEmployees() {
    return this.getAll('employees');
  }

  async getEmployee(id) {
    return this.get('employees', id);
  }

  async addEmployee(data) {
    const { name, phone, email, address, position, salary, hire_date, hireDate, openingBalance, balanceType, openingBalanceDate, notes, status, type } = data;
    
    // Validate required fields
    // 1. Name is always required
    if (!name || !name.trim()) {
      throw new Error('Name is required');
    }

    // 2. Balance Type is always required
    if (!balanceType) {
      throw new Error('Balance Type is required');
    }

    // Validate balanceType value
    if (!['nil', 'receivable', 'payable'].includes(balanceType)) {
      throw new Error('Balance Type must be "nil", "receivable", or "payable"');
    }

    // 3. If balanceType is not 'nil', openingBalance is required
    // openingBalanceDate is optional - will default to today if not provided
    let finalOpeningBalanceDate = openingBalanceDate;
    
    if (balanceType !== 'nil') {
      if (!openingBalance || openingBalance === '' || openingBalance === null || openingBalance === undefined) {
        throw new Error('Opening Balance Amount is required when Balance Type is selected');
      }

      const openingBalanceAmount = parseFloat(openingBalance);
      if (isNaN(openingBalanceAmount) || openingBalanceAmount < 0) {
        throw new Error('Opening Balance Amount must be a valid positive number');
      }

      // If date is not provided, use today's date as default
      if (!openingBalanceDate || openingBalanceDate === '' || openingBalanceDate === null || openingBalanceDate === undefined) {
        finalOpeningBalanceDate = new Date().toISOString().split('T')[0]; // Use today's date in YYYY-MM-DD format
      } else {
        // Validate date format if provided
        const dateObj = new Date(openingBalanceDate);
        if (isNaN(dateObj.getTime())) {
          throw new Error('Date of Opening Balance must be a valid date');
        }
        finalOpeningBalanceDate = openingBalanceDate;
      }
    }
    
    // Use hireDate if provided, otherwise use hire_date
    const hireDateValue = hireDate || hire_date || null;
    const salaryValue = salary ? parseFloat(salary) : 0;

    // Use explicit transaction to ensure atomic operations and prevent locks
    // Capture db reference to avoid context issues in callbacks
    const db = this.db;
    
    return new Promise((resolve, reject) => {
      // Add a small delay to allow any pending operations to complete
      setTimeout(() => {
        db.serialize(() => {
          // Begin transaction
          db.run('BEGIN TRANSACTION', function(err) {
            if (err) {
              console.error('Error beginning transaction:', err);
              reject(err);
              return;
            }

            // Create employee record
            // Use retry logic for INSERT operation
            const insertEmployee = (attempts = 5, delay = 200) => {
              // Calculate opening balance values
              let openingBalanceValue = 0;
              let openingBalanceTypeValue = null;
              let openingBalanceDateValue = null;
              let initialCurrentBalance = 0;

              if (balanceType && balanceType !== 'nil' && openingBalance) {
                const openingBalanceAmount = parseFloat(openingBalance);
                openingBalanceValue = openingBalanceAmount;
                openingBalanceTypeValue = balanceType;
                openingBalanceDateValue = finalOpeningBalanceDate;
                
                // Initialize current_balance from opening_balance
                // For employees: payable = positive, receivable = negative
                if (balanceType === 'payable') {
                  initialCurrentBalance = openingBalanceAmount; // We owe employee
                } else if (balanceType === 'receivable') {
                  initialCurrentBalance = -openingBalanceAmount; // Employee owes us
                }
              }

              db.run(
                'INSERT INTO employees (name, phone, email, address, position, salary, hire_date, opening_balance, opening_balance_type, opening_balance_date, current_balance) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
                [name.trim(), phone || null, email || null, address || null, position || null, salaryValue, hireDateValue, openingBalanceValue, openingBalanceTypeValue, openingBalanceDateValue, initialCurrentBalance],
                function(err) {
                  if (err) {
                    if (err.code === 'SQLITE_BUSY' && attempts > 0) {
                      // Retry with exponential backoff
                      setTimeout(() => insertEmployee(attempts - 1, delay * 2), delay);
                      return;
                    }
                    console.error('Error creating employee:', err);
                    db.run('ROLLBACK', () => {
                      reject(err);
                    });
                    return;
                  }

                  const employeeId = this.lastID;

                  // Create payables/receivables entry for opening balance (for audit trail)
                  // Note: opening_balance is already stored in the employees table, and current_balance is already initialized
                  if (balanceType && balanceType !== 'nil' && openingBalance) {
                    const openingBalanceAmount = parseFloat(openingBalance);
                    const prType = balanceType; // receivable or payable
                    
                    db.run(
                      `INSERT INTO payables_receivables (
                        type, account_type, account_id, transaction_id, invoice_number,
                        original_amount, paid_amount, balance_amount, due_date, status, priority, description, notes
                      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                      [
                        prType, 'employee', employeeId, null, `OPEN-BAL-EMP-${employeeId}`,
                        openingBalanceAmount, 0, openingBalanceAmount, finalOpeningBalanceDate, 'pending', 'normal',
                        `Opening balance for ${name.trim()}`, notes || 'Opening balance entry'
                      ],
                      function(err) {
                        if (err) {
                          console.error('Error creating payables/receivables entry:', err);
                          db.run('ROLLBACK', () => {
                            reject(err);
                          });
                          return;
                        }

                        // Commit transaction
                        // Note: current_balance was already initialized from opening_balance during INSERT
                        db.run('COMMIT', (err) => {
                          if (err) {
                            console.error('Error committing transaction:', err);
                            db.run('ROLLBACK', () => {
                              reject(err);
                            });
                            return;
                          }
                          resolve(employeeId);
                        });
                      }
                    );
                  } else {
                    // No opening balance - just commit
                    db.run('COMMIT', (err) => {
                      if (err) {
                        console.error('Error committing transaction:', err);
                        db.run('ROLLBACK', () => {
                          reject(err);
                        });
                        return;
                      }
                      resolve(employeeId);
                    });
                  }
                });
              };
              insertEmployee();
            });
          });
        }, 100); // Small delay to allow pending operations to complete
      });
  }

  async updateEmployee(id, data) {
    // Only allow fields that exist in the employees table schema
    // Opening balance can be updated if explicitly provided (for accounts with no transactions)
    // Map camelCase fields to snake_case database fields
    const fieldMapping = {
      'name': 'name',
      'phone': 'phone',
      'email': 'email',
      'address': 'address',
      'position': 'position',
      'salary': 'salary',
      'hireDate': 'hire_date',
      'hire_date': 'hire_date',
      'current_balance': 'current_balance',
      'last_payment_date': 'last_payment_date',
      'opening_balance': 'opening_balance',
      'openingBalance': 'opening_balance',
      'opening_balance_type': 'opening_balance_type',
      'openingBalanceType': 'opening_balance_type'
    };
    
    const fields = [];
    const values = [];
    
    // Check if opening balance fields are being updated (including when only type changes receivable<->payable)
    const hasBalanceAmount = ('openingBalance' in data || 'opening_balance' in data) && (data.openingBalance !== undefined || data.opening_balance !== undefined);
    const hasBalanceType = ('openingBalanceType' in data || 'opening_balance_type' in data) && (data.openingBalanceType !== undefined || data.opening_balance_type !== undefined);
    const updateOpeningBalance = hasBalanceAmount || hasBalanceType;
    const openingBalance = data.openingBalance !== undefined ? data.openingBalance : (data.opening_balance !== undefined ? data.opening_balance : null);
    const openingBalanceType = data.openingBalanceType ?? data.opening_balance_type ?? null;

    // If opening balance is being updated, fetch existing employee data to preserve type if not provided
    let existingEmployee = null;
    if (updateOpeningBalance && (openingBalanceType === null || openingBalanceType === undefined)) {
      existingEmployee = await this.getEmployee(id);
    }

    Object.keys(data).forEach((key) => {
      // Skip 'id' but allow opening balance fields if provided
      // Only include fields that exist in the schema and are allowed to be updated
      if (key !== 'id' && fieldMapping[key]) {
        const dbField = fieldMapping[key];
        fields.push(`${dbField} = ?`);
        // Ensure opening_balance is always a number
        if (dbField === 'opening_balance') {
          const numValue = typeof data[key] === 'string' ? parseFloat(data[key]) || 0 : (data[key] || 0);
          values.push(numValue);
        } else {
          values.push(data[key]);
        }
      }
    });
    
    // If opening balance (advance salary) is being updated, ensure both fields are included
    if (updateOpeningBalance) {
      // Check if opening_balance field is already in the update
      const hasOpeningBalance = fields.some(f => f.includes('opening_balance ='));
      const hasOpeningBalanceType = fields.some(f => f.includes('opening_balance_type ='));
      
      // Add missing opening balance fields, using existing values if not provided
      // Always ensure opening_balance is included in the update
      if (!hasOpeningBalance) {
        fields.push('opening_balance = ?');
        // Ensure we use the provided value, or 0 if not provided
        const finalAmount = openingBalance !== null && openingBalance !== undefined 
          ? (typeof openingBalance === 'string' ? parseFloat(openingBalance) || 0 : openingBalance)
          : 0;
        values.push(finalAmount);
      } else {
        // If already in fields, ensure the value is a number
        const index = fields.findIndex(f => f.includes('opening_balance ='));
        if (index !== -1) {
          const valueIndex = fields.slice(0, index).reduce((acc, f) => acc + 1, 0);
          if (values[valueIndex] !== undefined) {
            values[valueIndex] = typeof values[valueIndex] === 'string' 
              ? parseFloat(values[valueIndex]) || 0 
              : values[valueIndex];
          }
        }
      }
      if (!hasOpeningBalanceType) {
        fields.push('opening_balance_type = ?');
        // Use existing type if not provided, otherwise default to 'nil'
        const finalType = openingBalanceType !== null && openingBalanceType !== undefined 
          ? openingBalanceType 
          : (existingEmployee?.opening_balance_type || 'nil');
        values.push(finalType);
      }
    }

    if (fields.length === 0) return { id, ...data };

    fields.push('updated_at = CURRENT_TIMESTAMP');
    values.push(id);

    await this.run(
      `UPDATE employees SET ${fields.join(', ')} WHERE id = ?`,
      values
    );
    
    // If opening balance is being updated, also update the payables/receivables entry and recalculate current balance
    if (updateOpeningBalance) {
      // Get existing employee data to use existing type if not provided
      const employee = await this.getEmployee(id);
      const finalOpeningBalanceType = openingBalanceType !== null && openingBalanceType !== undefined 
        ? openingBalanceType 
        : (employee?.opening_balance_type || 'nil');
      
      // Delete old opening balance PR entry
      await this.run(
        `DELETE FROM payables_receivables 
         WHERE account_type = 'employee' 
         AND account_id = ? 
         AND invoice_number LIKE 'OPEN-BAL-EMP-%'`,
        [id]
      );
      
      // Check if there are any other PR entries besides opening balance (to determine if we should recalculate)
      const otherPRs = await new Promise((resolve, reject) => {
        this.db.all(
          `SELECT COUNT(*) as count FROM payables_receivables 
           WHERE account_type = 'employee' 
           AND account_id = ? 
           AND invoice_number NOT LIKE 'OPEN-BAL-EMP-%'`,
          [id],
          (err, rows) => {
            if (err) reject(err);
            else resolve(rows && rows[0] ? (rows[0].count ?? 0) : 0);
          }
        );
      });
      
      const openingBalanceAmount = parseFloat(openingBalance ?? employee?.opening_balance ?? 0) || 0;
      
      // Create new opening balance PR entry if not nil
      if (finalOpeningBalanceType && finalOpeningBalanceType !== 'nil') {
        if (openingBalanceAmount > 0) {
          const prType = finalOpeningBalanceType; // receivable or payable
          
          await this.run(
            `INSERT INTO payables_receivables (
              type, account_type, account_id, transaction_id, invoice_number,
              original_amount, paid_amount, balance_amount, due_date, status, priority, description, notes
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              prType, 'employee', id, null, `OPEN-BAL-EMP-${id}`,
              openingBalanceAmount, 0, openingBalanceAmount, employee?.hire_date || new Date().toISOString().split('T')[0], 'pending', 'normal',
              `Opening balance for ${employee?.name || 'Employee'}`, 'Opening balance entry'
            ]
          );
        }
        
        // If no other transactions, recalculate current balance based on opening balance
        if (otherPRs === 0) {
          let newCurrentBalance = 0;
          if (finalOpeningBalanceType === 'payable') {
            newCurrentBalance = openingBalanceAmount; // We owe them
          } else if (finalOpeningBalanceType === 'receivable') {
            newCurrentBalance = -openingBalanceAmount; // They owe us
          }
          await this.run(
            'UPDATE employees SET current_balance = ? WHERE id = ?',
            [newCurrentBalance, id]
          );
        }
      } else if (finalOpeningBalanceType === 'nil' || finalOpeningBalanceType === null) {
        // If set to nil, reset current balance to 0 if no other transactions
        if (otherPRs === 0) {
          await this.run(
            'UPDATE employees SET current_balance = 0 WHERE id = ?',
            [id]
          );
        }
      }
    }
    
    return { id, ...data };
  }

  async deleteEmployee(id) {
    // Use a transaction to ensure all deletions happen atomically
    const db = this.db;
    return new Promise((resolve, reject) => {
      db.serialize(() => {
        // Begin transaction
        db.run('BEGIN TRANSACTION', (err) => {
          if (err) {
            console.error('Error beginning transaction for deleteEmployee:', err);
            reject(err);
            return;
          }

          // Delete related salary increments first (has foreign key constraint)
          db.run('DELETE FROM salary_increments WHERE employee_id = ?', [id], (err) => {
            if (err) {
              console.error('Error deleting salary increments:', err);
              db.run('ROLLBACK', () => reject(err));
              return;
            }

            // Delete related salary payments (check if table exists first)
            db.run('DELETE FROM salary_payments WHERE employee_id = ?', [id], (err) => {
              // Ignore error if table doesn't exist
              if (err && !err.message.includes('no such table')) {
                console.error('Error deleting salary payments:', err);
                db.run('ROLLBACK', () => reject(err));
                return;
              }

              // Get all payables/receivables entries for this employee
              db.all(
                'SELECT id FROM payables_receivables WHERE account_type = ? AND account_id = ?',
                ['employee', id],
                (err, prEntries) => {
                  if (err) {
                    console.error('Error fetching payables/receivables:', err);
                    db.run('ROLLBACK', () => reject(err));
                    return;
                  }

                  // Delete payments linked to these payables/receivables entries
                  if (prEntries.length === 0) {
                    proceedWithDeletion();
                  } else {
                    let completed = 0;
                    prEntries.forEach((pr) => {
                      db.run('DELETE FROM payments WHERE payable_receivable_id = ?', [pr.id], (err) => {
                        if (err) {
                          console.error('Error deleting payment:', err);
                          db.run('ROLLBACK', () => reject(err));
                          return;
                        }
                        completed++;
                        if (completed === prEntries.length) {
                          proceedWithDeletion();
                        }
                      });
                    });
                  }

                  function proceedWithDeletion() {
                    // Delete related payables/receivables entries
                    db.run(
                      'DELETE FROM payables_receivables WHERE account_type = ? AND account_id = ?',
                      ['employee', id],
                      (err) => {
                        if (err) {
                          console.error('Error deleting payables/receivables:', err);
                          db.run('ROLLBACK', () => reject(err));
                          return;
                        }

                        // Delete related balance change history
                        db.run(
                          'DELETE FROM balance_change_history WHERE account_type = ? AND account_id = ?',
                          ['employee', id],
                          (err) => {
                            if (err) {
                              // Ignore error if table doesn't exist
                              if (!err.message.includes('no such table')) {
                                console.error('Error deleting balance change history:', err);
                                db.run('ROLLBACK', () => reject(err));
                                return;
                              }
                            }

                            // Update transactions to remove employee references (set to null)
                            db.run(
                              'UPDATE transactions SET from_account_id = NULL WHERE from_account_type = ? AND from_account_id = ?',
                              ['employee', id],
                              (err) => {
                                if (err) {
                                  console.error('Error updating transactions (from_account):', err);
                                  db.run('ROLLBACK', () => reject(err));
                                  return;
                                }

                                db.run(
                                  'UPDATE transactions SET to_account_id = NULL WHERE to_account_type = ? AND to_account_id = ?',
                                  ['employee', id],
                                  (err) => {
                                    if (err) {
                                      console.error('Error updating transactions (to_account):', err);
                                      db.run('ROLLBACK', () => reject(err));
                                      return;
                                    }

                                    // Finally, delete the employee
                                    db.run('DELETE FROM employees WHERE id = ?', [id], (err) => {
                                      if (err) {
                                        console.error('Error deleting employee:', err);
                                        db.run('ROLLBACK', () => reject(err));
                                        return;
                                      }

                                      // Commit transaction
                                      db.run('COMMIT', (err) => {
                                        if (err) {
                                          console.error('Error committing transaction:', err);
                                          reject(err);
                                          return;
                                        }
                                        resolve(true);
                                      });
                                    });
                                  }
                                );
                              }
                            );
                          }
                        );
                      }
                    );
                  }
                }
              );
            });
          });
        });
      });
    });
  }

  // Salary Payment operations
  async addSalaryPayment(data) {
    const { employee_id, payment_date, amount, salary_period_start, salary_period_end, notes } = data;
    const result = await this.run(
      'INSERT INTO salary_payments (employee_id, payment_date, amount, salary_period_start, salary_period_end, notes) VALUES (?, ?, ?, ?, ?, ?)',
      [employee_id, payment_date, amount, salary_period_start, salary_period_end, notes]
    );
    
    // Update employee's current_balance and last_payment_date
    await this.run(
      'UPDATE employees SET current_balance = current_balance - ?, last_payment_date = ? WHERE id = ?',
      [amount, payment_date, employee_id]
    );
    
    return result.id;
  }

  async getSalaryPayments(employee_id) {
    return new Promise((resolve, reject) => {
      this.db.all(
        'SELECT * FROM salary_payments WHERE employee_id = ? ORDER BY payment_date DESC',
        [employee_id],
        (err, rows) => {
          if (err) reject(err);
          else resolve(rows);
        }
      );
    });
  }

  // Salary Increment operations
  async addSalaryIncrement(data) {
    const { employee_id, increment_date, old_salary, new_salary, increment_amount, increment_percentage, notes } = data;
    
    // Update employee's current salary
    await this.run(
      'UPDATE employees SET salary = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [new_salary, employee_id]
    );
    
    // Insert salary increment record
    const result = await this.run(
      'INSERT INTO salary_increments (employee_id, increment_date, old_salary, new_salary, increment_amount, increment_percentage, notes) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [employee_id, increment_date, old_salary, new_salary, increment_amount, increment_percentage || null, notes || null]
    );
    
    return result.id;
  }

  async getSalaryIncrements(employee_id) {
    return new Promise((resolve, reject) => {
      this.db.all(
        'SELECT * FROM salary_increments WHERE employee_id = ? ORDER BY increment_date DESC, created_at DESC',
        [employee_id],
        (err, rows) => {
          if (err) reject(err);
          else resolve(rows);
        }
      );
    });
  }

  async getAllSalaryIncrements() {
    return new Promise((resolve, reject) => {
      this.db.all(
        'SELECT si.*, e.name as employee_name FROM salary_increments si LEFT JOIN employees e ON si.employee_id = e.id ORDER BY si.increment_date DESC, si.created_at DESC',
        [],
        (err, rows) => {
          if (err) reject(err);
          else resolve(rows);
        }
      );
    });
  }

  async getSalaryIncrement(id) {
    return new Promise((resolve, reject) => {
      this.db.get(
        'SELECT * FROM salary_increments WHERE id = ?',
        [id],
        (err, row) => {
          if (err) reject(err);
          else resolve(row);
        }
      );
    });
  }

  async deleteSalaryIncrement(id) {
    // Get the increment to restore old salary if needed
    const increment = await this.getSalaryIncrement(id);
    if (!increment) {
      throw new Error('Salary increment not found');
    }
    
    // Check if this is the most recent increment for this employee
    const allIncrements = await this.getSalaryIncrements(increment.employee_id);
    const mostRecent = allIncrements[0];
    
    // If deleting the most recent increment, restore the previous salary
    if (mostRecent && mostRecent.id === id) {
      const previousIncrement = allIncrements[1];
      const salaryToRestore = previousIncrement ? previousIncrement.new_salary : increment.old_salary;
      
      await this.run(
        'UPDATE employees SET salary = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        [salaryToRestore, increment.employee_id]
      );
    }
    
    // Delete the increment record
    await this.run('DELETE FROM salary_increments WHERE id = ?', [id]);
    return true;
  }

  async getAllSalaryPayments() {
    return this.getAll('salary_payments');
  }

  // Vehicle operations
  async getVehicles() {
    return this.getAll('vehicles');
  }

  async getVehicle(id) {
    return this.get('vehicles', id);
  }

  async addVehicle(data) {
    const { plate_number, make, model, year, driver_name, driver_phone } = data;
    const result = await this.run(
      'INSERT INTO vehicles (plate_number, make, model, year, driver_name, driver_phone) VALUES (?, ?, ?, ?, ?, ?)',
      [plate_number, make, model, year, driver_name, driver_phone]
    );
    return result.id;
  }

  async updateVehicle(id, data) {
    const fields = [];
    const values = [];

    Object.keys(data).forEach((key) => {
      if (key !== 'id') {
        fields.push(`${key} = ?`);
        values.push(data[key]);
      }
    });

    if (fields.length === 0) return { id, ...data };

    fields.push('updated_at = CURRENT_TIMESTAMP');
    values.push(id);

    await this.run(
      `UPDATE vehicles SET ${fields.join(', ')} WHERE id = ?`,
      values
    );
    return { id, ...data };
  }

  async deleteVehicle(id) {
    await this.run('DELETE FROM vehicles WHERE id = ?', [id]);
    return true;
  }

  // Cashbook – dynamic categories (Income, Transfer In/Out, Adjustment; Expense uses expense_categories)
  async ensureCashbookCategoriesTable() {
    await this.run(`CREATE TABLE IF NOT EXISTS cashbook_categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      type TEXT NOT NULL,
      name TEXT NOT NULL,
      sort_order INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);
    const cashbookCatCount = await new Promise((res, rej) => {
      this.db.get('SELECT COUNT(*) as c FROM cashbook_categories', (err, row) => err ? rej(err) : res(row ? row.c : 0));
    }).catch(() => 0);
    if (cashbookCatCount === 0) {
      const defaults = [
        ['Income', 'Sales'], ['Income', 'Commission'], ['Income', 'Interest'], ['Income', 'Refund'], ['Income', 'Other Income'],
        ['Transfer In', 'Bank Transfer'], ['Transfer In', 'Cash Deposit'], ['Transfer In', 'Loan'], ['Transfer In', 'Investment'],
        ['Transfer Out', 'Bank Transfer'], ['Transfer Out', 'Cash Withdrawal'], ['Transfer Out', 'Loan Repayment'], ['Transfer Out', 'Investment'], ['Transfer Out', 'Capital Drawing'],
        ['Adjustment', 'Stock Adjustment'], ['Adjustment', 'Correction'], ['Adjustment', 'Opening Balance'], ['Adjustment', 'Closing Balance']
      ];
      for (let i = 0; i < defaults.length; i++) {
        await this.run('INSERT INTO cashbook_categories (type, name, sort_order) VALUES (?, ?, ?)', [defaults[i][0], defaults[i][1], i]);
      }
    }
  }

  async getCashbookCategories() {
    await this.ensureCashbookCategoriesTable();
    const rows = await this.getAll('cashbook_categories');
    return (rows || []).sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
  }

  async addCashbookCategory(item) {
    await this.ensureCashbookCategoriesTable();
    const type = (item.type || '').toString();
    const name = (item.name || '').toString().trim();
    const sort_order = item.sort_order != null ? Number(item.sort_order) : 0;
    const result = await this.run(
      'INSERT INTO cashbook_categories (type, name, sort_order) VALUES (?, ?, ?)',
      [type, name, sort_order]
    );
    return { id: result.id, type, name, sort_order };
  }

  // Bank Account operations
  async getBankAccounts() {
    return this.getAll('bank_accounts');
  }

  async getBankAccount(id) {
    return this.get('bank_accounts', id);
  }

  async addBankAccount(data) {
    // Map frontend field names to database field names
    // Handle both camelCase and snake_case field names
    const name = (data.name || data.account_name || '').trim();
    const accountNumber = (data.accountNumber || data.account_number || '').trim() || null;
    const bankName = (data.bankName || data.bank_name || '').trim() || null;
    let accountType = data.accountType || data.account_type || 'cash';
    const openingBalance = parseFloat(data.openingBalance || data.currentBalance || data.current_balance || 0);
    const openingBalanceDate = data.openingBalanceDate || data.opening_balance_date || null;
    const notes = data.notes || null;
    
    // Map frontend account types to database account types
    // Frontend uses 'checking' for bank accounts, database uses 'bank'
    if (accountType === 'checking' || accountType === 'savings' || accountType === 'business') {
      accountType = 'bank';
    }
    
    // Validate required fields
    if (!name || name.length === 0) {
      console.error('Bank account data received:', data);
      throw new Error('Name is required');
    }

    // For bank accounts (not cash), validate bank name and account number
    if (accountType !== 'cash') {
      if (!bankName || bankName.length === 0) {
        throw new Error('Bank name is required for bank accounts');
      }
      if (!accountNumber || accountNumber.length === 0) {
        throw new Error('Account number is required for bank accounts');
      }
    }

    // Validate opening balance
    if (isNaN(openingBalance) || openingBalance < 0) {
      throw new Error('Opening balance must be a valid positive number');
    }

    // Use explicit transaction to ensure atomic operations
    const db = this.db;
    
    return new Promise((resolve, reject) => {
      // Add a small delay to allow any pending operations to complete
      setTimeout(() => {
        db.serialize(() => {
          // Begin transaction
          db.run('BEGIN TRANSACTION', function(err) {
            if (err) {
              console.error('Error beginning transaction:', err);
              reject(err);
              return;
            }

            // Create bank account record
            // Use retry logic for INSERT operation
            const insertBankAccount = (attempts = 5, delay = 200) => {
              // Ensure name is not empty before inserting
              const finalName = name.trim();
              if (!finalName || finalName.length === 0) {
                db.run('ROLLBACK', () => {
                  reject(new Error('Account name cannot be empty'));
                });
                return;
              }

              db.run(
                'INSERT INTO bank_accounts (account_name, account_number, bank_name, account_type, current_balance, is_owner, opening_balance_date, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
                [
                  finalName,
                  accountType === 'cash' ? null : (accountNumber || null),
                  accountType === 'cash' ? null : (bankName || null),
                  accountType === 'cash' ? 'cash' : 'bank',
                  openingBalance,
                  0, // is_owner default to 0
                  openingBalanceDate || null,
                  notes || null
                ],
                function(err) {
                  if (err) {
                    if (err.code === 'SQLITE_BUSY' && attempts > 0) {
                      // Retry with exponential backoff
                      setTimeout(() => insertBankAccount(attempts - 1, delay * 2), delay);
                      return;
                    }
                    console.error('Error creating bank account:', err);
                    db.run('ROLLBACK', () => {
                      reject(err);
                    });
                    return;
                  }

                  const bankAccountId = this.lastID;

                  // Commit transaction
                  db.run('COMMIT', (err) => {
                    if (err) {
                      console.error('Error committing transaction:', err);
                      db.run('ROLLBACK', () => {
                        reject(err);
                      });
                      return;
                    }
                    resolve(bankAccountId);
                  });
                }
              );
            };
            insertBankAccount();
          });
        });
      }, 100); // Small delay to allow pending operations to complete
    });
  }

  async updateBankAccount(id, data) {
    console.log(`💾 updateBankAccount: Updating account ID ${id} with data:`, JSON.stringify(data, null, 2));
    
    // Only allow fields that exist in the bank_accounts table schema
    const allowedFields = ['account_name', 'account_number', 'bank_name', 'account_type', 'current_balance', 'is_owner', 'opening_balance_date', 'notes'];
    const fieldMapping = {
      'name': 'account_name',
      'accountName': 'account_name',
      'accountNumber': 'account_number',
      'bankName': 'bank_name',
      'accountType': 'account_type',
      'currentBalance': 'current_balance',
      'current_balance': 'current_balance',
      'openingBalanceDate': 'opening_balance_date',
      'opening_balance_date': 'opening_balance_date',
      'notes': 'notes'
    };
    
    const fields = [];
    const values = [];

    Object.keys(data).forEach((key) => {
      if (key !== 'id') {
        // Map camelCase to snake_case if needed
        const dbField = fieldMapping[key] || key;
        
        // Only include fields that exist in the schema
        if (allowedFields.includes(dbField)) {
          if (dbField === 'is_owner') {
            fields.push(`${dbField} = ?`);
            values.push(data[key] ? 1 : 0);
          } else {
            fields.push(`${dbField} = ?`);
            // Ensure numeric values are properly formatted
            if (dbField === 'current_balance') {
              values.push(parseFloat(data[key]) || 0);
            } else {
            values.push(data[key]);
          }
          }
        } else {
          console.warn(`⚠️ Field "${key}" (mapped to "${dbField}") is not in allowed fields, skipping`);
        }
      }
    });

    if (fields.length === 0) {
      console.warn(`⚠️ No valid fields to update for bank account ${id}`);
      return { id, ...data };
    }

    fields.push('updated_at = CURRENT_TIMESTAMP');
    values.push(id);

    const sql = `UPDATE bank_accounts SET ${fields.join(', ')} WHERE id = ?`;
    console.log(`💾 Executing SQL: ${sql}`);
    console.log(`💾 Values:`, values);

    await this.run(sql, values);
    
    // Verify the update
    const verifyAccount = await this.getBankAccount(id);
    if (verifyAccount && data.current_balance !== undefined) {
      const expectedBalance = parseFloat(data.current_balance) || 0;
      const actualBalance = parseFloat(verifyAccount.current_balance) || 0;
      console.log(`✅ Bank account ${id} update verified: balance = ${actualBalance} (expected: ${expectedBalance})`);
    }
    
    return { id, ...data };
  }

  async deleteBankAccount(id) {
    await this.run('DELETE FROM bank_accounts WHERE id = ?', [id]);
    return true;
  }

  // Transaction operations
  async getTransactions() {
    return this.getAll('transactions');
  }

  async getTransaction(id) {
    return this.get('transactions', id);
  }

  async addTransaction(data) {
    const {
      type, reference_no, date, description, amount, total_amount, balance_amount,
      payment_method, status = 'completed', notes, from_account_type, from_account_id,
      to_account_type, to_account_id
    } = data;

    const result = await this.run(
      `INSERT INTO transactions (
        type, reference_no, date, description, amount, total_amount, balance_amount,
        payment_method, status, notes, from_account_type, from_account_id,
        to_account_type, to_account_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        type, reference_no, date, description, amount, total_amount, balance_amount,
        payment_method, status, notes, from_account_type, from_account_id,
        to_account_type, to_account_id
      ]
    );
    return result.id;
  }

  async updateTransaction(id, data) {
    const fields = [];
    const values = [];

    Object.keys(data).forEach((key) => {
      if (key !== 'id') {
        fields.push(`${key} = ?`);
        values.push(data[key]);
      }
    });

    if (fields.length === 0) return { id, ...data };

    fields.push('updated_at = CURRENT_TIMESTAMP');
    values.push(id);

    await this.run(
      `UPDATE transactions SET ${fields.join(', ')} WHERE id = ?`,
      values
    );
    return { id, ...data };
  }

  async deleteTransaction(id) {
    await this.run('DELETE FROM transactions WHERE id = ?', [id]);
    return true;
  }

  // Sales operations
  async getSales() {
    const sales = await this.getAll('sales');
    // Map database fields to frontend format and load vehicle details from sales_vehicles table
    return await Promise.all(sales.map(async (sale) => {
      // Map database snake_case fields to frontend camelCase fields
      const mappedSale = {
        id: sale.id,
        referenceNo: sale.reference_no,
        reference_no: sale.reference_no,
        date: sale.date,
        customerId: sale.customer_id,
        customer_id: sale.customer_id,
        customerName: sale.customer_name,
        customer_name: sale.customer_name,
        itemId: sale.item_id,
        item_id: sale.item_id,
        itemName: sale.item_name,
        item_name: sale.item_name,
        quantity: sale.quantity,
        weight: sale.quantity, // Map quantity to weight for frontend
        unit: sale.unit,
        unitPrice: sale.unit_price,
        unit_price: sale.unit_price,
        totalAmount: sale.total_amount,
        total_amount: sale.total_amount,
        itemsTotal: sale.items_total,
        items_total: sale.items_total,
        vehicleRentTotal: sale.vehicle_rent_total,
        vehicle_rent_total: sale.vehicle_rent_total,
        paidAmount: sale.paid_amount,
        paid_amount: sale.paid_amount,
        balanceAmount: sale.balance_amount,
        balance_amount: sale.balance_amount,
        paymentType: sale.payment_type,
        payment_type: sale.payment_type,
        paymentAmount: sale.payment_amount,
        payment_amount: sale.payment_amount,
        paymentAccountId: sale.payment_account_id === null ? 'cash' : sale.payment_account_id,
        payment_account_id: sale.payment_account_id,
        rentPayer: sale.rent_payer,
        rent_payer: sale.rent_payer,
        rentPaymentType: sale.rent_payment_type,
        rent_payment_type: sale.rent_payment_type,
        rentPaymentAmount: sale.rent_payment_amount,
        rent_payment_amount: sale.rent_payment_amount,
        rentPaymentAccountId: sale.rent_payment_account_id === null ? 'cash' : sale.rent_payment_account_id,
        rent_payment_account_id: sale.rent_payment_account_id,
        status: sale.status,
        notes: sale.notes,
        source: sale.source || 'vehicle',
        warehouse_name: sale.warehouse_name,
        warehouseName: sale.warehouse_name,
        tradeId: sale.trade_id,
        trade_id: sale.trade_id,
        shippingAddress: sale.shipping_address || null,
        shipping_address: sale.shipping_address || null,
        createdAt: sale.created_at,
        created_at: sale.created_at,
        updatedAt: sale.updated_at,
        updated_at: sale.updated_at
      };
      
      // Load vehicles from sales_vehicles table (proper relational storage)
      try {
        const salesVehicles = await this.query('sales_vehicles', { sale_id: sale.id });
        if (salesVehicles && salesVehicles.length > 0) {
          mappedSale.trucks = salesVehicles.map(sv => ({
            vehicleNumber: sv.vehicle_number,
            weight: sv.weight,
            vehicleRent: sv.vehicle_rent
          }));
          
          // Calculate total vehicle rent
          const totalRent = salesVehicles.reduce((sum, sv) => sum + (parseFloat(sv.vehicle_rent) || 0), 0);
          mappedSale.vehicleRent = totalRent;
          mappedSale.vehicle_rent = totalRent;
          
          // Set vehicleNumber for backward compatibility (first vehicle or combined)
          if (salesVehicles.length === 1) {
            mappedSale.vehicleNumber = salesVehicles[0].vehicle_number;
          } else if (salesVehicles.length > 1) {
            mappedSale.vehicleNumber = salesVehicles.map(sv => sv.vehicle_number).filter(Boolean).join(', ');
          }
        }
      } catch (error) {
        console.warn(`Error loading vehicles for sale ${sale.id}:`, error);
      }
      
      // Parse additional data from notes if present (for backward compatibility with old records)
      if (sale.notes) {
        try {
          const notesMatch = sale.notes.match(/Additional Data: ({.*})/s);
          if (notesMatch) {
            const additionalData = JSON.parse(notesMatch[1]);
            
            // Only use JSON data if new columns are not set (backward compatibility)
            if (!mappedSale.vehicleRent && additionalData.vehicleRent !== undefined) {
              mappedSale.vehicleRent = parseFloat(additionalData.vehicleRent) || 0;
              mappedSale.vehicle_rent = mappedSale.vehicleRent;
            }
            
            if (!mappedSale.vehicleNumber && additionalData.vehicleNumber) {
              mappedSale.vehicleNumber = additionalData.vehicleNumber;
            }
            
            if (!mappedSale.rentPayer && additionalData.rentPayer) {
              mappedSale.rentPayer = additionalData.rentPayer;
            }
            
            if (!mappedSale.paymentType && additionalData.paymentType) {
              mappedSale.paymentType = additionalData.paymentType;
            }
            if (additionalData.shippingAddress && !(mappedSale.shippingAddress || mappedSale.shipping_address)) {
              mappedSale.shippingAddress = additionalData.shippingAddress;
              mappedSale.shipping_address = additionalData.shippingAddress;
            }
          }
        } catch (error) {
          console.warn(`Error parsing additional data from notes for sale ${sale.id}:`, error);
        }
      }
      
      // Load sale_payments entries
      try {
        const salePayments = await new Promise((resolve, reject) => {
          this.db.all(
            `SELECT * FROM sale_payments WHERE sale_id = ? ORDER BY created_at ASC`,
            [sale.id],
            (err, rows) => {
              if (err) reject(err);
              else resolve(rows || []);
            }
          );
        });
        
        if (salePayments.length > 0) {
          mappedSale.payments = salePayments.map(payment => ({
            id: payment.id,
            paymentType: payment.payment_type,
            amount: payment.amount,
            paymentDate: payment.payment_date,
            paymentMethod: payment.payment_method,
            bankAccountId: payment.bank_account_id,
            referenceNumber: payment.reference_number,
            notes: payment.notes,
            createdAt: payment.created_at
          }));
        }
      } catch (error) {
        console.warn(`Error loading sale_payments for sale ${sale.id}:`, error);
      }
      
      return mappedSale;
    }));
  }

  async getSale(id) {
    const sale = await this.get('sales', id);
    if (!sale) {
      return null;
    }
    
    // Map database snake_case fields to frontend camelCase fields
    const mappedSale = {
      id: sale.id,
      referenceNo: sale.reference_no,
      reference_no: sale.reference_no,
      date: sale.date,
      customerId: sale.customer_id,
      customer_id: sale.customer_id,
      customerName: sale.customer_name,
      customer_name: sale.customer_name,
      itemId: sale.item_id,
      item_id: sale.item_id,
      itemName: sale.item_name,
      item_name: sale.item_name,
      quantity: sale.quantity,
      weight: sale.quantity,
      unit: sale.unit,
      unitPrice: sale.unit_price,
      unit_price: sale.unit_price,
      totalAmount: sale.total_amount,
      total_amount: sale.total_amount,
      itemsTotal: sale.items_total,
      items_total: sale.items_total,
      vehicleRentTotal: sale.vehicle_rent_total,
      vehicle_rent_total: sale.vehicle_rent_total,
      paidAmount: sale.paid_amount,
      paid_amount: sale.paid_amount,
      balanceAmount: sale.balance_amount,
      balance_amount: sale.balance_amount,
      paymentType: sale.payment_type,
      payment_type: sale.payment_type,
      paymentAmount: sale.payment_amount,
      payment_amount: sale.payment_amount,
      paymentAccountId: sale.payment_account_id === null ? 'cash' : sale.payment_account_id,
      payment_account_id: sale.payment_account_id,
      rentPayer: sale.rent_payer,
      rent_payer: sale.rent_payer,
      rentPaymentType: sale.rent_payment_type,
      rent_payment_type: sale.rent_payment_type,
      rentPaymentAmount: sale.rent_payment_amount,
      rent_payment_amount: sale.rent_payment_amount,
      rentPaymentAccountId: sale.rent_payment_account_id === null ? 'cash' : sale.rent_payment_account_id,
      rent_payment_account_id: sale.rent_payment_account_id,
      status: sale.status,
      notes: sale.notes,
      source: sale.source || 'vehicle',
      warehouse_name: sale.warehouse_name,
      warehouseName: sale.warehouse_name,
      tradeId: sale.trade_id,
      trade_id: sale.trade_id,
      shippingAddress: sale.shipping_address || null,
      shipping_address: sale.shipping_address || null,
      createdAt: sale.created_at,
      created_at: sale.created_at,
      updatedAt: sale.updated_at,
      updated_at: sale.updated_at
    };
    
    // Load vehicles from sales_vehicles table
    try {
      const salesVehicles = await this.query('sales_vehicles', { sale_id: sale.id });
      if (salesVehicles && salesVehicles.length > 0) {
        mappedSale.trucks = salesVehicles.map(sv => ({
          vehicleNumber: sv.vehicle_number,
          weight: sv.weight,
          vehicleRent: sv.vehicle_rent
        }));
        
        const totalRent = salesVehicles.reduce((sum, sv) => sum + (parseFloat(sv.vehicle_rent) || 0), 0);
        mappedSale.vehicleRent = totalRent;
        mappedSale.vehicle_rent = totalRent;
        
        if (salesVehicles.length === 1) {
          mappedSale.vehicleNumber = salesVehicles[0].vehicle_number;
        } else if (salesVehicles.length > 1) {
          mappedSale.vehicleNumber = salesVehicles.map(sv => sv.vehicle_number).filter(Boolean).join(', ');
        }
      }
    } catch (error) {
      console.warn(`Error loading vehicles for sale ${sale.id}:`, error);
    }
    
    // Load sale_payments entries
    try {
      const salePayments = await new Promise((resolve, reject) => {
        this.db.all(
          `SELECT * FROM sale_payments WHERE sale_id = ? ORDER BY created_at ASC`,
          [sale.id],
          (err, rows) => {
            if (err) reject(err);
            else resolve(rows || []);
          }
        );
      });
      
      if (salePayments.length > 0) {
        mappedSale.payments = salePayments.map(payment => ({
          id: payment.id,
          paymentType: payment.payment_type,
          amount: payment.amount,
          paymentDate: payment.payment_date,
          paymentMethod: payment.payment_method,
          bankAccountId: payment.bank_account_id,
          referenceNumber: payment.reference_number,
          notes: payment.notes,
          createdAt: payment.created_at
        }));
      }
    } catch (error) {
      console.warn(`Error loading sale_payments for sale ${sale.id}:`, error);
    }
    
    // Parse additional data from notes if present (for backward compatibility)
    if (sale.notes && (!mappedSale.paymentType || !mappedSale.rentPayer)) {
      try {
        const notesMatch = sale.notes.match(/Additional Data: ({.*})/s);
        if (notesMatch) {
          const additionalData = JSON.parse(notesMatch[1]);
          
          if (!mappedSale.vehicleRent && additionalData.vehicleRent !== undefined) {
            mappedSale.vehicleRent = parseFloat(additionalData.vehicleRent) || 0;
            mappedSale.vehicle_rent = mappedSale.vehicleRent;
          }
          
          if (!mappedSale.vehicleNumber && additionalData.vehicleNumber) {
            mappedSale.vehicleNumber = additionalData.vehicleNumber;
          }
          
          if (!mappedSale.rentPayer && additionalData.rentPayer) {
            mappedSale.rentPayer = additionalData.rentPayer;
          }
          
          if (!mappedSale.paymentType && additionalData.paymentType) {
            mappedSale.paymentType = additionalData.paymentType;
          }
          if (additionalData.shippingAddress) {
            mappedSale.shippingAddress = additionalData.shippingAddress;
            mappedSale.shipping_address = additionalData.shippingAddress;
          }
        }
      } catch (error) {
        console.warn(`Error parsing additional data from notes for sale ${sale.id}:`, error);
      }
    }
    
    return mappedSale;
  }

  async addSale(data) {
    try {
      // Handle both camelCase (from frontend) and snake_case (database) formats
      const itemName = data.itemName || data.item_name;
      const itemId = data.itemId || data.item_id || data.selectedItemId || null;
      const date = data.date || new Date().toISOString().split('T')[0];
      const customerId = data.customerId || data.customer_id;
      const customerName = data.customerName || data.customer_name;
      const weight = parseFloat(data.weight) || 0;
      const quantity = weight; // Use weight as quantity
      const unit = data.unit || 'kg';
      const unitPrice = parseFloat(data.unitPrice || data.unit_price) || 0;
      const totalAmount = parseFloat(data.totalAmount || data.total_amount) || 0;
      const vehicleRent = parseFloat(data.vehicleRent || data.vehicle_rent) || 0;
      const trucks = data.trucks || []; // Array of trucks with vehicle details
      const rentPayer = data.rentPayer || data.rent_payer || 'owner';
      const paymentType = data.paymentType || data.payment_type || 'credit';
      const paymentAmount = parseFloat(data.paymentAmount || data.payment_amount) || 0;
      const paymentAccountId = data.paymentAccountId || data.payment_account_id || null;
      const rentPaymentType = data.rentPaymentType || data.rent_payment_type || null;
      const rentPaymentAmount = parseFloat(data.rentPaymentAmount || data.rent_payment_amount) || 0;
      const rentPaymentAccountId = data.rentPaymentAccountId || data.rent_payment_account_id || null;
      const status = data.status || 'pending';
      // Build notes: user notes + Additional Data (shippingAddress, etc.)
      let saleUserNotes = (data.notes || '').replace(/\s*Additional Data: \{[\s\S]*\}/, '').trim();
      let saleAdditionalData = {};
      try {
        const sm = (data.notes || '').match(/Additional Data: (\{[\s\S]*\})/);
        if (sm) saleAdditionalData = JSON.parse(sm[1]);
      } catch (_) {}
      if (data.shippingAddress || data.shipping_address) saleAdditionalData.shippingAddress = data.shippingAddress || data.shipping_address;
      const notes = saleUserNotes + (Object.keys(saleAdditionalData).length > 0 ? '\nAdditional Data: ' + JSON.stringify(saleAdditionalData) : '');
      const skipStockUpdate = !!data.skipStockUpdate;
      const source = (data.source || '').trim() || (trucks.length > 0 ? 'vehicle' : 'warehouse');
      const warehouseName = (data.warehouse_name || data.warehouseName || '').trim() || 'Main';
      
      // Calculate items_total (excluding vehicle rent)
      const itemsTotal = totalAmount - vehicleRent;
      
      // Generate reference number if not provided
      const referenceNo = data.reference_no || data.referenceNo || await this.generateReferenceNumber('sale');
      
      // Parse payment_account_id - handle 'cash' string or numeric ID
      let paymentAccountIdValue = null;
      if (paymentAccountId) {
        if (paymentAccountId === 'cash') {
          paymentAccountIdValue = null;
        } else {
          paymentAccountIdValue = parseInt(paymentAccountId);
          if (isNaN(paymentAccountIdValue)) {
            paymentAccountIdValue = null;
          }
        }
      }
      
      // Parse rent_payment_account_id
      let rentPaymentAccountIdValue = null;
      if (rentPaymentAccountId) {
        if (rentPaymentAccountId === 'cash') {
          rentPaymentAccountIdValue = null;
        } else {
          rentPaymentAccountIdValue = parseInt(rentPaymentAccountId);
          if (isNaN(rentPaymentAccountIdValue)) {
            rentPaymentAccountIdValue = null;
          }
        }
      }
      
      // If itemId not provided, try to find by name
      let finalItemId = itemId;
      if (!finalItemId && itemName) {
        const items = await this.query('scrap_items', {});
        const matchingItem = items.find(item => 
          item.name && itemName && item.name.toLowerCase().trim() === itemName.toLowerCase().trim()
        );
        if (matchingItem) {
          finalItemId = matchingItem.id;
        }
      }

      const shippingAddressValue = (data.shippingAddress || data.shipping_address || '').toString().trim() || null;
      const result = await this.run(
        `INSERT INTO sales (
          reference_no, date, customer_id, customer_name, item_id, item_name,
          quantity, unit, unit_price, total_amount, items_total, vehicle_rent_total,
          paid_amount, balance_amount, payment_type, payment_amount, payment_account_id,
          rent_payer, rent_payment_type, rent_payment_amount, rent_payment_account_id,
          source, warehouse_name, status, notes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          referenceNo, date, customerId, customerName, finalItemId, itemName,
          quantity, unit, unitPrice, totalAmount, itemsTotal, vehicleRent,
          paymentAmount, totalAmount - paymentAmount, paymentType || 'credit', paymentAmount || 0, paymentAccountIdValue,
          rentPayer || null, rentPaymentType || null, rentPaymentAmount || 0, rentPaymentAccountIdValue,
          source, source === 'warehouse' ? warehouseName : null, status, notes
        ]
      );

      const saleId = result.id;

      // Explicitly update shipping_address in case INSERT column failed (migration timing)
      if (shippingAddressValue) {
        try {
          await this.run('UPDATE sales SET shipping_address = ? WHERE id = ?', [shippingAddressValue, saleId]);
        } catch (e) {
          console.warn('Could not set shipping_address (column may not exist):', e?.message);
        }
      }

      // Update customer balance - only add items amount (not rent) unless customer is paying rent
      // Customer balance should reflect what customer owes us
      // Skip if customer pays supplier directly (customerPayToSupplier flag)
      const customerPayToSupplier = data.customerPayToSupplier || data.customer_pay_to_supplier;
      if (customerId && itemsTotal > 0 && !customerPayToSupplier) {
        // Calculate items credit amount (items total minus items payment)
        const itemsCreditAmount = itemsTotal - paymentAmount;
        if (itemsCreditAmount > 0) {
          console.log(`💰 Updating customer balance for items: +${itemsCreditAmount}`);
          await this.updateAccountBalance('customer', customerId, itemsCreditAmount, 'add');
        }
      } else if (customerPayToSupplier) {
        console.log(`ℹ️ Customer pays supplier directly - skipping customer balance update for items`);
      }
      
      // Rent: customer/supplier = write on bill only. pay_from_customer = business pays from own account;
      // rent was payable by customer → add to customer balance (they owe us). Handled in rent block below with bank/tx.

      // Save vehicle details to sales_vehicles table (proper relational storage)
      if (trucks && trucks.length > 0) {
        console.log(`🚛 Saving ${trucks.length} vehicle(s) to sales_vehicles table...`);
        for (const truck of trucks) {
          if (truck.vehicleNumber && truck.vehicleNumber.trim()) {
            const vehicleNumber = truck.vehicleNumber.trim();
            const truckWeight = parseFloat(truck.weight) || 0;
            const truckRent = parseFloat(truck.vehicleRent) || 0;
            
            try {
              // Check if vehicle exists in vehicles table by plate_number
              let vehicleId = null;
              const existingVehicles = await this.query('vehicles', { plate_number: vehicleNumber });
              
              if (existingVehicles.length > 0) {
                vehicleId = existingVehicles[0].id;
                console.log(`✅ Vehicle ${vehicleNumber} found in vehicles table (ID: ${vehicleId})`);
              } else {
                // Vehicle doesn't exist, create it
                console.log(`📝 Creating vehicle ${vehicleNumber} in vehicles table...`);
                try {
                  vehicleId = await this.addVehicle({
                    plate_number: vehicleNumber,
                    make: null,
                    model: null,
                    year: null,
                    driver_name: truck.driverName || null,
                    driver_phone: truck.driverPhone || null
                  });
                  console.log(`✅ Vehicle ${vehicleNumber} created in vehicles table (ID: ${vehicleId})`);
                } catch (vehicleError) {
                  console.warn(`⚠️ Could not create vehicle ${vehicleNumber}:`, vehicleError.message);
                }
              }
              
              // Insert into sales_vehicles table
              await this.run(
                `INSERT INTO sales_vehicles (sale_id, vehicle_id, vehicle_number, weight, vehicle_rent)
                 VALUES (?, ?, ?, ?, ?)`,
                [saleId, vehicleId, vehicleNumber, truckWeight, truckRent]
              );
              console.log(`✅ Saved vehicle ${vehicleNumber} to sales_vehicles: weight=${truckWeight}kg, rent=${truckRent}`);
            } catch (error) {
              console.error(`❌ Error saving vehicle ${vehicleNumber} to sales_vehicles:`, error);
            }
          }
        }
        console.log(`✅ All vehicles saved to sales_vehicles table`);
      }

      // Reduce stock (skip when direct trade / skipStockUpdate)
      if (!skipStockUpdate && weight > 0 && finalItemId) {
        try {
          const item = await this.get('scrap_items', finalItemId);
          if (item) {
            if (source === 'warehouse') {
              const balance = await this.getLotBalance(finalItemId, 'warehouse', warehouseName);
              if (balance < weight) {
                throw new Error(`Insufficient warehouse stock: have ${balance} kg, need ${weight} kg`);
              }
              await this.adjustLot(finalItemId, 'warehouse', warehouseName, -weight);
            }
            const currentWeight = parseFloat(item.weight) || 0;
            const newWeight = Math.max(0, currentWeight - weight);
            const newValue = newWeight * (parseFloat(item.unit_price) || 0);
            await this.updateItem(finalItemId, { weight: newWeight, value: newValue });
            console.log(`✅ Stock updated for sale (${source}): ${currentWeight}kg → ${newWeight}kg (Item ID: ${finalItemId})`);
          }
        } catch (error) {
          console.error('Error updating stock for sale:', error);
          throw error;
        }
      } else if (skipStockUpdate) {
        console.log('ℹ️ Sale skipStockUpdate (e.g. direct trade): no stock change');
      }

      // Handle immediate payment for items
      // paymentType can be 'immediate' (cash payment) or 'credit'
      if (paymentType === 'immediate' && paymentAccountId && paymentAmount > 0) {
        console.log(`💳 Processing immediate payment for sale items: ${paymentAmount}`);
        
        let bankAccountIdForPayment = null;
        if (paymentAccountId === 'cash') {
          const cashAccounts = await this.query('bank_accounts', { account_type: 'cash' });
          if (cashAccounts.length > 0) {
            bankAccountIdForPayment = cashAccounts[0].id;
            await this.updateCashBalance(paymentAmount, 'add');
          }
        } else {
          bankAccountIdForPayment = parseInt(paymentAccountId);
          if (!isNaN(bankAccountIdForPayment)) {
            await this.updateBankAccountBalance(bankAccountIdForPayment, paymentAmount, 'add');
          }
        }
        
        // Update sale paid_amount (only for items portion)
        await this.run(
          `UPDATE sales SET paid_amount = ?, balance_amount = ? WHERE id = ?`,
          [paymentAmount, itemsTotal - paymentAmount, saleId]
        );
        
        // Create sale_payment entry for items payment
        const paymentRef = await this.generateReferenceNumber('payment');
        await this.run(
          `INSERT INTO sale_payments (
            sale_id, payment_type, amount, payment_date, payment_method, bank_account_id, reference_number, notes
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            saleId,
            'items', // Payment type: 'items' or 'rent'
            paymentAmount,
            date,
            paymentAccountId === 'cash' ? 'cash' : 'bank_transfer',
            bankAccountIdForPayment,
            paymentRef,
            `Immediate payment for sale items (sale ${referenceNo})`
          ]
        );
        console.log(`✅ Created sale_payment entry for items: ${paymentRef}`);
        
        // Create transaction (PayNow) for items receipt - money in from customer
        const customer = customerId ? await this.get('customers', customerId) : null;
        const customerName = customer?.name || customerName || 'Customer';
        const itemsTxnRef = await this.generateReferenceNumber('transaction');
        await this.addTransaction({
          type: 'receipt',
          reference_no: itemsTxnRef,
          date: date,
          description: `Payment received from ${customerName} - Sale ${referenceNo}`,
          amount: paymentAmount,
          total_amount: paymentAmount,
          balance_amount: 0,
          payment_method: paymentAccountId === 'cash' ? 'cash' : 'bank',
          status: 'completed',
          notes: `Sale items payment (sale ${referenceNo})`,
          from_account_type: 'customer',
          from_account_id: customerId,
          to_account_type: paymentAccountId === 'cash' ? 'cash' : 'bank',
          to_account_id: paymentAccountId === 'cash' ? null : bankAccountIdForPayment
        });
        console.log(`✅ Transaction created for items PayNow: ${itemsTxnRef}`);
      }

      // Handle vehicle rent payables/receivables
      if (vehicleRent > 0) {
        try {
          // Note: Receivables for rent are created later in the code if customer pays rent
          // Owner pays rent: handled as payable (not added to customer balance)
          // Driver pays rent: can be handled separately if needed
          if (rentPayer === 'driver') {
            console.log(`Driver will pay rent ${vehicleRent} for sale ${referenceNo}`);
          }
          
          // Handle immediate rent payment (owner: business pays out → SUBTRACT from our account)
          if (rentPayer === 'owner' && rentPaymentType === 'immediate' && rentPaymentAccountId && rentPaymentAmount > 0) {
            let rentBankAccountIdForPayment = null;
            if (rentPaymentAccountId === 'cash') {
              const cashAccounts = await this.query('bank_accounts', { account_type: 'cash' });
              if (cashAccounts.length > 0) {
                rentBankAccountIdForPayment = cashAccounts[0].id;
                await this.updateCashBalance(rentPaymentAmount, 'subtract');
              }
            } else {
              rentBankAccountIdForPayment = parseInt(rentPaymentAccountId);
              if (!isNaN(rentBankAccountIdForPayment)) {
                await this.updateBankAccountBalance(rentBankAccountIdForPayment, rentPaymentAmount, 'subtract');
              }
            }
            
            // Create sale_payment entry for rent payment
            const rentPaymentRef = await this.generateReferenceNumber('payment');
            await this.run(
              `INSERT INTO sale_payments (
                sale_id, payment_type, amount, payment_date, payment_method, bank_account_id, reference_number, notes
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
              [
                saleId,
                'rent',
                rentPaymentAmount,
                date,
                rentPaymentAccountId === 'cash' ? 'cash' : 'bank_transfer',
                rentBankAccountIdForPayment,
                rentPaymentRef,
                `Immediate payment for vehicle rent (sale ${referenceNo})`
              ]
            );
            console.log(`✅ Created sale_payment entry for rent: ${rentPaymentRef}`);
            
            const rentTxnRef = await this.generateReferenceNumber('transaction');
            await this.addTransaction({
              type: 'expense',
              reference_no: rentTxnRef,
              date: date,
              description: `Vehicle rent payment for sale ${referenceNo}`,
              amount: rentPaymentAmount,
              total_amount: rentPaymentAmount,
              balance_amount: 0,
              payment_method: rentPaymentAccountId === 'cash' ? 'cash' : 'bank',
              status: 'completed',
              notes: `Vehicle rent payment for sale ${referenceNo} - Paid immediately`,
              from_account_type: rentPaymentAccountId === 'cash' ? 'cash' : 'bank',
              from_account_id: rentPaymentAccountId === 'cash' ? null : rentBankAccountIdForPayment,
              to_account_type: null,
              to_account_id: null
            });
            console.log(`✅ Transaction created for rent PayNow: ${rentTxnRef}`);
          }
          // Pay from customer account: business pays from own bank/cash; rent was payable by customer
          // → add to customer balance (they owe us). Require account + amount (partial allowed).
          if (rentPayer === 'pay_from_customer' && rentPaymentAccountId && rentPaymentAmount > 0 && customerId) {
            let rentBankAccountIdForPayment = null;
            if (rentPaymentAccountId === 'cash') {
              const cashAccounts = await this.query('bank_accounts', { account_type: 'cash' });
              if (cashAccounts.length > 0) {
                rentBankAccountIdForPayment = cashAccounts[0].id;
                await this.updateCashBalance(rentPaymentAmount, 'subtract');
              }
            } else {
              rentBankAccountIdForPayment = parseInt(rentPaymentAccountId);
              if (!isNaN(rentBankAccountIdForPayment)) {
                await this.updateBankAccountBalance(rentBankAccountIdForPayment, rentPaymentAmount, 'subtract');
              }
            }
            const rentPaymentRef = await this.generateReferenceNumber('payment');
            await this.run(
              `INSERT INTO sale_payments (sale_id, payment_type, amount, payment_date, payment_method, bank_account_id, reference_number, notes)
               VALUES (?, 'rent', ?, ?, ?, ?, ?, ?)`,
              [saleId, rentPaymentAmount, date, rentPaymentAccountId === 'cash' ? 'cash' : 'bank_transfer', rentBankAccountIdForPayment, rentPaymentRef, `Pay from customer account – vehicle rent (sale ${referenceNo})`]
            );
            const rentTxnRef = await this.generateReferenceNumber('transaction');
            await this.addTransaction({
              type: 'expense',
              reference_no: rentTxnRef,
              date: date,
              description: `Vehicle rent (pay from customer account) for sale ${referenceNo}`,
              amount: rentPaymentAmount,
              total_amount: rentPaymentAmount,
              balance_amount: 0,
              payment_method: rentPaymentAccountId === 'cash' ? 'cash' : 'bank',
              status: 'completed',
              notes: `Vehicle rent payment for sale ${referenceNo} - Pay from customer account`,
              from_account_type: rentPaymentAccountId === 'cash' ? 'cash' : 'bank',
              from_account_id: rentPaymentAccountId === 'cash' ? null : rentBankAccountIdForPayment,
              to_account_type: null,
              to_account_id: null
            });
            console.log(`✅ Pay from customer account: paid ${rentPaymentAmount} from business, added to customer balance`);
            await this.updateAccountBalance('customer', customerId, rentPaymentAmount, 'add');
          }
        } catch (error) {
          console.error('Error creating vehicle rent payable/receivable:', error);
        }
      }

      // Create receivable entry for items credit portion (if any credit remains)
      // Skip when customer pays supplier directly (customer doesn't owe us for items)
      const itemsCreditAmount = itemsTotal - paymentAmount;
      if (customerId && itemsCreditAmount > 0 && !customerPayToSupplier) {
        console.log(`📝 Creating receivable entry for items credit: ${itemsCreditAmount}`);
        await this.createPayableReceivable({
          type: 'receivable',
          account_type: 'customer',
          account_id: customerId,
          transaction_id: saleId,
          invoice_number: referenceNo,
          original_amount: itemsCreditAmount,
          due_date: null,
          description: `Sale: ${itemName} - ${weight} ${unit}`,
          notes: `Sale reference: ${referenceNo}`
        });
        console.log(`✅ Receivable entry created for items: ${itemsCreditAmount}`);
      } else if (customerPayToSupplier && itemsCreditAmount > 0) {
        console.log(`ℹ️ Customer pays supplier directly - skipping receivable for items`);
      }
      
      // Rent receivable: only when we extend rent as credit (owner pays later). customer/supplier = write on bill only.
      // pay_from_customer = we add to customer balance; no separate receivable.

      return { id: saleId, ...data, itemName, itemId: finalItemId, weight, unitPrice, totalAmount, vehicleRent };
    } catch (error) {
      console.error('Error in addSale:', error);
      throw error;
    }
  }

  // Direct Trade operations (purchase + sale in one transaction)
  async addTrade(data) {
    try {
      console.log('🔄 Starting direct trade creation...');
      
      const { purchaseData, saleData, tradeNotes } = data;
      const date = purchaseData.date || saleData.date || new Date().toISOString().split('T')[0];
      
      // Generate shared trade reference number
      const tradeReferenceNo = data.tradeReferenceNo || await this.generateReferenceNumber('trade');
      
      // Create purchase first (direct_sale = no stock; same truck sold at purchase time)
      console.log('📦 Creating purchase for trade...');
      const purchase = await this.addPurchase({
        ...purchaseData,
        date: date,
        reference_no: `${tradeReferenceNo}-PUR`,
        destination: 'direct_sale'
      });
      
      // Create sale second (skip stock update; purchase already skipped)
      console.log('💰 Creating sale for trade...');
      const sale = await this.addSale({
        ...saleData,
        date: date,
        reference_no: `${tradeReferenceNo}-SALE`,
        skipStockUpdate: true
      });
      
      // Calculate net amount (sale - purchase)
      const purchaseTotal = parseFloat(purchase.totalAmount || purchase.total_amount || 0);
      const saleTotal = parseFloat(sale.totalAmount || sale.total_amount || 0);
      const netAmount = saleTotal - purchaseTotal;
      
      // Create trade record linking both
      console.log('🔗 Creating trade record...');
      const result = await this.run(
        `INSERT INTO trades (
          trade_reference_no, date, purchase_id, sale_id, net_amount, status, notes
        ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          tradeReferenceNo,
          date,
          purchase.id,
          sale.id,
          netAmount,
          'completed',
          tradeNotes || `Direct trade: Purchase ${purchase.referenceNo || purchase.reference_no} + Sale ${sale.referenceNo || sale.reference_no}`
        ]
      );
      
      const tradeId = result.id;
      console.log(`✅ Trade created with ID: ${tradeId}, Reference: ${tradeReferenceNo}`);

      // Link purchase and sale to trade for visibility across the app
      try {
        await this.run('UPDATE purchases SET trade_id = ? WHERE id = ?', [tradeId, purchase.id]);
        await this.run('UPDATE sales SET trade_id = ? WHERE id = ?', [tradeId, sale.id]);
      } catch (linkErr) {
        console.warn('Could not set trade_id on purchase/sale (columns may not exist):', linkErr?.message);
      }

      // Direct trade rent: "Pay from customer account" and "Pay from supplier account" are handled
      // in addSale / addPurchase (business pays from own account, balance updates + bank).

      return {
        id: tradeId,
        tradeReferenceNo: tradeReferenceNo,
        date: date,
        purchaseId: purchase.id,
        saleId: sale.id,
        purchase: purchase,
        sale: sale,
        netAmount: netAmount,
        status: 'completed',
        notes: tradeNotes
      };
    } catch (error) {
      console.error('Error in addTrade:', error);
      throw error;
    }
  }

  async updateSale(id, data) {
    const fields = [];
    const values = [];

    Object.keys(data).forEach((key) => {
      if (key !== 'id') {
        fields.push(`${key} = ?`);
        values.push(data[key]);
      }
    });

    if (fields.length === 0) return { id, ...data };

    fields.push('updated_at = CURRENT_TIMESTAMP');
    values.push(id);

    await this.run(
      `UPDATE sales SET ${fields.join(', ')} WHERE id = ?`,
      values
    );
    return { id, ...data };
  }

  async deleteSale(id) {
    console.log(`🗑️ Starting sale deletion for ID: ${id}`);
    
    // First, get the sale data before deletion
    const sale = await this.get('sales', id);
    if (!sale) {
      console.warn(`⚠️ Sale with ID ${id} not found`);
      return { success: false, message: `Sale with ID ${id} not found` };
    }
    
    console.log(`📋 Sale data retrieved:`, {
      id: sale.id,
      reference_no: sale.reference_no,
      item_name: sale.item_name,
      quantity: sale.quantity,
      customer_id: sale.customer_id,
      total_amount: sale.total_amount,
      items_total: sale.items_total,
      vehicle_rent_total: sale.vehicle_rent_total,
      paid_amount: sale.paid_amount
    });
    
    const referenceNo = sale.reference_no;
    const itemName = sale.item_name;
    const itemId = sale.item_id;
    const weight = parseFloat(sale.quantity) || 0;
    const unitPrice = parseFloat(sale.unit_price) || 0;
    const totalAmount = parseFloat(sale.total_amount) || 0;
    const itemsTotal = parseFloat(sale.items_total) || 0;
    const vehicleRent = parseFloat(sale.vehicle_rent_total) || 0;
    const paidAmount = parseFloat(sale.paid_amount) || 0;
    const customerId = sale.customer_id;
    const rentPayer = sale.rent_payer || 'owner';
    const paymentType = sale.payment_type || 'credit';
    const paymentAmount = parseFloat(sale.payment_amount) || 0;
    const paymentAccountId = sale.payment_account_id;
    const rentPaymentType = sale.rent_payment_type;
    const rentPaymentAmount = parseFloat(sale.rent_payment_amount) || 0;
    const rentPaymentAccountId = sale.rent_payment_account_id;
    const source = sale.source || 'warehouse';
    const warehouseName = sale.warehouse_name || 'Main';
    
    // Calculate credit amounts
    const itemsCreditAmount = itemsTotal - paymentAmount;
    const rentCreditAmount = vehicleRent - rentPaymentAmount;
    
    try {
      // 1. Reverse stock/inventory changes (add back the weight sold)
      // Skip for direct trade sales (trade_id set) - we never reduced stock (skipStockUpdate was true)
      if (sale.trade_id) {
        console.log(`ℹ️ Direct trade sale (trade_id=${sale.trade_id}): skipping stock reversal`);
      } else if (weight > 0 && itemId) {
        console.log(`📊 Reversing stock changes: +${weight}kg for item ID ${itemId}`);
        try {
          const item = await this.get('scrap_items', itemId);
          if (item) {
            // Reverse warehouse lot if source was warehouse
            if (source === 'warehouse') {
              await this.adjustLot(itemId, 'warehouse', warehouseName, weight);
              console.log(`✅ Warehouse lot restored: +${weight}kg`);
            }
            
            const currentWeight = parseFloat(item.weight) || 0;
            const newWeight = currentWeight + weight;
            const newValue = newWeight * (parseFloat(item.unit_price) || 0);
            
            await this.updateItem(itemId, {
              weight: newWeight,
              value: newValue
            });
            console.log(`✅ Stock reversed: ${currentWeight}kg → ${newWeight}kg (Item ID: ${itemId})`);
          } else {
            console.warn(`⚠️ Item with ID ${itemId} not found, skipping stock reversal`);
          }
        } catch (error) {
          console.error(`❌ Error reversing stock:`, error);
          // Continue with deletion even if stock reversal fails
        }
      }
      
      // 2. Reverse customer balance changes
      if (customerId) {
        console.log(`💰 Reversing customer balance changes...`);
        
        // Reverse items credit (subtract what was added)
        if (itemsCreditAmount > 0) {
          console.log(`   Reversing items credit: -${itemsCreditAmount}`);
          await this.updateAccountBalance('customer', customerId, itemsCreditAmount, 'subtract');
        }
        
        // Reverse "pay from customer account" rent (we added to customer; subtract back). Use rentPaymentAmount.
        const payFromCustomerRentAmount = parseFloat(sale.rent_payment_amount) || 0;
        if (rentPayer === 'pay_from_customer' && payFromCustomerRentAmount > 0) {
          console.log(`   Reversing pay-from-customer rent: -${payFromCustomerRentAmount} from customer`);
          await this.updateAccountBalance('customer', customerId, payFromCustomerRentAmount, 'subtract');
        }
        
        const customer = await this.get('customers', customerId);
        console.log(`✅ Customer balance reversed. New balance: ${customer?.current_balance || 'N/A'}`);
      }
      
      // 3. Reverse bank/cash balance changes (items payment)
      if (paymentType === 'immediate' && paymentAccountId && paymentAmount > 0) {
        console.log(`💳 Reversing items payment: -${paymentAmount} from ${paymentAccountId === 'cash' ? 'Cash' : `Bank Account ${paymentAccountId}`}`);
        
        if (paymentAccountId === 'cash') {
          await this.updateCashBalance(paymentAmount, 'subtract');
          console.log(`✅ Cash balance reversed: -${paymentAmount}`);
        } else {
          const bankAccountId = parseInt(paymentAccountId);
          if (!isNaN(bankAccountId)) {
            await this.updateBankAccountBalance(bankAccountId, paymentAmount, 'subtract');
            console.log(`✅ Bank account balance reversed: -${paymentAmount}`);
          }
        }
      }
      
      // 4. Reverse bank/cash balance changes (rent payment - business paid out, so reverse by adding back)
      if (rentPayer === 'owner' && rentPaymentType === 'immediate' && rentPaymentAccountId && rentPaymentAmount > 0) {
        console.log(`💳 Reversing rent payment: +${rentPaymentAmount} to ${rentPaymentAccountId === 'cash' ? 'Cash' : `Bank Account ${rentPaymentAccountId}`}`);
        
        if (rentPaymentAccountId === 'cash') {
          await this.updateCashBalance(rentPaymentAmount, 'add');
          console.log(`✅ Cash balance restored for rent: +${rentPaymentAmount}`);
        } else {
          const rentBankAccountId = parseInt(rentPaymentAccountId);
          if (!isNaN(rentBankAccountId)) {
            await this.updateBankAccountBalance(rentBankAccountId, rentPaymentAmount, 'add');
            console.log(`✅ Bank account balance restored for rent: +${rentPaymentAmount}`);
          }
        }
      }
      // 4b. Reverse pay_from_customer rent: restore bank, delete rent expense tx (sale_payments deleted later)
      const payFromCustomerRentAmt = parseFloat(sale.rent_payment_amount) || 0;
      const payFromCustomerRentAcc = sale.rent_payment_account_id;
      if (rentPayer === 'pay_from_customer' && payFromCustomerRentAmt > 0) {
        const isCash = payFromCustomerRentAcc == null;
        if (isCash) {
          await this.updateCashBalance(payFromCustomerRentAmt, 'add');
        } else {
          const bid = parseInt(payFromCustomerRentAcc);
          if (!isNaN(bid)) await this.updateBankAccountBalance(bid, payFromCustomerRentAmt, 'add');
        }
        const allTx = await this.getAll('transactions');
        const rentTx = allTx.filter(t => t.type === 'expense' && t.notes && t.notes.includes(`Vehicle rent payment for sale ${referenceNo}`) && t.notes.includes('Pay from customer account'));
        for (const t of rentTx) {
          await this.run('DELETE FROM transactions WHERE id = ?', [t.id]);
        }
      }
      
      // 5. Delete payables/receivables entries linked to this sale
      console.log(`📝 Deleting payables/receivables entries for sale ${id}...`);
      const receivables = await this.query('payables_receivables', { transaction_id: id });
      console.log(`   Found ${receivables.length} receivable entries`);
      
      for (const receivable of receivables) {
        // First, delete any payment records linked to this receivable
        const payments = await this.query('payments', { payable_receivable_id: receivable.id });
        console.log(`   Deleting ${payments.length} payment records for receivable ${receivable.id}`);
        for (const payment of payments) {
          await this.run('DELETE FROM payments WHERE id = ?', [payment.id]);
        }
        
        // Then delete the receivable entry
        await this.run('DELETE FROM payables_receivables WHERE id = ?', [receivable.id]);
        console.log(`   ✅ Deleted receivable entry ${receivable.id}`);
      }
      
      // Also check for rent-related receivables by invoice_number
      const allReceivables = await this.getAll('payables_receivables');
      const rentReceivables = allReceivables.filter(r => {
        // Skip if already in the main receivables list
        if (receivables.find(rec => rec.id === r.id)) {
          return false;
        }
        // Check if it's a rent-related receivable
        return (
          (r.invoice_number && r.invoice_number.includes(`RENT-SALE-${id}`)) ||
          (r.transaction_id === id && r.description && r.description.toLowerCase().includes('rent'))
        );
      });
      console.log(`   Found ${rentReceivables.length} rent-related receivable entries`);
      for (const receivable of rentReceivables) {
        const payments = await this.query('payments', { payable_receivable_id: receivable.id });
        console.log(`   Deleting ${payments.length} payment records for rent receivable ${receivable.id}`);
        for (const payment of payments) {
          await this.run('DELETE FROM payments WHERE id = ?', [payment.id]);
        }
        await this.run('DELETE FROM payables_receivables WHERE id = ?', [receivable.id]);
        console.log(`   ✅ Deleted rent receivable entry ${receivable.id}`);
      }
      
      // 6. Delete sale_payments entries
      console.log(`📝 Deleting sale_payments entries for sale ${id}...`);
      const salePayments = await this.query('sale_payments', { sale_id: id });
      console.log(`   Found ${salePayments.length} sale_payment entries`);
      for (const payment of salePayments) {
        await this.run('DELETE FROM sale_payments WHERE id = ?', [payment.id]);
        console.log(`   ✅ Deleted sale_payment entry ${payment.id}`);
      }
      
      // 7. Delete transaction entries created for payments
      console.log(`💰 Deleting transaction entries for sale payments...`);
      const allTransactions = await this.getAll('transactions');
      
      // Find transactions related to this sale
      const saleTransactions = allTransactions.filter(txn => 
        (txn.type === 'receipt' && txn.notes && txn.notes.includes(`Sale ${referenceNo}`)) ||
        (txn.type === 'expense' && txn.notes && txn.notes.includes(`Vehicle rent payment for sale ${referenceNo}`)) ||
        (txn.from_account_type === 'customer' && txn.from_account_id === customerId && txn.notes && txn.notes.includes(referenceNo))
      );
      console.log(`   Found ${saleTransactions.length} transaction entries`);
      for (const transaction of saleTransactions) {
        await this.run('DELETE FROM transactions WHERE id = ?', [transaction.id]);
        console.log(`   ✅ Deleted transaction entry ${transaction.id}`);
      }
      
      // 8. Delete sales_vehicles entries
      console.log(`🚛 Deleting sales_vehicles entries for sale ${id}...`);
      const salesVehicles = await this.query('sales_vehicles', { sale_id: id });
      console.log(`   Found ${salesVehicles.length} sales_vehicle entries`);
      for (const sv of salesVehicles) {
        await this.run('DELETE FROM sales_vehicles WHERE id = ?', [sv.id]);
        console.log(`   ✅ Deleted sales_vehicle entry ${sv.id}`);
      }
      
      // 9. Finally, delete the sale record
      console.log(`🗑️ Deleting sale record ${id}...`);
      await this.run('DELETE FROM sales WHERE id = ?', [id]);
      console.log(`✅ Sale ${id} deleted successfully`);
      
      return { 
        success: true, 
        message: `Sale ${id} deleted successfully. All related data has been reversed.`,
        reversed: {
          stock: weight > 0,
          customerBalance: customerId ? true : false,
          bankCashBalance: (paymentAmount > 0 || rentPaymentAmount > 0),
          receivables: receivables.length + rentReceivables.length,
          transactions: saleTransactions.length,
          salesVehicles: salesVehicles.length
        }
      };
    } catch (error) {
      console.error(`❌ Error deleting sale ${id}:`, error);
      throw new Error(`Failed to delete sale: ${error.message}`);
    }
  }

  // Trade operations
  async getTrades() {
    const trades = await this.getAll('trades');
    // Join with purchases and sales to get complete trade information
    return await Promise.all(trades.map(async (trade) => {
      const purchase = trade.purchase_id ? await this.getPurchase(trade.purchase_id) : null;
      const sale = trade.sale_id ? await this.getSale(trade.sale_id) : null;
      
      return {
        id: trade.id,
        tradeReferenceNo: trade.trade_reference_no,
        trade_reference_no: trade.trade_reference_no,
        date: trade.date,
        purchaseId: trade.purchase_id,
        purchase_id: trade.purchase_id,
        saleId: trade.sale_id,
        sale_id: trade.sale_id,
        netAmount: trade.net_amount,
        net_amount: trade.net_amount,
        status: trade.status,
        notes: trade.notes,
        createdAt: trade.created_at,
        created_at: trade.created_at,
        updatedAt: trade.updated_at,
        updated_at: trade.updated_at,
        purchase: purchase,
        sale: sale
      };
    }));
  }

  async getTrade(id) {
    const trade = await this.get('trades', id);
    if (!trade) {
      return null;
    }
    
    const purchase = trade.purchase_id ? await this.getPurchase(trade.purchase_id) : null;
    const sale = trade.sale_id ? await this.getSale(trade.sale_id) : null;
    
    return {
      id: trade.id,
      tradeReferenceNo: trade.trade_reference_no,
      trade_reference_no: trade.trade_reference_no,
      date: trade.date,
      purchaseId: trade.purchase_id,
      purchase_id: trade.purchase_id,
      saleId: trade.sale_id,
      sale_id: trade.sale_id,
      netAmount: trade.net_amount,
      net_amount: trade.net_amount,
      status: trade.status,
      notes: trade.notes,
      createdAt: trade.created_at,
      created_at: trade.created_at,
      updatedAt: trade.updated_at,
      updated_at: trade.updated_at,
      purchase: purchase,
      sale: sale
    };
  }

  async deleteTrade(id) {
    const trade = await this.get('trades', id);
    if (!trade) {
      throw new Error(`Trade with ID ${id} not found`);
    }
    const purchaseId = trade.purchase_id;
    const saleId = trade.sale_id;
    try {
      if (saleId) {
        await this.deleteSale(saleId);
        console.log(`✅ Sale ${saleId} deleted`);
      }
      if (purchaseId) {
        await this.deletePurchase(purchaseId);
        console.log(`✅ Purchase ${purchaseId} deleted`);
      }
      await this.run('DELETE FROM trades WHERE id = ?', [id]);
      console.log(`✅ Trade ${id} deleted`);
      return { success: true };
    } catch (error) {
      console.error(`Error deleting trade ${id}:`, error);
      throw error;
    }
  }

  // Purchase operations
  async getPurchases() {
    const purchases = await this.getAll('purchases');
    // Map database fields to frontend format and load vehicle details from purchase_vehicles table
    return await Promise.all(purchases.map(async (purchase) => {
      // Map database snake_case fields to frontend camelCase fields
      const mappedPurchase = {
        id: purchase.id,
        referenceNo: purchase.reference_no,
        reference_no: purchase.reference_no,
        date: purchase.date,
        supplierId: purchase.supplier_id,
        supplier_id: purchase.supplier_id,
        supplierName: purchase.supplier_name,
        supplier_name: purchase.supplier_name,
        itemId: purchase.item_id,
        item_id: purchase.item_id,
        itemName: purchase.item_name,
        item_name: purchase.item_name,
        quantity: purchase.quantity,
        weight: purchase.quantity, // Map quantity to weight for frontend
        unit: purchase.unit,
        unitPrice: purchase.unit_price,
        unit_price: purchase.unit_price,
        totalAmount: purchase.total_amount,
        total_amount: purchase.total_amount,
        itemsTotal: purchase.items_total,
        items_total: purchase.items_total,
        vehicleRentTotal: purchase.vehicle_rent_total,
        vehicle_rent_total: purchase.vehicle_rent_total,
        paidAmount: purchase.paid_amount,
        paid_amount: purchase.paid_amount,
        balanceAmount: purchase.balance_amount,
        balance_amount: purchase.balance_amount,
        paymentType: purchase.payment_type,
        payment_type: purchase.payment_type,
        paymentAmount: purchase.payment_amount,
        payment_amount: purchase.payment_amount,
        paymentAccountId: purchase.payment_account_id === null ? 'cash' : purchase.payment_account_id,
        payment_account_id: purchase.payment_account_id,
        rentPayer: purchase.rent_payer,
        rent_payer: purchase.rent_payer,
        rentPaymentType: purchase.rent_payment_type,
        rent_payment_type: purchase.rent_payment_type,
        rentPaymentAmount: purchase.rent_payment_amount,
        rent_payment_amount: purchase.rent_payment_amount,
        rentPaymentAccountId: purchase.rent_payment_account_id === null ? 'cash' : purchase.rent_payment_account_id,
        rent_payment_account_id: purchase.rent_payment_account_id,
        status: purchase.status,
        notes: purchase.notes,
        destination: purchase.destination || 'vehicle',
        warehouse_name: purchase.warehouse_name,
        warehouseName: purchase.warehouse_name,
      tradeId: purchase.trade_id,
      trade_id: purchase.trade_id,
      fromAddress: purchase.from_address || null,
      from_address: purchase.from_address || null,
      createdAt: purchase.created_at,
      created_at: purchase.created_at,
      updatedAt: purchase.updated_at,
      updated_at: purchase.updated_at
      };
      
      // Load vehicles from purchase_vehicles table (proper relational storage)
      try {
        const purchaseVehicles = await this.query('purchase_vehicles', { purchase_id: purchase.id });
        if (purchaseVehicles && purchaseVehicles.length > 0) {
          mappedPurchase.trucks = purchaseVehicles.map(pv => ({
            vehicleNumber: pv.vehicle_number,
            weight: pv.weight,
            vehicleRent: pv.vehicle_rent
          }));
          
          // Calculate total vehicle rent
          const totalRent = purchaseVehicles.reduce((sum, pv) => sum + (parseFloat(pv.vehicle_rent) || 0), 0);
          mappedPurchase.vehicleRent = totalRent;
          mappedPurchase.vehicle_rent = totalRent;
          
          // Set vehicleNumber for backward compatibility (first vehicle or combined)
          if (purchaseVehicles.length === 1) {
            mappedPurchase.vehicleNumber = purchaseVehicles[0].vehicle_number;
          } else if (purchaseVehicles.length > 1) {
            mappedPurchase.vehicleNumber = purchaseVehicles.map(pv => pv.vehicle_number).filter(Boolean).join(', ');
          }
        }
      } catch (error) {
        console.warn(`Error loading vehicles for purchase ${purchase.id}:`, error);
      }
      
      // Parse additional data from notes if present (for backward compatibility and payment info)
      if (purchase.notes) {
        try {
          const notesMatch = purchase.notes.match(/Additional Data: (\{[\s\S]*\})/);
          if (notesMatch) {
            const additionalData = JSON.parse(notesMatch[1]);
            
            // Extract vehicle rent if not already set from purchase_vehicles table
            if (!mappedPurchase.vehicleRent && additionalData.vehicleRent !== undefined) {
              mappedPurchase.vehicleRent = parseFloat(additionalData.vehicleRent) || 0;
              mappedPurchase.vehicle_rent = mappedPurchase.vehicleRent;
            }
            
            // If trucks are in notes (old format), merge them but prefer purchase_vehicles table data
            if (!mappedPurchase.trucks && additionalData.trucks && Array.isArray(additionalData.trucks)) {
              mappedPurchase.trucks = additionalData.trucks;
              const totalRent = additionalData.trucks.reduce((sum, truck) => 
                sum + (parseFloat(truck.vehicleRent) || 0), 0
              );
              if (!mappedPurchase.vehicleRent) {
                mappedPurchase.vehicleRent = totalRent;
                mappedPurchase.vehicle_rent = totalRent;
              }
            }
            
            // Extract rent payer
            if (additionalData.rentPayer) {
              mappedPurchase.rentPayer = additionalData.rentPayer;
            }
            
            // Extract rent payment information
            if (additionalData.rentPaymentType) {
              mappedPurchase.rentPaymentType = additionalData.rentPaymentType;
            }
            if (additionalData.rentPaymentAmount !== undefined) {
              mappedPurchase.rentPaymentAmount = parseFloat(additionalData.rentPaymentAmount) || 0;
            }
            if (additionalData.paymentType) {
              mappedPurchase.paymentType = additionalData.paymentType;
            }
            if (additionalData.paymentAmount !== undefined) {
              mappedPurchase.paymentAmount = parseFloat(additionalData.paymentAmount) || 0;
            }
            
            // Extract vehicle number if not already set from purchase_vehicles table
            if (!mappedPurchase.vehicleNumber && additionalData.vehicleNumber) {
              mappedPurchase.vehicleNumber = additionalData.vehicleNumber;
            }
            if (additionalData.fromAddress) {
              mappedPurchase.fromAddress = additionalData.fromAddress;
              mappedPurchase.from_address = additionalData.fromAddress;
            }
          }
        } catch (e) {
          console.warn('Error parsing purchase notes:', e);
        }
      }
      
      // Load purchase_payments entries
      try {
        const purchasePayments = await new Promise((resolve, reject) => {
          this.db.all(
            `SELECT * FROM purchase_payments WHERE purchase_id = ? ORDER BY created_at ASC`,
            [purchase.id],
            (err, rows) => {
              if (err) reject(err);
              else resolve(rows || []);
            }
          );
        });
        
        if (purchasePayments.length > 0) {
          mappedPurchase.payments = purchasePayments.map(payment => ({
            id: payment.id,
            paymentType: payment.payment_type,
            amount: payment.amount,
            paymentDate: payment.payment_date,
            paymentMethod: payment.payment_method,
            bankAccountId: payment.bank_account_id,
            referenceNumber: payment.reference_number,
            notes: payment.notes,
            createdAt: payment.created_at
          }));
        }
      } catch (error) {
        console.warn(`Error loading purchase_payments for purchase ${purchase.id}:`, error);
      }
      
      return mappedPurchase;
    }));
  }

  async getPurchase(id) {
    console.log(`🔍 getPurchase: Fetching purchase with ID: ${id}`);
    const purchase = await this.get('purchases', id);
    if (!purchase) {
      console.warn(`⚠️ getPurchase: Purchase with ID ${id} not found`);
      return null;
    }
    
    console.log(`✅ getPurchase: Raw purchase from DB:`, {
      id: purchase.id,
      item_name: purchase.item_name,
      quantity: purchase.quantity,
      unit_price: purchase.unit_price,
      total_amount: purchase.total_amount,
      supplier_name: purchase.supplier_name
    });
    
    // Map database snake_case fields to frontend camelCase fields
    const mappedPurchase = {
      id: purchase.id,
      referenceNo: purchase.reference_no,
      reference_no: purchase.reference_no,
      date: purchase.date,
      supplierId: purchase.supplier_id,
      supplier_id: purchase.supplier_id,
      supplierName: purchase.supplier_name,
      supplier_name: purchase.supplier_name,
      itemId: purchase.item_id,
      item_id: purchase.item_id,
      itemName: purchase.item_name,
      item_name: purchase.item_name,
      quantity: purchase.quantity,
      weight: purchase.quantity, // Map quantity to weight for frontend
      unit: purchase.unit,
      unitPrice: purchase.unit_price,
      unit_price: purchase.unit_price,
      totalAmount: purchase.total_amount,
      total_amount: purchase.total_amount,
      itemsTotal: purchase.items_total,
      items_total: purchase.items_total,
      vehicleRentTotal: purchase.vehicle_rent_total,
      vehicle_rent_total: purchase.vehicle_rent_total,
      paidAmount: purchase.paid_amount,
      paid_amount: purchase.paid_amount,
      balanceAmount: purchase.balance_amount,
      balance_amount: purchase.balance_amount,
      paymentType: purchase.payment_type,
      payment_type: purchase.payment_type,
      paymentAmount: purchase.payment_amount,
      payment_amount: purchase.payment_amount,
      paymentAccountId: purchase.payment_account_id === null ? 'cash' : purchase.payment_account_id,
      payment_account_id: purchase.payment_account_id,
      rentPayer: purchase.rent_payer,
      rent_payer: purchase.rent_payer,
      rentPaymentType: purchase.rent_payment_type,
      rent_payment_type: purchase.rent_payment_type,
      rentPaymentAmount: purchase.rent_payment_amount,
      rent_payment_amount: purchase.rent_payment_amount,
      rentPaymentAccountId: purchase.rent_payment_account_id === null ? 'cash' : purchase.rent_payment_account_id,
      rent_payment_account_id: purchase.rent_payment_account_id,
      status: purchase.status,
      notes: purchase.notes,
      destination: purchase.destination || 'vehicle',
      warehouse_name: purchase.warehouse_name,
      warehouseName: purchase.warehouse_name,
      tradeId: purchase.trade_id,
      trade_id: purchase.trade_id,
      fromAddress: purchase.from_address || null,
      from_address: purchase.from_address || null,
      createdAt: purchase.created_at,
      created_at: purchase.created_at,
      updatedAt: purchase.updated_at,
      updated_at: purchase.updated_at
    };
    
    console.log(`✅ getPurchase: Mapped purchase:`, {
      id: mappedPurchase.id,
      itemName: mappedPurchase.itemName,
      weight: mappedPurchase.weight,
      unitPrice: mappedPurchase.unitPrice,
      totalAmount: mappedPurchase.totalAmount,
      supplierName: mappedPurchase.supplierName
    });
    
    // Load vehicles from purchase_vehicles table (proper relational storage)
    try {
      const purchaseVehicles = await this.query('purchase_vehicles', { purchase_id: purchase.id });
      if (purchaseVehicles && purchaseVehicles.length > 0) {
        mappedPurchase.trucks = purchaseVehicles.map(pv => ({
          vehicleNumber: pv.vehicle_number,
          weight: pv.weight,
          vehicleRent: pv.vehicle_rent
        }));
        
        // Calculate total vehicle rent
        const totalRent = purchaseVehicles.reduce((sum, pv) => sum + (parseFloat(pv.vehicle_rent) || 0), 0);
        mappedPurchase.vehicleRent = totalRent;
        mappedPurchase.vehicle_rent = totalRent;
        
        // Set vehicleNumber for backward compatibility (first vehicle or combined)
        if (purchaseVehicles.length === 1) {
          mappedPurchase.vehicleNumber = purchaseVehicles[0].vehicle_number;
        } else if (purchaseVehicles.length > 1) {
          mappedPurchase.vehicleNumber = purchaseVehicles.map(pv => pv.vehicle_number).filter(Boolean).join(', ');
        }
      }
    } catch (error) {
      console.warn(`Error loading vehicles for purchase ${purchase.id}:`, error);
    }
    
    // Parse additional data from notes if present (for backward compatibility and payment info)
    if (purchase.notes) {
      try {
        const notesMatch = purchase.notes.match(/Additional Data: ({.*})/s);
        if (notesMatch) {
          const additionalData = JSON.parse(notesMatch[1]);
          
          // Extract vehicle rent if not already set from purchase_vehicles table
          if (!mappedPurchase.vehicleRent && additionalData.vehicleRent !== undefined) {
            mappedPurchase.vehicleRent = parseFloat(additionalData.vehicleRent) || 0;
            mappedPurchase.vehicle_rent = mappedPurchase.vehicleRent;
          }
          
          // If trucks are in notes (old format), merge them but prefer purchase_vehicles table data
          if (!mappedPurchase.trucks && additionalData.trucks && Array.isArray(additionalData.trucks)) {
            mappedPurchase.trucks = additionalData.trucks;
            const totalRent = additionalData.trucks.reduce((sum, truck) => 
              sum + (parseFloat(truck.vehicleRent) || 0), 0
            );
            if (!mappedPurchase.vehicleRent) {
              mappedPurchase.vehicleRent = totalRent;
              mappedPurchase.vehicle_rent = totalRent;
            }
          }
          
          // Extract rent payer
          if (additionalData.rentPayer) {
            mappedPurchase.rentPayer = additionalData.rentPayer;
          }
          
          // Extract rent payment information
          if (additionalData.rentPaymentType) {
            mappedPurchase.rentPaymentType = additionalData.rentPaymentType;
          }
          if (additionalData.rentPaymentAmount !== undefined) {
            mappedPurchase.rentPaymentAmount = parseFloat(additionalData.rentPaymentAmount) || 0;
          }
          if (additionalData.paymentType) {
            mappedPurchase.paymentType = additionalData.paymentType;
          }
          if (additionalData.paymentAmount !== undefined) {
            mappedPurchase.paymentAmount = parseFloat(additionalData.paymentAmount) || 0;
          }
          
          // Extract vehicle number if not already set from purchase_vehicles table
          if (!mappedPurchase.vehicleNumber && additionalData.vehicleNumber) {
            mappedPurchase.vehicleNumber = additionalData.vehicleNumber;
          }
          if (additionalData.fromAddress && !(mappedPurchase.fromAddress || mappedPurchase.from_address)) {
            mappedPurchase.fromAddress = additionalData.fromAddress;
            mappedPurchase.from_address = additionalData.fromAddress;
          }
        }
      } catch (e) {
        console.warn('Error parsing purchase notes:', e);
      }
    }
    
    // Load purchase_payments entries
    try {
      const purchasePayments = await new Promise((resolve, reject) => {
        this.db.all(
          `SELECT * FROM purchase_payments WHERE purchase_id = ? ORDER BY created_at ASC`,
          [purchase.id],
          (err, rows) => {
            if (err) reject(err);
            else resolve(rows || []);
          }
        );
      });
      
      if (purchasePayments.length > 0) {
        mappedPurchase.payments = purchasePayments.map(payment => ({
          id: payment.id,
          paymentType: payment.payment_type,
          amount: payment.amount,
          paymentDate: payment.payment_date,
          paymentMethod: payment.payment_method,
          bankAccountId: payment.bank_account_id,
          referenceNumber: payment.reference_number,
          notes: payment.notes,
          createdAt: payment.created_at
        }));
      }
    } catch (error) {
      console.warn(`Error loading purchase_payments for purchase ${purchase.id}:`, error);
    }
    
    return mappedPurchase;
  }

  async _resolveFirstVehicleIdFromTrucks(trucks) {
    if (!trucks || trucks.length === 0) return null;
    const firstTruck = trucks[0];
    const vn = (firstTruck.vehicleNumber || firstTruck.vehicle_number || '').trim();
    if (!vn) return null;
    const vehicles = await this.query('vehicles', { plate_number: vn });
    if (vehicles && vehicles.length > 0) return vehicles[0].id;
    return null;
  }

  async addPurchase(data) {
    // Generate a unique request ID for this purchase attempt to track duplicates
    const requestId = `PURCHASE-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    console.log(`🛒 [${requestId}] Starting purchase creation with data:`, JSON.stringify(data, null, 2));
    
    try {
      
      // Map frontend field names to database field names
      const supplierId = data.supplierId || data.supplier_id;
      const supplierName = data.supplierName || data.supplier_name;
      const itemName = data.itemName || data.item_name;
      const date = data.date;
      
      // Extract weight - handle both direct weight and trucks array
      let weight = parseFloat(data.weight) || 0;
      if (weight === 0 && data.trucks && Array.isArray(data.trucks) && data.trucks.length > 0) {
        // Calculate weight from trucks array
        weight = data.trucks.reduce((sum, truck) => sum + (parseFloat(truck.weight) || 0), 0);
        console.log(`📊 Calculated weight from trucks: ${weight}kg`);
      }
      if (weight === 0 && data.truckWeights && Array.isArray(data.truckWeights)) {
        // Fallback to truckWeights array
        weight = data.truckWeights.reduce((sum, w) => sum + (parseFloat(w) || 0), 0);
        console.log(`📊 Calculated weight from truckWeights: ${weight}kg`);
      }
      
      const quantity = weight; // Use weight as quantity
      const unit = data.unit || 'kg';
      const unitPrice = parseFloat(data.unitPrice || data.unit_price) || 0;
      
      // Extract vehicle rent - handle both direct and trucks array
      let vehicleRent = parseFloat(data.vehicleRent || data.vehicle_rent) || 0;
      if (vehicleRent === 0 && data.trucks && Array.isArray(data.trucks) && data.trucks.length > 0) {
        // Calculate rent from trucks array
        vehicleRent = data.trucks.reduce((sum, truck) => sum + (parseFloat(truck.vehicleRent) || 0), 0);
        console.log(`💰 Calculated vehicle rent from trucks: ${vehicleRent}`);
      }
      
      const totalAmount = parseFloat(data.totalAmount || data.total_amount) || 0;
      const selectedItemId = data.selectedItemId || data.item_id || data.itemId;
      const isNewItem = data.isNewItem || false;
      
      // Calculate items total (excluding vehicle rent)
      const itemsTotal = totalAmount - vehicleRent;
      
      // Payment information
      const paymentType = data.paymentType || data.payment_type || 'credit';
      const paymentAccountId = data.paymentAccountId || data.payment_account_id;
      const paymentAmount = parseFloat(data.paymentAmount || data.payment_amount) || 0;
      
      // Rent payment information
      const rentPayer = data.rentPayer || data.rent_payer;
      const rentPaymentType = data.rentPaymentType || data.rent_payment_type;
      const rentPaymentAccountId = data.rentPaymentAccountId || data.rent_payment_account_id;
      const rentPaymentAmount = parseFloat(data.rentPaymentAmount || data.rent_payment_amount) || 0;
      
      // Trucks data
      const trucks = data.trucks || [];
      
      // Destination: vehicle | warehouse | direct_sale (direct_sale = no stock, e.g. direct trade)
      const destination = (data.destination || '').trim() || (trucks.length > 0 ? 'vehicle' : 'warehouse');
      const warehouseName = (data.warehouse_name || data.warehouseName || '').trim() || 'Main';
      
      // Generate reference number if not provided
      let referenceNo = data.reference_no || data.referenceNo;
      if (!referenceNo) {
        referenceNo = await this.generateReferenceNumber('purchase');
      }
      
      // Build notes: user notes + Additional Data (fromAddress, etc.)
      let userNotes = (data.notes || '').replace(/\s*Additional Data: \{[\s\S]*\}/, '').trim();
      let additionalData = {};
      try {
        const m = (data.notes || '').match(/Additional Data: (\{[\s\S]*\})/);
        if (m) additionalData = JSON.parse(m[1]);
      } catch (_) {}
      if (data.fromAddress || data.from_address) additionalData.fromAddress = data.fromAddress || data.from_address;
      const notes = userNotes + (Object.keys(additionalData).length > 0 ? '\nAdditional Data: ' + JSON.stringify(additionalData) : '');
      
      // Parse payment_account_id - handle 'cash', 'customer_pay_direct', or numeric ID
      let paymentAccountIdValue = null;
      if (paymentAccountId) {
        if (paymentAccountId === 'cash') {
          paymentAccountIdValue = null;
        } else if (paymentAccountId === 'customer_pay_direct') {
          // Direct trade: customer pays supplier; no bank movement
          paymentAccountIdValue = null;
        } else {
          paymentAccountIdValue = parseInt(paymentAccountId);
          if (isNaN(paymentAccountIdValue)) {
            paymentAccountIdValue = null;
          }
        }
      }
      
      // Parse rent_payment_account_id
      let rentPaymentAccountIdValue = null;
      if (rentPaymentAccountId) {
        if (rentPaymentAccountId === 'cash') {
          rentPaymentAccountIdValue = null;
        } else {
          rentPaymentAccountIdValue = parseInt(rentPaymentAccountId);
          if (isNaN(rentPaymentAccountIdValue)) {
            rentPaymentAccountIdValue = null;
          }
        }
      }
      
      // Validate required fields
      if (!supplierId) {
        throw new Error('Supplier ID is required');
      }
      if (!itemName || itemName.trim() === '') {
        throw new Error('Item name is required');
      }
      if (!date) {
        throw new Error('Date is required');
      }
      if (weight <= 0) {
        throw new Error(`Weight must be greater than 0. Received: ${weight} from data: ${JSON.stringify({weight: data.weight, trucks: data.trucks, truckWeights: data.truckWeights})}`);
      }
      if (unitPrice <= 0) {
        throw new Error(`Unit price must be greater than 0. Received: ${unitPrice}`);
      }
      if (totalAmount <= 0) {
        throw new Error(`Total amount must be greater than 0. Received: ${totalAmount}`);
      }
      
      console.log('✅ Validation passed. Processing purchase...');
      console.log(`   Supplier: ${supplierName} (ID: ${supplierId})`);
      console.log(`   Item: ${itemName}, Weight: ${weight} ${unit}, Price: ${unitPrice}/kg`);
      console.log(`   Items Total: ${itemsTotal}, Vehicle Rent: ${vehicleRent}, Total: ${totalAmount}`);
      console.log(`   Payment: ${paymentType}, Amount: ${paymentAmount}`);
      console.log(`   Rent Payer: ${rentPayer}`);
      
      // Check for duplicate purchase (same supplier, item, date, and amount within last 10 seconds)
      // This prevents accidental double submissions
      // Use a more comprehensive check including quantity to catch exact duplicates
      const recentDuplicate = await new Promise((resolve, reject) => {
        const tenSecondsAgo = new Date(Date.now() - 10000).toISOString();
        this.db.get(
          `SELECT id FROM purchases 
           WHERE supplier_id = ? 
           AND item_name = ? 
           AND date = ? 
           AND quantity = ?
           AND total_amount = ? 
           AND created_at > ?
           ORDER BY created_at DESC 
           LIMIT 1`,
          [supplierId, itemName.trim(), date, quantity, totalAmount, tenSecondsAgo],
          (err, row) => {
            if (err) {
              console.error('Error checking for duplicate purchase:', err);
              resolve(null); // Don't block on error, just continue
            } else {
              resolve(row);
            }
          }
        );
      });
      
      if (recentDuplicate) {
        console.warn(`⚠️ [${requestId}] Duplicate purchase detected (same data within last 10 seconds). Returning existing purchase.`);
        const existingPurchase = await this.get('purchases', recentDuplicate.id);
        if (existingPurchase) {
          console.log(`✅ [${requestId}] Returning existing purchase to prevent duplicate:`, existingPurchase.id);
          return existingPurchase;
        }
      }
      
      // Get or create item
      // Priority: 1) Use selectedItemId if provided, 2) Find by name if isNewItem=false, 3) Create new if isNewItem=true
      let itemId = null;
      let itemWasJustCreated = false; // Track if we just created the item to skip stock update
      
      // First priority: If selectedItemId is provided, use it directly (user explicitly selected an item)
      if (selectedItemId && selectedItemId !== '' && selectedItemId !== 0 && selectedItemId !== '0') {
        console.log(`📦 [${requestId}] Using provided selectedItemId: ${selectedItemId}`);
        itemId = selectedItemId;
        // Verify item exists
        const existingItem = await this.get('scrap_items', itemId);
        if (!existingItem) {
          throw new Error(`Item with ID ${itemId} not found.`);
        }
        console.log(`✅ [${requestId}] Verified selected item: ${existingItem.name} (ID: ${itemId})`);
      } else if (!isNewItem) {
        // Second priority: isNewItem is false but no selectedItemId - try to find by name
        console.log(`📦 [${requestId}] No selectedItemId provided, but isNewItem=false. Searching for item by name: "${itemName}"`);
        const existingItems = await this.query('scrap_items', {});
        // If multiple items with same name exist, prefer the one with stock > 0
        const matchingItems = existingItems.filter(item => 
          item.name && itemName && item.name.toLowerCase().trim() === itemName.toLowerCase().trim()
        );
        
        if (matchingItems.length > 0) {
          // Prefer item with stock > 0, otherwise use the first one
          const matchingItem = matchingItems.find(item => (item.currentStock || item.weight || 0) > 0) || matchingItems[0];
          console.log(`✅ [${requestId}] Found ${matchingItems.length} existing item(s) by name, using: "${matchingItem.name}" (ID: ${matchingItem.id})`);
          itemId = matchingItem.id;
          // Verify item exists
          const existingItem = await this.get('scrap_items', itemId);
          if (!existingItem) {
            throw new Error(`Item with ID ${itemId} not found.`);
          }
          console.log(`✅ [${requestId}] Using existing item: ${existingItem.name}`);
        } else {
          throw new Error(`Item "${itemName}" not found. Please select an existing item or create a new one.`);
        }
      } else {
        // Third priority: isNewItem is true - ALWAYS check for existing item by name first to prevent duplicates
        console.log(`📦 [${requestId}] isNewItem=true. Checking for existing item by name: "${itemName}"`);
        const existingItems = await this.query('scrap_items', {});
        const matchingItems = existingItems.filter(item => 
          item.name && itemName && item.name.toLowerCase().trim() === itemName.toLowerCase().trim()
        );
        
        if (matchingItems.length > 0) {
          // Found existing item(s) - merge them if there are duplicates
          if (matchingItems.length > 1) {
            console.log(`⚠️ [${requestId}] Found ${matchingItems.length} duplicate items with name "${itemName}". Merging into one item.`);
            // Use the item with the lowest ID (oldest) as the base
            matchingItems.sort((a, b) => a.id - b.id);
            const baseItem = matchingItems[0];
            let totalWeight = parseFloat(baseItem.weight || 0) || 0;
            let totalValue = parseFloat(baseItem.value || 0) || (totalWeight * (parseFloat(baseItem.unit_price || 0) || 0));
            
            // Aggregate all duplicate items
            for (let i = 1; i < matchingItems.length; i++) {
              const dupItem = matchingItems[i];
              const dupWeight = parseFloat(dupItem.weight || 0) || 0;
              const dupPrice = parseFloat(dupItem.unit_price || 0) || 0;
              const dupValue = parseFloat(dupItem.value || 0) || (dupWeight * dupPrice);
              
              totalWeight += dupWeight;
              totalValue += dupValue;
              
              // Delete duplicate items (keep only the base item)
              try {
                await this.run(`DELETE FROM scrap_items WHERE id = ?`, [dupItem.id]);
                console.log(`✅ [${requestId}] Deleted duplicate item ID ${dupItem.id}`);
              } catch (delError) {
                console.warn(`⚠️ [${requestId}] Could not delete duplicate item ID ${dupItem.id}:`, delError.message);
              }
            }
            
            // Calculate average price
            const averagePrice = totalWeight > 0 ? totalValue / totalWeight : (parseFloat(baseItem.unit_price || 0) || unitPrice);
            
            // Update base item with aggregated values
            await this.updateItem(baseItem.id, {
              weight: totalWeight,
              unit_price: averagePrice,
              value: totalWeight * averagePrice
            });
            
            itemId = baseItem.id;
            console.log(`✅ [${requestId}] Merged ${matchingItems.length} duplicate items into item ID ${itemId} (total weight: ${totalWeight}kg)`);
          } else {
            // Single matching item
            const matchingItem = matchingItems[0];
            console.log(`✅ [${requestId}] Found existing item by name, using: "${matchingItem.name}" (ID: ${matchingItem.id})`);
            itemId = matchingItem.id;
          }
          
          // Verify item exists
          const existingItem = await this.get('scrap_items', itemId);
          if (!existingItem) {
            throw new Error(`Item with ID ${itemId} not found.`);
          }
          console.log(`✅ [${requestId}] Using existing item: ${existingItem.name}`);
        } else {
          // No matching item found - create new one with initial weight (not 0, but the purchase weight)
          console.log(`📦 [${requestId}] No existing item found, creating new item: "${itemName}"`);
          try {
            // Create item with initial weight from purchase to avoid 0-weight items
            const initialWeight = weight || 0;
            const initialValue = initialWeight * unitPrice;
            
            itemId = await this.addItem({
              name: itemName.trim(),
              weight: initialWeight, // Set initial weight from purchase, not 0
              unit: 'kg',
              unit_price: unitPrice,
              value: initialValue,
              description: `Created from purchase on ${date}`
            });
            itemWasJustCreated = true; // Mark that we just created this item
            console.log(`✅ [${requestId}] Created new item with ID: ${itemId}, initial weight: ${initialWeight}kg`);
            
            // Verify item was created
            const createdItem = await this.get('scrap_items', itemId);
            if (!createdItem) {
              throw new Error(`Failed to create item: Item was not found after creation (ID: ${itemId})`);
            }
            console.log(`✅ [${requestId}] Verified item creation: ${createdItem.name}, weight: ${createdItem.weight}kg`);
          } catch (itemError) {
            console.error(`❌ [${requestId}] Error creating item:`, itemError);
            throw new Error(`Failed to create item: ${itemError.message}`);
          }
        }
      }
      
      // Final verification that itemId is set
      if (!itemId) {
        throw new Error('Item ID could not be determined. Please select an existing item or create a new one.');
      }
      
      console.log(`✅ [${requestId}] Final item ID to use: ${itemId}`);
      
      // Double-check for duplicate purchase right before inserting (race condition protection)
      // This is a final check to prevent duplicates even if two requests come in simultaneously
      const finalDuplicateCheck = await new Promise((resolve, reject) => {
        const tenSecondsAgo = new Date(Date.now() - 10000).toISOString();
        this.db.get(
          `SELECT id FROM purchases 
           WHERE supplier_id = ? 
           AND item_name = ? 
           AND date = ? 
           AND quantity = ?
           AND total_amount = ? 
           AND created_at > ?
           ORDER BY created_at DESC 
           LIMIT 1`,
          [supplierId, itemName.trim(), date, quantity, totalAmount, tenSecondsAgo],
          (err, row) => {
            if (err) {
              console.error('Error in final duplicate check:', err);
              resolve(null); // Don't block on error
            } else {
              resolve(row);
            }
          }
        );
      });
      
      if (finalDuplicateCheck) {
        console.warn(`⚠️ [${requestId}] Final duplicate check: Duplicate purchase detected right before insert. Returning existing purchase.`);
        const existingPurchase = await this.get('purchases', finalDuplicateCheck.id);
        if (existingPurchase) {
          console.log(`✅ [${requestId}] Returning existing purchase to prevent duplicate:`, existingPurchase.id);
          return existingPurchase;
        }
      }
      
      // Insert purchase record
      console.log(`💾 [${requestId}] Inserting purchase record...`);
      console.log('   Insert values:', {
        referenceNo,
        date,
        supplierId,
        supplierName,
        itemName,
        quantity,
        unit,
        unitPrice,
        totalAmount,
        paymentAmount,
        balanceAmount: totalAmount - paymentAmount
      });

    const fromAddressValue = (data.fromAddress || data.from_address || '').toString().trim() || null;
    const result = await this.run(
      `INSERT INTO purchases (
        reference_no, date, supplier_id, supplier_name, item_id, item_name,
        quantity, unit, unit_price, total_amount, items_total, vehicle_rent_total,
        paid_amount, balance_amount, payment_type, payment_amount, payment_account_id,
        rent_payer, rent_payment_type, rent_payment_amount, rent_payment_account_id,
        destination, warehouse_name, status, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
          referenceNo,
          date,
          supplierId,
          supplierName,
          itemId,
          itemName.trim(),
          quantity,
          unit,
          unitPrice,
          totalAmount,
          itemsTotal,
          vehicleRent,
          paymentAmount,
          totalAmount - paymentAmount,
          paymentType || 'credit',
          paymentAmount || 0,
          paymentAccountIdValue,
          rentPayer || null,
          rentPaymentType || null,
          rentPaymentAmount || 0,
          rentPaymentAccountIdValue,
          destination,
          destination === 'warehouse' ? warehouseName : null,
          'pending',
          notes
        ]
      );
      
      const purchaseId = result.id;
      console.log(`✅ [${requestId}] Purchase record created with ID: ${purchaseId}, Reference: ${referenceNo}`);
      
      // Explicitly update from_address in case INSERT column failed (migration timing)
      if (fromAddressValue) {
        try {
          await this.run('UPDATE purchases SET from_address = ? WHERE id = ?', [fromAddressValue, purchaseId]);
        } catch (e) {
          console.warn('Could not set from_address (column may not exist):', e?.message);
        }
      }

      // Verify purchase was created correctly
      const verifyPurchase = await this.get('purchases', purchaseId);
      if (!verifyPurchase) {
        throw new Error(`Purchase record was not found after creation (ID: ${purchaseId})`);
      }
      console.log(`✅ Verified purchase creation:`, {
        id: verifyPurchase.id,
        item_name: verifyPurchase.item_name,
        quantity: verifyPurchase.quantity,
        unit_price: verifyPurchase.unit_price,
        total_amount: verifyPurchase.total_amount
      });
      
      // Save vehicle details to purchase_vehicles table (proper relational storage)
      if (trucks && trucks.length > 0) {
        console.log(`🚛 Saving ${trucks.length} vehicle(s) to purchase_vehicles table...`);
        for (const truck of trucks) {
          if (truck.vehicleNumber && truck.vehicleNumber.trim()) {
            const vehicleNumber = truck.vehicleNumber.trim();
            const truckWeight = parseFloat(truck.weight) || 0;
            const truckRent = parseFloat(truck.vehicleRent) || 0;
            
            try {
              // Check if vehicle exists in vehicles table by plate_number
              let vehicleId = null;
              const existingVehicles = await this.query('vehicles', { plate_number: vehicleNumber });
              
              if (existingVehicles.length > 0) {
                vehicleId = existingVehicles[0].id;
                console.log(`✅ Vehicle ${vehicleNumber} found in vehicles table (ID: ${vehicleId})`);
              } else {
                // Vehicle doesn't exist, create it
                console.log(`📝 Creating vehicle ${vehicleNumber} in vehicles table...`);
                try {
                  vehicleId = await this.addVehicle({
                    plate_number: vehicleNumber,
                    make: null,
                    model: null,
                    year: null,
                    driver_name: null,
                    driver_phone: null
                  });
                  console.log(`✅ Vehicle ${vehicleNumber} created in vehicles table (ID: ${vehicleId})`);
                } catch (vehicleError) {
                  console.warn(`⚠️ Could not create vehicle ${vehicleNumber}:`, vehicleError.message);
                  // Continue without vehicle_id - we'll still store vehicle_number
                }
              }
              
              // Insert into purchase_vehicles table
              await this.run(
                `INSERT INTO purchase_vehicles (purchase_id, vehicle_id, vehicle_number, weight, vehicle_rent)
                 VALUES (?, ?, ?, ?, ?)`,
                [purchaseId, vehicleId, vehicleNumber, truckWeight, truckRent]
              );
              console.log(`✅ Saved vehicle ${vehicleNumber} to purchase_vehicles: weight=${truckWeight}kg, rent=${truckRent}`);
            } catch (error) {
              console.error(`❌ Error saving vehicle ${vehicleNumber} to purchase_vehicles:`, error);
              // Continue with other vehicles even if one fails
            }
          }
        }
        console.log(`✅ All vehicles saved to purchase_vehicles table`);
      }
      
      // Update stock/inventory (skip for direct_sale e.g. direct trade)
      if (destination === 'direct_sale') {
        console.log(`ℹ️ [${requestId}] Destination=direct_sale: skipping stock update`);
      } else if (itemId && weight > 0 && !itemWasJustCreated) {
        console.log('📊 Updating stock/inventory...');
        const item = await this.get('scrap_items', itemId);
        if (item) {
          const currentWeight = parseFloat(item.weight) || 0;
          const newWeight = currentWeight + weight;
          const newValue = newWeight * unitPrice;
          await this.updateItem(itemId, {
            weight: newWeight,
            unit_price: unitPrice,
            value: newValue
          });
          if (destination === 'warehouse') {
            await this.adjustLot(itemId, 'warehouse', warehouseName, weight);
            console.log(`✅ Warehouse lot (${warehouseName}) +${weight}kg; aggregate ${currentWeight}kg → ${newWeight}kg`);
          } else {
            console.log(`✅ Stock updated (vehicle): ${currentWeight}kg → ${newWeight}kg (Item ID: ${itemId})`);
          }
        } else {
          console.warn(`⚠️ Item not found with ID: ${itemId}, skipping stock update`);
        }
      } else if (itemWasJustCreated) {
        if (destination === 'warehouse' && itemId && weight > 0) {
          await this.adjustLot(itemId, 'warehouse', warehouseName, weight);
          console.log(`ℹ️ [${requestId}] New item + warehouse lot (${warehouseName}): +${weight}kg`);
        } else {
          console.log(`ℹ️ [${requestId}] Item was just created with initial weight (${weight}kg), skipping stock update to prevent duplicate`);
        }
      }
      
      // Check if customer pays supplier directly (from trade data) - declare once
      const customerPayToSupplier = data.customerPayToSupplier || data.customer_pay_to_supplier;
      
      // Handle immediate payment for items
      // Skip bank/cash balance update if customer pays supplier directly
      if (paymentType === 'immediate' && paymentAccountId && paymentAmount > 0) {
        if (customerPayToSupplier && paymentAccountId === 'customer_pay_direct') {
          console.log(`ℹ️ [${requestId}] Customer pays supplier directly - skipping bank/cash balance update`);
          // Still update paid_amount to record that supplier was paid
          await this.run(
            `UPDATE purchases SET paid_amount = ?, balance_amount = ? WHERE id = ?`,
            [paymentAmount, totalAmount - paymentAmount, purchaseId]
          );
        } else {
          console.log(`💳 [${requestId}] Processing immediate payment for items: ${paymentAmount} from ${paymentAccountId === 'cash' ? 'Cash' : `Bank Account ${paymentAccountId}`}`);
          
          let accountBeforeBalance = 0;
        let accountAfterBalance = 0;
        let accountName = '';
        let bankAccountIdForPayment = null;
        
        if (paymentAccountId === 'cash') {
          // Get cash balance before update
          const cashAccounts = await this.query('bank_accounts', { account_type: 'cash' });
          if (cashAccounts.length > 0) {
            accountBeforeBalance = parseFloat(cashAccounts[0].current_balance) || 0;
            accountName = 'Cash';
            bankAccountIdForPayment = cashAccounts[0].id; // Store cash account ID
          }
          
          accountAfterBalance = await this.updateCashBalance(paymentAmount, 'subtract');
          
          // Verify the update
          const verifyCashAccounts = await this.query('bank_accounts', { account_type: 'cash' });
          if (verifyCashAccounts.length > 0) {
            const actualBalance = parseFloat(verifyCashAccounts[0].current_balance) || 0;
            console.log(`✅ [${requestId}] Cash balance updated: ${accountBeforeBalance} → ${actualBalance} (subtracted ${paymentAmount})`);
            if (Math.abs(actualBalance - accountAfterBalance) > 0.01) {
              console.warn(`⚠️ [${requestId}] Balance mismatch! Expected: ${accountAfterBalance}, Actual: ${actualBalance}`);
            }
          }
        } else {
          bankAccountIdForPayment = parseInt(paymentAccountId);
          if (isNaN(bankAccountIdForPayment)) {
            throw new Error(`Invalid bank account ID: ${paymentAccountId}`);
          }
          
          // Get bank account balance before update
          const bankAccount = await this.getBankAccount(bankAccountIdForPayment);
          if (!bankAccount) {
            throw new Error(`Bank account with ID ${bankAccountIdForPayment} not found`);
          }
          accountBeforeBalance = parseFloat(bankAccount.current_balance) || 0;
          accountName = bankAccount.account_name || `Bank Account ${bankAccountIdForPayment}`;
          
          accountAfterBalance = await this.updateBankAccountBalance(bankAccountIdForPayment, paymentAmount, 'subtract');
          
          // Verify the update
          const verifyBankAccount = await this.getBankAccount(bankAccountIdForPayment);
          if (verifyBankAccount) {
            const actualBalance = parseFloat(verifyBankAccount.current_balance) || 0;
            console.log(`✅ [${requestId}] Bank account "${accountName}" balance updated: ${accountBeforeBalance} → ${actualBalance} (subtracted ${paymentAmount})`);
            if (Math.abs(actualBalance - accountAfterBalance) > 0.01) {
              console.warn(`⚠️ [${requestId}] Balance mismatch! Expected: ${accountAfterBalance}, Actual: ${actualBalance}`);
            }
          }
        }
        
        // Update purchase paid_amount
        await this.run(
          `UPDATE purchases SET paid_amount = ?, balance_amount = ? WHERE id = ?`,
          [paymentAmount, totalAmount - paymentAmount, purchaseId]
        );
        console.log(`✅ [${requestId}] Purchase payment recorded: ${paymentAmount} paid from ${accountName}, ${totalAmount - paymentAmount} remaining`);
        
        // Create purchase_payment entry for items payment
        const paymentRef = await this.generateReferenceNumber('payment');
        await this.run(
          `INSERT INTO purchase_payments (
            purchase_id, payment_type, amount, payment_date, payment_method, bank_account_id, reference_number, notes
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            purchaseId,
            'items', // Payment type: 'items' or 'rent'
            paymentAmount,
            date,
            paymentAccountId === 'cash' ? 'cash' : 'bank_transfer',
            bankAccountIdForPayment,
            paymentRef,
            `Immediate payment for purchase items (purchase ${referenceNo})`
          ]
        );
        console.log(`✅ [${requestId}] Created purchase_payment entry for items: ${paymentRef}`);

        // Create transaction for ledger (payment to supplier)
        const itemsTxnRef = await this.generateReferenceNumber('transaction');
        await this.addTransaction({
          type: 'expense',
          reference_no: itemsTxnRef,
          date: date,
          description: `Payment to supplier for purchase ${referenceNo} (${supplierName || 'Supplier'})`,
          amount: paymentAmount,
          total_amount: paymentAmount,
          balance_amount: 0,
          payment_method: paymentAccountId === 'cash' ? 'cash' : 'bank',
          status: 'completed',
          notes: `Purchase items payment (purchase ${referenceNo})`,
          from_account_type: paymentAccountId === 'cash' ? 'cash' : 'bank',
          from_account_id: paymentAccountId === 'cash' ? null : bankAccountIdForPayment,
          to_account_type: null,
          to_account_id: null
        });
        console.log(`✅ [${requestId}] Transaction created for items payment: ${itemsTxnRef}`);
        }
      }
      
      // Handle supplier balance (only for items credit portion, excluding vehicle rent)
      // Vehicle rent is handled separately based on rentPayer
      const itemsCreditAmount = itemsTotal - paymentAmount;
      
      if (supplierId && itemsCreditAmount > 0) {
        // If customer pays supplier directly, supplier already got paid - don't update balance
        if (customerPayToSupplier) {
          console.log(`ℹ️ Customer pays supplier directly - skipping supplier balance update for items (supplier already paid)`);
        } else {
          console.log(`💰 Updating supplier balance: +${itemsCreditAmount} (items credit)`);
          // For suppliers: positive balance means we owe them (payable)
          // When we purchase on credit, we owe them, so balance increases
          await this.updateAccountBalance('supplier', supplierId, itemsCreditAmount, 'add');
          
          // Get updated supplier balance for logging
          const supplier = await this.get('suppliers', supplierId);
          console.log(`✅ Supplier balance updated: ${supplier?.current_balance || 'N/A'}`);
          
          // Create payable entry for credit purchase
          console.log('📝 Creating payable entry for items credit...');
          await this.createPayableReceivable({
            type: 'payable',
            account_type: 'supplier',
            account_id: supplierId,
            transaction_id: purchaseId,
            invoice_number: referenceNo,
            original_amount: itemsCreditAmount,
            due_date: null,
            description: `Purchase: ${itemName} - ${weight} ${unit}`,
            notes: `Purchase reference: ${referenceNo}`
          });
          console.log(`✅ Payable entry created for items: ${itemsCreditAmount}`);
        }
      } else if (itemsCreditAmount <= 0) {
        console.log(`ℹ️ No supplier balance update needed (items fully paid or no credit)`);
      }
      
      // Register vehicles if they don't exist (optional - for tracking)
      if (trucks && trucks.length > 0) {
        console.log(`🚛 Processing ${trucks.length} vehicle(s)...`);
        for (const truck of trucks) {
          if (truck.vehicleNumber && truck.vehicleNumber.trim()) {
            try {
              // Check if vehicle exists
              const existingVehicles = await this.query('vehicles', { plate_number: truck.vehicleNumber.trim() });
              if (existingVehicles.length === 0) {
                // Vehicle doesn't exist, but we'll just log it
                // Frontend can handle auto-registration if needed
                console.log(`ℹ️ Vehicle ${truck.vehicleNumber} not found in vehicles table (can be auto-registered by frontend)`);
              } else {
                console.log(`✅ Vehicle ${truck.vehicleNumber} exists in database`);
              }
            } catch (error) {
              console.warn(`⚠️ Could not check vehicle ${truck.vehicleNumber}:`, error.message);
            }
          }
        }
      }
      
      // Handle vehicle rent
      if (vehicleRent > 0) {
        console.log(`🚚 Processing vehicle rent: ${vehicleRent}, Payer: ${rentPayer}`);
        console.log(`   Rent Payment Details: Type=${rentPaymentType}, AccountId=${rentPaymentAccountId}, Amount=${rentPaymentAmount}`);
        if (rentPayer === 'owner') {
          // Owner pays rent - create transaction (not expense) or payable
          // Parse rentPaymentAmount to ensure it's a number
          const parsedRentPaymentAmount = parseFloat(rentPaymentAmount) || 0;
          if (rentPaymentType === 'immediate' && rentPaymentAccountId && parsedRentPaymentAmount > 0) {
            console.log(`💳 Processing immediate rent payment: ${parsedRentPaymentAmount} from ${rentPaymentAccountId === 'cash' ? 'Cash' : `Bank Account ${rentPaymentAccountId}`}`);
            
            let rentAccountBeforeBalance = 0;
            let rentAccountAfterBalance = 0;
            let rentAccountName = '';
            
            // Immediate payment - update bank account
            if (rentPaymentAccountId === 'cash') {
              // Get cash balance before update
              const cashAccounts = await this.query('bank_accounts', { account_type: 'cash' });
              if (cashAccounts.length > 0) {
                rentAccountBeforeBalance = parseFloat(cashAccounts[0].current_balance) || 0;
                rentAccountName = 'Cash';
              }
              
              rentAccountAfterBalance = await this.updateCashBalance(parsedRentPaymentAmount, 'subtract');
              
              // Verify the update
              const verifyCashAccounts = await this.query('bank_accounts', { account_type: 'cash' });
              if (verifyCashAccounts.length > 0) {
                const actualBalance = parseFloat(verifyCashAccounts[0].current_balance) || 0;
                console.log(`✅ Cash balance updated for rent: ${rentAccountBeforeBalance} → ${actualBalance} (subtracted ${parsedRentPaymentAmount})`);
                if (Math.abs(actualBalance - rentAccountAfterBalance) > 0.01) {
                  console.warn(`⚠️ Balance mismatch! Expected: ${rentAccountAfterBalance}, Actual: ${actualBalance}`);
                }
              }
            } else {
              const rentBankAccountId = parseInt(rentPaymentAccountId);
              if (isNaN(rentBankAccountId)) {
                throw new Error(`Invalid bank account ID for rent payment: ${rentPaymentAccountId}`);
              }
              
              // Get bank account balance before update
              const rentBankAccount = await this.getBankAccount(rentBankAccountId);
              if (!rentBankAccount) {
                throw new Error(`Bank account with ID ${rentBankAccountId} not found for rent payment`);
              }
              rentAccountBeforeBalance = parseFloat(rentBankAccount.current_balance) || 0;
              rentAccountName = rentBankAccount.account_name || `Bank Account ${rentBankAccountId}`;
              
              rentAccountAfterBalance = await this.updateBankAccountBalance(rentBankAccountId, parsedRentPaymentAmount, 'subtract');
              
              // Verify the update
              const verifyRentBankAccount = await this.getBankAccount(rentBankAccountId);
              if (verifyRentBankAccount) {
                const actualBalance = parseFloat(verifyRentBankAccount.current_balance) || 0;
                console.log(`✅ Bank account "${rentAccountName}" balance updated for rent: ${rentAccountBeforeBalance} → ${actualBalance} (subtracted ${parsedRentPaymentAmount})`);
                if (Math.abs(actualBalance - rentAccountAfterBalance) > 0.01) {
                  console.warn(`⚠️ Balance mismatch! Expected: ${rentAccountAfterBalance}, Actual: ${actualBalance}`);
                }
              }
            }
            
            // Create purchase_payment entry for rent payment
            const rentPaymentRef = await this.generateReferenceNumber('payment');
            let rentBankAccountIdForPayment = null;
            if (rentPaymentAccountId === 'cash') {
              const cashAccounts = await this.query('bank_accounts', { account_type: 'cash' });
              if (cashAccounts.length > 0) {
                rentBankAccountIdForPayment = cashAccounts[0].id;
              }
            } else {
              rentBankAccountIdForPayment = parseInt(rentPaymentAccountId);
            }
            
            await this.run(
              `INSERT INTO purchase_payments (
                purchase_id, payment_type, amount, payment_date, payment_method, bank_account_id, reference_number, notes
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
              [
                purchaseId,
                'rent', // Payment type: 'items' or 'rent'
                parsedRentPaymentAmount,
                date,
                rentPaymentAccountId === 'cash' ? 'cash' : 'bank_transfer',
                rentBankAccountIdForPayment,
                rentPaymentRef,
                `Immediate payment for vehicle rent (purchase ${referenceNo})`
              ]
            );
            console.log(`✅ [${requestId}] Created purchase_payment entry for rent: ${rentPaymentRef}`);
            
            // Don't create expense - just create transaction directly
            // Vehicle rent expenses should not appear in Expenses tab
            // If paid immediately, show in Transaction History
            // If unpaid, show as payable (handled below)
            console.log(`📝 [${requestId}] Creating transaction for vehicle rent payment...`);
            const transactionRef = await this.generateReferenceNumber('transaction');
            const transactionId = await this.addTransaction({
              type: 'expense',
              reference_no: transactionRef,
              date: date,
              description: `Vehicle rent payment for purchase ${referenceNo}`,
              amount: parsedRentPaymentAmount,
              total_amount: parsedRentPaymentAmount,
              balance_amount: 0,
              payment_method: rentPaymentAccountId === 'cash' ? 'cash' : 'bank',
              status: 'completed',
              notes: `Vehicle rent payment for purchase ${referenceNo} - Paid immediately`,
              from_account_type: rentPaymentAccountId === 'cash' ? 'cash' : 'bank',
              from_account_id: rentPaymentAccountId === 'cash' ? null : parseInt(rentPaymentAccountId),
              to_account_type: null,
              to_account_id: null
            });
            console.log(`✅ [${requestId}] Transaction created for vehicle rent payment: ${transactionRef} (ID: ${transactionId})`);
            
            // Verify transaction was created
            const verifyTransaction = await this.getTransaction(transactionId);
            if (verifyTransaction) {
              console.log(`✅ [${requestId}] Verified transaction creation:`, {
                id: verifyTransaction.id,
                type: verifyTransaction.type,
                description: verifyTransaction.description,
                amount: verifyTransaction.amount,
                status: verifyTransaction.status
              });
            } else {
              console.error(`❌ [${requestId}] Transaction verification failed! Transaction ${transactionId} not found`);
            }
            
            // If rent payment is less than total rent, create payable for remaining (on vehicle, not supplier)
            const remainingRent = vehicleRent - parsedRentPaymentAmount;
            if (remainingRent > 0) {
              const rentVehicleId = await this._resolveFirstVehicleIdFromTrucks(trucks);
              if (rentVehicleId) {
                console.log(`📝 [${requestId}] Creating vehicle payable for remaining rent: ${remainingRent}`);
                await this.createPayableReceivable({
                  type: 'payable',
                  account_type: 'vehicle',
                  account_id: rentVehicleId,
                  transaction_id: purchaseId,
                  invoice_number: `${referenceNo}-RENT`,
                  original_amount: remainingRent,
                  due_date: null,
                  description: `Vehicle rent (credit) for purchase ${referenceNo}`,
                  notes: `Remaining vehicle rent payment`
                });
                await this.updateAccountBalance('vehicle', rentVehicleId, remainingRent, 'add');
                console.log(`✅ [${requestId}] Vehicle payable created for remaining rent: ${remainingRent}`);
              } else {
                console.log(`📝 [${requestId}] No vehicle found for remaining rent, creating supplier payable: ${remainingRent}`);
                await this.createPayableReceivable({
                  type: 'payable',
                  account_type: 'supplier',
                  account_id: supplierId,
                  transaction_id: purchaseId,
                  invoice_number: `${referenceNo}-RENT`,
                  original_amount: remainingRent,
                  due_date: null,
                  description: `Vehicle rent (credit) for purchase ${referenceNo}`,
                  notes: `Remaining vehicle rent payment`
                });
                console.log(`✅ [${requestId}] Payable entry created for remaining rent: ${remainingRent}`);
              }
            }
          } else {
            // Credit payment - create payable on vehicle (not supplier) when owner pays rent
            const rentVehicleId = await this._resolveFirstVehicleIdFromTrucks(trucks);
            if (rentVehicleId) {
              console.log(`📝 Creating vehicle payable for rent credit: ${vehicleRent}`);
              await this.createPayableReceivable({
                type: 'payable',
                account_type: 'vehicle',
                account_id: rentVehicleId,
                transaction_id: purchaseId,
                invoice_number: `${referenceNo}-RENT`,
                original_amount: vehicleRent,
                due_date: null,
                description: `Vehicle rent (credit) for purchase ${referenceNo}`,
                notes: `Vehicle rent to be paid later`
              });
              await this.updateAccountBalance('vehicle', rentVehicleId, vehicleRent, 'add');
              console.log(`✅ Vehicle payable created for rent: ${vehicleRent}`);
            } else {
              console.log(`📝 Creating supplier payable for rent credit (no vehicle): ${vehicleRent}`);
              await this.createPayableReceivable({
                type: 'payable',
                account_type: 'supplier',
                account_id: supplierId,
                transaction_id: purchaseId,
                invoice_number: `${referenceNo}-RENT`,
                original_amount: vehicleRent,
                due_date: null,
                description: `Vehicle rent (credit) for purchase ${referenceNo}`,
                notes: `Vehicle rent to be paid later`
              });
              console.log(`✅ Payable entry created for rent: ${vehicleRent}`);
            }
          }
        } else if (rentPayer === 'pay_from_supplier' && rentPaymentAccountId && rentPaymentAmount > 0) {
          // Pay from supplier account: business pays from own bank/cash; rent was payable by supplier
          // → deduct from supplier balance. Use account + amount (partial allowed).
          const parsedRentAmt = parseFloat(rentPaymentAmount) || 0;
          let rentBankIdForPayment = null;
          if (rentPaymentAccountId === 'cash') {
            const cashAccounts = await this.query('bank_accounts', { account_type: 'cash' });
            if (cashAccounts.length > 0) {
              rentBankIdForPayment = cashAccounts[0].id;
              await this.updateCashBalance(parsedRentAmt, 'subtract');
            }
          } else {
            const bid = parseInt(rentPaymentAccountId);
            if (!isNaN(bid)) {
              rentBankIdForPayment = bid;
              await this.updateBankAccountBalance(bid, parsedRentAmt, 'subtract');
            }
          }
          const rentPayRef = await this.generateReferenceNumber('payment');
          await this.run(
            `INSERT INTO purchase_payments (purchase_id, payment_type, amount, payment_date, payment_method, bank_account_id, reference_number, notes)
             VALUES (?, 'rent', ?, ?, ?, ?, ?, ?)`,
            [purchaseId, parsedRentAmt, date, rentPaymentAccountId === 'cash' ? 'cash' : 'bank_transfer', rentBankIdForPayment, rentPayRef, `Pay from supplier account – vehicle rent (purchase ${referenceNo})`]
          );
          const rentTxnRef = await this.generateReferenceNumber('transaction');
          await this.addTransaction({
            type: 'expense',
            reference_no: rentTxnRef,
            date: date,
            description: `Vehicle rent (pay from supplier account) for purchase ${referenceNo}`,
            amount: parsedRentAmt,
            total_amount: parsedRentAmt,
            balance_amount: 0,
            payment_method: rentPaymentAccountId === 'cash' ? 'cash' : 'bank',
            status: 'completed',
            notes: `Vehicle rent payment for purchase ${referenceNo} - Pay from supplier account`,
            from_account_type: rentPaymentAccountId === 'cash' ? 'cash' : 'bank',
            from_account_id: rentPaymentAccountId === 'cash' ? null : rentBankIdForPayment,
            to_account_type: null,
            to_account_id: null
          });
          await this.updateAccountBalance('supplier', supplierId, parsedRentAmt, 'subtract');
          const supplier = await this.get('suppliers', supplierId);
          console.log(`✅ Pay from supplier account: paid ${parsedRentAmt} from business, deducted from supplier; balance: ${supplier?.current_balance || 'N/A'}`);
        } else if (rentPayer === 'pay_from_supplier') {
          // No account/amount – write on bill only (legacy or invalid)
          console.log(`ℹ️ Pay from supplier account without account/amount: written on bill only`);
        } else if (rentPayer === 'supplier' || rentPayer === 'customer') {
          // Write on bill only – no balance change
          console.log(`ℹ️ Rent payer '${rentPayer}': written on bill only, no balance update`);
        } else {
          console.log(`ℹ️ Rent payer '${rentPayer}': no balance update`);
        }
      }
      
      // Return the created purchase with all data
      console.log('📋 Retrieving created purchase...');
      const createdPurchase = await this.getPurchase(purchaseId);
      
      if (!createdPurchase) {
        console.error('❌ Failed to retrieve created purchase! Purchase ID:', purchaseId);
        throw new Error(`Failed to retrieve created purchase with ID ${purchaseId}`);
      }
      
      console.log('✅ Purchase creation completed successfully!');
      console.log('📊 Purchase Data Retrieved:');
      console.log(`   Purchase ID: ${createdPurchase.id || purchaseId}`);
      console.log(`   Reference: ${createdPurchase.referenceNo || createdPurchase.reference_no || referenceNo}`);
      console.log(`   Item Name: ${createdPurchase.itemName || createdPurchase.item_name || itemName}`);
      console.log(`   Weight: ${createdPurchase.weight || createdPurchase.quantity || weight}`);
      console.log(`   Unit Price: ${createdPurchase.unitPrice || createdPurchase.unit_price || unitPrice}`);
      console.log(`   Total Amount: ${createdPurchase.totalAmount || createdPurchase.total_amount || totalAmount}`);
      console.log(`   Supplier Name: ${createdPurchase.supplierName || createdPurchase.supplier_name || supplierName}`);
      console.log(`   Vehicle Rent: ${createdPurchase.vehicleRent || createdPurchase.vehicle_rent || vehicleRent}`);
      console.log(`   Trucks: ${createdPurchase.trucks ? `${createdPurchase.trucks.length} trucks` : 'none'}`);
      
      console.log('📊 Summary:');
      console.log(`   Purchase ID: ${purchaseId}`);
      console.log(`   Reference: ${referenceNo}`);
      console.log(`   Total Amount: ${totalAmount}`);
      console.log(`   Paid: ${paymentAmount}, Balance: ${totalAmount - paymentAmount}`);
      console.log(`   Stock Updated: +${weight}kg`);
      console.log(`   Supplier Balance: ${itemsCreditAmount > 0 ? `+${itemsCreditAmount}` : 'No change'}`);
      
      // Ensure all required fields are present in the returned object
      const returnPurchase = {
        ...createdPurchase,
        // Ensure camelCase fields are present
        id: createdPurchase.id || purchaseId,
        supplierId: createdPurchase.supplierId || createdPurchase.supplier_id || supplierId,
        supplierName: createdPurchase.supplierName || createdPurchase.supplier_name || supplierName,
        itemName: createdPurchase.itemName || createdPurchase.item_name || itemName,
        weight: createdPurchase.weight || createdPurchase.quantity || weight,
        unitPrice: createdPurchase.unitPrice || createdPurchase.unit_price || unitPrice,
        totalAmount: createdPurchase.totalAmount || createdPurchase.total_amount || totalAmount,
        vehicleRent: createdPurchase.vehicleRent || createdPurchase.vehicle_rent || vehicleRent,
        unit: createdPurchase.unit || unit,
        date: createdPurchase.date || date,
        referenceNo: createdPurchase.referenceNo || createdPurchase.reference_no || referenceNo
      };
      
      console.log(`📦 [${requestId}] Final purchase object to return:`, JSON.stringify(returnPurchase, null, 2));
      console.log(`✅ [${requestId}] Purchase creation completed successfully. Purchase ID: ${purchaseId}`);
      
      return returnPurchase;
    } catch (error) {
      console.error(`❌ [${requestId}] Error in addPurchase:`, error);
      console.error(`❌ [${requestId}] Stack trace:`, error.stack);
      throw error;
    }
  }

  async updatePurchase(id, data) {
    // Handle vehicle updates separately if trucks array is provided
    const trucks = data.trucks;
    
    // Map frontend camelCase to DB snake_case for purchases table
    const columnMap = {
      supplierId: 'supplier_id', supplierName: 'supplier_name', itemId: 'item_id', itemName: 'item_name',
      quantity: 'quantity', unit: 'unit', unitPrice: 'unit_price', totalAmount: 'total_amount',
      itemsTotal: 'items_total', vehicleRentTotal: 'vehicle_rent_total', paidAmount: 'paid_amount',
      balanceAmount: 'balance_amount', paymentType: 'payment_type', paymentAmount: 'payment_amount',
      paymentAccountId: 'payment_account_id', rentPayer: 'rent_payer', rentPaymentType: 'rent_payment_type',
      rentPaymentAmount: 'rent_payment_amount', rentPaymentAccountId: 'rent_payment_account_id',
      status: 'status', notes: 'notes', date: 'date', referenceNo: 'reference_no', reference_no: 'reference_no',
      vehicleNumber: 'vehicle_number', vehicleRent: 'vehicle_rent_total', weight: 'quantity'
    };
    const updateData = { ...data };
    delete updateData.trucks;
    
    const fields = [];
    const values = [];

    Object.keys(updateData).forEach((key) => {
      if (key === 'id') return;
      const dbCol = columnMap[key] || key;
      const val = updateData[key];
      if (dbCol && val !== undefined) {
        fields.push(`${dbCol} = ?`);
        values.push(val);
      }
    });

    if (fields.length > 0) {
      fields.push('updated_at = CURRENT_TIMESTAMP');
      values.push(id);

      await this.run(
        `UPDATE purchases SET ${fields.join(', ')} WHERE id = ?`,
        values
      );
    }
    
    // Update purchase_vehicles table if trucks array is provided
    if (trucks && Array.isArray(trucks)) {
      // Delete existing vehicle records for this purchase
      await this.run('DELETE FROM purchase_vehicles WHERE purchase_id = ?', [id]);
      
      // Insert new vehicle records
      for (const truck of trucks) {
        if (truck.vehicleNumber && truck.vehicleNumber.trim()) {
          const vehicleNumber = truck.vehicleNumber.trim();
          const truckWeight = parseFloat(truck.weight) || 0;
          const truckRent = parseFloat(truck.vehicleRent) || 0;
          
          try {
            // Check if vehicle exists in vehicles table by plate_number
            let vehicleId = null;
            const existingVehicles = await this.query('vehicles', { plate_number: vehicleNumber });
            
            if (existingVehicles.length > 0) {
              vehicleId = existingVehicles[0].id;
            } else {
              // Vehicle doesn't exist, create it
              try {
                vehicleId = await this.addVehicle({
                  plate_number: vehicleNumber,
                  make: null,
                  model: null,
                  year: null,
                  driver_name: null,
                  driver_phone: null
                });
              } catch (vehicleError) {
                console.warn(`⚠️ Could not create vehicle ${vehicleNumber}:`, vehicleError.message);
              }
            }
            
            // Insert into purchase_vehicles table
            await this.run(
              `INSERT INTO purchase_vehicles (purchase_id, vehicle_id, vehicle_number, weight, vehicle_rent)
               VALUES (?, ?, ?, ?, ?)`,
              [id, vehicleId, vehicleNumber, truckWeight, truckRent]
            );
          } catch (error) {
            console.error(`❌ Error updating vehicle ${truck.vehicleNumber} for purchase:`, error);
          }
        }
      }
    }
    
    // Return updated purchase with vehicles loaded
    return await this.getPurchase(id);
  }

  async deletePurchase(id, reason = '') {
    console.log(`🗑️ Starting purchase deletion for ID: ${id}, Reason: ${reason || 'Not provided'}`);
    
    // First, get the purchase data before deletion
    const purchase = await this.get('purchases', id);
    if (!purchase) {
      console.warn(`⚠️ Purchase with ID ${id} not found`);
      return { success: false, message: `Purchase with ID ${id} not found` };
    }
    
    console.log(`📋 Purchase data retrieved:`, {
      id: purchase.id,
      reference_no: purchase.reference_no,
      item_name: purchase.item_name,
      quantity: purchase.quantity,
      supplier_id: purchase.supplier_id,
      total_amount: purchase.total_amount,
      paid_amount: purchase.paid_amount
    });
    
    // Parse notes to get additional data (payment info, trucks, etc.)
    let additionalData = {};
    if (purchase.notes) {
      try {
        const notesMatch = purchase.notes.match(/Additional Data: ({.*})/s);
        if (notesMatch) {
          additionalData = JSON.parse(notesMatch[1]);
          console.log(`📦 Additional data parsed:`, additionalData);
        }
      } catch (e) {
        console.warn('⚠️ Error parsing purchase notes:', e);
      }
    }
    
    const referenceNo = purchase.reference_no;
    const itemName = purchase.item_name;
    const weight = parseFloat(purchase.quantity) || 0;
    const unitPrice = parseFloat(purchase.unit_price) || 0;
    const totalAmount = parseFloat(purchase.total_amount) || 0;
    const paidAmount = parseFloat(purchase.paid_amount) || 0;
    const supplierId = purchase.supplier_id;
    // Prefer table columns over additionalData (for direct trade and newer records)
    const vehicleRent = parseFloat((purchase.vehicle_rent_total ?? additionalData.vehicleRent) || 0);
    const rentPayer = purchase.rent_payer ?? additionalData.rentPayer;
    const paymentType = purchase.payment_type ?? additionalData.paymentType;
    const paymentAmount = parseFloat((purchase.payment_amount ?? additionalData.paymentAmount ?? paidAmount) || 0);
    const paymentAccountId = (purchase.payment_account_id != null && purchase.payment_account_id !== '') ? purchase.payment_account_id : (additionalData.paymentAccountId ?? ((paymentType === 'immediate' && paymentAmount > 0) ? 'cash' : null));
    const rentPaymentType = purchase.rent_payment_type ?? additionalData.rentPaymentType;
    const rentPaymentAmount = parseFloat(purchase.rent_payment_amount ?? additionalData.rentPaymentAmount ?? 0);
    const rentPaymentAccountId = purchase.rent_payment_account_id ?? additionalData.rentPaymentAccountId;
    
    // Calculate items total (excluding rent) - prefer table column
    const itemsTotal = parseFloat(purchase.items_total) || (weight * unitPrice);
    const itemsCreditAmount = itemsTotal - paymentAmount;
    
    const destination = (purchase.destination || '').trim();
    const customerPayToSupplier = additionalData.customerPayToSupplier || additionalData.customer_pay_to_supplier || paymentAccountId === 'customer_pay_direct';

    try {
      // 1. Reverse stock/inventory changes (skip for direct_sale / direct trade – we never added stock)
      if (destination === 'direct_sale') {
        console.log(`ℹ️ Destination=direct_sale: skipping stock reversal`);
      } else if (weight > 0 && itemName) {
        console.log(`📊 Reversing stock changes: -${weight}kg for item "${itemName}"`);
        // Find the item by name
        const items = await this.query('scrap_items', { name: itemName });
        if (items.length > 0) {
          const item = items[0];
          const currentWeight = parseFloat(item.weight) || 0;
          const newWeight = Math.max(0, currentWeight - weight);
          const newValue = newWeight * (parseFloat(item.unit_price) || 0);
          
          await this.updateItem(item.id, {
            weight: newWeight,
            value: newValue
          });
          console.log(`✅ Stock reversed: ${currentWeight}kg → ${newWeight}kg (Item ID: ${item.id})`);
        } else {
          console.warn(`⚠️ Item "${itemName}" not found in stock, skipping stock reversal`);
        }
      }
      
      // 2. Reverse supplier balance changes (skip when customer paid supplier directly)
      if (supplierId && !customerPayToSupplier) {
        console.log(`💰 Reversing supplier balance changes...`);
        
        // Reverse items credit (if any)
        if (itemsCreditAmount > 0) {
          console.log(`   Reversing items credit: -${itemsCreditAmount}`);
          await this.updateAccountBalance('supplier', supplierId, itemsCreditAmount, 'subtract');
        }
        
        // Reverse rent "pay from supplier account" (we deducted on add, so add back). Use rentPaymentAmount when we paid from business, else vehicleRent (legacy).
        const payFromSupplierAmt = parseFloat(additionalData.rentPaymentAmount || purchase.rent_payment_amount) || 0;
        const payFromSupplierRentReversal = payFromSupplierAmt > 0 ? payFromSupplierAmt : vehicleRent;
        if (rentPayer === 'pay_from_supplier' && payFromSupplierRentReversal > 0) {
          console.log(`   Reversing pay-from-supplier rent: +${payFromSupplierRentReversal} to supplier`);
          await this.updateAccountBalance('supplier', supplierId, payFromSupplierRentReversal, 'add');
        }
        
        const supplier = await this.get('suppliers', supplierId);
        console.log(`✅ Supplier balance reversed. New balance: ${supplier?.current_balance || 'N/A'}`);
      } else if (supplierId && customerPayToSupplier) {
        console.log(`ℹ️ Customer paid supplier directly - skipping supplier balance reversal`);
      }
      
      // 3. Reverse bank/cash balance changes (items payment) - skip when customer paid supplier directly
      if (!customerPayToSupplier && paymentType === 'immediate' && paymentAccountId && paymentAccountId !== 'customer_pay_direct' && paymentAmount > 0) {
        console.log(`💳 Reversing items payment: +${paymentAmount} to ${paymentAccountId === 'cash' ? 'Cash' : `Bank Account ${paymentAccountId}`}`);
        
        if (paymentAccountId === 'cash') {
          await this.updateCashBalance(paymentAmount, 'add');
          console.log(`✅ Cash balance restored: +${paymentAmount}`);
        } else {
          const bankAccountId = parseInt(paymentAccountId);
          if (!isNaN(bankAccountId)) {
            await this.updateBankAccountBalance(bankAccountId, paymentAmount, 'add');
            console.log(`✅ Bank account balance restored: +${paymentAmount}`);
          }
        }

        // Delete transaction entry for items payment (we now create these for PayNow)
        const allTxns = await this.getAll('transactions');
        const itemsTxns = allTxns.filter(t => t.type === 'expense' && t.notes && t.notes.includes(`Purchase items payment (purchase ${referenceNo})`) && !(t.notes && t.notes.includes('Vehicle rent')));
        for (const txn of itemsTxns) {
          await this.run('DELETE FROM transactions WHERE id = ?', [txn.id]);
          console.log(`✅ Deleted items payment transaction ${txn.id}`);
        }
      }
      
      // 4. Reverse bank/cash balance changes (rent payment)
      if (rentPayer === 'owner' && rentPaymentType === 'immediate' && rentPaymentAccountId && rentPaymentAmount > 0) {
        console.log(`💳 Reversing rent payment: +${rentPaymentAmount} to ${rentPaymentAccountId === 'cash' ? 'Cash' : `Bank Account ${rentPaymentAccountId}`}`);
        
        if (rentPaymentAccountId === 'cash') {
          await this.updateCashBalance(rentPaymentAmount, 'add');
          console.log(`✅ Cash balance restored for rent: +${rentPaymentAmount}`);
        } else {
          const rentBankAccountId = parseInt(rentPaymentAccountId);
          if (!isNaN(rentBankAccountId)) {
            await this.updateBankAccountBalance(rentBankAccountId, rentPaymentAmount, 'add');
            console.log(`✅ Bank account balance restored for rent: +${rentPaymentAmount}`);
          }
        }
      }
      // 4b. Reverse pay_from_supplier rent: restore bank, delete rent expense tx
      const payFromSupplierRentAmt = parseFloat(additionalData.rentPaymentAmount || purchase.rent_payment_amount) || 0;
      const payFromSupplierRentAcc = additionalData.rentPaymentAccountId != null ? additionalData.rentPaymentAccountId : purchase.rent_payment_account_id;
      const payFromSupplierIsCash = payFromSupplierRentAcc == null || String(payFromSupplierRentAcc) === 'cash';
      if (rentPayer === 'pay_from_supplier' && payFromSupplierRentAmt > 0) {
        if (payFromSupplierIsCash) {
          await this.updateCashBalance(payFromSupplierRentAmt, 'add');
        } else {
          const bid = parseInt(payFromSupplierRentAcc);
          if (!isNaN(bid)) await this.updateBankAccountBalance(bid, payFromSupplierRentAmt, 'add');
        }
        const allTx = await this.getAll('transactions');
        const pfSupplierTx = allTx.filter(t => t.type === 'expense' && t.notes && t.notes.includes(`Vehicle rent payment for purchase ${referenceNo}`) && t.notes.includes('Pay from supplier account'));
        for (const t of pfSupplierTx) {
          await this.run('DELETE FROM transactions WHERE id = ?', [t.id]);
        }
      }
      
      // 5. Delete payables/receivables entries linked to this purchase
      console.log(`📝 Deleting payables/receivables entries for purchase ${id}...`);
      const payables = await this.query('payables_receivables', { transaction_id: id });
      console.log(`   Found ${payables.length} payable/receivable entries`);
      
      for (const payable of payables) {
        // First, delete any payment records linked to this payable
        const payments = await this.query('payments', { payable_receivable_id: payable.id });
        console.log(`   Deleting ${payments.length} payment records for payable ${payable.id}`);
        for (const payment of payments) {
          await this.run('DELETE FROM payments WHERE id = ?', [payment.id]);
        }
        
        // Then delete the payable/receivable entry
        await this.run('DELETE FROM payables_receivables WHERE id = ?', [payable.id]);
        console.log(`   ✅ Deleted payable/receivable entry ${payable.id}`);
      }
      
      // Also delete by invoice_number (for rent entries with -RENT suffix)
      // Use a more flexible query to find rent-related payables
      const allPayables = await this.getAll('payables_receivables');
      const rentPayables = allPayables.filter(p => {
        // Skip if already in the main payables list
        if (payables.find(paid => paid.id === p.id)) {
          return false;
        }
        // Check if it's a rent-related payable
        return (
          (p.invoice_number && p.invoice_number.includes(`${referenceNo}-RENT`)) ||
          (p.transaction_id === id && p.description && p.description.toLowerCase().includes('rent'))
        );
      });
      console.log(`   Found ${rentPayables.length} rent-related payable entries`);
      for (const payable of rentPayables) {
        const payments = await this.query('payments', { payable_receivable_id: payable.id });
        console.log(`   Deleting ${payments.length} payment records for rent payable ${payable.id}`);
        for (const payment of payments) {
          await this.run('DELETE FROM payments WHERE id = ?', [payment.id]);
        }
        await this.run('DELETE FROM payables_receivables WHERE id = ?', [payable.id]);
        console.log(`   ✅ Deleted rent payable entry ${payable.id}`);
      }
      
      // 6. Delete transaction entries created for rent payments and restore balance
      if (rentPayer === 'owner' && rentPaymentType === 'immediate' && rentPaymentAmount > 0) {
        console.log(`💰 Deleting transaction entries for rent payment and restoring balance...`);
        // Find transactions related to this purchase by checking notes
        const allTransactions = await this.getAll('transactions');
        const rentTransactions = allTransactions.filter(txn => 
          txn.type === 'expense' &&
          txn.notes && txn.notes.includes(`Vehicle rent payment for purchase ${referenceNo}`)
        );
        console.log(`   Found ${rentTransactions.length} transaction entries for rent`);
        for (const transaction of rentTransactions) {
          // Restore balance before deleting transaction
          if (transaction.from_account_type === 'cash') {
            await this.updateCashBalance(rentPaymentAmount, 'add');
            console.log(`   ✅ Restored cash balance: +${rentPaymentAmount}`);
          } else if (transaction.from_account_type === 'bank' && transaction.from_account_id) {
            await this.updateBankAccountBalance(transaction.from_account_id, rentPaymentAmount, 'add');
            console.log(`   ✅ Restored bank account balance: +${rentPaymentAmount}`);
          }
          await this.run('DELETE FROM transactions WHERE id = ?', [transaction.id]);
          console.log(`   ✅ Deleted transaction entry ${transaction.id}`);
        }
      }
      
      // 6b. Delete purchase_payments entries
      console.log(`📝 Deleting purchase_payments entries for purchase ${id}...`);
      const purchasePayments = await this.query('purchase_payments', { purchase_id: id });
      console.log(`   Found ${purchasePayments.length} purchase_payment entries`);
      for (const payment of purchasePayments) {
        await this.run('DELETE FROM purchase_payments WHERE id = ?', [payment.id]);
        console.log(`   ✅ Deleted purchase_payment entry ${payment.id}`);
      }
      
      // 6c. Also check for any vehicle rent expenses that might have been created (legacy)
      const allExpenses = await this.getAll('expenses');
      const rentExpenses = allExpenses.filter(exp => 
        exp.category === 'Vehicle Rent' &&
        exp.notes && exp.notes.includes(`Vehicle rent payment for purchase ${referenceNo}`)
      );
      if (rentExpenses.length > 0) {
        console.log(`   Found ${rentExpenses.length} legacy vehicle rent expense entries (will be filtered from UI)`);
        // Don't delete them - just let the filter hide them
        // Or optionally delete them if you want to clean up
        // for (const expense of rentExpenses) {
        //   await this.deleteExpense(expense.id);
        // }
      }
      
      // 7. Finally, delete the purchase record
      console.log(`🗑️ Deleting purchase record ${id}...`);
      await this.run('DELETE FROM purchases WHERE id = ?', [id]);
      console.log(`✅ Purchase ${id} deleted successfully`);
      
      return { 
        success: true, 
        message: `Purchase ${id} deleted successfully. All related data has been reversed.`,
        reversed: {
          stock: weight > 0,
          supplierBalance: supplierId ? true : false,
          bankCashBalance: (paymentAmount > 0 || rentPaymentAmount > 0),
          payables: payables.length + rentPayables.length,
          expenses: rentPayer === 'owner' && rentPaymentType === 'immediate' ? 1 : 0
        }
      };
    } catch (error) {
      console.error(`❌ Error deleting purchase ${id}:`, error);
      throw new Error(`Failed to delete purchase: ${error.message}`);
    }
  }

  // Item operations
  async getItems() {
    const allItems = await this.getAll('scrap_items');
    
    // Deduplicate items by name - group items with same name and aggregate stock
    // Use stricter normalization: trim, lowercase, and remove extra whitespace
    const itemMap = new Map();
    
    allItems.forEach(item => {
      // Normalize item name: trim, lowercase, and collapse multiple spaces
      const itemName = (item.name || '').trim().toLowerCase().replace(/\s+/g, ' ');
      if (!itemName) return; // Skip items without names
      
      const weight = parseFloat(item.weight || 0) || 0;
      const unitPrice = parseFloat(item.unit_price || 0) || 0;
      const value = parseFloat(item.value || 0) || (weight * unitPrice);
      
      if (itemMap.has(itemName)) {
        // Item with this name already exists - aggregate
        const existing = itemMap.get(itemName);
        const existingWeight = parseFloat(existing.weight || 0) || 0;
        const existingPrice = parseFloat(existing.unit_price || 0) || 0;
        const existingValue = parseFloat(existing.value || 0) || (existingWeight * existingPrice);
        
        // Aggregate weights (sum all weights, including 0-weight items)
        const totalWeight = existingWeight + weight;
        
        // Calculate weighted average price
        let averagePrice = 0;
        if (totalWeight > 0) {
          // If we have weight, calculate weighted average
          const totalValue = existingValue + value;
          averagePrice = totalValue / totalWeight;
        } else {
          // If both have 0 weight, prefer the non-zero price
          if (existingPrice > 0 && unitPrice > 0) {
            // Both have prices, use the higher one (more recent)
            averagePrice = Math.max(existingPrice, unitPrice);
          } else if (existingPrice > 0) {
            averagePrice = existingPrice;
          } else if (unitPrice > 0) {
            averagePrice = unitPrice;
          }
        }
        
        // Keep the item with the lower ID (older item) and update it with aggregated values
        if (item.id < existing.id) {
          itemMap.set(itemName, {
            ...item,
            name: existing.name || item.name, // Keep the original name (not normalized)
            weight: totalWeight,
            unit_price: averagePrice,
            value: totalWeight > 0 ? totalWeight * averagePrice : 0
          });
        } else {
          // Update existing item with aggregated values
          existing.weight = totalWeight;
          existing.unit_price = averagePrice;
          existing.value = totalWeight > 0 ? totalWeight * averagePrice : 0;
        }
      } else {
        // First occurrence of this item name
        itemMap.set(itemName, {
          ...item,
          weight: weight,
          unit_price: unitPrice,
          value: value
        });
      }
    });
    
    // Convert map to array; keep all items including newly added (0 weight, 0 price) so they show in list
    const deduplicatedItems = Array.from(itemMap.values());
    
    if (allItems.length !== deduplicatedItems.length) {
      console.log(`✅ getItems: Deduplicated ${allItems.length} items to ${deduplicatedItems.length} unique items`);
    }
    
    return deduplicatedItems;
  }

  async addItem(data) {
    const { name, category_id, weight, unit, unit_price, description } = data;
    const result = await this.run(
      `INSERT INTO scrap_items (name, category_id, weight, unit, unit_price, value, description)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        name,
        category_id || null,
        parseFloat(weight) || 0,
        unit || 'kg',
        parseFloat(unit_price) || 0,
        (parseFloat(weight) || 0) * (parseFloat(unit_price) || 0),
        description || null
      ]
    );
    return result.id;
  }

  async updateItem(id, data) {
    const fields = [];
    const values = [];

    Object.keys(data).forEach((key) => {
      if (key !== 'id') {
        // Map frontend field names to database field names
        let dbKey = key;
        if (key === 'currentStock') {
          dbKey = 'weight';
        } else if (key === 'purchasePrice' || key === 'unitPrice') {
          dbKey = 'unit_price';
        }
        fields.push(`${dbKey} = ?`);
        values.push(data[key]);
      }
    });

    if (fields.length === 0) return { id, ...data };

    fields.push('updated_at = CURRENT_TIMESTAMP');
    values.push(id);

    await this.run(
      `UPDATE scrap_items SET ${fields.join(', ')} WHERE id = ?`,
      values
    );
    return { id, ...data };
  }

  // Category operations
  async getCategories() {
    return this.getAll('categories');
  }

  // Payables/Receivables operations
  async getPayablesReceivables() {
    const all = await this.getAll('payables_receivables');
    
    // Enrich with account information; skip entries whose account holder was deleted
    const enriched = [];
    
    for (const item of all) {
      let accountInfo = null;
      
      // Get account information based on type
      switch (item.account_type) {
        case 'customer':
          accountInfo = await this.getCustomer(item.account_id);
          break;
        case 'supplier':
          accountInfo = await this.getSupplier(item.account_id);
          break;
        case 'employee':
          accountInfo = await this.getEmployee(item.account_id);
          break;
        case 'vehicle':
          accountInfo = await this.getVehicle(item.account_id);
          break;
        default:
          accountInfo = null;
      }
      
      // Skip if account holder no longer exists (deleted)
      if (!accountInfo) continue;
      
      const base = {
        ...item,
        account_name: accountInfo.name || accountInfo.plate_number || 'Unknown',
        account_contact: accountInfo.phone || accountInfo.driver_phone || accountInfo.plate_number || 'N/A',
        account_address: accountInfo.address || 'N/A',
        balance: item.balance_amount !== undefined ? item.balance_amount : (item.balance || 0)
      };
      if (item.account_type === 'vehicle') {
        base.recentVehicle = accountInfo.plate_number || accountInfo.plateNumber || 'N/A';
        base.recentDriver = accountInfo.driver_name || accountInfo.driverName || 'N/A';
      }
      enriched.push(base);
    }
    
    // Separate into payables and receivables
    const payables = enriched.filter(item => item.type === 'payable');
    const receivables = enriched.filter(item => item.type === 'receivable');
    
    return { payables, receivables };
  }

  async createPayableReceivable(data) {
    const {
      type, account_type, account_id, transaction_id, invoice_number,
      original_amount, due_date, description, notes, priority = 'normal'
    } = data;

    const result = await this.run(
      `INSERT INTO payables_receivables (
        type, account_type, account_id, transaction_id, invoice_number,
        original_amount, paid_amount, balance_amount, due_date, status, priority, description, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        type, account_type, account_id, transaction_id, invoice_number,
        original_amount, 0, original_amount, due_date, 'pending', priority, description, notes
      ]
    );
    return result.id;
  }

  async updatePayableReceivable(id, data) {
    const fields = [];
    const values = [];

    Object.keys(data).forEach((key) => {
      if (key !== 'id') {
        fields.push(`${key} = ?`);
        values.push(data[key]);
      }
    });

    if (fields.length === 0) return { id, ...data };

    fields.push('updated_at = CURRENT_TIMESTAMP');
    values.push(id);

    await this.run(
      `UPDATE payables_receivables SET ${fields.join(', ')} WHERE id = ?`,
      values
    );
    return { id, ...data };
  }

  async recordPayment(data) {
    const {
      payable_receivable_id, amount, payment_date, payment_method,
      reference_number, bank_account_id, notes
    } = data;

    const result = await this.run(
      `INSERT INTO payments (
        payable_receivable_id, amount, payment_date, payment_method,
        reference_number, bank_account_id, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [payable_receivable_id, amount, payment_date, payment_method, reference_number, bank_account_id, notes]
    );
    return result.id;
  }

  // Account balance operations
  async updateAccountBalance(accountType, accountId, amount, operation = 'set') {
    const tableMap = {
      customer: 'customers',
      supplier: 'suppliers',
      employee: 'employees',
      vehicle: 'vehicles'
    };

    const table = tableMap[accountType];
    if (!table) {
      throw new Error(`Invalid account type: ${accountType}`);
    }

    // Get current balance
    const account = await this.get(table, accountId);
    if (!account) {
      throw new Error(`${accountType} with id ${accountId} not found`);
    }

    const currentBalance = parseFloat(account.current_balance) || 0;
    let newBalance;

    if (operation === 'add') {
      newBalance = currentBalance + parseFloat(amount);
    } else if (operation === 'subtract') {
      newBalance = currentBalance - parseFloat(amount);
    } else {
      newBalance = parseFloat(amount);
    }

    await this.run(
      `UPDATE ${table} SET current_balance = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
      [newBalance, accountId]
    );

    return newBalance;
  }

  // Company settings
  async getCompanySettings() {
    const settings = await this.get('company_settings', 1);
    return settings || { name: 'MH Traders', currency: 'PKR' };
  }

  async updateCompanySettings(data) {
    const allowed = ['name', 'address', 'phone', 'email', 'logo_path', 'currency', 'timezone', 'date_format', 'website', 'cashbook_opening_balance'];
    const updates = {};
    for (const key of allowed) {
      if (data[key] !== undefined) {
        updates[key] = data[key];
      }
    }
    if (Object.keys(updates).length === 0) return { id: 1, ...data };
    const setClause = Object.keys(updates).map(k => `${k} = ?`).join(', ');
    const values = [...Object.values(updates), 1];
    await this.run(`UPDATE company_settings SET ${setClause}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`, values);
    return { id: 1, ...data };
  }

  // Cash balance (stored in bank_accounts with account_type='cash')
  async getCashBalance() {
    const cashAccounts = await this.query('bank_accounts', { account_type: 'cash' });
    return cashAccounts.reduce((sum, acc) => sum + (parseFloat(acc.current_balance) || 0), 0);
  }

  async updateCashBalance(amount, operation) {
    console.log(`💰 updateCashBalance: ${operation} ${amount}`);
    
    // Find or create cash account
    const cashAccounts = await this.query('bank_accounts', { account_type: 'cash' });
    let cashAccount;

    if (cashAccounts.length === 0) {
      console.log('📝 Creating new cash account...');
      const id = await this.addBankAccount({
        account_name: 'Cash',
        account_type: 'cash',
        is_owner: 1
      });
      cashAccount = await this.getBankAccount(id);
      console.log(`✅ Created cash account with ID: ${id}`);
    } else {
      cashAccount = cashAccounts[0];
    }

    const currentBalance = parseFloat(cashAccount.current_balance) || 0;
    const amountValue = parseFloat(amount) || 0;
    let newBalance;

    if (operation === 'add') {
      newBalance = currentBalance + amountValue;
      console.log(`💰 Cash: ${currentBalance} + ${amountValue} = ${newBalance}`);
    } else if (operation === 'subtract') {
      newBalance = currentBalance - amountValue;
      console.log(`💰 Cash: ${currentBalance} - ${amountValue} = ${newBalance}`);
    } else {
      newBalance = amountValue;
      console.log(`💰 Cash: Set to ${newBalance}`);
    }

    console.log(`💾 Updating cash account (ID: ${cashAccount.id}) balance: ${currentBalance} → ${newBalance}`);
    await this.updateBankAccount(cashAccount.id, { current_balance: newBalance });
    
    // Verify the update
    const verifyCashAccount = await this.getBankAccount(cashAccount.id);
    const verifiedBalance = parseFloat(verifyCashAccount?.current_balance) || 0;
    console.log(`✅ Cash balance update verified: ${verifiedBalance}`);
    
    if (Math.abs(verifiedBalance - newBalance) > 0.01) {
      console.error(`❌ Cash balance update failed! Expected: ${newBalance}, Got: ${verifiedBalance}`);
      throw new Error(`Cash balance update failed. Expected: ${newBalance}, Actual: ${verifiedBalance}`);
    }
    
    return newBalance;
  }

  async updateBankAccountBalance(bankAccountId, amount, operation) {
    console.log(`💰 updateBankAccountBalance: Account ${bankAccountId}, ${operation} ${amount}`);
    
    const bankAccount = await this.getBankAccount(bankAccountId);
    if (!bankAccount) {
      throw new Error(`Bank account with ID ${bankAccountId} not found`);
    }

    const currentBalance = parseFloat(bankAccount.current_balance) || 0;
    const amountValue = parseFloat(amount) || 0;
    const accountName = bankAccount.account_name || `Account ${bankAccountId}`;
    let newBalance;

    if (operation === 'add') {
      newBalance = currentBalance + amountValue;
      console.log(`💰 ${accountName}: ${currentBalance} + ${amountValue} = ${newBalance}`);
    } else if (operation === 'subtract') {
      newBalance = currentBalance - amountValue;
      console.log(`💰 ${accountName}: ${currentBalance} - ${amountValue} = ${newBalance}`);
    } else {
      newBalance = amountValue;
      console.log(`💰 ${accountName}: Set to ${newBalance}`);
    }

    console.log(`💾 Updating bank account "${accountName}" (ID: ${bankAccountId}) balance: ${currentBalance} → ${newBalance}`);
    await this.updateBankAccount(bankAccountId, { current_balance: newBalance });
    
    // Verify the update
    const verifyBankAccount = await this.getBankAccount(bankAccountId);
    if (!verifyBankAccount) {
      throw new Error(`Bank account ${bankAccountId} not found after update`);
    }
    const verifiedBalance = parseFloat(verifyBankAccount.current_balance) || 0;
    console.log(`✅ Bank account balance update verified: ${verifiedBalance}`);
    
    if (Math.abs(verifiedBalance - newBalance) > 0.01) {
      console.error(`❌ Bank account balance update failed! Expected: ${newBalance}, Got: ${verifiedBalance}`);
      throw new Error(`Bank account balance update failed. Expected: ${newBalance}, Actual: ${verifiedBalance}`);
    }
    
    return newBalance;
  }

  /**
   * Apply or reverse a cash_movement's effect on the linked bank/cash account.
   * Used when Cashbook entry has account_id: Income/Transfer In increase balance, Expense/Transfer Out decrease.
   * @param {Object} movement - { account_id, type, amount }
   * @param {'apply'|'reverse'} direction - apply = update balance; reverse = undo (e.g. on edit/delete)
   */
  async applyCashMovementToAccount(movement, direction = 'apply') {
    const accountId = movement.account_id ?? movement.accountId;
    if (accountId == null) return;
    const amount = parseFloat(movement.amount) || 0;
    if (amount <= 0) return;
    const type = (movement.type || '').trim();
    const isIn = type === 'Income' || type === 'Transfer In' || type === 'Adjustment';
    const isOut = type === 'Expense' || type === 'Transfer Out';
    if (!isIn && !isOut) return; // unknown type, skip
    const doAdd = direction === 'apply' ? isIn : isOut;  // reverse: was in -> subtract, was out -> add
    try {
      await this.updateBankAccountBalance(Number(accountId), amount, doAdd ? 'add' : 'subtract');
    } catch (err) {
      console.warn('Cashbook: could not update account balance:', err.message);
    }
  }

  // Expense operations
  async addExpense(data) {
    const { reference_no, date, category, description, amount, payment_method, bank_account_id, status, notes } = data;
    const result = await this.run(
      'INSERT INTO expenses (reference_no, date, category, description, amount, payment_method, bank_account_id, status, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [reference_no, date, category, description, amount, payment_method, bank_account_id, status || 'pending', notes]
    );
    return result.id;
  }

  async updateExpense(id, data) {
    const fields = [];
    const values = [];

    Object.keys(data).forEach((key) => {
      if (key !== 'id') {
        fields.push(`${key} = ?`);
        values.push(data[key]);
      }
    });

    if (fields.length === 0) return { id, ...data };

    fields.push('updated_at = CURRENT_TIMESTAMP');
    values.push(id);

    await this.run(
      `UPDATE expenses SET ${fields.join(', ')} WHERE id = ?`,
      values
    );
    return { id, ...data };
  }

  async deleteExpense(id) {
    await this.run('DELETE FROM expenses WHERE id = ?', [id]);
    return true;
  }

  // Stock management
  async addToStock(stockData) {
    const { item_id, quantity, unit_price, date, notes } = stockData;
    const item = await this.get('scrap_items', item_id);
    if (!item) {
      throw new Error('Item not found');
    }

    const newWeight = (parseFloat(item.weight) || 0) + parseFloat(quantity);
    const newValue = newWeight * parseFloat(unit_price || item.unit_price || 0);

    await this.updateItem(item_id, {
      weight: newWeight,
      unit_price: unit_price || item.unit_price,
      value: newValue
    });

    return { id: item_id, weight: newWeight, value: newValue };
  }

  async reduceFromStock(stockData) {
    const { item_id, quantity } = stockData;
    const item = await this.get('scrap_items', item_id);
    if (!item) {
      throw new Error('Item not found');
    }

    const currentWeight = parseFloat(item.weight) || 0;
    const reduceAmount = parseFloat(quantity);
    
    if (reduceAmount > currentWeight) {
      throw new Error('Insufficient stock');
    }

    const newWeight = currentWeight - reduceAmount;
    const newValue = newWeight * parseFloat(item.unit_price || 0);

    await this.updateItem(item_id, {
      weight: newWeight,
      value: newValue
    });

    return { id: item_id, weight: newWeight, value: newValue };
  }

  // Inventory lots – location-based stock (vehicle vs warehouse) for contradiction-free sales
  async getLotBalance(itemId, locationType, locationKey) {
    const row = await new Promise((resolve, reject) => {
      this.db.get(
        `SELECT quantity FROM inventory_lots WHERE item_id = ? AND location_type = ? AND location_key = ?`,
        [itemId, locationType, (locationKey || '').trim() || 'Main'],
        (err, r) => (err ? reject(err) : resolve(r))
      );
    });
    return row ? parseFloat(row.quantity) || 0 : 0;
  }

  async adjustLot(itemId, locationType, locationKey, delta) {
    const key = (locationKey || '').trim() || (locationType === 'warehouse' ? 'Main' : '');
    if (!key && locationType === 'vehicle') return;
    const deltaNum = parseFloat(delta) || 0;
    const table = await new Promise((resolve, reject) => {
      this.db.get(
        `SELECT id, quantity FROM inventory_lots WHERE item_id = ? AND location_type = ? AND location_key = ?`,
        [itemId, locationType, key],
        (err, r) => (err ? reject(err) : resolve(r))
      );
    });
    const current = table ? parseFloat(table.quantity) || 0 : 0;
    const newQty = current + deltaNum;
    if (newQty < 0) {
      throw new Error(`Insufficient lot stock: have ${current}, need ${Math.abs(deltaNum)}`);
    }
    const finalQty = Math.max(0, newQty);
    if (table) {
      await this.run(
        `UPDATE inventory_lots SET quantity = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
        [finalQty, table.id]
      );
    } else {
      if (finalQty <= 0) return 0;
      await this.run(
        `INSERT INTO inventory_lots (item_id, location_type, location_key, quantity) VALUES (?, ?, ?, ?)`,
        [itemId, locationType, key, finalQty]
      );
    }
    return finalQty;
  }

  async setLot(itemId, locationType, locationKey, quantity) {
    const key = (locationKey || '').trim() || (locationType === 'warehouse' ? 'Main' : '');
    if (!key && locationType === 'vehicle') return;
    const qty = Math.max(0, parseFloat(quantity) || 0);
    const existing = await new Promise((resolve, reject) => {
      this.db.get(
        `SELECT id FROM inventory_lots WHERE item_id = ? AND location_type = ? AND location_key = ?`,
        [itemId, locationType, key],
        (err, r) => (err ? reject(err) : resolve(r))
      );
    });
    if (existing) {
      await this.run(
        `UPDATE inventory_lots SET quantity = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
        [qty, existing.id]
      );
    } else {
      await this.run(
        `INSERT INTO inventory_lots (item_id, location_type, location_key, quantity) VALUES (?, ?, ?, ?)`,
        [itemId, locationType, key, qty]
      );
    }
    return qty;
  }

  async backfillWarehouseLots() {
    const items = await this.getAll('scrap_items');
    for (const item of items || []) {
      const w = parseFloat(item.weight) || 0;
      if (w <= 0) continue;
      await this.setLot(item.id, 'warehouse', 'Main', w);
    }
  }

  async getOffloads() {
    const rows = await this.getAll('stock_offloads');
    return (rows || []).map(r => ({
      id: r.id,
      vehicleNumber: r.vehicle_number,
      vehicle_number: r.vehicle_number,
      itemId: r.item_id,
      item_id: r.item_id,
      itemName: r.item_name,
      item_name: r.item_name,
      quantity: parseFloat(r.quantity) || 0,
      warehouseName: r.warehouse_name || 'Main',
      warehouse_name: r.warehouse_name || 'Main',
      offloadDate: r.offload_date,
      offload_date: r.offload_date,
      createdAt: r.created_at
    }));
  }

  async addOffload(data) {
    const vehicleNumber = (data.vehicleNumber || data.vehicle_number || '').trim();
    const warehouseName = (data.warehouseName || data.warehouse_name || '').trim() || 'Main';
    const offloadDate = data.offloadDate || data.offload_date || new Date().toISOString().split('T')[0];
    const items = data.items || [];
    if (!vehicleNumber) throw new Error('Vehicle number is required for offload');
    if (!items.length) throw new Error('At least one item is required for offload');
    const scrapItems = await this.getAll('scrap_items');
    const byName = (name) => {
      const n = (name || '').toLowerCase().trim();
      return (scrapItems || []).find(i => (i.name || '').toLowerCase().trim() === n);
    };
    for (const it of items) {
      const itemName = (it.itemName || it.item_name || '').trim();
      const qty = parseFloat(it.quantity || it.weight) || 0;
      if (!itemName || qty <= 0) continue;
      const si = it.itemId ? scrapItems.find(i => i.id === it.itemId) : byName(itemName);
      const itemId = si ? si.id : null;
      await this.run(
        `INSERT INTO stock_offloads (vehicle_number, item_id, item_name, quantity, warehouse_name, offload_date)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [vehicleNumber, itemId, itemName, qty, warehouseName, offloadDate]
      );
      if (itemId) await this.adjustLot(itemId, 'warehouse', warehouseName, qty);
    }
    return { ok: true, vehicleNumber, warehouseName, offloadDate };
  }

  async getWarehouseStockFromLots(warehouseName = 'Main') {
    const key = (warehouseName || 'Main').trim() || 'Main';
    const rows = await new Promise((resolve, reject) => {
      this.db.all(
        `SELECT il.item_id, il.quantity, si.name as item_name, si.unit_price as unit_price
         FROM inventory_lots il
         LEFT JOIN scrap_items si ON si.id = il.item_id
         WHERE il.location_type = 'warehouse' AND il.location_key = ? AND il.quantity > 0`,
        [key],
        (err, r) => (err ? reject(err) : resolve(r || []))
      );
    });
    return {
      warehouseName: key,
      items: rows.map(r => ({
        itemId: r.item_id,
        itemName: r.item_name || 'Unknown',
        quantity: parseFloat(r.quantity) || 0,
        unitPrice: parseFloat(r.unit_price) || 0
      }))
    };
  }

  // Reference number generation
  // Function to retroactively create transactions for purchases with paid rent
  async createMissingRentTransactions() {
    console.log('🔍 Checking for purchases with paid rent but missing transactions...');
    try {
      const allPurchases = await this.getAll('purchases');
      let createdCount = 0;
      
      for (const purchase of allPurchases) {
        // Parse notes to get rent payment info
        let additionalData = {};
        if (purchase.notes) {
          try {
            const notesMatch = purchase.notes.match(/Additional Data: ({.*})/s);
            if (notesMatch) {
              additionalData = JSON.parse(notesMatch[1]);
            }
          } catch (e) {
            console.warn(`⚠️ Error parsing notes for purchase ${purchase.id}:`, e);
          }
        }
        
        const rentPayer = additionalData.rentPayer;
        const rentPaymentType = additionalData.rentPaymentType;
        const rentPaymentAccountId = additionalData.rentPaymentAccountId;
        const rentPaymentAmount = parseFloat(additionalData.rentPaymentAmount || 0);
        const vehicleRent = parseFloat(additionalData.vehicleRent || 0);
        
        // Check if rent was paid immediately but no transaction exists
        if (rentPayer === 'owner' && 
            rentPaymentType === 'immediate' && 
            rentPaymentAccountId && 
            rentPaymentAmount > 0 && 
            vehicleRent > 0) {
          
          // Check if transaction already exists for this purchase
          const allTransactions = await this.getAll('transactions');
          const existingTransaction = allTransactions.find(txn => 
            txn.type === 'expense' &&
            txn.notes && 
            txn.notes.includes(`Vehicle rent payment for purchase ${purchase.reference_no}`)
          );
          
          if (!existingTransaction) {
            console.log(`📝 Creating missing transaction for purchase ${purchase.id} (${purchase.reference_no})`);
            const transactionRef = await this.generateReferenceNumber('transaction');
            const transactionId = await this.addTransaction({
              type: 'expense',
              reference_no: transactionRef,
              date: purchase.date,
              description: `Vehicle rent payment for purchase ${purchase.reference_no}`,
              amount: rentPaymentAmount,
              total_amount: rentPaymentAmount,
              balance_amount: 0,
              payment_method: rentPaymentAccountId === 'cash' ? 'cash' : 'bank',
              status: 'completed',
              notes: `Vehicle rent payment for purchase ${purchase.reference_no} - Paid immediately`,
              from_account_type: rentPaymentAccountId === 'cash' ? 'cash' : 'bank',
              from_account_id: rentPaymentAccountId === 'cash' ? null : parseInt(rentPaymentAccountId),
              to_account_type: null,
              to_account_id: null
            });
            console.log(`✅ Created transaction ${transactionId} for purchase ${purchase.id}`);
            createdCount++;
          }
        }
      }
      
      console.log(`✅ Retroactive transaction creation complete. Created ${createdCount} transaction(s).`);
      return { success: true, created: createdCount };
    } catch (error) {
      console.error('❌ Error creating missing rent transactions:', error);
      throw error;
    }
  }

  async generateReferenceNumber(type) {
    const prefixMap = {
      sale: 'SALE',
      purchase: 'PUR',
      expense: 'EXP',
      payment: 'PAY',
      transaction: 'TXN'
    };

    const prefix = prefixMap[type] || 'REF';
    const today = new Date().toISOString().split('T')[0].replace(/-/g, '');
    
    // Get count of today's records
    const count = await new Promise((resolve, reject) => {
      this.db.get(
        `SELECT COUNT(*) as count FROM ${type === 'sale' ? 'sales' : type === 'purchase' ? 'purchases' : 'transactions'} WHERE date(date) = date('now')`,
        (err, row) => {
          if (err) reject(err);
          else resolve((row?.count || 0) + 1);
        }
      );
    });

    return `${prefix}-${today}-${String(count).padStart(4, '0')}`;
  }

  // Dashboard stats
  async getDashboardStats() {
    const [sales, purchases, customers, suppliers, items, transactions] = await Promise.all([
      this.getAll('sales'),
      this.getAll('purchases'),
      this.getAll('customers'),
      this.getAll('suppliers'),
      this.getAll('scrap_items'),
      this.getAll('transactions')
    ]);

    const totalSales = sales.reduce((sum, s) => sum + (parseFloat(s.total_amount) || 0), 0);
    const totalPurchases = purchases.reduce((sum, p) => sum + (parseFloat(p.total_amount) || 0), 0);
    const stockValue = items.reduce((sum, i) => sum + (parseFloat(i.value) || 0), 0);

    return {
      totalSales,
      totalPurchases,
      totalCustomers: customers.length,
      totalSuppliers: suppliers.length,
      stockValue,
      totalTransactions: transactions.length
    };
  }

  // Payment history
  async getPaymentHistory(payable_receivable_id) {
    return new Promise((resolve, reject) => {
      this.db.all(
        'SELECT * FROM payments WHERE payable_receivable_id = ? ORDER BY payment_date DESC',
        [payable_receivable_id],
        (err, rows) => {
          if (err) reject(err);
          else resolve(rows || []);
        }
      );
    });
  }

  // Aging analysis
  async getAgingAnalysis() {
    const payablesReceivables = await this.getAll('payables_receivables');
    const today = new Date();
    
    const agingData = {};
    
    for (const item of payablesReceivables) {
      if (item.balance_amount <= 0) continue;
      
      const key = `${item.account_type}_${item.account_id}`;
      if (!agingData[key]) {
        // Get account information
        let accountInfo = {};
        switch (item.account_type) {
          case 'customer':
            accountInfo = await this.getCustomer(item.account_id) || {};
            break;
          case 'supplier':
            accountInfo = await this.getSupplier(item.account_id) || {};
            break;
          case 'employee':
            accountInfo = await this.getEmployee(item.account_id) || {};
            break;
          case 'vehicle':
            accountInfo = await this.getVehicle(item.account_id) || {};
            break;
        }
        
        agingData[key] = {
          account_type: item.account_type,
          account_id: item.account_id,
          account_name: accountInfo.name || accountInfo.plate_number || 'Unknown',
          current_0_30: 0,
          days_31_60: 0,
          days_61_90: 0,
          days_over_90: 0,
          total_outstanding: 0
        };
      }
      
      const dueDate = new Date(item.due_date);
      const daysDiff = Math.floor((today - dueDate) / (1000 * 60 * 60 * 24));
      
      if (daysDiff <= 30) {
        agingData[key].current_0_30 += item.balance_amount;
      } else if (daysDiff <= 60) {
        agingData[key].days_31_60 += item.balance_amount;
      } else if (daysDiff <= 90) {
        agingData[key].days_61_90 += item.balance_amount;
      } else {
        agingData[key].days_over_90 += item.balance_amount;
      }
      
      agingData[key].total_outstanding += item.balance_amount;
    }
    
    return Object.values(agingData);
  }

  // Dashboard payables/receivables summary
  async getDashboardPayablesReceivables() {
    const all = await this.getAll('payables_receivables');
    const payables = all.filter(item => item.type === 'payable');
    const receivables = all.filter(item => item.type === 'receivable');
    
    const today = new Date().toISOString().split('T')[0];
    const overdue = all.filter(item => 
      item.due_date < today && item.status !== 'paid' && item.balance_amount > 0
    );
    
    const totalPayables = payables.reduce((sum, item) => sum + (item.balance_amount || 0), 0);
    const totalReceivables = receivables.reduce((sum, item) => sum + (item.balance_amount || 0), 0);
    const totalOverdue = overdue.reduce((sum, item) => sum + (item.balance_amount || 0), 0);
    
    return {
      payables: {
        total: totalPayables,
        count: payables.length,
        overdue: overdue.filter(item => item.type === 'payable').length
      },
      receivables: {
        total: totalReceivables,
        count: receivables.length,
        overdue: overdue.filter(item => item.type === 'receivable').length
      },
      overdue: {
        total: totalOverdue,
        count: overdue.length
      }
    };
  }

  // Filtered payables/receivables
  async getPayablesReceivablesFiltered(filters) {
    let all = await this.getAll('payables_receivables');
    
    if (filters.type) {
      all = all.filter(item => item.type === filters.type);
    }
    
    if (filters.account_type) {
      all = all.filter(item => item.account_type === filters.account_type);
    }
    
    if (filters.status) {
      all = all.filter(item => item.status === filters.status);
    }
    
    if (filters.priority) {
      all = all.filter(item => item.priority === filters.priority);
    }
    
    if (filters.overdue_only) {
      const today = new Date().toISOString().split('T')[0];
      all = all.filter(item => 
        item.due_date < today && item.status !== 'paid'
      );
    }
    
    // Enrich with account information
    const enriched = [];
    for (const item of all) {
      let accountInfo = {};
      switch (item.account_type) {
        case 'customer':
          accountInfo = await this.getCustomer(item.account_id) || {};
          break;
        case 'supplier':
          accountInfo = await this.getSupplier(item.account_id) || {};
          break;
        case 'employee':
          accountInfo = await this.getEmployee(item.account_id) || {};
          break;
        case 'vehicle':
          accountInfo = await this.getVehicle(item.account_id) || {};
          break;
      }
      
      enriched.push({
        ...item,
        account_name: accountInfo.name || accountInfo.plate_number || 'Unknown',
        account_contact: accountInfo.phone || accountInfo.driver_phone || accountInfo.plate_number || 'N/A',
        account_address: accountInfo.address || 'N/A'
      });
    }
    
    return enriched;
  }

  // Update sale status
  async updateSaleStatus(saleId, status) {
    await this.run(
      'UPDATE sales SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [status, saleId]
    );
    return true;
  }

  // Process sale payment
  async processSalePayment(saleId, paymentAmount) {
    const sale = await this.getSale(saleId);
    if (!sale) {
      throw new Error('Sale not found');
    }

    const newPaidAmount = (parseFloat(sale.paid_amount) || 0) + parseFloat(paymentAmount);
    const newBalanceAmount = parseFloat(sale.total_amount) - newPaidAmount;
    
    let newStatus = 'partial';
    if (newBalanceAmount <= 0) {
      newStatus = 'paid';
    }

    await this.run(
      'UPDATE sales SET paid_amount = ?, balance_amount = ?, status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [newPaidAmount, Math.max(0, newBalanceAmount), newStatus, saleId]
    );

    return { paid_amount: newPaidAmount, balance_amount: Math.max(0, newBalanceAmount), status: newStatus };
  }

  // Get owner total balance
  async getOwnerTotalBalance() {
    const bankAccounts = await this.query('bank_accounts', { is_owner: 1 });
    return bankAccounts.reduce((sum, acc) => sum + (parseFloat(acc.current_balance) || 0), 0);
  }

  // Balance change history
  async recordBalanceChange(changeData) {
    const {
      account_type, account_id, transaction_type, transaction_id, reference_no,
      date, previous_balance, change_amount, new_balance, change_type, description, notes
    } = changeData;

    const result = await this.run(
      `INSERT INTO balance_change_history (
        account_type, account_id, transaction_type, transaction_id, reference_no,
        date, previous_balance, change_amount, new_balance, change_type, description, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        account_type, account_id, transaction_type, transaction_id, reference_no,
        date, previous_balance, change_amount, new_balance, change_type, description, notes
      ]
    );
    return result.id;
  }

  async getBalanceChangeHistory(account_type, account_id, start_date, end_date) {
    return new Promise((resolve, reject) => {
      let sql = 'SELECT * FROM balance_change_history WHERE account_type = ? AND account_id = ?';
      const params = [account_type, account_id];

      if (start_date) {
        sql += ' AND date >= ?';
        params.push(start_date);
      }

      if (end_date) {
        sql += ' AND date <= ?';
        params.push(end_date);
      }

      sql += ' ORDER BY date DESC, created_at DESC';

      this.db.all(sql, params, (err, rows) => {
        if (err) reject(err);
        else resolve(rows || []);
      });
    });
  }

  /**
   * Get balance change history for reporting (all accounts or by account type).
   * @param {string|null} start_date - Filter from date (YYYY-MM-DD)
   * @param {string|null} end_date - Filter to date (YYYY-MM-DD)
   * @param {string|null} account_type - Optional: 'customer', 'supplier', 'employee', 'vehicle', etc.
   */
  async getBalanceChangeHistoryReport(start_date, end_date, account_type = null) {
    return new Promise((resolve, reject) => {
      let sql = 'SELECT * FROM balance_change_history WHERE 1=1';
      const params = [];

      if (start_date) {
        sql += ' AND date >= ?';
        params.push(start_date);
      }
      if (end_date) {
        sql += ' AND date <= ?';
        params.push(end_date);
      }
      if (account_type) {
        sql += ' AND account_type = ?';
        params.push(account_type);
      }

      sql += ' ORDER BY date DESC, created_at DESC';

      this.db.all(sql, params, (err, rows) => {
        if (err) reject(err);
        else resolve(rows || []);
      });
    });
  }

  // Fix customer types (utility)
  async fixCustomerTypes() {
    await this.run("UPDATE customers SET type = 'customer' WHERE type IS NULL OR type = ''");
    return true;
  }
}

module.exports = DatabaseManager;
