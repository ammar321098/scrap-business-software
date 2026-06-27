import React, { useState, useEffect } from 'react';
import { formatCurrency } from '../../utils/currency';
import withConfirmDialog from '../../components/withConfirmDialog';
import Pagination from '../../components/Pagination';
import SearchFilters from '../../components/SearchFilters';
import TableActions from '../../components/TableActions';
import { exportToCSV, printData } from '../../components/ActionButtons';
import { EyeIcon, CurrencyDollarIcon } from '@heroicons/react/24/outline';

const Expenses = ({ confirmDialog, onViewDetails }) => {
  const [expenses, setExpenses] = useState([]);
  const [categories, setCategories] = useState([]);
  const [bankAccounts, setBankAccounts] = useState([]);
  const [cashBalance, setCashBalance] = useState(0);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [showPaymentForm, setShowPaymentForm] = useState(false);
  const [selectedExpense, setSelectedExpense] = useState(null);
  const [submittingPayment, setSubmittingPayment] = useState(false);
  const [paymentData, setPaymentData] = useState({
    amount: '',
    date: new Date().toISOString().split('T')[0],
    paymentMethod: 'cash',
    paymentAccountId: '', // Bank account ID or 'cash'
    notes: ''
  });

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(25);
  const [selectedItems, setSelectedItems] = useState([]);
  
  // Advanced filters state
  const [filters, setFilters] = useState({
    status: '',
    category: '',
    paymentMethod: '',
    dateRange: { from: '', to: '' },
    amountRange: { min: '', max: '' }
  });

  useEffect(() => {
    loadData();
  }, []);

  // Reset form data when form is opened/closed
  useEffect(() => {
    if (showPaymentForm && selectedExpense) {
      const remainingAmount = selectedExpense.status === 'paid' ? 0 : (parseFloat(selectedExpense.amount) || 0);
      setPaymentData({
        amount: remainingAmount > 0 ? remainingAmount.toString() : '',
        date: new Date().toISOString().split('T')[0],
        paymentMethod: 'cash',
        paymentAccountId: '',
        notes: ''
      });
    }
  }, [showPaymentForm, selectedExpense]);

  // Reset pagination when search term or filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, filters]);

  const loadData = async () => {
    try {
      setLoading(true);
      
      let expensesData = [];
      let categoriesData = [];
      let bankAccountsData = [];
      let cashBalanceData = 0;
      
      try {
        expensesData = await window.electronAPI?.storageGetAll?.('expenses') || [];
      } catch (error) {
        console.error('Error loading expenses:', error);
      }
      
      try {
        categoriesData = await window.electronAPI?.storageGetAll?.('expense_categories') || [];
      } catch (error) {
        console.error('Error loading categories:', error);
      }
      
      try {
        bankAccountsData = await window.electronAPI?.getBankAccounts?.() || [];
        // Filter to show only owner bank accounts and cash accounts for payment
        const paymentAccounts = bankAccountsData.filter(acc => {
          const accountType = acc.account_type || acc.accountType;
          // Include cash accounts
          if (accountType === 'cash') return true;
          // Include owner banks (non-cash accounts where isOwner is not false)
          return acc.isOwner !== false && acc.is_owner !== false;
        });
        bankAccountsData = paymentAccounts;
      } catch (error) {
        console.error('Error loading bank accounts:', error);
      }
      
      try {
        // Calculate cash balance from all cash accounts
        const allBankAccounts = await window.electronAPI?.getBankAccounts?.() || [];
        const cashAccounts = allBankAccounts.filter(acc => {
          const accountType = acc.account_type || acc.accountType;
          return accountType === 'cash';
        });
        cashBalanceData = cashAccounts.reduce((sum, acc) => {
          return sum + (parseFloat(acc.current_balance) || parseFloat(acc.currentBalance) || 0);
        }, 0);
      } catch (error) {
        console.error('Error loading cash balance:', error);
      }
      
      // Filter out vehicle rent expenses - they should be handled as payables or transactions
      const filteredExpenses = expensesData.filter(expense => {
        // Exclude vehicle rent expenses (they are handled differently)
        const isVehicleRent = expense.category === 'Vehicle Rent' || 
                             expense.description?.toLowerCase().includes('vehicle rent') ||
                             expense.notes?.toLowerCase().includes('vehicle rent');
        return !isVehicleRent;
      });
      
      setExpenses(filteredExpenses);
      setCategories(categoriesData);
      setBankAccounts(bankAccountsData);
      setCashBalance(cashBalanceData);
    } catch (error) {
      console.error('Error loading data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handlePayment = async (e) => {
    e.preventDefault();
    if (submittingPayment) return;

    const amount = parseFloat(paymentData.amount);
    const paymentAccountId = paymentData.paymentAccountId;
    
    // Validate payment account selection
    if (!paymentAccountId) {
      confirmDialog.confirmAction({
        title: 'Payment Account Required',
        message: 'Please select a payment account (Bank or Cash)',
        type: 'warning',
        confirmText: 'OK',
        onConfirm: () => {}
      });
      return;
    }
    
    // Get available balance for the selected payment account
    let availableBalance = 0;
    let paymentAccountName = '';
    
    if (paymentAccountId === 'cash') {
      availableBalance = cashBalance;
      paymentAccountName = 'Cash';
    } else {
      const bankAccount = bankAccounts.find(acc => acc.id == paymentAccountId);
      if (!bankAccount) {
        confirmDialog.confirmAction({
          title: 'Bank Account Not Found',
          message: 'Selected bank account not found. Please select a different account.',
          type: 'error',
          confirmText: 'OK',
          onConfirm: () => {}
        });
        return;
      }
      availableBalance = parseFloat(bankAccount.current_balance) || parseFloat(bankAccount.currentBalance) || 0;
      paymentAccountName = bankAccount.accountName || bankAccount.name || 'Bank Account';
    }
    
    // Validate sufficient balance
    if (amount > availableBalance) {
      confirmDialog.confirmAction({
        title: 'Insufficient Balance',
        message: `Insufficient balance in ${paymentAccountName}!\n\nRequired: ${formatCurrency(amount)}\nAvailable: ${formatCurrency(availableBalance)}\nShortfall: ${formatCurrency(amount - availableBalance)}\n\nPlease reduce the payment amount or select a different payment account.`,
        type: 'warning',
        confirmText: 'OK',
        onConfirm: () => {}
      });
      return;
    }
    
    const expenseAmount = parseFloat(selectedExpense.amount) || 0;
    const remainingAmount = expenseAmount - amount;
    
    confirmDialog.confirmUpdate({
      title: 'Confirm Payment',
      message: `Are you sure you want to pay ${formatCurrency(amount)} for expense "${selectedExpense.title}" from ${paymentAccountName}?\n\nExpense Amount: ${formatCurrency(expenseAmount)}\nPayment Amount: ${formatCurrency(amount)}\nRemaining: ${formatCurrency(remainingAmount)}\n\nAvailable Balance: ${formatCurrency(availableBalance)}\nRemaining after payment: ${formatCurrency(availableBalance - amount)}`,
      itemName: selectedExpense.title,
      onConfirm: async () => {
        setSubmittingPayment(true);
        try {
          // Create transaction for expense payment
          const transactionData = {
            type: 'expense',
            date: paymentData.date,
            description: `Payment for expense: ${selectedExpense.title}`,
            amount: amount,
            total_amount: amount,
            payment_method: paymentData.paymentMethod,
            notes: paymentData.notes || `Expense: ${selectedExpense.title} - ${selectedExpense.category || 'N/A'}`,
            from_account_type: paymentAccountId === 'cash' ? 'cash' : 'bank',
            from_account_id: paymentAccountId === 'cash' ? null : paymentAccountId,
            to_account_type: null,
            to_account_id: null,
            source: 'expense',
            sourceId: selectedExpense.id,
            skip_balance_update: false
          };

          // Add transaction
          await window.electronAPI?.addTransaction?.(transactionData);
          
          // Update expense status based on payment
          const newStatus = remainingAmount <= 0 ? 'paid' : 
                           (selectedExpense.status === 'pending' ? 'partial' : 
                            (selectedExpense.status === 'partial' || selectedExpense.status === 'paid' ? 'paid' : 'partial'));
          
          // Update expense with new status
          await window.electronAPI?.storageUpdate?.('expenses', selectedExpense.id, {
            status: newStatus,
            updated_at: new Date().toISOString()
          });
          
          // Reload data to reflect changes
          await loadData();
          
          // Close form immediately after successful payment
          setPaymentData({
            amount: '',
            date: new Date().toISOString().split('T')[0],
            paymentMethod: 'cash',
            paymentAccountId: '',
            notes: ''
          });
          
          setShowPaymentForm(false);
          setSelectedExpense(null);
          
          // Show success message after form is closed
          confirmDialog.confirmAction({
            title: 'Payment Successful',
            message: `Payment processed successfully!\n\n${formatCurrency(amount)} paid for expense "${selectedExpense.title}" from ${paymentAccountName}\n\nExpense status updated to: ${newStatus.charAt(0).toUpperCase() + newStatus.slice(1)}`,
            type: 'success',
            confirmText: 'OK',
            onConfirm: () => {}
          });
        } catch (error) {
          console.error('Error processing payment:', error);
          confirmDialog.confirmAction({
            title: 'Payment Error',
            message: `Error processing payment: ${error.message || 'Please try again.'}`,
            type: 'error',
            confirmText: 'OK',
            onConfirm: () => {
              setSubmittingPayment(false);
            }
          });
        } finally {
          setSubmittingPayment(false);
        }
      }
    });
  };

  // Get expenses data
  const getCurrentData = () => {
    return expenses;
  };

  // Advanced filtering logic
  const filteredData = getCurrentData().filter(expense => {
    let matchesSearch = true;
    if (searchTerm) {
      matchesSearch = expense.title?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                     expense.description?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                     expense.vendor?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                     expense.receiptNumber?.toLowerCase().includes(searchTerm.toLowerCase());
    }

    const matchesStatus = !filters.status || expense.status === filters.status;
    const matchesCategory = !filters.category || expense.category === filters.category;
    const matchesPaymentMethod = !filters.paymentMethod || expense.paymentMethod === filters.paymentMethod;

    const expenseDate = expense.date;
    const matchesDateRange = !filters.dateRange.from || !expenseDate || 
      new Date(expenseDate) >= new Date(filters.dateRange.from);
    const matchesDateRangeTo = !filters.dateRange.to || !expenseDate || 
      new Date(expenseDate) <= new Date(filters.dateRange.to);

    const currentAmount = parseFloat(expense.amount || 0);
    const matchesAmountMin = !filters.amountRange.min || currentAmount >= parseFloat(filters.amountRange.min);
    const matchesAmountMax = !filters.amountRange.max || currentAmount <= parseFloat(filters.amountRange.max);

    return matchesSearch && matchesStatus && matchesCategory && matchesPaymentMethod && 
           matchesDateRange && matchesDateRangeTo && matchesAmountMin && matchesAmountMax;
  });

  // Pagination logic
  const totalPages = Math.ceil(filteredData.length / itemsPerPage);
  const safeCurrentPage = Math.min(currentPage, Math.max(1, totalPages));
  const startIndex = (safeCurrentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const paginatedData = filteredData.slice(startIndex, endIndex);

  const totalAmount = filteredData.reduce((sum, expense) => sum + (parseFloat(expense.amount) || 0), 0);
  const pendingAmount = filteredData.filter(e => e.status === 'pending').reduce((sum, expense) => sum + (parseFloat(expense.amount) || 0), 0);

  // Filter options
  const getFilterOptions = () => {
    const paymentMethods = [...new Set(expenses.map(e => e.paymentMethod).filter(Boolean))];
    
    return [
      {
        id: 'status',
        label: 'Status',
        type: 'select',
        value: filters.status,
        options: [
          { value: '', label: 'All Statuses' },
          { value: 'pending', label: 'Pending' },
          { value: 'partial', label: 'Partial' },
          { value: 'paid', label: 'Paid' },
          { value: 'approved', label: 'Approved' },
          { value: 'rejected', label: 'Rejected' },
          { value: 'cancelled', label: 'Cancelled' }
        ]
      },
      {
        id: 'category',
        label: 'Category',
        type: 'select',
        value: filters.category,
        options: [
          { value: '', label: 'All Categories' },
          ...categories.map(cat => ({ value: cat.name, label: cat.name }))
        ]
      },
      {
        id: 'paymentMethod',
        label: 'Payment Method',
        type: 'select',
        value: filters.paymentMethod,
        options: [
          { value: '', label: 'All Methods' },
          ...paymentMethods.map(method => ({ value: method, label: method }))
        ]
      },
      {
        id: 'amountRange',
        label: 'Amount Range',
        type: 'numberRange',
        value: filters.amountRange
      },
      {
        id: 'dateRange',
        label: 'Date Range',
        type: 'dateRange',
        value: filters.dateRange
      }
    ];
  };

  // Handler functions
  const handlePageChange = (page) => setCurrentPage(page);
  const handleItemsPerPageChange = (newItemsPerPage) => {
    setItemsPerPage(newItemsPerPage);
    setCurrentPage(1);
  };
  const handleFilterChange = (filterId, value) => {
    setFilters(prev => ({ ...prev, [filterId]: value }));
  };
  const handleClearFilters = () => {
    setFilters({
      status: '',
      category: '',
      paymentMethod: '',
      dateRange: { from: '', to: '' },
      amountRange: { min: '', max: '' }
    });
  };
  const handleItemSelect = (item, isSelected) => {
    if (isSelected) {
      setSelectedItems(prev => [...prev, item]);
    } else {
      setSelectedItems(prev => prev.filter(selectedItem => selectedItem.id !== item.id));
    }
  };
  const handleSelectAll = (isSelected) => {
    if (isSelected) {
      setSelectedItems([...paginatedData]);
    } else {
      setSelectedItems([]);
    }
  };

  // Action handlers
  const handleBulkExport = () => {
    const dataToExport = selectedItems.length > 0 ? selectedItems : filteredData;
    const filename = selectedItems.length > 0 ? 'selected_expenses_data.csv' : 'expenses_data.csv';
    const headers = ['Title', 'Description', 'Amount', 'Category', 'Date', 'Status', 'Payment Method', 'Vendor', 'Receipt Number'];
    exportToCSV(dataToExport, filename, headers);
  };

  const handleBulkPrint = async () => {
    const dataToPrint = selectedItems.length > 0 ? selectedItems : filteredData;
    const reportTitle = 'Expenses Report';
    
    const printDataArray = dataToPrint.map(expense => ({
      'Title': expense.title || '',
      'Description': expense.description || '',
      'Amount': formatCurrency(expense.amount || 0),
      'Category': expense.category || '',
      'Date': expense.date ? new Date(expense.date).toLocaleDateString() : '',
      'Status': expense.status || '',
      'Payment Method': expense.paymentMethod || '',
      'Vendor': expense.vendor || '',
      'Receipt Number': expense.receiptNumber || ''
    }));
    
    try {
      await printData(reportTitle, printDataArray);
    } catch (error) {
      console.error('Print error:', error);
      alert('Error printing data. Please try again.');
    }
  };

  const handleViewAll = () => setSelectedItems([]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading expenses...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Search and Filter Bar */}
      <SearchFilters
        searchTerm={searchTerm}
        onSearchChange={setSearchTerm}
        filters={getFilterOptions()}
        onFilterChange={handleFilterChange}
        onClearFilters={handleClearFilters}
        placeholder="Search expenses..."
        showAdvancedFilters={true}
      />

      <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded px-3 py-2 mb-2">
        Expenses recorded here are included in reports and Ledger. Do not record the same payment again in <strong>Cashbook → Expense</strong>, or it will be double-counted.
      </p>

      {/* Table Actions */}
      <TableActions
        selectedItems={selectedItems}
        onBulkAction={handleBulkExport}
        onView={handleViewAll}
        onPrint={handleBulkPrint}
        onExport={handleBulkExport}
        availableActions={['view', 'print', 'export']}
        showBulkActions={true}
      />

      {/* Summary Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white p-4 rounded-lg shadow border-l-4 border-red-500">
          <div className="flex items-center">
            <CurrencyDollarIcon className="h-8 w-8 text-red-500 mr-3" />
            <div>
              <div className="text-sm font-medium text-gray-500">Total Expenses</div>
              <div className="text-lg font-semibold text-gray-900">{formatCurrency(totalAmount)}</div>
            </div>
          </div>
        </div>
        <div className="bg-white p-4 rounded-lg shadow border-l-4 border-yellow-500">
          <div className="flex items-center">
            <CurrencyDollarIcon className="h-8 w-8 text-yellow-500 mr-3" />
            <div>
              <div className="text-sm font-medium text-gray-500">Pending Expenses</div>
              <div className="text-lg font-semibold text-gray-900">{formatCurrency(pendingAmount)}</div>
            </div>
          </div>
        </div>
        <div className="bg-white p-4 rounded-lg shadow border-l-4 border-blue-500">
          <div className="flex items-center">
            <CurrencyDollarIcon className="h-8 w-8 text-blue-500 mr-3" />
            <div>
              <div className="text-sm font-medium text-gray-500">Total Records</div>
              <div className="text-lg font-semibold text-gray-900">{filteredData.length}</div>
            </div>
          </div>
        </div>
      </div>

      {/* Data Table */}
      <div className="bg-white rounded-lg shadow overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  <input
                    type="checkbox"
                    checked={selectedItems.length === paginatedData.length && paginatedData.length > 0}
                    onChange={(e) => handleSelectAll(e.target.checked)}
                    className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                  />
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Expense Details
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Category
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Amount
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Date
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Status
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {paginatedData.map((expense) => (
                <tr key={expense.id} className="hover:bg-gray-50">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <input
                      type="checkbox"
                      checked={selectedItems.some(selectedItem => selectedItem.id === expense.id)}
                      onChange={(e) => handleItemSelect(expense, e.target.checked)}
                      className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                    />
                  </td>
                  <td className="px-6 py-4">
                    <div>
                      <div className="text-sm font-medium text-gray-900">{expense.title}</div>
                      <div className="text-sm text-gray-500">{expense.description || 'No description'}</div>
                      {expense.vendor && (
                        <div className="text-xs text-gray-400">Vendor: {expense.vendor}</div>
                      )}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className="inline-flex px-2 py-1 text-xs font-semibold rounded-full bg-blue-100 text-blue-800">
                      {expense.category || 'N/A'}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm font-medium text-gray-900">{formatCurrency(expense.amount || 0)}</div>
                    <div className="text-xs text-gray-500">{expense.paymentMethod || 'N/A'}</div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {expense.date ? new Date(expense.date).toLocaleDateString() : 'N/A'}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                      expense.status === 'paid' ? 'bg-green-100 text-green-800' :
                      expense.status === 'pending' ? 'bg-yellow-100 text-yellow-800' :
                      expense.status === 'approved' ? 'bg-blue-100 text-blue-800' :
                      expense.status === 'partial' ? 'bg-orange-100 text-orange-800' :
                      expense.status === 'rejected' ? 'bg-red-100 text-red-800' :
                      'bg-gray-100 text-gray-800'
                    }`}>
                      {expense.status ? expense.status.charAt(0).toUpperCase() + expense.status.slice(1) : 'Pending'}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                    <div className="flex space-x-2">
                      <button
                        onClick={() => onViewDetails && onViewDetails(expense)}
                        className="text-blue-600 hover:text-blue-900 font-medium"
                      >
                        View Details
                      </button>
                      {expense.status !== 'paid' && (
                        <button
                          onClick={() => {
                            setSelectedExpense(expense);
                            const remainingAmount = parseFloat(expense.amount) || 0;
                            setPaymentData({
                              amount: remainingAmount > 0 ? remainingAmount.toString() : '',
                              date: new Date().toISOString().split('T')[0],
                              paymentMethod: 'cash',
                              paymentAccountId: '',
                              notes: ''
                            });
                            setShowPaymentForm(true);
                          }}
                          className="text-red-600 hover:text-red-900"
                        >
                          Pay Expense
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      
      {/* Pagination */}
      <Pagination
        currentPage={safeCurrentPage}
        totalPages={totalPages}
        onPageChange={handlePageChange}
        itemsPerPage={itemsPerPage}
        totalItems={filteredData.length}
        onItemsPerPageChange={handleItemsPerPageChange}
      />

      {/* Payment Form Modal */}
      {showPaymentForm && selectedExpense && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
          <div className="relative top-20 mx-auto p-5 border w-11/12 md:w-3/4 lg:w-1/2 shadow-lg rounded-md bg-white">
            <div className="mt-3">
              <h3 className="text-lg font-medium text-gray-900 mb-4">
                Pay Expense - {selectedExpense.title}
              </h3>
              
              <div className="mb-4 p-4 bg-gray-50 rounded-md">
                <div className="text-sm text-gray-600">Expense Amount:</div>
                <div className="text-lg font-medium text-red-600">
                  {formatCurrency(selectedExpense.amount || 0)}
                </div>
                <div className="text-xs text-gray-500 mt-1">
                  Status: {selectedExpense.status ? selectedExpense.status.charAt(0).toUpperCase() + selectedExpense.status.slice(1) : 'Pending'}
                </div>
              </div>

              <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-md">
                <div className="text-sm text-blue-800">
                  <strong>Business Logic:</strong>
                  <div>
                    <p className="mb-2">💰 <strong>Expense Payment:</strong> Paying an expense reduces your cash/bank balance</p>
                    <p className="text-xs text-blue-700">When you make a payment, the expense status will be updated to "Paid" if fully paid, or "Partial" if partially paid.</p>
                  </div>
                </div>
              </div>
              
              <form 
                key={`expenses-${selectedExpense?.id || 'none'}`}
                onSubmit={handlePayment} 
                className="space-y-4"
              >
                <div>
                  <label className="block text-sm font-medium text-gray-700">Amount *</label>
                  <input
                    type="number"
                    step="1"
                    min="0"
                    required
                    max={parseFloat(selectedExpense?.amount || 0)}
                    value={paymentData.amount}
                    disabled={submittingPayment}
                    onChange={(e) => {
                      const value = e.target.value;
                      if (value === '' || /^\d+$/.test(value)) {
                        setPaymentData(prevData => ({
                          ...prevData,
                          amount: value
                        }));
                      }
                    }}
                    placeholder="Enter amount"
                    className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  {selectedExpense?.amount && (
                    <p className="mt-1 text-sm text-gray-500">
                      Expense amount: {formatCurrency(selectedExpense.amount)}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700">Date *</label>
                  <input
                    type="date"
                    required
                    value={paymentData.date}
                    disabled={submittingPayment}
                    onChange={(e) => setPaymentData({...paymentData, date: e.target.value})}
                    className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700">Payment Account *</label>
                  <select
                    value={paymentData.paymentAccountId}
                    disabled={submittingPayment}
                    required
                    onChange={(e) => {
                      const accountId = e.target.value;
                      let paymentMethod = 'cash';
                      if (accountId !== 'cash') {
                        paymentMethod = 'bank_transfer';
                      }
                      setPaymentData({...paymentData, paymentAccountId: accountId, paymentMethod: paymentMethod});
                    }}
                    className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="">Select Payment Account</option>
                    <option value="cash">💵 Cash (Balance: {formatCurrency(cashBalance)})</option>
                    {bankAccounts
                      .filter(acc => {
                        // Exclude cash accounts since we have a dedicated Cash option above
                        const accountType = acc.account_type || acc.accountType;
                        return accountType !== 'cash';
                      })
                      .map(acc => {
                        const accountName = acc.accountName || acc.name || 'Bank Account';
                        const bankName = acc.bankName || '';
                        const balance = parseFloat(acc.current_balance) || parseFloat(acc.currentBalance) || 0;
                        return (
                          <option key={acc.id} value={acc.id}>
                            🏦 {accountName}{bankName ? ' - ' + bankName : ''} (Balance: {formatCurrency(balance)})
                          </option>
                        );
                      })}
                  </select>
                  {!paymentData.paymentAccountId && (
                    <p className="mt-1 text-sm text-yellow-600">⚠️ Please select where you want to pay from</p>
                  )}
                  {paymentData.paymentAccountId && (
                    <p className="mt-1 text-sm text-blue-600">
                      ✓ Paying from: {paymentData.paymentAccountId === 'cash' ? 'Cash' : (bankAccounts.find(acc => acc.id == paymentData.paymentAccountId)?.accountName || bankAccounts.find(acc => acc.id == paymentData.paymentAccountId)?.name || 'Bank Account')}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700">Payment Method</label>
                  <select
                    value={paymentData.paymentMethod}
                    disabled={submittingPayment}
                    onChange={(e) => setPaymentData({...paymentData, paymentMethod: e.target.value})}
                    className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="cash">Cash</option>
                    <option value="bank_transfer">Bank Transfer</option>
                    <option value="check">Check</option>
                    <option value="credit_card">Credit Card</option>
                    <option value="debit_card">Debit Card</option>
                    <option value="digital_wallet">Digital Wallet</option>
                    <option value="other">Other</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700">Notes</label>
                  <textarea
                    value={paymentData.notes}
                    disabled={submittingPayment}
                    onChange={(e) => setPaymentData({...paymentData, notes: e.target.value})}
                    rows={3}
                    className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div className="flex justify-end space-x-3 pt-4">
                  <button
                    type="button"
                    disabled={submittingPayment}
                    onClick={() => {
                      setShowPaymentForm(false);
                      setSelectedExpense(null);
                      setSubmittingPayment(false);
                      setPaymentData({
                        amount: '',
                        date: new Date().toISOString().split('T')[0],
                        paymentMethod: 'cash',
                        paymentAccountId: '',
                        notes: ''
                      });
                    }}
                    className={`px-4 py-2 border border-gray-300 rounded-md ${
                      submittingPayment 
                        ? 'text-gray-400 cursor-not-allowed' 
                        : 'text-gray-700 hover:bg-gray-50'
                    }`}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submittingPayment}
                    className={`px-4 py-2 text-white rounded-md ${
                      submittingPayment 
                        ? 'bg-gray-400 cursor-not-allowed'
                        : 'bg-red-600 hover:bg-red-700'
                    }`}
                  >
                    {submittingPayment ? 'Processing...' : 'Pay Expense'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default withConfirmDialog(Expenses);

