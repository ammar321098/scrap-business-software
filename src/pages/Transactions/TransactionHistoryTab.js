import React, { useState, useEffect } from 'react';
import { formatCurrency } from '../../utils/currency';
import Pagination from '../../components/Pagination';
import SearchFilters from '../../components/SearchFilters';
import TableActions from '../../components/TableActions';
import { exportToCSV, printData } from '../../components/ActionButtons';
import { ArrowPathIcon } from '@heroicons/react/24/outline';

const TransactionHistoryTab = ({ transactions: transactionsProp, onRefresh }) => {
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const usePropTransactions = transactionsProp != null;
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(25);
  const [selectedItems, setSelectedItems] = useState([]);
  
  const [filters, setFilters] = useState({
    type: '',
    status: 'completed',
    paymentMethod: '',
    dateRange: { from: '', to: '' },
    amountRange: { min: '', max: '' }
  });

  useEffect(() => {
    if (usePropTransactions) {
      setTransactions(transactionsProp || []);
      setLoading(false);
    } else {
      loadData();
    }
  }, [usePropTransactions, transactionsProp]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, filters]);

  const loadData = async () => {
    try {
      setLoading(true);
      const [txData, cashbookData] = await Promise.all([
        window.electronAPI?.getTransactions?.() || [],
        window.electronAPI?.storageGetAll?.('cash_movements') || []
      ]);
      const cashbookAsTx = (cashbookData || []).map(m => {
        const amt = parseFloat(m.amount) || 0;
        const isIn = m.type === 'Income' || m.type === 'Transfer In';
        return {
          id: 'cb-' + m.id,
          date: m.date || m.created_at,
          description: m.description || `${m.type || ''}: ${m.category || ''}`.trim() || 'Cashbook entry',
          type: 'cashbook',
          total_amount: isIn ? amt : -amt,
          amount: amt,
          reference_no: m.reference || '',
          notes: m.notes || '',
          payment_method: m.payment_method || m.paymentMethod || '',
          status: 'completed',
          _fromCashbook: true,
          _cashbookMovementType: m.type
        };
      });
      setTransactions([...txData, ...cashbookAsTx]);
    } catch (error) {
      console.error('Error loading transactions:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateMissingTransactions = async () => {
    if (!window.electronAPI?.createMissingRentTransactions) {
      alert('Please restart the application to enable this feature.');
      return;
    }
    try {
      setLoading(true);
      const result = await window.electronAPI.createMissingRentTransactions();
      alert(`Successfully created ${result.created || 0} missing rent transaction(s).`);
      // Reload transactions to show the new ones
      await loadData();
    } catch (error) {
      console.error('Error creating missing transactions:', error);
      if (error.message?.includes('No handler registered')) {
        alert('Please restart the application to enable this feature.');
      } else {
        alert('Error creating missing transactions: ' + error.message);
      }
    } finally {
      setLoading(false);
    }
  };

  const filteredTransactions = transactions.filter(transaction => {
    // Only show successful transactions (exclude failed)
    if (transaction.status === 'failed') return false;
    // Filter out advance payments
    const isAdvancePayment = transaction.type === 'payable' && 
                            transaction.description?.toLowerCase().includes('salary') &&
                            !transaction.is_salary_payment;
    if (isAdvancePayment) {
      return false;
    }
    
    const matchesSearch = 
      transaction.description?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      transaction.reference_no?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      transaction.notes?.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesType = !filters.type || transaction.type === filters.type;
    const txStatus = transaction.status || 'completed';
    const matchesStatus = !filters.status || txStatus === filters.status;
    const matchesPaymentMethod = !filters.paymentMethod || transaction.payment_method === filters.paymentMethod;
    
    const transactionDate = new Date(transaction.date);
    const matchesDateRange = !filters.dateRange.from || transactionDate >= new Date(filters.dateRange.from);
    const matchesDateRangeTo = !filters.dateRange.to || transactionDate <= new Date(filters.dateRange.to);
    
    const currentAmount = parseFloat(transaction.total_amount || transaction.amount || 0);
    const matchesAmountMin = !filters.amountRange.min || currentAmount >= parseFloat(filters.amountRange.min);
    const matchesAmountMax = !filters.amountRange.max || currentAmount <= parseFloat(filters.amountRange.max);

    return matchesSearch && matchesType && matchesStatus && matchesPaymentMethod && 
           matchesDateRange && matchesDateRangeTo && matchesAmountMin && matchesAmountMax;
  });

  const sortedTransactions = filteredTransactions.sort((a, b) => new Date(b.date) - new Date(a.date));

  const totalPages = Math.ceil(sortedTransactions.length / itemsPerPage);
  const safeCurrentPage = Math.min(currentPage, Math.max(1, totalPages));
  const startIndex = (safeCurrentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const paginatedData = sortedTransactions.slice(startIndex, endIndex);

  const totalAmount = filteredTransactions.reduce((sum, t) => sum + (t.total_amount || 0), 0);

  const getFilterOptions = () => {
    return [
      {
        id: 'type',
        label: 'Type',
        type: 'select',
        value: filters.type,
        options: [
          { value: 'payable', label: 'Payable (We pay them)' },
          { value: 'receivable', label: 'Receivable (They pay us)' },
          { value: 'customer_to_supplier', label: 'Customer to Supplier' },
          { value: 'supplier_to_customer', label: 'Supplier to Customer' },
          { value: 'expense', label: 'Expense Payment' },
          { value: 'cashbook', label: 'Cashbook' }
        ]
      },
      {
        id: 'status',
        label: 'Status',
        type: 'select',
        value: filters.status,
        options: [
          { value: '', label: 'All' },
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
      type: '',
      status: 'completed',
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

  const handleViewAll = () => setSelectedItems([]);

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
      <SearchFilters
        searchTerm={searchTerm}
        onSearchChange={setSearchTerm}
        filters={getFilterOptions()}
        onFilterChange={handleFilterChange}
        onClearFilters={handleClearFilters}
        placeholder="Search transactions..."
        showAdvancedFilters={true}
      />

      <div className="flex items-center justify-between">
        <TableActions
          selectedItems={selectedItems}
          onBulkAction={handleBulkExport}
          onView={handleViewAll}
          onPrint={handleBulkPrint}
          onExport={handleBulkExport}
          availableActions={['view', 'print', 'export']}
          showBulkActions={true}
        />
        <div className="flex gap-2">
          {onRefresh && (
            <button
              onClick={() => onRefresh()}
              className="inline-flex items-center gap-2 px-4 py-2 text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors text-sm font-medium"
              title="Refresh to show latest transactions"
            >
              <ArrowPathIcon className="w-4 h-4" />
              Refresh
            </button>
          )}
          <button
            onClick={handleCreateMissingTransactions}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm font-medium"
            title="Create missing transactions for purchases with paid rent"
          >
            Sync Rent Transactions
          </button>
        </div>
      </div>

      <div className="flex items-center justify-between mb-4">
        <div className="text-sm text-gray-600">Total Transactions: {filteredTransactions.length}</div>
        <div className="text-sm font-medium text-blue-600">{formatCurrency(totalAmount)}</div>
      </div>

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
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Transaction</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Type</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Date</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Amount</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {paginatedData.map((item) => (
                <tr key={item.id} className="hover:bg-gray-50">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <input
                      type="checkbox"
                      checked={selectedItems.some(selectedItem => selectedItem.id === item.id)}
                      onChange={(e) => handleItemSelect(item, e.target.checked)}
                      className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                    />
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div>
                      <div className="text-sm font-medium text-gray-900">
                        {item.description || `${item.type.charAt(0).toUpperCase() + item.type.slice(1)} Transaction`}
                      </div>
                      <div className="text-sm text-gray-500">
                        {item.reference_no && `Ref: ${item.reference_no}`}
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${item._fromCashbook ? 'bg-amber-100 text-amber-800' : 'bg-blue-100 text-blue-800'}`}>
                      {item.type === 'cashbook' ? (item._cashbookMovementType ? `Cashbook (${item._cashbookMovementType})` : 'Cashbook') : item.type}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm text-gray-900">{new Date(item.date).toLocaleDateString()}</div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className={`text-sm font-medium ${(item.total_amount || 0) >= 0 ? 'text-gray-900' : 'text-red-600'}`}>{formatCurrency(item.total_amount || 0)}</div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                      (item.status || 'completed') === 'completed' ? 'bg-green-100 text-green-800' :
                      (item.status || '') === 'pending' ? 'bg-yellow-100 text-yellow-800' :
                      'bg-red-100 text-red-800'
                    }`}>
                      {item.status || 'completed'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Pagination
        currentPage={safeCurrentPage}
        totalPages={totalPages}
        onPageChange={handlePageChange}
        itemsPerPage={itemsPerPage}
        totalItems={filteredTransactions.length}
        onItemsPerPageChange={handleItemsPerPageChange}
      />
    </div>
  );
};

export default TransactionHistoryTab;
