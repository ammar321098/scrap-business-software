import React from 'react';
import { formatCurrency, formatCurrencyCompact } from '../../utils/currency';
import { EyeIcon } from '@heroicons/react/24/outline';

const ReceivablesTab = ({ 
  totals, 
  customers, 
  suppliers,
  getPaginatedData, 
  PaginationComponent, 
  getTotalPages,
  handleViewDetails 
}) => {
  // Customer receivables: positive balance = they owe us
  const receivableCustomers = customers.filter(customer => customer.current_balance > 0 && customer.type === 'receivable');
  
  // Supplier receivables: negative balance = they owe us (according to BalanceHelper)
  const receivableSuppliers = suppliers.filter(supplier => supplier.current_balance < 0);
  
  // Combine all receivables for pagination
  const allReceivables = [
    ...receivableCustomers.map(c => ({ ...c, accountType: 'customer' })),
    ...receivableSuppliers.map(s => ({ ...s, accountType: 'supplier' }))
  ];
  
  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-lg shadow-sm border">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Accounts Receivable</h3>
        <div className="text-3xl font-bold text-green-600 mb-2">{formatCurrencyCompact(totals.receivables)}</div>
        <p className="text-gray-600">Amount owed to us by customers and suppliers (They are payer, we are receiver)</p>
      </div>
      
      <div className="bg-white rounded-lg shadow-sm border overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-200">
          <h4 className="text-lg font-medium text-gray-900">All Receivables</h4>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Account Type</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Name</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Amount</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Due Date</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {getPaginatedData(allReceivables).map((account) => {
                const isSupplier = account.accountType === 'supplier';
                const balance = isSupplier ? Math.abs(account.current_balance || 0) : (account.current_balance || 0);
                
                return (
                  <tr key={`${account.accountType}-${account.id}`} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                        isSupplier ? 'bg-purple-100 text-purple-800' : 'bg-blue-100 text-blue-800'
                      }`}>
                        {isSupplier ? 'Supplier' : 'Customer'}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {account.name}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                      {formatCurrency(balance)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {account.updated_at ? new Date(account.updated_at).toLocaleDateString() : 'N/A'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className="inline-flex px-2 py-1 text-xs font-semibold rounded-full bg-yellow-100 text-yellow-800">
                        Outstanding
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                      <button
                        onClick={() => handleViewDetails(account)}
                        className="text-blue-600 hover:text-blue-900 transition-colors duration-150 flex items-center space-x-1"
                      >
                        <EyeIcon className="w-4 h-4" />
                        <span>View Details</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <PaginationComponent 
          data={allReceivables}
          totalPages={getTotalPages(allReceivables)}
        />
      </div>
    </div>
  );
};

export default ReceivablesTab;
