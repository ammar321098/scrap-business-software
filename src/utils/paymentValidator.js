/**
 * Payment Validation Utility
 * 
 * Prevents payments that exceed available account balance
 */

class PaymentValidator {
  /**
   * Check if a payment amount is valid based on account balance
   * @param {number} paymentAmount - The amount to be paid
   * @param {number} accountBalance - Current balance in the account
   * @param {string} accountType - Type of account ('cash', 'bank')
   * @returns {{valid: boolean, error: string, availableBalance: number}}
   */
  static validatePayment(paymentAmount, accountBalance, accountType = 'cash') {
    const amount = Math.round(parseFloat(paymentAmount) || 0);
    const balance = Math.round(parseFloat(accountBalance) || 0);

    // Validation result object
    const result = {
      valid: false,
      error: '',
      availableBalance: balance
    };

    // Check if amount is valid
    if (amount <= 0) {
      result.error = 'Payment amount must be greater than zero';
      return result;
    }

    // Check if sufficient balance exists
    if (amount > balance) {
      const accountName = accountType === 'cash' ? 'Cash' : 'Bank Account';
      result.error = `Insufficient balance in ${accountName}. Available: ${balance}, Required: ${amount}`;
      return result;
    }

    // Payment is valid
    result.valid = true;
    return result;
  }

  /**
   * Validate payment before processing
   * Shows user-friendly error messages
   * 
   * @param {Object} params - Payment parameters
   * @param {number} params.amount - Payment amount
   * @param {Object} params.account - Account object with current_balance
   * @param {Function} params.onError - Error callback function
   * @returns {boolean} - true if valid, false if invalid
   */
  static validateAndNotify({ amount, account, onError }) {
    if (!account) {
      if (onError) onError('Please select a payment account');
      return false;
    }

    const accountType = account.account_type || account.accountType || 'cash';
    const accountBalance = account.current_balance || account.currentBalance || 0;
    const accountName = account.name || account.account_name || account.accountName || 'Account';

    const validation = this.validatePayment(amount, accountBalance, accountType);

    if (!validation.valid) {
      if (onError) {
        onError(`${validation.error}\n\nAccount: ${accountName}\nAvailable Balance: Rs. ${validation.availableBalance.toLocaleString()}`);
      }
      return false;
    }

    return true;
  }

  /**
   * Validate bank constraints for a payment
   * @param {Object} params
   * @param {number|string} params.amount - Payment amount
   * @param {Object} params.bankAccount - Bank account object
   * @param {'outgoing'|'incoming'} params.direction - Payment direction
   * @param {Function} params.onError - Error callback
   * @returns {boolean}
   */
  static validateBankPayment({ amount, bankAccount, direction = 'outgoing', onError }) {
    if (!bankAccount) {
      if (onError) onError('Please select an Owner Bank account');
      return false;
    }

    const isOwner = !!(bankAccount.isOwner);
    if (!isOwner) {
      if (onError) onError('Selected bank account is not marked as Owner Bank');
      return false;
    }

    const numericAmount = Math.round(parseFloat(amount) || 0);
    if (numericAmount <= 0) {
      if (onError) onError('Payment amount must be greater than zero');
      return false;
    }

    if (direction === 'outgoing') {
      const bankBalance = Math.round(parseFloat(bankAccount.current_balance || bankAccount.currentBalance || 0));
      if (numericAmount > bankBalance) {
        if (onError) onError(this.getInsufficientBalanceMessage(numericAmount, bankBalance, bankAccount.account_name || bankAccount.accountName || 'Owner Bank'));
        return false;
      }
    }

    return true;
  }

  /**
   * Get formatted error message for insufficient balance
   * @param {number} required - Required amount
   * @param {number} available - Available balance
   * @param {string} accountName - Name of the account
   * @returns {string}
   */
  static getInsufficientBalanceMessage(required, available, accountName) {
    const shortfall = Math.round(required - available);
    return `Insufficient balance in ${accountName}.\n\n` +
           `Required: Rs. ${required.toLocaleString()}\n` +
           `Available: Rs. ${available.toLocaleString()}\n` +
           `Shortfall: Rs. ${shortfall.toLocaleString()}`;
  }

  /**
   * Validate multiple payments (batch validation)
   * @param {Array} payments - Array of payment objects
   * @param {Object} account - Account to pay from
   * @returns {{valid: boolean, errors: Array, totalAmount: number}}
   */
  static validateBatchPayments(payments, account) {
    const totalAmount = payments.reduce((sum, p) => sum + (parseFloat(p.amount) || 0), 0);
    const accountBalance = parseFloat(account.current_balance || account.currentBalance || 0);

    const validation = this.validatePayment(totalAmount, accountBalance, account.account_type);

    return {
      valid: validation.valid,
      errors: validation.valid ? [] : [validation.error],
      totalAmount: Math.round(totalAmount),
      availableBalance: Math.round(accountBalance)
    };
  }
}

// Export for both CommonJS and ES6
if (typeof module !== 'undefined' && module.exports) {
  module.exports = PaymentValidator;
}

export default PaymentValidator;

