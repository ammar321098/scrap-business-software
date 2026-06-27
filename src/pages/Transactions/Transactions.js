import React, { useState, useEffect } from 'react';
import { formatCurrency } from '../../utils/currency';
import Pagination from '../../components/Pagination';
import SearchFilters from '../../components/SearchFilters';
import TableActions from '../../components/TableActions';
import { exportToCSV, printData } from '../../components/ActionButtons';
import { 
  ClockIcon,
  MagnifyingGlassIcon,
  FunnelIcon,
  EyeIcon,
  DocumentTextIcon,
  CurrencyDollarIcon,
  ArrowUpIcon,
  ArrowDownIcon,
  CalendarIcon
} from '@heroicons/react/24/outline';

const Transactions = () => {
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedTransaction, setSelectedTransaction] = useState(null);
  const [showDetails, setShowDetails] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(20);
  const [selectedItems, setSelectedItems] = useState([]);

  // Advanced filters state
  const [filters, setFilters] = useState({
    type: '',
    status: '',
    paymentMethod: '',
    dateRange: { from: '', to: '' },
    amountRange: { min: '', max: '' }
  });

  const transactionTypes = [
    { id: 'all', name: 'All Transactions', color: 'gray' },
    { id: 'purchase', name: 'Purchases', color: 'blue' },
    { id: 'sale', name: 'Sales', color: 'green' },
    { id: 'expense', name: 'Expenses', color: 'red' },
    { id: 'payment', name: 'Payments', color: 'purple' },
    { id: 'receivable', name: 'Receivables (They owe us)', color: 'indigo' },
    { id: 'payable', name: 'Payables (We owe them)', color: 'orange' }
  ];

  useEffect(() => {
    loadData();
  }, []);

  // Reset pagination when search term or filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, filters]);

  const loadData = async () => {
    try {
      setLoading(true);
      const data = await window.electronAPI?.getTransactions?.() || [];
      setTransactions(data);
    } catch (error) {
      console.error('Error loading transactions:', error);
    } finally {
      setLoading(false);
    }
  };

  const getTransactionIcon = (type) => {
    switch (type) {
      case 'purchase': return ArrowDownIcon;
      case 'sale': return ArrowUpIcon;
      case 'expense': return DocumentTextIcon;
      case 'payment': return CurrencyDollarIcon;
      case 'receivable': return ArrowUpIcon;
      case 'payable': return ArrowDownIcon;
      default: return DocumentTextIcon;
    }
  };

  const getTransactionColor = (type) => {
    const typeConfig = transactionTypes.find(t => t.id === type);
    return typeConfig?.color || 'gray';
  };

  const getTransactionAmount = (transaction) => {
    if (transaction.type === 'purchase' || transaction.type === 'expense' || transaction.type === 'payable') {
      return -Math.abs(transaction.total_amount || transaction.amount || 0);
    }
    return Math.abs(transaction.total_amount || transaction.amount || 0);
  };

  const filteredTransactions = transactions.filter(transaction => {
    // Filter out advance payments (driver payments without is_salary_payment flag)
    const isAdvancePayment = transaction.type === 'payable' && 
                            transaction.description?.toLowerCase().includes('salary') &&
                            !transaction.is_salary_payment;
    
    if (isAdvancePayment) {
      return false; // Exclude advance payments from transaction history
    }
    
    const matchesSearch = 
      transaction.description?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      transaction.reference_no?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      transaction.notes?.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesType = !filters.type || transaction.type === filters.type;
    
    const matchesDate = (() => {
      if (!filters.dateRange.from && !filters.dateRange.to) return true;
      const transactionDate = new Date(transaction.date);
      const fromDate = filters.dateRange.from ? new Date(filters.dateRange.from) : null;
      const toDate = filters.dateRange.to ? new Date(filters.dateRange.to) : null;
      
      if (fromDate && toDate) {
        return transactionDate >= fromDate && transactionDate <= toDate;
      } else if (fromDate) {
        return transactionDate >= fromDate;
      } else if (toDate) {
        return transactionDate <= toDate;
      }
      return true;
    })();

    const matchesStatus = !filters.status || transaction.status === filters.status;
    const matchesPaymentMethod = !filters.paymentMethod || transaction.payment_method === filters.paymentMethod;

    // Amount range filter
    const currentAmount = parseFloat(transaction.total_amount || transaction.amount || 0);
    const matchesAmountMin = !filters.amountRange.min || currentAmount >= parseFloat(filters.amountRange.min);
    const matchesAmountMax = !filters.amountRange.max || currentAmount <= parseFloat(filters.amountRange.max);

    return matchesSearch && matchesType && matchesDate && matchesStatus && matchesPaymentMethod && 
           matchesAmountMin && matchesAmountMax;
  });

  const sortedTransactions = filteredTransactions.sort((a, b) => 
    new Date(b.date) - new Date(a.date)
  );

  const totalPages = Math.ceil(sortedTransactions.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const currentTransactions = sortedTransactions.slice(startIndex, endIndex);

  const getTotalAmount = (type) => {
    return filteredTransactions
      .filter(t => type === 'all' || t.type === type)
      .reduce((sum, t) => sum + getTransactionAmount(t), 0);
  };

  // Filter options
  const getFilterOptions = () => {
    return [
      {
        id: 'type',
        label: 'Type',
        type: 'select',
        value: filters.type,
        options: [
          { value: '', label: 'All Types' },
          { value: 'purchase', label: 'Purchases' },
          { value: 'sale', label: 'Sales' },
          { value: 'expense', label: 'Expenses' },
          { value: 'payment', label: 'Payments' },
          { value: 'receivable', label: 'Receivables' },
          { value: 'payable', label: 'Payables' }
        ]
      },
      {
        id: 'status',
        label: 'Status',
        type: 'select',
        value: filters.status,
        options: [
          { value: '', label: 'All Status' },
          { value: 'completed', label: 'Completed' },
          { value: 'pending', label: 'Pending' },
          { value: 'failed', label: 'Failed' }
        ]
      },
      {
        id: 'paymentMethod',
        label: 'Payment Method',
        type: 'select',
        value: filters.paymentMethod,
        options: [
          { value: '', label: 'All Methods' },
          { value: 'cash', label: 'Cash' },
          { value: 'bank_transfer', label: 'Bank Transfer' },
          { value: 'check', label: 'Check' },
          { value: 'card', label: 'Card' }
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
  const handlePageChange = (page) => {
    setCurrentPage(page);
  };

  const handleItemsPerPageChange = (newItemsPerPage) => {
    setItemsPerPage(newItemsPerPage);
    setCurrentPage(1);
  };

  const handleFilterChange = (filterId, value) => {
    setFilters(prev => ({
      ...prev,
      [filterId]: value
    }));
  };

  const handleClearFilters = () => {
    setFilters({
      type: '',
      status: '',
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
      setSelectedItems([...currentTransactions]);
    } else {
      setSelectedItems([]);
    }
  };

  // Action handlers
  const handleBulkExport = () => {
    const dataToExport = selectedItems.length > 0 ? selectedItems : filteredTransactions;
    const filename = selectedItems.length > 0 ? 'selected_transactions_data.csv' : 'transactions_data.csv';
    
    const headers = ['Date', 'Description', 'Amount', 'Type', 'Reference', 'Payment Method', 'Notes'];
    exportToCSV(dataToExport, filename, headers);
  };

  const handleBulkPrint = async () => {
    const dataToPrint = selectedItems.length > 0 ? selectedItems : filteredTransactions;
    const reportTitle = 'Transaction History Report';
    
    const printDataArray = dataToPrint.map(item => ({
      'Date': item.date || '',
      'Description': item.description || '',
      'Amount': formatCurrency(item.amount || item.total_amount || 0),
      'Type': item.type || '',
      'Reference': item.reference_no || '',
      'Payment Method': item.payment_method || '',
      'Notes': item.notes || ''
    }));
    
    try {
      await printData(reportTitle, printDataArray);
    } catch (error) {
      console.error('Print error:', error);
      alert('Error printing data. Please try again.');
    }
  };

  const handleViewAll = () => {
    setSelectedItems([]);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading transaction history...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {transactionTypes.slice(0, 4).map((type) => (
          <div key={type.id} className="bg-white p-4 rounded-lg shadow border-l-4 border-gray-300">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <ClockIcon className="h-6 w-6 text-gray-400" />
              </div>
              <div className="ml-3 w-0 flex-1">
                <dl>
                  <dt className="text-sm font-medium text-gray-500 truncate">{type.name}</dt>
                  <dd className="text-lg font-medium text-gray-900">
                    {formatCurrency(getTotalAmount(type.id))}
                  </dd>
                </dl>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Search and Filter Bar */}
      <SearchFilters
        searchTerm={searchTerm}
        onSearchChange={setSearchTerm}
        filters={getFilterOptions()}
        onFilterChange={handleFilterChange}
        onClearFilters={handleClearFilters}
        placeholder="Search transactions..."
        showAdvancedFilters={true}
      />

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
      <div className="flex items-center justify-between mb-4">
        <div className="text-sm text-gray-600">
          Total transactions: {filteredTransactions.length}
        </div>
        <div className="text-sm font-medium text-blue-600">
          {formatCurrency(getTotalAmount('all'))}
        </div>
      </div>

      {/* Transactions Table */}
      <div className="bg-white rounded-lg shadow overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  <input
                    type="checkbox"
                    checked={selectedItems.length === currentTransactions.length && currentTransactions.length > 0}
                    onChange={(e) => handleSelectAll(e.target.checked)}
                    className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                  />
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Transaction
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Type
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Date
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Amount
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
              {currentTransactions.map((transaction) => {
                const Icon = getTransactionIcon(transaction.type);
                const amount = getTransactionAmount(transaction);
                const isPositive = amount >= 0;
                
                return (
                  <tr key={transaction.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <input
                        type="checkbox"
                        checked={selectedItems.some(selectedItem => selectedItem.id === transaction.id)}
                        onChange={(e) => handleItemSelect(transaction, e.target.checked)}
                        className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                      />
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center">
                        <div className="flex-shrink-0 h-10 w-10">
                          <div className={`h-10 w-10 rounded-full bg-${getTransactionColor(transaction.type)}-100 flex items-center justify-center`}>
                            <Icon className={`h-5 w-5 text-${getTransactionColor(transaction.type)}-600`} />
                          </div>
                        </div>
                        <div className="ml-4">
                          <div className="text-sm font-medium text-gray-900">
                            {transaction.description || `${transaction.type.charAt(0).toUpperCase() + transaction.type.slice(1)} Transaction`}
                          </div>
                          <div className="text-sm text-gray-500">
                            {transaction.reference_no && `Ref: ${transaction.reference_no}`}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full bg-${getTransactionColor(transaction.type)}-100 text-${getTransactionColor(transaction.type)}-800`}>
                        {transaction.type}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-gray-900">
                        {new Date(transaction.date).toLocaleDateString()}
                      </div>
                      <div className="text-sm text-gray-500">
                        {new Date(transaction.date).toLocaleTimeString()}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className={`text-sm font-medium ${isPositive ? 'text-green-600' : 'text-red-600'}`}>
                        {isPositive ? '+' : ''}{formatCurrency(Math.abs(amount))}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                        transaction.status === 'completed' ? 'bg-green-100 text-green-800' :
                        transaction.status === 'pending' ? 'bg-yellow-100 text-yellow-800' :
                        'bg-red-100 text-red-800'
                      }`}>
                        {transaction.status}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                      <button
                        onClick={() => {
                          setSelectedTransaction(transaction);
                          setShowDetails(true);
                        }}
                        className="text-blue-600 hover:text-blue-900"
                      >
                        <EyeIcon className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pagination */}
      <Pagination
        currentPage={currentPage}
        totalPages={totalPages}
        onPageChange={handlePageChange}
        itemsPerPage={itemsPerPage}
        totalItems={filteredTransactions.length}
        onItemsPerPageChange={handleItemsPerPageChange}
      />

      {/* Transaction Details Modal */}
      {showDetails && selectedTransaction && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
          <div className="relative top-20 mx-auto p-5 border w-11/12 md:w-3/4 lg:w-1/2 shadow-lg rounded-md bg-white">
            <div className="mt-3">
              <h3 className="text-lg font-medium text-gray-900 mb-4">Transaction Details</h3>
              
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Type</label>
                    <p className="mt-1 text-sm text-gray-900">{selectedTransaction.type}</p>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Reference</label>
                    <p className="mt-1 text-sm text-gray-900">{selectedTransaction.reference_no || 'N/A'}</p>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700">Description</label>
                  <p className="mt-1 text-sm text-gray-900">{selectedTransaction.description || 'N/A'}</p>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Amount</label>
                    <p className="mt-1 text-sm text-gray-900">{formatCurrency(selectedTransaction.amount || 0)}</p>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Total Amount</label>
                    <p className="mt-1 text-sm text-gray-900">{formatCurrency(selectedTransaction.total_amount || 0)}</p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Date</label>
                    <p className="mt-1 text-sm text-gray-900">{new Date(selectedTransaction.date).toLocaleDateString()}</p>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Status</label>
                    <p className="mt-1 text-sm text-gray-900">{selectedTransaction.status}</p>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700">Payment Method</label>
                  <p className="mt-1 text-sm text-gray-900">{selectedTransaction.payment_method || 'N/A'}</p>
                </div>

                {selectedTransaction.notes && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Notes</label>
                    <p className="mt-1 text-sm text-gray-900">{selectedTransaction.notes}</p>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Created</label>
                    <p className="mt-1 text-sm text-gray-900">
                      {new Date(selectedTransaction.created_at).toLocaleString()}
                    </p>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Updated</label>
                    <p className="mt-1 text-sm text-gray-900">
                      {new Date(selectedTransaction.updated_at).toLocaleString()}
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex justify-end pt-4">
                <button
                  onClick={() => setShowDetails(false)}
                  className="px-4 py-2 bg-gray-600 text-white rounded-md hover:bg-gray-700"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Transactions;

