import { formatCurrency } from '../../utils/currency';
import { printData } from '../../components/ActionButtons';
import BalanceHelper from '../../utils/balanceHelper';

/**
 * Print purchase bill function
 * @param {Object} purchaseData - Purchase data object
 * @param {Object} companySettings - Company settings (optional)
 * @param {Array} supplierAccounts - Supplier accounts array (optional)
 * @param {Function} confirmDialog - Confirm dialog function (optional)
 */
export const printPurchaseBill = async (purchaseData, companySettings = null, supplierAccounts = [], confirmDialog = null) => {
  if (!purchaseData) return;
  
  try {
    // Get bank accounts for account name lookup
    const allBankAccounts = await window.electronAPI?.getBankAccounts?.() || [];
    
    // Calculate items total and total vehicle rent
    let itemsTotal = 0;
    let totalVehicleRent = 0;
    
    if (purchaseData.unit === 'truck' && purchaseData.numberOfTrucks) {
      // Use trucks array if available, otherwise fall back to truckWeights for backward compatibility
      if (purchaseData.trucks && purchaseData.trucks.length > 0) {
        const totalWeight = purchaseData.trucks.reduce((sum, truck) => sum + (parseFloat(truck.weight) || 0), 0);
        itemsTotal = Math.round(totalWeight * (purchaseData.unitPrice || 0));
        totalVehicleRent = purchaseData.trucks.reduce((sum, truck) => sum + (parseFloat(truck.vehicleRent) || 0), 0);
      } else {
        // Backward compatibility
        const truckWeights = purchaseData.truckWeights || (purchaseData.truckWeight ? [purchaseData.truckWeight] : []);
        const totalWeight = truckWeights.reduce((sum, w) => sum + (parseFloat(w) || 0), 0);
        itemsTotal = Math.round(totalWeight * (purchaseData.unitPrice || 0));
        totalVehicleRent = parseFloat(purchaseData.vehicleRent) || 0;
      }
    } else {
      itemsTotal = Math.round((purchaseData.weight || 0) * (purchaseData.unitPrice || 0));
      totalVehicleRent = parseFloat(purchaseData.vehicleRent) || 0;
    }

    // Get supplier account info
    const supplierAccount = supplierAccounts.find(acc => acc.supplierId == purchaseData.supplierId);
    const currentBalance = supplierAccount?.currentBalance || 0;
    const rentDeduct = (purchaseData.rentPayer === 'pay_from_supplier' && totalVehicleRent > 0)
      ? (parseFloat(purchaseData.rentPaymentAmount || purchaseData.rent_payment_amount) || totalVehicleRent)
      : 0;
    const totalAmountToAdd = itemsTotal - rentDeduct;
    const newBalance = BalanceHelper.addPurchase(currentBalance, totalAmountToAdd);
    const balanceType = BalanceHelper.getBalanceType('supplier', currentBalance);
    const newBalanceType = BalanceHelper.getBalanceType('supplier', newBalance);

    // Build truck details display
    let weightDisplay = '';
    let totalWeight = 0;
    let trucksDetails = [];
    if (purchaseData.unit === 'truck' && purchaseData.numberOfTrucks) {
      // Use trucks array if available, otherwise fall back to truckWeights for backward compatibility
      if (purchaseData.trucks && purchaseData.trucks.length > 0) {
        totalWeight = purchaseData.trucks.reduce((sum, truck) => sum + (parseFloat(truck.weight) || 0), 0);
        trucksDetails = purchaseData.trucks;
        weightDisplay = `${purchaseData.numberOfTrucks} truck(s)`;
        if (trucksDetails.length > 0) {
          weightDisplay += ` (${trucksDetails.map((truck, i) => `Truck ${i + 1}: ${truck.weight} kg${truck.vehicleNumber ? `, Vehicle: ${truck.vehicleNumber}` : ''}${truck.vehicleRent ? `, Rent: ${formatCurrency(parseFloat(truck.vehicleRent || 0))}` : ''}`).join('; ')}, Total: ${Math.round(totalWeight)} kg)`;
        }
      } else {
        // Backward compatibility
        const truckWeights = purchaseData.truckWeights || (purchaseData.truckWeight ? [purchaseData.truckWeight] : []);
        totalWeight = truckWeights.reduce((sum, w) => sum + (parseFloat(w) || 0), 0);
        weightDisplay = `${purchaseData.numberOfTrucks} truck(s)`;
        if (truckWeights.length > 0) {
          weightDisplay += ` (${truckWeights.map((w, i) => `Truck ${i + 1}: ${w} kg`).join(', ')}, Total: ${Math.round(totalWeight)} kg)`;
        }
      }
    } else {
      totalWeight = purchaseData.weight || 0;
      weightDisplay = `${Math.round(totalWeight)} kg`;
    }

    // Fetch company settings if not provided
    let companyDetails = companySettings;
    if (!companyDetails && window.electronAPI && window.electronAPI.storageGetCompanySettings) {
      try {
        const settings = await window.electronAPI.storageGetCompanySettings();
        if (settings) {
          companyDetails = {
            name: settings.name || 'Company Name',
            address: settings.address || '',
            phone: settings.phone || '',
            email: settings.email || '',
            logo_path: settings.logo_path || null
          };
        }
      } catch (error) {
        console.error('Error loading company settings:', error);
      }
    }

    // Build company header HTML
    const companyHeaderHtml = companyDetails ? `
      <div style="display: flex; align-items: center; justify-content: center; margin-bottom: 20px; padding-bottom: 15px; border-bottom: 1px solid #ddd;">
        ${companyDetails.logo_path ? `<img src="${companyDetails.logo_path}" alt="Company Logo" style="max-height: 60px; max-width: 150px; margin-right: 20px;" />` : ''}
        <div style="text-align: left;">
          <div style="font-size: 20px; font-weight: bold; margin-bottom: 5px;">${companyDetails.name}</div>
          ${companyDetails.address ? `<div style="font-size: 12px; color: #666; margin-bottom: 3px;">${companyDetails.address}</div>` : ''}
          ${companyDetails.phone ? `<div style="font-size: 12px; color: #666; margin-bottom: 3px;">Phone: ${companyDetails.phone}</div>` : ''}
          ${companyDetails.email ? `<div style="font-size: 12px; color: #666; margin-bottom: 3px;">Email: ${companyDetails.email}</div>` : ''}
        </div>
      </div>
    ` : '';

    // Build HTML content (complete standalone HTML for printing)
    let billHtml = `
      <div style="max-width: 800px; margin: 0 auto; padding: 20px; font-family: Arial, sans-serif; color: #000; background: white;">
        ${companyHeaderHtml}
        <!-- Bill Details -->
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 30px; margin-bottom: 30px;">
          <div>
            <h3 style="font-weight: bold; margin-bottom: 10px; color: #333;">Bill To:</h3>
            <p style="margin: 5px 0; color: #555;">${purchaseData.supplierName || 'N/A'}</p>
            <p style="margin: 5px 0; color: #777; font-size: 14px;">Supplier ID: ${purchaseData.supplierId || 'N/A'}</p>
          </div>
          <div style="text-align: right;">
            <h3 style="font-weight: bold; margin-bottom: 10px; color: #333;">Bill Details:</h3>
            <p style="margin: 5px 0; color: #555;">Bill #: ${purchaseData.referenceNo || purchaseData.reference_no || (purchaseData.id ? `#${purchaseData.id}` : '') || `Draft ${new Date(purchaseData.date || Date.now()).toLocaleDateString()}`}</p>
            <p style="margin: 5px 0; color: #555;">Date: ${new Date(purchaseData.date).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}</p>
            ${purchaseData.fromAddress || purchaseData.from_address ? `
              <p style="margin: 5px 0; color: #555; font-size: 14px;">From: ${purchaseData.fromAddress || purchaseData.from_address}</p>
            ` : ''}
          </div>
        </div>

        <!-- Items Table -->
        <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px; border: 1px solid #ddd;">
          <thead>
            <tr style="background-color: #f8f9fa;">
              <th style="padding: 12px; text-align: left; border: 1px solid #ddd; font-weight: bold;">Item Description</th>
              ${purchaseData.unit === 'truck' && purchaseData.trucks && purchaseData.trucks.length > 0 ? `
                <th style="padding: 12px; text-align: center; border: 1px solid #ddd; font-weight: bold;">Truck #</th>
                <th style="padding: 12px; text-align: right; border: 1px solid #ddd; font-weight: bold;">Weight (kg)</th>
                <th style="padding: 12px; text-align: right; border: 1px solid #ddd; font-weight: bold;">Rent (PKR)</th>
              ` : `
                <th style="padding: 12px; text-align: right; border: 1px solid #ddd; font-weight: bold;">Weight (kg)</th>
              `}
              <th style="padding: 12px; text-align: right; border: 1px solid #ddd; font-weight: bold;">Unit Price (PKR/kg)</th>
              <th style="padding: 12px; text-align: right; border: 1px solid #ddd; font-weight: bold;">Item Total (PKR)</th>
            </tr>
          </thead>
          <tbody>
            ${purchaseData.unit === 'truck' && purchaseData.trucks && purchaseData.trucks.length > 0 ? purchaseData.trucks.map((truck, index) => {
              const truckWeight = parseFloat(truck.weight) || 0;
              const truckRent = parseFloat(truck.vehicleRent) || 0;
              const truckItemTotal = Math.round(truckWeight * (purchaseData.unitPrice || 0));
              return `
                <tr>
                  <td style="padding: 12px; border: 1px solid #ddd;">${index === 0 ? (purchaseData.itemName || 'N/A') : ''}</td>
                  <td style="padding: 12px; text-align: center; border: 1px solid #ddd;">${index + 1}</td>
                  <td style="padding: 12px; text-align: right; border: 1px solid #ddd;">${Math.round(truckWeight)}</td>
                  <td style="padding: 12px; text-align: right; border: 1px solid #ddd;">${formatCurrency(truckRent)}</td>
                  <td style="padding: 12px; text-align: right; border: 1px solid #ddd;">${formatCurrency(purchaseData.unitPrice || 0)}/kg</td>
                  <td style="padding: 12px; text-align: right; border: 1px solid #ddd; font-weight: bold;">${formatCurrency(truckItemTotal)}</td>
                </tr>
              `;
            }).join('') : `
              <tr>
                <td style="padding: 12px; border: 1px solid #ddd;">${purchaseData.itemName || 'N/A'}</td>
                <td style="padding: 12px; text-align: right; border: 1px solid #ddd;">${Math.round(purchaseData.weight || 0)}</td>
                <td style="padding: 12px; text-align: right; border: 1px solid #ddd;">${formatCurrency(purchaseData.unitPrice || 0)}/kg</td>
                <td style="padding: 12px; text-align: right; border: 1px solid #ddd; font-weight: bold;">${formatCurrency(itemsTotal)}</td>
              </tr>
            `}
          </tbody>
        </table>

        <!-- Totals -->
        <div style="display: flex; justify-content: flex-end; margin-bottom: 30px;">
          <div style="width: 320px;">
            <div style="margin-bottom: 12px;">
              <div style="display: flex; justify-content: space-between; margin-bottom: 4px;">
                <span style="color: #666;">Items Total:</span>
                <span style="font-weight: bold;">${formatCurrency(itemsTotal)}</span>
              </div>
              <div style="display: flex; justify-content: space-between; font-size: 12px;">
                <span style="color: #888;">Items Payment:</span>
                <span style="font-weight: bold; color: ${
                  (() => {
                    const paidAmount = parseFloat(purchaseData.paidAmount || purchaseData.paid_amount || 0);
                    if (paidAmount >= itemsTotal) return '#16a34a'; // Paid - green
                    if (paidAmount > 0 && paidAmount < itemsTotal) return '#eab308'; // Partial - yellow
                    if (purchaseData.paymentType === 'credit' || !purchaseData.paymentType) return '#2563eb'; // Supplier will pay - blue
                    return '#dc2626'; // Credit - red
                  })()
                };">
                  ${(() => {
                    const paidAmount = parseFloat(purchaseData.paidAmount || purchaseData.paid_amount || 0);
                    if (paidAmount >= itemsTotal) return '✓ Paid';
                    if (paidAmount > 0 && paidAmount < itemsTotal) return 'Partial';
                    if (purchaseData.paymentType === 'credit' || !purchaseData.paymentType) return 'Supplier will pay';
                    return 'Credit';
                  })()}
                </span>
              </div>
            </div>
            ${totalVehicleRent > 0 ? `
              <div style="margin-bottom: 12px;">
                <div style="display: flex; justify-content: space-between; margin-bottom: 4px;">
                  <span style="color: #666;">Rent Total:</span>
                  <span style="font-weight: bold;">${formatCurrency(totalVehicleRent)}</span>
                </div>
                <div style="display: flex; justify-content: space-between; font-size: 12px;">
                  <span style="color: #888;">Rent Payment:</span>
                  <span style="font-weight: bold; color: ${
                    (() => {
                      const rentPayer = purchaseData.rentPayer || purchaseData.rent_payer;
                      if (rentPayer === 'supplier') return '#2563eb'; // Supplier will pay - blue
                      if (rentPayer === 'customer') return '#9333ea'; // Customer will pay - purple
                      if (rentPayer === 'owner') {
                        const rentPaymentAmount = parseFloat(purchaseData.rentPaymentAmount || purchaseData.rent_payment_amount || 0);
                        const rentPaymentType = purchaseData.rentPaymentType || purchaseData.rent_payment_type;
                        if (rentPaymentType === 'immediate' && rentPaymentAmount > 0) {
                          if (Math.abs(rentPaymentAmount - totalVehicleRent) < 0.01 || rentPaymentAmount >= totalVehicleRent) {
                            return '#16a34a'; // Paid - green
                          } else if (rentPaymentAmount > 0 && rentPaymentAmount < totalVehicleRent) {
                            return '#eab308'; // Partial - yellow
                          }
                        }
                        return '#dc2626'; // Credit - red
                      }
                      return '#666'; // N/A - gray
                    })()
                  };">
                    ${(() => {
                      const rentPayer = purchaseData.rentPayer || purchaseData.rent_payer;
                      if (rentPayer === 'supplier') return 'Supplier will pay';
                      if (rentPayer === 'customer') return 'Customer will pay';
                      if (rentPayer === 'owner') {
                        const rentPaymentAmount = parseFloat(purchaseData.rentPaymentAmount || purchaseData.rent_payment_amount || 0);
                        const rentPaymentType = purchaseData.rentPaymentType || purchaseData.rent_payment_type;
                        if (rentPaymentType === 'immediate' && rentPaymentAmount > 0) {
                          if (Math.abs(rentPaymentAmount - totalVehicleRent) < 0.01 || rentPaymentAmount >= totalVehicleRent) {
                            return '✓ Paid';
                          } else if (rentPaymentAmount > 0 && rentPaymentAmount < totalVehicleRent) {
                            return 'Partial';
                          }
                        }
                        return 'Credit';
                      }
                      return 'N/A';
                    })()}
                  </span>
                </div>
              </div>
            ` : ''}
            <div style="border-top: 2px solid #333; padding-top: 8px; margin-top: 8px;">
              <div style="display: flex; justify-content: space-between; font-size: 18px; font-weight: bold;">
                <span>Total Amount:</span>
                <span>${formatCurrency(purchaseData.totalAmount || 0)}</span>
              </div>
            </div>
          </div>
        </div>

        <!-- Supplier Account Summary -->
        <div style="border-top: 2px solid #ddd; padding-top: 20px; margin-bottom: 30px;">
          <h3 style="font-weight: bold; margin-bottom: 15px; color: #333;">Supplier Account Summary</h3>
          <div style="background-color: #f8f9fa; padding: 15px; border-radius: 5px;">
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 20px;">
              <div>
                <div style="display: flex; justify-content: space-between; margin-bottom: 12px;">
                  <span style="color: #666; font-weight: bold;">Current Balance:</span>
                  <span style="font-weight: bold;">${formatCurrency(Math.abs(currentBalance))} (${balanceType})</span>
                </div>
                <div style="border-top: 1px solid #ddd; padding-top: 12px;">
                  <div style="margin-bottom: 12px;">
                    <div style="display: flex; justify-content: space-between; margin-bottom: 4px;">
                      <span style="color: #666;">Items Amount:</span>
                      <span style="font-weight: bold; color: #2563eb;">+${formatCurrency(itemsTotal)}</span>
                    </div>
                    <div style="display: flex; justify-content: space-between; font-size: 12px;">
                      <span style="color: #888;">Items Payment:</span>
                      <span style="font-weight: bold; color: ${purchaseData.bank_account_id || purchaseData.paymentType === 'immediate' ? '#16a34a' : '#dc2626'};">
                        ${purchaseData.bank_account_id || purchaseData.paymentType === 'immediate' ? '✓ Paid' : 'Credit'}
                      </span>
                    </div>
                  </div>
                  ${rentDeduct > 0 ? `
                    <div style="margin-bottom: 12px;">
                      <div style="display: flex; justify-content: space-between; margin-bottom: 4px;">
                        <span style="color: #666;">Rent (from supplier account):</span>
                        <span style="font-weight: bold; color: #16a34a;">-${formatCurrency(rentDeduct)}</span>
                      </div>
                      <div style="display: flex; justify-content: space-between; font-size: 12px;">
                        <span style="color: #888;">Rent:</span>
                        <span style="font-weight: bold; color: #666;">Deducted from supplier</span>
                      </div>
                    </div>
                  ` : totalVehicleRent > 0 ? `
                    <div style="margin-bottom: 12px;">
                      <div style="display: flex; justify-content: space-between; margin-bottom: 4px; font-size: 12px; color: #888; font-style: italic;">
                        <span>Vehicle Rent:</span>
                        <span>${purchaseData.rentPayer === 'owner' ? 'You pay' : purchaseData.rentPayer === 'customer' || purchaseData.rentPayer === 'supplier' ? 'Written on bill only' : purchaseData.rentPayer === 'pay_from_customer' ? 'From customer account' : purchaseData.rentPayer || 'Not assigned'}</span>
                      </div>
                      <div style="display: flex; justify-content: space-between; font-size: 12px;">
                        <span style="color: #888;">Rent Payment:</span>
                        <span style="font-weight: bold; color: ${
                          purchaseData.rentPayer === 'owner' && (purchaseData.rentPaymentType === 'immediate' || purchaseData.rentPaymentAccountId)
                            ? '#16a34a'
                            : purchaseData.rentPayer === 'owner'
                            ? '#dc2626'
                            : '#666'
                        };">
                          ${purchaseData.rentPayer === 'owner' && (purchaseData.rentPaymentType === 'immediate' || purchaseData.rentPaymentAccountId)
                            ? '✓ You paid'
                            : purchaseData.rentPayer === 'owner'
                            ? 'Credit (You)'
                            : purchaseData.rentPayer === 'pay_from_customer'
                            ? 'From customer account'
                            : purchaseData.rentPayer === 'pay_from_supplier'
                            ? 'From supplier account'
                            : purchaseData.rentPayer
                            ? String(purchaseData.rentPayer)
                            : 'Not assigned'}
                        </span>
                      </div>
                    </div>
                  ` : ''}
                </div>
              </div>
              <div>
                <div style="display: flex; justify-content: space-between; margin-bottom: 10px;">
                  <span style="color: #666; font-weight: bold;">New Balance:</span>
                  <span style="font-size: 18px; font-weight: bold;">${formatCurrency(Math.abs(newBalance))} (${newBalanceType})</span>
                </div>
                <div style="font-size: 12px; color: #888; margin-top: 10px;">
                  ${newBalanceType === 'Payable' 
                    ? 'Amount payable to supplier' 
                    : newBalanceType === 'Receivable'
                    ? 'Amount receivable from supplier'
                    : 'Balance settled'}
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Vehicle Rent Details -->
        ${(purchaseData.vehicleNumber || (purchaseData.unit === 'truck' && purchaseData.trucks && purchaseData.trucks.length > 0)) && totalVehicleRent > 0 ? `
          <div style="border-top: 2px solid #ddd; padding-top: 20px; margin-bottom: 30px;">
            <h3 style="font-weight: bold; margin-bottom: 15px; color: #333;">Vehicle Rent Details</h3>
            <div style="background-color: #eff6ff; padding: 15px; border-radius: 5px; border: 1px solid #bfdbfe;">
              ${purchaseData.unit === 'truck' && purchaseData.trucks && purchaseData.trucks.length > 0 ? `
                <!-- Truck Rent Details Table -->
                <table style="width: 100%; border-collapse: collapse; margin-bottom: 15px;">
                  <thead>
                    <tr style="background-color: #dbeafe;">
                      <th style="padding: 10px; text-align: left; border: 1px solid #bfdbfe; font-weight: bold;">Truck #</th>
                      <th style="padding: 10px; text-align: left; border: 1px solid #bfdbfe; font-weight: bold;">Vehicle Number</th>
                      <th style="padding: 10px; text-align: right; border: 1px solid #bfdbfe; font-weight: bold;">Weight (kg)</th>
                      <th style="padding: 10px; text-align: right; border: 1px solid #bfdbfe; font-weight: bold;">Rent (PKR)</th>
                      <th style="padding: 10px; text-align: right; border: 1px solid #bfdbfe; font-weight: bold;">Item Total (PKR)</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${purchaseData.trucks.map((truck, index) => {
                      const truckWeight = parseFloat(truck.weight) || 0;
                      const truckRent = parseFloat(truck.vehicleRent) || 0;
                      const truckItemTotal = Math.round(truckWeight * (purchaseData.unitPrice || 0));
                      return `
                        <tr>
                          <td style="padding: 10px; border: 1px solid #bfdbfe;">${index + 1}</td>
                          <td style="padding: 10px; border: 1px solid #bfdbfe;">${truck.vehicleNumber || 'N/A'}</td>
                          <td style="padding: 10px; text-align: right; border: 1px solid #bfdbfe;">${truckWeight}</td>
                          <td style="padding: 10px; text-align: right; border: 1px solid #bfdbfe;">${formatCurrency(truckRent)}</td>
                          <td style="padding: 10px; text-align: right; border: 1px solid #bfdbfe; font-weight: bold;">${formatCurrency(truckItemTotal)}</td>
                        </tr>
                      `;
                    }).join('')}
                    <tr style="background-color: #dbeafe; font-weight: bold;">
                      <td colspan="2" style="padding: 10px; border: 1px solid #bfdbfe;">Total</td>
                      <td style="padding: 10px; text-align: right; border: 1px solid #bfdbfe;">${Math.round(totalWeight)}</td>
                      <td style="padding: 10px; text-align: right; border: 1px solid #bfdbfe;">${formatCurrency(totalVehicleRent)}</td>
                      <td style="padding: 10px; text-align: right; border: 1px solid #bfdbfe;">${formatCurrency(itemsTotal)}</td>
                    </tr>
                  </tbody>
                </table>
              ` : `
                <!-- Single Vehicle Rent Details -->
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 20px;">
                  <div>
                    ${purchaseData.vehicleNumber ? `
                      <div style="display: flex; justify-content: space-between; margin-bottom: 10px;">
                        <span style="color: #666;">Vehicle Number:</span>
                        <span style="font-weight: bold;">${purchaseData.vehicleNumber}</span>
                      </div>
                    ` : ''}
                  </div>
                  <div>
                    <div style="display: flex; justify-content: space-between; margin-bottom: 10px;">
                      <span style="color: #666;">Rent Amount:</span>
                      <span style="font-weight: bold; color: #2563eb;">${formatCurrency(totalVehicleRent)}</span>
                    </div>
                  </div>
                </div>
              `}
              <div style="margin-top: 15px; padding-top: 15px; border-top: 1px solid #bfdbfe;">
                <div style="display: flex; justify-content: space-between; margin-bottom: 10px;">
                  <span style="color: #666; font-weight: bold;">Total Vehicle Rent:</span>
                  <span style="font-weight: bold; color: #2563eb; font-size: 16px;">${formatCurrency(totalVehicleRent)}</span>
                </div>
                ${purchaseData.rentPayer ? `
                  <div style="display: flex; justify-content: space-between; margin-bottom: 5px; font-size: 12px; color: #555;">
                    <span>Rent:</span>
                    <span style="font-weight: bold;">${purchaseData.rentPayer === 'owner' ? 'You' : purchaseData.rentPayer === 'pay_from_customer' ? 'Pay from customer account' : purchaseData.rentPayer === 'pay_from_supplier' ? 'Pay from supplier account' : purchaseData.rentPayer.charAt(0).toUpperCase() + purchaseData.rentPayer.slice(1)}</span>
                  </div>
                ` : ''}
                <div style="font-size: 12px; color: #2563eb; margin-top: 10px; font-style: italic;">
                  💡 This amount is separate from supplier payment${purchaseData.rentPayer === 'owner' ? '; you pay from business bank/cash' : purchaseData.rentPayer === 'customer' || purchaseData.rentPayer === 'supplier' ? '; written on bill only' : purchaseData.rentPayer === 'pay_from_customer' ? '; business pays, added to customer balance (they owe us)' : purchaseData.rentPayer === 'pay_from_supplier' ? '; business pays, deducted from supplier balance' : ''}
                </div>
              </div>
            </div>
          </div>
        ` : ''}

        <!-- Terms and Footer -->
        <div style="border-top: 2px solid #ddd; padding-top: 20px; margin-top: 30px;">
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 30px; margin-bottom: 20px;">
            <div>
              <h3 style="font-weight: bold; margin-bottom: 10px; color: #333;">Terms & Conditions:</h3>
              <ul style="list-style: none; padding: 0; margin: 0; font-size: 14px; color: #666;">
                <li style="margin-bottom: 5px;">• Payment due within 30 days</li>
                <li style="margin-bottom: 5px;">• Goods received in good condition</li>
                <li style="margin-bottom: 5px;">• No returns accepted for scrap items</li>
                <li style="margin-bottom: 5px;">• Prices subject to market fluctuations</li>
              </ul>
            </div>
            <div style="text-align: right;">
              <div style="border: 2px solid #ddd; padding: 15px; border-radius: 5px; display: inline-block;">
                <p style="font-size: 14px; color: #666; margin-bottom: 10px;">Authorized Signature</p>
                <div style="border-top: 2px solid #999; width: 120px; margin: 0 auto;"></div>
                <p style="font-size: 12px; color: #888; margin-top: 10px;">Company Stamp</p>
              </div>
            </div>
          </div>
          <div style="text-align: center; padding-top: 20px; border-top: 1px solid #ddd; color: #888; font-size: 14px;">
            <p style="margin: 5px 0;">Thank you for your business!</p>
            <p style="margin: 5px 0;">This is a computer generated bill</p>
          </div>
        </div>
      </div>
      
      <div class="no-print" style="margin-top: 30px; text-align: center; padding: 20px;">
        <button onclick="window.print()" style="padding: 10px 20px; font-size: 16px; background: #007bff; color: white; border: none; border-radius: 5px; cursor: pointer;">Print</button>
        <button onclick="window.close()" style="padding: 10px 20px; font-size: 16px; background: #6c757d; color: white; border: none; border-radius: 5px; cursor: pointer; margin-left: 10px;">Close</button>
      </div>
    `;

    // Print using the utility function
    // Pass null for companyInfo since we've already included it in billHtml
    await printData(`Purchase Bill #${purchaseData.referenceNo || purchaseData.reference_no || purchaseData.id || 'NEW'}`, billHtml, null);

    if (confirmDialog) {
      confirmDialog.confirmAction({
        title: 'Print Successful',
        message: 'Purchase bill has been sent to printer successfully.',
        type: 'success',
        confirmText: 'OK',
        onConfirm: () => {}
      });
    }
  } catch (error) {
    console.error('Error printing purchase bill:', error);
    if (confirmDialog) {
      confirmDialog.confirmAction({
        title: 'Print Error',
        message: 'Failed to print purchase bill. Please try again.',
        type: 'danger',
        confirmText: 'OK',
        onConfirm: () => {}
      });
    }
  }
};

export default printPurchaseBill;
