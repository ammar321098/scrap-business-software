const { contextBridge, ipcRenderer } = require('electron');

// Expose protected methods that allow the renderer process to use
// the ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld('electronAPI', {
  // Storage operations
  storageGetAll: (collection) => ipcRenderer.invoke('storage-get-all', collection),
  storageGet: (collection, id) => ipcRenderer.invoke('storage-get', collection, id),
  storageCreate: (collection, item) => ipcRenderer.invoke('storage-create', collection, item),
  storageUpdate: (collection, id, updates) => ipcRenderer.invoke('storage-update', collection, id, updates),
  storageDelete: (collection, id) => ipcRenderer.invoke('storage-delete', collection, id),
  storageQuery: (collection, filter) => ipcRenderer.invoke('storage-query', collection, filter),
  
  // Customer operations
  getCustomers: () => ipcRenderer.invoke('get-customers'),
  getCustomer: (id) => ipcRenderer.invoke('get-customer', id),
  addCustomer: (customerData) => ipcRenderer.invoke('add-customer', customerData),
  updateCustomer: (id, customerData) => ipcRenderer.invoke('update-customer', id, customerData),
  deleteCustomer: (id) => ipcRenderer.invoke('delete-customer', id),
  
  // Supplier operations
  getSuppliers: () => ipcRenderer.invoke('get-suppliers'),
  getSupplier: (id) => ipcRenderer.invoke('get-supplier', id),
  addSupplier: (supplierData) => ipcRenderer.invoke('add-supplier', supplierData),
  updateSupplier: (id, supplierData) => ipcRenderer.invoke('update-supplier', id, supplierData),
  deleteSupplier: (id) => ipcRenderer.invoke('delete-supplier', id),

  // Sales operations
  getSales: () => ipcRenderer.invoke('get-sales'),
  getSale: (id) => ipcRenderer.invoke('get-sale', id),
  addSale: (saleData) => ipcRenderer.invoke('add-sale', saleData),
  updateSale: (id, saleData) => ipcRenderer.invoke('update-sale', id, saleData),
  deleteSale: (id) => ipcRenderer.invoke('delete-sale', id),

  // Purchase operations
  getPurchases: () => ipcRenderer.invoke('get-purchases'),
  getPurchase: (id) => ipcRenderer.invoke('get-purchase', id),
  addPurchase: (purchaseData) => ipcRenderer.invoke('add-purchase', purchaseData),
  updatePurchase: (id, purchaseData) => ipcRenderer.invoke('update-purchase', id, purchaseData),
  deletePurchase: (id) => ipcRenderer.invoke('delete-purchase', id),

  // Trade operations
  getTrades: () => ipcRenderer.invoke('get-trades'),
  getTrade: (id) => ipcRenderer.invoke('get-trade', id),
  addTrade: (tradeData) => ipcRenderer.invoke('add-trade', tradeData),
  deleteTrade: (id) => ipcRenderer.invoke('delete-trade', id),

  // Item operations
  getItems: () => ipcRenderer.invoke('get-items'),
  addItem: (itemData) => ipcRenderer.invoke('add-item', itemData),
  updateItem: (id, updates) => ipcRenderer.invoke('update-item', id, updates),
  getOffloads: () => ipcRenderer.invoke('get-offloads'),
  addOffload: (data) => ipcRenderer.invoke('add-offload', data),
  getWarehouseStockFromLots: (warehouseName) => ipcRenderer.invoke('get-warehouse-stock-from-lots', warehouseName),

  // Employee operations
  getEmployees: () => ipcRenderer.invoke('get-employees'),
  getEmployee: (id) => ipcRenderer.invoke('get-employee', id),
  addEmployee: (employeeData) => ipcRenderer.invoke('add-employee', employeeData),
  updateEmployee: (id, employeeData) => ipcRenderer.invoke('update-employee', id, employeeData),
  deleteEmployee: (id) => ipcRenderer.invoke('delete-employee', id),

  // Salary Increment operations
  addSalaryIncrement: (incrementData) => ipcRenderer.invoke('add-salary-increment', incrementData),
  getSalaryIncrements: (employeeId) => ipcRenderer.invoke('get-salary-increments', employeeId),
  getSalaryIncrement: (id) => ipcRenderer.invoke('get-salary-increment', id),
  deleteSalaryIncrement: (id) => ipcRenderer.invoke('delete-salary-increment', id),

  // Vehicle operations
  getVehicles: () => ipcRenderer.invoke('get-vehicles'),
  getVehicle: (id) => ipcRenderer.invoke('get-vehicle', id),
  addVehicle: (vehicleData) => ipcRenderer.invoke('add-vehicle', vehicleData),
  updateVehicle: (id, vehicleData) => ipcRenderer.invoke('update-vehicle', id, vehicleData),
  deleteVehicle: (id) => ipcRenderer.invoke('delete-vehicle', id),

  // Bank Account operations
  getBankAccounts: () => ipcRenderer.invoke('get-bank-accounts'),
  getBankAccount: (id) => ipcRenderer.invoke('get-bank-account', id),
  addBankAccount: (bankAccountData) => ipcRenderer.invoke('add-bank-account', bankAccountData),
  updateBankAccount: (id, bankAccountData) => ipcRenderer.invoke('update-bank-account', id, bankAccountData),
  deleteBankAccount: (id) => ipcRenderer.invoke('delete-bank-account', id),
  
  // Bank and Cash Balance Management
  getCashBalance: () => ipcRenderer.invoke('get-cash-balance'),
  updateCashBalance: (amount, operation) => ipcRenderer.invoke('update-cash-balance', amount, operation),
  updateBankAccountBalance: (bankAccountId, amount, operation) => ipcRenderer.invoke('update-bank-account-balance', bankAccountId, amount, operation),

  // Transaction operations
  getTransactions: () => ipcRenderer.invoke('get-transactions'),
  getTransaction: (id) => ipcRenderer.invoke('get-transaction', id),
  addTransaction: (transactionData) => ipcRenderer.invoke('add-transaction', transactionData),
  updateTransaction: (id, transactionData) => ipcRenderer.invoke('update-transaction', id, transactionData),
  deleteTransaction: (id) => ipcRenderer.invoke('delete-transaction', id),
  getPayablesReceivables: () => ipcRenderer.invoke('get-payables-receivables'),
  updateAccountBalance: (accountType, accountId, amount, operation) => ipcRenderer.invoke('update-account-balance', accountType, accountId, amount, operation),
  
  // Payables and Receivables operations
  createPayableReceivable: (data) => ipcRenderer.invoke('create-payable-receivable', data),
  updatePayableReceivable: (id, updates) => ipcRenderer.invoke('update-payable-receivable', id, updates),
  recordPayment: (paymentData) => ipcRenderer.invoke('record-payment', paymentData),
  
  // Category operations
  getCategories: () => ipcRenderer.invoke('get-categories'),
  getCashbookCategories: () => ipcRenderer.invoke('get-cashbook-categories'),

  // Company settings
  storageGetCompanySettings: () => ipcRenderer.invoke('storage-get-company-settings'),
  storageUpdateCompanySettings: (updates) => ipcRenderer.invoke('storage-update-company-settings', updates),
  
  // Customer/Supplier balance operations
  updateCustomerBalance: (id, newBalance, changeData) => ipcRenderer.invoke('update-customer-balance', id, newBalance, changeData),
  updateSupplierBalance: (id, newBalance, changeData) => ipcRenderer.invoke('update-supplier-balance', id, newBalance, changeData),
  
  // Sale operations
  updateSaleStatus: (saleId, status) => ipcRenderer.invoke('update-sale-status', saleId, status),
  processSalePayment: (saleId, paymentAmount) => ipcRenderer.invoke('process-sale-payment', saleId, paymentAmount),
  
  // Stock management
  addToStock: (stockData) => ipcRenderer.invoke('storage-add-to-stock', stockData),
  reduceFromStock: (stockData) => ipcRenderer.invoke('storage-reduce-from-stock', stockData),
  
  // Dashboard and reporting
  storageGetDashboardStats: () => ipcRenderer.invoke('storage-get-dashboard-stats'),
  storageGenerateReference: (type) => ipcRenderer.invoke('storage-generate-reference', type),
  getDashboardPayablesReceivables: () => ipcRenderer.invoke('get-dashboard-payables-receivables'),
  getPayablesReceivablesFiltered: (filters) => ipcRenderer.invoke('get-payables-receivables-filtered', filters),
  getAgingAnalysis: () => ipcRenderer.invoke('get-aging-analysis'),
  getPaymentHistory: (payable_receivable_id) => ipcRenderer.invoke('get-payment-history', payable_receivable_id),
  
  // Balance change history
  recordBalanceChange: (changeData) => ipcRenderer.invoke('record-balance-change', changeData),
  getBalanceChangeHistory: (account_type, account_id, start_date, end_date) => ipcRenderer.invoke('get-balance-change-history', account_type, account_id, start_date, end_date),
  getBalanceChangeHistoryReport: (start_date, end_date, account_type) => ipcRenderer.invoke('get-balance-change-history-report', start_date, end_date, account_type),
  
  // Utility operations
  getOwnerTotalBalance: () => ipcRenderer.invoke('get-owner-total-balance'),
  fixCustomerTypes: () => ipcRenderer.invoke('fix-customer-types'),
  createMissingRentTransactions: () => ipcRenderer.invoke('create-missing-rent-transactions'),
});
