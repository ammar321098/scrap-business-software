import React from 'react';
import { formatCurrency, formatCurrencyCompact } from '../../utils/currency';
import { 
  BuildingOfficeIcon, 
  ArrowTrendingDownIcon,
  ChartBarIcon,
  CurrencyDollarIcon
} from '@heroicons/react/24/outline';

const Overview = ({ totals, formulas, ledgerEntries }) => {
  return (
    <div className="space-y-6">
      {/* Financial Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-gradient-to-br from-green-50 to-green-100 p-6 rounded-xl shadow-sm border border-green-200">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-green-600">Total Assets</p>
              <p className="text-3xl font-bold text-green-700">{formatCurrencyCompact(totals.assets)}</p>
            </div>
            <BuildingOfficeIcon className="w-12 h-12 text-green-500" />
          </div>
        </div>

        <div className="bg-gradient-to-br from-red-50 to-red-100 p-6 rounded-xl shadow-sm border border-red-200">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-red-600">Total Liabilities</p>
              <p className="text-3xl font-bold text-red-700">{formatCurrencyCompact(totals.liabilities)}</p>
            </div>
            <ArrowTrendingDownIcon className="w-12 h-12 text-red-500" />
          </div>
        </div>

        <div className="bg-gradient-to-br from-blue-50 to-blue-100 p-6 rounded-xl shadow-sm border border-blue-200">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-blue-600">Net Worth</p>
              <p className="text-3xl font-bold text-blue-700">{formatCurrencyCompact(totals.equity)}</p>
            </div>
            <ChartBarIcon className="w-12 h-12 text-blue-500" />
          </div>
        </div>

        <div className="bg-gradient-to-br from-purple-50 to-purple-100 p-6 rounded-xl shadow-sm border border-purple-200">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-purple-600">Net Profit</p>
              <p className="text-3xl font-bold text-purple-700">{formatCurrencyCompact(totals.profit)}</p>
            </div>
            <CurrencyDollarIcon className="w-12 h-12 text-purple-500" />
          </div>
        </div>
      </div>

      {/* Detailed Financial Position */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white p-6 rounded-lg shadow-sm border">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Assets & Liabilities</h3>
          <div className="space-y-4">
            {/* Assets Section */}
            <div>
              <h4 className="text-sm font-semibold text-gray-700 mb-2">Assets</h4>
              <div className="space-y-2 ml-2">
                <div className="flex justify-between items-center">
                  <span className="text-sm font-medium text-gray-600">Cash</span>
                  <span className="text-sm font-semibold text-gray-900">
                    {formatCurrency(totals.cash || 0)}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm font-medium text-gray-600">Bank</span>
                  <span className="text-sm font-semibold text-gray-900">
                    {formatCurrency(totals.bank || 0)}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm font-medium text-gray-600">Accounts Receivable</span>
                  <span className="text-sm font-semibold text-gray-900">
                    {formatCurrency(totals.receivables)}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm font-medium text-gray-600">Inventory</span>
                  <span className="text-sm font-semibold text-gray-900">
                    {formatCurrency(totals.inventory)}
                  </span>
                </div>
                <div className="flex justify-between items-center border-t pt-2 mt-2">
                  <span className="text-sm font-medium text-gray-600">Total Assets</span>
                  <span className="text-sm font-bold text-gray-900">{formatCurrency(totals.assets)}</span>
                </div>
              </div>
            </div>
            
            {/* Liabilities Section */}
            <div className="border-t pt-4">
              <h4 className="text-sm font-semibold text-gray-700 mb-2">Liabilities</h4>
              <div className="space-y-2 ml-2">
                <div className="flex justify-between items-center">
                  <span className="text-sm font-medium text-gray-600">Loans & Credit Cards</span>
                  <span className="text-sm font-semibold text-red-600">
                    {formatCurrency(totals.loansCreditCards || 0)}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm font-medium text-gray-600">Accounts Payable</span>
                  <span className="text-sm font-semibold text-red-600">
                    {formatCurrency(totals.payables || 0)}
                  </span>
                </div>
                <div className="flex justify-between items-center border-t pt-2 mt-2">
                  <span className="text-sm font-medium text-gray-600">Total Liabilities</span>
                  <span className="text-sm font-bold text-red-600">{formatCurrencyCompact(totals.liabilities)}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white p-6 rounded-lg shadow-sm border">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Income & Expenses</h3>
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <span className="text-sm font-medium text-gray-600">Revenue</span>
              <span className="text-sm font-semibold text-green-600">
                {formatCurrency(totals.revenue)}
              </span>
            </div>
            
            {/* Expenses Breakdown */}
            <div>
              <h4 className="text-sm font-semibold text-gray-700 mb-2">Total Expenses</h4>
              <div className="space-y-2 ml-2">
                <div className="flex justify-between items-center">
                  <span className="text-sm text-gray-600">Rents</span>
                  <span className="text-sm font-medium text-red-600">
                    {formatCurrency(formulas.rents || 0)}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-gray-600">Salaries</span>
                  <span className="text-sm font-medium text-red-600">
                    {formatCurrency(formulas.salaries || 0)}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-gray-600">Other Expenses</span>
                  <span className="text-sm font-medium text-red-600">
                    {formatCurrency(totals.expenses - (formulas.rents || 0) - (formulas.salaries || 0))}
                  </span>
                </div>
                <div className="flex justify-between items-center border-t pt-2 mt-2">
                  <span className="text-sm font-medium text-gray-600">Total Expenses</span>
                  <span className="text-sm font-bold text-red-600">
                    {formatCurrency(totals.expenses)}
                  </span>
                </div>
              </div>
            </div>
            
            <div className="border-t pt-2 flex justify-between items-center">
              <span className="text-sm font-medium text-gray-600">Net Profit</span>
              <span className={`text-sm font-bold ${(totals.revenue - totals.expenses) >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                {formatCurrency(totals.revenue - totals.expenses)}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Overview;
