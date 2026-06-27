import React, { useMemo } from 'react';
import { formatCurrency, formatCurrencyCompact, formatNumberCompact } from '../../utils/currency';

const AccountStatementReport = ({ reportData, dateRange, getCustomerName, getSupplierName }) => {
  // Generate all dates in the date range
  const getAllDatesInRange = (startDate, endDate) => {
    const dates = [];
    const start = new Date(startDate);
    const end = new Date(endDate);
    
    // Reset time to avoid timezone issues
    start.setHours(0, 0, 0, 0);
    end.setHours(0, 0, 0, 0);
    
    const currentDate = new Date(start);
    while (currentDate <= end) {
      dates.push(new Date(currentDate).toISOString().split('T')[0]);
      currentDate.setDate(currentDate.getDate() + 1);
    }
    
    return dates;
  };

  // Combine all transactions into a single chronological list
  const allTransactions = useMemo(() => {
    const transactions = [];

    // Add sales
    if (reportData.filteredSales) {
      reportData.filteredSales.forEach(sale => {
        transactions.push({
          id: `sale-${sale.id}`,
          date: sale.date || sale.created_at?.split('T')[0] || new Date().toISOString().split('T')[0],
          type: 'Sale',
          reference: `SALE-${sale.id}`,
          description: `Sale to ${sale.customerName || getCustomerName(sale.customerId) || 'Customer'}`,
          item: sale.itemName || 'N/A',
          weight: sale.weight ? `${sale.weight} kg` : 'N/A',
          debit: 0,
          credit: sale.totalAmount || 0,
          balance: 0, // Will be calculated
          paymentType: sale.paymentType || 'N/A',
          status: sale.status || 'completed',
          source: 'sale',
          sourceId: sale.id
        });
      });
    }

    // Add purchases
    if (reportData.filteredPurchases) {
      reportData.filteredPurchases.forEach(purchase => {
        const directTradeLabel = (purchase.destination === 'direct_sale' || purchase.trade_id) ? ' [Direct Trade]' : '';
        transactions.push({
          id: `purchase-${purchase.id}`,
          date: purchase.date || purchase.created_at?.split('T')[0] || new Date().toISOString().split('T')[0],
          type: 'Purchase',
          reference: `PUR-${purchase.id}`,
          description: `Purchase from ${purchase.supplierName || getSupplierName(purchase.supplierId) || 'Supplier'}${directTradeLabel}`,
          item: purchase.itemName || 'N/A',
          weight: purchase.weight ? `${purchase.weight} kg` : 'N/A',
          debit: purchase.totalAmount || 0,
          credit: 0,
          balance: 0, // Will be calculated
          paymentType: purchase.bank_account_id ? 'Immediate' : 'Credit',
          status: purchase.status || 'completed',
          source: 'purchase',
          sourceId: purchase.id
        });
      });
    }

    // Add expenses
    if (reportData.filteredExpenses) {
      reportData.filteredExpenses.forEach(expense => {
        const amount = typeof expense.amount === 'string' ? parseFloat(expense.amount) : (expense.amount || 0);
        transactions.push({
          id: `expense-${expense.id}`,
          date: expense.date || expense.created_at?.split('T')[0] || new Date().toISOString().split('T')[0],
          type: 'Expense',
          reference: `EXP-${expense.id}`,
          description: expense.title || expense.description || 'Business Expense',
          item: expense.category || 'N/A',
          weight: 'N/A',
          debit: amount,
          credit: 0,
          balance: 0, // Will be calculated
          paymentType: expense.paymentType || expense.paymentMethod || 'N/A',
          status: expense.status || 'pending',
          source: 'expense',
          sourceId: expense.id
        });
      });
    }

    // Add transaction center records (payables, receivables, manual transactions, etc.)
    if (reportData.filteredMovements) {
      reportData.filteredMovements.forEach(movement => {
        const amount = typeof movement.amount === 'string' ? parseFloat(movement.amount) : (movement.amount || 0);
        const totalAmount = typeof movement.total_amount === 'string' ? parseFloat(movement.total_amount) : (movement.total_amount || amount);
        const typeStr = movement.type || 'transaction';
        const isMoneyIn = typeStr === 'receipt' || typeStr === 'receivable' || (typeStr === 'add_balance' && (movement.to_account_type === 'cash' || movement.to_account_type === 'bank'));
        const displayType = typeStr === 'receipt' ? 'Receipt' : typeStr === 'receivable' ? 'Receivable' : typeStr === 'payable' ? 'Payable' : typeStr === 'expense' ? 'Expense Payment' : typeStr === 'add_balance' ? 'Add Balance' : 'Payment';
        
        transactions.push({
          id: `transaction-${movement.id}`,
          date: movement.date || movement.created_at?.split('T')[0] || new Date().toISOString().split('T')[0],
          type: displayType,
          reference: movement.reference_no || movement.reference || `TXN-${movement.id}`,
          description: movement.description || `${displayType} Transaction`,
          item: 'N/A',
          weight: 'N/A',
          debit: isMoneyIn ? 0 : totalAmount,
          credit: isMoneyIn ? totalAmount : 0,
          balance: 0,
          paymentType: movement.payment_method || movement.paymentMethod || 'N/A',
          status: movement.status || 'completed',
          source: 'transaction',
          sourceId: movement.id
        });
      });
    }

    // Sort by date (chronological order)
    transactions.sort((a, b) => {
      const dateA = new Date(a.date);
      const dateB = new Date(b.date);
      if (dateA.getTime() !== dateB.getTime()) {
        return dateA - dateB;
      }
      // If same date, sort by type
      return a.type.localeCompare(b.type);
    });

    // Group transactions by date
    const transactionsByDate = {};
    transactions.forEach(transaction => {
      const dateKey = transaction.date;
      if (!transactionsByDate[dateKey]) {
        transactionsByDate[dateKey] = [];
      }
      transactionsByDate[dateKey].push(transaction);
    });

    // Generate all dates in range and create final list
    let finalTransactions = [];
    
    if (dateRange && dateRange.start && dateRange.end) {
      const allDates = getAllDatesInRange(dateRange.start, dateRange.end);
      let runningBalance = 0;
      
      allDates.forEach(date => {
        const dateTransactions = transactionsByDate[date] || [];
        
        if (dateTransactions.length > 0) {
          // Add transactions for this date
          dateTransactions.forEach(transaction => {
            runningBalance = runningBalance + transaction.credit - transaction.debit;
            transaction.balance = runningBalance;
            finalTransactions.push(transaction);
          });
        } else {
          // Add empty row for date with no transactions
          finalTransactions.push({
            id: `empty-${date}`,
            date: date,
            type: null,
            reference: '-',
            description: 'No transactions',
            item: '-',
            weight: '-',
            debit: 0,
            credit: 0,
            balance: runningBalance,
            paymentType: '-',
            status: null,
            isEmpty: true
          });
        }
      });
    } else {
      // If no date range, just use transactions as is
      let runningBalance = 0;
      transactions.forEach(transaction => {
        runningBalance = runningBalance + transaction.credit - transaction.debit;
        transaction.balance = runningBalance;
        finalTransactions.push(transaction);
      });
    }

    return finalTransactions;
  }, [reportData, dateRange, getCustomerName, getSupplierName]);

  // Calculate summary totals
  const summary = useMemo(() => {
    const totalDebit = allTransactions.reduce((sum, t) => sum + t.debit, 0);
    const totalCredit = allTransactions.reduce((sum, t) => sum + t.credit, 0);
    const netBalance = totalCredit - totalDebit;
    
    return {
      totalDebit,
      totalCredit,
      netBalance,
      transactionCount: allTransactions.length
    };
  }, [allTransactions]);

  return (
    <div className="bg-white rounded-lg shadow-lg border border-gray-200 p-6">
      <h3 className="text-lg font-medium text-gray-900 mb-6">Account Statement</h3>
      
      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
        <div className="bg-red-50 p-4 rounded-lg border border-red-200">
          <p className="text-sm font-medium text-red-600">Total Debit</p>
          <p className="text-2xl font-bold text-red-800">{formatCurrencyCompact(summary.totalDebit)}</p>
        </div>
        <div className="bg-green-50 p-4 rounded-lg border border-green-200">
          <p className="text-sm font-medium text-green-600">Total Credit</p>
          <p className="text-2xl font-bold text-green-800">{formatCurrencyCompact(summary.totalCredit)}</p>
        </div>
        <div className={`p-4 rounded-lg border ${
          summary.netBalance >= 0 
            ? 'bg-blue-50 border-blue-200' 
            : 'bg-orange-50 border-orange-200'
        }`}>
          <p className={`text-sm font-medium ${
            summary.netBalance >= 0 ? 'text-blue-600' : 'text-orange-600'
          }`}>Net Balance</p>
          <p className={`text-2xl font-bold ${
            summary.netBalance >= 0 ? 'text-blue-800' : 'text-orange-800'
          }`}>
            {formatCurrencyCompact(summary.netBalance)}
          </p>
        </div>
        <div className="bg-purple-50 p-4 rounded-lg border border-purple-200">
          <p className="text-sm font-medium text-purple-600">Total Transactions</p>
          <p className="text-2xl font-bold text-purple-800">{formatNumberCompact(summary.transactionCount)}</p>
        </div>
      </div>

      {/* Transactions Table */}
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Date</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Type</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Reference</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Description</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Item</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Weight</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Payment Type</th>
              <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Debit</th>
              <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Credit</th>
              <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Balance</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {allTransactions.length > 0 ? (
              allTransactions.map((transaction) => (
                <tr 
                  key={transaction.id} 
                  className={`hover:bg-gray-50 ${transaction.isEmpty ? 'bg-gray-50' : ''}`}
                >
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {new Date(transaction.date).toLocaleDateString()}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    {transaction.isEmpty ? (
                      <span className="text-xs text-gray-400 italic">-</span>
                    ) : (
                      <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                        transaction.type === 'Sale' ? 'bg-green-100 text-green-800' :
                        transaction.type === 'Purchase' ? 'bg-red-100 text-red-800' :
                        transaction.type === 'Expense' ? 'bg-orange-100 text-orange-800' :
                        transaction.type === 'Receipt' ? 'bg-blue-100 text-blue-800' :
                        'bg-gray-100 text-gray-800'
                      }`}>
                        {transaction.type}
                      </span>
                    )}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                    {transaction.reference}
                  </td>
                  <td className={`px-6 py-4 text-sm max-w-xs truncate ${transaction.isEmpty ? 'text-gray-400 italic' : 'text-gray-900'}`} title={transaction.description}>
                    {transaction.description}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                    {transaction.item}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                    {transaction.weight}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                    {transaction.paymentType}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-red-600 text-right">
                    {transaction.debit > 0 ? formatCurrency(transaction.debit) : '-'}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-green-600 text-right">
                    {transaction.credit > 0 ? formatCurrency(transaction.credit) : '-'}
                  </td>
                  <td className={`px-6 py-4 whitespace-nowrap text-sm font-medium text-right ${
                    transaction.balance >= 0 ? 'text-green-600' : 'text-red-600'
                  }`}>
                    {formatCurrency(transaction.balance)}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    {transaction.isEmpty ? (
                      <span className="text-xs text-gray-400">-</span>
                    ) : (
                      <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                        transaction.status === 'completed' || transaction.status === 'paid' ? 'bg-green-100 text-green-800' :
                        transaction.status === 'partial' ? 'bg-blue-100 text-blue-800' :
                        transaction.status === 'pending' ? 'bg-yellow-100 text-yellow-800' :
                        'bg-gray-100 text-gray-800'
                      }`}>
                        {transaction.status ? transaction.status.charAt(0).toUpperCase() + transaction.status.slice(1) : 'N/A'}
                      </span>
                    )}
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan="11" className="px-6 py-4 text-center text-sm text-gray-500">
                  No transactions found for the selected date range.
                </td>
              </tr>
            )}
          </tbody>
          {/* Footer with totals */}
          {allTransactions.length > 0 && (
            <tfoot className="bg-gray-50">
              <tr>
                <td colSpan="7" className="px-6 py-4 text-sm font-bold text-gray-900 text-right">
                  Totals:
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm font-bold text-red-600 text-right">
                  {formatCurrency(summary.totalDebit)}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm font-bold text-green-600 text-right">
                  {formatCurrency(summary.totalCredit)}
                </td>
                <td className={`px-6 py-4 whitespace-nowrap text-sm font-bold text-right ${
                  summary.netBalance >= 0 ? 'text-green-600' : 'text-red-600'
                }`}>
                  {formatCurrency(summary.netBalance)}
                </td>
                <td></td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  );
};

export default AccountStatementReport;

