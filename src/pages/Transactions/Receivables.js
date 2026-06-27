import React, { useState, useEffect } from 'react';
import { formatCurrency } from '../../utils/currency';
import withConfirmDialog from '../../components/withConfirmDialog';
import Pagination from '../../components/Pagination';
import SearchFilters from '../../components/SearchFilters';
import TableActions from '../../components/TableActions';
import { exportToCSV, printData } from '../../components/ActionButtons';
import AmountInput from '../../components/AmountInput';

const Receivables = ({ confirmDialog, onViewDetails, onRefresh }) => {
  const [receivables, setReceivables] = useState([]);
  const [bankAccounts, setBankAccounts] = useState([]);
  const [cashBalance, setCashBalance] = useState(0);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [showPaymentForm, setShowPaymentForm] = useState(false);
  const [selectedAccount, setSelectedAccount] = useState(null);
  const [submittingPayment, setSubmittingPayment] = useState(false);
  const [paymentData, setPaymentData] = useState({
    amount: '',
    date: new Date().toISOString().split('T')[0],
    paymentMethod: 'cash',
    paymentAccountId: '', // Bank account ID or 'cash' - where we receive the payment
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
        paymentMethod: 'cash',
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
      let payablesReceivables = { payables: [], receivables: [] };
      let bankAccountsData = [];
      let cashBalanceData = 0;
      
      try {
        payablesReceivables = await window.electronAPI?.getPayablesReceivables?.() || { payables: [], receivables: [] };
      } catch (error) {
        console.error('Error loading payables/receivables:', error);
      }
      
      try {
        bankAccountsData = await window.electronAPI?.getBankAccounts?.() || [];
        const paymentAccounts = bankAccountsData.filter(acc => {
          const accountType = acc.account_type || acc.accountType;
          if (accountType === 'cash') return true;
          return acc.isOwner !== false && acc.is_owner !== false;
        });
        bankAccountsData = paymentAccounts;
      } catch (error) {
        console.error('Error loading bank accounts:', error);
      }
      
      try {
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
      
      const filteredReceivables = (payablesReceivables.receivables || []).filter(
        item => item.account_type !== 'employee' && (item.balance_amount ?? item.balance ?? 0) > 0
      );
      setReceivables(filteredReceivables);
      setBankAccounts(bankAccountsData);
      setCashBalance(cashBalanceData);
    } catch (error) {
      console.error('Error loading data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleReceivePayment = async (e) => {
    e.preventDefault();
    if (submittingPayment) return;
    const amount = parseFloat(paymentData.amount);
    const paymentAccountId = paymentData.paymentAccountId;
    
    if (isNaN(amount) || amount <= 0) {
      confirmDialog.confirmAction({
        title: 'Invalid Amount',
        message: 'Please enter a valid amount greater than 0.',
        type: 'warning',
        confirmText: 'OK',
        onConfirm: () => {}
      });
      return;
    }
    
    if (!paymentAccountId) {
      confirmDialog.confirmAction({
        title: 'Account Required',
        message: 'Please select where you want to receive this payment (Bank or Cash)',
        type: 'warning',
        confirmText: 'OK',
        onConfirm: () => {}
      });
      return;
    }
    
    let paymentAccountName = '';
    if (paymentAccountId === 'cash') {
      paymentAccountName = 'Cash';
    } else {
      const bankAccount = bankAccounts.find(acc => acc.id == paymentAccountId);
      if (!bankAccount) {
        confirmDialog.confirmAction({
          title: 'Account Not Found',
          message: 'Selected bank account not found. Please select a different account.',
          type: 'error',
          confirmText: 'OK',
          onConfirm: () => {}
        });
        return;
      }
      paymentAccountName = bankAccount.accountName || bankAccount.account_name || bankAccount.name || 'Bank Account';
    }
    
    confirmDialog.confirmUpdate({
      title: 'Confirm Payment Received',
      message: `Are you sure you want to record a payment of ${formatCurrency(amount)} received from ${selectedAccount.account_name} into ${paymentAccountName}?`,
      itemName: selectedAccount.account_name,
      onConfirm: async () => {
        setSubmittingPayment(true);
        try {
          const transactionData = {
            type: 'receivable',
            date: paymentData.date,
            description: `Payment received from ${selectedAccount.account_name} to ${paymentAccountName}`,
            amount: amount,
            total_amount: amount,
            payment_method: paymentData.paymentMethod || (paymentAccountId === 'cash' ? 'cash' : 'bank_transfer'),
            status: 'completed',
            notes: paymentData.notes,
            from_account_type: selectedAccount.account_type,
            from_account_id: selectedAccount.account_id,
            to_account_type: paymentAccountId === 'cash' ? 'cash' : 'bank',
            to_account_id: paymentAccountId === 'cash' ? null : paymentAccountId,
            skip_balance_update: false
          };
          
          await window.electronAPI?.addTransaction?.(transactionData);
          await window.electronAPI?.updateAccountBalance?.(selectedAccount.account_type, selectedAccount.account_id, amount, 'subtract');
          
          if (paymentAccountId === 'cash') {
            await window.electronAPI?.updateCashBalance?.(amount, 'add');
          } else {
            await window.electronAPI?.updateBankAccountBalance?.(parseInt(paymentAccountId), amount, 'add');
          }
          
          try {
            const payablesReceivables = await window.electronAPI?.getPayablesReceivables?.() || { receivables: [] };
            const receivableEntry = selectedAccount.id
              ? payablesReceivables.receivables.find(r => r.id === selectedAccount.id)
              : payablesReceivables.receivables.find(r =>
                  r.account_type === selectedAccount.account_type &&
                  r.account_id === selectedAccount.account_id &&
                  (r.balance_amount > 0 || r.balance > 0)
                );
            
            if (receivableEntry && receivableEntry.id) {
              const currentBalance = receivableEntry.balance_amount ?? receivableEntry.balance ?? 0;
              const newBalance = Math.max(0, currentBalance - amount);
              const newPaidAmount = (receivableEntry.paid_amount || 0) + amount;
              const newStatus = newBalance <= 0 ? 'paid' : 'partial';
              
              await window.electronAPI?.storageUpdate?.('payables_receivables', receivableEntry.id, {
                balance_amount: newBalance,
                paid_amount: newPaidAmount,
                status: newStatus,
                updated_at: new Date().toISOString()
              });
              
              const cashAcc = bankAccounts.find(a => (a.account_type || a.accountType) === 'cash');
              const bankAccountIdForRecord = paymentAccountId === 'cash' ? (cashAcc?.id ?? null) : parseInt(paymentAccountId);
              if (window.electronAPI?.recordPayment) {
                await window.electronAPI.recordPayment({
                  payable_receivable_id: receivableEntry.id,
                  amount,
                  payment_date: paymentData.date,
                  payment_method: paymentData.paymentMethod || (paymentAccountId === 'cash' ? 'cash' : 'bank_transfer'),
                  reference_number: `RECV-${Date.now()}-${receivableEntry.id}`,
                  bank_account_id: bankAccountIdForRecord,
                  notes: paymentData.notes || `Payment received from ${selectedAccount.account_name}`
                });
              }
            }
          } catch (err) {
            console.error('Error updating receivable entry:', err);
          }
          
          setPaymentData({
            amount: '',
            date: new Date().toISOString().split('T')[0],
            paymentMethod: 'cash',
            paymentAccountId: '',
            notes: ''
          });
          await loadData();
          setShowPaymentForm(false);
          setSelectedAccount(null);
          onRefresh?.();
          
          confirmDialog.confirmAction({
            title: 'Success',
            message: `Payment received successfully!\n\n${formatCurrency(amount)} received from ${selectedAccount.account_name} into ${paymentAccountName}`,
            type: 'success',
            confirmText: 'OK',
            onConfirm: () => {}
          });
        } catch (error) {
          console.error('Error processing payment received:', error);
          confirmDialog.confirmAction({
            title: 'Error',
            message: `Error processing payment: ${error.message || 'Please try again.'}`,
            type: 'error',
            confirmText: 'OK',
            onConfirm: () => { setSubmittingPayment(false); }
          });
        } finally {
          setSubmittingPayment(false);
        }
      }
    });
  };

  const filteredData = receivables.filter(item => {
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
    const currentAmount = parseFloat(item.balance_amount ?? item.balance ?? 0);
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
    const filename = selectedItems.length > 0 ? 'selected_receivables_data.csv' : 'receivables_data.csv';
    const headers = ['Account Name', 'Phone', 'Email', 'Balance', 'Type', 'Address', 'Notes'];
    exportToCSV(dataToExport, filename, headers);
  };

  const handleBulkPrint = async () => {
    const dataToPrint = selectedItems.length > 0 ? selectedItems : filteredData;
    const reportTitle = 'Receivables Report';
    const printDataArray = dataToPrint.map(item => ({
      'Account Name': item.account_name || item.name || '',
      'Phone': item.phone || '',
      'Email': item.email || '',
      'Balance': formatCurrency(item.balance || 0),
      'Type': item.type || '',
      'Address': item.address || '',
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
          <p className="text-gray-600">Loading receivables...</p>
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
        placeholder="Search receivables..."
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
        <div className="text-sm text-gray-600">Total Receivables: {filteredData.length}</div>
        <div className="text-sm font-medium text-green-600">{formatCurrency(totalAmount)}</div>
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
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Account Details</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Account Type</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Vehicle & Driver</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Balance</th>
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
                      <div className="text-sm text-gray-500">{item.account_type.charAt(0).toUpperCase() + item.account_type.slice(1)}</div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex flex-col space-y-1">
                      <span className="inline-flex px-2 py-1 text-xs font-semibold rounded-full bg-green-100 text-green-800">
                        Receivable (They owe us)
                      </span>
                      <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                        item.account_type === 'customer' ? 'bg-blue-100 text-blue-800' :
                        item.account_type === 'supplier' ? 'bg-green-100 text-green-800' :
                        item.account_type === 'employee' ? 'bg-purple-100 text-purple-800' :
                        item.account_type === 'vehicle' ? 'bg-orange-100 text-orange-800' :
                        'bg-gray-100 text-gray-800'
                      }`}>
                        {item.account_type}
                      </span>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm">
                      <div className="text-gray-900"><span className="font-medium">Vehicle:</span> {item.recentVehicle || 'N/A'}</div>
                      <div className="text-gray-500"><span className="font-medium">Driver:</span> {item.recentDriver || 'N/A'}</div>
                      {item.recentDate && <div className="text-xs text-gray-400">Last: {new Date(item.recentDate).toLocaleDateString()}</div>}
                      {item.recentTransactions > 0 && <div className="text-xs text-blue-600 mt-1">{item.recentTransactions} recent transactions</div>}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm font-medium text-green-600">{formatCurrency(item.balance_amount ?? item.balance ?? 0)}</div>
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
                            paymentMethod: 'cash',
                            paymentAccountId: '',
                            notes: ''
                          });
                          setShowPaymentForm(true);
                        }}
                        className="text-green-600 hover:text-green-900"
                      >
                        Receive Payment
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
              <h3 className="text-lg font-medium text-gray-900 mb-4">Receive Payment - {selectedAccount.account_name}</h3>
              
              <div className="mb-4 p-4 bg-gray-50 rounded-md">
                <div className="text-sm text-gray-600">Current Balance:</div>
                <div className="text-lg font-medium text-green-600">
                  {formatCurrency(selectedAccount.balance_amount ?? selectedAccount.balance ?? 0)}
                </div>
              </div>

              {/* Payment details summary */}
              <div className="mb-4 p-4 bg-slate-50 border border-slate-200 rounded-md">
                <div className="text-sm font-medium text-slate-800 mb-2">Payment details</div>
                <div className="space-y-2 text-sm">
                  {selectedAccount.invoice_number && (
                    <div className="flex justify-between">
                      <span className="text-slate-600">Invoice / Ref</span>
                      <span className="font-medium text-slate-900">{selectedAccount.invoice_number}</span>
                    </div>
                  )}
                  {selectedAccount.description && (
                    <div>
                      <span className="text-slate-600">For</span>
                      <span className="ml-2 text-slate-900">{selectedAccount.description}</span>
                    </div>
                  )}
                  {(selectedAccount.original_amount ?? 0) > 0 && (
                    <div className="flex justify-between">
                      <span className="text-slate-600">Original</span>
                      <span className="text-slate-700">{formatCurrency(selectedAccount.original_amount)}</span>
                    </div>
                  )}
                  {(selectedAccount.paid_amount ?? 0) > 0 && (
                    <div className="flex justify-between">
                      <span className="text-slate-600">Paid</span>
                      <span className="text-green-600">{formatCurrency(selectedAccount.paid_amount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between font-medium pt-1 border-t border-slate-200">
                    <span className="text-slate-700">Balance due</span>
                    <span className="text-green-600">{formatCurrency(selectedAccount.balance_amount ?? selectedAccount.balance ?? 0)}</span>
                  </div>
                </div>
              </div>
              
              <form key={`receivables-${selectedAccount?.account_id || 'none'}`} onSubmit={handleReceivePayment} className="space-y-4">
                <AmountInput
                  label="Amount *"
                  value={paymentData.amount}
                  onChange={(val) => {
                    if (val === '' || /^\d*\.?\d*$/.test(val)) {
                      setPaymentData(prev => ({ ...prev, amount: val }));
                    }
                  }}
                  maxAmount={selectedAccount?.balance_amount ?? selectedAccount?.balance ?? 0}
                  hint="Amount to receive"
                  required
                  disabled={submittingPayment}
                  accentColor="green"
                />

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
                  <label className="block text-sm font-medium text-gray-700">Receive Payment Into *</label>
                  <select
                    value={paymentData.paymentAccountId}
                    disabled={submittingPayment}
                    required
                    onChange={(e) => {
                      const accountId = e.target.value;
                      setPaymentData({...paymentData, paymentAccountId: accountId, paymentMethod: accountId === 'cash' ? 'cash' : 'bank_transfer'});
                    }}
                    className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="">Select Account to Receive Payment</option>
                    <option value="cash">💵 Cash (Balance: {formatCurrency(cashBalance)})</option>
                    {bankAccounts
                      .filter(acc => (acc.account_type || acc.accountType) !== 'cash')
                      .map(acc => {
                        const name = acc.accountName || acc.account_name || acc.name || 'Bank Account';
                        const bankName = acc.bankName || acc.bank_name || '';
                        const bal = parseFloat(acc.current_balance ?? acc.currentBalance ?? 0);
                        return (
                          <option key={acc.id} value={acc.id}>
                            🏦 {name}{bankName ? ' - ' + bankName : ''} (Balance: {formatCurrency(bal)})
                          </option>
                        );
                      })}
                  </select>
                  {!paymentData.paymentAccountId && (
                    <p className="mt-1 text-sm text-yellow-600">⚠️ Please select where you want to receive this payment</p>
                  )}
                  {paymentData.paymentAccountId && (
                    <p className="mt-1 text-sm text-green-600">
                      ✓ Receiving into: {paymentData.paymentAccountId === 'cash' ? 'Cash' : (bankAccounts.find(acc => acc.id == paymentData.paymentAccountId)?.accountName || bankAccounts.find(acc => acc.id == paymentData.paymentAccountId)?.account_name || 'Bank Account')}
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
                        paymentMethod: 'cash',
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
                      submittingPayment ? 'bg-gray-400 cursor-not-allowed' : 'bg-green-600 hover:bg-green-700'
                    }`}
                  >
                    {submittingPayment ? 'Processing...' : 'Receive Payment'}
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

export default withConfirmDialog(Receivables);