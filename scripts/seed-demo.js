/**
 * Run demo seed via Electron (uses same DB path as the app).
 * Usage: npm run seed:demo
 */
const path = require('path');
const os = require('os');
const { app } = require('electron');

// Match Scrap Manager userData path used by `npm run dev` / `electron .`
app.setPath('userData', path.join(os.homedir(), 'AppData', 'Roaming', 'Scrap Manager'));

const DatabaseManager = require('../src/database/database');

app.whenReady().then(async () => {
  try {
    const dbManager = new DatabaseManager();
    await dbManager.initialize();
    console.log('Database initialized (demo seed runs automatically when empty).');
  } catch (err) {
    console.error('Seed failed:', err);
    process.exitCode = 1;
  } finally {
    app.quit();
  }
});
