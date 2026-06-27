import React, { useMemo } from 'react';
import { formatCurrency, formatCurrencyCompact, formatNumberCompact } from '../../utils/currency';

const PayablesReceivablesReport = ({ reportData, customers, suppliers, employees, vehicles }) => {
  // Calculate payables and receivables from all accounts
  const payablesReceivables = useMemo(() => {
    const payables = [];
    const receivables = [];

    // Process Customers
    if (customers) {
      customers.forEach(customer => {
        const balance = customer.current_balance || customer.currentBalance || 0;
        if (balance !== 0) {
          if (balance > 0) {
            // Customer owes us (Receivable)
            receivables.push({
              id: `customer-${customer.id}`,
              accountType: 'Customer',
              accountName: customer.name || 'Unknown Customer',
              accountId: customer.id,
              balance: balance,
              phone: customer.phone || 'N/A',
              address: customer.address || 'N/A'
            });
          } else {
            // We owe customer (Payable) - rare but possible
            payables.push({
              id: `customer-${customer.id}`,
              accountType: 'Customer',
              accountName: customer.name || 'Unknown Customer',
              accountId: customer.id,
              balance: Math.abs(balance),
              phone: customer.phone || 'N/A',
              address: customer.address || 'N/A'
            });
          }
        }
      });
    }

    // Process Suppliers
    if (suppliers) {
      suppliers.forEach(supplier => {
        const balance = supplier.current_balance || supplier.currentBalance || 0;
        if (balance !== 0) {
          if (balance > 0) {
            // We owe supplier (Payable)
            payables.push({
              id: `supplier-${supplier.id}`,
              accountType: 'Supplier',
              accountName: supplier.name || 'Unknown Supplier',
              accountId: supplier.id,
              balance: balance,
              phone: supplier.phone || 'N/A',
              address: supplier.address || 'N/A'
            });
          } else {
            // Supplier owes us (Receivable)
            receivables.push({
              id: `supplier-${supplier.id}`,
              accountType: 'Supplier',
              accountName: supplier.name || 'Unknown Supplier',
              accountId: supplier.id,
              balance: Math.abs(balance),
              phone: supplier.phone || 'N/A',
              address: supplier.address || 'N/A'
            });
          }
        }
      });
    }

    // Process Employees
    if (employees) {
      employees.forEach(employee => {
        const balance = employee.current_balance || employee.currentBalance || 0;
        if (balance !== 0) {
          if (balance > 0) {
            // We owe employee (Payable - salary/advance)
            payables.push({
              id: `employee-${employee.id}`,
              accountType: 'Employee',
              accountName: employee.name || 'Unknown Employee',
              accountId: employee.id,
              balance: balance,
              phone: employee.phone || 'N/A',
              position: employee.position || 'N/A'
            });
          } else {
            // Employee owes us (Receivable - advance taken)
            receivables.push({
              id: `employee-${employee.id}`,
              accountType: 'Employee',
              accountName: employee.name || 'Unknown Employee',
              accountId: employee.id,
              balance: Math.abs(balance),
              phone: employee.phone || 'N/A',
              position: employee.position || 'N/A'
            });
          }
        }
      });
    }

    // Process Vehicles
    if (vehicles) {
      vehicles.forEach(vehicle => {
        const balance = vehicle.current_balance || vehicle.currentBalance || 0;
        if (balance !== 0) {
          if (balance > 0) {
            // We owe vehicle owner (Payable)
            payables.push({
              id: `vehicle-${vehicle.id}`,
              accountType: 'Vehicle',
              accountName: vehicle.name || vehicle.plate_number || 'Unknown Vehicle',
              accountId: vehicle.id,
              balance: balance,
              plateNumber: vehicle.plate_number || 'N/A',
              driverName: vehicle.driver_name || vehicle.driverName || 'N/A'
            });
          } else {
            // Vehicle owner owes us (Receivable)
            receivables.push({
              id: `vehicle-${vehicle.id}`,
              accountType: 'Vehicle',
              accountName: vehicle.name || vehicle.plate_number || 'Unknown Vehicle',
              accountId: vehicle.id,
              balance: Math.abs(balance),
              plateNumber: vehicle.plate_number || 'N/A',
              driverName: vehicle.driver_name || vehicle.driverName || 'N/A'
            });
          }
        }
      });
    }

    // Sort by balance descending
    payables.sort((a, b) => b.balance - a.balance);
    receivables.sort((a, b) => b.balance - a.balance);

    return { payables, receivables };
  }, [customers, suppliers, employees, vehicles]);

  // Calculate totals
  const totals = useMemo(() => {
    const totalPayables = payablesReceivables.payables.reduce((sum, p) => sum + p.balance, 0);
    const totalReceivables = payablesReceivables.receivables.reduce((sum, r) => sum + r.balance, 0);
    const netBalance = totalReceivables - totalPayables;

    return {
      totalPayables,
      totalReceivables,
      netBalance,
      payablesCount: payablesReceivables.payables.length,
      receivablesCount: payablesReceivables.receivables.length
    };
  }, [payablesReceivables]);

  return (
    <div className="bg-white rounded-lg shadow-lg border border-gray-200 p-6">
      <h3 className="text-lg font-medium text-gray-900 mb-6">Payables & Receivables Report</h3>
      
      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
        <div className="bg-red-50 p-4 rounded-lg border border-red-200">
          <p className="text-sm font-medium text-red-600">Total Payables</p>
          <p className="text-3xl font-bold text-red-800">{formatCurrencyCompact(totals.totalPayables)}</p>
          <p className="text-xs text-red-600 mt-1">{totals.payablesCount} Accounts</p>
        </div>
        <div className="bg-green-50 p-4 rounded-lg border border-green-200">
          <p className="text-sm font-medium text-green-600">Total Receivables</p>
          <p className="text-3xl font-bold text-green-800">{formatCurrency(totals.totalReceivables)}</p>
          <p className="text-xs text-green-600 mt-1">{totals.receivablesCount} Accounts</p>
        </div>
        <div className={`p-4 rounded-lg border ${
          totals.netBalance >= 0 
            ? 'bg-blue-50 border-blue-200' 
            : 'bg-orange-50 border-orange-200'
        }`}>
          <p className={`text-sm font-medium ${
            totals.netBalance >= 0 ? 'text-blue-600' : 'text-orange-600'
          }`}>Net Balance</p>
          <p className={`text-2xl font-bold ${
            totals.netBalance >= 0 ? 'text-blue-800' : 'text-orange-800'
          }`}>
            {formatCurrencyCompact(totals.netBalance)}
          </p>
          <p className={`text-xs mt-1 ${
            totals.netBalance >= 0 ? 'text-blue-600' : 'text-orange-600'
          }`}>
            {totals.netBalance >= 0 ? 'We are owed more' : 'We owe more'}
          </p>
        </div>
        <div className="bg-purple-50 p-4 rounded-lg border border-purple-200">
          <p className="text-sm font-medium text-purple-600">Total Accounts</p>
          <p className="text-3xl font-bold text-purple-800">{formatNumberCompact(totals.payablesCount + totals.receivablesCount)}</p>
          <p className="text-xs text-purple-600 mt-1">With Outstanding Balance</p>
        </div>
      </div>

      {/* Payables Section */}
      <div className="mb-8">
        <h4 className="text-md font-semibold text-gray-900 mb-4">Payables (We Owe)</h4>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Account Type</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Account Name</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Contact Info</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Additional Info</th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Outstanding Balance</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {payablesReceivables.payables.length > 0 ? (
                payablesReceivables.payables.map((payable) => (
                  <tr key={payable.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className="inline-flex px-2 py-1 text-xs font-semibold rounded-full bg-red-100 text-red-800">
                        {payable.accountType}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                      {payable.accountName}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                      <div>
                        {payable.phone && <div>Phone: {payable.phone}</div>}
                        {payable.address && <div className="text-xs text-gray-500">{payable.address}</div>}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                      {payable.position && <div>Position: {payable.position}</div>}
                      {payable.plateNumber && <div>Plate: {payable.plateNumber}</div>}
                      {payable.driverName && <div>Driver: {payable.driverName}</div>}
                      {!payable.position && !payable.plateNumber && <span className="text-gray-400">-</span>}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-bold text-red-600 text-right">
                      {formatCurrency(payable.balance)}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="5" className="px-6 py-4 text-center text-sm text-gray-500">
                    No payables found. All accounts are settled.
                  </td>
                </tr>
              )}
            </tbody>
            {payablesReceivables.payables.length > 0 && (
              <tfoot className="bg-gray-50">
                <tr>
                  <td colSpan="4" className="px-6 py-4 text-sm font-bold text-gray-900 text-right">
                    Total Payables:
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-bold text-red-600 text-right">
                    {formatCurrency(totals.totalPayables)}
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>

      {/* Receivables Section */}
      <div>
        <h4 className="text-md font-semibold text-gray-900 mb-4">Receivables (We Are Owed)</h4>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Account Type</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Account Name</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Contact Info</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Additional Info</th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Outstanding Balance</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {payablesReceivables.receivables.length > 0 ? (
                payablesReceivables.receivables.map((receivable) => (
                  <tr key={receivable.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className="inline-flex px-2 py-1 text-xs font-semibold rounded-full bg-green-100 text-green-800">
                        {receivable.accountType}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                      {receivable.accountName}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                      <div>
                        {receivable.phone && <div>Phone: {receivable.phone}</div>}
                        {receivable.address && <div className="text-xs text-gray-500">{receivable.address}</div>}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                      {receivable.position && <div>Position: {receivable.position}</div>}
                      {receivable.plateNumber && <div>Plate: {receivable.plateNumber}</div>}
                      {receivable.driverName && <div>Driver: {receivable.driverName}</div>}
                      {!receivable.position && !receivable.plateNumber && <span className="text-gray-400">-</span>}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-bold text-green-600 text-right">
                      {formatCurrency(receivable.balance)}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="5" className="px-6 py-4 text-center text-sm text-gray-500">
                    No receivables found. All accounts are settled.
                  </td>
                </tr>
              )}
            </tbody>
            {payablesReceivables.receivables.length > 0 && (
              <tfoot className="bg-gray-50">
                <tr>
                  <td colSpan="4" className="px-6 py-4 text-sm font-bold text-gray-900 text-right">
                    Total Receivables:
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-bold text-green-600 text-right">
                    {formatCurrency(totals.totalReceivables)}
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>
    </div>
  );
};

export default PayablesReceivablesReport;

