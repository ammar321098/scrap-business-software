const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.join(require('os').homedir(), 'AppData\\Roaming\\Scrap Manager\\scrap_manager.db');

const db = new sqlite3.Database(dbPath, sqlite3.OPEN_READWRITE, (err) => {
  if (err) {
    console.error('Error:', err);
    process.exit(1);
  }
  console.log('Connected to database');
  
  // Set busy timeout to 30 seconds
  db.configure('busyTimeout', 30000);
  
  db.serialize(() => {
    // Create salary_payments table
    db.run(`CREATE TABLE IF NOT EXISTS salary_payments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      employee_id INTEGER NOT NULL,
      payment_date DATE NOT NULL,
      amount REAL NOT NULL,
      salary_period_start DATE,
      salary_period_end DATE,
      notes TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (employee_id) REFERENCES employees(id)
    )`, (err) => {
      if (err) {
        console.error('Error creating salary_payments table:', err);
        process.exit(1);
      }
      console.log('salary_payments table created successfully!');
      
      // Verify it was created
      db.all(`PRAGMA table_info(salary_payments)`, (err, columns) => {
        if (err) {
          console.error('Error reading salary_payments table:', err);
        } else {
          console.log('\nsalary_payments table columns:');
          columns.forEach(c => console.log(`  - ${c.name}: ${c.type}`));
        }
        db.close();
      });
    });
  });
});
