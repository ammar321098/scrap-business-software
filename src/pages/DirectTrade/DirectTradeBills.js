import { formatCurrency } from '../../utils/currency';
import { printData } from '../../components/ActionButtons';
import { printPurchaseBill } from '../Purchases/PurchaseBill';

/**
 * Print supplier bill (purchase side) for a direct trade.
 * Uses the same PurchaseBill as regular purchases.
 */
export const printSupplierBill = async (trade, companySettings, supplierAccounts, confirmDialog) => {
  if (!trade || !trade.purchase) return;
  await printPurchaseBill(trade.purchase, companySettings, supplierAccounts, confirmDialog);
};

/**
 * Print customer bill (sale side) for a direct trade.
 * Builds a standalone SALE BILL HTML and prints.
 */
export const printCustomerBill = async (sale, companySettings, confirmDialog) => {
  if (!sale) return;

  try {
    let companyDetails = companySettings;
    if (!companyDetails && window.electronAPI?.storageGetCompanySettings) {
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
    }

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

    const itemsTotal = parseFloat(sale.items_total ?? sale.itemsTotal) || 0;
    const vehicleRent = parseFloat(sale.vehicle_rent_total ?? sale.vehicleRent ?? sale.vehicle_rent) || 0;
    const totalAmount = parseFloat(sale.total_amount ?? sale.totalAmount) || 0;
    const paidAmount = parseFloat(sale.paid_amount ?? sale.paidAmount) || 0;
    const balanceAmount = totalAmount - paidAmount;
    const trucks = sale.trucks || [];
    const hasTrucks = trucks.length > 0;
    const unitPrice = parseFloat(sale.unit_price ?? sale.unitPrice) || 0;
    const weight = parseFloat(sale.quantity ?? sale.weight) || 0;
    const itemName = (sale.item_name ?? sale.itemName) || 'N/A';

    const tableRows = hasTrucks
      ? trucks.map((truck, i) => {
          const w = parseFloat(truck.weight) || 0;
          const rent = parseFloat(truck.vehicleRent ?? truck.vehicle_rent) || 0;
          const rowTotal = Math.round(w * unitPrice);
          return `
            <tr>
              <td style="padding: 12px; border: 1px solid #ddd;">${i === 0 ? itemName : ''}</td>
              <td style="padding: 12px; text-align: center; border: 1px solid #ddd;">${i + 1}</td>
              <td style="padding: 12px; text-align: right; border: 1px solid #ddd;">${Math.round(w)}</td>
              <td style="padding: 12px; text-align: right; border: 1px solid #ddd;">${formatCurrency(rent)}</td>
              <td style="padding: 12px; text-align: right; border: 1px solid #ddd;">${formatCurrency(unitPrice)}/kg</td>
              <td style="padding: 12px; text-align: right; border: 1px solid #ddd; font-weight: bold;">${formatCurrency(rowTotal)}</td>
            </tr>
          `;
        }).join('')
      : `
        <tr>
          <td style="padding: 12px; border: 1px solid #ddd;">${itemName}</td>
          <td style="padding: 12px; text-align: right; border: 1px solid #ddd;">${Math.round(weight)}</td>
          <td style="padding: 12px; text-align: right; border: 1px solid #ddd;">${formatCurrency(unitPrice)}/kg</td>
          <td style="padding: 12px; text-align: right; border: 1px solid #ddd; font-weight: bold;">${formatCurrency(itemsTotal)}</td>
        </tr>
      `;

    const tableHeaders = hasTrucks
      ? `
        <th style="padding: 12px; text-align: left; border: 1px solid #ddd; font-weight: bold;">Item Description</th>
        <th style="padding: 12px; text-align: center; border: 1px solid #ddd; font-weight: bold;">Truck #</th>
        <th style="padding: 12px; text-align: right; border: 1px solid #ddd; font-weight: bold;">Weight (kg)</th>
        <th style="padding: 12px; text-align: right; border: 1px solid #ddd; font-weight: bold;">Rent (PKR)</th>
        <th style="padding: 12px; text-align: right; border: 1px solid #ddd; font-weight: bold;">Unit Price (PKR/kg)</th>
        <th style="padding: 12px; text-align: right; border: 1px solid #ddd; font-weight: bold;">Item Total (PKR)</th>
      `
      : `
        <th style="padding: 12px; text-align: left; border: 1px solid #ddd; font-weight: bold;">Item Description</th>
        <th style="padding: 12px; text-align: right; border: 1px solid #ddd; font-weight: bold;">Weight (kg)</th>
        <th style="padding: 12px; text-align: right; border: 1px solid #ddd; font-weight: bold;">Unit Price (PKR/kg)</th>
        <th style="padding: 12px; text-align: right; border: 1px solid #ddd; font-weight: bold;">Item Total (PKR)</th>
      `;

    const billHtml = `
      <div style="max-width: 800px; margin: 0 auto; padding: 20px; font-family: Arial, sans-serif; color: #000; background: white;">
        ${companyHeaderHtml}
        <div style="text-align: center; border-bottom: 2px solid #333; padding-bottom: 20px; margin-bottom: 30px;">
          <h1 style="font-size: 28px; margin: 0; color: #333;">SALE BILL</h1>
          <p style="margin: 5px 0; color: #666;">Direct Trade – Customer</p>
          <p style="margin: 5px 0; color: #666;">Ref: ${sale.reference_no ?? sale.referenceNo ?? sale.id ?? 'N/A'}</p>
          <p style="margin: 5px 0; color: #666;">Date: ${new Date(sale.date).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}</p>
        </div>

        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 30px; margin-bottom: 30px;">
          <div>
            <h3 style="font-weight: bold; margin-bottom: 10px; color: #333;">Bill To:</h3>
            <p style="margin: 5px 0; color: #555;">${sale.customer_name ?? sale.customerName ?? 'N/A'}</p>
            ${(sale.shippingAddress ?? sale.shipping_address) ? `<p style="margin: 5px 0; color: #666; font-size: 14px;">📍 ${sale.shippingAddress ?? sale.shipping_address}</p>` : ''}
            <p style="margin: 5px 0; color: #777; font-size: 14px;">Customer ID: ${sale.customer_id ?? sale.customerId ?? 'N/A'}</p>
          </div>
          <div style="text-align: right;">
            <h3 style="font-weight: bold; margin-bottom: 10px; color: #333;">Bill Details:</h3>
            <p style="margin: 5px 0; color: #555;">Bill #: ${sale.id ?? 'N/A'}</p>
            <p style="margin: 5px 0; color: #555;">Date: ${new Date(sale.date).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}</p>
          </div>
        </div>

        <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px; border: 1px solid #ddd;">
          <thead>
            <tr style="background-color: #f8f9fa;">${tableHeaders}</tr>
          </thead>
          <tbody>${tableRows}</tbody>
        </table>

        <div style="display: flex; justify-content: flex-end; margin-bottom: 30px;">
          <div style="width: 320px;">
            <div style="display: flex; justify-content: space-between; margin-bottom: 8px;">
              <span style="color: #666;">Items Total:</span>
              <span style="font-weight: bold;">${formatCurrency(itemsTotal)}</span>
            </div>
            ${vehicleRent > 0 ? `
              <div style="display: flex; justify-content: space-between; margin-bottom: 8px;">
                <span style="color: #666;">Vehicle Rent:</span>
                <span style="font-weight: bold;">${formatCurrency(vehicleRent)}</span>
              </div>
            ` : ''}
            <div style="display: flex; justify-content: space-between; font-size: 18px; font-weight: bold; padding-top: 10px; border-top: 2px solid #333;">
              <span>Total Amount:</span>
              <span>${formatCurrency(totalAmount)}</span>
            </div>
            ${paidAmount > 0 ? `
              <div style="display: flex; justify-content: space-between; margin-top: 8px; color: #16a34a;">
                <span>Amount Received:</span>
                <span style="font-weight: bold;">${formatCurrency(paidAmount)}</span>
              </div>
            ` : ''}
            ${balanceAmount > 0 ? `
              <div style="display: flex; justify-content: space-between; margin-top: 4px; color: #dc2626;">
                <span>Balance:</span>
                <span style="font-weight: bold;">${formatCurrency(balanceAmount)}</span>
              </div>
            ` : ''}
          </div>
        </div>

        ${sale.notes ? `
          <div style="margin-top: 20px; padding: 10px; background: #f8f9fa; border-radius: 6px;">
            <strong>Notes:</strong> ${sale.notes}
          </div>
        ` : ''}

        <div style="text-align: center; margin-top: 40px; color: #666;">Thank you for your business!</div>

        <div class="no-print" style="margin-top: 30px; text-align: center; padding: 20px;">
          <button onclick="window.print()" style="padding: 10px 20px; font-size: 16px; background: #007bff; color: white; border: none; border-radius: 5px; cursor: pointer;">Print</button>
          <button onclick="window.close()" style="padding: 10px 20px; font-size: 16px; background: #6c757d; color: white; border: none; border-radius: 5px; cursor: pointer; margin-left: 10px;">Close</button>
        </div>
      </div>
    `;

    await printData(`Sale Bill #${sale.reference_no ?? sale.referenceNo ?? sale.id ?? 'DT'}`, billHtml, null);

    if (confirmDialog) {
      confirmDialog.confirmAction({
        title: 'Print Successful',
        message: 'Customer bill has been sent to printer successfully.',
        type: 'success',
        confirmText: 'OK',
        onConfirm: () => {}
      });
    }
  } catch (error) {
    console.error('Error printing customer bill:', error);
    if (confirmDialog) {
      confirmDialog.confirmAction({
        title: 'Print Error',
        message: 'Failed to print customer bill. Please try again.',
        type: 'danger',
        confirmText: 'OK',
        onConfirm: () => {}
      });
    }
  }
};

export default { printSupplierBill, printCustomerBill };
