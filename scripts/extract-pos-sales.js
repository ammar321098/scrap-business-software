const fs = require('fs');
const path = require('path');

const salesPath = path.join(__dirname, '../src/pages/Sales.js');
let content = fs.readFileSync(salesPath, 'utf8');

// 1. Add POS import after other imports
if (!content.includes("import POS from './POS'")) {
  content = content.replace(
    /import BalanceHelper from '\.\.\/utils\/balanceHelper';/,
    "import BalanceHelper from '../utils/balanceHelper';\nimport POS from './POS';"
  );
}

// 2. Replace POS form + Vehicle Info + Payment Options + POS Item popup with POS component
const posReplacement = `      {showForm && (
        <POS
          open={showForm}
          onClose={() => { setShowForm(false); setEditingSale(null); }}
          onSaleComplete={async () => { await loadData(); }}
          confirmDialog={confirmDialog}
        />
      )}

      {/* Tabs */}`;

const regex = /      \{\/\* POS-Style Sales Form \*\/\}[\s\S]*?      \}\)\(\}\)\s*\n\s*\{\/\* Tabs \*\/\}/;
if (regex.test(content)) {
  content = content.replace(regex, posReplacement);
  fs.writeFileSync(salesPath, content);
  console.log('Sales.js updated: POS block replaced with POS component.');
} else {
  console.log('Pattern not found. Trying line-based approach...');
  const lines = content.split(/\r?\n/);
  const startIdx = lines.findIndex(l => l.includes('POS-Style Sales Form'));
  const tabsIdx = lines.findIndex(l => l.includes('{/* Tabs */}'));
  if (startIdx >= 0 && tabsIdx > startIdx) {
    const before = lines.slice(0, startIdx).join('\n');
    const after = lines.slice(tabsIdx).join('\n');
    const insertion = `      {showForm && (
        <POS
          open={showForm}
          onClose={() => { setShowForm(false); setEditingSale(null); }}
          onSaleComplete={async () => { await loadData(); }}
          confirmDialog={confirmDialog}
        />
      )}

`;
    content = before + '\n' + insertion + after;
    fs.writeFileSync(salesPath, content);
    console.log('Sales.js updated (line-based).');
  } else {
    console.log('Start:', startIdx, 'Tabs:', tabsIdx);
  }
}
