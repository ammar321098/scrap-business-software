import React from 'react';
import { formatCurrency } from '../../utils/currency';
import { 
  ArrowTrendingUpIcon, 
  ArrowTrendingDownIcon,
  CurrencyDollarIcon,
  ChartBarIcon,
  BuildingOfficeIcon,
  BanknotesIcon
} from '@heroicons/react/24/outline';

const OverviewReport = ({ reportData }) => {
  // Calculate rents and salaries from expenses
  const rents = (reportData.filteredExpenses || []).filter(expense => {
    const description = (expense.title || expense.description || '').toLowerCase();
    return description.includes('rent') || description.includes('rental');
  }).reduce((sum, expense) => {
    const amount = typeof expense.amount === 'string' ? parseFloat(expense.amount) : (expense.amount || 0);
    return sum + (isNaN(amount) ? 0 : amount);
  }, 0);
  
  const salaries = (reportData.filteredExpenses || []).filter(expense => {
    const description = (expense.title || expense.description || '').toLowerCase();
    return description.includes('salary') || description.includes('wage');
  }).reduce((sum, expense) => {
    const amount = typeof expense.amount === 'string' ? parseFloat(expense.amount) : (expense.amount || 0);
    return sum + (isNaN(amount) ? 0 : amount);
  }, 0);
  
  const otherExpenses = (reportData.totalExpenses || 0) - rents - salaries;
  
  return (
    <div className="space-y-6">
      {/* Financial Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-gradient-to-br from-green-50 to-green-100 p-6 rounded-xl shadow-sm border border-green-200">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-green-600">Total Assets</p>
              <p className="text-3xl font-bold text-green-700">{formatCurrency(reportData.totalAssets || 0)}</p>
            </div>
            <BuildingOfficeIcon className="w-12 h-12 text-green-500" />
          </div>
        </div>

        <div className="bg-gradient-to-br from-red-50 to-red-100 p-6 rounded-xl shadow-sm border border-red-200">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-red-600">Total Liabilities</p>
              <p className="text-3xl font-bold text-red-700">{formatCurrency(reportData.totalLiabilities || 0)}</p>
            </div>
            <ArrowTrendingDownIcon className="w-12 h-12 text-red-500" />
          </div>
        </div>

        <div className="bg-gradient-to-br from-blue-50 to-blue-100 p-6 rounded-xl shadow-sm border border-blue-200">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-blue-600">Net Worth</p>
              <p className="text-3xl font-bold text-blue-700">{formatCurrency(reportData.equity || 0)}</p>
            </div>
            <ChartBarIcon className="w-12 h-12 text-blue-500" />
          </div>
        </div>

        <div className="bg-gradient-to-br from-purple-50 to-purple-100 p-6 rounded-xl shadow-sm border border-purple-200">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-purple-600">Net Profit</p>
              <p className="text-3xl font-bold text-purple-700">{formatCurrency(reportData.netProfit || 0)}</p>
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
                  <span className="text-sm font-medium text-gray-600">Cash & Bank</span>
                  <span className="text-sm font-semibold text-gray-900">
                    {formatCurrency(reportData.cashBank || 0)}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm font-medium text-gray-600">Accounts Receivable</span>
                  <span className="text-sm font-semibold text-gray-900">
                    {formatCurrency(reportData.totalReceivables || 0)}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm font-medium text-gray-600">Inventory</span>
                  <span className="text-sm font-semibold text-gray-900">
                    {formatCurrency(reportData.inventory || 0)}
                  </span>
                </div>
                <div className="flex justify-between items-center border-t pt-2 mt-2">
                  <span className="text-sm font-medium text-gray-600">Total Assets</span>
                  <span className="text-sm font-bold text-gray-900">{formatCurrency(reportData.totalAssets || 0)}</span>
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
                    {formatCurrency(reportData.loansCreditCards || 0)}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm font-medium text-gray-600">Accounts Payable</span>
                  <span className="text-sm font-semibold text-red-600">
                    {formatCurrency(reportData.totalPayables || 0)}
                  </span>
                </div>
                <div className="flex justify-between items-center border-t pt-2 mt-2">
                  <span className="text-sm font-medium text-gray-600">Total Liabilities</span>
                  <span className="text-sm font-bold text-red-600">{formatCurrency(reportData.totalLiabilities || 0)}</span>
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
                {formatCurrency(reportData.totalSales || 0)}
              </span>
            </div>
            
            {/* Expenses Breakdown */}
            <div>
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
                    {formatCurrency(reportData.totalExpenses || 0)}
                  </span>
                </div>
              </div>
            </div>
            
            <div className="border-t pt-2 flex justify-between items-center">
              <span className="text-sm font-medium text-gray-600">Net Profit</span>
              <span className={`text-sm font-bold ${(reportData.netProfit || 0) >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                {formatCurrency(reportData.netProfit || 0)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Detailed Transactions Table */}
      <div className="bg-white p-6 rounded-lg shadow-sm border mt-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">All Transactions</h3>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Date</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Type</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Reference</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Description</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Item/Details</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Customer/Supplier</th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Amount</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {(() => {
                // Combine all transactions
                const allTransactions = [];
                
                // Add sales
                if (reportData.filteredSales) {
                  reportData.filteredSales.forEach(sale => {
                    allTransactions.push({
                      id: `sale-${sale.id}`,
                      date: sale.date || sale.created_at?.split('T')[0] || new Date().toISOString().split('T')[0],
                      type: 'Sale',
                      reference: `SALE-${sale.id}`,
                      description: `Sale to ${sale.customerName || 'Customer'}`,
                      itemDetails: sale.itemName ? `${sale.itemName}${sale.weight ? ` (${sale.weight} kg)` : ''}` : 'N/A',
                      customerSupplier: sale.customerName || 'Cash Sale',
                      amount: sale.totalAmount || 0,
                      status: sale.status || 'completed'
                    });
                  });
                }
                
                // Add purchases
                if (reportData.filteredPurchases) {
                  reportData.filteredPurchases.forEach(purchase => {
                    allTransactions.push({
                      id: `purchase-${purchase.id}`,
                      date: purchase.date || purchase.created_at?.split('T')[0] || new Date().toISOString().split('T')[0],
                      type: 'Purchase',
                      reference: `PUR-${purchase.id}`,
                      description: `Purchase from ${purchase.supplierName || 'Supplier'}`,
                      itemDetails: purchase.itemName ? `${purchase.itemName}${purchase.weight ? ` (${purchase.weight} kg)` : ''}` : 'N/A',
                      customerSupplier: purchase.supplierName || 'N/A',
                      amount: purchase.totalAmount || 0,
                      status: purchase.status || 'completed'
                    });
                  });
                }
                
                // Add expenses
                if (reportData.filteredExpenses) {
                  reportData.filteredExpenses.forEach(expense => {
                    const amount = typeof expense.amount === 'string' ? parseFloat(expense.amount) : (expense.amount || 0);
                    allTransactions.push({
                      id: `expense-${expense.id}`,
                      date: expense.date || expense.created_at?.split('T')[0] || new Date().toISOString().split('T')[0],
                      type: 'Expense',
                      reference: `EXP-${expense.id}`,
                      description: expense.title || expense.description || 'Business Expense',
                      itemDetails: expense.category || 'N/A',
                      customerSupplier: expense.vendor || 'N/A',
                      amount: amount,
                      status: expense.status || 'pending'
                    });
                  });
                }
                
                // Sort by date
                allTransactions.sort((a, b) => new Date(a.date) - new Date(b.date));
                
                if (allTransactions.length === 0) {
                  return (
                    <tr>
                      <td colSpan="8" className="px-6 py-4 text-center text-sm text-gray-500">
                        No transactions found for the selected date range.
                      </td>
                    </tr>
                  );
                }
                
                return allTransactions.map((transaction) => (
                  <tr key={transaction.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {new Date(transaction.date).toLocaleDateString()}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                        transaction.type === 'Sale' ? 'bg-green-100 text-green-800' :
                        transaction.type === 'Purchase' ? 'bg-red-100 text-red-800' :
                        transaction.type === 'Expense' ? 'bg-orange-100 text-orange-800' :
                        'bg-gray-100 text-gray-800'
                      }`}>
                        {transaction.type}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                      {transaction.reference}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-900 max-w-xs truncate" title={transaction.description}>
                      {transaction.description}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                      {transaction.itemDetails}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                      {transaction.customerSupplier}
                    </td>
                    <td className={`px-6 py-4 whitespace-nowrap text-sm font-medium text-right ${
                      transaction.type === 'Sale' ? 'text-green-600' : 'text-red-600'
                    }`}>
                      {formatCurrency(transaction.amount)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                        transaction.status === 'completed' || transaction.status === 'paid' ? 'bg-green-100 text-green-800' :
                        transaction.status === 'partial' ? 'bg-blue-100 text-blue-800' :
                        transaction.status === 'pending' ? 'bg-yellow-100 text-yellow-800' :
                        'bg-gray-100 text-gray-800'
                      }`}>
                        {transaction.status ? transaction.status.charAt(0).toUpperCase() + transaction.status.slice(1) : 'N/A'}
                      </span>
                    </td>
                  </tr>
                ));
              })()}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default OverviewReport;
