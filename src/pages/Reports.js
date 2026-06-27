import React, { useState, useEffect } from 'react';
import { formatCurrency } from '../utils/currency';
import { PrintButton, ExportButton, exportToCSV, printData } from '../components/ActionButtons';
import withConfirmDialog from '../components/withConfirmDialog';
import AccountBalanceCalculator from '../utils/accountBalanceCalculator';
import { 
  ChartBarIcon, 
  DocumentTextIcon, 
  CalendarIcon, 
  CurrencyDollarIcon, 
  ArrowTrendingUpIcon, 
  ArrowTrendingDownIcon
} from '@heroicons/react/24/outline';

// Import report components
import OverviewReport from './Reports/OverviewReport';
import SalesReport from './Reports/SalesReport';
import PurchasesReport from './Reports/PurchasesReport';
import ExpensesReport from './Reports/ExpensesReport';
import CashFlowReport from './Reports/CashFlowReport';
import InventoryReport from './Reports/InventoryReport';
import AccountStatementReport from './Reports/AccountStatementReport';
import PayablesReceivablesReport from './Reports/PayablesReceivablesReport';

const Reports = ({ confirmDialog }) => {
  const [loading, setLoading] = useState(true);
  const [selectedReport, setSelectedReport] = useState('overview');
  const [dateRange, setDateRange] = useState({ start: '', end: '' });
  const [reportData, setReportData] = useState({});
  const [customers, setCustomers] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [sales, setSales] = useState([]);
  const [purchases, setPurchases] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [cashMovements, setCashMovements] = useState([]); // transactions (for Cash Flow)
  const [cashbookEntries, setCashbookEntries] = useState([]); // cash_movements from Cashbook module
  const [stockItems, setStockItems] = useState([]);
  const [prEntries, setPrEntries] = useState([]);

  const reportTypes = [
    { id: 'overview', name: 'Financial Overview', icon: ChartBarIcon },
    { id: 'sales', name: 'Sales Report', icon: ArrowTrendingUpIcon },
    { id: 'purchases', name: 'Purchase Report', icon: ArrowTrendingDownIcon },
    { id: 'expenses', name: 'Expense Report', icon: DocumentTextIcon },
    { id: 'cashflow', name: 'Cash Flow Report', icon: CurrencyDollarIcon },
    { id: 'inventory', name: 'Inventory Report', icon: DocumentTextIcon },
    { id: 'account-statement', name: 'Account Statement', icon: DocumentTextIcon },
    { id: 'payables-receivables', name: 'Payables & Receivables', icon: ChartBarIcon }
  ];

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    if (dateRange.start && dateRange.end) {
      generateReport();
    }
  }, [selectedReport, dateRange]);

  const loadData = async () => {
    try {
      if (window.electronAPI) {
        let customersData = [], suppliersData = [], employeesData = [], vehiclesData = [], salesData = [], purchasesData = [], expensesData = [], transactionsData = [], stockData = [];
        
        try {
          customersData = await window.electronAPI.getCustomers();
        } catch (error) {
          console.error('Error loading customers for reports:', error);
          customersData = [];
        }
        
        try {
          suppliersData = await window.electronAPI.getSuppliers();
        } catch (error) {
          console.error('Error loading suppliers for reports:', error);
          suppliersData = [];
        }
        
        try {
          employeesData = await window.electronAPI.getEmployees();
        } catch (error) {
          console.error('Error loading employees for reports:', error);
          employeesData = [];
        }
        
        try {
          vehiclesData = await window.electronAPI.getVehicles();
        } catch (error) {
          console.error('Error loading vehicles for reports:', error);
          vehiclesData = [];
        }
        
        try {
          salesData = await window.electronAPI.getSales();
        } catch (error) {
          console.error('Error loading sales for reports:', error);
          salesData = [];
        }
        
        try {
          purchasesData = await window.electronAPI.getPurchases();
        } catch (error) {
          console.error('Error loading purchases for reports:', error);
          purchasesData = [];
        }
        
        try {
          expensesData = await window.electronAPI.storageGetAll('expenses');
        } catch (error) {
          console.error('Error loading expenses for reports:', error);
          expensesData = [];
        }
        
        try {
          transactionsData = await window.electronAPI.getTransactions();
        } catch (error) {
          console.error('Error loading transactions for reports:', error);
          transactionsData = [];
        }
        
        try {
          stockData = await window.electronAPI.storageGetAll('scrap_items');
        } catch (error) {
          console.error('Error loading stock items for reports:', error);
          stockData = [];
        }

        let cashbookData = [];
        try {
          cashbookData = await window.electronAPI.storageGetAll('cash_movements') || [];
        } catch (error) {
          console.error('Error loading cashbook entries for reports:', error);
          cashbookData = [];
        }
        
        let prEntriesData = [];
        try {
          // Load PR entries for accurate balance calculations
          prEntriesData = await window.electronAPI.storageGetAll('payables_receivables') || [];
        } catch (error) {
          console.error('Error loading PR entries for reports:', error);
          prEntriesData = [];
        }
        
        setCustomers(customersData);
        setSuppliers(suppliersData);
        setEmployees(employeesData);
        setVehicles(vehiclesData);
        setSales(salesData);
        setPurchases(purchasesData);
        setExpenses(expensesData);
        setCashMovements(transactionsData);
        setCashbookEntries(cashbookData);
        setStockItems(stockData);
        setPrEntries(prEntriesData);
      } else {
        console.error('Electron API not available');
        confirmDialog.confirmAction({
          title: 'API Error',
          message: 'Unable to connect to the application backend. Please restart the application.',
          type: 'danger',
          confirmText: 'OK',
          onConfirm: () => {}
        });
      }
      setLoading(false);
    } catch (error) {
      console.error('Error loading data:', error);
      confirmDialog.confirmAction({
        title: 'Load Failed',
        message: `Error loading report data: ${error.message || 'Unknown error occurred'}`,
        type: 'danger',
        confirmText: 'OK',
        onConfirm: () => {}
      });
      setLoading(false);
    }
  };

  const generateReport = () => {
    if (!dateRange.start || !dateRange.end) {
      confirmDialog.confirmAction({
        title: 'Date Range Required',
        message: 'Please select both start and end dates to generate a report.',
        type: 'warning',
        confirmText: 'OK',
        onConfirm: () => {}
      });
      return;
    }

    const startDate = new Date(dateRange.start);
    const endDate = new Date(dateRange.end);

    if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
      confirmDialog.confirmAction({
        title: 'Invalid Dates',
        message: 'Please enter valid dates in the format YYYY-MM-DD.',
        type: 'danger',
        confirmText: 'OK',
        onConfirm: () => {}
      });
      return;
    }

    if (startDate > endDate) {
      confirmDialog.confirmAction({
        title: 'Invalid Date Range',
        message: 'Start date cannot be later than end date.',
        type: 'danger',
        confirmText: 'OK',
        onConfirm: () => {}
      });
      return;
    }

    // Filter data by date range
    const filteredSales = sales.filter(sale => {
      const saleDate = new Date(sale.date);
      return saleDate >= startDate && saleDate <= endDate;
    });

    const filteredPurchases = purchases.filter(purchase => {
      const purchaseDate = new Date(purchase.date);
      return purchaseDate >= startDate && purchaseDate <= endDate;
    });

    const filteredExpenses = expenses.filter(expense => {
      const expenseDate = expense.date ? new Date(expense.date) : (expense.created_at ? new Date(expense.created_at) : null);
      if (!expenseDate) return false;
      return expenseDate >= startDate && expenseDate <= endDate;
    });

    const filteredMovements = cashMovements.filter(movement => {
      const movementDate = movement.date ? new Date(movement.date) : (movement.created_at ? new Date(movement.created_at) : null);
      if (!movementDate) return false;
      return movementDate >= startDate && movementDate <= endDate;
    });

    // Cashbook entries (cash_movements) in date range – map to same shape as transactions for Cash Flow report
    const filteredCashbook = (cashbookEntries || []).filter(m => {
      const d = m.date ? new Date(m.date) : (m.created_at ? new Date(m.created_at) : null);
      if (!d) return false;
      return d >= startDate && d <= endDate;
    });
    const mappedCashbook = filteredCashbook.map(m => {
      const amt = parseFloat(m.amount) || 0;
      const isIn = m.type === 'Income' || m.type === 'Transfer In';
      const isOut = m.type === 'Expense' || m.type === 'Transfer Out';
      return {
        id: 'cb-' + m.id,
        date: m.date || m.created_at,
        created_at: m.created_at,
        type: isIn ? 'receipt' : isOut ? 'payment' : 'expense',
        amount: amt,
        total_amount: amt,
        description: m.description || `${m.type}: ${m.category || ''}`,
        reference: m.reference || '',
        notes: m.notes || '',
        payment_method: m.paymentMethod || m.payment_method,
        _fromCashbook: true
      };
    });
    const allMovementsForCashFlow = [...mappedCashbook, ...filteredMovements];

    // Calculate totals
    const totalSales = filteredSales.reduce((sum, sale) => sum + (sale.totalAmount || 0), 0);
    const totalPurchases = filteredPurchases.reduce((sum, purchase) => sum + (purchase.totalAmount || 0), 0);
    const totalExpenses = filteredExpenses.reduce((sum, expense) => {
      const amount = typeof expense.amount === 'string' ? parseFloat(expense.amount) : (expense.amount || 0);
      return sum + (isNaN(amount) ? 0 : amount);
    }, 0);
    
    const totalIncome = allMovementsForCashFlow
      .filter(m => m.type === 'receipt' || m.type === 'receivable' || (m.type === 'add_balance' && (m.to_account_type === 'cash' || m.to_account_type === 'bank')))
      .reduce((sum, m) => {
        const amount = typeof m.amount === 'string' ? parseFloat(m.amount) : (m.amount || m.total_amount || 0);
        return sum + (isNaN(amount) ? 0 : amount);
      }, 0);
    
    const totalExpenseMovements = allMovementsForCashFlow
      .filter(m => m.type === 'payment' || m.type === 'payable' || m.type === 'expense')
      .reduce((sum, m) => {
        const amount = typeof m.amount === 'string' ? parseFloat(m.amount) : (m.amount || m.total_amount || 0);
        return sum + (isNaN(amount) ? 0 : amount);
      }, 0);

    // Cash from sales: only sales that were paid (cash sales or credit sales that were paid)
    const cashFromSales = filteredSales
      .filter(sale => {
        // Include cash sales (no customerId means cash sale) or paid credit sales
        return (!sale.customerId) || sale.paymentStatus === 'paid' || sale.status === 'completed';
      })
      .reduce((sum, sale) => sum + (parseFloat(sale.totalAmount) || 0), 0);

    // Cash from purchases: only purchases that were paid immediately (have bank_account_id or marked as paid)
    const cashFromPurchases = filteredPurchases
      .filter(purchase => {
        // Include immediate payments (bank_account_id present) or marked as paid
        return purchase.bank_account_id || purchase.paymentStatus === 'paid' || purchase.status === 'completed';
      })
      .reduce((sum, purchase) => sum + (parseFloat(purchase.totalAmount) || 0), 0);

    const cashFromExpenses = filteredExpenses
      .filter(expense => expense.status === 'paid' || expense.status === 'partial')
      .reduce((sum, expense) => {
        const amount = typeof expense.amount === 'string' ? parseFloat(expense.amount) : (expense.amount || 0);
        return sum + (isNaN(amount) ? 0 : amount);
      }, 0);

    const netProfit = totalSales - totalPurchases - totalExpenses;
    const grossProfit = totalSales - totalPurchases;
    const profitMargin = totalSales > 0 ? (netProfit / totalSales) * 100 : 0;

    // Calculate payables and receivables from PR entries (standard accounting approach)
    // This ensures accuracy and matches the actual outstanding amounts
    // Note: These show ALL outstanding balances (not filtered by date range)
    // Date range is for sales/purchases/expenses, but payables/receivables are current balances
    const dataForCalculation = {
      payables_receivables: prEntries || []
    };
    
    // Calculate totals from PR entries - this is the single source of truth
    const totalReceivables = Math.round(AccountBalanceCalculator.getTotalReceivables(dataForCalculation) || 0);
    const totalPayables = Math.round(AccountBalanceCalculator.getTotalPayables(dataForCalculation) || 0);

    // Calculate receivables and payables from customers and suppliers (matching Ledger logic)
    const customerReceivables = customers
      .filter(customer => {
        const balance = customer.current_balance || customer.currentBalance || 0;
        return balance > 0;
      })
      .reduce((sum, customer) => {
        const balance = customer.current_balance || customer.currentBalance || 0;
        return sum + balance;
      }, 0);
    
    const supplierReceivables = suppliers
      .filter(supplier => {
        const balance = supplier.current_balance || supplier.currentBalance || 0;
        return balance < 0;
      })
      .reduce((sum, supplier) => {
        const balance = supplier.current_balance || supplier.currentBalance || 0;
        return sum + Math.abs(balance);
      }, 0);
    
    const receivables = customerReceivables + supplierReceivables;
    
    const supplierPayables = suppliers
      .filter(supplier => {
        const balance = supplier.current_balance || supplier.currentBalance || 0;
        return balance > 0;
      })
      .reduce((sum, supplier) => {
        const balance = supplier.current_balance || supplier.currentBalance || 0;
        return sum + balance;
      }, 0);
    
    const customerPayables = customers
      .filter(customer => {
        const balance = customer.current_balance || customer.currentBalance || 0;
        return balance < 0;
      })
      .reduce((sum, customer) => {
        const balance = customer.current_balance || customer.currentBalance || 0;
        return sum + Math.abs(balance);
      }, 0);
    
    const payables = supplierPayables + customerPayables;

    // Generate ledger entries to calculate assets and liabilities
    const bankAccountsForReport = []; // Reports may not load bank accounts; use empty for name resolution
    const generateLedgerEntries = (sales, purchases, transactions, expenses, custs = [], sups = [], banks = [], emps = []) => {
      const entries = [];
      let entryId = 1;
      const resolveAccountName = (accountType, accountId) => {
        if (!accountType || accountId == null) return null;
        if (accountType === 'customer') { const c = custs.find(x => (x.id || x.customer_id) == accountId); return c?.name || c?.customer_name || 'Customer'; }
        if (accountType === 'supplier') { const s = sups.find(x => (x.id || x.supplier_id) == accountId); return s?.name || s?.supplier_name || 'Supplier'; }
        if (accountType === 'bank') { const b = banks.find(x => (x.id || x.account_id) == accountId); return b?.name || b?.account_name || 'Bank'; }
        if (accountType === 'cash') return 'Cash';
        if (accountType === 'employee') { const e = emps.find(x => (x.id || x.employee_id) == accountId); return e?.name || e?.employee_name || 'Employee'; }
        return accountType || 'Account';
      };

      sales.forEach(sale => {
        if (sale.id && sale.totalAmount && sale.totalAmount > 0) {
          entries.push({
            id: entryId++,
            date: sale.date || sale.created_at?.split('T')[0] || new Date().toISOString().split('T')[0],
            reference: `SALE-${sale.id}`,
            description: `Sale to ${sale.customerName || 'Customer'}`,
            category: 'Revenue',
            type: 'credit',
            amount: sale.totalAmount,
            customerId: sale.customerId,
            supplierId: null,
            notes: `Sale of ${sale.items?.map(item => `${item.weight}kg ${item.itemName}`).join(', ') || 'items'}`,
            status: 'completed',
            created_at: sale.created_at || new Date().toISOString(),
            source: 'sale',
            sourceId: sale.id
          });
        }
      });

      purchases.forEach(purchase => {
        if (purchase.id && purchase.totalAmount && purchase.totalAmount > 0) {
          entries.push({
            id: entryId++,
            date: purchase.date || purchase.created_at?.split('T')[0] || new Date().toISOString().split('T')[0],
            reference: `PUR-${purchase.id}`,
            description: `Purchase from ${purchase.supplierName || 'Supplier'}`,
            category: 'Inventory',
            type: 'debit',
            amount: purchase.totalAmount,
            customerId: null,
            supplierId: purchase.supplierId,
            notes: `Purchase of ${purchase.items?.map(item => `${item.weight}kg ${item.itemName}`).join(', ') || 'items'}`,
            status: 'completed',
            created_at: purchase.created_at || new Date().toISOString(),
            source: 'purchase',
            sourceId: purchase.id
          });
        }
      });

      transactions.forEach(transaction => {
        const amt = parseFloat(transaction.amount || transaction.total_amount || 0);
        if (!transaction.id || amt <= 0) return;
        const txnDate = transaction.date || transaction.created_at?.split('T')[0] || new Date().toISOString().split('T')[0];
        const toName = transaction.to_account_name || resolveAccountName(transaction.to_account_type, transaction.to_account_id);
        const fromName = transaction.from_account_name || resolveAccountName(transaction.from_account_type, transaction.from_account_id);
        const isPayment = transaction.type === 'payment'; const isReceipt = transaction.type === 'receipt';
        const isPayable = transaction.type === 'payable'; const isReceivable = transaction.type === 'receivable';
        const isExpense = transaction.type === 'expense'; const isAddBalance = transaction.type === 'add_balance';
        if (isExpense && transaction.source === 'expense' && transaction.sourceId) {
          const cat = transaction.from_account_type === 'cash' ? 'Cash' : (transaction.from_account_type === 'bank' ? 'Bank' : 'Cash');
          entries.push({ id: entryId++, date: txnDate, reference: `TXN-${transaction.id}`, description: transaction.description || 'Payment for expense', category: cat, type: 'credit', amount: amt, customerId: null, supplierId: null, notes: transaction.notes, status: 'completed', created_at: transaction.created_at, source: 'transaction', sourceId: transaction.id });
        } else if ((isPayment || isPayable) && (transaction.to_account_type || toName)) {
          const cat = (transaction.from_account_type || '') === 'cash' ? 'Cash' : ((transaction.from_account_type || '') === 'bank' ? 'Bank' : 'Cash');
          entries.push({ id: entryId++, date: txnDate, reference: `TXN-${transaction.id}`, description: toName ? `Payment to ${toName}` : transaction.description, category: cat, type: 'credit', amount: amt, customerId: null, supplierId: null, notes: transaction.description, status: 'completed', created_at: transaction.created_at, source: 'transaction', sourceId: transaction.id });
        } else if ((isReceipt || isReceivable) && (transaction.from_account_type || fromName)) {
          const cat = (transaction.to_account_type || '') === 'cash' ? 'Cash' : ((transaction.to_account_type || '') === 'bank' ? 'Bank' : 'Cash');
          entries.push({ id: entryId++, date: txnDate, reference: `TXN-${transaction.id}`, description: fromName ? `Receipt from ${fromName}` : transaction.description, category: cat, type: 'debit', amount: amt, customerId: null, supplierId: null, notes: transaction.description, status: 'completed', created_at: transaction.created_at, source: 'transaction', sourceId: transaction.id });
        } else if (isAddBalance && transaction.to_account_type) {
          const cat = transaction.to_account_type === 'cash' ? 'Cash' : (transaction.to_account_type === 'bank' ? 'Bank' : 'Cash');
          entries.push({ id: entryId++, date: txnDate, reference: `TXN-${transaction.id}`, description: toName ? `Add balance to ${toName}` : transaction.description, category: cat, type: 'debit', amount: amt, customerId: null, supplierId: null, notes: transaction.description, status: 'completed', created_at: transaction.created_at, source: 'transaction', sourceId: transaction.id });
        } else {
          entries.push({ id: entryId++, date: txnDate, reference: `TXN-${transaction.id}`, description: transaction.description || 'Transaction', category: 'Cash', type: (transaction.from_account_type === 'cash' || transaction.from_account_type === 'bank') ? 'credit' : 'debit', amount: amt, customerId: null, supplierId: null, notes: transaction.notes, status: 'completed', created_at: transaction.created_at, source: 'transaction', sourceId: transaction.id });
        }
      });

      const expenseTransactions = new Map();
      transactions.forEach(txn => {
        if (txn.type === 'expense' && txn.source === 'expense' && txn.sourceId) {
          if (!expenseTransactions.has(txn.sourceId)) {
            expenseTransactions.set(txn.sourceId, []);
          }
          expenseTransactions.get(txn.sourceId).push(txn);
        }
      });

      expenses.forEach(expense => {
        if (expense.id && expense.amount && expense.amount > 0) {
          const expenseStatus = expense.status || 'pending';
          const isPaid = expenseStatus === 'paid' || expenseStatus === 'partial';
          
          if (!isPaid) {
            return;
          }

          entries.push({
            id: entryId++,
            date: expense.date || expense.created_at?.split('T')[0] || new Date().toISOString().split('T')[0],
            reference: `EXP-${expense.id}`,
            description: expense.title || 'Business Expense',
            category: 'Expenses',
            type: 'debit',
            amount: expense.amount,
            customerId: null,
            supplierId: null,
            notes: expense.notes || `Expense: ${expense.description || ''}`,
            status: expenseStatus,
            created_at: expense.created_at || new Date().toISOString(),
            source: 'expense',
            sourceId: expense.id
          });

          const relatedTransactions = expenseTransactions.get(expense.id);
          
          if (!relatedTransactions || relatedTransactions.length === 0) {
            const accountCategory = expense.paymentAccountId === 'cash' ? 'Cash' : 
                                   expense.paymentAccountId ? 'Bank' : 'Cash';
            
            entries.push({
              id: entryId++,
              date: expense.date || expense.created_at?.split('T')[0] || new Date().toISOString().split('T')[0],
              reference: `EXP-PAY-${expense.id}`,
              description: `${accountCategory} payment for ${expense.title || 'expense'}`,
              category: accountCategory,
              type: 'credit',
              amount: expense.amount,
              customerId: null,
              supplierId: null,
              notes: `Payment method: ${expense.paymentMethod || 'Cash'}`,
              status: expenseStatus,
              created_at: expense.created_at || new Date().toISOString(),
              source: 'expense',
              sourceId: expense.id
            });
          }
        }
      });

      return entries.filter(entry => entry.source && entry.sourceId);
    };

    // Generate all ledger entries (not filtered by date range for assets/liabilities)
    const allLedgerEntries = generateLedgerEntries(sales, purchases, cashMovements, expenses, customers, suppliers, bankAccountsForReport, employees);

    // Calculate Cash/Bank balance from ledger entries
    const cashBankDebits = allLedgerEntries.filter(entry => 
      ['Cash', 'Bank'].includes(entry.category) && entry.type === 'debit'
    ).reduce((sum, entry) => sum + entry.amount, 0);
    
    const cashBankCredits = allLedgerEntries.filter(entry => 
      ['Cash', 'Bank'].includes(entry.category) && entry.type === 'credit'
    ).reduce((sum, entry) => sum + entry.amount, 0);
    
    const cashBank = cashBankDebits - cashBankCredits;
    
    // Calculate Inventory balance from ledger entries
    const inventoryDebits = allLedgerEntries.filter(entry => 
      entry.category === 'Inventory' && entry.type === 'debit'
    ).reduce((sum, entry) => sum + entry.amount, 0);
    
    const inventoryCredits = allLedgerEntries.filter(entry => 
      entry.category === 'Inventory' && entry.type === 'credit'
    ).reduce((sum, entry) => sum + entry.amount, 0);
    
    const inventory = inventoryDebits - inventoryCredits;
    
    // Calculate assets
    const totalAssets = cashBank + receivables + inventory;
    
    // Calculate Loans & Credit Cards from ledger entries
    const liabilitiesCredits = allLedgerEntries.filter(entry => 
      ['Loans', 'Credit Cards'].includes(entry.category) && entry.type === 'credit'
    ).reduce((sum, entry) => sum + entry.amount, 0);
    
    const liabilitiesDebits = allLedgerEntries.filter(entry => 
      ['Loans', 'Credit Cards'].includes(entry.category) && entry.type === 'debit'
    ).reduce((sum, entry) => sum + entry.amount, 0);
    
    const loansCreditCards = liabilitiesCredits - liabilitiesDebits;
    const totalLiabilities = loansCreditCards + payables;
    
    // Calculate revenue and expenses from ledger entries (for the period)
    const revenue = filteredSales.reduce((sum, sale) => sum + (sale.totalAmount || 0), 0);
    const expensesTotal = filteredExpenses.reduce((sum, expense) => {
      const amount = typeof expense.amount === 'string' ? parseFloat(expense.amount) : (expense.amount || 0);
      return sum + (isNaN(amount) ? 0 : amount);
    }, 0);
    
    const profit = revenue - expensesTotal;
    const equity = totalAssets - totalLiabilities + profit;

    // Calculate cash flow: totalIncome/totalExpenseMovements already include Cashbook (from allMovementsForCashFlow)
    const totalCashIn = cashFromSales + totalIncome;
    const totalCashOut = cashFromPurchases + cashFromExpenses + totalExpenseMovements;
    const netCashFlow = totalCashIn - totalCashOut;
    
    // Calculate income for financial overview
    // Sales Revenue = All sales in the period (accrual basis - revenue when sale occurs)
    // Other Income = Receipts from transactions (may include payments for credit sales)
    // For proper financial reporting:
    // - Sales Revenue should be totalSales (all sales regardless of payment status)
    // - Other Income should ideally exclude payments for credit sales, but we'll show totalIncome
    // - Total Income = Sales Revenue (this is the primary income source)
    // Note: In a proper accounting system, Other Income would be separate from sales receipts
    const otherIncome = totalIncome; // All receipts (may include payments for credit sales)
    // Total Income for P&L purposes should be Sales Revenue (accrual basis)
    // But we'll also show cash received for cash flow purposes
    const totalIncomeAmount = totalSales; // Sales Revenue is the primary income

    setReportData({
      totalSales,
      totalPurchases,
      totalExpenses,
      totalIncome,
      totalExpenseMovements,
      cashFromSales,
      cashFromPurchases,
      cashFromExpenses,
      totalCashIn,
      totalCashOut,
      netCashFlow,
      netProfit,
      grossProfit,
      profitMargin,
      totalReceivables: receivables,
      totalPayables: payables,
      totalIncomeAmount, // Total income (Sales + Other Income)
      otherIncome, // Other income (non-sale receipts)
      filteredSales,
      filteredPurchases,
      filteredExpenses,
      filteredMovements: allMovementsForCashFlow,
      // Financial position data
      totalAssets,
      totalLiabilities,
      cashBank,
      inventory,
      loansCreditCards,
      equity,
      profit
    });
  };

  const exportReport = (format) => {
    try {
      if (!reportData || Object.keys(reportData).length === 0) {
        confirmDialog.confirmAction({
          title: 'No Data',
          message: 'No report data available to export. Please generate a report first.',
          type: 'warning',
          confirmText: 'OK',
          onConfirm: () => {}
        });
        return;
      }

      let exportData = [];
      let filename = '';

      switch (selectedReport) {
        case 'overview':
          exportData = [
            { Metric: 'Total Sales', Amount: reportData.totalSales || 0 },
            { Metric: 'Total Purchases', Amount: reportData.totalPurchases || 0 },
            { Metric: 'Total Expenses', Amount: reportData.totalExpenses || 0 },
            { Metric: 'Net Profit', Amount: reportData.netProfit || 0 },
            { Metric: 'Profit Margin (%)', Amount: Math.round(reportData.profitMargin || 0) },
            { Metric: 'Total Receivables', Amount: reportData.totalReceivables || 0 },
            { Metric: 'Total Payables', Amount: reportData.totalPayables || 0 },
            { Metric: 'Net Cash Flow', Amount: reportData.netCashFlow || 0 }
          ];
          filename = 'financial-overview-report';
          break;

        case 'sales':
          const salesData = sales.filter(sale => {
            if (!dateRange.start || !dateRange.end) return true;
            const saleDate = new Date(sale.date);
            const startDate = new Date(dateRange.start);
            const endDate = new Date(dateRange.end);
            return saleDate >= startDate && saleDate <= endDate;
          });
          exportData = salesData.map(sale => ({
            Date: sale.date,
            Customer: sale.customerName || 'Unknown',
            Amount: sale.totalAmount || 0,
            Status: sale.status || 'Unknown',
            Items: sale.items?.length || 0
          }));
          filename = 'sales-report';
          break;

        case 'purchases':
          const purchasesData = purchases.filter(purchase => {
            if (!dateRange.start || !dateRange.end) return true;
            const purchaseDate = new Date(purchase.date);
            const startDate = new Date(dateRange.start);
            const endDate = new Date(dateRange.end);
            return purchaseDate >= startDate && purchaseDate <= endDate;
          });
          exportData = purchasesData.map(purchase => ({
            Date: purchase.date,
            Supplier: purchase.supplierName || 'Unknown',
            Amount: purchase.totalAmount || 0,
            Status: purchase.status || 'Unknown',
            Items: purchase.items?.length || 0
          }));
          filename = 'purchases-report';
          break;

        case 'expenses':
          const expensesData = expenses.filter(expense => {
            if (!dateRange.start || !dateRange.end) return true;
            const expenseDate = expense.date ? new Date(expense.date) : (expense.created_at ? new Date(expense.created_at) : null);
            if (!expenseDate) return false;
            const startDate = new Date(dateRange.start);
            const endDate = new Date(dateRange.end);
            return expenseDate >= startDate && expenseDate <= endDate;
          });
          exportData = expensesData.map(expense => {
            const amount = typeof expense.amount === 'string' ? parseFloat(expense.amount) : (expense.amount || 0);
            return {
              Date: expense.date || expense.created_at || 'N/A',
              Title: expense.title || 'Unknown',
              Amount: isNaN(amount) ? 0 : amount,
              Category: expense.category || 'Unknown',
              Status: expense.status ? expense.status.charAt(0).toUpperCase() + expense.status.slice(1) : 'Unknown',
              PaymentMethod: expense.paymentMethod || 'Unknown'
            };
          });
          filename = 'expenses-report';
          break;

        case 'inventory':
          exportData = stockItems.map(item => ({
            Item: item.itemName || 'Unknown',
            Category: item.category || 'Unknown',
            Weight: item.weight || 0,
            UnitPrice: item.unitPrice || 0,
            TotalValue: item.value || 0,
            LastUpdated: item.lastUpdated || item.created_at || 'Unknown'
          }));
          filename = 'inventory-report';
          break;

        case 'account-statement':
          // Combine all transactions for export
          const allTransactionsForExport = [];
          
          // Add sales
          if (reportData.filteredSales) {
            reportData.filteredSales.forEach(sale => {
              allTransactionsForExport.push({
                Date: sale.date || sale.created_at?.split('T')[0] || 'N/A',
                Type: 'Sale',
                Reference: `SALE-${sale.id}`,
                Description: `Sale to ${sale.customerName || getCustomerName(sale.customerId) || 'Customer'}`,
                Item: sale.itemName || 'N/A',
                Weight: sale.weight ? `${sale.weight} kg` : 'N/A',
                Debit: 0,
                Credit: sale.totalAmount || 0,
                PaymentType: sale.paymentType || 'N/A',
                Status: sale.status || 'completed'
              });
            });
          }
          
          // Add purchases
          if (reportData.filteredPurchases) {
            reportData.filteredPurchases.forEach(purchase => {
              allTransactionsForExport.push({
                Date: purchase.date || purchase.created_at?.split('T')[0] || 'N/A',
                Type: 'Purchase',
                Reference: `PUR-${purchase.id}`,
                Description: `Purchase from ${purchase.supplierName || getSupplierName(purchase.supplierId) || 'Supplier'}`,
                Item: purchase.itemName || 'N/A',
                Weight: purchase.weight ? `${purchase.weight} kg` : 'N/A',
                Debit: purchase.totalAmount || 0,
                Credit: 0,
                PaymentType: purchase.bank_account_id ? 'Immediate' : 'Credit',
                Status: purchase.status || 'completed'
              });
            });
          }
          
          // Add expenses
          if (reportData.filteredExpenses) {
            reportData.filteredExpenses.forEach(expense => {
              const amount = typeof expense.amount === 'string' ? parseFloat(expense.amount) : (expense.amount || 0);
              allTransactionsForExport.push({
                Date: expense.date || expense.created_at?.split('T')[0] || 'N/A',
                Type: 'Expense',
                Reference: `EXP-${expense.id}`,
                Description: expense.title || expense.description || 'Business Expense',
                Item: expense.category || 'N/A',
                Weight: 'N/A',
                Debit: amount,
                Credit: 0,
                PaymentType: expense.paymentType || expense.paymentMethod || 'N/A',
                Status: expense.status || 'pending'
              });
            });
          }
          
          // Add transactions
          if (reportData.filteredMovements) {
            reportData.filteredMovements.forEach(movement => {
              const amount = typeof movement.amount === 'string' ? parseFloat(movement.amount) : (movement.amount || 0);
              const totalAmount = typeof movement.total_amount === 'string' ? parseFloat(movement.total_amount) : (movement.total_amount || amount);
              const isReceipt = movement.type === 'receipt';
              
              allTransactionsForExport.push({
                Date: movement.date || movement.created_at?.split('T')[0] || 'N/A',
                Type: isReceipt ? 'Receipt' : movement.type === 'expense' ? 'Expense Payment' : 'Payment',
                Reference: movement.reference_no || movement.reference || `TXN-${movement.id}`,
                Description: movement.description || `${isReceipt ? 'Receipt' : 'Payment'} Transaction`,
                Item: 'N/A',
                Weight: 'N/A',
                Debit: isReceipt ? 0 : totalAmount,
                Credit: isReceipt ? totalAmount : 0,
                PaymentType: movement.payment_method || movement.paymentMethod || 'N/A',
                Status: movement.status || 'completed'
              });
            });
          }
          
          // Sort by date
          allTransactionsForExport.sort((a, b) => new Date(a.Date) - new Date(b.Date));
          
          exportData = allTransactionsForExport;
          filename = 'account-statement';
          break;

        case 'payables-receivables':
          // Export payables and receivables
          const payablesForExport = [];
          const receivablesForExport = [];
          
          // Process customers
          customers.forEach(customer => {
            const balance = customer.current_balance || customer.currentBalance || 0;
            if (balance > 0) {
              receivablesForExport.push({
                Type: 'Receivable',
                AccountType: 'Customer',
                AccountName: customer.name || 'Unknown',
                Balance: balance,
                Phone: customer.phone || 'N/A',
                Address: customer.address || 'N/A'
              });
            } else if (balance < 0) {
              payablesForExport.push({
                Type: 'Payable',
                AccountType: 'Customer',
                AccountName: customer.name || 'Unknown',
                Balance: Math.abs(balance),
                Phone: customer.phone || 'N/A',
                Address: customer.address || 'N/A'
              });
            }
          });
          
          // Process suppliers
          suppliers.forEach(supplier => {
            const balance = supplier.current_balance || supplier.currentBalance || 0;
            if (balance > 0) {
              payablesForExport.push({
                Type: 'Payable',
                AccountType: 'Supplier',
                AccountName: supplier.name || 'Unknown',
                Balance: balance,
                Phone: supplier.phone || 'N/A',
                Address: supplier.address || 'N/A'
              });
            } else if (balance < 0) {
              receivablesForExport.push({
                Type: 'Receivable',
                AccountType: 'Supplier',
                AccountName: supplier.name || 'Unknown',
                Balance: Math.abs(balance),
                Phone: supplier.phone || 'N/A',
                Address: supplier.address || 'N/A'
              });
            }
          });
          
          // Process employees
          if (employees) {
            employees.forEach(employee => {
              const balance = employee.current_balance || employee.currentBalance || 0;
              if (balance > 0) {
                payablesForExport.push({
                  Type: 'Payable',
                  AccountType: 'Employee',
                  AccountName: employee.name || 'Unknown',
                  Balance: balance,
                  Phone: employee.phone || 'N/A',
                  Position: employee.position || 'N/A'
                });
              } else if (balance < 0) {
                receivablesForExport.push({
                  Type: 'Receivable',
                  AccountType: 'Employee',
                  AccountName: employee.name || 'Unknown',
                  Balance: Math.abs(balance),
                  Phone: employee.phone || 'N/A',
                  Position: employee.position || 'N/A'
                });
              }
            });
          }
          
          // Process vehicles
          if (vehicles) {
            vehicles.forEach(vehicle => {
              const balance = vehicle.current_balance || vehicle.currentBalance || 0;
              if (balance > 0) {
                payablesForExport.push({
                  Type: 'Payable',
                  AccountType: 'Vehicle',
                  AccountName: vehicle.name || vehicle.plate_number || 'Unknown',
                  Balance: balance,
                  PlateNumber: vehicle.plate_number || 'N/A',
                  DriverName: vehicle.driver_name || vehicle.driverName || 'N/A'
                });
              } else if (balance < 0) {
                receivablesForExport.push({
                  Type: 'Receivable',
                  AccountType: 'Vehicle',
                  AccountName: vehicle.name || vehicle.plate_number || 'Unknown',
                  Balance: Math.abs(balance),
                  PlateNumber: vehicle.plate_number || 'N/A',
                  DriverName: vehicle.driver_name || vehicle.driverName || 'N/A'
                });
              }
            });
          }
          
          exportData = [...payablesForExport, ...receivablesForExport];
          filename = 'payables-receivables-report';
          break;

        default:
          confirmDialog.confirmAction({
            title: 'Export Error',
            message: 'Unknown report type for export.',
            type: 'danger',
            confirmText: 'OK',
            onConfirm: () => {}
          });
          return;
      }

      exportToCSV(exportData, filename);

      confirmDialog.confirmAction({
        title: 'Export Successful',
        message: `${filename} has been exported successfully.`,
        type: 'success',
        confirmText: 'OK',
        onConfirm: () => {}
      });

    } catch (error) {
      console.error('Error exporting report:', error);
      confirmDialog.confirmAction({
        title: 'Export Failed',
        message: `Error exporting report: ${error.message || 'Unknown error occurred'}`,
        type: 'danger',
        confirmText: 'OK',
        onConfirm: () => {}
      });
    }
  };

  const printReport = async () => {
    try {
      if (!reportData || Object.keys(reportData).length === 0) {
        confirmDialog.confirmAction({
          title: 'No Data',
          message: 'No report data available to print. Please generate a report first.',
          type: 'warning',
          confirmText: 'OK',
          onConfirm: () => {}
        });
        return;
      }

      let printDataArray = [];
      let title = '';

      switch (selectedReport) {
        case 'overview':
          printDataArray = [
            { Metric: 'Total Sales', Amount: reportData.totalSales || 0 },
            { Metric: 'Total Purchases', Amount: reportData.totalPurchases || 0 },
            { Metric: 'Total Expenses', Amount: reportData.totalExpenses || 0 },
            { Metric: 'Net Profit', Amount: reportData.netProfit || 0 },
            { Metric: 'Profit Margin (%)', Amount: Math.round(reportData.profitMargin || 0) },
            { Metric: 'Total Receivables', Amount: reportData.totalReceivables || 0 },
            { Metric: 'Total Payables', Amount: reportData.totalPayables || 0 },
            { Metric: 'Net Cash Flow', Amount: reportData.netCashFlow || 0 }
          ];
          title = 'Financial Overview Report';
          break;

        case 'sales':
          const salesData = sales.filter(sale => {
            if (!dateRange.start || !dateRange.end) return true;
            const saleDate = new Date(sale.date);
            const startDate = new Date(dateRange.start);
            const endDate = new Date(dateRange.end);
            return saleDate >= startDate && saleDate <= endDate;
          });
          printDataArray = salesData.map(sale => ({
            Date: sale.date,
            Customer: sale.customerName || 'Unknown',
            Amount: sale.totalAmount || 0,
            Status: sale.status || 'Unknown'
          }));
          title = 'Sales Report';
          break;

        case 'purchases':
          const purchasesData = purchases.filter(purchase => {
            if (!dateRange.start || !dateRange.end) return true;
            const purchaseDate = new Date(purchase.date);
            const startDate = new Date(dateRange.start);
            const endDate = new Date(dateRange.end);
            return purchaseDate >= startDate && purchaseDate <= endDate;
          });
          printDataArray = purchasesData.map(purchase => ({
            Date: purchase.date,
            Supplier: purchase.supplierName || 'Unknown',
            Amount: purchase.totalAmount || 0,
            Status: purchase.status || 'Unknown'
          }));
          title = 'Purchases Report';
          break;

        case 'expenses':
          const expensesDataForPrint = expenses.filter(expense => {
            if (!dateRange.start || !dateRange.end) return true;
            const expenseDate = expense.date ? new Date(expense.date) : (expense.created_at ? new Date(expense.created_at) : null);
            if (!expenseDate) return false;
            const startDate = new Date(dateRange.start);
            const endDate = new Date(dateRange.end);
            return expenseDate >= startDate && expenseDate <= endDate;
          });
          printDataArray = expensesDataForPrint.map(expense => {
            const amount = typeof expense.amount === 'string' ? parseFloat(expense.amount) : (expense.amount || 0);
            return {
              Date: expense.date || expense.created_at || 'N/A',
              Title: expense.title || 'Unknown',
              Amount: isNaN(amount) ? 0 : amount,
              Category: expense.category || 'Unknown',
              Status: expense.status ? expense.status.charAt(0).toUpperCase() + expense.status.slice(1) : 'Unknown',
              PaymentMethod: expense.paymentMethod || 'Unknown'
            };
          });
          title = 'Expenses Report';
          break;

        case 'inventory':
          printDataArray = stockItems.map(item => ({
            Item: item.itemName || 'Unknown',
            Category: item.category || 'Unknown',
            Weight: item.weight || 0,
            UnitPrice: item.unitPrice || 0,
            TotalValue: item.value || 0
          }));
          title = 'Inventory Report';
          break;

        case 'account-statement':
          // Combine all transactions for print
          const allTransactionsForPrint = [];
          
          // Add sales
          if (reportData.filteredSales) {
            reportData.filteredSales.forEach(sale => {
              allTransactionsForPrint.push({
                Date: sale.date || sale.created_at?.split('T')[0] || 'N/A',
                Type: 'Sale',
                Reference: `SALE-${sale.id}`,
                Description: `Sale to ${sale.customerName || getCustomerName(sale.customerId) || 'Customer'}`,
                Item: sale.itemName || 'N/A',
                Weight: sale.weight ? `${sale.weight} kg` : 'N/A',
                Debit: 0,
                Credit: sale.totalAmount || 0,
                PaymentType: sale.paymentType || 'N/A',
                Status: sale.status || 'completed'
              });
            });
          }
          
          // Add purchases
          if (reportData.filteredPurchases) {
            reportData.filteredPurchases.forEach(purchase => {
              allTransactionsForPrint.push({
                Date: purchase.date || purchase.created_at?.split('T')[0] || 'N/A',
                Type: 'Purchase',
                Reference: `PUR-${purchase.id}`,
                Description: `Purchase from ${purchase.supplierName || getSupplierName(purchase.supplierId) || 'Supplier'}`,
                Item: purchase.itemName || 'N/A',
                Weight: purchase.weight ? `${purchase.weight} kg` : 'N/A',
                Debit: purchase.totalAmount || 0,
                Credit: 0,
                PaymentType: purchase.bank_account_id ? 'Immediate' : 'Credit',
                Status: purchase.status || 'completed'
              });
            });
          }
          
          // Add expenses
          if (reportData.filteredExpenses) {
            reportData.filteredExpenses.forEach(expense => {
              const amount = typeof expense.amount === 'string' ? parseFloat(expense.amount) : (expense.amount || 0);
              allTransactionsForPrint.push({
                Date: expense.date || expense.created_at?.split('T')[0] || 'N/A',
                Type: 'Expense',
                Reference: `EXP-${expense.id}`,
                Description: expense.title || expense.description || 'Business Expense',
                Item: expense.category || 'N/A',
                Weight: 'N/A',
                Debit: amount,
                Credit: 0,
                PaymentType: expense.paymentType || expense.paymentMethod || 'N/A',
                Status: expense.status || 'pending'
              });
            });
          }
          
          // Add transactions
          if (reportData.filteredMovements) {
            reportData.filteredMovements.forEach(movement => {
              const amount = typeof movement.amount === 'string' ? parseFloat(movement.amount) : (movement.amount || 0);
              const totalAmount = typeof movement.total_amount === 'string' ? parseFloat(movement.total_amount) : (movement.total_amount || amount);
              const isReceipt = movement.type === 'receipt';
              
              allTransactionsForPrint.push({
                Date: movement.date || movement.created_at?.split('T')[0] || 'N/A',
                Type: isReceipt ? 'Receipt' : movement.type === 'expense' ? 'Expense Payment' : 'Payment',
                Reference: movement.reference_no || movement.reference || `TXN-${movement.id}`,
                Description: movement.description || `${isReceipt ? 'Receipt' : 'Payment'} Transaction`,
                Item: 'N/A',
                Weight: 'N/A',
                Debit: isReceipt ? 0 : totalAmount,
                Credit: isReceipt ? totalAmount : 0,
                PaymentType: movement.payment_method || movement.paymentMethod || 'N/A',
                Status: movement.status || 'completed'
              });
            });
          }
          
          // Sort by date
          allTransactionsForPrint.sort((a, b) => new Date(a.Date) - new Date(b.Date));
          
          printDataArray = allTransactionsForPrint;
          title = 'Account Statement';
          break;

        case 'payables-receivables':
          // Print payables and receivables
          const payablesForPrint = [];
          const receivablesForPrint = [];
          
          // Process customers
          customers.forEach(customer => {
            const balance = customer.current_balance || customer.currentBalance || 0;
            if (balance > 0) {
              receivablesForPrint.push({
                Type: 'Receivable',
                AccountType: 'Customer',
                AccountName: customer.name || 'Unknown',
                Balance: balance,
                Phone: customer.phone || 'N/A',
                Address: customer.address || 'N/A'
              });
            } else if (balance < 0) {
              payablesForPrint.push({
                Type: 'Payable',
                AccountType: 'Customer',
                AccountName: customer.name || 'Unknown',
                Balance: Math.abs(balance),
                Phone: customer.phone || 'N/A',
                Address: customer.address || 'N/A'
              });
            }
          });
          
          // Process suppliers
          suppliers.forEach(supplier => {
            const balance = supplier.current_balance || supplier.currentBalance || 0;
            if (balance > 0) {
              payablesForPrint.push({
                Type: 'Payable',
                AccountType: 'Supplier',
                AccountName: supplier.name || 'Unknown',
                Balance: balance,
                Phone: supplier.phone || 'N/A',
                Address: supplier.address || 'N/A'
              });
            } else if (balance < 0) {
              receivablesForPrint.push({
                Type: 'Receivable',
                AccountType: 'Supplier',
                AccountName: supplier.name || 'Unknown',
                Balance: Math.abs(balance),
                Phone: supplier.phone || 'N/A',
                Address: supplier.address || 'N/A'
              });
            }
          });
          
          // Process employees
          if (employees) {
            employees.forEach(employee => {
              const balance = employee.current_balance || employee.currentBalance || 0;
              if (balance > 0) {
                payablesForPrint.push({
                  Type: 'Payable',
                  AccountType: 'Employee',
                  AccountName: employee.name || 'Unknown',
                  Balance: balance,
                  Phone: employee.phone || 'N/A',
                  Position: employee.position || 'N/A'
                });
              } else if (balance < 0) {
                receivablesForPrint.push({
                  Type: 'Receivable',
                  AccountType: 'Employee',
                  AccountName: employee.name || 'Unknown',
                  Balance: Math.abs(balance),
                  Phone: employee.phone || 'N/A',
                  Position: employee.position || 'N/A'
                });
              }
            });
          }
          
          // Process vehicles
          if (vehicles) {
            vehicles.forEach(vehicle => {
              const balance = vehicle.current_balance || vehicle.currentBalance || 0;
              if (balance > 0) {
                payablesForPrint.push({
                  Type: 'Payable',
                  AccountType: 'Vehicle',
                  AccountName: vehicle.name || vehicle.plate_number || 'Unknown',
                  Balance: balance,
                  PlateNumber: vehicle.plate_number || 'N/A',
                  DriverName: vehicle.driver_name || vehicle.driverName || 'N/A'
                });
              } else if (balance < 0) {
                receivablesForPrint.push({
                  Type: 'Receivable',
                  AccountType: 'Vehicle',
                  AccountName: vehicle.name || vehicle.plate_number || 'Unknown',
                  Balance: Math.abs(balance),
                  PlateNumber: vehicle.plate_number || 'N/A',
                  DriverName: vehicle.driver_name || vehicle.driverName || 'N/A'
                });
              }
            });
          }
          
          printDataArray = [...payablesForPrint, ...receivablesForPrint];
          title = 'Payables & Receivables Report';
          break;

        default:
          confirmDialog.confirmAction({
            title: 'Print Error',
            message: 'Unknown report type for printing.',
            type: 'danger',
            confirmText: 'OK',
            onConfirm: () => {}
          });
          return;
      }

      if (dateRange.start && dateRange.end) {
        title += ` (${dateRange.start} to ${dateRange.end})`;
      }

      await printData(title, printDataArray);

      confirmDialog.confirmAction({
        title: 'Print Successful',
        message: `${title} has been sent to printer successfully.`,
        type: 'success',
        confirmText: 'OK',
        onConfirm: () => {}
      });

    } catch (error) {
      console.error('Error printing report:', error);
      confirmDialog.confirmAction({
        title: 'Print Failed',
        message: `Error printing report: ${error.message || 'Unknown error occurred'}`,
        type: 'danger',
        confirmText: 'OK',
        onConfirm: () => {}
      });
    }
  };

  const getCustomerName = (customerId) => {
    const customer = customers.find(c => c.id === customerId);
    return customer ? customer.name : 'Unknown Customer';
  };

  const getSupplierName = (supplierId) => {
    const supplier = suppliers.find(s => s.id === supplierId);
    return supplier ? supplier.name : 'Unknown Supplier';
  };

  const getTransactionDescription = (transaction) => {
    if (transaction.description) {
      return transaction.description;
    }
    
    if (transaction.type === 'expense' && transaction.source === 'expense') {
      // Find the expense for this transaction
      const expense = expenses.find(e => e.id === transaction.sourceId);
      return expense ? `Payment for expense: ${expense.title || 'Unknown'}` : 'Expense payment';
    } else if (transaction.type === 'payment') {
      const supplier = suppliers.find(s => s.id === transaction.to_account_id);
      return supplier ? `Payment to ${supplier.name}` : 'Payment to supplier';
    } else if (transaction.type === 'receipt') {
      const customer = customers.find(c => c.id === transaction.from_account_id);
      return customer ? `Receipt from ${customer.name}` : 'Receipt from customer';
    }
    
    return transaction.type || 'Transaction';
  };

  // Render the appropriate report component based on selected report
  const renderActiveReport = () => {
    switch (selectedReport) {
      case 'overview':
        return <OverviewReport reportData={reportData} />;
      case 'sales':
        return <SalesReport reportData={reportData} getCustomerName={getCustomerName} />;
      case 'purchases':
        return <PurchasesReport reportData={reportData} getSupplierName={getSupplierName} />;
      case 'expenses':
        return <ExpensesReport reportData={reportData} />;
      case 'cashflow':
        return <CashFlowReport reportData={reportData} getTransactionDescription={getTransactionDescription} />;
      case 'inventory':
        return <InventoryReport stockItems={stockItems} />;
      case 'account-statement':
        return <AccountStatementReport reportData={reportData} dateRange={dateRange} getCustomerName={getCustomerName} getSupplierName={getSupplierName} />;
      case 'payables-receivables':
        return <PayablesReceivablesReport reportData={reportData} customers={customers} suppliers={suppliers} employees={employees} vehicles={vehicles} />;
      default:
        return <OverviewReport reportData={reportData} />;
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Reports</h1>
          <p className="text-gray-600">Generate comprehensive business reports and analytics</p>
        </div>
        <div className="flex space-x-3">
          <PrintButton
            onClick={printReport}
            variant="primary"
            label="Print Report"
            className="bg-blue-600 hover:bg-blue-700"
          />
          <ExportButton
            onClick={() => exportReport('CSV')}
            variant="primary"
            label="Export CSV"
            format="csv"
            className="bg-green-600 hover:bg-green-700"
          />
        </div>
      </div>

      {/* Report Type Selection */}
      <div className="bg-white rounded-lg shadow-lg border border-gray-200 p-6">
        <h3 className="text-lg font-medium text-gray-900 mb-4">Select Report Type</h3>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          {reportTypes.map((report) => (
            <button
              key={report.id}
              onClick={() => setSelectedReport(report.id)}
              className={`p-4 rounded-lg border-2 transition-all duration-200 ${
                selectedReport === report.id
                  ? 'border-primary-500 bg-primary-50 text-primary-700'
                  : 'border-gray-200 bg-gray-50 text-gray-700 hover:border-gray-300 hover:bg-gray-100'
              }`}
            >
              <div className="flex flex-col items-center space-y-2">
                <report.icon className="w-8 h-8" />
                <span className="text-sm font-medium text-center">{report.name}</span>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Date Range Selection */}
      <div className="bg-white rounded-lg shadow-lg border border-gray-200 p-6">
        <h3 className="text-lg font-medium text-gray-900 mb-4">Select Date Range</h3>
        <div className="flex space-x-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Start Date</label>
            <input
              type="date"
              value={dateRange.start}
              onChange={(e) => setDateRange({ ...dateRange, start: e.target.value })}
              className="px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all duration-200"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">End Date</label>
            <input
              type="date"
              value={dateRange.end}
              onChange={(e) => setDateRange({ ...dateRange, end: e.target.value })}
              className="px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all duration-200"
            />
          </div>
        </div>
      </div>

      {/* Report Content */}
      {dateRange.start && dateRange.end ? (
        <div className="space-y-6">
          {renderActiveReport()}
        </div>
      ) : (
        <div className="bg-white rounded-lg shadow-lg border border-gray-200 p-12 text-center">
          <CalendarIcon className="mx-auto h-12 w-12 text-gray-400" />
          <h3 className="mt-2 text-sm font-medium text-gray-900">Select Date Range</h3>
          <p className="mt-1 text-sm text-gray-500">Choose a start and end date to generate your selected report</p>
        </div>
      )}
    </div>
  );
};

export default withConfirmDialog(Reports);