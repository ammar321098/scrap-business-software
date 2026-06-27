import React, { useState, useEffect } from 'react';
import { formatCurrency } from '../utils/currency';
import { ActionButtonGroup, exportToCSV, printData } from '../components/ActionButtons';
import withConfirmDialog from '../components/withConfirmDialog';
import { 
  BanknotesIcon, 
  CurrencyDollarIcon, 
  ArrowTrendingUpIcon, 
  ArrowTrendingDownIcon,
  BuildingOfficeIcon,
  ChartBarIcon,
  PrinterIcon,
  DocumentArrowDownIcon,
  XMarkIcon
} from '@heroicons/react/24/outline';

// Import tab components
import Overview from './Ledger/Overview';
import ReceivablesTab from './Ledger/ReceivablesTab';
import PayablesTab from './Ledger/PayablesTab';
import BalanceSheet from './Ledger/BalanceSheet';
import IncomeStatement from './Ledger/IncomeStatement';

const Ledger = ({ confirmDialog }) => {
  const [ledgerEntries, setLedgerEntries] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [bankAccounts, setBankAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedType, setSelectedType] = useState('');
  const [selectedAccountType, setSelectedAccountType] = useState('');
  const [dateRange, setDateRange] = useState({ start: '', end: '' });
  const [activeTab, setActiveTab] = useState('overview');
  const [selectedEntries, setSelectedEntries] = useState([]);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [selectedEntry, setSelectedEntry] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(5);

  const accountTypes = ['customer', 'supplier', 'employee', 'vehicle', 'bank', 'cash', 'other'];
  const categories = ['Revenue', 'Inventory', 'Accounts Receivable', 'Accounts Payable', 'Cash', 'Expenses'];
  const types = ['debit', 'credit'];

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    setCurrentPage(1);
    setSelectedEntries([]);
  }, [searchTerm, selectedCategory, selectedType, selectedAccountType, dateRange]);

  const getPaginatedData = (data) => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    const endIndex = startIndex + itemsPerPage;
    return data.slice(startIndex, endIndex);
  };

  const getTotalPages = (data) => {
    return Math.ceil(data.length / itemsPerPage);
  };

  const handlePageChange = (page) => {
    setCurrentPage(page);
    setSelectedEntries([]);
  };

  const handleItemsPerPageChange = (newItemsPerPage) => {
    setItemsPerPage(newItemsPerPage);
    setCurrentPage(1);
    setSelectedEntries([]);
  };

  const PaginationComponent = ({ data, totalPages }) => {
    if (totalPages <= 1) return null;

    const getPageNumbers = () => {
      const pages = [];
      const maxVisiblePages = 5;
      
      if (totalPages <= maxVisiblePages) {
        for (let i = 1; i <= totalPages; i++) {
          pages.push(i);
        }
      } else {
        if (currentPage <= 3) {
          for (let i = 1; i <= 4; i++) {
            pages.push(i);
          }
          pages.push('...');
          pages.push(totalPages);
        } else if (currentPage >= totalPages - 2) {
          pages.push(1);
          pages.push('...');
          for (let i = totalPages - 3; i <= totalPages; i++) {
            pages.push(i);
          }
        } else {
          pages.push(1);
          pages.push('...');
          for (let i = currentPage - 1; i <= currentPage + 1; i++) {
            pages.push(i);
          }
          pages.push('...');
          pages.push(totalPages);
        }
      }
      
      return pages;
    };

    return (
      <div className="flex items-center justify-between bg-white px-4 py-3 sm:px-6 border-t border-gray-200">
        <div className="flex items-center space-x-2">
          <span className="text-sm text-gray-700">Show</span>
          <select
            value={itemsPerPage}
            onChange={(e) => handleItemsPerPageChange(parseInt(e.target.value))}
            className="rounded-md border-gray-300 text-sm focus:border-blue-500 focus:ring-blue-500"
          >
            <option value={5}>5</option>
            <option value={10}>10</option>
            <option value={25}>25</option>
            <option value={50}>50</option>
            <option value={100}>100</option>
          </select>
          <span className="text-sm text-gray-700">entries</span>
        </div>
        
        <div className="flex items-center space-x-2">
          <span className="text-sm text-gray-700">
            Showing {((currentPage - 1) * itemsPerPage) + 1} to {Math.min(currentPage * itemsPerPage, data.length)} of {data.length} entries
          </span>
        </div>
        
        <div className="flex items-center space-x-1">
          <button
            onClick={() => handlePageChange(currentPage - 1)}
            disabled={currentPage === 1}
            className="relative inline-flex items-center px-2 py-2 rounded-l-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <svg className="h-5 w-5" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M12.707 5.293a1 1 0 010 1.414L9.414 10l3.293 3.293a1 1 0 01-1.414 1.414l-4-4a1 1 0 010-1.414l4-4a1 1 0 011.414 0z" clipRule="evenodd" />
            </svg>
          </button>
          
          {getPageNumbers().map((page, index) => (
            <button
              key={index}
              onClick={() => typeof page === 'number' ? handlePageChange(page) : null}
              disabled={page === '...'}
              className={`relative inline-flex items-center px-4 py-2 border text-sm font-medium ${
                page === currentPage
                  ? 'z-10 bg-blue-50 border-blue-500 text-blue-600'
                  : page === '...'
                  ? 'border-gray-300 bg-white text-gray-700 cursor-default'
                  : 'border-gray-300 bg-white text-gray-500 hover:bg-gray-50'
              }`}
            >
              {page}
            </button>
          ))}
          
          <button
            onClick={() => handlePageChange(currentPage + 1)}
            disabled={currentPage === totalPages}
            className="relative inline-flex items-center px-2 py-2 rounded-r-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <svg className="h-5 w-5" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z" clipRule="evenodd" />
            </svg>
          </button>
        </div>
      </div>
    );
  };

  const handleSelectEntry = (entryId) => {
    setSelectedEntries(prev => 
      prev.includes(entryId) 
        ? prev.filter(id => id !== entryId)
        : [...prev, entryId]
    );
  };

  const handleSelectAll = () => {
    const currentPageData = getPaginatedData(filteredEntries);
    const currentPageIds = currentPageData.map(entry => entry.id);
    const allCurrentPageSelected = currentPageIds.every(id => selectedEntries.includes(id));
    
    if (allCurrentPageSelected) {
      setSelectedEntries(prev => prev.filter(id => !currentPageIds.includes(id)));
    } else {
      setSelectedEntries(prev => [...new Set([...prev, ...currentPageIds])]);
    }
  };

  const handleViewDetails = (entry) => {
    setSelectedEntry(entry);
    setShowDetailModal(true);
  };

  const handlePrint = (data, title = 'Ledger Report') => {
    printData(title, data);
  };

  const handleExport = (data, filename = 'ledger-report') => {
    exportToCSV(data, filename);
  };

  // Format receivables/payables data for export
  const formatAccountsForExport = (accounts) => {
    return accounts.map(account => ({
      'Account Type': account.accountType || (account.current_balance > 0 && account.type === 'receivable' ? 'Customer' : 'Supplier'),
      'Name': account.name || account.customer_name || account.supplier_name || 'N/A',
      'Phone': account.phone || account.phone_number || 'N/A',
      'Email': account.email || 'N/A',
      'Current Balance': formatCurrency(Math.abs(account.current_balance || account.currentBalance || 0)),
      'Balance Type': (account.current_balance || account.currentBalance || 0) > 0 ? 'Receivable' : 'Payable',
      'Last Updated': account.updated_at ? new Date(account.updated_at).toLocaleDateString() : 'N/A'
    }));
  };

  // Format receivables/payables data for print
  const formatAccountsForPrint = (accounts, title) => {
    if (accounts.length === 0) return `<p>No accounts to display.</p>`;
    
    const totalBalance = accounts.reduce((sum, account) => sum + Math.abs(account.current_balance || account.currentBalance || 0), 0);
    
    let tableHtml = `
      <div style="margin-bottom: 20px;">
        <h2>${title}</h2>
        <div style="margin-top: 10px;">
          <p><strong>Total Accounts:</strong> ${accounts.length}</p>
          <p><strong>Total Balance:</strong> ${formatCurrency(totalBalance)}</p>
        </div>
      </div>
      <table style="width: 100%; border-collapse: collapse;">
        <thead>
          <tr style="background-color: #f3f4f6;">
            <th style="padding: 8px; border: 1px solid #ddd; text-align: left;">Account Type</th>
            <th style="padding: 8px; border: 1px solid #ddd; text-align: left;">Name</th>
            <th style="padding: 8px; border: 1px solid #ddd; text-align: left;">Phone</th>
            <th style="padding: 8px; border: 1px solid #ddd; text-align: left;">Email</th>
            <th style="padding: 8px; border: 1px solid #ddd; text-align: right;">Balance</th>
            <th style="padding: 8px; border: 1px solid #ddd; text-align: left;">Type</th>
          </tr>
        </thead>
        <tbody>
    `;
    
    accounts.forEach(account => {
      const balance = Math.abs(account.current_balance || account.currentBalance || 0);
      const accountType = account.accountType || (account.current_balance > 0 && account.type === 'receivable' ? 'Customer' : 'Supplier');
      const balanceType = (account.current_balance || account.currentBalance || 0) > 0 ? 'Receivable' : 'Payable';
      
      tableHtml += `
        <tr>
          <td style="padding: 8px; border: 1px solid #ddd;">${accountType}</td>
          <td style="padding: 8px; border: 1px solid #ddd;">${account.name || account.customer_name || account.supplier_name || 'N/A'}</td>
          <td style="padding: 8px; border: 1px solid #ddd;">${account.phone || account.phone_number || 'N/A'}</td>
          <td style="padding: 8px; border: 1px solid #ddd;">${account.email || 'N/A'}</td>
          <td style="padding: 8px; border: 1px solid #ddd; text-align: right;">${formatCurrency(balance)}</td>
          <td style="padding: 8px; border: 1px solid #ddd;">${balanceType}</td>
        </tr>
      `;
    });
    
    tableHtml += '</tbody></table>';
    return tableHtml;
  };

  // Format financial reports for export
  const formatFinancialReportForExport = (totals, reportType) => {
    const data = [];
    
    if (reportType === 'overview' || reportType === 'balance-sheet') {
      data.push({ 'Item': 'Total Assets', 'Amount': formatCurrency(totals.assets || 0) });
      data.push({ 'Item': 'Cash & Bank', 'Amount': formatCurrency(totals.cashBank || 0) });
      data.push({ 'Item': 'Accounts Receivable', 'Amount': formatCurrency(totals.receivables || 0) });
      data.push({ 'Item': 'Inventory', 'Amount': formatCurrency(totals.inventory || 0) });
      data.push({ 'Item': '', 'Amount': '' });
      data.push({ 'Item': 'Total Liabilities', 'Amount': formatCurrency(totals.liabilities || 0) });
      data.push({ 'Item': 'Loans & Credit Cards', 'Amount': formatCurrency(totals.loansCreditCards || 0) });
      data.push({ 'Item': 'Accounts Payable', 'Amount': formatCurrency(totals.payables || 0) });
      data.push({ 'Item': '', 'Amount': '' });
      data.push({ 'Item': 'Net Worth (Equity)', 'Amount': formatCurrency(totals.equity || 0) });
    }
    
    if (reportType === 'overview' || reportType === 'income-statement') {
      data.push({ 'Item': '', 'Amount': '' });
      data.push({ 'Item': 'Revenue', 'Amount': formatCurrency(totals.revenue || 0) });
      data.push({ 'Item': 'Total Expenses', 'Amount': formatCurrency(totals.expenses || 0) });
      data.push({ 'Item': 'Net Profit', 'Amount': formatCurrency(totals.profit || 0) });
    }
    
    return data;
  };

  // Format financial reports for print
  const formatFinancialReportForPrint = (totals, reportType, title) => {
    let html = `<h2>${title}</h2>`;
    
    if (reportType === 'overview' || reportType === 'balance-sheet') {
      html += `
        <div style="margin-bottom: 30px;">
          <h3>Assets & Liabilities</h3>
          <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px;">
            <tr style="background-color: #f3f4f6;">
              <th style="padding: 8px; border: 1px solid #ddd; text-align: left;">Item</th>
              <th style="padding: 8px; border: 1px solid #ddd; text-align: right;">Amount</th>
            </tr>
            <tr><td style="padding: 8px; border: 1px solid #ddd;"><strong>Assets</strong></td><td style="padding: 8px; border: 1px solid #ddd;"></td></tr>
            <tr><td style="padding: 8px; border: 1px solid #ddd;">Cash & Bank</td><td style="padding: 8px; border: 1px solid #ddd; text-align: right;">${formatCurrency(totals.cashBank || 0)}</td></tr>
            <tr><td style="padding: 8px; border: 1px solid #ddd;">Accounts Receivable</td><td style="padding: 8px; border: 1px solid #ddd; text-align: right;">${formatCurrency(totals.receivables || 0)}</td></tr>
            <tr><td style="padding: 8px; border: 1px solid #ddd;">Inventory</td><td style="padding: 8px; border: 1px solid #ddd; text-align: right;">${formatCurrency(totals.inventory || 0)}</td></tr>
            <tr><td style="padding: 8px; border: 1px solid #ddd;"><strong>Total Assets</strong></td><td style="padding: 8px; border: 1px solid #ddd; text-align: right;"><strong>${formatCurrency(totals.assets || 0)}</strong></td></tr>
            <tr><td style="padding: 8px; border: 1px solid #ddd;"></td><td style="padding: 8px; border: 1px solid #ddd;"></td></tr>
            <tr><td style="padding: 8px; border: 1px solid #ddd;"><strong>Liabilities</strong></td><td style="padding: 8px; border: 1px solid #ddd;"></td></tr>
            <tr><td style="padding: 8px; border: 1px solid #ddd;">Loans & Credit Cards</td><td style="padding: 8px; border: 1px solid #ddd; text-align: right;">${formatCurrency(totals.loansCreditCards || 0)}</td></tr>
            <tr><td style="padding: 8px; border: 1px solid #ddd;">Accounts Payable</td><td style="padding: 8px; border: 1px solid #ddd; text-align: right;">${formatCurrency(totals.payables || 0)}</td></tr>
            <tr><td style="padding: 8px; border: 1px solid #ddd;"><strong>Total Liabilities</strong></td><td style="padding: 8px; border: 1px solid #ddd; text-align: right;"><strong>${formatCurrency(totals.liabilities || 0)}</strong></td></tr>
            <tr><td style="padding: 8px; border: 1px solid #ddd;"></td><td style="padding: 8px; border: 1px solid #ddd;"></td></tr>
            <tr><td style="padding: 8px; border: 1px solid #ddd;"><strong>Net Worth (Equity)</strong></td><td style="padding: 8px; border: 1px solid #ddd; text-align: right;"><strong>${formatCurrency(totals.equity || 0)}</strong></td></tr>
          </table>
        </div>
      `;
    }
    
    if (reportType === 'overview' || reportType === 'income-statement') {
      html += `
        <div style="margin-bottom: 30px;">
          <h3>Income & Expenses</h3>
          <table style="width: 100%; border-collapse: collapse;">
            <tr style="background-color: #f3f4f6;">
              <th style="padding: 8px; border: 1px solid #ddd; text-align: left;">Item</th>
              <th style="padding: 8px; border: 1px solid #ddd; text-align: right;">Amount</th>
            </tr>
            <tr><td style="padding: 8px; border: 1px solid #ddd;">Revenue</td><td style="padding: 8px; border: 1px solid #ddd; text-align: right;">${formatCurrency(totals.revenue || 0)}</td></tr>
            <tr><td style="padding: 8px; border: 1px solid #ddd;">Total Expenses</td><td style="padding: 8px; border: 1px solid #ddd; text-align: right;">${formatCurrency(totals.expenses || 0)}</td></tr>
            <tr><td style="padding: 8px; border: 1px solid #ddd;"><strong>Net Profit</strong></td><td style="padding: 8px; border: 1px solid #ddd; text-align: right;"><strong>${formatCurrency(totals.profit || 0)}</strong></td></tr>
          </table>
        </div>
      `;
    }
    
    return html;
  };

  const generateLedgerEntries = (sales, purchases, transactions, expenses, customers = [], suppliers = [], bankAccounts = [], employees = [], cashMovements = []) => {
    const entries = [];
    let entryId = 1;

    const resolveAccountName = (accountType, accountId) => {
      if (!accountType || accountId == null) return null;
      if (accountType === 'customer') {
        const c = customers.find(x => (x.id || x.customer_id) == accountId);
        return c?.name || c?.customer_name || 'Customer';
      }
      if (accountType === 'supplier') {
        const s = suppliers.find(x => (x.id || x.supplier_id) == accountId);
        return s?.name || s?.supplier_name || 'Supplier';
      }
      if (accountType === 'bank') {
        const b = bankAccounts.find(x => (x.id || x.account_id) == accountId);
        return b?.name || b?.account_name || 'Bank';
      }
      if (accountType === 'cash') return 'Cash';
      if (accountType === 'employee') {
        const e = employees.find(x => (x.id || x.employee_id) == accountId);
        return e?.name || e?.employee_name || 'Employee';
      }
      if (accountType === 'vehicle') return 'Vehicle';
      return accountType || 'Account';
    };

    sales.forEach(sale => {
      if (sale.id && sale.totalAmount && sale.totalAmount > 0) {
        const directTradeLabel = sale.trade_id ? ' [Direct Trade]' : '';
        entries.push({
          id: entryId++,
          date: sale.date || sale.created_at?.split('T')[0] || new Date().toISOString().split('T')[0],
          reference: `SALE-${sale.id}`,
          description: `Sale to ${sale.customerName || 'Customer'}${directTradeLabel}`,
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

        if (sale.customerId && sale.customerName) {
          entries.push({
            id: entryId++,
            date: sale.date || sale.created_at?.split('T')[0] || new Date().toISOString().split('T')[0],
            reference: `AR-${sale.id}`,
            description: `Amount receivable from ${sale.customerName} (They owe us)`,
            category: 'Accounts Receivable',
            type: 'debit',
            amount: sale.totalAmount,
            customerId: sale.customerId,
            supplierId: null,
            notes: `Outstanding balance for sale ${sale.id}`,
            status: 'pending',
            created_at: sale.created_at || new Date().toISOString(),
            source: 'sale',
            sourceId: sale.id
          });
        }
      }
    });

    purchases.forEach(purchase => {
      if (purchase.id && purchase.totalAmount && purchase.totalAmount > 0) {
        const directTradeLabel = (purchase.destination === 'direct_sale' || purchase.trade_id) ? ' [Direct Trade]' : '';
        entries.push({
          id: entryId++,
          date: purchase.date || purchase.created_at?.split('T')[0] || new Date().toISOString().split('T')[0],
          reference: `PUR-${purchase.id}`,
          description: `Purchase from ${purchase.supplierName || 'Supplier'}${directTradeLabel}`,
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

        if (purchase.supplierId && purchase.supplierName) {
          entries.push({
            id: entryId++,
            date: purchase.date || purchase.created_at?.split('T')[0] || new Date().toISOString().split('T')[0],
            reference: `AP-${purchase.id}`,
            description: `Amount payable to ${purchase.supplierName} (We owe them)`,
            category: 'Accounts Payable',
            type: 'credit',
            amount: purchase.totalAmount,
            customerId: null,
            supplierId: purchase.supplierId,
            notes: `Outstanding balance for purchase ${purchase.id}`,
            status: 'pending',
            created_at: purchase.created_at || new Date().toISOString(),
            source: 'purchase',
            sourceId: purchase.id
          });
        }
      }
    });

    transactions.forEach(transaction => {
      const amt = parseFloat(transaction.amount || transaction.total_amount || 0);
      if (!transaction.id || amt <= 0) return;

      const txnDate = transaction.date || transaction.created_at?.split('T')[0] || new Date().toISOString().split('T')[0];
      const txnRef = `TXN-${transaction.id}`;
      const desc = transaction.description || `${(transaction.type || 'transaction').charAt(0).toUpperCase() + (transaction.type || 'transaction').slice(1)}`;
      const baseEntry = { date: txnDate, reference: txnRef, amount: amt, status: 'completed', created_at: transaction.created_at || new Date().toISOString(), source: 'transaction', sourceId: transaction.id, notes: transaction.notes || desc };

      const toName = transaction.to_account_name || resolveAccountName(transaction.to_account_type, transaction.to_account_id);
      const fromName = transaction.from_account_name || resolveAccountName(transaction.from_account_type, transaction.from_account_id);

      const isPayment = transaction.type === 'payment';
      const isReceipt = transaction.type === 'receipt';
      const isPayable = transaction.type === 'payable';
      const isReceivable = transaction.type === 'receivable';
      const isExpense = transaction.type === 'expense';
      const isAddBalance = transaction.type === 'add_balance';

      if (isExpense && transaction.source === 'expense' && transaction.sourceId) {
        const accountCategory = transaction.from_account_type === 'cash' ? 'Cash' : (transaction.from_account_type === 'bank' ? 'Bank' : 'Cash');
        entries.push({ id: entryId++, ...baseEntry, description: desc, category: accountCategory, type: 'credit', customerId: null, supplierId: null, linkedExpenseId: transaction.sourceId });
      } else if ((isPayment || isPayable) && (transaction.to_account_type || toName)) {
        const accountCategory = (transaction.from_account_type || '') === 'cash' ? 'Cash' : ((transaction.from_account_type || '') === 'bank' ? 'Bank' : 'Cash');
        entries.push({ id: entryId++, ...baseEntry, description: toName ? `Payment to ${toName}` : desc, category: accountCategory, type: 'credit', customerId: transaction.to_account_type === 'customer' ? transaction.to_account_id : null, supplierId: transaction.to_account_type === 'supplier' ? transaction.to_account_id : null });
        if (transaction.to_account_type === 'supplier' && transaction.to_account_id) {
          entries.push({ id: entryId++, ...baseEntry, reference: `PAY-${transaction.id}`, description: toName ? `Payment made to ${toName}` : 'Accounts Payable', category: 'Accounts Payable', type: 'debit', customerId: null, supplierId: transaction.to_account_id, notes: 'Payment reduces payable balance' });
        }
      } else if ((isReceipt || isReceivable) && (transaction.from_account_type || fromName)) {
        const accountCategory = (transaction.to_account_type || '') === 'cash' ? 'Cash' : ((transaction.to_account_type || '') === 'bank' ? 'Bank' : 'Cash');
        entries.push({ id: entryId++, ...baseEntry, description: fromName ? `Receipt from ${fromName}` : desc, category: accountCategory, type: 'debit', customerId: transaction.from_account_type === 'customer' ? transaction.from_account_id : null, supplierId: transaction.from_account_type === 'supplier' ? transaction.from_account_id : null });
        if (transaction.from_account_type === 'customer' && transaction.from_account_id) {
          entries.push({ id: entryId++, ...baseEntry, reference: `REC-${transaction.id}`, description: fromName ? `Receipt from ${fromName}` : 'Accounts Receivable', category: 'Accounts Receivable', type: 'credit', customerId: transaction.from_account_id, supplierId: null, notes: 'Receipt reduces receivable balance' });
        }
      } else if (isAddBalance && transaction.to_account_type) {
        const accountCategory = transaction.to_account_type === 'cash' ? 'Cash' : (transaction.to_account_type === 'bank' ? 'Bank' : 'Cash');
        entries.push({ id: entryId++, ...baseEntry, description: toName ? `Add balance to ${toName}` : desc, category: accountCategory, type: 'debit', customerId: null, supplierId: null });
      } else {
        entries.push({ id: entryId++, ...baseEntry, description: desc, category: 'Cash', type: transaction.from_account_type === 'cash' || transaction.from_account_type === 'bank' ? 'credit' : 'debit', customerId: null, supplierId: null });
      }
    });

    // Find expense transactions to link properly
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
        // Only create ledger entries for paid expenses (status === 'paid' or 'partial')
        const expenseStatus = expense.status || 'pending';
        const isPaid = expenseStatus === 'paid' || expenseStatus === 'partial';
        
        if (!isPaid) {
          // Skip unpaid expenses - they shouldn't appear in the ledger until paid
          return;
        }

        // Create expense debit entry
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

        // Check if there's a transaction for this expense
        const relatedTransactions = expenseTransactions.get(expense.id);
        
        if (relatedTransactions && relatedTransactions.length > 0) {
          // Transaction entries are already created in the transactions loop above
          // No need to create duplicate cash/bank entries
          // The transaction entry will handle the cash/bank credit side
        } else {
          // No transaction found - this might be a direct payment (Pay Now)
          // Create cash/bank entry based on payment account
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

    // Cashbook (cash_movements): Income, Expense, Transfer In/Out, Adjustment – full picture in Ledger
    (cashMovements || []).forEach(m => {
      const amt = parseFloat(m.amount) || 0;
      if (amt <= 0) return;
      const d = m.date || m.created_at?.split?.('T')[0] || new Date().toISOString().split('T')[0];
      const ref = `CB-${m.id}`;
      const desc = m.description || `${m.type || ''}: ${m.category || ''}`.trim() || 'Cashbook entry';
      const base = { date: d, reference: ref, amount: amt, status: 'completed', created_at: m.created_at || new Date().toISOString(), source: 'cashbook', sourceId: m.id, notes: m.notes || desc };
      if (m.type === 'Income' || m.type === 'Transfer In') {
        entries.push({ id: entryId++, ...base, description: `Cashbook: ${m.type} – ${m.category || ''}`, category: 'Cash', type: 'debit', customerId: null, supplierId: null });
        if (m.type === 'Income') {
          entries.push({ id: entryId++, ...base, reference: `${ref}-rev`, description: `Cashbook: Income – ${m.category || ''}`, category: 'Revenue', type: 'credit', customerId: null, supplierId: null });
        }
      } else if (m.type === 'Expense' || m.type === 'Transfer Out') {
        entries.push({ id: entryId++, ...base, description: `Cashbook: ${m.type} – ${m.category || ''}`, category: 'Cash', type: 'credit', customerId: null, supplierId: null });
        if (m.type === 'Expense') {
          entries.push({ id: entryId++, ...base, reference: `${ref}-exp`, description: `Cashbook: Expense – ${m.category || ''}`, category: 'Expenses', type: 'debit', customerId: null, supplierId: null });
        }
      } else if (m.type === 'Adjustment') {
        const isIn = (m.category || '').toLowerCase().includes('opening') || amt > 0;
        entries.push({ id: entryId++, ...base, description: `Cashbook: Adjustment – ${m.category || ''}`, category: 'Cash', type: isIn ? 'debit' : 'credit', customerId: null, supplierId: null });
      }
    });

    return entries
      .filter(entry => entry.source && entry.sourceId)
      .sort((a, b) => new Date(b.date) - new Date(a.date));
  };

  const loadData = async () => {
    try {
      if (window.electronAPI) {
        let customersData = [], suppliersData = [], salesData = [], purchasesData = [], transactionsData = [], expensesData = [], bankAccountsData = [];
        
        try {
          customersData = await window.electronAPI.getCustomers();
        } catch (error) {
          console.error('Error loading customers:', error);
          customersData = [];
        }
        
        try {
          suppliersData = await window.electronAPI.getSuppliers();
        } catch (error) {
          console.error('Error loading suppliers:', error);
          suppliersData = [];
        }
        
        try {
          salesData = await window.electronAPI.getSales();
        } catch (error) {
          console.error('Error loading sales:', error);
          salesData = [];
        }
        
        try {
          purchasesData = await window.electronAPI.getPurchases();
        } catch (error) {
          console.error('Error loading purchases:', error);
          purchasesData = [];
        }
        
        try {
          transactionsData = await window.electronAPI.getTransactions();
        } catch (error) {
          console.error('Error loading transactions:', error);
          transactionsData = [];
        }
        
        try {
          expensesData = await window.electronAPI.storageGetAll('expenses');
        } catch (error) {
          console.error('Error loading expenses:', error);
          expensesData = [];
        }
        
        try {
          bankAccountsData = await window.electronAPI?.getBankAccounts?.() || [];
        } catch (error) {
          console.error('Error loading bank accounts:', error);
          bankAccountsData = [];
        }

        let cashMovementsData = [];
        try {
          cashMovementsData = await window.electronAPI?.storageGetAll?.('cash_movements') || [];
        } catch (e) {
          console.error('Error loading cashbook movements for ledger:', e);
          cashMovementsData = [];
        }
        
        setCustomers(customersData);
        setSuppliers(suppliersData);
        setBankAccounts(bankAccountsData);
        
        let employeesData = [];
        try {
          employeesData = await window.electronAPI?.getEmployees?.() || [];
        } catch (e) { employeesData = []; }
        const dynamicLedgerEntries = generateLedgerEntries(salesData, purchasesData, transactionsData, expensesData, customersData, suppliersData, bankAccountsData, employeesData, cashMovementsData);
        setLedgerEntries(dynamicLedgerEntries);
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
        message: `Error loading ledger data: ${error.message || 'Unknown error occurred'}`,
        type: 'danger',
        confirmText: 'OK',
        onConfirm: () => {}
      });
      setLoading(false);
    }
  };

  const calculateTotals = () => {
    // Customer receivables: positive balance = they owe us (according to BalanceHelper)
    const customerReceivables = customers
      .filter(customer => {
        const balance = customer.current_balance || customer.currentBalance || 0;
        return balance > 0;
      })
      .reduce((sum, customer) => {
        const balance = customer.current_balance || customer.currentBalance || 0;
        return sum + balance;
      }, 0);
    
    // Supplier receivables: negative balance = they owe us (according to BalanceHelper)
    const supplierReceivables = suppliers
      .filter(supplier => {
        const balance = supplier.current_balance || supplier.currentBalance || 0;
        return balance < 0;
      })
      .reduce((sum, supplier) => {
        const balance = supplier.current_balance || supplier.currentBalance || 0;
        return sum + Math.abs(balance);
      }, 0);
    
    // Total receivables = customer receivables + supplier receivables
    const receivables = customerReceivables + supplierReceivables;
    
    // Supplier payables: positive balance = we owe them (according to BalanceHelper)
    const supplierPayables = suppliers
      .filter(supplier => {
        const balance = supplier.current_balance || supplier.currentBalance || 0;
        return balance > 0;
      })
      .reduce((sum, supplier) => {
        const balance = supplier.current_balance || supplier.currentBalance || 0;
        return sum + balance;
      }, 0);
    
    // Customer payables: negative balance = we owe them (according to BalanceHelper)
    const customerPayables = customers
      .filter(customer => {
        const balance = customer.current_balance || customer.currentBalance || 0;
        return balance < 0;
      })
      .reduce((sum, customer) => {
        const balance = customer.current_balance || customer.currentBalance || 0;
        return sum + Math.abs(balance);
      }, 0);
    
    // Total payables = supplier payables + customer payables
    const payables = supplierPayables + customerPayables;
    
    // Separate Cash and Bank balances
    // Cash = accounts with account_type === 'cash'
    const cash = bankAccounts
      .filter(account => {
        const accountType = account.account_type || account.accountType;
        return accountType === 'cash';
      })
      .reduce((sum, account) => {
        const balance = parseFloat(account.current_balance || account.currentBalance || 0);
        return sum + balance;
      }, 0);
    
    // Bank = accounts with account_type !== 'cash' (checking, savings, business, etc.)
    const bank = bankAccounts
      .filter(account => {
        const accountType = account.account_type || account.accountType;
        return accountType !== 'cash';
      })
      .reduce((sum, account) => {
        const balance = parseFloat(account.current_balance || account.currentBalance || 0);
        return sum + balance;
      }, 0);
    
    // Total Cash & Bank for backward compatibility
    const cashBank = cash + bank;
    
    // Inventory balance = Debits - Credits (purchases - sales/write-offs)
    const inventoryDebits = ledgerEntries.filter(entry => 
      entry.category === 'Inventory' && entry.type === 'debit'
    ).reduce((sum, entry) => sum + entry.amount, 0);
    
    const inventoryCredits = ledgerEntries.filter(entry => 
      entry.category === 'Inventory' && entry.type === 'credit'
    ).reduce((sum, entry) => sum + entry.amount, 0);
    
    const inventory = inventoryDebits - inventoryCredits;
    
    const assets = cashBank + receivables + inventory;
    
    // Liabilities balance = Credits - Debits (borrowed - paid back)
    const liabilitiesCredits = ledgerEntries.filter(entry => 
      ['Loans', 'Credit Cards'].includes(entry.category) && entry.type === 'credit'
    ).reduce((sum, entry) => sum + entry.amount, 0);
    
    const liabilitiesDebits = ledgerEntries.filter(entry => 
      ['Loans', 'Credit Cards'].includes(entry.category) && entry.type === 'debit'
    ).reduce((sum, entry) => sum + entry.amount, 0);
    
    const loansCreditCards = liabilitiesCredits - liabilitiesDebits;
    const liabilities = loansCreditCards + payables;
    
    const revenue = ledgerEntries.filter(entry => 
      entry.category === 'Revenue' && entry.type === 'credit'
    ).reduce((sum, entry) => sum + entry.amount, 0);
    
    const expenses = ledgerEntries.filter(entry => 
      entry.category === 'Expenses' && entry.type === 'debit'
    ).reduce((sum, entry) => sum + entry.amount, 0);
    
    const profit = revenue - expenses;
    const equity = assets - liabilities + profit;
    
    return {
      receivables,
      payables,
      supplierPayables,
      customerPayables,
      assets,
      liabilities,
      loansCreditCards,
      revenue,
      expenses,
      profit,
      equity,
      cashBank,
      cash,
      bank,
      inventory
    };
  };

  const calculateFinancialFormulas = () => {
    const sales = ledgerEntries.filter(entry => 
      entry.category === 'Revenue' && entry.type === 'credit'
    ).reduce((sum, entry) => sum + entry.amount, 0);
    
    const purchases = ledgerEntries.filter(entry => 
      entry.category === 'Inventory' && entry.type === 'debit'
    ).reduce((sum, entry) => sum + entry.amount, 0);
    
    const grossRevenue = sales - purchases;
    
    const rents = ledgerEntries.filter(entry => 
      entry.category === 'Expenses' && entry.type === 'debit' && 
      (entry.description.toLowerCase().includes('rent') || entry.description.toLowerCase().includes('rental'))
    ).reduce((sum, entry) => sum + entry.amount, 0);
    
    const salaries = ledgerEntries.filter(entry => 
      entry.category === 'Expenses' && entry.type === 'debit' && 
      (entry.description.toLowerCase().includes('salary') || entry.description.toLowerCase().includes('wage'))
    ).reduce((sum, entry) => sum + entry.amount, 0);
    
    const netProfit = grossRevenue - rents - salaries;
    
    return {
      sales,
      purchases,
      grossRevenue,
      rents,
      salaries,
      netProfit
    };
  };

  const filteredEntries = ledgerEntries.filter(entry => {
    // Search filter - if search term is empty, match all
    const matchesSearch = !searchTerm || 
      (entry.reference || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (entry.description || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (entry.notes || '').toLowerCase().includes(searchTerm.toLowerCase());
    
    // Category filter
    const matchesCategory = !selectedCategory || entry.category === selectedCategory;
    
    // Type filter
    const matchesType = !selectedType || entry.type === selectedType;
    
    // Date range filter - only apply if both dates are provided
    let matchesDateRange = true;
    if (dateRange.start && dateRange.end && entry.date) {
      const entryDate = new Date(entry.date);
      const startDate = new Date(dateRange.start);
      const endDate = new Date(dateRange.end);
      // Set end date to end of day for inclusive comparison
      endDate.setHours(23, 59, 59, 999);
      matchesDateRange = entryDate >= startDate && entryDate <= endDate;
    } else if (dateRange.start && entry.date) {
      // Only start date provided
      const entryDate = new Date(entry.date);
      const startDate = new Date(dateRange.start);
      matchesDateRange = entryDate >= startDate;
    } else if (dateRange.end && entry.date) {
      // Only end date provided
      const entryDate = new Date(entry.date);
      const endDate = new Date(dateRange.end);
      endDate.setHours(23, 59, 59, 999);
      matchesDateRange = entryDate <= endDate;
    }
    
    // Account type filter
    const matchesAccountType = !selectedAccountType || (() => {
      if (selectedAccountType === 'customer') {
        return entry.customerId !== null;
      } else if (selectedAccountType === 'supplier') {
        return entry.supplierId !== null;
      } else if (selectedAccountType === 'cash') {
        return entry.category === 'Cash';
      } else if (selectedAccountType === 'bank') {
        return entry.category === 'Bank';
      } else if (selectedAccountType === 'other') {
        return entry.customerId === null && entry.supplierId === null && 
               !['Cash', 'Bank'].includes(entry.category);
      }
      return false;
    })();
    
    return matchesSearch && matchesCategory && matchesType && matchesDateRange && matchesAccountType;
  });

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  const totals = calculateTotals();
  const formulas = calculateFinancialFormulas();

  // Render the appropriate component based on active tab
  const renderActiveTab = () => {
    switch (activeTab) {
      case 'overview':
        return <Overview totals={totals} formulas={formulas} ledgerEntries={ledgerEntries} />;
      case 'receivables':
        return (
          <ReceivablesTab 
            totals={totals} 
            customers={customers}
            suppliers={suppliers}
            getPaginatedData={getPaginatedData}
            PaginationComponent={PaginationComponent}
            getTotalPages={getTotalPages}
            handleViewDetails={handleViewDetails}
          />
        );
      case 'payables':
        return (
          <PayablesTab 
            totals={totals} 
            suppliers={suppliers}
            customers={customers}
            getPaginatedData={getPaginatedData}
            PaginationComponent={PaginationComponent}
            getTotalPages={getTotalPages}
            handleViewDetails={handleViewDetails}
          />
        );
      case 'balance-sheet':
        return <BalanceSheet totals={totals} ledgerEntries={ledgerEntries} />;
      case 'income-statement':
        return <IncomeStatement totals={totals} ledgerEntries={ledgerEntries} />;
      default:
        return <Overview totals={totals} formulas={formulas} ledgerEntries={ledgerEntries} />;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">General Ledger</h1>
          <p className="text-gray-600">Complete financial accounting and reporting</p>
        </div>
        <div className="flex space-x-3">
          {/* Action buttons for different tabs */}
          {(activeTab === 'receivables' || activeTab === 'payables') && (
            <>
              <button
                onClick={() => {
                  let tabData;
                  if (activeTab === 'receivables') {
                    // Include customer receivables (positive balance) and supplier receivables (negative balance)
                    const customerReceivables = customers.filter(customer => {
                      const balance = customer.current_balance || customer.currentBalance || 0;
                      return balance > 0;
                    }).map(c => ({ ...c, accountType: 'customer' }));
                    const supplierReceivables = suppliers.filter(supplier => {
                      const balance = supplier.current_balance || supplier.currentBalance || 0;
                      return balance < 0;
                    }).map(s => ({ ...s, accountType: 'supplier' }));
                    tabData = [...customerReceivables, ...supplierReceivables];
                  } else {
                    // Payables: suppliers with positive balance and customers with negative balance
                    const supplierPayables = suppliers.filter(supplier => {
                      const balance = supplier.current_balance || supplier.currentBalance || 0;
                      return balance > 0;
                    }).map(s => ({ ...s, accountType: 'supplier' }));
                    const customerPayables = customers.filter(customer => {
                      const balance = customer.current_balance || customer.currentBalance || 0;
                      return balance < 0;
                    }).map(c => ({ ...c, accountType: 'customer' }));
                    tabData = [...supplierPayables, ...customerPayables];
                  }
                  const title = activeTab === 'receivables' ? 'Accounts Receivable Report' : 'Accounts Payable Report';
                  handlePrint(formatAccountsForPrint(tabData, title), title);
                }}
                className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg flex items-center space-x-2 transition-colors duration-200"
              >
                <PrinterIcon className="w-5 h-5" />
                <span>Print {activeTab === 'receivables' ? 'Receivables' : 'Payables'}</span>
              </button>
              
              <button
                onClick={() => {
                  let tabData;
                  if (activeTab === 'receivables') {
                    const customerReceivables = customers.filter(customer => {
                      const balance = customer.current_balance || customer.currentBalance || 0;
                      return balance > 0;
                    }).map(c => ({ ...c, accountType: 'customer' }));
                    const supplierReceivables = suppliers.filter(supplier => {
                      const balance = supplier.current_balance || supplier.currentBalance || 0;
                      return balance < 0;
                    }).map(s => ({ ...s, accountType: 'supplier' }));
                    tabData = [...customerReceivables, ...supplierReceivables];
                  } else {
                    const supplierPayables = suppliers.filter(supplier => {
                      const balance = supplier.current_balance || supplier.currentBalance || 0;
                      return balance > 0;
                    }).map(s => ({ ...s, accountType: 'supplier' }));
                    const customerPayables = customers.filter(customer => {
                      const balance = customer.current_balance || customer.currentBalance || 0;
                      return balance < 0;
                    }).map(c => ({ ...c, accountType: 'customer' }));
                    tabData = [...supplierPayables, ...customerPayables];
                  }
                  const filename = activeTab === 'receivables' ? 'accounts-receivable' : 'accounts-payable';
                  handleExport(formatAccountsForExport(tabData), filename);
                }}
                className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg flex items-center space-x-2 transition-colors duration-200"
              >
                <DocumentArrowDownIcon className="w-5 h-5" />
                <span>Export {activeTab === 'receivables' ? 'Receivables' : 'Payables'}</span>
              </button>
            </>
          )}
          
          {(activeTab === 'balance-sheet' || activeTab === 'income-statement' || activeTab === 'overview') && (
            <>
              <button
                onClick={() => {
                  const title = activeTab === 'overview' ? 'Financial Overview Report' : 
                               activeTab === 'balance-sheet' ? 'Balance Sheet Report' : 'Income Statement Report';
                  handlePrint(formatFinancialReportForPrint(totals, activeTab, title), title);
                }}
                className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg flex items-center space-x-2 transition-colors duration-200"
              >
                <PrinterIcon className="w-5 h-5" />
                <span>Print Report</span>
              </button>
              
              <button
                onClick={() => {
                  const filename = activeTab === 'overview' ? 'financial-overview' : 
                                  activeTab === 'balance-sheet' ? 'balance-sheet' : 'income-statement';
                  handleExport(formatFinancialReportForExport(totals, activeTab), filename);
                }}
                className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg flex items-center space-x-2 transition-colors duration-200"
              >
                <DocumentArrowDownIcon className="w-5 h-5" />
                <span>Export Report</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="border-b border-gray-200">
        <nav className="-mb-px flex space-x-8">
          {[
            { id: 'overview', name: 'Overview', icon: ChartBarIcon },
            { id: 'receivables', name: 'Receivables', icon: ArrowTrendingUpIcon },
            { id: 'payables', name: 'Payables', icon: ArrowTrendingDownIcon },
            { id: 'balance-sheet', name: 'Balance Sheet', icon: BuildingOfficeIcon },
            { id: 'income-statement', name: 'Income Statement', icon: CurrencyDollarIcon }
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`py-2 px-1 border-b-2 font-medium text-sm flex items-center space-x-2 ${
                activeTab === tab.id
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              <tab.icon className="w-4 h-4" />
              <span>{tab.name}</span>
            </button>
          ))}
        </nav>
      </div>

      {/* Render the active tab */}
      {renderActiveTab()}

      {/* Detail Modal */}
      {showDetailModal && selectedEntry && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-lg font-medium text-gray-900">
                  {selectedEntry.reference || selectedEntry.name ? 'Entry Details' : 'Account Details'}
                </h3>
                <button
                  onClick={() => {
                    setShowDetailModal(false);
                    setSelectedEntry(null);
                  }}
                  className="text-gray-400 hover:text-gray-600 transition-colors duration-200"
                >
                  <XMarkIcon className="w-6 h-6" />
                </button>
              </div>
              
              <div className="space-y-6">
                {/* Basic Information */}
                <div className="border-b border-gray-200 pb-6">
                  <h4 className="text-md font-medium text-gray-900 mb-4">Basic Information</h4>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-600">Date</label>
                      <p className="text-sm text-gray-900">
                        {selectedEntry.date ? new Date(selectedEntry.date).toLocaleDateString() : 
                         selectedEntry.created_at ? new Date(selectedEntry.created_at).toLocaleDateString() : 'N/A'}
                      </p>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-600">
                        {selectedEntry.reference ? 'Reference' : 'Name'}
                      </label>
                      <p className="text-sm text-gray-900">
                        {selectedEntry.reference || selectedEntry.name || 'N/A'}
                      </p>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-600">Description</label>
                      <p className="text-sm text-gray-900">
                        {selectedEntry.description || 'N/A'}
                      </p>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-600">Amount</label>
                      <p className="text-sm font-medium text-gray-900">
                        {formatCurrency(selectedEntry.amount || selectedEntry.current_balance || 0)}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Category and Type Information */}
                {(selectedEntry.category || selectedEntry.type || selectedEntry.status) && (
                  <div className="border-b border-gray-200 pb-6">
                    <h4 className="text-md font-medium text-gray-900 mb-4">Transaction Details</h4>
                    <div className="grid grid-cols-2 gap-4">
                      {selectedEntry.category && (
                        <div>
                          <label className="block text-sm font-medium text-gray-600">Category</label>
                          <span className="inline-flex px-2 py-1 text-xs font-semibold rounded-full bg-gray-100 text-gray-800">
                            {selectedEntry.category}
                          </span>
                        </div>
                      )}
                      {selectedEntry.type && (
                        <div>
                          <label className="block text-sm font-medium text-gray-600">Type</label>
                          <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                            selectedEntry.type === 'debit' ? 'bg-red-100 text-red-800' : 'bg-green-100 text-green-800'
                          }`}>
                            {selectedEntry.type.charAt(0).toUpperCase() + selectedEntry.type.slice(1)}
                          </span>
                        </div>
                      )}
                      {selectedEntry.status && (
                        <div>
                          <label className="block text-sm font-medium text-gray-600">Status</label>
                          <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                            selectedEntry.status === 'completed' ? 'bg-green-100 text-green-800' :
                            selectedEntry.status === 'pending' ? 'bg-yellow-100 text-yellow-800' :
                            'bg-red-100 text-red-800'
                          }`}>
                            {selectedEntry.status.charAt(0).toUpperCase() + selectedEntry.status.slice(1)}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Account Information */}
                {(selectedEntry.customerId || selectedEntry.supplierId || selectedEntry.phone || selectedEntry.email) && (
                  <div className="border-b border-gray-200 pb-6">
                    <h4 className="text-md font-medium text-gray-900 mb-4">Account Information</h4>
                    <div className="grid grid-cols-2 gap-4">
                      {(selectedEntry.customerId || selectedEntry.supplierId) && (
                        <div>
                          <label className="block text-sm font-medium text-gray-600">Account Type</label>
                          <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                            selectedEntry.customerId ? 'bg-blue-100 text-blue-800' :
                            selectedEntry.supplierId ? 'bg-green-100 text-green-800' :
                            'bg-gray-100 text-gray-800'
                          }`}>
                            {selectedEntry.customerId ? 'Customer' : selectedEntry.supplierId ? 'Supplier' : 'Other'}
                          </span>
                        </div>
                      )}
                      {selectedEntry.phone && (
                        <div>
                          <label className="block text-sm font-medium text-gray-600">Phone</label>
                          <p className="text-sm text-gray-900">{selectedEntry.phone}</p>
                        </div>
                      )}
                      {selectedEntry.email && (
                        <div>
                          <label className="block text-sm font-medium text-gray-600">Email</label>
                          <p className="text-sm text-gray-900">{selectedEntry.email}</p>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Notes */}
                {selectedEntry.notes && (
                  <div>
                    <h4 className="text-md font-medium text-gray-900 mb-4">Notes</h4>
                    <p className="text-sm text-gray-900 bg-gray-50 p-3 rounded-md">
                      {selectedEntry.notes}
                    </p>
                  </div>
                )}

                {/* Source Information */}
                {(selectedEntry.source || selectedEntry.sourceId) && (
                  <div className="border-t border-gray-200 pt-6">
                    <h4 className="text-md font-medium text-gray-900 mb-4">Source Information</h4>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-600">Generated From</label>
                        <p className="text-sm text-gray-900 capitalize">
                          {selectedEntry.source || 'Manual Entry'}
                        </p>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-600">Source ID</label>
                        <p className="text-sm text-gray-900">
                          {selectedEntry.sourceId || 'N/A'}
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Modal Actions */}
              <div className="flex justify-end space-x-3 mt-6 pt-6 border-t border-gray-200">
                <button
                  onClick={() => {
                    setShowDetailModal(false);
                    setSelectedEntry(null);
                  }}
                  className="px-4 py-2 text-gray-700 bg-gray-100 rounded-md hover:bg-gray-200 transition-colors duration-200"
                >
                  Close
                </button>
                <button
                  onClick={() => {
                    // Format entry details for print
                    const entryHtml = `
                      <h2>Entry Details</h2>
                      <table style="width: 100%; border-collapse: collapse;">
                        <tr><td style="padding: 8px; border: 1px solid #ddd; font-weight: bold;">Date</td><td style="padding: 8px; border: 1px solid #ddd;">${selectedEntry.date ? new Date(selectedEntry.date).toLocaleDateString() : 'N/A'}</td></tr>
                        <tr><td style="padding: 8px; border: 1px solid #ddd; font-weight: bold;">Reference</td><td style="padding: 8px; border: 1px solid #ddd;">${selectedEntry.reference || 'N/A'}</td></tr>
                        <tr><td style="padding: 8px; border: 1px solid #ddd; font-weight: bold;">Description</td><td style="padding: 8px; border: 1px solid #ddd;">${selectedEntry.description || 'N/A'}</td></tr>
                        <tr><td style="padding: 8px; border: 1px solid #ddd; font-weight: bold;">Category</td><td style="padding: 8px; border: 1px solid #ddd;">${selectedEntry.category || 'N/A'}</td></tr>
                        <tr><td style="padding: 8px; border: 1px solid #ddd; font-weight: bold;">Type</td><td style="padding: 8px; border: 1px solid #ddd;">${selectedEntry.type ? selectedEntry.type.charAt(0).toUpperCase() + selectedEntry.type.slice(1) : 'N/A'}</td></tr>
                        <tr><td style="padding: 8px; border: 1px solid #ddd; font-weight: bold;">Amount</td><td style="padding: 8px; border: 1px solid #ddd;">${formatCurrency(selectedEntry.amount || 0)}</td></tr>
                        ${selectedEntry.status ? `<tr><td style="padding: 8px; border: 1px solid #ddd; font-weight: bold;">Status</td><td style="padding: 8px; border: 1px solid #ddd;">${selectedEntry.status.charAt(0).toUpperCase() + selectedEntry.status.slice(1)}</td></tr>` : ''}
                        ${selectedEntry.notes ? `<tr><td style="padding: 8px; border: 1px solid #ddd; font-weight: bold;">Notes</td><td style="padding: 8px; border: 1px solid #ddd;">${selectedEntry.notes}</td></tr>` : ''}
                      </table>
                    `;
                    handlePrint(entryHtml, 'Entry Details');
                  }}
                  className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors duration-200 flex items-center space-x-2"
                >
                  <PrinterIcon className="w-4 h-4" />
                  <span>Print</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default withConfirmDialog(Ledger);