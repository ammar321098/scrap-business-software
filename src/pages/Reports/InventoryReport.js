import React from 'react';
import { formatCurrency, formatCurrencyCompact, formatNumberCompact } from '../../utils/currency';
import { ArchiveBoxIcon } from '@heroicons/react/24/outline';

const InventoryReport = ({ stockItems }) => {
  // Calculate total stock value
  const totalStockValue = stockItems.reduce((sum, item) => {
    const weight = item.weight || item.currentStock || 0;
    const unitPrice = item.unitPrice || item.purchasePrice || 0;
    const value = item.value || (weight * unitPrice);
    return sum + value;
  }, 0);

  // Calculate total weight
  const totalWeight = stockItems.reduce((sum, item) => {
    return sum + (item.weight || item.currentStock || 0);
  }, 0);

  return (
    <div className="bg-white rounded-lg shadow-lg border border-gray-200 p-6">
      <h3 className="text-lg font-medium text-gray-900 mb-6">Inventory Report</h3>
      
      {/* Stock Summary */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <div className="bg-blue-50 p-4 rounded-lg border border-blue-200">
          <p className="text-sm font-medium text-blue-600">Total Stock Value</p>
          <p className="text-3xl font-bold text-blue-800">
            {formatCurrencyCompact(totalStockValue)}
          </p>
        </div>
        <div className="bg-green-50 p-4 rounded-lg border border-green-200">
          <p className="text-sm font-medium text-green-600">Total Weight</p>
          <p className="text-3xl font-bold text-green-800">
            {formatNumberCompact(Math.round(totalWeight))} kg
          </p>
        </div>
        <div className="bg-purple-50 p-4 rounded-lg border border-purple-200">
          <p className="text-sm font-medium text-purple-600">Total Items</p>
          <p className="text-3xl font-bold text-purple-800">{formatNumberCompact(stockItems.length)}</p>
        </div>
      </div>

      {/* Stock Items Table */}
      {stockItems.length > 0 ? (
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Item Name</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Description</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Category</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Weight (kg)</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Unit Price</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Total Value</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Stock Status</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Last Transaction</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Last Updated</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {stockItems.map((item) => {
                const weight = item.weight || item.currentStock || 0;
                const unitPrice = item.unitPrice || item.purchasePrice || 0;
                const value = item.value || (weight * unitPrice);
                const isLowStock = weight < 10;
                
                return (
                  <tr key={item.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                      {item.itemName || item.name || 'Unknown Item'}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-600 max-w-xs truncate" title={item.description || ''}>
                      {item.description || 'N/A'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      <span className="inline-flex px-2 py-1 text-xs font-semibold rounded-full bg-blue-100 text-blue-800">
                        {item.category || 'Scrap'}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {weight.toLocaleString()} kg
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {formatCurrency(unitPrice)}/kg
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-green-600">
                      {formatCurrency(value)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                        isLowStock ? 'bg-red-100 text-red-800' : 'bg-green-100 text-green-800'
                      }`}>
                        {isLowStock ? '⚠️ Low Stock' : '✅ In Stock'}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                      {item.lastTransaction?.type ? (
                        <div>
                          <div className="text-xs">
                            {item.lastTransaction.type === 'purchase' ? 'From Purchase' : 
                             item.lastTransaction.type === 'sale' ? 'From Sale' : 'Manual Entry'}
                          </div>
                          {item.lastTransaction.date && (
                            <div className="text-xs text-gray-500">
                              {new Date(item.lastTransaction.date).toLocaleDateString()}
                            </div>
                          )}
                        </div>
                      ) : 'N/A'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {item.lastUpdated ? new Date(item.lastUpdated).toLocaleDateString() : 
                       item.created_at ? new Date(item.created_at).toLocaleDateString() : 'N/A'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="text-center py-12">
          <ArchiveBoxIcon className="mx-auto h-12 w-12 text-gray-400" />
          <h3 className="mt-2 text-sm font-medium text-gray-900">No Stock Items</h3>
          <p className="mt-1 text-sm text-gray-500">No inventory items found. Stock will appear here after purchases are made.</p>
        </div>
      )}
    </div>
  );
};

export default InventoryReport;
