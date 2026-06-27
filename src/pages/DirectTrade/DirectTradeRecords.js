import React, { useState, useEffect } from 'react';
import { formatCurrency, formatCurrencyCompact } from '../../utils/currency';
import { PrinterIcon, ArrowPathIcon, CubeIcon, PencilSquareIcon, TrashIcon } from '@heroicons/react/24/outline';
import { printSupplierBill, printCustomerBill } from './DirectTradeBills';

/**
 * Records view for Direct Trade module.
 * Props: confirmDialog, onSwitchToNewTrade, onEditTrade, onDeleteTrade, refreshTrigger
 */
const DirectTradeRecordsView = ({ confirmDialog, onSwitchToNewTrade, onEditTrade, onDeleteTrade, refreshTrigger = 0 }) => {
  const [trades, setTrades] = useState([]);
  const [companySettings, setCompanySettings] = useState(null);
  const [supplierAccounts, setSupplierAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    loadData();
  }, [refreshTrigger]);

  const loadData = async () => {
    try {
      setLoading(true);
      setError(null);
      const [tradesData, suppliersData, settings] = await Promise.all([
        window.electronAPI?.getTrades?.() || [],
        window.electronAPI?.getSuppliers?.() || [],
        window.electronAPI?.storageGetCompanySettings?.() || null
      ]);

      setTrades(Array.isArray(tradesData) ? tradesData : []);
      setCompanySettings(settings || null);

      const suppliers = Array.isArray(suppliersData) ? suppliersData : [];
      const supplierAccountsMap = suppliers.map(s => ({
        id: s.id,
        supplierId: s.id,
        supplierName: s.name,
        openingBalance: s.opening_balance || 0,
        currentBalance: s.current_balance ?? s.currentBalance ?? 0
      }));
      setSupplierAccounts(supplierAccountsMap);
    } catch (err) {
      console.error('Error loading direct trade records:', err);
      setError(err.message || 'Failed to load records');
      setTrades([]);
    } finally {
      setLoading(false);
    }
  };

  const handlePrintSupplierBill = async (trade) => {
    if (!trade?.purchase) return;
    await printSupplierBill(trade, companySettings, supplierAccounts, confirmDialog);
  };

  const handlePrintCustomerBill = async (trade) => {
    if (!trade?.sale) return;
    await printCustomerBill(trade.sale, companySettings, confirmDialog);
  };

  const rentPayerLabel = (p) => {
    const r = p?.rentPayer ?? p?.rent_payer;
    if (!r) return '–';
    const map = {
      owner: 'You',
      you: 'You',
      customer: 'Customer',
      supplier: 'Supplier',
      pay_from_customer: 'From customer account',
      pay_from_supplier: 'From supplier account'
    };
    return map[r] || r;
  };

  // Stats
  const { totalPurchaseAmount, totalSaleAmount, totalProfit } = trades.reduce(
    (acc, t) => {
      const p = t.purchase || {};
      const s = t.sale || {};
      const purchaseTotal = parseFloat(p.total_amount ?? p.totalAmount) || 0;
      const saleTotal = parseFloat(s.total_amount ?? s.totalAmount) || 0;
      return {
        totalPurchaseAmount: acc.totalPurchaseAmount + purchaseTotal,
        totalSaleAmount: acc.totalSaleAmount + saleTotal,
        totalProfit: acc.totalProfit + (saleTotal - purchaseTotal)
      };
    },
    { totalPurchaseAmount: 0, totalSaleAmount: 0, totalProfit: 0 }
  );

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[1, 2, 3].map(i => (
            <div key={i} className="bg-white rounded-lg border border-gray-200 p-5 animate-pulse">
              <div className="h-4 bg-gray-200 rounded w-1/2 mb-3" />
              <div className="h-8 bg-gray-200 rounded w-2/3" />
            </div>
          ))}
        </div>
        <div className="bg-white rounded-lg border border-gray-200 p-12">
          <div className="flex flex-col items-center justify-center text-gray-400">
            <ArrowPathIcon className="w-12 h-12 animate-spin mb-4" />
            <p>Loading direct trade records…</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white rounded-lg border border-gray-200 p-5 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-amber-50 rounded-lg">
              <svg className="w-6 h-6 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
              </svg>
            </div>
            <div>
              <p className="text-sm font-medium text-gray-500">Total Purchase Amount</p>
              <p className="text-2xl font-bold text-gray-900">{formatCurrencyCompact(totalPurchaseAmount)}</p>
            </div>
          </div>
        </div>
        <div className="bg-white rounded-lg border border-gray-200 p-5 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-blue-50 rounded-lg">
              <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <div>
              <p className="text-sm font-medium text-gray-500">Total Sale Amount</p>
              <p className="text-2xl font-bold text-gray-900">{formatCurrencyCompact(totalSaleAmount)}</p>
            </div>
          </div>
        </div>
        <div className="bg-white rounded-lg border border-gray-200 p-5 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-emerald-50 rounded-lg">
              <svg className="w-6 h-6 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
              </svg>
            </div>
            <div>
              <p className="text-sm font-medium text-gray-500">Total Profit</p>
              <p className={`text-2xl font-bold ${totalProfit >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                {formatCurrencyCompact(totalProfit)}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Records Table Card */}
      <div className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-200 bg-gray-50/50">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <h2 className="text-lg font-semibold text-gray-900">Trade Records</h2>
            <button
              onClick={loadData}
              className="inline-flex items-center gap-2 px-3 py-2 text-sm font-medium text-gray-600 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
            >
              <ArrowPathIcon className="w-4 h-4" />
              Refresh
            </button>
          </div>
        </div>

        {error && (
          <div className="mx-5 mt-5 p-4 rounded-lg bg-red-50 border border-red-100 text-red-700">
            {error}
          </div>
        )}

        {!error && trades.length === 0 && (
          <div className="p-16 text-center">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-gray-100 mb-4">
              <CubeIcon className="w-8 h-8 text-gray-400" />
            </div>
            <h3 className="text-lg font-semibold text-gray-900 mb-2">No direct trades yet</h3>
            <p className="text-gray-500 mb-6 max-w-sm mx-auto">Create your first direct trade to see records and print bills for suppliers and customers.</p>
            <button
              type="button"
              onClick={onSwitchToNewTrade}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-white bg-blue-600 rounded-lg hover:bg-blue-700 font-medium"
            >
              Create Direct Trade
            </button>
          </div>
        )}

        {!error && trades.length > 0 && (
          <div className="overflow-x-auto">
            <table className="min-w-full">
              <thead>
                <tr className="border-b border-gray-200 bg-gray-50">
                  <th className="px-5 py-3.5 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Ref</th>
                  <th className="px-5 py-3.5 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Date</th>
                  <th className="px-5 py-3.5 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Supplier</th>
                  <th className="px-5 py-3.5 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">From</th>
                  <th className="px-5 py-3.5 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Customer</th>
                  <th className="px-5 py-3.5 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">To</th>
                  <th className="px-5 py-3.5 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Item</th>
                  <th className="px-5 py-3.5 text-right text-xs font-semibold text-gray-600 uppercase tracking-wider">Amount</th>
                  <th className="px-5 py-3.5 text-right text-xs font-semibold text-gray-600 uppercase tracking-wider">Rent</th>
                  <th className="px-5 py-3.5 text-center text-xs font-semibold text-gray-600 uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {trades.map((trade) => {
                  const p = trade.purchase || {};
                  const s = trade.sale || {};
                  const ref = trade.trade_reference_no || trade.tradeReferenceNo || `T-${trade.id}`;
                  const total = parseFloat(p.total_amount ?? p.totalAmount) || parseFloat(s.total_amount ?? s.totalAmount) || 0;
                  const rent = parseFloat(p.vehicle_rent ?? p.vehicleRent) || parseFloat(s.vehicle_rent_total ?? s.vehicleRent) || 0;
                  return (
                    <tr key={trade.id} className="hover:bg-gray-50/80 transition-colors">
                      <td className="px-5 py-3.5 text-sm font-medium text-gray-900 whitespace-nowrap">{ref}</td>
                      <td className="px-5 py-3.5 text-sm text-gray-600 whitespace-nowrap">
                        {trade.date ? new Date(trade.date).toLocaleDateString() : '–'}
                      </td>
                      <td className="px-5 py-3.5 text-sm text-gray-700">{p.supplierName ?? p.supplier_name ?? '–'}</td>
                      <td className="px-5 py-3.5 text-sm text-gray-600 max-w-[120px] truncate" title={p.fromAddress ?? p.from_address ?? ''}>{p.fromAddress ?? p.from_address ?? '–'}</td>
                      <td className="px-5 py-3.5 text-sm text-gray-700">{s.customerName ?? s.customer_name ?? '–'}</td>
                      <td className="px-5 py-3.5 text-sm text-gray-600 max-w-[120px] truncate" title={s.shippingAddress ?? s.shipping_address ?? ''}>{s.shippingAddress ?? s.shipping_address ?? '–'}</td>
                      <td className="px-5 py-3.5 text-sm text-gray-700">{p.itemName ?? p.item_name ?? s.itemName ?? s.item_name ?? '–'}</td>
                      <td className="px-5 py-3.5 text-sm text-gray-900 text-right font-semibold">{formatCurrency(total)}</td>
                      <td className="px-5 py-3.5 text-sm text-gray-600 text-right">
                        {rent > 0 ? (
                          <span>
                            <span className="font-medium">{formatCurrency(rent)}</span>
                            {(p.rentPayer ?? p.rent_payer) && (
                              <span className="block text-xs text-gray-400 mt-0.5">{rentPayerLabel(p)}</span>
                            )}
                          </span>
                        ) : '–'}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center justify-center gap-2 flex-wrap">
                          {onEditTrade && (
                            <button
                              type="button"
                              onClick={() => onEditTrade(trade)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-800 bg-blue-50 border border-blue-200/80 rounded-md hover:bg-blue-100 transition-colors"
                              title="Edit trade"
                            >
                              <PencilSquareIcon className="w-3.5 h-3.5" />
                              Edit
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handlePrintSupplierBill(trade)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200/80 rounded-md hover:bg-amber-100 transition-colors"
                            title="Print supplier bill"
                          >
                            <PrinterIcon className="w-3.5 h-3.5" />
                            Supplier
                          </button>
                          <button
                            type="button"
                            onClick={() => handlePrintCustomerBill(trade)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200/80 rounded-md hover:bg-emerald-100 transition-colors"
                            title="Print customer bill"
                          >
                            <PrinterIcon className="w-3.5 h-3.5" />
                            Customer
                          </button>
                          {onDeleteTrade && (
                            <button
                              type="button"
                              onClick={() => onDeleteTrade(trade)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-800 bg-red-50 border border-red-200/80 rounded-md hover:bg-red-100 transition-colors"
                              title="Delete trade"
                            >
                              <TrashIcon className="w-3.5 h-3.5" />
                              Delete
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default DirectTradeRecordsView;
