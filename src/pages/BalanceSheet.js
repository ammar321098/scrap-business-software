import React, { useState, useEffect } from 'react';
import { formatCurrency } from '../utils/currency';
import { ExportButton, ActionButtonGroup } from '../components/ActionButtons';
import BalanceHelper from '../utils/balanceHelper';
import { 
  CalculatorIcon, 
  BuildingOfficeIcon, 
  UsersIcon, 
  CubeIcon,
  ChartBarIcon,
  ArrowTrendingUpIcon,
  ArrowTrendingDownIcon,
  EyeIcon,
} from '@heroicons/react/24/outline';

const BalanceSheet = () => {
  const [loading, setLoading] = useState(true);
  const [balanceSheetData, setBalanceSheetData] = useState({
    assets: {
      currentAssets: {
        cashInHand: 0,
        bankAccounts: 0,
        receivables: 0,
        inventory: 0,
        totalCurrentAssets: 0
      },
      fixedAssets: {
        equipment: 0,
        totalFixedAssets: 0
      },
      totalAssets: 0
    },
    liabilities: {
      currentLiabilities: {
        payables: 0,
        shortTermLoans: 0,
        totalCurrentLiabilities: 0
      },
      longTermLiabilities: {
        longTermLoans: 0,
        totalLongTermLiabilities: 0
      },
      totalLiabilities: 0
    },
    equity: {
      openingBalance: 0,
      retainedEarnings: 0,
      totalEquity: 0
    }
  });

  const [detailedData, setDetailedData] = useState({
    customers: [],
    suppliers: [],
    bankAccounts: [],
    inventory: []
  });

  useEffect(() => {
    loadBalanceSheetData();
  }, []);

  const loadBalanceSheetData = async () => {
    try {
      if (window.electronAPI) {
        const [customers, suppliers, bankAccounts, inventory] = await Promise.all([
          window.electronAPI.storageGetAll('customers'),
          window.electronAPI.storageGetAll('suppliers'),
          window.electronAPI.storageGetAll('bank_accounts'),
          window.electronAPI.storageGetAll('scrap_items')
        ]);
        
        setDetailedData({ customers, suppliers, bankAccounts, inventory });
        calculateBalanceSheet({ customers, suppliers, bankAccounts, inventory });
      } else {
        console.error('Electron API not available - cannot load balance sheet data');
        confirmDialog.confirmAction({
          title: 'API Error',
          message: 'Unable to connect to the application backend. Please restart the application.',
          type: 'danger',
          confirmText: 'OK',
          onConfirm: () => {}
        });
        setLoading(false);
        return;
      }
      setLoading(false);
    } catch (error) {
      console.error('Error loading balance sheet data:', error);
      setLoading(false);
    }
  };

  const calculateBalanceSheet = (data) => {
    // Use BalanceHelper to calculate payables and receivables
    const receivables = BalanceHelper.getTotalReceivables(data);
    const payables = BalanceHelper.getTotalPayables(data);

    // Calculate total bank balance
    const totalBankBalance = data.bankAccounts.reduce((sum, account) => {
      return sum + (account.openingBalance || account.currentBalance || 0);
    }, 0);

    // Calculate total inventory value
    const totalInventoryValue = data.inventory.reduce((sum, item) => {
      const openingValue = item.openingStockValue || 0;
      const currentValue = item.currentStockValue || 0;
      return sum + openingValue + currentValue;
    }, 0);

    // Cash in hand is typically managed separately, not from balances
    // For now, set to 0 or calculate from actual cash transactions
    const cashInHand = 0;

    const newBalanceSheet = {
      assets: {
        currentAssets: {
          cashInHand,
          bankAccounts: totalBankBalance,
          receivables,
          inventory: totalInventoryValue,
          totalCurrentAssets: cashInHand + totalBankBalance + receivables + totalInventoryValue
        },
        fixedAssets: {
          equipment: 0, // Placeholder for future equipment
          totalFixedAssets: 0
        },
        totalAssets: 0
      },
      liabilities: {
        currentLiabilities: {
          payables,
          shortTermLoans: 0, // Placeholder for future loans
          totalCurrentLiabilities: payables
        },
        longTermLiabilities: {
          longTermLoans: 0, // Placeholder for future long-term loans
          totalLongTermLiabilities: 0
        },
        totalLiabilities: 0
      },
      equity: {
        openingBalance: 0,
        retainedEarnings: 0,
        totalEquity: 0
      }
    };

    // Calculate totals
    newBalanceSheet.assets.totalAssets = newBalanceSheet.assets.currentAssets.totalCurrentAssets + newBalanceSheet.assets.fixedAssets.totalFixedAssets;
    newBalanceSheet.liabilities.totalLiabilities = newBalanceSheet.liabilities.currentLiabilities.totalCurrentLiabilities + newBalanceSheet.liabilities.longTermLiabilities.totalLongTermLiabilities;
    
    // Calculate equity (Assets - Liabilities)
    newBalanceSheet.equity.totalEquity = newBalanceSheet.assets.totalAssets - newBalanceSheet.liabilities.totalLiabilities;

    setBalanceSheetData(newBalanceSheet);
  };


  const getBalanceClass = (amount) => {
    if (amount > 0) return 'text-green-600';
    if (amount < 0) return 'text-red-600';
    return 'text-gray-600';
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Balance Sheet</h1>
          <p className="mt-1 text-sm text-gray-600">Complete financial overview with opening balances integration</p>
        </div>
        <div className="mt-4 sm:mt-0 flex space-x-3">
          <ExportButton
            variant="outline"
            label="Export PDF"
            format="pdf"
          />
          <button className="inline-flex items-center px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500">
            <EyeIcon className="h-4 w-4 mr-2" />
            Detailed View
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white overflow-hidden shadow rounded-lg">
          <div className="p-5">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <div className="w-8 h-8 bg-green-500 rounded-md flex items-center justify-center">
                  <ArrowTrendingUpIcon className="w-5 h-5 text-white" />
                </div>
              </div>
              <div className="ml-5 w-0 flex-1">
                <dl>
                  <dt className="text-sm font-medium text-gray-500 truncate">Total Assets</dt>
                  <dd className="text-lg font-medium text-gray-900">{formatCurrency(balanceSheetData.assets.totalAssets)}</dd>
                </dl>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white overflow-hidden shadow rounded-lg">
          <div className="p-5">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <div className="w-8 h-8 bg-red-500 rounded-md flex items-center justify-center">
                  <ArrowTrendingDownIcon className="w-5 h-5 text-white" />
                </div>
              </div>
              <div className="ml-5 w-0 flex-1">
                <dl>
                  <dt className="text-sm font-medium text-gray-500 truncate">Total Liabilities</dt>
                  <dd className="text-lg font-medium text-gray-900">{formatCurrency(balanceSheetData.liabilities.totalLiabilities)}</dd>
                </dl>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white overflow-hidden shadow rounded-lg">
          <div className="p-5">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <div className="w-8 h-8 bg-blue-500 rounded-md flex items-center justify-center">
                  <CalculatorIcon className="w-5 h-5 text-white" />
                </div>
              </div>
              <div className="ml-5 w-0 flex-1">
                <dl>
                  <dt className="text-sm font-medium text-gray-500 truncate">Net Worth</dt>
                  <dd className={`text-lg font-medium ${getBalanceClass(balanceSheetData.equity.totalEquity)}`}>
                    {formatCurrency(balanceSheetData.equity.totalEquity)}
                  </dd>
                </dl>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Balance Sheet Details */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Assets */}
        <div className="bg-white shadow rounded-lg">
          <div className="px-6 py-4 border-b border-gray-200">
            <h3 className="text-lg font-medium text-gray-900 flex items-center">
              <ArrowTrendingUpIcon className="w-5 h-5 text-green-600 mr-2" />
              Assets
            </h3>
          </div>
          <div className="p-6 space-y-4">
            {/* Current Assets */}
            <div>
              <h4 className="text-md font-medium text-gray-700 mb-3">Current Assets</h4>
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-sm text-gray-600">Cash in Hand</span>
                  <span className="text-sm font-medium">{formatCurrency(balanceSheetData.assets.currentAssets.cashInHand)}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-gray-600">Bank Accounts</span>
                  <span className="text-sm font-medium">{formatCurrency(balanceSheetData.assets.currentAssets.bankAccounts)}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-gray-600">Accounts Receivable (They owe us)</span>
                  <span className="text-sm font-medium">{formatCurrency(balanceSheetData.assets.currentAssets.receivables)}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-gray-600">Scrap Inventory</span>
                  <span className="text-sm font-medium">{formatCurrency(balanceSheetData.assets.currentAssets.inventory)}</span>
                </div>
                <div className="border-t pt-2 flex justify-between items-center">
                  <span className="text-sm font-medium text-gray-700">Total Current Assets</span>
                  <span className="text-sm font-bold">{formatCurrency(balanceSheetData.assets.currentAssets.totalCurrentAssets)}</span>
                </div>
              </div>
            </div>

            {/* Fixed Assets */}
            <div>
              <h4 className="text-md font-medium text-gray-700 mb-3">Fixed Assets</h4>
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-sm text-gray-600">Equipment</span>
                  <span className="text-sm font-medium">{formatCurrency(balanceSheetData.assets.fixedAssets.equipment)}</span>
                </div>
                <div className="border-t pt-2 flex justify-between items-center">
                  <span className="text-sm font-medium text-gray-700">Total Fixed Assets</span>
                  <span className="text-sm font-bold">{formatCurrency(balanceSheetData.assets.fixedAssets.totalFixedAssets)}</span>
                </div>
              </div>
            </div>

            <div className="border-t pt-4">
              <div className="flex justify-between items-center">
                <span className="text-lg font-bold text-gray-900">Total Assets</span>
                <span className="text-lg font-bold text-green-600">{formatCurrency(balanceSheetData.assets.totalAssets)}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Liabilities & Equity */}
        <div className="bg-white shadow rounded-lg">
          <div className="px-6 py-4 border-b border-gray-200">
            <h3 className="text-lg font-medium text-gray-900 flex items-center">
              <ArrowTrendingDownIcon className="w-5 h-5 text-red-600 mr-2" />
              Liabilities & Equity
            </h3>
          </div>
          <div className="p-6 space-y-4">
            {/* Current Liabilities */}
            <div>
              <h4 className="text-md font-medium text-gray-700 mb-3">Current Liabilities</h4>
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-sm text-gray-600">Accounts Payable (We owe them)</span>
                  <span className="text-sm font-medium">{formatCurrency(balanceSheetData.liabilities.currentLiabilities.payables)}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-gray-600">Short-term Loans</span>
                  <span className="text-sm font-medium">{formatCurrency(balanceSheetData.liabilities.currentLiabilities.shortTermLoans)}</span>
                </div>
                <div className="border-t pt-2 flex justify-between items-center">
                  <span className="text-sm font-medium text-gray-700">Total Current Liabilities</span>
                  <span className="text-sm font-bold">{formatCurrency(balanceSheetData.liabilities.currentLiabilities.totalCurrentLiabilities)}</span>
                </div>
              </div>
            </div>

            {/* Long-term Liabilities */}
            <div>
              <h4 className="text-md font-medium text-gray-700 mb-3">Long-term Liabilities</h4>
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-sm text-gray-600">Long-term Loans</span>
                  <span className="text-sm font-medium">{formatCurrency(balanceSheetData.liabilities.longTermLiabilities.longTermLoans)}</span>
                </div>
                <div className="border-t pt-2 flex justify-between items-center">
                  <span className="text-sm font-medium text-gray-700">Total Long-term Liabilities</span>
                  <span className="text-sm font-bold">{formatCurrency(balanceSheetData.liabilities.longTermLiabilities.totalLongTermLiabilities)}</span>
                </div>
              </div>
            </div>

            {/* Equity */}
            <div>
              <h4 className="text-md font-medium text-gray-700 mb-3">Equity</h4>
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-sm text-gray-600">Opening Balance</span>
                  <span className="text-sm font-medium">{formatCurrency(balanceSheetData.equity.openingBalance)}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-gray-600">Retained Earnings</span>
                  <span className="text-sm font-medium">{formatCurrency(balanceSheetData.equity.retainedEarnings)}</span>
                </div>
                <div className="border-t pt-2 flex justify-between items-center">
                  <span className="text-sm font-medium text-gray-700">Total Equity</span>
                  <span className={`text-sm font-bold ${getBalanceClass(balanceSheetData.equity.totalEquity)}`}>
                    {formatCurrency(balanceSheetData.equity.totalEquity)}
                  </span>
                </div>
              </div>
            </div>

            <div className="border-t pt-4">
              <div className="flex justify-between items-center">
                <span className="text-lg font-bold text-gray-900">Total Liabilities & Equity</span>
                <span className="text-lg font-bold text-red-600">{formatCurrency(balanceSheetData.liabilities.totalLiabilities + balanceSheetData.equity.totalEquity)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Detailed Breakdown */}
      <div className="bg-white shadow rounded-lg">
        <div className="px-6 py-4 border-b border-gray-200">
          <h3 className="text-lg font-medium text-gray-900 flex items-center">
            <ChartBarIcon className="w-5 h-5 text-blue-600 mr-2" />
            Opening Balances Breakdown
          </h3>
        </div>
        <div className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {/* Customers */}
            <div className="bg-gray-50 p-4 rounded-lg">
              <div className="flex items-center mb-3">
                <UsersIcon className="w-6 h-6 text-blue-600 mr-2" />
                <h4 className="font-medium text-gray-900">Customers</h4>
              </div>
              <div className="space-y-2">
                <div className="flex justify-between">
                  <span className="text-sm text-gray-600">Receivables:</span>
                  <span className="text-sm font-medium text-green-600">
                    {formatCurrency(detailedData.customers.reduce((sum, c) => sum + Math.max(0, c.openingBalance || c.currentBalance || 0), 0))}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-gray-600">Advances:</span>
                  <span className="text-sm font-medium text-red-600">
                    {formatCurrency(Math.abs(detailedData.customers.reduce((sum, c) => sum + Math.min(0, c.openingBalance || c.currentBalance || 0), 0)))}
                  </span>
                </div>
              </div>
            </div>

            {/* Suppliers */}
            <div className="bg-gray-50 p-4 rounded-lg">
              <div className="flex items-center mb-3">
                <BuildingOfficeIcon className="w-6 h-6 text-orange-600 mr-2" />
                <h4 className="font-medium text-gray-900">Suppliers</h4>
              </div>
              <div className="space-y-2">
                <div className="flex justify-between">
                  <span className="text-sm text-gray-600">Payables:</span>
                  <span className="text-sm font-medium text-red-600">
                    {formatCurrency(detailedData.suppliers.reduce((sum, s) => sum + Math.max(0, s.openingBalance || s.currentBalance || 0), 0))}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-gray-600">Advances:</span>
                  <span className="text-sm font-medium text-green-600">
                    {formatCurrency(Math.abs(detailedData.suppliers.reduce((sum, s) => sum + Math.min(0, s.openingBalance || s.currentBalance || 0), 0)))}
                  </span>
                </div>
              </div>
            </div>

            {/* Bank Accounts */}
            <div className="bg-gray-50 p-4 rounded-lg">
              <div className="flex items-center mb-3">
                <BuildingOfficeIcon className="w-6 h-6 text-green-600 mr-2" />
                <h4 className="font-medium text-gray-900">Bank Accounts</h4>
              </div>
              <div className="space-y-2">
                <div className="flex justify-between">
                  <span className="text-sm text-gray-600">Total Balance:</span>
                  <span className="text-sm font-medium text-green-600">
                    {formatCurrency(detailedData.bankAccounts.reduce((sum, b) => sum + (b.openingBalance || b.currentBalance || 0), 0))}
                  </span>
                </div>
                <div className="text-xs text-gray-500">
                  {detailedData.bankAccounts.length} accounts
                </div>
              </div>
            </div>

            {/* Scrap Inventory */}
            <div className="bg-gray-50 p-4 rounded-lg">
              <div className="flex items-center mb-3">
                <CubeIcon className="w-6 h-6 text-purple-600 mr-2" />
                <h4 className="font-medium text-gray-900">Scrap Inventory</h4>
              </div>
              <div className="space-y-2">
                <div className="flex justify-between">
                  <span className="text-sm text-gray-600">Opening Stock:</span>
                  <span className="text-sm font-medium text-purple-600">
                    {formatCurrency(detailedData.inventory.reduce((sum, i) => sum + (i.openingStockValue || 0), 0))}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-gray-600">Current Stock:</span>
                  <span className="text-sm font-medium text-purple-600">
                    {formatCurrency(detailedData.inventory.reduce((sum, i) => sum + (i.currentStockValue || 0), 0))}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default BalanceSheet;
