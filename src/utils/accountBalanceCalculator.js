/**
 * Account Balance Calculator
 * 
 * STANDARD ACCOUNTING APPROACH:
 * =============================
 * 
 * Account balances should be CALCULATED from individual Payables/Receivables entries,
 * not stored directly. This ensures:
 * - Single source of truth
 * - No data sync issues
 * - Proper audit trail
 * - Standard accounting compliance
 * 
 * RULES:
 * - Customers: Positive balance = Receivable (they owe us)
 * - Suppliers: Positive balance = Payable (we owe them)
 * - Balance = SUM of all unpaid PR entries for the account
 */

class AccountBalanceCalculator {
  /**
   * Calculate account balance from Payables/Receivables entries
   * @param {Array} prEntries - Array of payables/receivables entries
   * @param {string} accountType - 'customer', 'supplier', 'employee', 'vehicle'
   * @returns {number} - Calculated balance (positive or negative)
   */
  static calculateBalanceFromPREntries(prEntries, accountType) {
    if (!prEntries || prEntries.length === 0) {
      return 0;
    }

    let balance = 0;

    prEntries.forEach(entry => {
      const balanceAmount = parseFloat(entry.balance_amount || 0);
      
      if (balanceAmount <= 0) {
        return; // Skip paid/zero entries
      }

      switch (accountType) {
        case 'customer':
          // For customers: receivable entries increase balance (they owe us)
          // payable entries decrease balance (we owe them)
          if (entry.type === 'receivable') {
            balance += balanceAmount;
          } else if (entry.type === 'payable') {
            balance -= balanceAmount;
          }
          break;

        case 'supplier':
        case 'employee':
        case 'vehicle':
          // For suppliers/employees/vehicles: payable entries increase balance (we owe them)
          // receivable entries decrease balance (they owe us)
          if (entry.type === 'payable') {
            balance += balanceAmount;
          } else if (entry.type === 'receivable') {
            balance -= balanceAmount;
          }
          break;

        default:
          console.warn(`Unknown account type: ${accountType}`);
      }
    });

    return Math.round(balance);
  }

  /**
   * Get all PR entries for an account
   * @param {Object} data - Storage data object
   * @param {string} accountType - 'customer', 'supplier', 'employee', 'vehicle'
   * @param {number} accountId - Account ID
   * @returns {Array} - Array of PR entries
   */
  static getAccountPREntries(data, accountType, accountId) {
    if (!data || !data.payables_receivables) {
      return [];
    }

    return data.payables_receivables.filter(pr => 
      pr.account_type === accountType && 
      pr.account_id === accountId &&
      (pr.status !== 'paid' && pr.status !== 'cancelled') // Only active entries
    );
  }

  /**
   * Calculate balance for a specific account
   * @param {Object} data - Storage data object
   * @param {string} accountType - 'customer', 'supplier', 'employee', 'vehicle'
   * @param {number} accountId - Account ID
   * @returns {number} - Calculated balance
   */
  static calculateAccountBalance(data, accountType, accountId) {
    const prEntries = this.getAccountPREntries(data, accountType, accountId);
    return this.calculateBalanceFromPREntries(prEntries, accountType);
  }

  /**
   * Validate stored balance against calculated balance
   * @param {Object} account - Account object with current_balance
   * @param {Object} data - Storage data object
   * @param {string} accountType - Account type
   * @returns {Object} - { isValid: boolean, stored: number, calculated: number, difference: number }
   */
  static validateBalance(account, data, accountType) {
    const storedBalance = parseFloat(account.current_balance || account.currentBalance || 0);
    const calculatedBalance = this.calculateAccountBalance(data, accountType, account.id);
    const difference = Math.abs(storedBalance - calculatedBalance);
    const isValid = difference < 1; // Allow 1 unit difference for rounding

    return {
      isValid,
      stored: storedBalance,
      calculated: calculatedBalance,
      difference,
      accountId: account.id,
      accountName: account.name || account.plate_number || 'Unknown',
      accountType
    };
  }

