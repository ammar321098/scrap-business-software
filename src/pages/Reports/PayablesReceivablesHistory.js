import React, { useState, useEffect } from 'react';
import { formatCurrency, formatCurrencyCompact, formatNumberCompact } from '../../utils/currency';
import { 
  ArrowUpIcon, 
  ArrowDownIcon,
  CalendarIcon,
  UserIcon,
  BuildingOfficeIcon,
  TruckIcon,
  ChartBarIcon,
  ArrowTrendingUpIcon,
  ArrowTrendingDownIcon
} from '@heroicons/react/24/outline';

const PayablesReceivablesHistory = ({ dateRange, reportData }) => {
  const [loading, setLoading] = useState(true);
  const [historyData, setHistoryData] = useState([]);
  const [selectedAccount, setSelectedAccount] = useState(null);
  const [filterAccountType, setFilterAccountType] = useState('all');
  const [expandedAccounts, setExpandedAccounts] = useState(new Set());

  useEffect(() => {
    loadHistoryData();
  }, [dateRange, filterAccountType]);

  const loadHistoryData = async () => {
    try {
      setLoading(true);
      
      if (window.electronAPI && window.electronAPI.getBalanceChangeHistoryReport) {
        const startDate = dateRange.start || null;
        const endDate = dateRange.end || null;
        const accountType = filterAccountType !== 'all' ? filterAccountType : null;
        
        try {
          const data = await window.electronAPI.getBalanceChangeHistoryReport(startDate, endDate, accountType);
          console.log('Balance change history data:', data);
          setHistoryData(data || []);
        } catch (error) {
          console.error('Error calling getBalanceChangeHistoryReport:', error);
          setHistoryData([]);
        }
      } else {
        console.warn('getBalanceChangeHistoryReport API not available');
        setHistoryData([]);
      }
    } catch (error) {
      console.error('Error loading balance change history:', error);
      setHistoryData([]);
    } finally {
      setLoading(false);
    }
  };

  const toggleAccountExpansion = (accountKey) => {
    const newExpanded = new Set(expandedAccounts);
    if (newExpanded.has(accountKey)) {
      newExpanded.delete(accountKey);
    } else {
      newExpanded.add(accountKey);
    }
    setExpandedAccounts(newExpanded);
  };

  const getTransactionTypeIcon = (type) => {
    switch (type) {
      case 'purchase':
        return <ArrowTrendingDownIcon className="w-4 h-4 text-red-500" />;
      case 'sale':
        return <ArrowTrendingUpIcon className="w-4 h-4 text-green-500" />;
      case 'payment':
      case 'receipt':
        return <ChartBarIcon className="w-4 h-4 text-blue-500" />;
      case 'transfer':
        return <ArrowUpIcon className="w-4 h-4 text-yellow-500" />;
      default:
        return <ChartBarIcon className="w-4 h-4 text-gray-500" />;
    }
  };

  const getAccountTypeIcon = (type) => {
    switch (type) {
      case 'customer':
        return <UserIcon className="w-5 h-5" />;
      case 'supplier':
        return <BuildingOfficeIcon className="w-5 h-5" />;
      case 'employee':
        return <UserIcon className="w-5 h-5" />;
      case 'vehicle':
        return <TruckIcon className="w-5 h-5" />;
      default:
        return <UserIcon className="w-5 h-5" />;
    }
  };

  const getAccountTypeLabel = (type) => {
    switch (type) {
      case 'customer':
        return 'Customer';
      case 'supplier':
        return 'Supplier';
      case 'employee':
        return 'Employee';
      case 'vehicle':
        return 'Vehicle';
      default:
        return type;
    }
  };

  const getTransactionTypeLabel = (type) => {
    switch (type) {
      case 'purchase':
        return 'Purchase';
      case 'sale':
        return 'Sale';
      case 'payment':
        return 'Payment';
      case 'receipt':
        return 'Receipt';
      case 'transfer':
        return 'Transfer';
      case 'adjustment':
        return 'Adjustment';
      case 'opening_balance':
        return 'Opening Balance';
      default:
        return type;
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-gray-500">Loading balance change history...</div>
      </div>
    );
  }

  if (historyData.length === 0) {
    return (
      <div className="text-center py-12">
        <ChartBarIcon className="mx-auto h-12 w-12 text-gray-400" />
        <h3 className="mt-2 text-sm font-medium text-gray-900">No balance changes found</h3>
        <p className="mt-1 text-sm text-gray-500">
          {dateRange.start && dateRange.end
            ? `No balance changes found for the selected date range.`
            : 'No balance changes recorded yet.'}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Filters */}
      <div className="bg-white p-4 rounded-lg shadow-sm border border-gray-200">
        <div className="flex items-center space-x-4">
          <label className="text-sm font-medium text-gray-700">Account Type:</label>
          <select
            value={filterAccountType}
            onChange={(e) => setFilterAccountType(e.target.value)}
            className="border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="all">All Types</option>
            <option value="customer">Customers</option>
            <option value="supplier">Suppliers</option>
            <option value="employee">Employees</option>
            <option value="vehicle">Vehicles</option>
          </select>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-lg shadow-sm border border-gray-200">
          <div className="text-sm text-gray-600">Total Accounts</div>
          <div className="text-2xl font-bold text-gray-900">{historyData.length}</div>
        </div>
        <div className="bg-white p-4 rounded-lg shadow-sm border border-gray-200">
          <div className="text-sm text-gray-600">Total Increases</div>
          <div className="text-2xl font-bold text-green-600">
            {formatCurrencyCompact(
              historyData.reduce((sum, account) => sum + (account.total_increase || 0), 0)
            )}
          </div>
        </div>
        <div className="bg-white p-4 rounded-lg shadow-sm border border-gray-200">
          <div className="text-sm text-gray-600">Total Decreases</div>
          <div className="text-2xl font-bold text-red-600">
            {formatCurrency(
              historyData.reduce((sum, account) => sum + (account.total_decrease || 0), 0)
            )}
          </div>
        </div>
        <div className="bg-white p-4 rounded-lg shadow-sm border border-gray-200">
          <div className="text-sm text-gray-600">Net Change</div>
          <div className="text-2xl font-bold text-blue-600">
            {formatCurrencyCompact(
              historyData.reduce((sum, account) => sum + (account.net_change || 0), 0)
            )}
          </div>
        </div>
      </div>

      {/* Account List */}
      <div className="space-y-4">
        {historyData.map((account) => {
          const accountKey = `${account.account_type}_${account.account_id}`;
          const isExpanded = expandedAccounts.has(accountKey);

          return (
            <div
              key={accountKey}
              className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden"
            >
              {/* Account Header */}
              <div
                className="p-4 cursor-pointer hover:bg-gray-50 transition-colors"
                onClick={() => toggleAccountExpansion(accountKey)}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    <div className="text-gray-600">
                      {getAccountTypeIcon(account.account_type)}
                    </div>
                    <div>
                      <div className="font-medium text-gray-900">{account.account_name || 'Unknown'}</div>
                      <div className="text-sm text-gray-500">
                        {getAccountTypeLabel(account.account_type)} • {account.account_contact || 'N/A'}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center space-x-6">
                    <div className="text-right">
                      <div className="text-sm text-gray-500">Opening Balance</div>
                      <div className="font-medium text-gray-700">
                        {formatCurrency(account.opening_balance || 0)}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-sm text-gray-500">Current Balance</div>
                      <div className="font-medium text-gray-900">
                        {formatCurrency(account.current_balance || 0)}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-sm text-gray-500">Net Change</div>
                      <div className={`font-medium ${(account.net_change || 0) >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                        {formatCurrency(account.net_change || 0)}
                      </div>
                    </div>
                    <div className="flex items-center space-x-2">
                      <div className="text-sm text-gray-500">
                        {account.changes?.length || 0} changes
                      </div>
                      {isExpanded ? (
                        <ArrowUpIcon className="w-5 h-5 text-gray-400" />
                      ) : (
                        <ArrowDownIcon className="w-5 h-5 text-gray-400" />
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Change Details */}
              {isExpanded && account.changes && account.changes.length > 0 && (
                <div className="border-t border-gray-200 bg-gray-50">
                  <div className="px-4 py-3">
                    <div className="text-sm font-medium text-gray-700 mb-2">Transaction History</div>
                    <div className="space-y-2">
                      {account.changes.map((change, index) => (
                        <div
                          key={change.id || index}
                          className="bg-white p-3 rounded border border-gray-200 hover:shadow-sm transition-shadow"
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center space-x-3">
                              {getTransactionTypeIcon(change.transaction_type)}
                              <div>
                                <div className="font-medium text-gray-900">
                                  {getTransactionTypeLabel(change.transaction_type)}
                                </div>
                                <div className="text-sm text-gray-500">
                                  {change.date} • {change.reference_no || 'N/A'}
                                </div>
                                {change.description && (
                                  <div className="text-sm text-gray-600 mt-1">
                                    {change.description}
                                  </div>
                                )}
                              </div>
                            </div>
                            <div className="flex items-center space-x-6">
                              <div className="text-right">
                                <div className="text-sm text-gray-500">Previous</div>
                                <div className="font-medium text-gray-700">
                                  {formatCurrency(change.previous_balance || 0)}
                                </div>
                              </div>
                              <div className="text-right">
                                <div className="text-sm text-gray-500">Change</div>
                                <div className={`font-medium ${
                                  change.change_type === 'increase' ? 'text-green-600' : 'text-red-600'
                                }`}>
                                  {change.change_type === 'increase' ? '+' : '-'}
                                  {formatCurrency(change.change_amount || 0)}
                                </div>
                              </div>
                              <div className="text-right">
                                <div className="text-sm text-gray-500">New Balance</div>
                                <div className="font-medium text-gray-900">
                                  {formatCurrency(change.new_balance || 0)}
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default PayablesReceivablesHistory;

