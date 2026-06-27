import React, { useState, useEffect } from 'react';
import { formatCurrency } from '../../utils/currency';
import withConfirmDialog from '../../components/withConfirmDialog';
import { PlusIcon, CurrencyDollarIcon } from '@heroicons/react/24/outline';

const ManualTransactions = ({ confirmDialog }) => {
  const [showManualForm, setShowManualForm] = useState(false);
  const [customers, setCustomers] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [bankAccounts, setBankAccounts] = useState([]);
  const [manualTransactionData, setManualTransactionData] = useState({
    type: 'transfer', // 'transfer', 'add_balance'
    from_account_type: 'customer',
    from_account_id: '',
    from_accounts: [], // Array of {account_type, account_id, amount} for multiple banks
    to_account_type: 'supplier',
    to_account_id: '',
    amount: '',
    description: '',
    date: new Date().toISOString().split('T')[0],
    payment_method: 'cash',
    notes: '',
    useMultipleBanks: false // Toggle for multiple bank payments
  });
  const [ownerBalance, setOwnerBalance] = useState(0);
  const [transactionValidation, setTransactionValidation] = useState({
    isValid: false,
    errors: []
  });

  useEffect(() => {
    loadData();
    loadOwnerBalance();
  }, []);

  useEffect(() => {
    if (manualTransactionData.useMultipleBanks || manualTransactionData.from_account_type === 'bank_account') {
      loadOwnerBalance();
    }
  }, [manualTransactionData.useMultipleBanks, manualTransactionData.from_account_type]);

  const loadOwnerBalance = async () => {
    try {
      // This will be called via IPC handler
      const balance = await window.electronAPI?.getOwnerTotalBalance?.() || 0;
      setOwnerBalance(balance);
    } catch (error) {
      console.error('Error loading owner balance:', error);
      setOwnerBalance(0);
    }
  };

  useEffect(() => {
    const validation = validateTransaction(manualTransactionData);
    setTransactionValidation(validation);
  }, [manualTransactionData]);

  const loadData = async () => {
    try {
      let customersData = [];
      let suppliersData = [];
      let employeesData = [];
      let vehiclesData = [];
      let bankAccountsData = [];
      
      try {
        customersData = await window.electronAPI?.getCustomers?.() || [];
      } catch (error) {
        console.error('Error loading customers:', error);
      }
      
      try {
        suppliersData = await window.electronAPI?.getSuppliers?.() || [];
      } catch (error) {
        console.error('Error loading suppliers:', error);
      }
      
      try {
        employeesData = await window.electronAPI?.getEmployees?.() || [];
      } catch (error) {
        console.error('Error loading employees:', error);
      }
      
      try {
        vehiclesData = await window.electronAPI?.getVehicles?.() || [];
      } catch (error) {
        console.error('Error loading vehicles:', error);
      }
      
      try {
        bankAccountsData = await window.electronAPI?.getBankAccounts?.() || [];
      } catch (error) {
        console.error('Error loading bank accounts:', error);
      }
      
      setCustomers(customersData);
      setSuppliers(suppliersData);
      setEmployees(employeesData);
      setVehicles(vehiclesData);
      setBankAccounts(bankAccountsData);
    } catch (error) {
      console.error('Error loading data:', error);
    }
  };

  const validateTransaction = (data) => {
    const errors = [];
    
    if (!data.description || data.description.trim() === '') {
      errors.push('Description is required');
    }
    
    // Validate amount based on transaction type
    if (data.type === 'add_balance') {
      if (!data.amount || parseFloat(data.amount) <= 0) {
        errors.push('Amount must be greater than 0');
      }
    } else {
      // For transfers, check total amount
      let totalAmount = 0;
      if (data.useMultipleBanks && data.from_accounts && data.from_accounts.length > 0) {
        totalAmount = data.from_accounts.reduce((sum, acc) => sum + parseFloat(acc.amount || 0), 0);
      } else {
        totalAmount = parseFloat(data.amount || 0);
      }
      
      if (totalAmount <= 0) {
        errors.push('Total amount must be greater than 0');
      }
      
      // Check owner balance if using owner bank accounts
      if (data.useMultipleBanks && data.from_accounts && data.from_accounts.length > 0) {
        const ownerAccounts = data.from_accounts.filter(acc => {
          const bank = bankAccounts.find(b => b.id == acc.account_id);
          return bank && (bank.isOwner || bank.is_owner || bank.account_type === 'cash');
        });
        if (ownerAccounts.length > 0) {
          const ownerTotal = ownerAccounts.reduce((sum, acc) => sum + parseFloat(acc.amount || 0), 0);
          if (ownerTotal > ownerBalance) {
            errors.push(`Insufficient balance. Available: ${formatCurrency(ownerBalance)}, Required: ${formatCurrency(ownerTotal)}`);
          }
        }
      } else if (data.from_account_type === 'bank_account' && data.from_account_id) {
        const bank = bankAccounts.find(b => b.id == data.from_account_id);
        if (bank && (bank.isOwner || bank.is_owner || bank.account_type === 'cash')) {
          if (totalAmount > ownerBalance) {
            errors.push(`Insufficient balance. Available: ${formatCurrency(ownerBalance)}, Required: ${formatCurrency(totalAmount)}`);
          }
        }
      }
    }
    
    // Validate from accounts
    if (data.type !== 'add_balance') {
      if (data.useMultipleBanks) {
        if (!data.from_accounts || data.from_accounts.length === 0) {
          errors.push('At least one from account is required');
        } else {
          data.from_accounts.forEach((acc, index) => {
            if (!acc.account_type || !acc.account_id) {
              errors.push(`From account ${index + 1} is incomplete`);
            }
            if (!acc.amount || parseFloat(acc.amount) <= 0) {
              errors.push(`From account ${index + 1} amount must be greater than 0`);
            }
          });
        }
      } else {
        if (!data.from_account_id) {
          errors.push('From account is required');
        }
      }
    }
    
    // Validate to account
    if (!data.to_account_id) {
      errors.push('To account is required');
    }
    
    // Validate same account transfer
    if (data.from_account_id && data.to_account_id && 
        data.from_account_type === data.to_account_type && 
        data.from_account_id === data.to_account_id) {
      errors.push('Cannot transfer to the same account');
    }
    
    return {
      isValid: errors.length === 0,
      errors
    };
  };

  // Helper function to get account name
  const getAccountName = (accountType, accountId) => {
    switch (accountType) {
      case 'customer':
        return customers.find(c => c.id == accountId)?.name || 'Unknown';
      case 'supplier':
        return suppliers.find(s => s.id == accountId)?.name || 'Unknown';
      case 'employee':
        return employees.find(e => e.id == accountId)?.name || 'Unknown';
      case 'vehicle':
        return vehicles.find(v => v.id == accountId)?.name || 'Unknown';
      case 'bank_account':
        const bank = bankAccounts.find(b => b.id == accountId);
        return bank ? (bank.name || bank.account_name || 'Unknown') : 'Unknown';
      default:
        return 'Unknown';
    }
  };

  const handleManualTransaction = async (e) => {
    e.preventDefault();
    
    if (!transactionValidation.isValid) {
      alert('Please fix the following errors:\n' + transactionValidation.errors.join('\n'));
      return;
    }
    
    let totalAmount = 0;
    let confirmationMessage = '';
    
    if (manualTransactionData.type === 'add_balance') {
      totalAmount = parseFloat(manualTransactionData.amount);
      const toAccountName = getAccountName(manualTransactionData.to_account_type, manualTransactionData.to_account_id);
      confirmationMessage = `Add ${formatCurrency(totalAmount)} to ${toAccountName} (${manualTransactionData.to_account_type})?`;
    } else if (manualTransactionData.useMultipleBanks && manualTransactionData.from_accounts && manualTransactionData.from_accounts.length > 0) {
      totalAmount = manualTransactionData.from_accounts.reduce((sum, acc) => sum + parseFloat(acc.amount || 0), 0);
      const toAccountName = getAccountName(manualTransactionData.to_account_type, manualTransactionData.to_account_id);
      const fromAccountsList = manualTransactionData.from_accounts.map(acc => {
        const name = getAccountName(acc.account_type, acc.account_id);
        return `${name} (${formatCurrency(acc.amount)})`;
      }).join(', ');
      confirmationMessage = `Transfer ${formatCurrency(totalAmount)} from multiple accounts (${fromAccountsList}) to ${toAccountName}?`;
    } else {
      totalAmount = parseFloat(manualTransactionData.amount);
      const fromAccountName = getAccountName(manualTransactionData.from_account_type, manualTransactionData.from_account_id);
      const toAccountName = getAccountName(manualTransactionData.to_account_type, manualTransactionData.to_account_id);
      confirmationMessage = `Transfer ${formatCurrency(totalAmount)} from ${fromAccountName} (${manualTransactionData.from_account_type}) to ${toAccountName} (${manualTransactionData.to_account_type})?`;
    }
    
    confirmDialog.confirmSave({
      title: 'Confirm Transaction',
      message: confirmationMessage,
      itemName: 'Transaction',
      onConfirm: async () => {
        try {
          const transactionData = {
            type: manualTransactionData.type === 'add_balance' ? 'add_balance' : 'payment',
            date: manualTransactionData.date,
            description: manualTransactionData.description,
            amount: totalAmount,
            total_amount: totalAmount,
            payment_method: manualTransactionData.payment_method,
            notes: manualTransactionData.notes,
            from_account_type: manualTransactionData.useMultipleBanks ? undefined : manualTransactionData.from_account_type,
            from_account_id: manualTransactionData.useMultipleBanks ? undefined : manualTransactionData.from_account_id,
            from_accounts: manualTransactionData.useMultipleBanks ? manualTransactionData.from_accounts : undefined,
            to_account_type: manualTransactionData.to_account_type,
            to_account_id: manualTransactionData.to_account_id
          };

          const result = await window.electronAPI?.addTransaction?.(transactionData);
          
          if (result) {
            alert('Transaction created successfully!');
            
            // Reset form state
            setShowManualForm(false);
            setManualTransactionData({
              type: 'transfer',
              from_account_type: 'customer',
              from_account_id: '',
              from_accounts: [],
              to_account_type: 'supplier',
              to_account_id: '',
              amount: '',
              description: '',
              date: new Date().toISOString().split('T')[0],
              payment_method: 'cash',
              notes: '',
              useMultipleBanks: false
            });
            
            // Reload owner balance
            try {
              await loadOwnerBalance();
            } catch (balanceError) {
              console.error('Error reloading owner balance:', balanceError);
            }
            
            setOwnerBalance(0);
          } else {
            throw new Error('Transaction creation returned false');
          }
        } catch (error) {
          console.error('Error creating manual transaction:', error);
          console.error('Error stack:', error.stack);
          alert(error.message || 'Error creating transaction. Please try again.');
          // Don't reset form state on error so user can retry
        }
      }
    });
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-lg shadow p-6">
        <div className="flex items-center justify-between mb-6">
          <h3 className="text-lg font-medium text-gray-900">Create Manual Transaction</h3>
          <button
            onClick={() => setShowManualForm(true)}
            className="px-4 py-2 bg-purple-600 text-white rounded-md hover:bg-purple-700 flex items-center space-x-2"
          >
            <PlusIcon className="w-5 h-5" />
            <span>New Transaction</span>
          </button>
        </div>
        
        <div className="text-center py-12 text-gray-500">
          <CurrencyDollarIcon className="w-12 h-12 mx-auto mb-4 text-gray-400" />
          <p>Click "New Transaction" to create a manual transaction</p>
          <p className="text-sm">Manual transactions allow you to record payments, transfers, and other financial activities</p>
        </div>
      </div>

      {/* Manual Transaction Form Modal */}
      {showManualForm && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
          <div className="relative top-20 mx-auto p-5 border w-11/12 md:w-3/4 lg:w-1/2 shadow-lg rounded-md bg-white">
            <div className="mt-3">
              <h3 className="text-lg font-medium text-gray-900 mb-4">Create Manual Transaction</h3>
              
              {/* Transaction Type Help */}
              {/* <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-md">
                <h4 className="text-sm font-medium text-blue-800 mb-2">Transfer Money Between Accounts:</h4>
                <p className="text-sm text-blue-700">
                  Transfer money between any accounts: Customers, Suppliers, Employees, Vehicles, and Bank Accounts (including Owner's Bank and Cash).
                </p>
                <div className="mt-2 p-2 bg-blue-100 rounded text-xs text-blue-800">
                  <strong>Note:</strong> All transactions will update account balances and can be used for payables/receivables based on trade activities.
                </div>
              </div> */}
              
              {/* Validation Errors */}
              {!transactionValidation.isValid && transactionValidation.errors.length > 0 && (
                <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-md">
                  <h4 className="text-sm font-medium text-red-800 mb-2">Please fix the following errors:</h4>
                  <ul className="text-sm text-red-700 list-disc list-inside">
                    {transactionValidation.errors.map((error, index) => (
                      <li key={index}>{error}</li>
                    ))}
                  </ul>
                </div>
              )}
              
              <form onSubmit={handleManualTransaction} className="space-y-4">
                {/* Transaction Type */}
                <div>
                  <label className="block text-sm font-medium text-gray-700">Transaction Type *</label>
                  <select
                    required
                    value={manualTransactionData.type}
                    onChange={(e) => {
                      const newType = e.target.value;
                      setManualTransactionData({
                        ...manualTransactionData,
                        type: newType,
                        useMultipleBanks: newType !== 'add_balance' ? manualTransactionData.useMultipleBanks : false,
                        from_accounts: newType === 'add_balance' ? [] : manualTransactionData.from_accounts
                      });
                    }}
                    className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="transfer">Transfer (Between Accounts)</option>
                    <option value="add_balance">Add Balance (To Cash/Bank)</option>
                  </select>
                  {manualTransactionData.type === 'add_balance' && (
                    <p className="mt-1.5 text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded px-2 py-1.5">
                      Use this to update your actual account balance. Do not also record the same amount as <strong>Cashbook → Transfer In</strong>, or it will be double-counted in Cash Flow and Ledger.
                    </p>
                  )}
                </div>

                {/* Owner Balance Display */}
                {(manualTransactionData.type === 'transfer' && manualTransactionData.from_account_type === 'bank_account') && (
                  <div className="p-3 bg-green-50 border border-green-200 rounded-md">
                    <div className="text-sm">
                      <span className="font-medium text-green-800">Owner Total Balance: </span>
                      <span className="text-green-700 font-bold">{formatCurrency(ownerBalance)}</span>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Date *</label>
                    <input
                      type="date"
                      required
                      value={manualTransactionData.date}
                      onChange={(e) => setManualTransactionData({...manualTransactionData, date: e.target.value})}
                      className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  
                  {manualTransactionData.type === 'add_balance' && (
                    <div>
                      <label className="block text-sm font-medium text-gray-700">Amount to Add *</label>
                      <input
                        type="number"
                        step="1"
                        min="0"
                        required
                        value={manualTransactionData.amount}
                        onChange={(e) => {
                          const value = e.target.value;
                          if (value === '' || /^\d+$/.test(value)) {
                            setManualTransactionData({...manualTransactionData, amount: value});
                          }
                        }}
                        placeholder="0"
                        className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700">Description *</label>
                  <input
                    type="text"
                    required
                    value={manualTransactionData.description}
                    onChange={(e) => setManualTransactionData({...manualTransactionData, description: e.target.value})}
                    placeholder="Transaction description"
                    className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                {/* Multiple Banks Option - Only for transfer type */}
                {manualTransactionData.type === 'transfer' && (
                  <div>
                    <div className="mb-2">
                      <label className="block text-sm font-medium text-gray-700">From Account Type *</label>
                      <select
                        required
                        value={manualTransactionData.from_account_type}
                        onChange={(e) => {
                          setManualTransactionData({
                            ...manualTransactionData,
                            from_account_type: e.target.value,
                            from_account_id: '',
                            useMultipleBanks: false,
                            from_accounts: []
                          });
                        }}
                        className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                      >
                        <option value="customer">Customer</option>
                        <option value="supplier">Supplier</option>
                        <option value="employee">Employee</option>
                        <option value="vehicle">Vehicle</option>
                        <option value="bank_account">Bank Account</option>
                      </select>
                    </div>
                    
                    {manualTransactionData.from_account_type === 'bank_account' && (
                      <div className="flex items-center space-x-2 mb-2">
                        <input
                          type="checkbox"
                          id="useMultipleBanks"
                          checked={manualTransactionData.useMultipleBanks}
                          onChange={(e) => {
                            setManualTransactionData({
                              ...manualTransactionData,
                              useMultipleBanks: e.target.checked,
                              from_account_id: e.target.checked ? '' : manualTransactionData.from_account_id,
                              from_accounts: e.target.checked ? [] : []
                            });
                          }}
                          className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                        />
                        <label htmlFor="useMultipleBanks" className="text-sm font-medium text-gray-700">
                          Use Multiple Bank Accounts
                        </label>
                      </div>
                    )}
                  </div>
                )}

                {/* Multiple From Accounts */}
                {manualTransactionData.type === 'transfer' && manualTransactionData.useMultipleBanks && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <label className="block text-sm font-medium text-gray-700">From Accounts (Multiple Banks)</label>
                      <button
                        type="button"
                        onClick={() => {
                          setManualTransactionData({
                            ...manualTransactionData,
                            from_accounts: [
                              ...manualTransactionData.from_accounts,
                              { account_type: 'bank_account', account_id: '', amount: '' }
                            ]
                          });
                        }}
                        className="px-3 py-1 text-sm bg-blue-600 text-white rounded hover:bg-blue-700"
                      >
                        + Add Bank
                      </button>
                    </div>
                    {manualTransactionData.from_accounts.map((fromAcc, index) => (
                      <div key={index} className="grid grid-cols-1 md:grid-cols-3 gap-2 p-3 border border-gray-200 rounded-md">
                        <select
                          value={fromAcc.account_id}
                          onChange={(e) => {
                            const newFromAccounts = [...manualTransactionData.from_accounts];
                            newFromAccounts[index].account_id = e.target.value;
                            setManualTransactionData({ ...manualTransactionData, from_accounts: newFromAccounts });
                          }}
                          className="border border-gray-300 rounded-md px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                        >
                          <option value="">Select Bank</option>
                          {bankAccounts.map(account => (
                            <option key={account.id} value={account.id}>
                              {account.name || account.account_name || 'Unknown'} - {formatCurrency(account.current_balance || account.currentBalance || 0)}
                            </option>
                          ))}
                        </select>
                        <input
                          type="number"
                          step="1"
                          min="0"
                          value={fromAcc.amount}
                          onChange={(e) => {
                            const value = e.target.value;
                            if (value === '' || /^\d+$/.test(value)) {
                              const newFromAccounts = [...manualTransactionData.from_accounts];
                              newFromAccounts[index].amount = value;
                              setManualTransactionData({ ...manualTransactionData, from_accounts: newFromAccounts });
                            }
                          }}
                          placeholder="Amount"
                          className="border border-gray-300 rounded-md px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const newFromAccounts = manualTransactionData.from_accounts.filter((_, i) => i !== index);
                            setManualTransactionData({ ...manualTransactionData, from_accounts: newFromAccounts });
                          }}
                          className="px-3 py-1 text-sm bg-red-600 text-white rounded hover:bg-red-700"
                        >
                          Remove
                        </button>
                      </div>
                    ))}
                    {manualTransactionData.from_accounts.length > 0 && (
                      <div className="p-2 bg-gray-50 rounded-md">
                        <div className="text-sm">
                          <span className="font-medium">Total: </span>
                          <span className="font-bold">
                            {formatCurrency(manualTransactionData.from_accounts.reduce((sum, acc) => sum + parseFloat(acc.amount || 0), 0))}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Single From Account */}
                {manualTransactionData.type === 'transfer' && !manualTransactionData.useMultipleBanks && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700">Select From Account *</label>
                      <select
                        required
                        value={manualTransactionData.from_account_id}
                        onChange={(e) => setManualTransactionData({...manualTransactionData, from_account_id: e.target.value})}
                        className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                      >
                        <option value="">Select Account</option>
                        {manualTransactionData.from_account_type === 'customer' && 
                          customers.map(account => (
                            <option key={account.id} value={account.id}>
                              {account.name} - {formatCurrency(account.current_balance || 0)}
                            </option>
                          ))
                        }
                        {manualTransactionData.from_account_type === 'supplier' && 
                          suppliers.map(account => (
                            <option key={account.id} value={account.id}>
                              {account.name} - {formatCurrency(account.current_balance || 0)}
                            </option>
                          ))
                        }
                        {manualTransactionData.from_account_type === 'employee' && 
                          employees.map(account => (
                            <option key={account.id} value={account.id}>
                              {account.name} - {formatCurrency(account.current_balance || 0)}
                            </option>
                          ))
                        }
                        {manualTransactionData.from_account_type === 'vehicle' && 
                          vehicles.map(account => (
                            <option key={account.id} value={account.id}>
                              {account.name || account.plate_number || account.plateNumber || 'Unknown'} - {formatCurrency(account.current_balance || 0)}
                            </option>
                          ))
                        }
                        {manualTransactionData.from_account_type === 'bank_account' && 
                          bankAccounts.map(account => (
                            <option key={account.id} value={account.id}>
                              {account.name || account.account_name || 'Unknown'} - {formatCurrency(account.current_balance || account.currentBalance || 0)}
                            </option>
                          ))
                        }
                      </select>
                    </div>
                    
                    <div>
                      <label className="block text-sm font-medium text-gray-700">Amount *</label>
                      <input
                        type="number"
                        step="1"
                        min="0"
                        required
                        value={manualTransactionData.amount}
                        onChange={(e) => {
                          const value = e.target.value;
                          if (value === '' || /^\d+$/.test(value)) {
                            setManualTransactionData({...manualTransactionData, amount: value});
                          }
                        }}
                        placeholder="0"
                        className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                  </div>
                )}

                {/* To Account */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700">To Account Type *</label>
                    <select
                      required
                      value={manualTransactionData.to_account_type}
                      onChange={(e) => setManualTransactionData({...manualTransactionData, to_account_type: e.target.value, to_account_id: ''})}
                      className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      {manualTransactionData.type === 'add_balance' ? (
                        <>
                          <option value="bank_account">Bank Account</option>
                          <option value="customer">Customer</option>
                          <option value="supplier">Supplier</option>
                          <option value="employee">Employee</option>
                          <option value="vehicle">Vehicle</option>
                        </>
                      ) : (
                        <>
                          <option value="customer">Customer</option>
                          <option value="supplier">Supplier</option>
                          <option value="employee">Employee</option>
                          <option value="vehicle">Vehicle</option>
                          <option value="bank_account">Bank Account</option>
                        </>
                      )}
                    </select>
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Select To Account *</label>
                    <select
                      required
                      value={manualTransactionData.to_account_id}
                      onChange={(e) => setManualTransactionData({...manualTransactionData, to_account_id: e.target.value})}
                      className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="">Select Account</option>
                      {manualTransactionData.to_account_type === 'customer' && 
                        customers.map(account => (
                          <option key={account.id} value={account.id}>
                            {account.name} - {formatCurrency(account.current_balance || 0)}
                          </option>
                        ))
                      }
                      {manualTransactionData.to_account_type === 'supplier' && 
                        suppliers.map(account => (
                          <option key={account.id} value={account.id}>
                            {account.name} - {formatCurrency(account.current_balance || 0)}
                          </option>
                        ))
                      }
                      {manualTransactionData.to_account_type === 'employee' && 
                        employees.map(account => (
                          <option key={account.id} value={account.id}>
                            {account.name} - {formatCurrency(account.current_balance || 0)}
                          </option>
                        ))
                      }
                      {manualTransactionData.to_account_type === 'vehicle' && 
                        vehicles.map(account => (
                          <option key={account.id} value={account.id}>
                            {account.name || account.plate_number || account.plateNumber || 'Unknown'} - {formatCurrency(account.current_balance || 0)}
                          </option>
                        ))
                      }
                      {manualTransactionData.to_account_type === 'bank_account' && 
                        bankAccounts.map(account => (
                          <option key={account.id} value={account.id}>
                            {account.name || account.account_name || 'Unknown'} - {formatCurrency(account.current_balance || account.currentBalance || 0)}
                          </option>
                        ))
                      }
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700">Payment Method</label>
                  <select
                    value={manualTransactionData.payment_method}
                    onChange={(e) => setManualTransactionData({...manualTransactionData, payment_method: e.target.value})}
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
                    value={manualTransactionData.notes}
                    onChange={(e) => setManualTransactionData({...manualTransactionData, notes: e.target.value})}
                    rows={3}
                    className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div className="flex justify-end space-x-3 pt-4">
                  <button
                    type="button"
                    onClick={() => setShowManualForm(false)}
                    className="px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={!transactionValidation.isValid}
                    className={`px-4 py-2 rounded-md ${
                      transactionValidation.isValid 
                        ? 'bg-purple-600 text-white hover:bg-purple-700' 
                        : 'bg-gray-300 text-gray-500 cursor-not-allowed'
                    }`}
                  >
                    Create Transaction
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

export default withConfirmDialog(ManualTransactions);
