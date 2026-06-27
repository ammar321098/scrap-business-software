import React from 'react';
import { formatCurrency } from '../../utils/currency';
import { PrintButton } from '../../components/ActionButtons';
import { XMarkIcon, TruckIcon, UserIcon, CurrencyDollarIcon, MapPinIcon } from '@heroicons/react/24/outline';

const SaleDetail = ({ sale, customers = [], bankAccounts = [], vehicles = [], onClose, onPrint }) => {
  if (!sale) return null;

  // Get customer details
  const customer = customers.find(c => (c.id || c.customer_id) == sale.customerId);
  const customerName = sale.customerName || sale.customer_name || customer?.name || 'N/A';
  const customerPhone = customer?.phone || sale.customerPhone || 'N/A';
  const customerAddress = customer?.address || sale.customerAddress || null;
  
  // Sale basic info
  const saleId = sale.id;
  const saleDate = sale.date ? new Date(sale.date).toLocaleDateString('en-US', { 
    year: 'numeric', 
    month: 'long', 
    day: 'numeric' 
  }) : 'N/A';
  const itemName = sale.itemName || sale.item_name || 'N/A';
  const weight = parseFloat(sale.weight) || 0;
  const unitPrice = parseFloat(sale.unitPrice || sale.unit_price) || 0;
  const itemsValue = weight * unitPrice;
  const vehicleRent = parseFloat(sale.vehicleRent || sale.vehicle_rent) || 0;
  const totalAmount = parseFloat(sale.totalAmount || sale.total_amount) || 0;
  
  // Vehicle info
  const vehicleNumber = sale.vehicleNumber || sale.vehicle_number || null;
  const driverName = sale.driverName || sale.driver_name || null;
  const driverPhone = sale.driverPhone || sale.driver_phone || null;
  const vehicleDate = sale.vehicleDate || sale.vehicle_date || sale.date;
  
  // Rent payer
  const rentPayer = sale.rentPayer || sale.rent_payer || null;
  
  // Source
  const source = sale.source || (vehicleNumber ? 'vehicle' : 'warehouse');
  const warehouseName = sale.warehouse_name || sale.warehouseName || null;
  
  // Payment info
  const paymentType = sale.paymentType || sale.payment_type || 'credit';
  const paymentMethod = sale.paymentMethod || sale.payment_method || null;
  const paymentAmount = parseFloat(sale.paymentAmount || sale.payment_amount) || 0;
  const paymentAccountId = sale.paymentAccountId || sale.payment_account_id || sale.bank_account_id || null;
  // Check if paymentAccountId is 'cash' or find in bankAccounts
  const receivingAccount = paymentAccountId === 'cash' 
    ? { accountName: 'Cash', name: 'Cash', account_type: 'cash' }
    : paymentAccountId ? bankAccounts.find(b => String(b.id) === String(paymentAccountId)) : null;
  
  // Rent payment info
  const rentPaymentType = sale.rentPaymentType || sale.rent_payment_type || null;
  const rentPaymentMethod = sale.rentPaymentMethod || sale.rent_payment_method || null;
  const rentPaymentAmount = parseFloat(sale.rentPaymentAmount || sale.rent_payment_amount) || 0;
  const rentPaymentAccountId = sale.rentPaymentAccountId || sale.rent_payment_account_id || null;
  // Check if rentPaymentAccountId is 'cash' or find in bankAccounts
  const rentPaymentAccount = rentPaymentAccountId === 'cash'
    ? { accountName: 'Cash', name: 'Cash', account_type: 'cash' }
    : rentPaymentAccountId ? bankAccounts.find(b => String(b.id) === String(rentPaymentAccountId)) : null;
  
  // Shipping address
  const shippingAddress = sale.shippingAddress || sale.shipping_address || null;
  
  // Trucks array (for multiple vehicles)
  const trucks = sale.trucks || [];
  
  // Notes
  const notes = sale.notes || null;

  // Calculate customer balance impact
  const customerCurrentBalance = customer?.current_balance || customer?.currentBalance || 0;
  const isCreditSale = paymentType === 'credit' || paymentType !== 'immediate';
  const amountOwed = isCreditSale ? totalAmount : Math.max(0, totalAmount - paymentAmount);

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-2xl max-w-5xl w-full max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex justify-between items-center z-10">
          <div>
            <h3 className="text-xl font-bold text-gray-900">Sale Details</h3>
            <p className="text-sm text-gray-500 mt-1">Sale ID: #{saleId}</p>
          </div>
          <div className="flex space-x-2">
            {onPrint && (
              <PrintButton
                onClick={() => onPrint(sale)}
                variant="success"
                label="Print Bill"
              />
            )}
            <button
              onClick={onClose}
              className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
              title="Close"
            >
              <XMarkIcon className="w-6 h-6" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6">
          {/* Basic Information */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-blue-50 rounded-lg p-4 border border-blue-200">
              <h4 className="font-semibold text-gray-900 mb-3 flex items-center">
                <UserIcon className="w-5 h-5 mr-2 text-blue-600" />
                Customer Information
              </h4>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-600">Name:</span>
                  <span className="font-medium text-gray-900">{customerName}</span>
                </div>
                {customerPhone !== 'N/A' && (
                  <div className="flex justify-between">
                    <span className="text-gray-600">Phone:</span>
                    <span className="font-medium text-gray-900">{customerPhone}</span>
                  </div>
                )}
                {customerAddress && (
                  <div className="flex justify-between">
                    <span className="text-gray-600">Address:</span>
                    <span className="font-medium text-gray-900 text-right max-w-xs">{customerAddress}</span>
                  </div>
                )}
                {customerCurrentBalance !== 0 && (
                  <div className="flex justify-between pt-2 border-t border-blue-200">
                    <span className="text-gray-600">Current Balance:</span>
                    <span className={`font-semibold ${customerCurrentBalance > 0 ? 'text-red-600' : 'text-green-600'}`}>
                      {formatCurrency(Math.abs(customerCurrentBalance))} 
                      ({customerCurrentBalance > 0 ? 'Receivable' : 'Payable'})
                    </span>
                  </div>
                )}
              </div>
            </div>

            <div className="bg-green-50 rounded-lg p-4 border border-green-200">
              <h4 className="font-semibold text-gray-900 mb-3 flex items-center">
                <CurrencyDollarIcon className="w-5 h-5 mr-2 text-green-600" />
                Sale Information
              </h4>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-600">Date:</span>
                  <span className="font-medium text-gray-900">{saleDate}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Item:</span>
                  <span className="font-medium text-gray-900">{itemName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Weight:</span>
                  <span className="font-medium text-gray-900">{weight.toFixed(2)} kg</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Unit Price:</span>
                  <span className="font-medium text-gray-900">{formatCurrency(unitPrice)}/kg</span>
                </div>
                <div className="flex justify-between pt-2 border-t border-green-200">
                  <span className="text-gray-600">Source:</span>
                  <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                    source === 'vehicle' || source === 'truck' ? 'bg-orange-100 text-orange-800' :
                    source === 'warehouse' ? 'bg-indigo-100 text-indigo-800' :
                    'bg-gray-100 text-gray-800'
                  }`}>
                    {source === 'vehicle' || source === 'truck' ? 'Truck' :
                     source === 'warehouse' ? 'Warehouse' : source || 'N/A'}
                  </span>
                </div>
                {warehouseName && (
                  <div className="flex justify-between">
                    <span className="text-gray-600">Warehouse:</span>
                    <span className="font-medium text-gray-900">{warehouseName}</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Vehicle/Truck Information */}
          {(vehicleNumber || trucks.length > 0) && (
            <div className="bg-orange-50 rounded-lg p-4 border border-orange-200">
              <h4 className="font-semibold text-gray-900 mb-3 flex items-center">
                <TruckIcon className="w-5 h-5 mr-2 text-orange-600" />
                Vehicle/Truck Information
              </h4>
              {trucks.length > 0 ? (
                <div className="space-y-3">
                  {trucks.map((truck, idx) => (
                    <div key={idx} className="bg-white rounded-lg p-3 border border-orange-200">
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-sm">
                        <div>
                          <span className="text-gray-600">Vehicle:</span>
                          <span className="font-medium text-gray-900 ml-2">{truck.vehicleNumber || 'N/A'}</span>
                        </div>
                        <div>
                          <span className="text-gray-600">Weight:</span>
                          <span className="font-medium text-gray-900 ml-2">{parseFloat(truck.weight || 0).toFixed(2)} kg</span>
                        </div>
                        <div>
                          <span className="text-gray-600">Rent:</span>
                          <span className="font-medium text-gray-900 ml-2">{formatCurrency(parseFloat(truck.vehicleRent || 0))}</span>
                        </div>
                        {(truck.driverName || truck.driverPhone) && (
                          <div className="md:col-span-3 text-xs text-gray-500 mt-1">
                            {truck.driverName && <span>Driver: {truck.driverName}</span>}
                            {truck.driverPhone && <span className="ml-3">Phone: {truck.driverPhone}</span>}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : vehicleNumber && (
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-gray-600">Vehicle Number:</span>
                    <span className="font-medium text-gray-900">{vehicleNumber}</span>
                  </div>
                  {driverName && (
                    <div className="flex justify-between">
                      <span className="text-gray-600">Driver Name:</span>
                      <span className="font-medium text-gray-900">{driverName}</span>
                    </div>
                  )}
                  {driverPhone && (
                    <div className="flex justify-between">
                      <span className="text-gray-600">Driver Phone:</span>
                      <span className="font-medium text-gray-900">{driverPhone}</span>
                    </div>
                  )}
                  {vehicleDate && (
                    <div className="flex justify-between">
                      <span className="text-gray-600">Vehicle Date:</span>
                      <span className="font-medium text-gray-900">
                        {new Date(vehicleDate).toLocaleDateString()}
                      </span>
                    </div>
                  )}
                </div>
              )}
              {vehicleRent > 0 && (
                <div className="mt-3 pt-3 border-t border-orange-200">
                  <div className="flex justify-between items-center">
                    <span className="text-gray-600">Vehicle Rent:</span>
                    <span className="font-semibold text-orange-600">{formatCurrency(vehicleRent)}</span>
                  </div>
                  {rentPayer && (
                    <div className="flex justify-between items-center mt-1">
                      <span className="text-gray-600">Rent Paid By:</span>
                      <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                        rentPayer === 'owner' ? 'bg-blue-100 text-blue-800' :
                        rentPayer === 'customer' ? 'bg-green-100 text-green-800' :
                        rentPayer === 'supplier' ? 'bg-purple-100 text-purple-800' :
                        (rentPayer === 'pay_from_customer' || rentPayer === 'pay_from_supplier') ? 'bg-amber-100 text-amber-800' :
                        'bg-gray-100 text-gray-800'
                      }`}>
                        {rentPayer === 'owner' ? 'You' :
                         rentPayer === 'customer' ? 'Customer' :
                         rentPayer === 'supplier' ? 'Supplier' :
                         rentPayer === 'pay_from_customer' ? 'From customer account' :
                         rentPayer === 'pay_from_supplier' ? 'From supplier account' : rentPayer}
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Shipping Address */}
          {shippingAddress && (
            <div className="bg-indigo-50 rounded-lg p-4 border border-indigo-200">
              <h4 className="font-semibold text-gray-900 mb-2 flex items-center">
                <MapPinIcon className="w-5 h-5 mr-2 text-indigo-600" />
                Shipping Address
              </h4>
              <p className="text-sm text-gray-700">{shippingAddress}</p>
            </div>
          )}

          {/* Financial Summary */}
          <div className="bg-gradient-to-br from-emerald-50 to-green-50 rounded-lg p-4 border border-emerald-200">
            <h4 className="font-semibold text-gray-900 mb-3">Financial Summary</h4>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-600">Items Value:</span>
                <span className="font-medium text-blue-600">{formatCurrency(itemsValue)}</span>
              </div>
              {vehicleRent > 0 && (
                <div className="flex justify-between">
                  <span className="text-gray-600">Vehicle Rent:</span>
                  <span className="font-medium text-orange-600">{formatCurrency(vehicleRent)}</span>
                </div>
              )}
              <div className="flex justify-between pt-2 border-t border-emerald-200">
                <span className="text-gray-700 font-semibold">Total Amount:</span>
                <span className="font-bold text-green-600 text-lg">{formatCurrency(totalAmount)}</span>
              </div>
            </div>
          </div>

          {/* Payment Information */}
          <div className="bg-purple-50 rounded-lg p-4 border border-purple-200">
            <h4 className="font-semibold text-gray-900 mb-3">Payment Information</h4>
            <div className="space-y-3">
              <div className="flex justify-between items-center">
                <span className="text-gray-600">Payment Type:</span>
                <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                  paymentType === 'immediate' || paymentType === 'cash' ? 'bg-green-100 text-green-800' :
                  paymentType === 'credit' ? 'bg-yellow-100 text-yellow-800' :
                  'bg-gray-100 text-gray-800'
                }`}>
                  {paymentType === 'immediate' || paymentType === 'cash' ? 'Cash' :
                   paymentType === 'credit' ? 'Credit' : paymentType || 'N/A'}
                </span>
              </div>
              {paymentType === 'immediate' || paymentType === 'cash' ? (
                <>
                  {paymentAmount > 0 && (
                    <div className="flex justify-between">
                      <span className="text-gray-600">Amount Paid:</span>
                      <span className="font-medium text-green-600">{formatCurrency(paymentAmount)}</span>
                    </div>
                  )}
                  {paymentMethod && (
                    <div className="flex justify-between">
                      <span className="text-gray-600">Payment Method:</span>
                      <span className="font-medium text-gray-900">
                        {paymentMethod === 'cash' ? 'Cash' : 
                         receivingAccount?.accountName || receivingAccount?.name || paymentMethod || 'N/A'}
                      </span>
                    </div>
                  )}
                  {receivingAccount && (
                    <div className="flex justify-between">
                      <span className="text-gray-600">Receiving Account:</span>
                      <span className="font-medium text-gray-900">
                        {receivingAccount.accountName || receivingAccount.name || 
                         (receivingAccount.account_type === 'cash' ? 'Cash' : 'Bank Account')}
                      </span>
                    </div>
                  )}
                </>
              ) : (
                <div className="text-sm text-gray-600 bg-gray-100 p-2 rounded">
                  Amount will be added to customer account as credit
                </div>
              )}
              {isCreditSale && amountOwed > 0 && (
                <div className="flex justify-between pt-2 border-t border-purple-200">
                  <span className="text-gray-600">Amount Owed:</span>
                  <span className="font-semibold text-red-600">{formatCurrency(amountOwed)}</span>
                </div>
              )}
            </div>
          </div>

          {/* Rent Payment Information */}
          {vehicleRent > 0 && rentPayer === 'business' && (rentPaymentType || rentPaymentAmount > 0) && (
            <div className="bg-amber-50 rounded-lg p-4 border border-amber-200">
              <h4 className="font-semibold text-gray-900 mb-3">Rent Payment Information</h4>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-600">Rent Payment Type:</span>
                  <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                    rentPaymentType === 'immediate' ? 'bg-green-100 text-green-800' :
                    rentPaymentType === 'credit' ? 'bg-yellow-100 text-yellow-800' :
                    'bg-gray-100 text-gray-800'
                  }`}>
                    {rentPaymentType === 'immediate' ? 'Paid Now' :
                     rentPaymentType === 'credit' ? 'Credit (Pay Later)' : rentPaymentType || 'N/A'}
                  </span>
                </div>
                {rentPaymentType === 'immediate' && rentPaymentAmount > 0 && (
                  <>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Rent Amount Paid:</span>
                      <span className="font-medium text-green-600">{formatCurrency(rentPaymentAmount)}</span>
                    </div>
                    {rentPaymentAccount && (
                      <div className="flex justify-between">
                        <span className="text-gray-600">Payment Account:</span>
                        <span className="font-medium text-gray-900">
                          {rentPaymentAccount.accountName || rentPaymentAccount.name || 
                           (rentPaymentAccount.account_type === 'cash' ? 'Cash' : 'Bank Account')}
                        </span>
                      </div>
                    )}
                  </>
                )}
                {rentPaymentType === 'credit' && (
                  <div className="text-xs text-gray-600 bg-gray-100 p-2 rounded">
                    Rent will be recorded as credit (business pays later)
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Customer Account Impact */}
          <div className="bg-slate-50 rounded-lg p-4 border border-slate-200">
            <h4 className="font-semibold text-gray-900 mb-3">Customer Account Impact</h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
              <div className="bg-white rounded-lg p-3 border border-slate-200">
                <h5 className="font-medium text-gray-900 mb-2">Before Sale</h5>
                <div className="space-y-1">
                  <div className="flex justify-between">
                    <span className="text-gray-600">Balance:</span>
                    <span className={`font-medium ${customerCurrentBalance > 0 ? 'text-red-600' : customerCurrentBalance < 0 ? 'text-green-600' : 'text-gray-600'}`}>
                      {formatCurrency(Math.abs(customerCurrentBalance))}
                      {customerCurrentBalance > 0 && <span className="ml-1 text-xs">(Receivable)</span>}
                      {customerCurrentBalance < 0 && <span className="ml-1 text-xs">(Payable)</span>}
                      {customerCurrentBalance === 0 && <span className="ml-1 text-xs">(Nil)</span>}
                    </span>
                  </div>
                </div>
              </div>
              <div className="bg-white rounded-lg p-3 border border-slate-200">
                <h5 className="font-medium text-gray-900 mb-2">After Sale</h5>
                <div className="space-y-1">
                  <div className="flex justify-between">
                    <span className="text-gray-600">Sale Amount:</span>
                    <span className="font-medium text-gray-900">{formatCurrency(totalAmount)}</span>
                  </div>
                  {paymentAmount > 0 && (
                    <div className="flex justify-between">
                      <span className="text-gray-600">Amount Paid:</span>
                      <span className="font-medium text-green-600">{formatCurrency(paymentAmount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between pt-1 border-t border-slate-200">
                    <span className="text-gray-600">New Balance:</span>
                    <span className={`font-semibold ${amountOwed > 0 ? 'text-red-600' : 'text-green-600'}`}>
                      {formatCurrency(Math.abs(customerCurrentBalance + amountOwed))}
                      {amountOwed > 0 && <span className="ml-1 text-xs">(Receivable)</span>}
                      {amountOwed === 0 && customerCurrentBalance === 0 && <span className="ml-1 text-xs">(Nil)</span>}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Notes */}
          {notes && (
            <div className="bg-gray-50 rounded-lg p-4 border border-gray-200">
              <h4 className="font-semibold text-gray-900 mb-2">Notes</h4>
              <p className="text-sm text-gray-700 whitespace-pre-wrap">{notes}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default SaleDetail;
