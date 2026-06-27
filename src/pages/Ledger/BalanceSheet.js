import React from 'react';
import { formatCurrency, formatCurrencyCompact } from '../../utils/currency';

const BalanceSheet = ({ totals, ledgerEntries }) => {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white p-6 rounded-lg shadow-sm border">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Assets</h3>
          <div className="space-y-3">
            <div className="flex justify-between">
              <span className="text-sm text-gray-600">Cash</span>
              <span className="text-sm font-medium text-gray-900">
                {formatCurrency(totals.cash || 0)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-sm text-gray-600">Bank</span>
              <span className="text-sm font-medium text-gray-900">
                {formatCurrency(totals.bank || 0)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-sm text-gray-600">Accounts Receivable</span>
              <span className="text-sm font-medium text-gray-900">{formatCurrency(totals.receivables || 0)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-sm text-gray-600">Inventory</span>
              <span className="text-sm font-medium text-gray-900">
                {formatCurrency(totals.inventory || 0)}
              </span>
            </div>
            <div className="border-t pt-2 flex justify-between font-semibold">
              <span>Total Assets</span>
              <span>{formatCurrencyCompact(totals.assets || 0)}</span>
            </div>
          </div>
        </div>

        <div className="bg-white p-6 rounded-lg shadow-sm border">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Liabilities & Equity</h3>
          <div className="space-y-3">
            <div className="flex justify-between">
              <span className="text-sm text-gray-600">Loans & Credit Cards</span>
              <span className="text-sm font-medium text-gray-900">
                {formatCurrency(totals.loansCreditCards || 0)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-sm text-gray-600">Accounts Payable</span>
              <span className="text-sm font-medium text-gray-900">{formatCurrency(totals.payables || 0)}</span>
            </div>
            <div className="border-t pt-2 flex justify-between font-semibold">
              <span>Total Liabilities</span>
              <span>{formatCurrencyCompact(totals.liabilities || 0)}</span>
            </div>
            <div className="border-t pt-2 flex justify-between font-semibold">
              <span>Owner's Equity (Net Worth)</span>
              <span>{formatCurrencyCompact(totals.equity || 0)}</span>
            </div>
            <div className="border-t-2 pt-2 flex justify-between font-bold text-lg">
              <span>Total Liabilities & Equity</span>
              <span>{formatCurrencyCompact((totals.liabilities || 0) + (totals.equity || 0))}</span>
            </div>
          </div>
        </div>
      </div>
      
      {/* Balance Sheet Equation Verification */}
      <div className="bg-blue-50 p-4 rounded-lg border border-blue-200">
        <p className="text-sm text-blue-800">
          <strong>Balance Sheet Equation:</strong> Assets = Liabilities + Equity
        </p>
        <p className="text-sm text-blue-700 mt-1">
          {formatCurrencyCompact(totals.assets || 0)} = {formatCurrencyCompact(totals.liabilities || 0)} + {formatCurrencyCompact(totals.equity || 0)}
        </p>
        <p className={`text-xs mt-2 font-semibold ${
          Math.abs((totals.assets || 0) - ((totals.liabilities || 0) + (totals.equity || 0))) < 1 
            ? 'text-green-600' 
            : 'text-red-600'
        }`}>
          {Math.abs((totals.assets || 0) - ((totals.liabilities || 0) + (totals.equity || 0))) < 1 
            ? '✓ Balance sheet is balanced' 
            : `⚠ Balance sheet is off by ${formatCurrencyCompact(Math.abs((totals.assets || 0) - ((totals.liabilities || 0) + (totals.equity || 0))))}`
          }
        </p>
      </div>
    </div>
  );
};

export default BalanceSheet;
