import React from 'react';
import PrintModule, { PrintTable, PrintSummary, PrintSection } from './PrintModule';

// Example 1: Simple Customer List Print
export const CustomerListPrint = ({ customers }) => {
  const tableData = customers.map(customer => [
    customer.id,
    customer.name,
    customer.phone,
    customer.type,
    customer.address || 'N/A',
    `PKR ${customer.current_balance ? customer.current_balance.toFixed(2) : '0'}`,
    new Date(customer.created_at).toLocaleDateString()
  ]);

  return (
    <PrintModule
      title="Customer List Report"
      subtitle="Complete customer database"
      companyInfo={{
        name: "ABC Scrap Company",
        address: "123 Industrial Area, Karachi",
        phone: "+92 21 1234567",
        email: "info@abcscrap.com"
      }}
    >
      <PrintSection title="Customer Summary">
        <PrintSummary
          items={[
            { label: "Total Customers", value: customers.length },
            { label: "Payable Customers", value: customers.filter(c => c.type === 'payable').length },
            { label: "Receivable Customers", value: customers.filter(c => c.type === 'receivable').length },
            { label: "Total Balance", value: `PKR ${customers.reduce((sum, c) => sum + (c.current_balance || 0), 0).toFixed(2)}` }
          ]}
        />
      </PrintSection>

      <PrintSection title="Customer Details">
        <PrintTable
          headers={["ID", "Name", "Phone", "Type", "Address", "Balance", "Created Date"]}
          data={tableData}
        />
      </PrintSection>
    </PrintModule>
  );
};

// Example 2: Purchase Bill Print
export const PurchaseBillPrint = ({ purchase }) => {
  const billItems = [
    [purchase.itemName, purchase.weight, purchase.unitPrice, purchase.totalAmount]
  ];

  return (
    <PrintModule
      title="Purchase Bill"
      subtitle={`Bill #${purchase.id}`}
      orientation="portrait"
      customStyles={{ maxWidth: '800px', margin: '0 auto' }}
    >
      <div className="grid grid-cols-2 gap-8 mb-6">
        <div>
          <h4 className="font-semibold mb-2">Supplier Information</h4>
          <div className="text-sm">
            <div><strong>Name:</strong> {purchase.supplier}</div>
            <div><strong>Date:</strong> {new Date(purchase.date).toLocaleDateString()}</div>
          </div>
        </div>
        <div>
          <h4 className="font-semibold mb-2">Vehicle Information</h4>
          <div className="text-sm">
            <div><strong>Number:</strong> {purchase.vehicleNumber}</div>
            <div><strong>Rent:</strong> PKR {purchase.vehicleRent}</div>
          </div>
        </div>
      </div>

      <PrintSection title="Purchase Items">
        <PrintTable
          headers={["Item Name", "Weight (kg)", "Unit Price", "Total Amount"]}
          data={billItems}
        />
      </PrintSection>

      <div className="mt-6 text-right">
        <div className="text-lg">
          <strong>Total Amount: PKR {purchase.totalAmount}</strong>
        </div>
        <div className="text-sm text-gray-600 mt-2">
          Vehicle Rent: PKR {purchase.vehicleRent}
        </div>
        <div className="text-lg font-bold mt-2">
          <strong>Grand Total: PKR {purchase.totalAmount + purchase.vehicleRent}</strong>
        </div>
      </div>
    </PrintModule>
  );
};

// Example 3: Inventory Report Print
export const InventoryReportPrint = ({ items, categories }) => {
  const tableData = items.map(item => [
    item.name,
    categories.find(c => c.id === item.category_id)?.name || 'Uncategorized',
    item.stock_quantity,
    item.unit,
    `PKR ${item.unit_price}`,
    `PKR ${(item.stock_quantity * item.unit_price).toFixed(2)}`
  ]);

  return (
    <PrintModule
      title="Inventory Stock Report"
      subtitle="Current stock levels and values"
      orientation="landscape"
    >
      <PrintSection title="Stock Summary">
        <PrintSummary
          items={[
            { label: "Total Items", value: items.length },
            { label: "Total Stock Value", value: `PKR ${items.reduce((sum, item) => sum + (item.stock_quantity * item.unit_price), 0).toFixed(2)}` },
            { label: "Categories", value: categories.length },
            { label: "Low Stock Items", value: items.filter(item => item.stock_quantity <= item.min_stock_level).length }
          ]}
        />
      </PrintSection>

      <PrintSection title="Stock Details">
        <PrintTable
          headers={["Item Name", "Category", "Stock Quantity", "Unit", "Unit Price", "Total Value"]}
          data={tableData}
        />
      </PrintSection>
    </PrintModule>
  );
};

// Example 4: Sales Report Print
export const SalesReportPrint = ({ sales, dateRange }) => {
  const tableData = sales.map(sale => [
    sale.id,
    sale.customer_name,
    sale.item_name,
    sale.quantity,
    sale.unit_price,
    sale.total_amount,
    new Date(sale.date).toLocaleDateString()
  ]);

  const totalSales = sales.reduce((sum, sale) => sum + sale.total_amount, 0);

  return (
    <PrintModule
      title="Sales Report"
      subtitle={`Period: ${dateRange.start} to ${dateRange.end}`}
    >
      <PrintSection title="Sales Summary">
        <PrintSummary
          items={[
            { label: "Total Sales", value: sales.length },
            { label: "Total Revenue", value: `PKR ${totalSales.toFixed(2)}` },
            { label: "Average Sale Value", value: `PKR ${(totalSales / sales.length).toFixed(2)}` },
            { label: "Date Range", value: `${dateRange.start} to ${dateRange.end}` }
          ]}
        />
      </PrintSection>

      <PrintSection title="Sales Details">
        <PrintTable
          headers={["Sale ID", "Customer", "Item", "Quantity", "Unit Price", "Total", "Date"]}
          data={tableData}
        />
      </PrintSection>
    </PrintModule>
  );
};

// Example 5: Employee Payroll Print
export const EmployeePayrollPrint = ({ employees, month, year }) => {
  const tableData = employees.map(emp => [
    emp.name,
    emp.position,
    emp.salary,
    emp.attendance_days,
    emp.overtime_hours,
    emp.total_pay
  ]);

  return (
    <PrintModule
      title="Employee Payroll Report"
      subtitle={`${month} ${year}`}
    >
      <PrintSection title="Payroll Summary">
        <PrintSummary
          items={[
            { label: "Total Employees", value: employees.length },
            { label: "Total Payroll", value: `PKR ${employees.reduce((sum, emp) => sum + emp.total_pay, 0).toFixed(2)}` },
            { label: "Month", value: month },
            { label: "Year", value: year }
          ]}
        />
      </PrintSection>

      <PrintSection title="Employee Details">
        <PrintTable
          headers={["Name", "Position", "Base Salary", "Days Worked", "Overtime Hours", "Total Pay"]}
          data={tableData}
        />
      </PrintSection>
    </PrintModule>
  );
};

export default PrintModule;
