/**
 * Balance Helper Utility
 * 
 * SIMPLE RULE FOR ENTIRE SOFTWARE:
 * ================================
 * 
 * POSITIVE BALANCE (+):
 * - Suppliers: WE OWE THEM (Payable)
 * - Customers: THEY OWE US (Receivable)
 * - Employees: WE OWE THEM (Payable - for salary)
 * - Vehicles: WE OWE THEM (Payable - for rent)
 * 
 * NEGATIVE BALANCE (-):
 * - Suppliers: THEY OWE US (Receivable)
 * - Customers: WE OWE THEM (Payable)
 * - Employees: THEY OWE US (Receivable - advance paid)
 * - Vehicles: THEY OWE US (Receivable - advance paid)
 */

class BalanceHelper {
  /**
   * Check if an account balance is a PAYABLE (we owe them)
   * @param {string} accountType - 'supplier', 'customer', 'employee', 'vehicle'
   * @param {number} balance - current account balance
   * @returns {boolean}
   */
  static isPayable(accountType, balance) {
    if (balance === 0) return false;
    
    switch(accountType) {
      case 'supplier':
      case 'employee':
      case 'vehicle':
        return balance > 0; // Positive = we owe them
      case 'customer':
        return balance < 0; // Negative = we owe them
      default:
        return false;
    }
  }

  /**
   * Check if an account balance is a RECEIVABLE (they owe us)
   * @param {string} accountType - 'supplier', 'customer', 'employee', 'vehicle'
   * @param {number} balance - current account balance
   * @returns {boolean}
   */
  static isReceivable(accountType, balance) {
    if (balance === 0) return false;
    
    switch(accountType) {
      case 'supplier':
      case 'employee':
      case 'vehicle':
        return balance < 0; // Negative = they owe us
      case 'customer':
        return balance > 0; // Positive = they owe us
      default:
        return false;
    }
  }

  /**
   * Get the absolute amount for payable/receivable display
   * @param {number} balance - current account balance
   * @returns {number}
   */
  static getAbsoluteAmount(balance) {
    return Math.abs(balance || 0);
  }

  /**
   * Calculate new balance after a purchase
   * When we buy from supplier: balance increases (we owe more)
   * 
   * @param {number} currentBalance - current supplier balance
   * @param {number} purchaseAmount - amount of purchase
   * @returns {number}
   */
  static addPurchase(currentBalance, purchaseAmount) {
    return Math.round((currentBalance || 0) + Math.round(purchaseAmount || 0));
  }

  /**
   * Calculate new balance after a sale
   * When we sell to customer: balance increases (they owe more)
   * 
   * @param {number} currentBalance - current customer balance
   * @param {number} saleAmount - amount of sale
   * @returns {number}
   */
  static addSale(currentBalance, saleAmount) {
    return Math.round((currentBalance || 0) + Math.round(saleAmount || 0));
  }

  /**
   * Calculate new balance after a payment is made
   * When we pay someone: balance decreases
   * 
   * @param {number} currentBalance - current account balance
   * @param {number} paymentAmount - amount paid
   * @returns {number}
   */
  static makePayment(currentBalance, paymentAmount) {
    return Math.round((currentBalance || 0) - Math.round(paymentAmount || 0));
  }

  /**
   * Calculate new balance after a payment is received
   * When someone pays us: balance decreases
   * 
   * @param {number} currentBalance - current account balance
   * @param {number} paymentAmount - amount received
   * @returns {number}
   */
  static receivePayment(currentBalance, paymentAmount) {
    return Math.round((currentBalance || 0) - Math.round(paymentAmount || 0));
  }

  /**
   * Get balance type description for display
   * @param {string} accountType - 'supplier', 'customer', 'employee', 'vehicle'
   * @param {number} balance - current account balance
   * @returns {string} - 'Payable', 'Receivable', or 'Settled'
   */
  static getBalanceType(accountType, balance) {
    if (balance === 0) return 'Settled';
    if (this.isPayable(accountType, balance)) return 'Payable';
    if (this.isReceivable(accountType, balance)) return 'Receivable';
    return 'Unknown';
  }

  /**
   * Get balance color for display (Tailwind classes)
   * @param {string} accountType - 'supplier', 'customer', 'employee', 'vehicle'
   * @param {number} balance - current account balance
   * @returns {string} - color class name
   */
  static getBalanceColor(accountType, balance) {
    if (balance === 0) return 'gray';
    if (this.isPayable(accountType, balance)) return 'red'; // We owe = red (debt)
    if (this.isReceivable(accountType, balance)) return 'green'; // They owe = green (asset)
    return 'gray';
  }

