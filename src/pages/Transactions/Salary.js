import React, { useState, useEffect } from 'react';
import { formatCurrency } from '../../utils/currency';
import withConfirmDialog from '../../components/withConfirmDialog';
import Pagination from '../../components/Pagination';
import SearchFilters from '../../components/SearchFilters';
import TableActions from '../../components/TableActions';
import { exportToCSV, printData } from '../../components/ActionButtons';
import { 
  CreditCardIcon,
  MagnifyingGlassIcon,
  FunnelIcon,
  EyeIcon,
  CurrencyDollarIcon
} from '@heroicons/react/24/outline';

const Salary = ({ confirmDialog }) => {
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submittingPayment, setSubmittingPayment] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [showPaymentForm, setShowPaymentForm] = useState(false);
  const [selectedAccount, setSelectedAccount] = useState(null);
  const [showTransactionDetails, setShowTransactionDetails] = useState(false);
  const [selectedStakeholder, setSelectedStakeholder] = useState(null);
  const [stakeholderTransactions, setStakeholderTransactions] = useState([]);
  const [stakeholderBills, setStakeholderBills] = useState([]);
  const [paymentData, setPaymentData] = useState({
    amount: '',
    date: new Date().toISOString().split('T')[0],
    paymentMethod: 'cash',
    notes: ''
  });

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(25);
  const [selectedItems, setSelectedItems] = useState([]);
  
  // Advanced filters state
  const [filters, setFilters] = useState({
    type: '',
    status: '',
    paymentMethod: '',
    dateRange: { from: '', to: '' },
    amountRange: { min: '', max: '' }
  });

  useEffect(() => {
    loadData();
  }, []);

  // Reset pagination when search term or filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, filters]);

  // Reset form data when form is opened/closed
  useEffect(() => {
    if (showPaymentForm && selectedAccount) {
      setPaymentData({
        amount: '',
        date: new Date().toISOString().split('T')[0],
        paymentMethod: 'cash',
        notes: ''
      });
    }
  }, [showPaymentForm, selectedAccount]);

  const loadData = async () => {
    try {
      setLoading(true);
      
      let employeesData = [];
      
      try {
        employeesData = await window.electronAPI?.getEmployees?.() || [];
      } catch (error) {
        console.error('Error loading employees:', error);
        employeesData = [];
      }
      
      setEmployees(employeesData);
      
    } catch (error) {
      console.error('Error loading data:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadStakeholderDetails = async (stakeholder) => {
    try {
      setSelectedStakeholder(stakeholder);
      
      // Load transactions for this stakeholder
      const transactions = await window.electronAPI?.getTransactions?.() || [];
      const stakeholderTransactions = transactions.filter(transaction => {
        if (stakeholder.account_type === 'employee') {
          return transaction.to_account_type === 'employee' && transaction.to_account_id == stakeholder.account_id ||
                 transaction.from_account_type === 'employee' && transaction.from_account_id == stakeholder.account_id;
        }
        return false;
      });

      // Load bills (purchases/sales) for this stakeholder
      let stakeholderBills = [];
      // Employees don't have bills, but we can show their salary history
      stakeholderBills = [];

      // Get opening balance from the stakeholder data
      const stakeholderWithOpeningBalance = {
        ...stakeholder,
        opening_balance: 0 // Employees don't have opening balances
      };

      setSelectedStakeholder(stakeholderWithOpeningBalance);
      setStakeholderTransactions(stakeholderTransactions);
      setStakeholderBills(stakeholderBills);
      setShowTransactionDetails(true);
    } catch (error) {
      console.error('Error loading stakeholder details:', error);
      alert('Error loading stakeholder details. Please try again.');
    }
  };

  const handleSalaryPayment = async (e) => {
    e.preventDefault();
    if (submittingPayment) return;

    const amount = parseFloat(paymentData.amount);
    const accumulatedSalary = selectedAccount.accumulated_salary || 0;
    const isActualSalaryPayment = amount <= accumulatedSalary;
    
    // Show confirmation dialog with different messages based on payment type
    const confirmMessage = isActualSalaryPayment 
      ? `Are you sure you want to pay the earned salary of ${formatCurrency(amount)} to ${selectedAccount.account_name}?`
      : `Are you sure you want to make an advance payment of ${formatCurrency(amount)} to ${selectedAccount.account_name}? (This exceeds their earned salary of ${formatCurrency(accumulatedSalary)})`;
    
    confirmDialog.confirmUpdate({
      title: isActualSalaryPayment ? 'Confirm Salary Payment' : 'Confirm Advance Payment',
      message: confirmMessage,
      itemName: selectedAccount.account_name,
      onConfirm: async () => {
        setSubmittingPayment(true);
        try {
          // Only create transaction record for actual salary payments
          if (isActualSalaryPayment) {
            const transactionData = {
              type: 'payable',
              date: paymentData.date,
              description: `Salary payment to ${selectedAccount.account_name}`,
              amount: amount,
              total_amount: amount,
              payment_method: paymentData.paymentMethod,
              notes: paymentData.notes,
              from_account_type: 'cash',
              from_account_id: 1,
              to_account_type: selectedAccount.account_type,
              to_account_id: selectedAccount.account_id,
              is_salary_payment: true
            };

            await window.electronAPI?.addTransaction?.(transactionData);
          } else {
            // For advance payments, just update the account balance without creating a transaction
            await window.electronAPI?.updateAccountBalance?.(selectedAccount.account_type, selectedAccount.account_id, amount, 'subtract');
          }

          alert(isActualSalaryPayment ? 'Salary paid successfully!' : 'Advance payment recorded successfully!');
          
          setPaymentData({
            amount: '',
            date: new Date().toISOString().split('T')[0],
            paymentMethod: 'cash',
            notes: ''
          });
          
          await loadData();
          setShowPaymentForm(false);
          setSelectedAccount(null);
        } catch (error) {
          console.error('Error processing salary payment:', error);
          alert('Error processing salary payment. Please try again.');
        } finally {
          setSubmittingPayment(false);
        }
      }
    });
  };

  const getCurrentData = () => {
    return employees.map(emp => ({
      account_id: emp.id,
      account_name: emp.name,
      account_type: 'employee',
      balance: emp.current_balance || 0,
      phone: emp.phone,
      email: emp.email,
      address: emp.address,
      position: emp.position,
      salary: emp.salary,
      daily_salary: emp.daily_salary,
      days_worked: emp.days_worked,
      accumulated_salary: emp.accumulated_salary,
      hire_date: emp.hire_date || emp.hireDate,
      last_payment_date: emp.last_payment_date,
      last_calculated: emp.last_calculated
    }));
  };

  // Advanced filtering logic
  const filteredData = getCurrentData().filter(item => {
    // Basic search filter
    let matchesSearch = true;
    if (searchTerm) {
      matchesSearch = item.account_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                     item.phone?.includes(searchTerm) ||
                     item.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                     item.position?.toLowerCase().includes(searchTerm.toLowerCase());
    }

    // Advanced filters
    const matchesType = !filters.type || item.type === filters.type;
    const matchesStatus = !filters.status || item.status === filters.status;
    const matchesPaymentMethod = !filters.paymentMethod || item.payment_method === filters.paymentMethod;

    // Date range filter
    const itemDate = item.created_at;
    const matchesDateRange = !filters.dateRange.from || !itemDate || 
      new Date(itemDate) >= new Date(filters.dateRange.from);
    const matchesDateRangeTo = !filters.dateRange.to || !itemDate || 
      new Date(itemDate) <= new Date(filters.dateRange.to);

    // Amount range filter
    const currentAmount = parseFloat(item.balance || 0);
    const matchesAmountMin = !filters.amountRange.min || currentAmount >= parseFloat(filters.amountRange.min);
    const matchesAmountMax = !filters.amountRange.max || currentAmount <= parseFloat(filters.amountRange.max);

    return matchesSearch && matchesType && matchesStatus && matchesPaymentMethod && 
           matchesDateRange && matchesDateRangeTo && matchesAmountMin && matchesAmountMax;
  });

  // Pagination logic
  const totalPages = Math.ceil(filteredData.length / itemsPerPage);
  const safeCurrentPage = Math.min(currentPage, Math.max(1, totalPages));
  const startIndex = (safeCurrentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const paginatedData = filteredData.slice(startIndex, endIndex);

  const totalAmount = filteredData.reduce((sum, item) => sum + item.balance, 0);

  // Filter options
  const getFilterOptions = () => {
    return [
      {
        id: 'type',
        label: 'Type',
        type: 'select',
        value: filters.type,
        options: [
          { value: 'employee', label: 'Employee' }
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
      setSelectedItems(prev => prev.filter(selectedItem => selectedItem.account_id !== item.account_id));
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
    const filename = selectedItems.length > 0 ? 'selected_salary_data.csv' : 'salary_data.csv';
    
    const headers = ['Name', 'Phone', 'Position', 'Salary', 'Balance', 'Status', 'Hire Date'];
    exportToCSV(dataToExport, filename, headers);
  };

  const handleBulkPrint = async () => {
    const dataToPrint = selectedItems.length > 0 ? selectedItems : filteredData;
    const reportTitle = 'Salary Report';
    
    const printDataArray = dataToPrint.map(item => ({
      'Name': item.name || '',
      'Phone': item.phone || '',
      'Position': item.position || '',
      'Salary': formatCurrency(item.salary || 0),
      'Balance': formatCurrency(item.balance || 0),
      'Status': item.status || '',
      'Hire Date': item.hireDate || ''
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
          <p className="text-gray-600">Loading salary data...</p>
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
        placeholder="Search employees..."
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
          Total employees: {filteredData.length}
        </div>
        <div className="text-sm font-medium text-orange-600">
          {formatCurrency(totalAmount)}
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
                  Employee Details
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Position & Salary
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Work History
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Balance
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {paginatedData.map((item, index) => (
                <tr key={`${item.account_type}-${item.account_id}`} className="hover:bg-gray-50">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <input
                      type="checkbox"
                      checked={selectedItems.some(selectedItem => selectedItem.account_id === item.account_id)}
                      onChange={(e) => handleItemSelect(item, e.target.checked)}
                      className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                    />
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div>
                      <div className="text-sm font-medium text-gray-900">{item.account_name}</div>
                      <div className="text-sm text-gray-500">
                        {item.phone || 'No phone'}
                      </div>
                      <div className="text-sm text-gray-500">
                        {item.email || 'No email'}
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex flex-col space-y-1">
                      <span className="inline-flex px-2 py-1 text-xs font-semibold rounded-full bg-purple-100 text-purple-800">
                        {item.position || 'No position'}
                      </span>
                      <div className="text-sm text-gray-900">
                        <span className="font-medium">Monthly:</span> {formatCurrency(item.salary || 0)}
                      </div>
                      <div className="text-sm text-gray-500">
                        <span className="font-medium">Daily:</span> {formatCurrency(item.daily_salary || 0)}
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm">
                      <div className="text-gray-900">
                        <span className="font-medium">Days Worked:</span> {item.days_worked || 0}
                      </div>
                      <div className="text-gray-500">
                        <span className="font-medium">Hire Date:</span> {item.hire_date ? new Date(item.hire_date).toLocaleDateString() : 'N/A'}
                      </div>
                      {item.last_payment_date && (
                        <div className="text-xs text-gray-400">
                          Last Payment: {new Date(item.last_payment_date).toLocaleDateString()}
                        </div>
                      )}
                      {item.last_calculated && (
                        <div className="text-xs text-blue-600 mt-1">
                          Last Calculated: {new Date(item.last_calculated).toLocaleDateString()}
                        </div>
                      )}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm font-medium text-orange-600">
                      {formatCurrency(item.balance)}
                    </div>
                    <div className="text-xs text-gray-500">
                      Earned: {formatCurrency(item.accumulated_salary || 0)}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                    <div className="flex space-x-2">
                      <button
                        onClick={() => loadStakeholderDetails(item)}
                        className="text-blue-600 hover:text-blue-900 font-medium"
                      >
                        View Details
                      </button>
                      <button
                        onClick={() => {
                          setSelectedAccount(item);
                          setPaymentData({
                            amount: '',
                            date: new Date().toISOString().split('T')[0],
                            paymentMethod: 'cash',
                            notes: ''
                          });
                          setShowPaymentForm(true);
                        }}
                        className="text-orange-600 hover:text-orange-900"
                      >
                        Pay Salary
                      </button>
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
      {showPaymentForm && selectedAccount && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
          <div className="relative top-20 mx-auto p-5 border w-11/12 md:w-3/4 lg:w-1/2 shadow-lg rounded-md bg-white">
            <div className="mt-3">
              <h3 className="text-lg font-medium text-gray-900 mb-4">
                Pay Salary - {selectedAccount.account_name}
              </h3>
              
              <div className="mb-4 p-4 bg-gray-50 rounded-md">
                <div className="text-sm text-gray-600">Current Balance:</div>
                <div className="text-lg font-medium text-orange-600">
                  {formatCurrency(selectedAccount.balance)}
                </div>
              </div>

              {/* Employee Salary Information */}
              <div className="mb-4 p-4 bg-orange-50 border border-orange-200 rounded-md">
                <h4 className="text-sm font-medium text-orange-900 mb-3">💼 Automatic Salary Calculation</h4>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <span className="text-orange-700 font-medium">Position:</span>
                    <span className="ml-2 text-orange-900">{selectedAccount.position || 'N/A'}</span>
                  </div>
                  <div>
                    <span className="text-orange-700 font-medium">Monthly Salary:</span>
                    <span className="ml-2 text-orange-900">{formatCurrency(selectedAccount.salary || 0)}</span>
                  </div>
                  <div>
                    <span className="text-orange-700 font-medium">Daily Salary:</span>
                    <span className="ml-2 text-orange-900">{formatCurrency(selectedAccount.daily_salary || 0)}</span>
                  </div>
                  <div>
                    <span className="text-orange-700 font-medium">Days Worked:</span>
                    <span className="ml-2 text-orange-900">{selectedAccount.days_worked || 0} days</span>
                  </div>
                  <div>
                    <span className="text-orange-700 font-medium">Accumulated Salary:</span>
                    <span className="ml-2 text-orange-900 font-semibold">{formatCurrency(selectedAccount.accumulated_salary || 0)}</span>
                  </div>
                  <div>
                    <span className="text-orange-700 font-medium">Hire Date:</span>
                    <span className="ml-2 text-orange-900">{selectedAccount.hire_date ? new Date(selectedAccount.hire_date).toLocaleDateString() : 'N/A'}</span>
                  </div>
                  {selectedAccount.last_payment_date && (
                    <div>
                      <span className="text-orange-700 font-medium">Last Payment:</span>
                      <span className="ml-2 text-orange-900">{new Date(selectedAccount.last_payment_date).toLocaleDateString()}</span>
                    </div>
                  )}
                  <div>
                    <span className="text-orange-700 font-medium">Last Calculated:</span>
                    <span className="ml-2 text-orange-900">{selectedAccount.last_calculated ? new Date(selectedAccount.last_calculated).toLocaleDateString() : 'Never'}</span>
                  </div>
                </div>
                <div className="mt-3 p-2 bg-orange-100 rounded text-xs text-orange-800">
                  <strong>Auto-Calculation:</strong> Balance updates daily based on hiring date and last payment. 
                  Daily salary = Monthly salary ÷ 30 days.
                </div>
              </div>

              <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-md">
                <div className="text-sm text-blue-800">
                  <strong>Business Logic:</strong>
                  <div>
                    <p className="mb-2">💼 <strong>Salary Payments:</strong> Pay employee salaries</p>
                    <p className="text-xs text-blue-700">Employee balance is calculated daily based on hire date and last payment. Balance shows accumulated salary owed.</p>
                  </div>
                </div>
              </div>
              
              <form onSubmit={handleSalaryPayment} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700">Amount *</label>
                  <input
                    type="number"
                    step="1"
                    min="0"
                    required
                    max={selectedAccount?.balance || 999999999}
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
                  {selectedAccount?.balance && (
                    <p className="mt-1 text-sm text-gray-500">
                      Available balance: {formatCurrency(selectedAccount.balance)}
                    </p>
                  )}
                  {/* Salary payment warning */}
                  {selectedAccount?.accumulated_salary !== undefined && (
                    <div className="mt-2">
                      {parseFloat(paymentData.amount || 0) > selectedAccount.accumulated_salary ? (
                        <div className="p-2 bg-yellow-100 border border-yellow-300 rounded text-sm text-yellow-800">
                          ⚠️ <strong>Advance Payment Warning:</strong> This amount exceeds the earned salary of {formatCurrency(selectedAccount.accumulated_salary)}. 
                          This will be recorded as an advance payment and will NOT appear in transaction history.
                        </div>
                      ) : parseFloat(paymentData.amount || 0) > 0 ? (
                        <div className="p-2 bg-green-100 border border-green-300 rounded text-sm text-green-800">
                          ✅ <strong>Earned Salary Payment:</strong> This amount is within the earned salary of {formatCurrency(selectedAccount.accumulated_salary)}. 
                          This will be recorded as a proper salary payment and will appear in transaction history.
                        </div>
                      ) : null}
                    </div>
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
                      setSelectedAccount(null);
                      setSubmittingPayment(false);
                      setPaymentData({
                        amount: '',
                        date: new Date().toISOString().split('T')[0],
                        paymentMethod: 'cash',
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
                        : 'bg-orange-600 hover:bg-orange-700'
                    }`}
                  >
                    {submittingPayment ? 'Processing...' : 'Pay Salary'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Transaction Details Modal - Same as Payables but for salary */}
      {showTransactionDetails && selectedStakeholder && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-7xl max-h-[95vh] overflow-y-auto">
            {/* Header */}
            <div className="bg-gradient-to-r from-orange-500 to-orange-600 text-white p-6 rounded-t-xl">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <div className="w-12 h-12 bg-white bg-opacity-20 rounded-full flex items-center justify-center">
                    <CreditCardIcon className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-xl font-bold">Employee Details</h3>
                    <p className="text-orange-100">{selectedStakeholder.account_name} - {selectedStakeholder.account_type}</p>
                    <div className="flex items-center space-x-4 text-orange-200 text-sm">
                      <span>Position: {selectedStakeholder.position || 'N/A'}</span>
                      <span>•</span>
                      <span>Current Balance: {formatCurrency(selectedStakeholder.balance)}</span>
                    </div>
                  </div>
                </div>
                <button
                  onClick={() => {
                    setShowTransactionDetails(false);
                    setSelectedStakeholder(null);
                    setStakeholderTransactions([]);
                    setStakeholderBills([]);
                  }}
                  className="text-white hover:text-orange-200 transition-colors"
                >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            </div>

            {/* Content */}
            <div className="p-6">
              {/* Employee Information */}
              <div className="mb-8">
                <h4 className="text-lg font-semibold text-gray-800 mb-4 flex items-center">
                  <CreditCardIcon className="w-5 h-5 text-orange-600 mr-2" />
                  Employee Information
                </h4>
                
                <div className="bg-gray-50 rounded-lg p-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <span className="text-sm text-gray-600">Name:</span>
                      <span className="ml-2 font-medium text-gray-900">{selectedStakeholder.account_name}</span>
                    </div>
                    <div>
                      <span className="text-sm text-gray-600">Position:</span>
                      <span className="ml-2 font-medium text-gray-900">{selectedStakeholder.position || 'N/A'}</span>
                    </div>
                    <div>
                      <span className="text-sm text-gray-600">Phone:</span>
                      <span className="ml-2 font-medium text-gray-900">{selectedStakeholder.phone || 'N/A'}</span>
                    </div>
                    <div>
                      <span className="text-sm text-gray-600">Email:</span>
                      <span className="ml-2 font-medium text-gray-900">{selectedStakeholder.email || 'N/A'}</span>
                    </div>
                    <div>
                      <span className="text-sm text-gray-600">Monthly Salary:</span>
                      <span className="ml-2 font-medium text-gray-900">{formatCurrency(selectedStakeholder.salary || 0)}</span>
                    </div>
                    <div>
                      <span className="text-sm text-gray-600">Daily Salary:</span>
                      <span className="ml-2 font-medium text-gray-900">{formatCurrency(selectedStakeholder.daily_salary || 0)}</span>
                    </div>
                    <div>
                      <span className="text-sm text-gray-600">Hire Date:</span>
                      <span className="ml-2 font-medium text-gray-900">
                        {selectedStakeholder.hire_date ? new Date(selectedStakeholder.hire_date).toLocaleDateString() : 'N/A'}
                      </span>
                    </div>
                    <div>
                      <span className="text-sm text-gray-600">Days Worked:</span>
                      <span className="ml-2 font-medium text-gray-900">{selectedStakeholder.days_worked || 0}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Salary Transactions */}
              <div className="mb-8">
                <h4 className="text-lg font-semibold text-gray-800 mb-4 flex items-center">
                  <svg className="w-5 h-5 text-green-600 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1" />
                  </svg>
                  Salary Transactions
                </h4>
                
                {stakeholderTransactions.length > 0 ? (
                  <div className="bg-gray-50 rounded-lg p-4">
                    <div className="overflow-x-auto">
                      <table className="min-w-full divide-y divide-gray-200">
                        <thead className="bg-gray-100">
                          <tr>
                            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Transaction ID</th>
                            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Date</th>
                            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Type</th>
                            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Description</th>
                            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Amount</th>
                            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Payment Method</th>
                          </tr>
                        </thead>
                        <tbody className="bg-white divide-y divide-gray-200">
                          {stakeholderTransactions.map((transaction, index) => (
                            <tr key={transaction.id || index} className="hover:bg-gray-50">
                              <td className="px-4 py-3 whitespace-nowrap text-sm font-medium text-gray-900">
                                #{transaction.id || 'N/A'}
                              </td>
                              <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-500">
                                {new Date(transaction.date).toLocaleDateString()}
                              </td>
                              <td className="px-4 py-3 whitespace-nowrap">
                                <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                                  transaction.is_salary_payment ? 'bg-orange-100 text-orange-800' : 'bg-gray-100 text-gray-800'
                                }`}>
                                  {transaction.is_salary_payment ? 'Salary Payment' : 'Advance Payment'}
                                </span>
                              </td>
                              <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-900">
                                {transaction.description || 'No description'}
                              </td>
                              <td className="px-4 py-3 whitespace-nowrap text-sm font-medium text-orange-600">
                                {formatCurrency(parseFloat(transaction.amount || 0))}
                              </td>
                              <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-500">
                                {transaction.payment_method || 'Cash'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ) : (
                  <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                    <p className="text-yellow-800">No salary transactions found for this employee.</p>
                  </div>
                )}
              </div>

              {/* Balance Calculation */}
              <div className="bg-orange-50 border border-orange-200 rounded-lg p-6">
                <h4 className="text-lg font-semibold text-orange-900 mb-4">Balance Calculation</h4>
                
                <div className="mt-4 pt-4 border-t border-orange-300">
                  <div className="flex justify-between items-center">
                    <span className="text-lg font-medium text-orange-800">Current Balance:</span>
                    <span className={`text-2xl font-bold ${
                      selectedStakeholder.balance > 0 ? 'text-orange-600' : 'text-gray-600'
                    }`}>
                      {formatCurrency(selectedStakeholder.balance)}
                    </span>
                  </div>
                  <div className="text-sm text-orange-600 mt-1">
                    {selectedStakeholder.balance > 0 ? 
                      `Amount owed to ${selectedStakeholder.account_name}` :
                      'Account is settled'
                    }
                  </div>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="bg-gray-50 px-6 py-4 rounded-b-xl border-t">
              <div className="flex justify-end">
                <button
                  onClick={() => {
                    setShowTransactionDetails(false);
                    setSelectedStakeholder(null);
                    setStakeholderTransactions([]);
                    setStakeholderBills([]);
                  }}
                  className="px-6 py-2 bg-gray-300 text-gray-700 rounded-lg hover:bg-gray-400 transition-colors font-medium"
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

export default withConfirmDialog(Salary);

