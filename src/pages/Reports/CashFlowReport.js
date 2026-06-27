import React from 'react';
import { formatCurrency, formatCurrencyCompact } from '../../utils/currency';

const CashFlowReport = ({ reportData, getTransactionDescription }) => {
  const getAccountName = (accountType, accountId) => {
    if (!accountType || !accountId) return 'N/A';
    
    // This would need to be passed as props or fetched
    // For now, return a generic description
    return `${accountType} #${accountId}`;
  };

  return (
    <div className="bg-white rounded-lg shadow-lg border border-gray-200 p-6">
      <h3 className="text-lg font-medium text-gray-900 mb-1">Cash Flow Report</h3>
      <p className="text-sm text-gray-500 mb-6">Includes ledger transactions and Cashbook entries (income, expense, transfers, adjustments).</p>
      
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <div className="bg-green-50 p-4 rounded-lg border border-green-200">
          <p className="text-sm font-medium text-green-600">Cash In</p>
          <p className="text-2xl font-bold text-green-800">{formatCurrencyCompact(reportData.totalCashIn || 0)}</p>
          <p className="text-xs text-green-600 mt-1">
            Sales: {formatCurrency(reportData.cashFromSales || 0)} | 
            Transactions: {formatCurrency(reportData.totalIncome || 0)}
          </p>
        </div>
        <div className="bg-red-50 p-4 rounded-lg border border-red-200">
          <p className="text-sm font-medium text-red-600">Cash Out</p>
          <p className="text-2xl font-bold text-red-800">{formatCurrency(reportData.totalCashOut || 0)}</p>
          <p className="text-xs text-red-600 mt-1">
            Purchases: {formatCurrency(reportData.cashFromPurchases || 0)} | 
            Expenses: {formatCurrency(reportData.cashFromExpenses || 0)} | 
            Payments: {formatCurrency(reportData.totalExpenseMovements || 0)}
          </p>
        </div>
        <div className="bg-blue-50 p-4 rounded-lg border border-blue-200">
          <p className="text-sm font-medium text-blue-600">Net Cash Flow</p>
          <p className={`text-2xl font-bold ${(reportData.netCashFlow || 0) >= 0 ? 'text-green-800' : 'text-red-800'}`}>
            {formatCurrencyCompact(reportData.netCashFlow || 0)}
          </p>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Date</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Type</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Description</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Reference</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">From Account</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">To Account</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Payment Method</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Amount</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {reportData.filteredMovements?.length > 0 ? (
              reportData.filteredMovements.map((movement) => {
                const amount = typeof movement.amount === 'string' ? parseFloat(movement.amount) : (movement.amount || 0);
                const totalAmount = typeof movement.total_amount === 'string' ? parseFloat(movement.total_amount) : (movement.total_amount || amount);
                const isReceipt = movement.type === 'receipt';
                const isExpense = movement.type === 'expense';
                const isPayment = movement.type === 'payment';
                
                return (
                  <tr key={movement.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {movement.date ? new Date(movement.date).toLocaleDateString() : 
                       movement.created_at ? new Date(movement.created_at).toLocaleDateString() : 'N/A'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                        isReceipt ? 'bg-green-100 text-green-800' : 
                        isExpense ? 'bg-orange-100 text-orange-800' :
                        isPayment ? 'bg-red-100 text-red-800' :
                        'bg-gray-100 text-gray-800'
                      }`}>
                        {isReceipt ? 'Receipt' : isExpense ? 'Expense Payment' : isPayment ? 'Payment' : movement.type || 'Transaction'}
                        {movement._fromCashbook ? ' (Cashbook)' : ''}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-900 max-w-xs truncate" title={getTransactionDescription(movement)}>
                      {getTransactionDescription(movement)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                      {movement.reference_no || movement.reference || 'N/A'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                      {movement.from_account_type ? `${movement.from_account_type}${movement.from_account_id ? ` #${movement.from_account_id}` : ''}` : 'N/A'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                      {movement.to_account_type ? `${movement.to_account_type}${movement.to_account_id ? ` #${movement.to_account_id}` : ''}` : 'N/A'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                      {movement.payment_method || movement.paymentMethod || 'N/A'}
                    </td>
                    <td className={`px-6 py-4 whitespace-nowrap text-sm font-medium ${
                      isReceipt ? 'text-green-600' : 'text-red-600'
                    }`}>
                      {formatCurrency(isNaN(totalAmount) ? (isNaN(amount) ? 0 : amount) : totalAmount)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                        movement.status === 'paid' || movement.status === 'completed' ? 'bg-green-100 text-green-800' :
                        movement.status === 'partial' ? 'bg-blue-100 text-blue-800' :
                        movement.status === 'pending' ? 'bg-yellow-100 text-yellow-800' :
                        'bg-gray-100 text-gray-800'
                      }`}>
                        {movement.status ? movement.status.charAt(0).toUpperCase() + movement.status.slice(1) : 'N/A'}
                      </span>
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td colSpan="9" className="px-6 py-4 text-center text-sm text-gray-500">
                  No cash flow transactions found for the selected date range.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default CashFlowReport;
