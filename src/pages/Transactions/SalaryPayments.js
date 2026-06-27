import React, { useState, useEffect } from 'react';
import { formatCurrency } from '../../utils/currency';
import withConfirmDialog from '../../components/withConfirmDialog';
import Pagination from '../../components/Pagination';
import SearchFilters from '../../components/SearchFilters';
import TableActions from '../../components/TableActions';
import AmountInput from '../../components/AmountInput';
import { exportToCSV, printData } from '../../components/ActionButtons';

// Import salary calculation service (it exports a singleton instance)
const salaryCalculationService = require('../../services/salaryCalculationService');

const SalaryPayments = ({ confirmDialog, onViewDetails, onRefresh }) => {
  const [employees, setEmployees] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [showPaymentForm, setShowPaymentForm] = useState(false);
  const [selectedAccount, setSelectedAccount] = useState(null);
  const [submittingPayment, setSubmittingPayment] = useState(false);
  const [bankAccounts, setBankAccounts] = useState([]);
  const [cashBalance, setCashBalance] = useState(0);
  const [paymentData, setPaymentData] = useState({
    amount: '',
    date: new Date().toISOString().split('T')[0],
    paymentAccountId: '',
    notes: ''
  });

  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(25);
  const [selectedItems, setSelectedItems] = useState([]);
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

  useEffect(() => {
    if (showPaymentForm && selectedAccount) {
      setPaymentData({
        amount: '',
        date: new Date().toISOString().split('T')[0],
        paymentAccountId: '',
        notes: ''
      });
    }
  }, [showPaymentForm, selectedAccount]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, filters]);

  const loadData = async () => {
    try {
      setLoading(true);
      let employeesData = [];
      let banksData = [];
      let transactionsData = [];
      let salaryIncrementsData = [];
      try {
        [employeesData, banksData, transactionsData, salaryIncrementsData] = await Promise.all([
          window.electronAPI?.getEmployees?.() || [],
          window.electronAPI?.getBankAccounts?.() || [],
          window.electronAPI?.getTransactions?.() || [],
          window.electronAPI?.getSalaryIncrements?.() || []
        ]);
      } catch (error) {
        console.error('Error loading data:', error);
        employeesData = [];
        banksData = [];
        transactionsData = [];
        salaryIncrementsData = [];
      }
      
      // Calculate accumulated salary for each employee with salary increments
      const employeesWithCalculatedSalary = employeesData.map(emp => {
        const employeeIncrements = salaryIncrementsData.filter(inc => inc.employee_id === emp.id);
        const salaryCalc = salaryCalculationService.calculateAccumulatedSalary(emp, transactionsData, employeeIncrements);
        return {
          ...emp,
          daily_salary: salaryCalc.dailySalary,
          days_worked: salaryCalc.daysWorked,
          accumulated_salary: salaryCalc.accumulatedSalary,
          last_payment_date: salaryCalc.lastPaymentDate ? new Date(salaryCalc.lastPaymentDate).toISOString().split('T')[0] : null,
          last_calculated: salaryCalc.lastCalculated,
          salary_periods: salaryCalc.salaryPeriods || [],
          // Current balance should be updated with accumulated salary
          // For employees: positive balance = we owe them (payable), negative = we paid in advance
          current_balance: salaryCalc.totalBalance // Show actual balance (can be negative for advance payments)
        };
      });
      
      // Filter to show only owner bank accounts (same logic as Payables.js)
      const ownerBanks = (banksData || []).filter(acc => {
        const accountType = acc.account_type || acc.accountType;
        if (accountType === 'cash') return true;
        return acc.isOwner !== false && acc.is_owner !== false;
      });
      // Bank list for dropdown excludes cash (Cash is separate option)
      const bankList = ownerBanks.filter(acc => (acc.account_type || acc.accountType) !== 'cash');
      // Cash balance from all cash accounts
      const cashTotal = (banksData || [])
        .filter(acc => (acc.account_type || acc.accountType) === 'cash')
        .reduce((sum, acc) => sum + (parseFloat(acc.current_balance) || parseFloat(acc.currentBalance) || 0), 0);

      setEmployees(employeesWithCalculatedSalary);
      setTransactions(transactionsData);
      setBankAccounts(bankList);
      setCashBalance(cashTotal);
    } catch (error) {
      console.error('Error loading data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSalaryPayment = async (e) => {
    e.preventDefault();
    if (submittingPayment) return;

    const amount = parseFloat(paymentData.amount);
    if (isNaN(amount) || amount <= 0) {
      confirmDialog.confirmAction({
        title: 'Invalid Amount',
        message: 'Please enter a valid payment amount greater than 0.',
        type: 'warning',
        confirmText: 'OK',
        onConfirm: () => {}
      });
      return;
    }

    const paymentAccountId = paymentData.paymentAccountId;
    if (!paymentAccountId) {
      confirmDialog.confirmAction({
        title: 'Payment Account Required',
        message: 'Please select a payment account (Cash or Bank) for this salary payment.',
        type: 'warning',
        confirmText: 'OK',
        onConfirm: () => {}
      });
      return;
    }

    const accumulatedSalary = selectedAccount.accumulated_salary || 0;
    const currentBalance = selectedAccount.balance ?? selectedAccount.current_balance ?? 0;
    const isActualSalaryPayment = amount <= accumulatedSalary;

    let availableBalance = 0;
    let paymentAccountName = '';
    if (paymentAccountId === 'cash') {
      availableBalance = cashBalance;
      paymentAccountName = 'Cash';
    } else {
      const selectedBank = bankAccounts.find(b => b.id === parseInt(paymentAccountId));
      if (!selectedBank) {
        confirmDialog.confirmAction({
          title: 'Account Not Found',
          message: 'Selected payment account not found. Please select a different account.',
          type: 'warning',
          confirmText: 'OK',
          onConfirm: () => {}
        });
        return;
      }
      availableBalance = parseFloat(selectedBank.current_balance) || parseFloat(selectedBank.currentBalance) || 0;
      paymentAccountName = selectedBank.accountName || selectedBank.account_name || selectedBank.name || 'Bank Account';
    }

    if (amount > availableBalance) {
      confirmDialog.confirmAction({
        title: 'Insufficient Balance',
        message: `Insufficient balance in ${paymentAccountName}!\n\nRequired: ${formatCurrency(amount)}\nAvailable: ${formatCurrency(availableBalance)}`,
        type: 'warning',
        confirmText: 'OK',
        onConfirm: () => {}
      });
      return;
    }
    
    // Calculate new balance after payment (allow negative for advance payments)
    const newBalance = currentBalance - amount;
    const confirmMessage = isActualSalaryPayment
      ? `Are you sure you want to pay ${formatCurrency(amount)} to ${selectedAccount.account_name} from ${paymentAccountName}?\n\nAccumulated: ${formatCurrency(accumulatedSalary)} • Balance after: ${formatCurrency(newBalance)}${newBalance < 0 ? ' (Advance)' : ''}`
      : `Are you sure you want to make an advance payment of ${formatCurrency(amount)} to ${selectedAccount.account_name} from ${paymentAccountName}?\n\n⚠️ Exceeds earned salary of ${formatCurrency(accumulatedSalary)}\nBalance after: ${formatCurrency(newBalance)} (Advance)`;

    confirmDialog.confirmUpdate({
      title: isActualSalaryPayment ? 'Confirm Salary Payment' : 'Confirm Advance Payment',
      message: confirmMessage,
      itemName: selectedAccount.account_name,
      onConfirm: async () => {
        setSubmittingPayment(true);
        try {
          const paymentMethod = paymentAccountId === 'cash' ? 'cash' : 'bank_transfer';
          const transactionData = {
            type: 'payable',
            date: paymentData.date,
            description: `Salary payment to ${selectedAccount.account_name}${!isActualSalaryPayment ? ' (Advance)' : ''}`,
            amount,
            total_amount: amount,
            payment_method: paymentMethod,
            status: 'completed',
            notes: paymentData.notes || (isActualSalaryPayment ? 'Salary payment' : 'Advance payment'),
            from_account_type: paymentAccountId === 'cash' ? 'cash' : 'bank',
            from_account_id: paymentAccountId === 'cash' ? null : parseInt(paymentAccountId),
            to_account_type: 'employee',
            to_account_id: selectedAccount.account_id,
            is_salary_payment: true
          };

          await window.electronAPI?.addTransaction?.(transactionData);
          await window.electronAPI?.updateAccountBalance?.('employee', selectedAccount.account_id, amount, 'subtract');

          if (paymentAccountId === 'cash') {
            await window.electronAPI?.updateCashBalance?.(amount, 'subtract');
          } else {
            await window.electronAPI?.updateBankAccountBalance?.(parseInt(paymentAccountId), amount, 'subtract');
          }

          setPaymentData({
            amount: '',
            date: new Date().toISOString().split('T')[0],
            paymentAccountId: '',
            notes: ''
          });
          setShowPaymentForm(false);
          setSelectedAccount(null);
          await loadData();
          onRefresh?.();

          confirmDialog.confirmAction({
            title: 'Success',
            message: isActualSalaryPayment ? `Salary of ${formatCurrency(amount)} paid to ${selectedAccount.account_name} from ${paymentAccountName}.` : `Advance payment of ${formatCurrency(amount)} recorded for ${selectedAccount.account_name}.`,
            type: 'success',
            confirmText: 'OK',
            onConfirm: () => {}
          });
        } catch (error) {
          console.error('Error processing salary payment:', error);
          confirmDialog.confirmAction({
            title: 'Error',
            message: `Error processing salary payment: ${error.message || 'Please try again.'}`,
            type: 'error',
            confirmText: 'OK',
            onConfirm: () => {}
          });
        } finally {
          setSubmittingPayment(false);
        }
      }
    });
  };

  const getCurrentData = () => {
    return employees.map(emp => {
      const accumulatedSalary = emp.accumulated_salary || 0;
      const currentBalance = emp.current_balance || 0;
      // Calculate what we owe: if balance is negative, we paid in advance; if positive, we owe them
      const salaryDue = Math.max(0, accumulatedSalary - Math.max(0, currentBalance)); // What we owe them (only positive portion)
      
      return {
        account_id: emp.id,
        account_name: emp.name,
        account_type: 'employee',
        balance: currentBalance, // Current balance (can be negative for advance payments)
        salary_due: salaryDue, // Accumulated salary minus payments
        phone: emp.phone,
        email: emp.email,
        address: emp.address,
        position: emp.position,
        salary: emp.salary,
        daily_salary: emp.daily_salary || 0,
        days_worked: emp.days_worked || 0,
        accumulated_salary: accumulatedSalary,
        salary_periods: emp.salary_periods || [],
        hire_date: emp.hire_date || emp.hireDate,
        last_payment_date: emp.last_payment_date,
        last_calculated: emp.last_calculated
      };
    }).filter(emp => (emp.salary && emp.salary > 0) || emp.balance !== 0 || emp.accumulated_salary > 0); // Show all employees with salary or any balance/accumulated salary
  };

  const filteredData = getCurrentData().filter(item => {
    let matchesSearch = true;
    if (searchTerm) {
      matchesSearch = item.account_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                     item.phone?.includes(searchTerm) ||
                     item.email?.toLowerCase().includes(searchTerm.toLowerCase());
    }
    const matchesType = !filters.type || item.type === filters.type;
    const matchesStatus = !filters.status || item.status === filters.status;
    const itemDate = item.created_at;
    const matchesDateRange = !filters.dateRange.from || !itemDate || new Date(itemDate) >= new Date(filters.dateRange.from);
    const matchesDateRangeTo = !filters.dateRange.to || !itemDate || new Date(itemDate) <= new Date(filters.dateRange.to);
    const currentAmount = parseFloat(item.balance || 0);
    const matchesAmountMin = !filters.amountRange.min || currentAmount >= parseFloat(filters.amountRange.min);
    const matchesAmountMax = !filters.amountRange.max || currentAmount <= parseFloat(filters.amountRange.max);
    return matchesSearch && matchesType && matchesStatus && matchesDateRange && matchesDateRangeTo && matchesAmountMin && matchesAmountMax;
  });

  const totalPages = Math.ceil(filteredData.length / itemsPerPage);
  const safeCurrentPage = Math.min(currentPage, Math.max(1, totalPages));
  const startIndex = (safeCurrentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const paginatedData = filteredData.slice(startIndex, endIndex);
  const totalAmount = filteredData.reduce((sum, item) => sum + item.balance, 0);

  const getFilterOptions = () => {
    return [
      {
        id: 'type',
        label: 'Type',
        type: 'select',
        value: filters.type,
        options: [
          { value: 'payable', label: 'Payable (We pay them)' },
          { value: 'receivable', label: 'Receivable (They pay us)' }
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

  const handleBulkExport = () => {
    const dataToExport = selectedItems.length > 0 ? selectedItems : filteredData;
    const filename = selectedItems.length > 0 ? 'selected_salary_data.csv' : 'salary_data.csv';
    const headers = ['Name', 'Phone', 'Position', 'Salary', 'Balance', 'Status', 'Hire Date'];
    exportToCSV(dataToExport, filename, headers);
  };

  const handleBulkPrint = async () => {
    const dataToPrint = selectedItems.length > 0 ? selectedItems : filteredData;
    const reportTitle = 'Salary Payments Report';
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

  const handleViewAll = () => setSelectedItems([]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading salary payments...</p>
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
        placeholder="Search salary payments..."
        showAdvancedFilters={true}
      />

      <TableActions
        selectedItems={selectedItems}
        onBulkAction={handleBulkExport}
        onView={handleViewAll}
        onPrint={handleBulkPrint}
        onExport={handleBulkExport}
        availableActions={['view', 'print', 'export']}
        showBulkActions={true}
      />

      <div className="flex items-center justify-between mb-4">
        <div className="text-sm text-gray-600">Total Employees: {filteredData.length}</div>
        <div className={`text-sm font-medium ${totalAmount < 0 ? 'text-red-600' : totalAmount > 0 ? 'text-orange-600' : 'text-gray-600'}`}>
          Net Balance: {formatCurrency(totalAmount)}
        </div>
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
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Employee Details</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Position & Salary</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Salary Calculation</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Balance Due</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {paginatedData.map((item) => (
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
                      <div className="text-sm text-gray-500">{item.phone || 'N/A'}</div>
                      {item.email && <div className="text-xs text-gray-400">{item.email}</div>}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm">
                      <div className="text-gray-900"><span className="font-medium">Position:</span> {item.position || 'N/A'}</div>
                      <div className="text-gray-700"><span className="font-medium">Monthly:</span> {formatCurrency(item.salary || 0)}</div>
                      <div className="text-gray-600"><span className="font-medium">Daily:</span> {formatCurrency(item.daily_salary || 0)}</div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm">
                      <div className="text-gray-900"><span className="font-medium">Days Worked:</span> {item.days_worked || 0}</div>
                      <div className="text-orange-700"><span className="font-medium">Accumulated:</span> {formatCurrency(item.accumulated_salary || 0)}</div>
                      {item.last_payment_date && <div className="text-xs text-gray-500">Last Paid: {new Date(item.last_payment_date).toLocaleDateString()}</div>}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm">
                      <div className={`font-medium ${item.balance < 0 ? 'text-red-600' : item.balance > 0 ? 'text-orange-600' : 'text-gray-600'}`}>
                        {formatCurrency(item.balance)}
                        {item.balance < 0 && <span className="ml-1 text-xs">(Advance)</span>}
                      </div>
                      <div className="text-xs text-gray-500">Salary Due: {formatCurrency(item.salary_due || 0)}</div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                    <div className="flex space-x-2">
                      <button onClick={() => onViewDetails && onViewDetails(item)} className="text-blue-600 hover:text-blue-900 font-medium">
                        View Details
                      </button>
                      <button
                        onClick={() => {
                          setSelectedAccount(item);
                          setPaymentData({
                            amount: '',
                            date: new Date().toISOString().split('T')[0],
                            paymentAccountId: '',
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
      
      <Pagination
        currentPage={safeCurrentPage}
        totalPages={totalPages}
        onPageChange={handlePageChange}
        itemsPerPage={itemsPerPage}
        totalItems={filteredData.length}
        onItemsPerPageChange={handleItemsPerPageChange}
      />

      {showPaymentForm && selectedAccount && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
          <div className="relative top-20 mx-auto p-5 border w-11/12 md:w-3/4 lg:w-1/2 shadow-lg rounded-md bg-white">
            <div className="mt-3">
              <h3 className="text-lg font-medium text-gray-900 mb-4">Pay Salary - {selectedAccount.account_name}</h3>
              
              {/* Payment details summary */}
              <div className="mb-4 p-4 bg-orange-50 border border-orange-200 rounded-md">
                <div className="text-sm font-medium text-orange-900 mb-2">Payment details</div>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-orange-700">Employee</span>
                    <span className="font-medium text-orange-900">{selectedAccount.account_name}</span>
                  </div>
                  {(selectedAccount.position || selectedAccount.salary) && (
                    <div className="flex justify-between">
                      <span className="text-orange-700">Position / Monthly</span>
                      <span className="text-orange-900">{selectedAccount.position || 'N/A'} • {formatCurrency(selectedAccount.salary || 0)}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="text-orange-700">Accumulated salary</span>
                    <span className="font-medium text-orange-900">{formatCurrency(selectedAccount.accumulated_salary || 0)}</span>
                  </div>
                  <div className="flex justify-between font-medium pt-1 border-t border-orange-200">
                    <span className="text-orange-800">Balance due</span>
                    <span className={`${(selectedAccount.balance ?? 0) < 0 ? 'text-red-600' : 'text-orange-900'}`}>
                      {formatCurrency(selectedAccount.balance ?? selectedAccount.current_balance ?? 0)}
                      {(selectedAccount.balance ?? 0) < 0 && ' (Advance)'}
                    </span>
                  </div>
                </div>
              </div>

              {selectedAccount.account_type === 'employee' && (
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
                  </div>
                  <div className="mt-3 p-2 bg-orange-100 rounded text-xs text-orange-800">
                    <strong>Auto-Calculation:</strong> Balance updates daily based on hiring date and last payment. Daily salary = Monthly salary ÷ 30 days.
                  </div>
                  {selectedAccount.salary_periods && selectedAccount.salary_periods.length > 0 && (
                    <div className="mt-3 p-3 bg-white border border-orange-200 rounded">
                      <h5 className="text-xs font-medium text-orange-900 mb-2">Salary Period Breakdown:</h5>
                      <div className="space-y-1 max-h-32 overflow-y-auto">
                        {selectedAccount.salary_periods.map((period, idx) => (
                          <div key={idx} className="text-xs text-orange-800 border-b border-orange-100 pb-1">
                            <div className="flex justify-between">
                              <span>{new Date(period.startDate).toLocaleDateString()} - {new Date(period.endDate).toLocaleDateString()}</span>
                              <span className="font-medium">{formatCurrency(period.amount)}</span>
                            </div>
                            <div className="text-orange-600 text-xs">
                              {period.days} days × {formatCurrency(period.dailySalary)}/day (Salary: {formatCurrency(period.salary)}/month)
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-md">
                <div className="text-sm text-blue-800">
                  <strong>Business Logic:</strong>
                  <div>
                    <p className="mb-2">💼 <strong>Salary Payments:</strong> Pay employee salaries</p>
                    <p className="text-xs text-blue-700">Employee balance is calculated daily based on hire date and last payment. Balance shows accumulated salary owed.</p>
                  </div>
                </div>
              </div>
              
              <form key={`salary-${selectedAccount?.account_id || 'none'}`} onSubmit={handleSalaryPayment} className="space-y-4">
                <AmountInput
                  label="Amount *"
                  value={paymentData.amount}
                  onChange={(val) => {
                    if (val === '' || /^\d*\.?\d*$/.test(val)) {
                      setPaymentData(prev => ({ ...prev, amount: val }));
                    }
                  }}
                  maxAmount={Math.max(0, selectedAccount?.balance ?? selectedAccount?.accumulated_salary ?? 0)}
                  hint="Amount to pay"
                  required
                  disabled={submittingPayment}
                  accentColor="orange"
                />
                {(selectedAccount?.accumulated_salary ?? 0) > 0 && parseFloat(paymentData.amount || 0) > selectedAccount.accumulated_salary && (
                  <div className="p-2 bg-yellow-100 border border-yellow-300 rounded text-sm text-yellow-800">
                    ⚠️ <strong>Advance Payment:</strong> Exceeds earned salary of {formatCurrency(selectedAccount.accumulated_salary)}.
                  </div>
                )}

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
                    required
                    disabled={submittingPayment}
                    onChange={(e) => setPaymentData({...paymentData, paymentAccountId: e.target.value})}
                    className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="">Select Payment Account</option>
                    <option value="cash">💵 Cash (Balance: {formatCurrency(cashBalance)})</option>
                    {bankAccounts.map(bank => {
                      const accountName = bank.accountName || bank.account_name || bank.name || 'Bank Account';
                      const bankName = bank.bankName || '';
                      const balance = parseFloat(bank.current_balance) || parseFloat(bank.currentBalance) || 0;
                      return (
                        <option key={bank.id} value={bank.id}>
                          🏦 {accountName}{bankName ? ' - ' + bankName : ''} (Balance: {formatCurrency(balance)})
                        </option>
                      );
                    })}
                  </select>
                  {paymentData.paymentAccountId && (
                    <p className="mt-1 text-sm text-blue-600">
                      ✓ Paying from: {paymentData.paymentAccountId === 'cash' ? 'Cash' : (bankAccounts.find(b => b.id == paymentData.paymentAccountId)?.accountName || bankAccounts.find(b => b.id == paymentData.paymentAccountId)?.account_name || bankAccounts.find(b => b.id == paymentData.paymentAccountId)?.name || 'Bank')}
                    </p>
                  )}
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
                        paymentAccountId: '',
                        notes: ''
                      });
                    }}
                    className={`px-4 py-2 border border-gray-300 rounded-md ${
                      submittingPayment ? 'text-gray-400 cursor-not-allowed' : 'text-gray-700 hover:bg-gray-50'
                    }`}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submittingPayment}
                    className={`px-4 py-2 text-white rounded-md ${
                      submittingPayment ? 'bg-gray-400 cursor-not-allowed' : 'bg-orange-600 hover:bg-orange-700'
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
    </div>
  );
};

export default withConfirmDialog(SalaryPayments);
