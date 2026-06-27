const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.join(require('os').homedir(), 'AppData\\Roaming\\Scrap Manager\\scrap_manager.db');

const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Error:', err);
    process.exit(1);
  }
  console.log('Connected to database');
  
  // Get all tables
  db.all(`SELECT name FROM sqlite_master WHERE type='table'`, (err, tables) => {
    if (err) {
      console.error('Error getting tables:', err);
    } else {
      console.log('\nTables found:');
      tables.forEach(t => console.log('  -', t.name));
      
      // Check salary_payments table specifically
      db.all(`PRAGMA table_info(salary_payments)`, (err, columns) => {
        if (err) {
          console.error('Error: salary_payments table not found or error reading it');
        } else {
          console.log('\nsalary_payments table columns:');
          columns.forEach(c => console.log(`  - ${c.name}: ${c.type}`));
        }
        db.close();
      });
    }
  });
});
