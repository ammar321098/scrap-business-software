import React, { useState, useEffect } from 'react';
import { formatCurrency } from '../utils/currency';
import withConfirmDialog from '../components/withConfirmDialog';
import { 
  CreditCardIcon, 
  ArrowUpIcon, 
  ArrowDownIcon,
  PlusIcon,
  ClockIcon,
  CurrencyDollarIcon
} from '@heroicons/react/24/outline';

// Import the individual transaction components
import Payables from './Transactions/Payables';
import Receivables from './Transactions/Receivables';
import SalaryPayments from './Transactions/SalaryPayments';
import TransactionHistoryTab from './Transactions/TransactionHistoryTab';
import ManualTransactions from './Transactions/ManualTransactions';
import Expenses from './Transactions/Expenses';

const TransactionCenter = ({ confirmDialog }) => {
  const [activeTab, setActiveTab] = useState('payables');
  const [payables, setPayables] = useState([]);
  const [receivables, setReceivables] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showTransactionDetails, setShowTransactionDetails] = useState(false);
  const [selectedStakeholder, setSelectedStakeholder] = useState(null);
  const [stakeholderTransactions, setStakeholderTransactions] = useState([]);
  const [stakeholderBills, setStakeholderBills] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [bankAccounts, setBankAccounts] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [salaryIncrements, setSalaryIncrements] = useState([]);

  // Calculate salary payments count (employees with salary or any balance)
  // This matches the filter logic in SalaryPayments component
  const getSalaryPaymentsCount = () => {
    if (!employees || employees.length === 0) return 0;
    return employees.filter(emp => 
      (emp.salary && emp.salary > 0) || 
      (emp.current_balance !== undefined && emp.current_balance !== 0) ||
      (emp.accumulated_salary && emp.accumulated_salary > 0)
    ).length;
  };

  // Count total records in payables
  const getPayablesCount = () => {
    return payables ? payables.length : 0;
  };

  // Count unique accounts (payers/receivers) in receivables
  const getReceivablesCount = () => {
    if (!receivables || receivables.length === 0) return 0;
    const uniqueAccounts = new Set();
    receivables.forEach(item => {
      if (item.account_id) {
        uniqueAccounts.add(`${item.account_type}-${item.account_id}`);
      }
    });
    return uniqueAccounts.size;
  };

  const tabs = [
    { id: 'payables', name: 'Payables', icon: ArrowUpIcon, color: 'red', description: 'We are payer, they are receiver' },
    { id: 'receivables', name: 'Receivables', icon: ArrowDownIcon, color: 'green', description: 'They are payer, we are receiver' },
    { id: 'salary', name: 'Salary Payments', icon: CreditCardIcon, color: 'orange', description: 'Pay employee salaries' },
    { id: 'expenses', name: 'Expenses', icon: CurrencyDollarIcon, color: 'purple', description: 'Pay and manage expenses' },
    { id: 'transactions', name: 'Transaction History', icon: ClockIcon, color: 'blue', description: 'All transaction records' },
    { id: 'manual', name: 'Manual Transactions', icon: PlusIcon, color: 'purple', description: 'Create manual transactions' }
  ];

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      
      let payablesReceivables = { payables: [], receivables: [] };
      let transactionsData = [];
      let customersData = [];
      let suppliersData = [];
      
      try {
        payablesReceivables = await window.electronAPI?.getPayablesReceivables?.() || { payables: [], receivables: [] };
      } catch (error) {
        console.error('Error loading payables/receivables:', error);
      }
      
      try {
        transactionsData = await window.electronAPI?.getTransactions?.() || [];
      } catch (error) {
        console.error('Error loading transactions:', error);
      }
      
      try {
        customersData = await window.electronAPI?.getCustomers?.() || [];
      } catch (error) {
        console.error('Error loading customers:', error);
      }
      
      try {
        suppliersData = await window.electronAPI?.getSuppliers?.() || [];
      } catch (error) {
        console.error('Error loading suppliers:', error);
      }
      
      let vehiclesData = [];
      let employeesData = [];
      try {
        vehiclesData = await window.electronAPI?.getVehicles?.() || [];
        employeesData = await window.electronAPI?.getEmployees?.() || [];
      } catch (error) {
        console.error('Error loading vehicles/employees:', error);
      }
      
      let bankAccountsData = [];
      try {
        bankAccountsData = await window.electronAPI?.getBankAccounts?.() || [];
      } catch (error) {
        console.error('Error loading bank accounts:', error);
      }
      
      let expensesData = [];
      try {
        expensesData = await window.electronAPI?.storageGetAll?.('expenses') || [];
        // Filter out vehicle rent expenses - they should be handled as payables or transactions
        expensesData = expensesData.filter(expense => {
          const isVehicleRent = expense.category === 'Vehicle Rent' || 
                               expense.description?.toLowerCase().includes('vehicle rent') ||
                               expense.notes?.toLowerCase().includes('vehicle rent');
          return !isVehicleRent;
        });
      } catch (error) {
        console.error('Error loading expenses:', error);
      }
      
      let salaryIncrementsData = [];
      try {
        // Check if the API method exists before calling
        if (window.electronAPI && typeof window.electronAPI.getSalaryIncrements === 'function') {
          salaryIncrementsData = await window.electronAPI.getSalaryIncrements() || [];
        }
      } catch (error) {
        console.error('Error loading salary increments:', error);
      }
      
      // Filter out employees from payables and receivables - they are handled in Salary Payments tab
      const filteredPayables = (payablesReceivables.payables || []).filter(
        item => item.account_type !== 'employee'
      );
      const filteredReceivables = (payablesReceivables.receivables || []).filter(
        item => item.account_type !== 'employee'
      );
      
      
      setPayables(filteredPayables);
      setReceivables(filteredReceivables);
      setTransactions(transactionsData);
      setCustomers(customersData);
      setSuppliers(suppliersData);
      setVehicles(vehiclesData);
      setEmployees(employeesData);
      setBankAccounts(bankAccountsData);
      setExpenses(expensesData);
      setSalaryIncrements(salaryIncrementsData);
      
    } catch (error) {
      console.error('Error loading data:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadStakeholderDetails = async (stakeholder) => {
    try {
      // Ensure we have the correct balance field and account name
      const initialBalance = stakeholder.balance_amount !== undefined ? stakeholder.balance_amount : 
                            (stakeholder.balance !== undefined ? stakeholder.balance : 0);
      
      // Ensure account_name is set - get from account if not present
      let accountName = stakeholder.account_name || stakeholder.name || '';
      if (!accountName && stakeholder.account_id) {
        try {
          if (stakeholder.account_type === 'supplier') {
            const account = await window.electronAPI?.getSupplier?.(stakeholder.account_id);
            accountName = account?.name || accountName;
          } else if (stakeholder.account_type === 'customer') {
            const account = await window.electronAPI?.getCustomer?.(stakeholder.account_id);
            accountName = account?.name || accountName;
          } else if (stakeholder.account_type === 'vehicle') {
            const account = await window.electronAPI?.getVehicle?.(stakeholder.account_id);
            accountName = account?.name || account?.plate_number || account?.plateNumber || accountName;
          } else if (stakeholder.account_type === 'employee') {
            const account = await window.electronAPI?.getEmployee?.(stakeholder.account_id);
            accountName = account?.name || accountName;
          }
        } catch (error) {
          console.error('Error fetching account name:', error);
        }
      }
      
      // Don't set selectedStakeholder here - wait until we have the full calculated balance
      // This prevents showing 0 balance before the full calculation is complete
      
      const stakeholderTransactions = transactions.filter(transaction => {
        if (stakeholder.account_type === 'supplier') {
          return transaction.to_account_type === 'supplier' && transaction.to_account_id == stakeholder.account_id ||
                 transaction.from_account_type === 'supplier' && transaction.from_account_id == stakeholder.account_id;
        } else if (stakeholder.account_type === 'customer') {
          return transaction.to_account_type === 'customer' && transaction.to_account_id == stakeholder.account_id ||
                 transaction.from_account_type === 'customer' && transaction.from_account_id == stakeholder.account_id;
        } else if (stakeholder.account_type === 'vehicle') {
          return transaction.to_account_type === 'vehicle' && transaction.to_account_id == stakeholder.account_id ||
                 transaction.from_account_type === 'vehicle' && transaction.from_account_id == stakeholder.account_id;
        } else if (stakeholder.account_type === 'employee') {
          return transaction.to_account_type === 'employee' && transaction.to_account_id == stakeholder.account_id ||
                 transaction.from_account_type === 'employee' && transaction.from_account_id == stakeholder.account_id;
        }
        return false;
      });

      let stakeholderBills = [];
      if (stakeholder.account_type === 'supplier') {
        const purchases = await window.electronAPI?.getPurchases?.() || [];
        stakeholderBills = purchases.filter(purchase => purchase.supplierId == stakeholder.account_id);
      } else if (stakeholder.account_type === 'customer') {
        const sales = await window.electronAPI?.getSales?.() || [];
        stakeholderBills = sales.filter(sale => sale.customerId == stakeholder.account_id);
      } else if (stakeholder.account_type === 'vehicle') {
        // For vehicles, load vehicle rent from payables/receivables
        const payablesReceivables = await window.electronAPI?.getPayablesReceivables?.() || { payables: [], receivables: [] };
        const allPRs = [...(payablesReceivables.payables || []), ...(payablesReceivables.receivables || [])];
        
        // Get vehicle info
        const vehicle = vehicles.find(v => v.id == stakeholder.account_id);
        
        // Filter vehicle rent payables/receivables for this vehicle
        // Try multiple matching strategies since vehicle ID might be stored differently
        const vehiclePRs = allPRs.filter(pr => {
          // Match by account_id
          if (pr.account_type === 'vehicle' && pr.account_id == stakeholder.account_id) {
            return true;
          }
          // Also try matching by vehicle name/plate number if account_id doesn't match
          if (pr.account_type === 'vehicle' && vehicle) {
            const prDescription = (pr.description || pr.notes || '').toLowerCase();
            const vehiclePlate = (vehicle.plate_number || vehicle.plateNumber || vehicle.name || '').toLowerCase();
            if (vehiclePlate && prDescription.includes(vehiclePlate)) {
              return true;
            }
          }
          return false;
        });
        
        // Convert vehicle rent PRs to bills format
        stakeholderBills = vehiclePRs.map(pr => {
          // Try to get vehicle and driver info from transactions or description/notes
          const relatedTransaction = transactions.find(t => t.id === pr.transaction_id || t.type === 'vehicle_rent');
          const description = pr.description || pr.notes || '';
          
          // Extract vehicle number and driver from description
          // Format: "Vehicle rent for DRD8746 - Driver: John Doe"
          let vehicleNumber = '';
          let driverName = '';
          let rentPayer = 'owner';
          
          // Extract from description (format: "Vehicle rent for DRD8746 - Driver: John Doe")
          if (description) {
            const vehicleMatch = description.match(/vehicle rent for\s+([A-Z0-9-]+)/i);
            const driverMatch = description.match(/driver[:\s]+([A-Za-z\s]+)/i);
            if (vehicleMatch) vehicleNumber = vehicleMatch[1].trim();
            if (driverMatch) driverName = driverMatch[1].trim();
          }
          
          // Try to extract from notes if description didn't have it
          if (!vehicleNumber && pr.notes) {
            const vehicleMatch = pr.notes.match(/vehicle[:\s]+([A-Z0-9-]+)/i);
            if (vehicleMatch) vehicleNumber = vehicleMatch[1].trim();
          }
          
          // Get from related transaction if available
          if (relatedTransaction) {
            vehicleNumber = vehicleNumber || relatedTransaction.vehicleNumber || relatedTransaction.vehicle_number || '';
            driverName = driverName || relatedTransaction.driverName || relatedTransaction.driver_name || '';
            rentPayer = relatedTransaction.rentPayer || relatedTransaction.rent_payer || 'owner';
          }
          
          // Fallback to vehicle info or stakeholder account name
          vehicleNumber = vehicleNumber || vehicle?.plate_number || vehicle?.plateNumber || stakeholder.account_name || 'N/A';
          driverName = driverName || vehicle?.driver_name || vehicle?.driverName || 'N/A';
          
          return {
            id: pr.id,
            date: pr.created_at || pr.updated_at || new Date().toISOString(),
            itemName: 'Vehicle Rent',
            weight: 0,
            unitPrice: 0,
            vehicleRent: pr.original_amount || pr.balance_amount || 0,
            totalAmount: pr.original_amount || pr.balance_amount || 0,
            vehicleNumber: vehicleNumber,
            driverName: driverName,
            rentPayer: rentPayer,
            notes: pr.description || pr.notes || ''
          };
        });
        
        // If no payables/receivables found but vehicle has balance, create a synthetic bill from vehicle balance
        // This handles cases where vehicle rent was added but payable entry wasn't created
        if (stakeholderBills.length === 0 && vehicle && (vehicle.current_balance || 0) > 0) {
          stakeholderBills = [{
            id: `vehicle-${vehicle.id}`,
            date: vehicle.created_at || vehicle.updated_at || new Date().toISOString(),
            itemName: 'Vehicle Rent',
            weight: 0,
            unitPrice: 0,
            vehicleRent: vehicle.current_balance || 0,
            totalAmount: vehicle.current_balance || 0,
            vehicleNumber: vehicle.plate_number || vehicle.plateNumber || vehicle.name || 'N/A',
            driverName: vehicle.driver_name || vehicle.driverName || 'N/A',
            rentPayer: 'owner',
            notes: 'Vehicle rent balance (payable entry may not exist)'
          }];
        }
      }

      // Handle employee bills - salary payments
      if (stakeholder.account_type === 'employee') {
        // CRITICAL FIX: For employees, bills are salary payments (transactions)
        // Find all salary payment transactions - check both is_salary_payment flag and account matching
        stakeholderBills = stakeholderTransactions
          .filter(t => {
            // Check if it's a salary payment transaction
            const isSalaryPayment = t.is_salary_payment === true || 
                                   (t.type === 'payment' && 
                                    (t.to_account_type === 'employee' && t.to_account_id == stakeholder.account_id) ||
                                    (t.from_account_type === 'employee' && t.from_account_id == stakeholder.account_id));
            
            // Also check description for salary keywords
            const hasSalaryDescription = t.description && 
                                         (t.description.toLowerCase().includes('salary') || 
                                          t.description.toLowerCase().includes('payment to'));
            
            return isSalaryPayment || hasSalaryDescription;
          })
          .map(t => ({
            id: t.id,
            date: t.date || t.created_at,
            itemName: 'Salary Payment',
            weight: 0,
            unitPrice: 0,
            totalAmount: parseFloat(t.amount || t.total_amount || 0),
            notes: t.description || t.notes || '',
            payment_method: t.payment_method,
            bank_account_id: t.bank_account_id,
            from_account_type: t.from_account_type,
            from_account_id: t.from_account_id
          }));
      }
      
      // Calculate opening balance - prioritize OPEN-BAL- entries from payables_receivables first
      // This is the authoritative source for opening balances, especially for customers/suppliers
      let openingBalance = 0;
      
      // CRITICAL FIX: Check payables_receivables table FIRST for OPEN-BAL- entries
      // This is the authoritative source for opening balances, especially for customers/suppliers with payable/receivable opening balances
      const payablesReceivables = await window.electronAPI?.getPayablesReceivables?.() || { payables: [], receivables: [] };
      const allPRs = [...(payablesReceivables.payables || []), ...(payablesReceivables.receivables || [])];
      const openingBalanceEntry = allPRs.find(pr => 
        pr.account_type === stakeholder.account_type &&
        pr.account_id == stakeholder.account_id &&
        pr.invoice_number && 
        pr.invoice_number.startsWith('OPEN-BAL-')
      );
      
      if (openingBalanceEntry) {
        // OPEN-BAL entry found - this is the authoritative source
        openingBalance = parseFloat(openingBalanceEntry.original_amount || openingBalanceEntry.balance_amount || 0);
      } else {
        // No OPEN-BAL entry found, fall back to account's opening_balance field
        // CRITICAL FIX: Fetch account data directly from database instead of relying on arrays
        if (stakeholder.account_type === 'supplier') {
          try {
            const account = await window.electronAPI?.getSupplier?.(stakeholder.account_id);
            openingBalance = account ? (parseFloat(account.opening_balance) || 0) : 0;
          } catch (error) {
            console.error('Error fetching supplier for opening balance:', error);
            // Fallback to array lookup
            const account = suppliers.find(s => s.id == stakeholder.account_id);
            openingBalance = account?.opening_balance || 0;
          }
        } else if (stakeholder.account_type === 'customer') {
          try {
            const account = await window.electronAPI?.getCustomer?.(stakeholder.account_id);
            openingBalance = account ? (parseFloat(account.opening_balance) || 0) : 0;
          } catch (error) {
            console.error('Error fetching customer for opening balance:', error);
            // Fallback to array lookup
            const account = customers.find(c => c.id == stakeholder.account_id);
            openingBalance = account?.opening_balance || 0;
          }
        } else if (stakeholder.account_type === 'vehicle') {
          try {
            const account = await window.electronAPI?.getVehicle?.(stakeholder.account_id);
            openingBalance = account ? (parseFloat(account.opening_balance) || 0) : 0;
          } catch (error) {
            console.error('Error fetching vehicle for opening balance:', error);
            // Fallback to array lookup
            const account = vehicles.find(v => v.id == stakeholder.account_id);
            openingBalance = account?.opening_balance || 0;
          }
        } else if (stakeholder.account_type === 'employee') {
          try {
            const account = await window.electronAPI?.getEmployee?.(stakeholder.account_id);
            openingBalance = account ? (parseFloat(account.opening_balance) || 0) : 0;
          } catch (error) {
            console.error('Error fetching employee for opening balance:', error);
            // Fallback to array lookup
            const account = employees.find(e => e.id == stakeholder.account_id);
            openingBalance = account?.opening_balance || 0;
          }
        }
      }

      // Calculate bills totals (sales/purchases)
      const itemBills = stakeholderBills.filter(bill => 
        bill.itemName && 
        bill.itemName.toLowerCase() !== 'vehicle rent' && 
        (parseFloat(bill.weight || 0) > 0 || parseFloat(bill.unitPrice || 0) > 0)
      );
      const rentBills = stakeholderBills.filter(bill => 
        bill.itemName && bill.itemName.toLowerCase() === 'vehicle rent' ||
        (parseFloat(bill.weight || 0) === 0 && parseFloat(bill.unitPrice || 0) === 0 && parseFloat(bill.vehicleRent || 0) > 0)
      );
      
      const itemBillsTotal = itemBills.reduce((sum, bill) => {
        const itemAmount = (parseFloat(bill.weight || 0) * parseFloat(bill.unitPrice || 0));
        return sum + itemAmount;
      }, 0);
      const rentBillsTotal = rentBills.reduce((sum, bill) => sum + parseFloat(bill.vehicleRent || bill.totalAmount || 0), 0);
      const itemBillsRentTotal = itemBills.reduce((sum, bill) => sum + parseFloat(bill.vehicleRent || 0), 0);
      const totalRent = rentBillsTotal + itemBillsRentTotal;
      
      // Calculate payments
      // CRITICAL FIX: For employees, calculate salary payments correctly
      const paymentsMade = stakeholder.account_type === 'employee' 
        ? stakeholderTransactions.filter(t => {
            // Find all salary payment transactions
            const isSalaryPayment = t.is_salary_payment === true || 
                                   (t.type === 'payment' && 
                                    (t.to_account_type === 'employee' && t.to_account_id == stakeholder.account_id) ||
                                    (t.from_account_type === 'employee' && t.from_account_id == stakeholder.account_id));
            
            const hasSalaryDescription = t.description && 
                                         (t.description.toLowerCase().includes('salary') || 
                                          t.description.toLowerCase().includes('payment to'));
            
            return isSalaryPayment || hasSalaryDescription;
          }).reduce((sum, t) => sum + parseFloat(t.amount || t.total_amount || 0), 0)
        : stakeholderTransactions.filter(t => 
            t.type === 'payment' || (t.type === 'vehicle_rent' && t.to_account_type === 'vehicle')
          ).reduce((sum, t) => sum + parseFloat(t.amount || t.total_amount || 0), 0);
      
      const paymentsReceived = stakeholderTransactions.filter(t => t.type === 'receipt').reduce((sum, t) => sum + parseFloat(t.amount || t.total_amount || 0), 0);
      
      // Calculate current balance based on account type
      // For customers: Opening (negative = receivable) + Sales (increase receivable) - Payments Received (decrease receivable)
      // For suppliers: Opening (positive = payable) + Purchases (increase payable) - Payments Made (decrease payable)
      // For vehicles: Opening + Rent (increase payable) - Payments Made (decrease payable)
      let calculatedBalance = openingBalance;
      
      if (stakeholder.account_type === 'customer') {
        // For customers: Sales increase receivable (more negative or larger positive)
        // Opening balance is negative for receivable, positive means customer paid us
        calculatedBalance = openingBalance + itemBillsTotal + totalRent - paymentsReceived + paymentsMade;
      } else if (stakeholder.account_type === 'supplier') {
        // For suppliers: Purchases increase payable (more positive)
        // Opening balance is positive for payable
        calculatedBalance = openingBalance + itemBillsTotal + totalRent - paymentsMade + paymentsReceived;
      } else if (stakeholder.account_type === 'vehicle') {
        // For vehicles: Rent increases payable
        calculatedBalance = openingBalance + totalRent - paymentsMade + paymentsReceived;
      } else if (stakeholder.account_type === 'employee') {
        // For employees: Salary accumulates as payable (positive balance = we owe them)
        // Salary payments reduce the balance
        // CRITICAL FIX: Show actual balance including negative values (advance payments)
        const salaryCalcService = require('../services/salaryCalculationService');
        const employee = employees.find(e => e.id == stakeholder.account_id);
        if (employee) {
          try {
            // Get salary increments for this employee
            const employeeIncrements = salaryIncrements.filter(inc => inc.employee_id === employee.id);
            const salaryCalcResult = salaryCalcService.calculateAccumulatedSalary(employee, transactions, employeeIncrements);
            // Show actual balance (can be negative for advance payments)
            calculatedBalance = salaryCalcResult.totalBalance;
          } catch (error) {
            console.error('Error calculating employee salary:', error);
            // Fallback: Opening + Accumulated Salary - Payments Made
            let accumulatedSalary = 0;
            try {
              const employeeIncrements = salaryIncrements.filter(inc => inc.employee_id === employee.id);
              const salaryCalcResult = salaryCalcService.calculateAccumulatedSalary(employee, transactions, employeeIncrements);
              accumulatedSalary = salaryCalcResult?.accumulatedSalary || 0;
            } catch (calcError) {
              console.error('Error in fallback salary calculation:', calcError);
            }
            calculatedBalance = openingBalance + accumulatedSalary - paymentsMade;
          }
        } else {
          // Fallback if employee not found
          const accumulatedSalary = itemBillsTotal; // For employees, bills are payments
          calculatedBalance = openingBalance + accumulatedSalary - paymentsMade;
        }
      }
      
      // Get actual current balance from the account to ensure accuracy
      // CRITICAL FIX: Prioritize balance_amount from payables/receivables (stakeholder), then fetch from account
      // The balance_amount from payables_receivables is the authoritative source
      let actualCurrentBalance = calculatedBalance;
      
      // First, check if stakeholder has balance_amount (from payables_receivables table)
      if (stakeholder.balance_amount !== undefined) {
        actualCurrentBalance = parseFloat(stakeholder.balance_amount) || 0;
      } else if (stakeholder.balance !== undefined) {
        // Fallback to balance field if balance_amount not present
        actualCurrentBalance = parseFloat(stakeholder.balance) || 0;
      } else {
        // Only fetch from account if balance_amount/balance not in stakeholder
        try {
          if (stakeholder.account_type === 'supplier') {
            try {
              const account = await window.electronAPI?.getSupplier?.(stakeholder.account_id);
              if (account && account.current_balance !== undefined) {
                actualCurrentBalance = parseFloat(account.current_balance) || 0;
              }
            } catch (error) {
              console.error('Error fetching supplier for current balance:', error);
              // Fallback to array lookup
              const account = suppliers.find(s => s.id == stakeholder.account_id);
              if (account && account.current_balance !== undefined) {
                actualCurrentBalance = parseFloat(account.current_balance) || 0;
              }
            }
          } else if (stakeholder.account_type === 'customer') {
            try {
              const account = await window.electronAPI?.getCustomer?.(stakeholder.account_id);
              if (account && account.current_balance !== undefined) {
                actualCurrentBalance = parseFloat(account.current_balance) || 0;
              }
            } catch (error) {
              console.error('Error fetching customer for current balance:', error);
              // Fallback to array lookup
              const account = customers.find(c => c.id == stakeholder.account_id);
              if (account && account.current_balance !== undefined) {
                actualCurrentBalance = parseFloat(account.current_balance) || 0;
              }
            }
          } else if (stakeholder.account_type === 'vehicle') {
            try {
              const account = await window.electronAPI?.getVehicle?.(stakeholder.account_id);
              if (account && account.current_balance !== undefined) {
                actualCurrentBalance = parseFloat(account.current_balance) || 0;
              }
            } catch (error) {
              console.error('Error fetching vehicle for current balance:', error);
              // Fallback to array lookup
              const account = vehicles.find(v => v.id == stakeholder.account_id);
              if (account && account.current_balance !== undefined) {
                actualCurrentBalance = parseFloat(account.current_balance) || 0;
              }
            }
          } else if (stakeholder.account_type === 'employee') {
            // For employees, use calculated balance (includes salary calculations)
            actualCurrentBalance = calculatedBalance;
          }
        } catch (error) {
          console.error('Error getting actual account balance:', error);
          // Fall back to calculated balance
          actualCurrentBalance = calculatedBalance;
        }
      }
      
      const stakeholderWithOpeningBalance = {
        ...stakeholder,
        account_name: accountName || stakeholder.account_name || stakeholder.name || 'Unknown',
        opening_balance: openingBalance,
        opening_balance_source: openingBalanceEntry ? 'payables_receivables' : 'account', // Track where opening balance came from
        // Preserve balance_amount from stakeholder (payables_receivables) - this is the authoritative source
        balance_amount: stakeholder.balance_amount !== undefined ? stakeholder.balance_amount : undefined,
        balance: actualCurrentBalance, // Use balance_amount from stakeholder (payables_receivables) if available, otherwise account balance
        calculated_balance: calculatedBalance // Keep calculated balance for reference
      };

      setSelectedStakeholder(stakeholderWithOpeningBalance);
      setStakeholderTransactions(stakeholderTransactions);
      setStakeholderBills(stakeholderBills);
      setShowTransactionDetails(true);
    } catch (error) {
      console.error('Error loading stakeholder details:', error);
      alert('Error loading stakeholder details. Please try again.');
    }
  };

  // Refresh function to reload data after operations
  const handleRefresh = async () => {
    await loadData();
    // If a stakeholder is currently being viewed, reload their details
    if (selectedStakeholder) {
      await loadStakeholderDetails(selectedStakeholder);
    }
  };

  // Render the appropriate component based on active tab
  const renderActiveComponent = () => {
    switch (activeTab) {
      case 'payables':
        return <Payables onViewDetails={loadStakeholderDetails} onRefresh={handleRefresh} />;
      case 'receivables':
        return <Receivables onViewDetails={loadStakeholderDetails} onRefresh={handleRefresh} />;
      case 'salary':
        return <SalaryPayments onViewDetails={loadStakeholderDetails} onRefresh={handleRefresh} />;
      case 'expenses':
        return <Expenses onRefresh={handleRefresh} />;
      case 'transactions':
        return <TransactionHistoryTab transactions={transactions} onRefresh={handleRefresh} />;
      case 'manual':
        return <ManualTransactions onRefresh={handleRefresh} />;
      default:
        return <Payables onViewDetails={loadStakeholderDetails} onRefresh={handleRefresh} />;
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading transaction data...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Transaction Center</h1>
          <p className="text-gray-600">Manage payments, receivables, and view transaction history</p>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white p-6 rounded-lg shadow border-l-4 border-red-500">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <ArrowUpIcon className="h-8 w-8 text-red-500" />
            </div>
            <div className="ml-5 w-0 flex-1">
              <dl>
                <dt className="text-sm font-medium text-gray-500 truncate">Total Payables</dt>
                <dd className="text-lg font-medium text-gray-900">
                  {formatCurrency(payables.reduce((sum, item) => sum + (item.balance_amount !== undefined ? item.balance_amount : item.balance || 0), 0))}
                </dd>
              </dl>
            </div>
          </div>
        </div>

        <div className="bg-white p-6 rounded-lg shadow border-l-4 border-green-500">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <ArrowDownIcon className="h-8 w-8 text-green-500" />
            </div>
            <div className="ml-5 w-0 flex-1">
              <dl>
                <dt className="text-sm font-medium text-gray-500 truncate">Total Receivables</dt>
                <dd className="text-lg font-medium text-gray-900">
                  {formatCurrency(receivables.reduce((sum, item) => sum + (item.balance_amount !== undefined ? item.balance_amount : item.balance || 0), 0))}
                </dd>
              </dl>
            </div>
          </div>
        </div>

        <div className="bg-white p-6 rounded-lg shadow border-l-4 border-blue-500">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <ClockIcon className="h-8 w-8 text-blue-500" />
            </div>
            <div className="ml-5 w-0 flex-1">
              <dl>
                <dt className="text-sm font-medium text-gray-500 truncate">Total Transactions</dt>
                <dd className="text-lg font-medium text-gray-900">{transactions.length}</dd>
              </dl>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="border-b border-gray-200">
        <nav className="-mb-px flex space-x-8">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`
                flex items-center space-x-2 py-2 px-1 border-b-2 font-medium text-sm
                ${activeTab === tab.id
                  ? `border-${tab.color}-500 text-${tab.color}-600`
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }
              `}
            >
              <tab.icon className="w-5 h-5" />
              <span>{tab.name}</span>
              <span className="bg-gray-100 text-gray-600 py-0.5 px-2 rounded-full text-xs">
                {tab.id === 'payables' ? getPayablesCount() : 
                 tab.id === 'receivables' ? getReceivablesCount() : 
                 tab.id === 'salary' ? getSalaryPaymentsCount() :
                 tab.id === 'expenses' ? (expenses?.length || 0) :
                 tab.id === 'transactions' ? transactions.length :
                 tab.id === 'manual' ? 0 :
                 transactions.length}
              </span>
            </button>
          ))}
        </nav>
      </div>

      {/* Render the active component */}
      {renderActiveComponent()}

      {/* Transaction Details Modal - Shared across all tabs */}
      {showTransactionDetails && selectedStakeholder && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-7xl">
            {/* Header */}
            <div className="bg-gradient-to-r from-blue-500 to-blue-600 text-white p-6 rounded-t-xl">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <div className="w-12 h-12 bg-white bg-opacity-20 rounded-full flex items-center justify-center">
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                  </div>
                  <div>
                    <h3 className="text-xl font-bold">Transaction Details</h3>
                    <p className="text-blue-100">{selectedStakeholder.account_name} - {selectedStakeholder.account_type}</p>
                    <div className="flex items-center space-x-4 text-blue-200 text-sm">
                      <span>Opening Balance: {formatCurrency(selectedStakeholder.opening_balance || 0)}</span>
                      <span>•</span>
                      <span>Current Balance: {formatCurrency(selectedStakeholder.balance)}</span>
                    </div>
                    {(selectedStakeholder.recentVehicle && selectedStakeholder.recentVehicle !== 'N/A') || 
                     (selectedStakeholder.recentDriver && selectedStakeholder.recentDriver !== 'N/A') ? (
                      <div className="mt-2 flex items-center space-x-4 text-blue-200 text-sm">
                        <span>🚛 Vehicle: {selectedStakeholder.recentVehicle || 'N/A'}</span>
                        <span>•</span>
                        <span>👨‍💼 Driver: {selectedStakeholder.recentDriver || 'N/A'}</span>
                        {selectedStakeholder.recentDate && (
                          <>
                            <span>•</span>
                            <span>Last: {new Date(selectedStakeholder.recentDate).toLocaleDateString()}</span>
                          </>
                        )}
                      </div>
                    ) : null}
                  </div>
                </div>
                <button
                  onClick={() => {
                    setShowTransactionDetails(false);
                    setSelectedStakeholder(null);
                    setStakeholderTransactions([]);
                    setStakeholderBills([]);
                  }}
                  className="text-white hover:text-blue-200 transition-colors"
                >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            </div>

            {/* Content */}
            <div className="p-6 max-h-[65vh] overflow-y-auto">
              {/* Show relevant sections based on account type */}
              {selectedStakeholder.account_type === 'employee' ? (
                // Employee: Show Salary Calculation
                <div className="mb-8">
                  <h4 className="text-lg font-semibold text-gray-800 mb-4 flex items-center">
                    <svg className="w-5 h-5 text-orange-600 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1" />
                    </svg>
                    Salary Calculation
                  </h4>
                  {(() => {
                    const employee = employees.find(e => e.id == selectedStakeholder.account_id);
                    if (employee) {
                      const salaryCalcService = require('../services/salaryCalculationService');
                      // Get salary increments for this employee
                      const employeeIncrements = salaryIncrements.filter(inc => inc.employee_id === employee.id);
                      const salaryCalc = salaryCalcService.calculateAccumulatedSalary(employee, transactions, employeeIncrements);
                      return (
                        <div className="bg-orange-50 border border-orange-200 rounded-lg p-6">
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div>
                              <div className="text-sm text-orange-700 mb-1">Monthly Salary:</div>
                              <div className="text-lg font-semibold text-orange-900">{formatCurrency(employee.salary || 0)}</div>
                            </div>
                            <div>
                              <div className="text-sm text-orange-700 mb-1">Daily Salary:</div>
                              <div className="text-lg font-semibold text-orange-900">{formatCurrency(salaryCalc.dailySalary || 0)}</div>
                            </div>
                            <div>
                              <div className="text-sm text-orange-700 mb-1">Days Worked:</div>
                              <div className="text-lg font-semibold text-orange-900">{salaryCalc.daysWorked || 0} days</div>
                            </div>
                            <div>
                              <div className="text-sm text-orange-700 mb-1">Accumulated Salary:</div>
                              <div className="text-lg font-semibold text-orange-900">{formatCurrency(salaryCalc.accumulatedSalary || 0)}</div>
                            </div>
                            <div>
                              <div className="text-sm text-orange-700 mb-1">Hire Date:</div>
                              <div className="text-lg font-semibold text-orange-900">
                                {employee.hireDate || employee.hire_date ? new Date(employee.hireDate || employee.hire_date).toLocaleDateString() : 'N/A'}
                              </div>
                            </div>
                            <div>
                              <div className="text-sm text-orange-700 mb-1">Last Payment Date:</div>
                              <div className="text-lg font-semibold text-orange-900">
                                {salaryCalc.lastPaymentDate ? new Date(salaryCalc.lastPaymentDate).toLocaleDateString() : 'No payments yet'}
                              </div>
                            </div>
                          </div>
                          
                          {/* Salary Period Breakdown */}
                          {salaryCalc.salaryPeriods && salaryCalc.salaryPeriods.length > 0 && (
                            <div className="mt-4 p-4 bg-white border border-orange-200 rounded-lg">
                              <h5 className="text-sm font-medium text-orange-800 mb-2">Salary Period Breakdown:</h5>
                              <div className="space-y-2 max-h-48 overflow-y-auto">
                                {salaryCalc.salaryPeriods.map((period, idx) => (
                                  <div key={idx} className="text-xs border-b border-orange-100 pb-1">
                                    <div className="flex justify-between items-center">
                                      <span className="text-orange-700">
                                        {new Date(period.startDate).toLocaleDateString()} - {new Date(period.endDate).toLocaleDateString()}
                                      </span>
                                      <span className="font-semibold text-orange-900">{formatCurrency(period.amount)}</span>
                                    </div>
                                    <div className="text-orange-600 mt-0.5">
                                      {period.days} days × {formatCurrency(period.dailySalary)}/day 
                                      (Salary: {formatCurrency(period.salary)}/month)
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                          
                          <div className="mt-6 p-4 bg-orange-100 rounded-lg">
                            <div className="flex justify-between items-center">
                              <span className="text-lg font-medium text-orange-800">Current Balance (Salary Owed):</span>
                              <span className={`text-2xl font-bold ${
                                salaryCalc.totalBalance > 0 ? 'text-orange-600' : 
                                salaryCalc.totalBalance < 0 ? 'text-red-600' : 
                                'text-gray-600'
                              }`}>
                                {formatCurrency(salaryCalc.totalBalance || 0)}
                                {salaryCalc.totalBalance < 0 && <span className="ml-2 text-sm font-normal">(Advance Paid)</span>}
                              </span>
                            </div>
                            <div className="text-xs text-orange-700 mt-2">
                              {salaryCalc.totalBalance > 0 ? 
                                `Amount owed to employee: ${formatCurrency(salaryCalc.totalBalance)}` : 
                                salaryCalc.totalBalance < 0 ?
                                `Advance payment made: ${formatCurrency(Math.abs(salaryCalc.totalBalance))} paid in advance` :
                                'No outstanding salary'
                              }
                            </div>
                          </div>
                        </div>
                      );
                    }
                    return <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4"><p className="text-yellow-800">Employee data not found.</p></div>;
                  })()}
                </div>
              ) : (
                // Customer, Supplier, Vehicle: Show Bills (Sales/Purchases/Rent)
                <div className="mb-8 space-y-6">
                  {(() => {
                  const itemBills = stakeholderBills.filter(bill => 
                    bill.itemName && 
                    bill.itemName.toLowerCase() !== 'vehicle rent' && 
                    (parseFloat(bill.weight || 0) > 0 || parseFloat(bill.unitPrice || 0) > 0)
                  );
                  const rentBills = stakeholderBills.filter(bill => 
                    bill.itemName && bill.itemName.toLowerCase() === 'vehicle rent' ||
                    (parseFloat(bill.weight || 0) === 0 && parseFloat(bill.unitPrice || 0) === 0 && parseFloat(bill.vehicleRent || 0) > 0)
                  );
                  
                  // Calculate totals
                  const itemBillsTotal = itemBills.reduce((sum, bill) => {
                    const itemAmount = (parseFloat(bill.weight || 0) * parseFloat(bill.unitPrice || 0));
                    return sum + itemAmount;
                  }, 0);
                  const rentBillsTotal = rentBills.reduce((sum, bill) => sum + parseFloat(bill.vehicleRent || bill.totalAmount || 0), 0);
                  const itemBillsRentTotal = itemBills.reduce((sum, bill) => sum + parseFloat(bill.vehicleRent || 0), 0);
                  
                  return (
                    <>
                    {/* Sales/Purchases Items Section - Only for Customer and Supplier */}
                    {(selectedStakeholder.account_type === 'customer' || selectedStakeholder.account_type === 'supplier') && (
                      <div>
                        <h4 className="text-lg font-semibold text-gray-800 mb-4 flex items-center">
                          <svg className="w-5 h-5 text-blue-600 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                          </svg>
                          {selectedStakeholder.account_type === 'supplier' ? 'Purchase Items' : 'Sales Items'}
                        </h4>
                        
                        {itemBills.length > 0 ? (
                          <div className="bg-gray-50 rounded-lg p-4">
                            <div className="overflow-x-auto">
                              <table className="min-w-full divide-y divide-gray-200">
                                <thead className="bg-gray-100">
                                  <tr>
                                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Bill ID</th>
                                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Date</th>
                                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                      {selectedStakeholder.account_type === 'supplier' ? 'Item Purchased' : 'Item Sold'}
                                    </th>
                                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Weight</th>
                                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Unit Price</th>
                                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Item Amount</th>
                                  </tr>
                                </thead>
                                <tbody className="bg-white divide-y divide-gray-200">
                                  {itemBills.map((bill, index) => {
                                    const itemAmount = (parseFloat(bill.weight || 0) * parseFloat(bill.unitPrice || 0));
                                    return (
                                      <tr key={bill.id || index} className="hover:bg-gray-50">
                                        <td className="px-4 py-3 whitespace-nowrap text-sm font-medium text-gray-900">
                                          #{bill.id || 'N/A'}
                                        </td>
                                        <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-500">
                                          {new Date(bill.date).toLocaleDateString()}
                                        </td>
                                        <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-900">
                                          {bill.itemName}
                                        </td>
                                        <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-900">
                                          {bill.weight || 0} kg
                                        </td>
                                        <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-900">
                                          {formatCurrency(parseFloat(bill.unitPrice || 0))}/kg
                                        </td>
                                        <td className="px-4 py-3 whitespace-nowrap text-sm font-medium text-blue-600">
                                          {formatCurrency(itemAmount)}
                                        </td>
                                      </tr>
                                    );
                                  })}
                                </tbody>
                              </table>
                            </div>
                            
                            {/* Items Summary */}
                            <div className="mt-4 p-4 bg-blue-50 rounded-lg">
                              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                                <div>
                                  <span className="text-sm text-blue-700">Total Items:</span>
                                  <span className="ml-2 font-semibold text-blue-900">{itemBills.length}</span>
                                </div>
                                <div>
                                  <span className="text-sm text-blue-700">Items Amount:</span>
                                  <span className="ml-2 font-semibold text-blue-900">
                                    {formatCurrency(itemBillsTotal)}
                                  </span>
                                </div>
                                <div>
                                  <span className="text-sm text-blue-700">Total Weight:</span>
                                  <span className="ml-2 font-semibold text-blue-900">
                                    {Math.round(itemBills.reduce((sum, bill) => sum + parseFloat(bill.weight || 0), 0))} kg
                                  </span>
                                </div>
                                <div>
                                  <span className="text-sm text-blue-700">Rent in Items:</span>
                                  <span className="ml-2 font-semibold text-blue-900">
                                    {formatCurrency(itemBillsRentTotal)}
                                  </span>
                                </div>
                              </div>
                            </div>
                          </div>
                        ) : (
                          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                            <p className="text-yellow-800">No {selectedStakeholder.account_type === 'supplier' ? 'purchase' : 'sales'} items found.</p>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Vehicle Rent Section - Only for Vehicle */}
                    {selectedStakeholder.account_type === 'vehicle' && (
                      <div>
                        <h4 className="text-lg font-semibold text-gray-800 mb-4 flex items-center">
                          <svg className="w-5 h-5 text-orange-600 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                          </svg>
                          Vehicle Rent
                        </h4>
                        
                        {rentBills.length > 0 ? (
                          <div className="bg-gray-50 rounded-lg p-4">
                            <div className="overflow-x-auto">
                              <table className="min-w-full divide-y divide-gray-200">
                                <thead className="bg-gray-100">
                                  <tr>
                                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Bill ID</th>
                                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Date</th>
                                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Vehicle</th>
                                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Driver</th>
                                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Rent Amount</th>
                                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Rent Payer</th>
                                  </tr>
                                </thead>
                                <tbody className="bg-white divide-y divide-gray-200">
                                  {rentBills.map((bill, index) => (
                                    <tr key={bill.id || index} className="hover:bg-gray-50">
                                      <td className="px-4 py-3 whitespace-nowrap text-sm font-medium text-gray-900">
                                        #{bill.id || 'N/A'}
                                      </td>
                                      <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-500">
                                        {new Date(bill.date).toLocaleDateString()}
                                      </td>
                                      <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-900">
                                        {bill.vehicleNumber || 'N/A'}
                                      </td>
                                      <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-900">
                                        {bill.driverName || 'N/A'}
                                      </td>
                                      <td className="px-4 py-3 whitespace-nowrap text-sm font-medium text-orange-600">
                                        {formatCurrency(parseFloat(bill.vehicleRent || bill.totalAmount || 0))}
                                      </td>
                                      <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-900 capitalize">
                                        {bill.rentPayer || 'owner'}
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                            
                            {/* Rent Summary */}
                            <div className="mt-4 p-4 bg-orange-50 rounded-lg">
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                  <span className="text-sm text-orange-700">Total Rent Entries:</span>
                                  <span className="ml-2 font-semibold text-orange-900">{rentBills.length}</span>
                                </div>
                                <div>
                                  <span className="text-sm text-orange-700">Total Rent Amount:</span>
                                  <span className="ml-2 font-semibold text-orange-900">
                                    {formatCurrency(rentBillsTotal)}
                                  </span>
                                </div>
                              </div>
                            </div>
                          </div>
                        ) : (
                          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                            <p className="text-yellow-800">No vehicle rent entries found.</p>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Combined Summary - Only for Customer and Supplier */}
                    {(selectedStakeholder.account_type === 'customer' || selectedStakeholder.account_type === 'supplier') && (
                      <div className="bg-gradient-to-r from-blue-50 to-orange-50 border border-blue-200 rounded-lg p-4">
                        <h5 className="font-semibold text-gray-800 mb-3">Summary</h5>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                          <div>
                            <span className="text-sm text-gray-700">Total Bills:</span>
                            <span className="ml-2 font-semibold text-gray-900">{stakeholderBills.length}</span>
                          </div>
                          <div>
                            <span className="text-sm text-gray-700">Items Amount:</span>
                            <span className="ml-2 font-semibold text-blue-900">{formatCurrency(itemBillsTotal)}</span>
                          </div>
                          <div>
                            <span className="text-sm text-gray-700">Grand Total:</span>
                            <span className="ml-2 font-semibold text-gray-900">
                              {formatCurrency(stakeholderBills.reduce((sum, bill) => sum + parseFloat(bill.totalAmount || 0), 0))}
                            </span>
                          </div>
                        </div>
                      </div>
                    )}
                  </>
                );
              })()}
                </div>
              )}

              {/* Salary Payment History - Only for Employees */}
              {selectedStakeholder.account_type === 'employee' && stakeholderBills.length > 0 && (
                <div className="mb-8">
                  <h4 className="text-lg font-semibold text-gray-800 mb-4 flex items-center">
                    <svg className="w-5 h-5 text-orange-600 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1" />
                    </svg>
                    Salary Payment History
                  </h4>
                  <div className="bg-orange-50 rounded-lg p-4 border border-orange-200">
                    <div className="overflow-x-auto">
                      <table className="min-w-full divide-y divide-gray-200">
                        <thead className="bg-orange-100">
                          <tr>
                            <th className="px-4 py-3 text-left text-xs font-medium text-orange-800 uppercase tracking-wider">Payment #</th>
                            <th className="px-4 py-3 text-left text-xs font-medium text-orange-800 uppercase tracking-wider">Date</th>
                            <th className="px-4 py-3 text-left text-xs font-medium text-orange-800 uppercase tracking-wider">Amount Paid</th>
                            <th className="px-4 py-3 text-left text-xs font-medium text-orange-800 uppercase tracking-wider">Payment Account</th>
                            <th className="px-4 py-3 text-left text-xs font-medium text-orange-800 uppercase tracking-wider">Payment Method</th>
                            <th className="px-4 py-3 text-left text-xs font-medium text-orange-800 uppercase tracking-wider">Notes</th>
                          </tr>
                        </thead>
                        <tbody className="bg-white divide-y divide-gray-200">
                          {stakeholderBills.sort((a, b) => new Date(b.date) - new Date(a.date)).map((bill, index) => {
                            // Find the transaction for this bill to get payment account info
                            const transaction = stakeholderTransactions.find(t => 
                              t.id === bill.id || 
                              (t.type === 'payment' && t.is_salary_payment && 
                               parseFloat(t.amount || t.total_amount || 0) === parseFloat(bill.totalAmount || 0))
                            );
                            
                            let paymentAccountName = 'N/A';
                            if (transaction) {
                              if (transaction.bank_account_id) {
                                const bankAccount = bankAccounts.find(b => b.id == transaction.bank_account_id);
                                if (bankAccount) {
                                  const accountType = bankAccount.account_type || bankAccount.accountType || '';
                                  const accountName = bankAccount.accountName || bankAccount.name || 'Bank Account';
                                  const bankName = bankAccount.bankName || '';
                                  paymentAccountName = accountType === 'cash' 
                                    ? `💵 Cash - ${accountName}`
                                    : `🏦 ${accountName}${bankName ? ' - ' + bankName : ''}`;
                                }
                              } else if (transaction.from_account_type === 'cash') {
                                paymentAccountName = '💵 Cash';
                              }
                            }
                            
                            return (
                              <tr key={bill.id || index} className="hover:bg-orange-50">
                                <td className="px-4 py-3 whitespace-nowrap text-sm font-medium text-gray-900">
                                  #{bill.id || index + 1}
                                </td>
                                <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-500">
                                  {bill.date ? new Date(bill.date).toLocaleDateString() : 'N/A'}
                                </td>
                                <td className="px-4 py-3 whitespace-nowrap text-sm font-semibold text-orange-600">
                                  {formatCurrency(bill.totalAmount || 0)}
                                </td>
                                <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-500">
                                  {paymentAccountName}
                                </td>
                                <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-500">
                                  <span className="capitalize">{transaction?.payment_method || 'Cash'}</span>
                                </td>
                                <td className="px-4 py-3 text-sm text-gray-500">
                                  <div className="max-w-xs">{bill.notes || '-'}</div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                    <div className="mt-4 p-3 bg-orange-100 rounded-lg">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <span className="text-sm text-orange-700">Total Payments Made:</span>
                          <span className="ml-2 font-semibold text-orange-900">
                            {formatCurrency(stakeholderBills.reduce((sum, bill) => sum + parseFloat(bill.totalAmount || 0), 0))}
                          </span>
                        </div>
                        <div>
                          <span className="text-sm text-orange-700">Number of Payments:</span>
                          <span className="ml-2 font-semibold text-orange-900">{stakeholderBills.length}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Transactions Summary */}
              <div className="mb-8">
                <h4 className="text-lg font-semibold text-gray-800 mb-4 flex items-center">
                  <svg className="w-5 h-5 text-green-600 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1" />
                  </svg>
                  {selectedStakeholder.account_type === 'employee' ? 'All Transactions' : 'Payment Transactions'}
                </h4>
                
                {stakeholderTransactions.length > 0 ? (
                  <div className="bg-gray-50 rounded-lg p-4">
                    <div className="overflow-x-auto">
                      <table className="min-w-full divide-y divide-gray-200">
                        <thead className="bg-gray-100">
                          <tr>
                            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Transaction ID</th>
                            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Date</th>
                            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Type</th>
                            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Description</th>
                            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Amount</th>
                            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Payment Account</th>
                            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Payment Method</th>
                            {selectedStakeholder.account_type === 'employee' && (
                              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Notes</th>
                            )}
                          </tr>
                        </thead>
                        <tbody className="bg-white divide-y divide-gray-200">
                          {stakeholderTransactions.map((transaction, index) => {
                            // Get payment account name for salary payments
                            let paymentAccountName = 'N/A';
                            if (transaction.bank_account_id) {
                              const bankAccount = bankAccounts.find(b => b.id == transaction.bank_account_id);
                              if (bankAccount) {
                                const accountType = bankAccount.account_type || bankAccount.accountType || '';
                                const accountName = bankAccount.accountName || bankAccount.name || 'Bank Account';
                                const bankName = bankAccount.bankName || '';
                                paymentAccountName = accountType === 'cash' 
                                  ? `💵 Cash - ${accountName}`
                                  : `🏦 ${accountName}${bankName ? ' - ' + bankName : ''}`;
                              }
                            } else if (transaction.from_account_type === 'cash' || transaction.from_account_id === null) {
                              paymentAccountName = '💵 Cash';
                            } else if (transaction.from_account_type === 'bank' && transaction.from_account_id) {
                              const bankAccount = bankAccounts.find(b => b.id == transaction.from_account_id);
                              if (bankAccount) {
                                const accountName = bankAccount.accountName || bankAccount.name || 'Bank Account';
                                const bankName = bankAccount.bankName || '';
                                paymentAccountName = `🏦 ${accountName}${bankName ? ' - ' + bankName : ''}`;
                              }
                            }
                            
                            return (
                              <tr key={transaction.id || index} className="hover:bg-gray-50">
                                <td className="px-4 py-3 whitespace-nowrap text-sm font-medium text-gray-900">
                                  #{transaction.id || 'N/A'}
                                </td>
                                <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-500">
                                  {transaction.date ? new Date(transaction.date).toLocaleDateString() : 'N/A'}
                                </td>
                                <td className="px-4 py-3 whitespace-nowrap">
                                  <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                                    transaction.type === 'payment' || transaction.type === 'vehicle_rent' ? 'bg-red-100 text-red-800' : 
                                    transaction.type === 'receipt' ? 'bg-green-100 text-green-800' :
                                    transaction.is_salary_payment ? 'bg-orange-100 text-orange-800' :
                                    'bg-blue-100 text-blue-800'
                                  }`}>
                                    {transaction.is_salary_payment ? '💰 Salary Payment' :
                                     transaction.type === 'payment' ? 'Payment Made' : 
                                     transaction.type === 'receipt' ? 'Payment Received' :
                                     transaction.type === 'vehicle_rent' ? 'Vehicle Rent Payable' :
                                     transaction.type || 'Transaction'}
                                  </span>
                                </td>
                                <td className="px-4 py-3 text-sm text-gray-900">
                                  <div className="max-w-xs">
                                    <div className="font-medium">{transaction.description || 'No description'}</div>
                                    {transaction.notes && transaction.notes !== transaction.description && (
                                      <div className="text-xs text-gray-500 mt-1">{transaction.notes}</div>
                                    )}
                                  </div>
                                </td>
                                <td className="px-4 py-3 whitespace-nowrap text-sm font-medium">
                                  <span className={
                                    transaction.type === 'payment' || (transaction.type === 'vehicle_rent' && transaction.to_account_type === 'vehicle') ? 'text-red-600' : 
                                    transaction.type === 'receipt' ? 'text-green-600' :
                                    'text-gray-600'
                                  }>
                                    {transaction.type === 'payment' || (transaction.type === 'vehicle_rent' && transaction.to_account_type === 'vehicle') ? '-' : 
                                     transaction.type === 'receipt' ? '+' : ''}
                                    {formatCurrency(parseFloat(transaction.amount || transaction.total_amount || 0))}
                                  </span>
                                </td>
                                <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-500">
                                  {paymentAccountName}
                                </td>
                                <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-500">
                                  <span className="capitalize">{transaction.payment_method || 'Cash'}</span>
                                </td>
                                {selectedStakeholder.account_type === 'employee' && (
                                  <td className="px-4 py-3 text-sm text-gray-500">
                                    <div className="max-w-xs">
                                      {transaction.notes ? (
                                        <div className="text-xs">{transaction.notes}</div>
                                      ) : (
                                        <span className="text-gray-400">-</span>
                                      )}
                                    </div>
                                  </td>
                                )}
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                    
                    {/* Transactions Summary */}
                    <div className="mt-4 p-4 bg-green-50 rounded-lg">
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div>
                          <span className="text-sm text-green-700">Total Transactions:</span>
                          <span className="ml-2 font-semibold text-green-900">{stakeholderTransactions.length}</span>
                        </div>
                        <div>
                          <span className="text-sm text-green-700">Payments Made:</span>
                          <span className="ml-2 font-semibold text-red-600">
                            {formatCurrency(stakeholderTransactions.filter(t => 
                              t.type === 'payment' || (t.type === 'vehicle_rent' && t.to_account_type === 'vehicle')
                            ).reduce((sum, t) => sum + parseFloat(t.amount || t.total_amount || 0), 0))}
                          </span>
                        </div>
                        <div>
                          <span className="text-sm text-green-700">Payments Received:</span>
                          <span className="ml-2 font-semibold text-green-600">
                            {formatCurrency(stakeholderTransactions.filter(t => t.type === 'receipt').reduce((sum, t) => sum + parseFloat(t.amount || t.total_amount || 0), 0))}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                    <p className="text-yellow-800">No payment transactions found for this {selectedStakeholder.account_type}.</p>
                  </div>
                )}
              </div>

              {/* Balance Calculation */}
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-6">
                <h4 className="text-lg font-semibold text-blue-900 mb-4">Balance Calculation</h4>
                
                {/* Opening Balance Section */}
                <div className="mb-6 p-4 bg-purple-50 border border-purple-200 rounded-lg">
                  <h5 className="font-medium text-purple-800 mb-3 flex items-center">
                    <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    Opening Balance
                  </h5>
                  <div className="flex justify-between items-center">
                    <span className="text-purple-700">Initial Balance at Account Creation:</span>
                    <span className={`text-lg font-semibold ${
                      (selectedStakeholder.opening_balance || 0) > 0 ? 'text-purple-600' : 
                      (selectedStakeholder.opening_balance || 0) < 0 ? 'text-orange-600' : 
                      'text-gray-600'
                    }`}>
                      {formatCurrency(selectedStakeholder.opening_balance || 0)}
                    </span>
                  </div>
                  <div className="text-xs text-purple-600 mt-1">
                    {selectedStakeholder.account_type === 'supplier' ? 
                      'Initial amount owed to supplier (payable opening balance)' : 
                      selectedStakeholder.account_type === 'customer' ?
                      'Initial amount owed by customer (receivable opening balance)' :
                      selectedStakeholder.account_type === 'employee' ?
                      'Initial salary balance at account creation' :
                      selectedStakeholder.account_type === 'vehicle' ?
                      'Initial vehicle rent balance at account creation' :
                      'Initial balance at account creation'
                    }
                    {selectedStakeholder.opening_balance !== 0 && (
                      <span className="ml-2 text-purple-500">
                        (from {selectedStakeholder.opening_balance_source === 'payables_receivables' ? 'payables/receivables OPEN-BAL- entry' : 'account opening_balance field'})
                      </span>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <h5 className="font-medium text-blue-800 mb-2">
                      {selectedStakeholder.account_type === 'employee' ? 'Salary Summary' : 'Bills Summary'}
                    </h5>
                    <div className="space-y-2 text-sm">
                      {(() => {
                        // For employees, show accumulated salary instead of bills
                        if (selectedStakeholder.account_type === 'employee') {
                          const employee = employees.find(e => e.id == selectedStakeholder.account_id);
                          if (employee) {
                            const salaryCalcService = require('../services/salaryCalculationService');
                            // Get salary increments for this employee
                            const employeeIncrements = salaryIncrements.filter(inc => inc.employee_id === employee.id);
                            const salaryCalc = salaryCalcService.calculateAccumulatedSalary(employee, transactions, employeeIncrements);
                            
                            return (
                              <>
                                <div className="flex justify-between border-b pb-1">
                                  <span className="text-orange-700 font-medium">Monthly Salary:</span>
                                  <span className="font-medium text-orange-900">
                                    {formatCurrency(employee.salary || 0)}
                                  </span>
                                </div>
                                <div className="flex justify-between border-b pb-1">
                                  <span className="text-orange-700 font-medium">Daily Salary:</span>
                                  <span className="font-medium text-orange-900">
                                    {formatCurrency(salaryCalc.dailySalary || 0)}
                                  </span>
                                </div>
                                <div className="flex justify-between border-b pb-1">
                                  <span className="text-orange-700 font-medium">Days Worked:</span>
                                  <span className="font-medium text-orange-900">
                                    {salaryCalc.daysWorked || 0} days
                                  </span>
                                </div>
                                <div className="flex justify-between pt-1">
                                  <span className="text-orange-700 font-semibold">Accumulated Salary:</span>
                                  <span className="font-semibold text-orange-900">
                                    {formatCurrency(salaryCalc.accumulatedSalary || 0)}
                                  </span>
                                </div>
                                <div className="flex justify-between pt-2 border-t">
                                  <span className="text-orange-700">Total Payments:</span>
                                  <span className="font-medium text-orange-900">{stakeholderBills.length}</span>
                                </div>
                              </>
                            );
                          }
                        }
                        
                        // For other account types (suppliers, customers, vehicles)
                        const itemBills = stakeholderBills.filter(bill => 
                          bill.itemName && 
                          bill.itemName.toLowerCase() !== 'vehicle rent' && 
                          (parseFloat(bill.weight || 0) > 0 || parseFloat(bill.unitPrice || 0) > 0)
                        );
                        const rentBills = stakeholderBills.filter(bill => 
                          bill.itemName && bill.itemName.toLowerCase() === 'vehicle rent' ||
                          (parseFloat(bill.weight || 0) === 0 && parseFloat(bill.unitPrice || 0) === 0 && parseFloat(bill.vehicleRent || 0) > 0)
                        );
                        
                        const itemBillsTotal = itemBills.reduce((sum, bill) => {
                          const itemAmount = (parseFloat(bill.weight || 0) * parseFloat(bill.unitPrice || 0));
                          return sum + itemAmount;
                        }, 0);
                        const rentBillsTotal = rentBills.reduce((sum, bill) => sum + parseFloat(bill.vehicleRent || bill.totalAmount || 0), 0);
                        const itemBillsRentTotal = itemBills.reduce((sum, bill) => sum + parseFloat(bill.vehicleRent || 0), 0);
                        const totalRent = rentBillsTotal + itemBillsRentTotal;
                        const totalBillsAmount = stakeholderBills.reduce((sum, bill) => sum + parseFloat(bill.totalAmount || 0), 0);
                        
                        return (
                          <>
                            <div className="flex justify-between border-b pb-1">
                              <span className="text-blue-700 font-medium">Items Amount:</span>
                              <span className="font-medium text-blue-900">
                                {formatCurrency(itemBillsTotal)}
                              </span>
                            </div>
                            <div className="flex justify-between border-b pb-1">
                              <span className="text-orange-700 font-medium">Vehicle Rent:</span>
                              <span className="font-medium text-orange-900">
                                {formatCurrency(totalRent)}
                              </span>
                            </div>
                            <div className="flex justify-between pt-1">
                              <span className="text-blue-700 font-semibold">Total Bills Amount:</span>
                              <span className="font-semibold text-blue-900">
                                {formatCurrency(totalBillsAmount)}
                              </span>
                            </div>
                            <div className="flex justify-between pt-2 border-t">
                              <span className="text-blue-700">Number of Bills:</span>
                              <span className="font-medium text-blue-900">{stakeholderBills.length}</span>
                            </div>
                          </>
                        );
                      })()}
                    </div>
                  </div>
                  <div>
                    <h5 className="font-medium text-blue-800 mb-2">Payments Summary</h5>
                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between">
                        <span className="text-red-700">Total Payments Made:</span>
                        <span className="font-medium text-red-600">
                          {formatCurrency(stakeholderTransactions.filter(t => 
                            t.type === 'payment' || (t.type === 'vehicle_rent' && t.to_account_type === 'vehicle')
                          ).reduce((sum, t) => sum + parseFloat(t.amount || t.total_amount || 0), 0))}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-green-700">Total Payments Received:</span>
                        <span className="font-medium text-green-600">
                          {formatCurrency(stakeholderTransactions.filter(t => t.type === 'receipt').reduce((sum, t) => sum + parseFloat(t.amount || t.total_amount || 0), 0))}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Calculation Formula */}
                <div className="mt-6 p-4 bg-gray-100 border border-gray-300 rounded-lg">
                  <h5 className="font-medium text-gray-800 mb-2">Balance Calculation Formula</h5>
                  <div className="text-sm text-gray-700 space-y-1">
                    {(() => {
                      // For employees, show salary calculation formula
                      if (selectedStakeholder.account_type === 'employee') {
                        const employee = employees.find(e => e.id == selectedStakeholder.account_id);
                        if (employee) {
                          const salaryCalcService = require('../services/salaryCalculationService');
                          // Get salary increments for this employee
                          const employeeIncrements = salaryIncrements.filter(inc => inc.employee_id === employee.id);
                          const salaryCalc = salaryCalcService.calculateAccumulatedSalary(employee, transactions, employeeIncrements);
                          
                          // CRITICAL FIX: Calculate payments made correctly - include all salary payments
                          const paymentsMade = stakeholderTransactions.filter(t => {
                            // Check if it's a salary payment
                            const isSalaryPayment = t.is_salary_payment === true || 
                                                   (t.type === 'payment' && 
                                                    (t.to_account_type === 'employee' && t.to_account_id == selectedStakeholder.account_id) ||
                                                    (t.from_account_type === 'employee' && t.from_account_id == selectedStakeholder.account_id));
                            
                            // Also check description for salary keywords
                            const hasSalaryDescription = t.description && 
                                                         (t.description.toLowerCase().includes('salary') || 
                                                          t.description.toLowerCase().includes('payment to'));
                            
                            return isSalaryPayment || hasSalaryDescription;
                          }).reduce((sum, t) => sum + parseFloat(t.amount || t.total_amount || 0), 0);
                          
                          const openingBalance = selectedStakeholder.opening_balance || 0;
                          const accumulatedSalary = salaryCalc.accumulatedSalary || 0;
                          const calculatedBalance = openingBalance + accumulatedSalary - paymentsMade;
                          
                          return (
                            <>
                              <div className="font-mono">
                                Current Balance = Opening Balance + Accumulated Salary - Payments Made
                              </div>
                              <div className="font-mono">
                                = {formatCurrency(openingBalance)} + {formatCurrency(accumulatedSalary)} - {formatCurrency(paymentsMade)}
                              </div>
                              <div className="font-mono text-blue-600 font-semibold">
                                = {formatCurrency(calculatedBalance)}
                              </div>
                              <div className="text-xs text-gray-600 mt-2 space-y-1">
                                <div>• Opening Balance: {formatCurrency(openingBalance)} {openingBalance < 0 ? '(Advance paid at account creation)' : openingBalance > 0 ? '(Initial salary owed)' : '(No opening balance)'}</div>
                                {salaryCalc.salaryPeriods && salaryCalc.salaryPeriods.length > 0 ? (
                                  <>
                                    <div>• Accumulated Salary: Calculated across {salaryCalc.salaryPeriods.length} salary period(s) with different rates</div>
                                    <div className="ml-4 space-y-0.5">
                                      {salaryCalc.salaryPeriods.map((period, idx) => (
                                        <div key={idx}>
                                          - {new Date(period.startDate).toLocaleDateString()} to {new Date(period.endDate).toLocaleDateString()}: 
                                          {period.days} days × {formatCurrency(period.dailySalary)}/day 
                                          (Salary: {formatCurrency(period.salary)}/month) = {formatCurrency(period.amount)}
                                        </div>
                                      ))}
                                    </div>
                                    <div>• Total Accumulated: {formatCurrency(accumulatedSalary)}</div>
                                  </>
                                ) : (
                                  <div>• Accumulated Salary: (Monthly Salary ÷ 30) × Days Worked = {formatCurrency(employee.salary || 0)} ÷ 30 × {salaryCalc.daysWorked || 0} = {formatCurrency(accumulatedSalary)}</div>
                                )}
                                <div>• Payments Made: {formatCurrency(paymentsMade)} (Total of all salary payments)</div>
                                <div>• Days Worked: Days from Hire Date ({employee.hire_date || employee.hireDate ? new Date(employee.hire_date || employee.hireDate).toLocaleDateString() : 'N/A'}) to Last Payment Date ({salaryCalc.lastPaymentDate ? new Date(salaryCalc.lastPaymentDate).toLocaleDateString() : 'Today (no payments yet)'})</div>
                              </div>
                            </>
                          );
                        }
                      }
                      
                      // For other account types (suppliers, customers, vehicles)
                      const itemBills = stakeholderBills.filter(bill => 
                        bill.itemName && 
                        bill.itemName.toLowerCase() !== 'vehicle rent' && 
                        (parseFloat(bill.weight || 0) > 0 || parseFloat(bill.unitPrice || 0) > 0)
                      );
                      const rentBills = stakeholderBills.filter(bill => 
                        bill.itemName && bill.itemName.toLowerCase() === 'vehicle rent' ||
                        (parseFloat(bill.weight || 0) === 0 && parseFloat(bill.unitPrice || 0) === 0 && parseFloat(bill.vehicleRent || 0) > 0)
                      );
                      
                      const itemBillsTotal = itemBills.reduce((sum, bill) => {
                        const itemAmount = (parseFloat(bill.weight || 0) * parseFloat(bill.unitPrice || 0));
                        return sum + itemAmount;
                      }, 0);
                      const rentBillsTotal = rentBills.reduce((sum, bill) => sum + parseFloat(bill.vehicleRent || bill.totalAmount || 0), 0);
                      const itemBillsRentTotal = itemBills.reduce((sum, bill) => sum + parseFloat(bill.vehicleRent || 0), 0);
                      const totalRent = rentBillsTotal + itemBillsRentTotal;
                      const totalBillsAmount = stakeholderBills.reduce((sum, bill) => sum + parseFloat(bill.totalAmount || 0), 0);
                      const paymentsMade = stakeholderTransactions.filter(t => 
                        t.type === 'payment' || (t.type === 'vehicle_rent' && t.to_account_type === 'vehicle')
                      ).reduce((sum, t) => sum + parseFloat(t.amount || t.total_amount || 0), 0);
                      const paymentsReceived = stakeholderTransactions.filter(t => t.type === 'receipt').reduce((sum, t) => sum + parseFloat(t.amount || t.total_amount || 0), 0);
                      
                      return (
                        <>
                          <div className="font-mono">
                            Current Balance = Opening Balance + Items Amount + Vehicle Rent - Payments Made + Payments Received
                          </div>
                          <div className="font-mono">
                            = {formatCurrency(selectedStakeholder.opening_balance || 0)} + {formatCurrency(itemBillsTotal)} + {formatCurrency(totalRent)} - {formatCurrency(paymentsMade)} + {formatCurrency(paymentsReceived)}
                          </div>
                          <div className="font-mono">
                            = {formatCurrency(selectedStakeholder.opening_balance || 0)} + {formatCurrency(totalBillsAmount)} - {formatCurrency(paymentsMade)} + {formatCurrency(paymentsReceived)}
                          </div>
                          <div className="font-mono text-blue-600 font-semibold">
                            = {formatCurrency(selectedStakeholder.balance)}
                          </div>
                        </>
                      );
                    })()}
                  </div>
                </div>
                
                <div className="mt-4 pt-4 border-t border-blue-300">
                  <div className="flex justify-between items-center">
                    <span className="text-lg font-medium text-blue-800">Current Balance:</span>
                    <span className={`text-2xl font-bold ${
                      selectedStakeholder.balance > 0 ? 'text-red-600' : 
                      selectedStakeholder.balance < 0 ? 'text-orange-600' : 
                      'text-green-600'
                    }`}>
                      {formatCurrency(selectedStakeholder.balance)}
                      {selectedStakeholder.account_type === 'employee' && selectedStakeholder.balance < 0 && (
                        <span className="ml-2 text-sm font-normal">(Advance Paid)</span>
                      )}
                    </span>
                  </div>
                  <div className="text-sm text-blue-600 mt-1">
                    {selectedStakeholder.account_type === 'employee' ? (
                      selectedStakeholder.balance > 0 ? 
                        `Amount we owe to ${selectedStakeholder.account_name} (Salary Owed)` :
                        selectedStakeholder.balance < 0 ?
                        `Advance payment made to ${selectedStakeholder.account_name} (${formatCurrency(Math.abs(selectedStakeholder.balance))} paid in advance)` :
                        'Account is settled'
                    ) : (
                      selectedStakeholder.balance > 0 ? 
                        `Amount ${selectedStakeholder.account_type === 'supplier' ? 'we owe to' : 'they owe us from'} ${selectedStakeholder.account_name}` :
                        'Account is settled'
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="bg-gray-50 px-6 py-4 rounded-b-xl border-t">
              <div className="flex justify-end">
                <button
                  onClick={() => {
                    setShowTransactionDetails(false);
                    setSelectedStakeholder(null);
                    setStakeholderTransactions([]);
                    setStakeholderBills([]);
                  }}
                  className="px-6 py-2 bg-gray-300 text-gray-700 rounded-lg hover:bg-gray-400 transition-colors font-medium"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default withConfirmDialog(TransactionCenter);