  /**
   * Sync stored balance with calculated balance
   * @param {Object} account - Account object
   * @param {Object} data - Storage data object
   * @param {string} accountType - Account type
   * @param {Function} updateFunction - Function to update account balance
   * @returns {Promise<Object>} - Validation result
   */
  static async syncBalance(account, data, accountType, updateFunction) {
    const validation = this.validateBalance(account, data, accountType);
    
    if (!validation.isValid && validation.difference >= 1) {
      console.warn(`Balance mismatch for ${accountType} ${account.id}:`, validation);
      
      // Auto-correct if difference is significant
      if (updateFunction) {
        try {
          await updateFunction(account.id, validation.calculated);
          console.log(`✅ Synced balance for ${accountType} ${account.id}: ${validation.stored} -> ${validation.calculated}`);
          validation.synced = true;
        } catch (error) {
          console.error(`❌ Failed to sync balance for ${accountType} ${account.id}:`, error);
          validation.synced = false;
          validation.error = error.message;
        }
      }
    }

    return validation;
  }

  /**
   * Convert opening balance to PR entry
   * @param {Object} account - Account object with opening_balance and opening_balance_date
   * @param {string} accountType - Account type
   * @returns {Object|null} - PR entry object or null if no opening balance
   */
  static createOpeningBalancePREntry(account, accountType) {
    const openingBalance = parseFloat(account.opening_balance || 0);
    const openingBalanceDate = account.opening_balance_date || account.created_at?.split('T')[0] || new Date().toISOString().split('T')[0];

    if (openingBalance === 0 || !openingBalanceDate) {
      return null;
    }

    // Determine type based on account type and balance sign
    let prType;
    if (accountType === 'customer') {
      prType = openingBalance > 0 ? 'receivable' : 'payable';
    } else {
      // supplier, employee, vehicle
      prType = openingBalance > 0 ? 'payable' : 'receivable';
    }

    return {
      id: `OPEN-${accountType}-${account.id}-${Date.now()}`,
      type: prType,
      account_type: accountType,
      account_id: account.id,
      invoice_number: `OPEN-BAL-${account.id}`,
      original_amount: Math.abs(openingBalance),
      paid_amount: 0,
      balance_amount: Math.abs(openingBalance),
      status: 'pending',
      due_date: openingBalanceDate,
      description: `Opening balance for ${account.name || account.plate_number || 'Account'}`,
      notes: 'Opening balance entry',
      created_at: openingBalanceDate,
      updated_at: openingBalanceDate,
      is_opening_balance: true
    };
  }

  /**
   * Get total payables from all accounts
   * @param {Object} data - Storage data object
   * @returns {number} - Total payables
   */
  static getTotalPayables(data) {
    if (!data || !data.payables_receivables) {
      return 0;
    }

    return data.payables_receivables
      .filter(pr => pr.type === 'payable' && pr.balance_amount > 0 && pr.status !== 'paid' && pr.status !== 'cancelled')
      .reduce((sum, pr) => sum + parseFloat(pr.balance_amount || 0), 0);
  }

  /**
   * Get total receivables from all accounts
   * @param {Object} data - Storage data object
   * @returns {number} - Total receivables
   */
  static getTotalReceivables(data) {
    if (!data || !data.payables_receivables) {
      return 0;
    }

    return data.payables_receivables
      .filter(pr => pr.type === 'receivable' && pr.balance_amount > 0 && pr.status !== 'paid' && pr.status !== 'cancelled')
      .reduce((sum, pr) => sum + parseFloat(pr.balance_amount || 0), 0);
  }
}

// Export for both CommonJS and ES6
if (typeof module !== 'undefined' && module.exports) {
  module.exports = AccountBalanceCalculator;
}

export default AccountBalanceCalculator;






