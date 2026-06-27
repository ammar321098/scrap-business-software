import React from 'react';
import { formatCurrency } from '../../utils/currency';

const IncomeStatement = ({ totals, formulas, ledgerEntries }) => {
  // Calculate rents
  const rents = ledgerEntries.filter(entry => 
    entry.category === 'Expenses' && entry.type === 'debit' && 
    (entry.description.toLowerCase().includes('rent') || entry.description.toLowerCase().includes('rental'))
  ).reduce((sum, entry) => sum + entry.amount, 0);
  
  // Calculate salaries
  const salaries = ledgerEntries.filter(entry => 
    entry.category === 'Expenses' && entry.type === 'debit' && 
    (entry.description.toLowerCase().includes('salary') || entry.description.toLowerCase().includes('wage'))
  ).reduce((sum, entry) => sum + entry.amount, 0);
  
  // Calculate other expenses (all expenses minus rents and salaries)
  const otherExpenses = (totals.expenses || 0) - rents - salaries;
  
  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-lg shadow-sm border">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Income Statement</h3>
        <div className="space-y-4">
          {/* Revenue Section */}
          <div>
            <div className="flex justify-between items-center">
              <span className="text-lg font-medium text-gray-900">Revenue</span>
              <span className="text-lg font-bold text-green-600">{formatCurrency(totals.revenue || 0)}</span>
            </div>
          </div>
          
          {/* Expenses Section */}
          <div className="border-t pt-4">
            <h4 className="text-sm font-semibold text-gray-700 mb-2">Total Expenses</h4>
            <div className="space-y-2 ml-2">
              <div className="flex justify-between items-center">
                <span className="text-sm text-gray-600">Rents</span>
                <span className="text-sm font-medium text-red-600">
                  {formatCurrency(rents)}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-gray-600">Salaries</span>
                <span className="text-sm font-medium text-red-600">
                  {formatCurrency(salaries)}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-gray-600">Other Expenses</span>
                <span className="text-sm font-medium text-red-600">
                  {formatCurrency(otherExpenses)}
                </span>
              </div>
              <div className="flex justify-between items-center border-t pt-2 mt-2">
                <span className="text-sm font-medium text-gray-600">Total Expenses</span>
                <span className="text-sm font-bold text-red-600">
                  {formatCurrency(totals.expenses || 0)}
                </span>
              </div>
            </div>
          </div>
          
          {/* Net Profit */}
          <div className="border-t pt-4 flex justify-between items-center">
            <span className="text-xl font-bold text-gray-900">Net Profit</span>
            <span className={`text-xl font-bold ${(totals.profit || 0) >= 0 ? 'text-green-600' : 'text-red-600'}`}>
              {formatCurrency(totals.profit || 0)}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default IncomeStatement;
