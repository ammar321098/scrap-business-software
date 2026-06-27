import React, { useState, useEffect } from 'react';
import { formatCurrency } from '../../utils/currency';
import withConfirmDialog from '../../components/withConfirmDialog';
import Pagination from '../../components/Pagination';
import SearchFilters from '../../components/SearchFilters';
import TableActions from '../../components/TableActions';
import { exportToCSV, printData } from '../../components/ActionButtons';
import AmountInput from '../../components/AmountInput';
import { EyeIcon } from '@heroicons/react/24/outline';

const Payables = ({ confirmDialog, onViewDetails, onRefresh }) => {
  const [payables, setPayables] = useState([]);
  const [vehicles, setVehicles] = useState([]);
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
    paymentAccountId: '', // Bank account ID or 'cash'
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

  // Reset form data when form is opened/closed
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

  // Reset pagination when search term or filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, filters]);

  const loadData = async () => {
    try {
      setLoading(true);
      
      let payablesReceivables = { payables: [], receivables: [] };
      let vehiclesData = [];
      let bankAccountsData = [];
      let cashBalanceData = 0;
      
      try {
        payablesReceivables = await window.electronAPI?.getPayablesReceivables?.() || { payables: [], receivables: [] };
      } catch (error) {
        console.error('Error loading payables/receivables:', error);
      }
      
      try {
        vehiclesData = await window.electronAPI?.getVehicles?.() || [];
      } catch (error) {
        console.error('Error loading vehicles:', error);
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
      
      // Filter out employees from payables - they are handled in Salary Payments tab
      const filteredPayables = (payablesReceivables.payables || []).filter(
        item => item.account_type !== 'employee'
      );
      setPayables(filteredPayables);
      setVehicles(vehiclesData);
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
      paymentAccountName = bankAccount.accountName || bankAccount.account_name || bankAccount.name || 'Bank Account';
    }
    
    // Validate sufficient balance
    if (amount > availableBalance) {
      confirmDialog.confirmAction({
        title: 'Insufficient Balance',
        message: `Insufficient balance in ${paymentAccountName}!\n\nRequired: ${formatCurrency(amount)}\nAvailable: ${formatCurrency(availableBalance)}\nShortfall: ${formatCurrency(amount - availableBalance)}\n\nPlease reduce the payment amount or select a different payment account.`,
        type: 'warning',
        confirmText: 'OK',
        onConfirm: () => {
          // Form inputs remain enabled after dialog closes
          // User can correct the amount
        }
      });
      return;
    }
    
    confirmDialog.confirmUpdate({
      title: 'Confirm Payment',
      message: `Are you sure you want to make a payment of ${formatCurrency(amount)} to ${selectedAccount.account_name} from ${paymentAccountName}?\n\nAvailable Balance: ${formatCurrency(availableBalance)}\nRemaining after payment: ${formatCurrency(availableBalance - amount)}`,
      itemName: selectedAccount.account_name,
      onConfirm: async () => {
        setSubmittingPayment(true);
        try {
          // Create transaction to reduce payable balance
          const transactionData = {
            type: 'payable',
            date: paymentData.date,
            description: `Payment to ${selectedAccount.account_name} from ${paymentAccountName}`,
            amount: amount,
            total_amount: amount,
            payment_method: paymentData.paymentMethod,
            status: 'completed',
            notes: paymentData.notes,
            from_account_type: paymentAccountId === 'cash' ? 'cash' : 'bank',
            from_account_id: paymentAccountId === 'cash' ? null : paymentAccountId,
            to_account_type: selectedAccount.account_type,
            to_account_id: selectedAccount.account_id,
            skip_balance_update: false
          };

          // Add transaction
          await window.electronAPI?.addTransaction?.(transactionData);
          
          // Update supplier/vehicle/employee balance (reduce what we owe)
          await window.electronAPI?.updateAccountBalance?.(selectedAccount.account_type, selectedAccount.account_id, amount, 'subtract');
          
          // Update cash or bank balance (we are paying out, so subtract)
          if (paymentAccountId === 'cash') {
            await window.electronAPI?.updateCashBalance?.(amount, 'subtract');
          } else {
            await window.electronAPI?.updateBankAccountBalance?.(parseInt(paymentAccountId), amount, 'subtract');
          }
          
          // Update payable/receivable entry if it exists
          try {
            const payablesReceivables = await window.electronAPI?.getPayablesReceivables?.() || { payables: [] };
            const payableEntry = selectedAccount.id
              ? payablesReceivables.payables.find(p => p.id === selectedAccount.id)
              : payablesReceivables.payables.find(p => 
                  p.account_type === selectedAccount.account_type && 
                  p.account_id === selectedAccount.account_id &&
                  (p.balance_amount > 0 || p.balance > 0)
                );
            
            if (payableEntry && payableEntry.id) {
              // CRITICAL FIX: Get the actual supplier/customer/vehicle balance to ensure accuracy
              // The payable entry balance might be stale, so we refresh it from the actual account balance
              let actualAccountBalance = null; // Use null to indicate we haven't retrieved it yet
              try {
                if (selectedAccount.account_type === 'supplier') {
                  const supplier = await window.electronAPI?.getSupplier?.(selectedAccount.account_id);
                  actualAccountBalance = supplier ? (parseFloat(supplier.current_balance) || 0) : 0;
                } else if (selectedAccount.account_type === 'customer') {
                  const customer = await window.electronAPI?.getCustomer?.(selectedAccount.account_id);
                  actualAccountBalance = customer ? (parseFloat(customer.current_balance) || 0) : 0;
                } else if (selectedAccount.account_type === 'vehicle') {
                  const vehicle = await window.electronAPI?.getVehicle?.(selectedAccount.account_id);
                  actualAccountBalance = vehicle ? (parseFloat(vehicle.current_balance) || 0) : 0;
                }
              } catch (error) {
                console.error('Error getting actual account balance:', error);
                actualAccountBalance = null; // Mark as not retrieved
              }
              
              // Use actual account balance if we successfully retrieved it, otherwise use payable entry balance
              const currentBalance = actualAccountBalance !== null ? actualAccountBalance : 
                                    (payableEntry.balance_amount !== undefined ? payableEntry.balance_amount : payableEntry.balance || 0);
              
              // Calculate new balance after payment (subtract payment amount)
              const newBalance = Math.max(0, currentBalance - amount);
              const newPaidAmount = (payableEntry.paid_amount || 0) + amount;
              
              let newStatus = 'partial';
              if (newBalance <= 0) {
                newStatus = 'paid';
              }
              
              // Update payable entry using storage service update method
              await window.electronAPI?.storageUpdate?.('payables_receivables', payableEntry.id, {
                balance_amount: newBalance,
                paid_amount: newPaidAmount,
                status: newStatus,
                updated_at: new Date().toISOString()
              });
              // Record payment in payments table for history
              const cashAcc = bankAccounts.find(a => (a.account_type || a.accountType) === 'cash');
              const bankAccountIdForRecord = paymentAccountId === 'cash' ? (cashAcc?.id ?? null) : parseInt(paymentAccountId);
              const payRef = `PAY-${Date.now()}-${payableEntry.id}`;
              if (window.electronAPI?.recordPayment) {
                await window.electronAPI.recordPayment({
                  payable_receivable_id: payableEntry.id,
                  amount,
                  payment_date: paymentData.date,
                  payment_method: paymentData.paymentMethod || (paymentAccountId === 'cash' ? 'cash' : 'bank_transfer'),
                  reference_number: payRef,
                  bank_account_id: bankAccountIdForRecord,
                  notes: paymentData.notes || `Payment to ${selectedAccount.account_name}`
                });
              }
            } else {
              // No payable entry found - this is okay, the payment was still processed
            }
          } catch (error) {
            console.error('Error updating payable entry:', error);
            // Don't fail the payment if payable entry update fails
          }
          
          // Note: Balance updates are handled automatically by the transaction system
          // The updateAccountBalancesFromTransaction method handles both cash and bank account balance updates

          await loadData();
          onRefresh?.();
          
          // Close form immediately after successful payment
          setPaymentData({
            amount: '',
            date: new Date().toISOString().split('T')[0],
            paymentMethod: 'cash',
            paymentAccountId: '',
            notes: ''
          });
          
          setShowPaymentForm(false);
          setSelectedAccount(null);
          
          // Show success message after form is closed
          confirmDialog.confirmAction({
            title: 'Payment Successful',
            message: `Payment processed successfully!\n\n${formatCurrency(amount)} paid to ${selectedAccount.account_name} from ${paymentAccountName}`,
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

  // Get payables data including vehicles with balances
  // Deduplicate: if a vehicle has a payable entry, use that; otherwise show vehicle directly
  const getCurrentData = () => {
    // Get vehicle IDs that already have payable entries
    const vehiclesWithPayables = new Set(
      payables
        .filter(p => p.account_type === 'vehicle')
        .map(p => p.account_id)
    );
    
    // Only show vehicles that don't have a payable entry OR have a balance but no payable
    const vehiclesWithoutPayables = vehicles
      .filter(vehicle => {
        const vehicleId = vehicle.id;
        const hasPayable = vehiclesWithPayables.has(vehicleId);
        const hasBalance = (vehicle.current_balance || 0) !== 0;
        // Show vehicle if it has balance but no payable entry
        return hasBalance && !hasPayable;
      })
      .map(vehicle => ({
        account_id: vehicle.id,
        account_name: vehicle.name || vehicle.plate_number || vehicle.plateNumber,
        account_type: 'vehicle',
        balance: vehicle.current_balance || 0,
        phone: vehicle.driver_phone || vehicle.driverPhone,
        email: '',
        address: '',
        plate_number: vehicle.plate_number || vehicle.plateNumber,
        driver_name: vehicle.driver_name || vehicle.driverName,
        model: vehicle.model,
        year: vehicle.year,
        type: vehicle.type,
        status: vehicle.status,
        notes: vehicle.notes
      }));
    
    // Filter payables to only show those with balance > 0 (hide fully paid ones)
    // CRITICAL: Show suppliers as long as they have ANY balance > 0, even after partial payments
    const activePayables = payables.filter(p => {
      // Get balance from either balance_amount or balance field
      const balance = p.balance_amount !== undefined ? p.balance_amount : p.balance || 0;
      // IMPORTANT: Show payable if balance > 0 (even if it's a partial payment)
      // This ensures suppliers remain visible until fully paid
      return balance > 0;
    }).map(p => {
      // Enrich vehicle payables with vehicle information
      if (p.account_type === 'vehicle') {
        const vehicle = vehicles.find(v => v.id == p.account_id);
        if (vehicle) {
          return {
            ...p,
            plate_number: vehicle.plate_number || vehicle.plateNumber || p.account_name || 'N/A',
            driver_name: vehicle.driver_name || vehicle.driverName || 'N/A',
            phone: vehicle.driver_phone || vehicle.driverPhone || '',
            account_name: p.account_name || vehicle.name || vehicle.plate_number || vehicle.plateNumber || 'Vehicle'
          };
        }
      }
      return p;
    });
    
    return [...activePayables, ...vehiclesWithoutPayables];
  };

  // Advanced filtering logic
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
    const matchesDateRange = !filters.dateRange.from || !itemDate || 
      new Date(itemDate) >= new Date(filters.dateRange.from);
    const matchesDateRangeTo = !filters.dateRange.to || !itemDate || 
      new Date(itemDate) <= new Date(filters.dateRange.to);

    const currentAmount = parseFloat(item.balance || 0);
    const matchesAmountMin = !filters.amountRange.min || currentAmount >= parseFloat(filters.amountRange.min);
    const matchesAmountMax = !filters.amountRange.max || currentAmount <= parseFloat(filters.amountRange.max);

    return matchesSearch && matchesType && matchesStatus && 
           matchesDateRange && matchesDateRangeTo && matchesAmountMin && matchesAmountMax;
  });

  // Pagination logic
  const totalPages = Math.ceil(filteredData.length / itemsPerPage);
  const safeCurrentPage = Math.min(currentPage, Math.max(1, totalPages));
  const startIndex = (safeCurrentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const paginatedData = filteredData.slice(startIndex, endIndex);

  const totalAmount = filteredData.reduce((sum, item) => {
    const balance = item.balance_amount !== undefined ? item.balance_amount : item.balance || 0;
    return sum + balance;
  }, 0);

  // Filter options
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
    const filename = selectedItems.length > 0 ? 'selected_payables_data.csv' : 'payables_data.csv';
    const headers = ['Account Name', 'Phone', 'Email', 'Balance', 'Type', 'Address', 'Notes'];
    exportToCSV(dataToExport, filename, headers);
  };

  const handleBulkPrint = async () => {
    const dataToPrint = selectedItems.length > 0 ? selectedItems : filteredData;
    const reportTitle = 'Payables Report';
    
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
          <p className="text-gray-600">Loading payables...</p>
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
        placeholder="Search payables..."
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
          Total Payables: {filteredData.length}
        </div>
        <div className="text-sm font-medium text-red-600">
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
                  Account Details
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Account Type
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Vehicle & Driver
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
                <tr key={`${item.account_type}-${item.account_id}-${item.id || item.invoice_number || index}`} className="hover:bg-gray-50">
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
                        {item.account_type.charAt(0).toUpperCase() + item.account_type.slice(1)}
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex flex-col space-y-1">
                      <span className="inline-flex px-2 py-1 text-xs font-semibold rounded-full bg-red-100 text-red-800">
                        Payable (We owe them)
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
                      <div className="text-gray-900">
                        <span className="font-medium">Vehicle:</span> {item.account_type === 'vehicle' ? (item.plate_number || item.account_name || 'N/A') : (item.recentVehicle || 'N/A')}
                      </div>
                      <div className="text-gray-500">
                        <span className="font-medium">Driver:</span> {item.account_type === 'vehicle' ? (item.driver_name || 'N/A') : (item.recentDriver || 'N/A')}
                      </div>
                      {item.recentDate && (
                        <div className="text-xs text-gray-400">
                          Last: {new Date(item.recentDate).toLocaleDateString()}
                        </div>
                      )}
                      {item.recentTransactions > 0 && (
                        <div className="text-xs text-blue-600 mt-1">
                          {item.recentTransactions} recent transactions
                        </div>
                      )}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm font-medium text-red-600">
                      {formatCurrency(item.balance_amount !== undefined ? item.balance_amount : item.balance || 0)}
                    </div>
                    {item.balance_amount !== undefined && item.balance_amount <= 0 && (
                      <div className="text-xs text-green-600 mt-1">✓ Paid</div>
                    )}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                    <div className="flex space-x-2">
                      <button
                        onClick={() => onViewDetails && onViewDetails(item)}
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
                            paymentAccountId: '',
                            notes: ''
                          });
                          setShowPaymentForm(true);
                        }}
                        className="text-red-600 hover:text-red-900"
                      >
                        Make Payment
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
                Make Payment - {selectedAccount.account_name}
              </h3>
              
              <div className="mb-4 p-4 bg-gray-50 rounded-md">
                <div className="text-sm text-gray-600">Current Balance:</div>
                <div className="text-lg font-medium text-red-600">
                  {formatCurrency(selectedAccount.balance_amount !== undefined ? selectedAccount.balance_amount : selectedAccount.balance || 0)}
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
                    <span className="text-red-600">{formatCurrency(selectedAccount.balance_amount ?? selectedAccount.balance ?? 0)}</span>
                  </div>
                </div>
              </div>

              
              <form 
                key={`payables-${selectedAccount?.account_id || 'none'}`}
                onSubmit={handlePayment} 
                className="space-y-4"
              >
                <AmountInput
                  label="Amount *"
                  value={paymentData.amount}
                  onChange={(val) => {
                    if (val === '' || /^\d*\.?\d*$/.test(val)) {
                      setPaymentData(prev => ({ ...prev, amount: val }));
                    }
                  }}
                  maxAmount={selectedAccount?.balance_amount ?? selectedAccount?.balance ?? 0}
                  hint="Amount to pay"
                  required
                  disabled={submittingPayment}
                  accentColor="red"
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
                        const accountName = acc.accountName || acc.account_name || acc.name || 'Bank Account';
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
                      ✓ Paying from: {paymentData.paymentAccountId === 'cash' ? 'Cash' : (bankAccounts.find(acc => acc.id == paymentData.paymentAccountId)?.accountName || bankAccounts.find(acc => acc.id == paymentData.paymentAccountId)?.account_name || bankAccounts.find(acc => acc.id == paymentData.paymentAccountId)?.name || 'Bank Account')}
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
                    {submittingPayment ? 'Processing...' : 'Make Payment'}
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

export default withConfirmDialog(Payables);