  /**
   * Create a payable/receivable entry from an account
   * @param {Object} account - account object with id, name, current_balance
   * @param {string} accountType - 'supplier', 'customer', 'employee', 'vehicle'
   * @param {Object} additionalInfo - extra info like vehicle, driver, etc.
   * @returns {Object|null} - payable/receivable entry or null if balance is 0
   */
  static createPayableReceivableEntry(account, accountType, additionalInfo = {}) {
    const balance = account.current_balance || account.currentBalance || 0;
    
    if (balance === 0) return null;

    const entry = {
      account_type: accountType,
      account_id: account.id,
      account_name: account.name || account.plate_number || account.plateNumber,
      balance: this.getAbsoluteAmount(balance),
      balance_type: this.isPayable(accountType, balance) ? 'payable' : 'receivable',
      ...additionalInfo
    };

    // Add description
    if (this.isPayable(accountType, balance)) {
      entry.description = `Payment due to ${entry.account_name}`;
      entry.payer = 'Business';
      entry.receiver = entry.account_name;
    } else {
      entry.description = `Payment due from ${entry.account_name}`;
      entry.payer = entry.account_name;
      entry.receiver = 'Business';
    }

    return entry;
  }

  /**
   * Calculate total payables from all accounts
   * @param {Object} accounts - object with customers, suppliers, employees, vehicles arrays
   * @returns {number}
   */
  static getTotalPayables(accounts) {
    let total = 0;

    // Suppliers with positive balance
    if (accounts.suppliers) {
      total += accounts.suppliers.reduce((sum, supplier) => {
        const balance = supplier.current_balance || supplier.currentBalance || 0;
        return sum + (balance > 0 ? balance : 0);
      }, 0);
    }

    // Customers with negative balance
    if (accounts.customers) {
      total += accounts.customers.reduce((sum, customer) => {
        const balance = customer.current_balance || customer.currentBalance || 0;
        return sum + (balance < 0 ? Math.abs(balance) : 0);
      }, 0);
    }

    // Employees with positive balance
    if (accounts.employees) {
      total += accounts.employees.reduce((sum, employee) => {
        const balance = employee.current_balance || employee.currentBalance || 0;
        return sum + (balance > 0 ? balance : 0);
      }, 0);
    }

    // Vehicles with positive balance
    if (accounts.vehicles) {
      total += accounts.vehicles.reduce((sum, vehicle) => {
        const balance = vehicle.current_balance || vehicle.currentBalance || 0;
        return sum + (balance > 0 ? balance : 0);
      }, 0);
    }

    return Math.round(total);
  }

  /**
   * Calculate total receivables from all accounts
   * @param {Object} accounts - object with customers, suppliers, employees, vehicles arrays
   * @returns {number}
   */
  static getTotalReceivables(accounts) {
    let total = 0;

    // Suppliers with negative balance
    if (accounts.suppliers) {
      total += accounts.suppliers.reduce((sum, supplier) => {
        const balance = supplier.current_balance || supplier.currentBalance || 0;
        return sum + (balance < 0 ? Math.abs(balance) : 0);
      }, 0);
    }

    // Customers with positive balance
    if (accounts.customers) {
      total += accounts.customers.reduce((sum, customer) => {
        const balance = customer.current_balance || customer.currentBalance || 0;
        return sum + (balance > 0 ? balance : 0);
      }, 0);
    }

    // Employees with negative balance
    if (accounts.employees) {
      total += accounts.employees.reduce((sum, employee) => {
        const balance = employee.current_balance || employee.currentBalance || 0;
        return sum + (balance < 0 ? Math.abs(balance) : 0);
      }, 0);
    }

    // Vehicles with negative balance
    if (accounts.vehicles) {
      total += accounts.vehicles.reduce((sum, vehicle) => {
        const balance = vehicle.current_balance || vehicle.currentBalance || 0;
        return sum + (balance < 0 ? Math.abs(balance) : 0);
      }, 0);
    }

    return Math.round(total);
  }
}

// Export for both CommonJS and ES6
if (typeof module !== 'undefined' && module.exports) {
  module.exports = BalanceHelper;
}

export default BalanceHelper;

