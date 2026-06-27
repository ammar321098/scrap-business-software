const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const DatabaseManager = require('./database/database');

let mainWindow;
let dbManager;

const createWindow = () => {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1200,
    minHeight: 800,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js'),
      webSecurity: true,
    },
    icon: path.join(__dirname, '../build/MH.ico'),
    show: false,
  });

  mainWindow.loadFile(path.join(__dirname, 'index.html'));

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
    mainWindow.focus();
  });

  // Open DevTools in development
  if (process.env.NODE_ENV === 'development') {
    mainWindow.webContents.openDevTools();
  }
};

// Initialize database and setup IPC handlers
app.whenReady().then(async () => {
  try {
    dbManager = new DatabaseManager();
    await dbManager.initialize();
    await dbManager.ensureCashbookCategoriesTable?.();
    setupIpcHandlers();
    createWindow();
  } catch (error) {
    console.error('Failed to initialize application:', error);
  }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});

// Setup IPC handlers
function setupIpcHandlers() {
  // Generic storage operations
  ipcMain.handle('storage-get-all', async (event, collection) => {
    try {
      return await dbManager.getAll(collection);
    } catch (error) {
      console.error('Storage error:', error);
      throw error;
    }
  });

  ipcMain.handle('storage-get', async (event, collection, id) => {
    try {
      return await dbManager.get(collection, id);
    } catch (error) {
      console.error('Storage error:', error);
      throw error;
    }
  });

  ipcMain.handle('storage-create', async (event, collection, item) => {
    try {
      if (collection === 'expenses') {
        const id = await dbManager.addExpense(item);
        return { id, ...item };
      }
      if (collection === 'cashbook_categories') {
        const row = await dbManager.addCashbookCategory(item);
        return { id: row.id, ...item };
      }
      if (collection === 'cash_movements') {
        const result = await dbManager.run(
          `INSERT INTO ${collection} (${Object.keys(item).join(', ')}) VALUES (${Object.keys(item).map(() => '?').join(', ')})`,
          Object.values(item)
        );
        if (item.account_id != null && item.amount != null) {
          await dbManager.applyCashMovementToAccount({ ...item, id: result.id }, 'apply');
        }
        return { id: result.id, ...item };
      }
      // For other collections, insert directly into the table
      const result = await dbManager.run(
        `INSERT INTO ${collection} (${Object.keys(item).join(', ')}) VALUES (${Object.keys(item).map(() => '?').join(', ')})`,
        Object.values(item)
      );
      return { id: result.id, ...item };
    } catch (error) {
      console.error('Storage create error:', error);
      throw error;
    }
  });

  ipcMain.handle('storage-update', async (event, collection, id, updates) => {
    try {
      if (collection === 'expenses') {
        return await dbManager.updateExpense(id, updates);
      }
      if (collection === 'cashbook_categories') {
        await dbManager.ensureCashbookCategoriesTable();
      }
      if (collection === 'cash_movements') {
        const existing = await dbManager.get('cash_movements', id);
        const fields = [];
        const values = [];
        Object.keys(updates).forEach((key) => {
          if (key !== 'id') {
            fields.push(`${key} = ?`);
            values.push(updates[key]);
          }
        });
        if (fields.length > 0) {
          fields.push('updated_at = CURRENT_TIMESTAMP');
          values.push(id);
          await dbManager.run(
            `UPDATE ${collection} SET ${fields.join(', ')} WHERE id = ?`,
            values
          );
        }
        if (existing && (existing.account_id != null || existing.accountId != null)) {
          await dbManager.applyCashMovementToAccount(existing, 'reverse');
        }
        const merged = { ...existing, ...updates, id };
        if (merged.account_id != null || merged.accountId != null) {
          await dbManager.applyCashMovementToAccount(merged, 'apply');
        }
        return { id, ...updates };
      }
      // For other collections, update directly
      const fields = [];
      const values = [];
      Object.keys(updates).forEach((key) => {
        if (key !== 'id') {
          fields.push(`${key} = ?`);
          values.push(updates[key]);
        }
      });
      if (fields.length > 0) {
        fields.push('updated_at = CURRENT_TIMESTAMP');
        values.push(id);
        await dbManager.run(
          `UPDATE ${collection} SET ${fields.join(', ')} WHERE id = ?`,
          values
        );
      }
      return { id, ...updates };
    } catch (error) {
      console.error('Storage update error:', error);
      throw error;
    }
  });

  ipcMain.handle('storage-delete', async (event, collection, id) => {
    try {
      if (collection === 'expenses') {
        return await dbManager.deleteExpense(id);
      }
      if (collection === 'cashbook_categories') {
        await dbManager.ensureCashbookCategoriesTable();
      }
      if (collection === 'cash_movements') {
        const existing = await dbManager.get('cash_movements', id);
        await dbManager.run(`DELETE FROM ${collection} WHERE id = ?`, [id]);
        if (existing && (existing.account_id != null || existing.accountId != null)) {
          await dbManager.applyCashMovementToAccount(existing, 'reverse');
        }
        return true;
      }
      // For other collections, delete directly
      await dbManager.run(`DELETE FROM ${collection} WHERE id = ?`, [id]);
      return true;
    } catch (error) {
      console.error('Storage delete error:', error);
      throw error;
    }
  });

  ipcMain.handle('storage-query', async (event, collection, filter) => {
    try {
      return await dbManager.query(collection, filter);
    } catch (error) {
      console.error('Storage query error:', error);
      throw error;
    }
  });

  // Customer operations
  ipcMain.handle('get-customers', async () => {
    try {
      return await dbManager.getCustomers();
    } catch (error) {
      console.error('Get customers error:', error);
      throw error;
    }
  });

  ipcMain.handle('get-customer', async (event, id) => {
    try {
      return await dbManager.getCustomer(id);
    } catch (error) {
      console.error('Get customer error:', error);
      throw error;
    }
  });

  ipcMain.handle('add-customer', async (event, customerData) => {
    try {
      const id = await dbManager.addCustomer(customerData);
      return id;
    } catch (error) {
      console.error('Add customer error:', error);
      throw error;
    }
  });

  ipcMain.handle('update-customer', async (event, id, customerData) => {
    try {
      return await dbManager.updateCustomer(id, customerData);
    } catch (error) {
      console.error('Update customer error:', error);
      throw error;
    }
  });

  ipcMain.handle('delete-customer', async (event, id) => {
    try {
      return await dbManager.deleteCustomer(id);
    } catch (error) {
      console.error('Delete customer error:', error);
      throw error;
    }
  });

  // Supplier operations
  ipcMain.handle('get-suppliers', async () => {
    try {
      return await dbManager.getSuppliers();
    } catch (error) {
      console.error('Get suppliers error:', error);
      throw error;
    }
  });

  ipcMain.handle('get-supplier', async (event, id) => {
    try {
      return await dbManager.getSupplier(id);
    } catch (error) {
      console.error('Get supplier error:', error);
      throw error;
    }
  });

  ipcMain.handle('add-supplier', async (event, supplierData) => {
    try {
      const id = await dbManager.addSupplier(supplierData);
      return id;
    } catch (error) {
      console.error('Add supplier error:', error);
      throw error;
    }
  });

  ipcMain.handle('update-supplier', async (event, id, supplierData) => {
    try {
      return await dbManager.updateSupplier(id, supplierData);
    } catch (error) {
      console.error('Update supplier error:', error);
      throw error;
    }
  });

  ipcMain.handle('delete-supplier', async (event, id) => {
    try {
      return await dbManager.deleteSupplier(id);
    } catch (error) {
      console.error('Delete supplier error:', error);
      throw error;
    }
  });

  // Employee operations
  ipcMain.handle('get-employees', async () => {
    try {
      return await dbManager.getEmployees();
    } catch (error) {
      console.error('Get employees error:', error);
      throw error;
    }
  });

  ipcMain.handle('get-employee', async (event, id) => {
    try {
      return await dbManager.getEmployee(id);
    } catch (error) {
      console.error('Get employee error:', error);
      throw error;
    }
  });

  ipcMain.handle('add-employee', async (event, employeeData) => {
    try {
      const id = await dbManager.addEmployee(employeeData);
      return id;
    } catch (error) {
      console.error('Add employee error:', error);
      throw error;
    }
  });

  ipcMain.handle('update-employee', async (event, id, employeeData) => {
    try {
      return await dbManager.updateEmployee(id, employeeData);
    } catch (error) {
      console.error('Update employee error:', error);
      throw error;
    }
  });

  ipcMain.handle('delete-employee', async (event, id) => {
    try {
      return await dbManager.deleteEmployee(id);
    } catch (error) {
      console.error('Delete employee error:', error);
      console.error('Error details:', {
        message: error.message,
        code: error.code,
        errno: error.errno
      });
      throw error;
    }
  });

  // Salary Increment operations
  ipcMain.handle('add-salary-increment', async (event, incrementData) => {
    try {
      return await dbManager.addSalaryIncrement(incrementData);
    } catch (error) {
      console.error('Add salary increment error:', error);
      throw error;
    }
  });

  ipcMain.handle('get-salary-increments', async (event, employeeId) => {
    try {
      if (employeeId) {
        return await dbManager.getSalaryIncrements(employeeId);
      } else {
        return await dbManager.getAllSalaryIncrements();
      }
    } catch (error) {
      console.error('Get salary increments error:', error);
      throw error;
    }
  });

  ipcMain.handle('get-salary-increment', async (event, id) => {
    try {
      return await dbManager.getSalaryIncrement(id);
    } catch (error) {
      console.error('Get salary increment error:', error);
      throw error;
    }
  });

  ipcMain.handle('delete-salary-increment', async (event, id) => {
    try {
      return await dbManager.deleteSalaryIncrement(id);
    } catch (error) {
      console.error('Delete salary increment error:', error);
      throw error;
    }
  });

  // Vehicle operations
  ipcMain.handle('get-vehicles', async () => {
    try {
      return await dbManager.getVehicles();
    } catch (error) {
      console.error('Get vehicles error:', error);
      throw error;
    }
  });

  ipcMain.handle('get-vehicle', async (event, id) => {
    try {
      return await dbManager.getVehicle(id);
    } catch (error) {
      console.error('Get vehicle error:', error);
      throw error;
    }
  });

  ipcMain.handle('add-vehicle', async (event, vehicleData) => {
    try {
      const id = await dbManager.addVehicle(vehicleData);
      return id;
    } catch (error) {
      console.error('Add vehicle error:', error);
      throw error;
    }
  });

  ipcMain.handle('update-vehicle', async (event, id, vehicleData) => {
    try {
      return await dbManager.updateVehicle(id, vehicleData);
    } catch (error) {
      console.error('Update vehicle error:', error);
      throw error;
    }
  });

  ipcMain.handle('delete-vehicle', async (event, id) => {
    try {
      return await dbManager.deleteVehicle(id);
    } catch (error) {
      console.error('Delete vehicle error:', error);
      throw error;
    }
  });

  // Bank Account operations
  ipcMain.handle('get-bank-accounts', async () => {
    try {
      return await dbManager.getBankAccounts();
    } catch (error) {
      console.error('Get bank accounts error:', error);
      throw error;
    }
  });

  ipcMain.handle('get-bank-account', async (event, id) => {
    try {
      return await dbManager.getBankAccount(id);
    } catch (error) {
      console.error('Get bank account error:', error);
      throw error;
    }
  });

  ipcMain.handle('add-bank-account', async (event, bankAccountData) => {
    try {
      const id = await dbManager.addBankAccount(bankAccountData);
      return id;
    } catch (error) {
      console.error('Add bank account error:', error);
      throw error;
    }
  });

  ipcMain.handle('update-bank-account', async (event, id, bankAccountData) => {
    try {
      return await dbManager.updateBankAccount(id, bankAccountData);
    } catch (error) {
      console.error('Update bank account error:', error);
      throw error;
    }
  });

  ipcMain.handle('delete-bank-account', async (event, id) => {
    try {
      return await dbManager.deleteBankAccount(id);
    } catch (error) {
      console.error('Delete bank account error:', error);
      throw error;
    }
  });

  // Transaction operations
  ipcMain.handle('get-transactions', async () => {
    try {
      return await dbManager.getTransactions();
    } catch (error) {
      console.error('Get transactions error:', error);
      throw error;
    }
  });

  ipcMain.handle('get-transaction', async (event, id) => {
    try {
      return await dbManager.getTransaction(id);
    } catch (error) {
      console.error('Get transaction error:', error);
      throw error;
    }
  });

  ipcMain.handle('add-transaction', async (event, transactionData) => {
    try {
      const id = await dbManager.addTransaction(transactionData);
      return id;
    } catch (error) {
      console.error('Add transaction error:', error);
      throw error;
    }
  });

  ipcMain.handle('update-transaction', async (event, id, transactionData) => {
    try {
      return await dbManager.updateTransaction(id, transactionData);
    } catch (error) {
      console.error('Update transaction error:', error);
      throw error;
    }
  });

  ipcMain.handle('delete-transaction', async (event, id) => {
    try {
      return await dbManager.deleteTransaction(id);
    } catch (error) {
      console.error('Delete transaction error:', error);
      throw error;
    }
  });

  // Sales operations
  ipcMain.handle('get-sales', async () => {
    try {
      return await dbManager.getSales();
    } catch (error) {
      console.error('Get sales error:', error);
      throw error;
    }
  });

  ipcMain.handle('get-sale', async (event, id) => {
    try {
      return await dbManager.getSale(id);
    } catch (error) {
      console.error('Get sale error:', error);
      throw error;
    }
  });

  ipcMain.handle('add-sale', async (event, saleData) => {
    try {
      const id = await dbManager.addSale(saleData);
      return id;
    } catch (error) {
      console.error('Add sale error:', error);
      throw error;
    }
  });

  ipcMain.handle('update-sale', async (event, id, saleData) => {
    try {
      return await dbManager.updateSale(id, saleData);
    } catch (error) {
      console.error('Update sale error:', error);
      throw error;
    }
  });

  ipcMain.handle('delete-sale', async (event, id) => {
    try {
      return await dbManager.deleteSale(id);
    } catch (error) {
      console.error('Delete sale error:', error);
      throw error;
    }
  });

  // Purchase operations
  ipcMain.handle('get-purchases', async () => {
    try {
      return await dbManager.getPurchases();
    } catch (error) {
      console.error('Get purchases error:', error);
      throw error;
    }
  });

  ipcMain.handle('get-purchase', async (event, id) => {
    try {
      return await dbManager.getPurchase(id);
    } catch (error) {
      console.error('Get purchase error:', error);
      throw error;
    }
  });

  ipcMain.handle('add-purchase', async (event, purchaseData) => {
    try {
      console.log('📥 IPC: Receiving purchase data:', JSON.stringify(purchaseData, null, 2));
      const purchase = await dbManager.addPurchase(purchaseData);
      console.log('📤 IPC: Returning purchase:', JSON.stringify(purchase, null, 2));
      console.log('📤 IPC: Purchase type:', typeof purchase, 'Is object:', typeof purchase === 'object');
      if (purchase && typeof purchase === 'object') {
        console.log('📤 IPC: Purchase keys:', Object.keys(purchase));
        console.log('📤 IPC: Purchase.id:', purchase.id);
        console.log('📤 IPC: Purchase.itemName:', purchase.itemName);
        console.log('📤 IPC: Purchase.weight:', purchase.weight);
        console.log('📤 IPC: Purchase.totalAmount:', purchase.totalAmount);
      }
      return purchase;
    } catch (error) {
      console.error('Add purchase error:', error);
      throw error;
    }
  });

  ipcMain.handle('update-purchase', async (event, id, purchaseData) => {
    try {
      return await dbManager.updatePurchase(id, purchaseData);
    } catch (error) {
      console.error('Update purchase error:', error);
      throw error;
    }
  });

  // Trade operations
  ipcMain.handle('get-trades', async () => {
    try {
      return await dbManager.getTrades();
    } catch (error) {
      console.error('Get trades error:', error);
      throw error;
    }
  });

  ipcMain.handle('get-trade', async (event, id) => {
    try {
      return await dbManager.getTrade(id);
    } catch (error) {
      console.error('Get trade error:', error);
      throw error;
    }
  });

  ipcMain.handle('add-trade', async (event, tradeData) => {
    try {
      console.log('📥 IPC: Receiving trade data:', JSON.stringify(tradeData, null, 2));
      const trade = await dbManager.addTrade(tradeData);
      console.log('📤 IPC: Returning trade:', JSON.stringify(trade, null, 2));
      return trade;
    } catch (error) {
      console.error('Add trade error:', error);
      throw error;
    }
  });

  ipcMain.handle('delete-trade', async (event, id) => {
    try {
      return await dbManager.deleteTrade(id);
    } catch (error) {
      console.error('Delete trade error:', error);
      throw error;
    }
  });

  ipcMain.handle('delete-purchase', async (event, id, reason) => {
    try {
      return await dbManager.deletePurchase(id, reason);
    } catch (error) {
      console.error('Delete purchase error:', error);
      throw error;
    }
  });

  ipcMain.handle('create-missing-rent-transactions', async () => {
    try {
      return await dbManager.createMissingRentTransactions();
    } catch (error) {
      console.error('Create missing rent transactions error:', error);
      throw error;
    }
  });

  // Item operations
  ipcMain.handle('get-items', async () => {
    try {
      return await dbManager.getItems();
    } catch (error) {
      console.error('Get items error:', error);
      throw error;
    }
  });

  ipcMain.handle('add-item', async (event, itemData) => {
    try {
      return await dbManager.addItem(itemData);
    } catch (error) {
      console.error('Add item error:', error);
      throw error;
    }
  });

  ipcMain.handle('update-item', async (event, id, updates) => {
    try {
      return await dbManager.updateItem(id, updates);
    } catch (error) {
      console.error('Update item error:', error);
      throw error;
    }
  });

  ipcMain.handle('get-offloads', async () => {
    try {
      return await dbManager.getOffloads();
    } catch (error) {
      console.error('Get offloads error:', error);
      throw error;
    }
  });

  ipcMain.handle('add-offload', async (event, data) => {
    try {
      return await dbManager.addOffload(data);
    } catch (error) {
      console.error('Add offload error:', error);
      throw error;
    }
  });

  ipcMain.handle('get-warehouse-stock-from-lots', async (event, warehouseName) => {
    try {
      return await dbManager.getWarehouseStockFromLots(warehouseName);
    } catch (error) {
      console.error('Get warehouse stock error:', error);
      throw error;
    }
  });

  // Category operations
  ipcMain.handle('get-categories', async () => {
    try {
      return await dbManager.getCategories();
    } catch (error) {
      console.error('Get categories error:', error);
      throw error;
    }
  });

  // Cashbook – dynamic categories (Income, Transfer In/Out, Adjustment)
  ipcMain.handle('get-cashbook-categories', async () => {
    try {
      return await dbManager.getCashbookCategories();
    } catch (error) {
      console.error('Get cashbook categories error:', error);
      throw error;
    }
  });

  // Payables/Receivables operations
  ipcMain.handle('get-payables-receivables', async () => {
    try {
      return await dbManager.getPayablesReceivables();
    } catch (error) {
      console.error('Get payables receivables error:', error);
      throw error;
    }
  });

  ipcMain.handle('create-payable-receivable', async (event, data) => {
    try {
      const id = await dbManager.createPayableReceivable(data);
      return id;
    } catch (error) {
      console.error('Create payable/receivable error:', error);
      throw error;
    }
  });

  ipcMain.handle('update-payable-receivable', async (event, id, updates) => {
    try {
      return await dbManager.updatePayableReceivable(id, updates);
    } catch (error) {
      console.error('Update payable/receivable error:', error);
      throw error;
    }
  });

  ipcMain.handle('record-payment', async (event, paymentData) => {
    try {
      const id = await dbManager.recordPayment(paymentData);
      return id;
    } catch (error) {
      console.error('Record payment error:', error);
      throw error;
    }
  });

  // Company settings
  ipcMain.handle('storage-get-company-settings', async () => {
    try {
      return await dbManager.getCompanySettings();
    } catch (error) {
      console.error('Get company settings error:', error);
      throw error;
    }
  });

  ipcMain.handle('storage-update-company-settings', async (event, updates) => {
    try {
      return await dbManager.updateCompanySettings(updates);
    } catch (error) {
      console.error('Update company settings error:', error);
      throw error;
    }
  });

  // Balance operations
  ipcMain.handle('update-account-balance', async (event, accountType, accountId, amount, operation) => {
    try {
      return await dbManager.updateAccountBalance(accountType, accountId, amount, operation);
    } catch (error) {
      console.error('Update account balance error:', error);
      throw error;
    }
  });

  ipcMain.handle('get-cash-balance', async () => {
    try {
      return await dbManager.getCashBalance();
    } catch (error) {
      console.error('Get cash balance error:', error);
      throw error;
    }
  });

  ipcMain.handle('update-cash-balance', async (event, amount, operation) => {
    try {
      return await dbManager.updateCashBalance(amount, operation);
    } catch (error) {
      console.error('Update cash balance error:', error);
      throw error;
    }
  });

  ipcMain.handle('update-bank-account-balance', async (event, bankAccountId, amount, operation) => {
    try {
      return await dbManager.updateBankAccountBalance(bankAccountId, amount, operation);
    } catch (error) {
      console.error('Update bank account balance error:', error);
      throw error;
    }
  });

  // Customer/Supplier balance operations
  ipcMain.handle('update-customer-balance', async (event, id, newBalance, changeData) => {
    try {
      const customer = await dbManager.getCustomer(id);
      const previousBalance = customer ? (customer.current_balance || 0) : 0;
      await dbManager.updateAccountBalance('customer', id, newBalance, 'set');
      if (changeData && previousBalance !== newBalance) {
        await dbManager.recordBalanceChange({
          account_type: 'customer',
          account_id: id,
          transaction_type: changeData.transaction_type || 'adjustment',
          transaction_id: changeData.transaction_id || null,
          reference_no: changeData.reference_no || null,
          date: changeData.date || new Date().toISOString().split('T')[0],
          previous_balance: previousBalance,
          change_amount: Math.abs(newBalance - previousBalance),
          new_balance: newBalance,
          change_type: newBalance > previousBalance ? 'increase' : 'decrease',
          description: changeData.description || null,
          notes: changeData.notes || null
        });
      }
      return true;
    } catch (error) {
      console.error('Update customer balance error:', error);
      throw error;
    }
  });

  ipcMain.handle('update-supplier-balance', async (event, id, newBalance, changeData) => {
    try {
      const supplier = await dbManager.getSupplier(id);
      const previousBalance = supplier ? (supplier.current_balance || 0) : 0;
      await dbManager.updateAccountBalance('supplier', id, newBalance, 'set');
      if (changeData && previousBalance !== newBalance) {
        await dbManager.recordBalanceChange({
          account_type: 'supplier',
          account_id: id,
          transaction_type: changeData.transaction_type || 'adjustment',
          transaction_id: changeData.transaction_id || null,
          reference_no: changeData.reference_no || null,
          date: changeData.date || new Date().toISOString().split('T')[0],
          previous_balance: previousBalance,
          change_amount: Math.abs(newBalance - previousBalance),
          new_balance: newBalance,
          change_type: newBalance > previousBalance ? 'increase' : 'decrease',
          description: changeData.description || null,
          notes: changeData.notes || null
        });
      }
      return true;
    } catch (error) {
      console.error('Update supplier balance error:', error);
      throw error;
    }
  });

  // Sale operations
  ipcMain.handle('update-sale-status', async (event, saleId, status) => {
    try {
      return await dbManager.updateSaleStatus(saleId, status);
    } catch (error) {
      console.error('Update sale status error:', error);
      throw error;
    }
  });

  ipcMain.handle('process-sale-payment', async (event, saleId, paymentAmount) => {
    try {
      return await dbManager.processSalePayment(saleId, paymentAmount);
    } catch (error) {
      console.error('Process sale payment error:', error);
      throw error;
    }
  });

  // Stock management
  ipcMain.handle('storage-add-to-stock', async (event, stockData) => {
    try {
      return await dbManager.addToStock(stockData);
    } catch (error) {
      console.error('Add to stock error:', error);
      throw error;
    }
  });

  ipcMain.handle('storage-reduce-from-stock', async (event, stockData) => {
    try {
      return await dbManager.reduceFromStock(stockData);
    } catch (error) {
      console.error('Reduce from stock error:', error);
      throw error;
    }
  });

  // Dashboard and reporting
  ipcMain.handle('storage-get-dashboard-stats', async () => {
    try {
      return await dbManager.getDashboardStats();
    } catch (error) {
      console.error('Get dashboard stats error:', error);
      throw error;
    }
  });

  ipcMain.handle('storage-generate-reference', async (event, type) => {
    try {
      return await dbManager.generateReferenceNumber(type);
    } catch (error) {
      console.error('Generate reference error:', error);
      throw error;
    }
  });

  ipcMain.handle('get-dashboard-payables-receivables', async () => {
    try {
      return await dbManager.getDashboardPayablesReceivables();
    } catch (error) {
      console.error('Get dashboard payables/receivables error:', error);
      throw error;
    }
  });

  ipcMain.handle('get-payables-receivables-filtered', async (event, filters) => {
    try {
      return await dbManager.getPayablesReceivablesFiltered(filters);
    } catch (error) {
      console.error('Get filtered payables/receivables error:', error);
      throw error;
    }
  });

  ipcMain.handle('get-aging-analysis', async () => {
    try {
      return await dbManager.getAgingAnalysis();
    } catch (error) {
      console.error('Get aging analysis error:', error);
      throw error;
    }
  });

  ipcMain.handle('get-payment-history', async (event, payable_receivable_id) => {
    try {
      return await dbManager.getPaymentHistory(payable_receivable_id);
    } catch (error) {
      console.error('Get payment history error:', error);
      throw error;
    }
  });

  // Balance change history
  ipcMain.handle('record-balance-change', async (event, changeData) => {
    try {
      return await dbManager.recordBalanceChange(changeData);
    } catch (error) {
      console.error('Record balance change error:', error);
      throw error;
    }
  });

  ipcMain.handle('get-balance-change-history', async (event, account_type, account_id, start_date, end_date) => {
    try {
      return await dbManager.getBalanceChangeHistory(account_type, account_id, start_date, end_date);
    } catch (error) {
      console.error('Get balance change history error:', error);
      throw error;
    }
  });

  ipcMain.handle('get-balance-change-history-report', async (event, start_date, end_date, account_type) => {
    try {
      return await dbManager.getBalanceChangeHistoryReport(start_date, end_date, account_type);
    } catch (error) {
      console.error('Get balance change history report error:', error);
      throw error;
    }
  });

  // Utility operations
  ipcMain.handle('get-owner-total-balance', async () => {
    try {
      return await dbManager.getOwnerTotalBalance();
    } catch (error) {
      console.error('Get owner total balance error:', error);
      throw error;
    }
  });

  ipcMain.handle('fix-customer-types', async () => {
    try {
      return await dbManager.fixCustomerTypes();
    } catch (error) {
      console.error('Fix customer types error:', error);
      throw error;
    }
  });
}
