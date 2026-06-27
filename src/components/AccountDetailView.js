import React, { useState, useEffect } from 'react';
import { formatCurrency } from '../utils/currency';
import { 
  XMarkIcon,
  UserIcon,
  PhoneIcon,
  EnvelopeIcon,
  MapPinIcon,
  CurrencyDollarIcon,
  CalendarIcon,
  DocumentTextIcon,
  ClockIcon,
  ArrowTrendingUpIcon,
  ArrowTrendingDownIcon
} from '@heroicons/react/24/outline';

const AccountDetailView = ({ 
  account, 
  accountType, 
  onClose,
  transactions = [],
  payablesReceivables = { payables: [], receivables: [] },
  sales = [],
  purchases = [],
  salaryIncrements = [],
  salaryCalculation = null
}) => {
  const [activeTab, setActiveTab] = useState('overview');

  if (!account) return null;

  // Get account-specific data
  const getAccountTransactions = () => {
    if (!transactions || transactions.length === 0) return [];
    
    return transactions.filter(t => {
      if (accountType === 'customer') {
        return (t.from_account_type === 'customer' && t.from_account_id == account.id) ||
               (t.to_account_type === 'customer' && t.to_account_id == account.id);
      } else if (accountType === 'supplier') {
        return (t.from_account_type === 'supplier' && t.from_account_id == account.id) ||
               (t.to_account_type === 'supplier' && t.to_account_id == account.id);
      } else if (accountType === 'employee') {
        return (t.from_account_type === 'employee' && t.from_account_id == account.id) ||
               (t.to_account_type === 'employee' && t.to_account_id == account.id) ||
               t.is_salary_payment === true;
      }
      return false;
    }).sort((a, b) => new Date(b.date || b.created_at) - new Date(a.date || a.created_at));
  };

  const getAccountPayablesReceivables = () => {
    if (!payablesReceivables) return { payables: [], receivables: [] };
    
    const accountPRs = {
      payables: (payablesReceivables.payables || []).filter(pr => 
        pr.account_type === accountType && pr.account_id == account.id
      ),
      receivables: (payablesReceivables.receivables || []).filter(pr => 
        pr.account_type === accountType && pr.account_id == account.id
      )
    };
    
    return accountPRs;
  };

  const getAccountSales = () => {
    if (!sales || sales.length === 0) return [];
    if (accountType !== 'customer') return [];
    
    return sales.filter(s => s.customerId == account.id || s.customer_id == account.id)
      .sort((a, b) => new Date(b.date || b.created_at) - new Date(a.date || a.created_at));
  };

  const getAccountPurchases = () => {
    if (!purchases || purchases.length === 0) return [];
    if (accountType !== 'supplier') return [];
    
    return purchases.filter(p => p.supplierId == account.id || p.supplier_id == account.id)
      .sort((a, b) => new Date(b.date || b.created_at) - new Date(a.date || a.created_at));
  };

  const accountTransactions = getAccountTransactions();
  const accountPRs = getAccountPayablesReceivables();
  const accountSales = getAccountSales();
  const accountPurchases = getAccountPurchases();

  // Calculate balances
  const openingBalance = parseFloat(account.opening_balance || 0);
  const openingBalanceType = account.opening_balance_type || 'nil';
  const currentBalance = parseFloat(account.current_balance || 0);
  
  const totalPayables = accountPRs.payables.reduce((sum, p) => sum + parseFloat(p.balance_amount || 0), 0);
  const totalReceivables = accountPRs.receivables.reduce((sum, r) => sum + parseFloat(r.balance_amount || 0), 0);

  const tabs = [
    { id: 'overview', label: 'Overview', icon: UserIcon },
    { id: 'transactions', label: 'Transactions', icon: DocumentTextIcon },
    { id: 'payables', label: 'Payables/Receivables', icon: CurrencyDollarIcon },
    ...(accountType === 'customer' ? [{ id: 'sales', label: 'Sales', icon: ArrowTrendingUpIcon }] : []),
    ...(accountType === 'supplier' ? [{ id: 'purchases', label: 'Purchases', icon: ArrowTrendingDownIcon }] : []),
    ...(accountType === 'employee' ? [
      { id: 'salary', label: 'Salary Details', icon: CurrencyDollarIcon },
      { id: 'increments', label: 'Salary Increments', icon: ArrowTrendingUpIcon }
    ] : [])
  ];

  return (
    <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
      <div className="relative top-10 mx-auto p-5 border w-11/12 md:w-4/5 lg:w-3/4 xl:w-2/3 shadow-lg rounded-md bg-white max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex justify-between items-center mb-4 pb-4 border-b">
          <div>
            <h3 className="text-xl font-semibold text-gray-900">
              {accountType === 'customer' ? 'Customer' : accountType === 'supplier' ? 'Supplier' : 'Employee'} Details
            </h3>
            <p className="text-sm text-gray-500 mt-1">{account.name}</p>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            <XMarkIcon className="w-6 h-6" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex space-x-1 mb-4 border-b overflow-x-auto">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center space-x-2 px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                  activeTab === tab.id
                    ? 'text-blue-600 border-b-2 border-blue-600'
                    : 'text-gray-500 hover:text-gray-700'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto">
          {/* Overview Tab */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              {/* Basic Information */}
              <div className="bg-gray-50 rounded-lg p-4">
                <h4 className="text-lg font-medium text-gray-900 mb-4">Basic Information</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="flex items-start space-x-3">
                    <UserIcon className="w-5 h-5 text-gray-400 mt-0.5" />
                    <div>
                      <div className="text-sm text-gray-500">Name</div>
                      <div className="text-sm font-medium text-gray-900">{account.name}</div>
                    </div>
                  </div>
                  
                  {account.phone && (
                    <div className="flex items-start space-x-3">
                      <PhoneIcon className="w-5 h-5 text-gray-400 mt-0.5" />
                      <div>
                        <div className="text-sm text-gray-500">Phone</div>
                        <div className="text-sm font-medium text-gray-900">{account.phone}</div>
                      </div>
                    </div>
                  )}
                  
                  {account.email && (
                    <div className="flex items-start space-x-3">
                      <EnvelopeIcon className="w-5 h-5 text-gray-400 mt-0.5" />
                      <div>
                        <div className="text-sm text-gray-500">Email</div>
                        <div className="text-sm font-medium text-gray-900">{account.email}</div>
                      </div>
                    </div>
                  )}
                  
                  {account.address && (
                    <div className="flex items-start space-x-3 md:col-span-2">
                      <MapPinIcon className="w-5 h-5 text-gray-400 mt-0.5" />
                      <div>
                        <div className="text-sm text-gray-500">Address</div>
                        <div className="text-sm font-medium text-gray-900">{account.address}</div>
                      </div>
                    </div>
                  )}

                  {accountType === 'employee' && account.position && (
                    <div className="flex items-start space-x-3">
                      <UserIcon className="w-5 h-5 text-gray-400 mt-0.5" />
                      <div>
                        <div className="text-sm text-gray-500">Position</div>
                        <div className="text-sm font-medium text-gray-900">{account.position}</div>
                      </div>
                    </div>
                  )}

                  {accountType === 'employee' && account.salary && (
                    <div className="flex items-start space-x-3">
                      <CurrencyDollarIcon className="w-5 h-5 text-gray-400 mt-0.5" />
                      <div>
                        <div className="text-sm text-gray-500">Monthly Salary</div>
                        <div className="text-sm font-medium text-gray-900">{formatCurrency(account.salary)}</div>
                      </div>
                    </div>
                  )}

                  {accountType === 'employee' && account.hire_date && (
                    <div className="flex items-start space-x-3">
                      <CalendarIcon className="w-5 h-5 text-gray-400 mt-0.5" />
                      <div>
                        <div className="text-sm text-gray-500">Hire Date</div>
                        <div className="text-sm font-medium text-gray-900">
                          {new Date(account.hire_date).toLocaleDateString()}
                        </div>
                      </div>
                    </div>
                  )}

                  {account.notes && (
                    <div className="flex items-start space-x-3 md:col-span-2">
                      <DocumentTextIcon className="w-5 h-5 text-gray-400 mt-0.5" />
                      <div>
                        <div className="text-sm text-gray-500">Notes</div>
                        <div className="text-sm font-medium text-gray-900">{account.notes}</div>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Financial Summary */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-blue-50 rounded-lg p-4">
                  <div className="text-sm text-blue-600 mb-1">Opening Balance</div>
                  <div className="text-2xl font-bold text-blue-900">
                    {openingBalanceType === 'nil' ? 'Nil' : formatCurrency(openingBalance)}
                  </div>
                  {openingBalanceType !== 'nil' && (
                    <div className="text-xs text-blue-600 mt-1">
                      {openingBalanceType === 'receivable' ? 'Receivable' : 'Payable'}
                    </div>
                  )}
                </div>

                <div className={`rounded-lg p-4 ${
                  currentBalance > 0 ? 'bg-orange-50' : currentBalance < 0 ? 'bg-red-50' : 'bg-gray-50'
                }`}>
                  <div className={`text-sm mb-1 ${
                    currentBalance > 0 ? 'text-orange-600' : currentBalance < 0 ? 'text-red-600' : 'text-gray-600'
                  }`}>
                    Current Balance
                  </div>
                  <div className={`text-2xl font-bold ${
                    currentBalance > 0 ? 'text-orange-900' : currentBalance < 0 ? 'text-red-900' : 'text-gray-900'
                  }`}>
                    {formatCurrency(Math.abs(currentBalance))}
                  </div>
                  {currentBalance !== 0 && (
                    <div className={`text-xs mt-1 ${
                      currentBalance > 0 ? 'text-orange-600' : 'text-red-600'
                    }`}>
                      {currentBalance > 0 ? 'We owe them' : 'They owe us'}
                    </div>
                  )}
                </div>

                {accountType !== 'employee' && (
                  <div className="bg-green-50 rounded-lg p-4">
                    <div className="text-sm text-green-600 mb-1">Total Receivables</div>
                    <div className="text-2xl font-bold text-green-900">{formatCurrency(totalReceivables)}</div>
                  </div>
                )}
              </div>

              {accountType !== 'employee' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="bg-red-50 rounded-lg p-4">
                    <div className="text-sm text-red-600 mb-1">Total Payables</div>
                    <div className="text-2xl font-bold text-red-900">{formatCurrency(totalPayables)}</div>
                  </div>
                </div>
              )}

              {/* Recent Activity Summary */}
              <div className="bg-gray-50 rounded-lg p-4">
                <h4 className="text-lg font-medium text-gray-900 mb-3">Activity Summary</h4>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                  <div>
                    <div className="text-gray-500">Total Transactions</div>
                    <div className="text-lg font-semibold text-gray-900">{accountTransactions.length}</div>
                  </div>
                  {accountType === 'customer' && (
                    <div>
                      <div className="text-gray-500">Total Sales</div>
                      <div className="text-lg font-semibold text-gray-900">{accountSales.length}</div>
                    </div>
                  )}
                  {accountType === 'supplier' && (
                    <div>
                      <div className="text-gray-500">Total Purchases</div>
                      <div className="text-lg font-semibold text-gray-900">{accountPurchases.length}</div>
                    </div>
                  )}
                  <div>
                    <div className="text-gray-500">Open PRs</div>
                    <div className="text-lg font-semibold text-gray-900">
                      {accountPRs.payables.length + accountPRs.receivables.length}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Transactions Tab */}
          {activeTab === 'transactions' && (
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <h4 className="text-lg font-medium text-gray-900">Transaction History</h4>
                <span className="text-sm text-gray-500">{accountTransactions.length} transactions</span>
              </div>
              
              {accountTransactions.length === 0 ? (
                <div className="text-center py-8 text-gray-500">No transactions found</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Date</th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Type</th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Description</th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Amount</th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {accountTransactions.slice(0, 50).map((transaction) => (
                        <tr key={transaction.id} className="hover:bg-gray-50">
                          <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-900">
                            {transaction.date ? new Date(transaction.date).toLocaleDateString() : 'N/A'}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600">
                            {transaction.type || 'N/A'}
                          </td>
                          <td className="px-4 py-3 text-sm text-gray-900">
                            {transaction.description || transaction.notes || 'N/A'}
                          </td>
                          <td className={`px-4 py-3 whitespace-nowrap text-sm font-medium ${
                            (transaction.from_account_type === accountType && transaction.from_account_id == account.id)
                              ? 'text-red-600' : 'text-green-600'
                          }`}>
                            {formatCurrency(transaction.amount || transaction.total_amount || 0)}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-500">
                            {transaction.status || 'completed'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {accountTransactions.length > 50 && (
                    <div className="text-center py-4 text-sm text-gray-500">
                      Showing first 50 of {accountTransactions.length} transactions
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Payables/Receivables Tab */}
          {activeTab === 'payables' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <h4 className="text-lg font-medium text-gray-900 mb-3">Payables</h4>
                  {accountPRs.payables.length === 0 ? (
                    <div className="text-center py-4 text-gray-500 text-sm">No payables</div>
                  ) : (
                    <div className="space-y-2">
                      {accountPRs.payables.map((pr) => (
                        <div key={pr.id} className="bg-red-50 border border-red-200 rounded p-3">
                          <div className="flex justify-between items-start">
                            <div>
                              <div className="text-sm font-medium text-red-900">{pr.invoice_number || 'N/A'}</div>
                              <div className="text-xs text-red-600 mt-1">{pr.description || 'No description'}</div>
                            </div>
                            <div className="text-right">
                              <div className="text-sm font-semibold text-red-900">
                                {formatCurrency(pr.balance_amount || 0)}
                              </div>
                              <div className="text-xs text-red-600">
                                Due: {pr.due_date ? new Date(pr.due_date).toLocaleDateString() : 'N/A'}
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <h4 className="text-lg font-medium text-gray-900 mb-3">Receivables</h4>
                  {accountPRs.receivables.length === 0 ? (
                    <div className="text-center py-4 text-gray-500 text-sm">No receivables</div>
                  ) : (
                    <div className="space-y-2">
                      {accountPRs.receivables.map((pr) => (
                        <div key={pr.id} className="bg-green-50 border border-green-200 rounded p-3">
                          <div className="flex justify-between items-start">
                            <div>
                              <div className="text-sm font-medium text-green-900">{pr.invoice_number || 'N/A'}</div>
                              <div className="text-xs text-green-600 mt-1">{pr.description || 'No description'}</div>
                            </div>
                            <div className="text-right">
                              <div className="text-sm font-semibold text-green-900">
                                {formatCurrency(pr.balance_amount || 0)}
                              </div>
                              <div className="text-xs text-green-600">
                                Due: {pr.due_date ? new Date(pr.due_date).toLocaleDateString() : 'N/A'}
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Sales Tab (Customer only) */}
          {activeTab === 'sales' && accountType === 'customer' && (
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <h4 className="text-lg font-medium text-gray-900">Sales History</h4>
                <span className="text-sm text-gray-500">{accountSales.length} sales</span>
              </div>
              
              {accountSales.length === 0 ? (
                <div className="text-center py-8 text-gray-500">No sales found</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Date</th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Item</th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Weight</th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Amount</th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {accountSales.slice(0, 50).map((sale) => (
                        <tr key={sale.id} className="hover:bg-gray-50">
                          <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-900">
                            {sale.date ? new Date(sale.date).toLocaleDateString() : 'N/A'}
                          </td>
                          <td className="px-4 py-3 text-sm text-gray-900">
                            {sale.itemName || sale.item_name || 'N/A'}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600">
                            {sale.weight || 0} {sale.unit || 'kg'}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap text-sm font-medium text-green-600">
                            {formatCurrency(sale.totalAmount || sale.total_amount || 0)}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-500">
                            {sale.status || 'completed'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* Purchases Tab (Supplier only) */}
          {activeTab === 'purchases' && accountType === 'supplier' && (
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <h4 className="text-lg font-medium text-gray-900">Purchase History</h4>
                <span className="text-sm text-gray-500">{accountPurchases.length} purchases</span>
              </div>
              
              {accountPurchases.length === 0 ? (
                <div className="text-center py-8 text-gray-500">No purchases found</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Date</th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Reference</th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Amount</th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {accountPurchases.slice(0, 50).map((purchase) => (
                        <tr key={purchase.id} className="hover:bg-gray-50">
                          <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-900">
                            {purchase.date ? new Date(purchase.date).toLocaleDateString() : 'N/A'}
                          </td>
                          <td className="px-4 py-3 text-sm text-gray-900">
                            {purchase.reference_no || purchase.referenceNo || 'N/A'}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap text-sm font-medium text-red-600">
                            {formatCurrency(purchase.total_amount || purchase.totalAmount || 0)}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-500">
                            {purchase.status || 'completed'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* Salary Details Tab (Employee only) */}
          {activeTab === 'salary' && accountType === 'employee' && salaryCalculation && (
            <div className="space-y-4">
              <div className="bg-orange-50 rounded-lg p-4">
                <h4 className="text-lg font-medium text-gray-900 mb-4">Salary Calculation</h4>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div>
                    <div className="text-sm text-gray-600">Monthly Salary</div>
                    <div className="text-lg font-semibold text-gray-900">{formatCurrency(account.salary || 0)}</div>
                  </div>
                  <div>
                    <div className="text-sm text-gray-600">Daily Salary</div>
                    <div className="text-lg font-semibold text-gray-900">
                      {formatCurrency(salaryCalculation.dailySalary || 0)}
                    </div>
                  </div>
                  <div>
                    <div className="text-sm text-gray-600">Days Worked</div>
                    <div className="text-lg font-semibold text-gray-900">{salaryCalculation.daysWorked || 0}</div>
                  </div>
                  <div>
                    <div className="text-sm text-gray-600">Accumulated</div>
                    <div className="text-lg font-semibold text-orange-700">
                      {formatCurrency(salaryCalculation.accumulatedSalary || 0)}
                    </div>
                  </div>
                </div>

                {salaryCalculation.salaryPeriods && salaryCalculation.salaryPeriods.length > 0 && (
                  <div className="mt-4">
                    <h5 className="text-sm font-medium text-gray-700 mb-2">Salary Period Breakdown</h5>
                    <div className="space-y-2">
                      {salaryCalculation.salaryPeriods.map((period, idx) => (
                        <div key={idx} className="bg-white border border-orange-200 rounded p-2 text-sm">
                          <div className="flex justify-between items-center">
                            <span className="text-gray-600">
                              {new Date(period.startDate).toLocaleDateString()} - {new Date(period.endDate).toLocaleDateString()}
                            </span>
                            <span className="font-semibold text-orange-900">{formatCurrency(period.amount)}</span>
                          </div>
                          <div className="text-xs text-gray-500 mt-1">
                            {period.days} days × {formatCurrency(period.dailySalary)}/day 
                            (Salary: {formatCurrency(period.salary)}/month)
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Salary Increments Tab (Employee only) */}
          {activeTab === 'increments' && accountType === 'employee' && (
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <h4 className="text-lg font-medium text-gray-900">Salary Increment History</h4>
                <span className="text-sm text-gray-500">{salaryIncrements.length} increments</span>
              </div>
              
              {salaryIncrements.length === 0 ? (
                <div className="text-center py-8 text-gray-500">No salary increments found</div>
              ) : (
                <div className="space-y-3">
                  {salaryIncrements.map((increment) => (
                    <div key={increment.id} className="bg-purple-50 border border-purple-200 rounded-lg p-4">
                      <div className="flex justify-between items-start mb-2">
                        <div>
                          <div className="text-sm font-medium text-purple-900">
                            {new Date(increment.increment_date).toLocaleDateString()}
                          </div>
                          {increment.notes && (
                            <div className="text-xs text-purple-600 mt-1">{increment.notes}</div>
                          )}
                        </div>
                        <div className="text-right">
                          <div className="text-sm text-purple-600">Increment</div>
                          <div className="text-lg font-semibold text-purple-900">
                            {formatCurrency(increment.increment_amount || 0)}
                          </div>
                          {increment.increment_percentage && (
                            <div className="text-xs text-purple-600">
                              ({increment.increment_percentage}%)
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="flex justify-between items-center pt-2 border-t border-purple-200">
                        <div>
                          <div className="text-xs text-gray-600">Old Salary</div>
                          <div className="text-sm font-medium text-gray-900">
                            {formatCurrency(increment.old_salary || 0)}
                          </div>
                        </div>
                        <div className="text-gray-400">→</div>
                        <div>
                          <div className="text-xs text-gray-600">New Salary</div>
                          <div className="text-sm font-medium text-gray-900">
                            {formatCurrency(increment.new_salary || 0)}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex justify-end pt-4 mt-4 border-t">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-gray-600 text-white rounded-md hover:bg-gray-700 transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

export default AccountDetailView;
