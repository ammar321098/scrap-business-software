import React from 'react';
import { formatCurrency } from '../../utils/currency';
import { EyeIcon } from '@heroicons/react/24/outline';

const PayablesTab = ({ 
  totals, 
  suppliers,
  customers,
  getPaginatedData, 
  PaginationComponent, 
  getTotalPages,
  handleViewDetails 
}) => {
  const payableSuppliers = suppliers.filter(supplier => supplier.current_balance > 0);
  const payableCustomers = customers.filter(customer => customer.current_balance < 0);
  const allPayables = [
    ...payableSuppliers.map(s => ({ ...s, accountType: 'supplier' })),
    ...payableCustomers.map(c => ({ ...c, accountType: 'customer' }))
  ];
  
  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-lg shadow-sm border">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Accounts Payable</h3>
        <div className="text-3xl font-bold text-red-600 mb-2">{formatCurrency(totals.payables)}</div>
        <p className="text-gray-600">Amount we owe to suppliers, vendors, and customers (We are payer, they are receiver)</p>
        <div className="mt-4 grid grid-cols-2 gap-4 text-sm">
          <div>
            <span className="text-gray-600">Supplier Payables: </span>
            <span className="font-semibold text-red-600">{formatCurrency(totals.supplierPayables || 0)}</span>
          </div>
          <div>
            <span className="text-gray-600">Customer Payables: </span>
            <span className="font-semibold text-red-600">{formatCurrency(totals.customerPayables || 0)}</span>
          </div>
        </div>
      </div>
      
      <div className="bg-white rounded-lg shadow-sm border overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-200">
          <h4 className="text-lg font-medium text-gray-900">All Payables</h4>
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
              {getPaginatedData(allPayables).map((account) => (
                <tr key={account.id} className="hover:bg-gray-50">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                      account.accountType === 'supplier' 
                        ? 'bg-green-100 text-green-800' 
                        : 'bg-blue-100 text-blue-800'
                    }`}>
                      {account.accountType === 'supplier' ? 'Supplier' : 'Customer'}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    {account.name}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                    {formatCurrency(Math.abs(account.current_balance || 0))}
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
              ))}
            </tbody>
          </table>
        </div>
        <PaginationComponent 
          data={allPayables}
          totalPages={getTotalPages(allPayables)}
        />
      </div>
    </div>
  );
};

export default PayablesTab;
