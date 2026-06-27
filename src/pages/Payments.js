import React, { useState, useEffect } from 'react';
import { formatCurrency, formatCurrencyCompact, formatNumberCompact } from '../utils/currency';
import { PlusIcon, PencilIcon, TrashIcon, MagnifyingGlassIcon, CreditCardIcon, CalendarIcon, CurrencyDollarIcon, UserIcon, CheckCircleIcon } from '@heroicons/react/24/outline';

const Payments = () => {
  const [payments, setPayments] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [bankAccounts, setBankAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingPayment, setEditingPayment] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedType, setSelectedType] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('');
  const [dateRange, setDateRange] = useState({ start: '', end: '' });
  const [errors, setErrors] = useState({});

  const [formData, setFormData] = useState({
    type: '',
    reference: '',
    amount: '',
    paymentMethod: '',
    date: '',
    status: 'pending',
    customerId: '',
    supplierId: '',
    bankAccountId: '',
    description: '',
    receiptNumber: '',
    notes: ''
  });

  const paymentTypes = [
    'Customer Payment', 'Supplier Payment', 'Salary Payment', 'Expense Payment', 'Other'
  ];

  const paymentMethods = [
    'Cash', 'Bank Transfer', 'Credit Card', 'Debit Card', 'Check', 'Digital Wallet', 'Mobile Money'
  ];

  const statuses = [
    'pending', 'processing', 'completed', 'failed', 'cancelled'
  ];

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      if (window.electronAPI) {
        const [paymentsData, customersData, suppliersData, banksData] = await Promise.all([
          window.electronAPI.storageGetAll('payments'),
          window.electronAPI.storageGetAll('customers'),
          window.electronAPI.storageGetAll('suppliers'),
          window.electronAPI.storageGetAll('bank_accounts')
        ]);
        setPayments(paymentsData);
        setCustomers(customersData);
        setSuppliers(suppliersData);
        setBankAccounts((banksData || []).filter(b => b.isOwner));
      } else {
        console.error('Electron API not available - cannot load payments data');
        setPayments([]);
        setCustomers([]);
        setSuppliers([]);
        setBankAccounts([]);
      }
      setLoading(false);
    } catch (error) {
      console.error('Error loading data:', error);
      setLoading(false);
    }
  };

  const validateForm = () => {
    const newErrors = {};

    // Required field validation
    if (!formData.type) newErrors.type = 'Payment type is required';
    if (!formData.reference.trim()) newErrors.reference = 'Reference is required';
    if (!formData.amount) newErrors.amount = 'Amount is required';
    if (!formData.paymentMethod) newErrors.paymentMethod = 'Payment method is required';
    if (!formData.date) newErrors.date = 'Date is required';
    if (!formData.bankAccountId) newErrors.bankAccountId = 'Owner Bank is required';

    // Amount validation
    if (formData.amount && (isNaN(formData.amount) || parseFloat(formData.amount) <= 0)) {
      newErrors.amount = 'Please enter a valid amount greater than 0';
    }

    // Date validation
    if (formData.date && new Date(formData.date) > new Date()) {
      newErrors.date = 'Date cannot be in the future';
    }

    // Customer/Supplier validation based on type
    if (formData.type === 'Customer Payment' && !formData.customerId) {
      newErrors.customerId = 'Customer is required for customer payments';
    }
    if (formData.type === 'Supplier Payment' && !formData.supplierId) {
      newErrors.supplierId = 'Supplier is required for supplier payments';
    }

    // Bank balance validation for outgoing payments (Supplier Payment)
    if (!newErrors.bankAccountId && formData.type === 'Supplier Payment' && formData.amount) {
      const bank = bankAccounts.find(b => b.id === parseInt(formData.bankAccountId));
      const bankBalance = bank ? (bank.currentBalance || bank.current_balance || 0) : 0;
      const amt = parseFloat(formData.amount) || 0;
      if (amt > bankBalance) {
        newErrors.amount = `Insufficient bank balance. Available: ${formatCurrency(bankBalance)}`;
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!validateForm()) {
      return;
    }

    try {
      if (editingPayment) {
        // Update existing payment
        if (window.electronAPI) {
          const updatedPayment = await window.electronAPI.storageUpdate('payments', editingPayment.id, formData);
          const updatedPayments = payments.map(payment =>
            payment.id === editingPayment.id ? updatedPayment : payment
          );
          setPayments(updatedPayments);
        } else {
          // Fallback for development
          const updatedPayments = payments.map(payment =>
            payment.id === editingPayment.id
              ? { ...payment, ...formData, updated_at: new Date().toISOString() }
              : payment
          );
          setPayments(updatedPayments);
        }
      } else {
        // Add new payment
        const newPaymentData = {
          ...formData,
          amount: parseFloat(formData.amount) || 0,
          customerId: formData.customerId ? parseInt(formData.customerId) : null,
          supplierId: formData.supplierId ? parseInt(formData.supplierId) : null,
          bank_account_id: formData.bankAccountId ? parseInt(formData.bankAccountId) : null
        };

        if (window.electronAPI) {
          const newPayment = await window.electronAPI.storageCreate('payments', newPaymentData);
          setPayments([...payments, newPayment]);
        } else {
          // Fallback for development
          const newPayment = {
            id: Date.now(),
            ...newPaymentData,
            created_at: new Date().toISOString()
          };
          setPayments([...payments, newPayment]);
        }
      }
      
      setShowForm(false);
      setEditingPayment(null);
      setFormData({
        type: '',
        reference: '',
        amount: '',
        paymentMethod: '',
        date: '',
        status: 'pending',
        customerId: '',
        supplierId: '',
        bankAccountId: '',
        description: '',
        receiptNumber: '',
        notes: ''
      });
      setErrors({});
    } catch (error) {
      console.error('Error saving payment:', error);
    }
  };

  const handleEdit = (payment) => {
    setEditingPayment(payment);
    setFormData({
      type: payment.type,
      reference: payment.reference,
      amount: payment.amount.toString(),
      paymentMethod: payment.paymentMethod,
      date: payment.date,
      status: payment.status,
      customerId: payment.customerId ? payment.customerId.toString() : '',
      supplierId: payment.supplierId ? payment.supplierId.toString() : '',
      bankAccountId: payment.bank_account_id ? payment.bank_account_id.toString() : '',
      description: payment.description,
      receiptNumber: payment.receiptNumber,
      notes: payment.notes
    });
    setErrors({});
    setShowForm(true);
  };

  const handleDelete = async (paymentId) => {
    if (window.confirm('Are you sure you want to delete this payment?')) {
      try {
        if (window.electronAPI) {
          await window.electronAPI.storageDelete('payments', paymentId);
        }
        setPayments(payments.filter(payment => payment.id !== paymentId));
      } catch (error) {
        console.error('Error deleting payment:', error);
      }
    }
  };

  const handleInputChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    
    // Clear error when user starts typing
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: '' }));
    }

    // Reset customer/supplier when type changes
    if (field === 'type') {
      setFormData(prev => ({ 
        ...prev, 
        [field]: value,
        customerId: '',
        supplierId: ''
      }));
    }
  };

  const getCustomerName = (customerId) => {
    const customer = customers.find(c => c.id === customerId);
    return customer ? customer.name : 'Unknown Customer';
  };

  const getSupplierName = (supplierId) => {
    const supplier = suppliers.find(s => s.id === supplierId);
    return supplier ? supplier.name : 'Unknown Supplier';
  };

  const filteredPayments = payments.filter(payment => {
    const matchesSearch = 
      payment.reference.toLowerCase().includes(searchTerm.toLowerCase()) ||
      payment.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
      payment.receiptNumber.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesType = !selectedType || payment.type === selectedType;
    const matchesStatus = !selectedStatus || payment.status === selectedStatus;
    const matchesDateRange = !dateRange.start || !dateRange.end || 
      (new Date(payment.date) >= new Date(dateRange.start) && 
       new Date(payment.date) <= new Date(dateRange.end));
    return matchesSearch && matchesType && matchesStatus && matchesDateRange;
  });

  const totalPayments = filteredPayments.reduce((sum, payment) => sum + payment.amount, 0);
  const completedPayments = filteredPayments.filter(payment => payment.status === 'completed');
  const totalCompleted = completedPayments.reduce((sum, payment) => sum + payment.amount, 0);
  const pendingPayments = filteredPayments.filter(payment => payment.status === 'pending');
  const totalPending = pendingPayments.reduce((sum, payment) => sum + payment.amount, 0);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Payments</h1>
          <p className="text-gray-600">Track and manage all payment transactions</p>
        </div>
        <button
          onClick={() => setShowForm(true)}
          className="btn-primary flex items-center space-x-2 hover:bg-primary-700 transition-colors duration-200"
        >
          <PlusIcon className="w-5 h-5" />
          <span>Add Payment</span>
        </button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="bg-white p-6 rounded-lg shadow-lg border border-gray-200">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <div className="w-8 h-8 bg-green-100 rounded-full flex items-center justify-center">
                <CurrencyDollarIcon className="w-5 h-5 text-green-600" />
              </div>
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Total Payments</p>
              <p className="text-2xl font-bold text-gray-900">{formatCurrencyCompact(totalPayments)}</p>
            </div>
          </div>
        </div>
        <div className="bg-white p-6 rounded-lg shadow-lg border border-gray-200">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center">
                <CheckCircleIcon className="w-5 h-5 text-blue-600" />
              </div>
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Completed</p>
              <p className="text-2xl font-bold text-gray-900">{formatCurrencyCompact(totalCompleted)}</p>
            </div>
          </div>
        </div>
        <div className="bg-white p-6 rounded-lg shadow-lg border border-gray-200">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <div className="w-8 h-8 bg-yellow-100 rounded-full flex items-center justify-center">
                <CreditCardIcon className="w-5 h-5 text-yellow-600" />
              </div>
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Pending</p>
              <p className="text-2xl font-bold text-gray-900">{formatCurrencyCompact(totalPending)}</p>
            </div>
          </div>
        </div>
        <div className="bg-white p-6 rounded-lg shadow-lg border border-gray-200">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <div className="w-8 h-8 bg-purple-100 rounded-full flex items-center justify-center">
                <UserIcon className="w-5 h-5 text-purple-600" />
              </div>
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Total Records</p>
              <p className="text-2xl font-bold text-gray-900">{formatNumberCompact(filteredPayments.length)}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Search and Filters */}
      <div className="grid grid-cols-1 md:grid-cols-6 gap-4">
        <div className="relative">
          <MagnifyingGlassIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
          <input
            type="text"
            placeholder="Search payments..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all duration-200"
          />
        </div>
        <select
          value={selectedType}
          onChange={(e) => setSelectedType(e.target.value)}
          className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all duration-200"
        >
          <option value="">All Types</option>
          {paymentTypes.map(type => (
            <option key={type} value={type}>{type}</option>
          ))}
        </select>
        <select
          value={selectedStatus}
          onChange={(e) => setSelectedStatus(e.target.value)}
          className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all duration-200"
        >
          <option value="">All Statuses</option>
          {statuses.map(status => (
            <option key={status} value={status}>{status.charAt(0).toUpperCase() + status.slice(1)}</option>
          ))}
        </select>
        <input
          type="date"
          value={dateRange.start}
          onChange={(e) => setDateRange({ ...dateRange, start: e.target.value })}
          className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all duration-200"
          placeholder="Start Date"
        />
        <input
          type="date"
          value={dateRange.end}
          onChange={(e) => setDateRange({ ...dateRange, end: e.target.value })}
          className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all duration-200"
          placeholder="End Date"
        />
      </div>

      {/* Payment Form */}
      {showForm && (
        <div className="bg-white p-6 rounded-lg shadow-lg border border-gray-200">
          <h3 className="text-lg font-medium text-gray-900 mb-6">
            {editingPayment ? 'Edit Payment' : 'Add New Payment'}
          </h3>
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Basic Information */}
            <div className="border-b border-gray-200 pb-6">
              <h4 className="text-md font-medium text-gray-900 mb-4 flex items-center">
                <CreditCardIcon className="w-5 h-5 mr-2" />
                Basic Information
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Payment Type *</label>
                  <select
                    value={formData.type}
                    onChange={(e) => handleInputChange('type', e.target.value)}
                    className={`w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all duration-200 ${
                      errors.type ? 'border-red-500' : 'border-gray-300'
                    }`}
                  >
                    <option value="">Select Payment Type</option>
                    {paymentTypes.map(type => (
                      <option key={type} value={type}>{type}</option>
                    ))}
                  </select>
                  {errors.type && (
                    <p className="mt-1 text-sm text-red-600">{errors.type}</p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Reference *</label>
                  <input
                    type="text"
                    value={formData.reference}
                    onChange={(e) => handleInputChange('reference', e.target.value)}
                    className={`w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all duration-200 ${
                      errors.reference ? 'border-red-500' : 'border-gray-300'
                    }`}
                    placeholder="Invoice/PO number"
                  />
                  {errors.reference && (
                    <p className="mt-1 text-sm text-red-600">{errors.reference}</p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Amount *</label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-500">$</span>
                    <input
                      type="number"
                      step="1"
                      value={formData.amount}
                      onChange={(e) => handleInputChange('amount', e.target.value)}
                      className={`w-full pl-8 pr-3 py-2 border rounded-md focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all duration-200 ${
                        errors.amount ? 'border-red-500' : 'border-gray-300'
                      }`}
                      placeholder="0.00"
                    />
                  </div>
                  {errors.amount && (
                    <p className="mt-1 text-sm text-red-600">{errors.amount}</p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Payment Method *</label>
                  <select
                    value={formData.paymentMethod}
                    onChange={(e) => handleInputChange('paymentMethod', e.target.value)}
                    className={`w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all duration-200 ${
                      errors.paymentMethod ? 'border-red-500' : 'border-gray-300'
                    }`}
                  >
                    <option value="">Select Payment Method</option>
                    {paymentMethods.map(method => (
                      <option key={method} value={method}>{method}</option>
                    ))}
                  </select>
                  {errors.paymentMethod && (
                    <p className="mt-1 text-sm text-red-600">{errors.paymentMethod}</p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Owner Bank *</label>
                  <select
                    value={formData.bankAccountId}
                    onChange={(e) => handleInputChange('bankAccountId', e.target.value)}
                    className={`w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all duration-200 ${
                      errors.bankAccountId ? 'border-red-500' : 'border-gray-300'
                    }`}
                  >
                    <option value="">Select Owner Bank</option>
                    {bankAccounts.map(bank => (
                      <option key={bank.id} value={bank.id}>
                        {bank.accountName || bank.name} ({formatCurrency(bank.currentBalance || bank.current_balance || 0)})
                      </option>
                    ))}
                  </select>
                  {errors.bankAccountId && (
                    <p className="mt-1 text-sm text-red-600">{errors.bankAccountId}</p>
                  )}
                </div>
              </div>
            </div>

            {/* Customer/Supplier Selection */}
            <div className="border-b border-gray-200 pb-6">
              <h4 className="text-md font-medium text-gray-900 mb-4 flex items-center">
                <UserIcon className="w-5 h-5 mr-2" />
                Customer/Supplier Information
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {formData.type === 'Customer Payment' && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Customer *</label>
                    <select
                      value={formData.customerId}
                      onChange={(e) => handleInputChange('customerId', e.target.value)}
                      className={`w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all duration-200 ${
                        errors.customerId ? 'border-red-500' : 'border-gray-300'
                      }`}
                    >
                      <option value="">Select Customer</option>
                      {customers.map(customer => (
                        <option key={customer.id} value={customer.id}>{customer.name}</option>
                      ))}
                    </select>
                    {errors.customerId && (
                      <p className="mt-1 text-sm text-red-600">{errors.customerId}</p>
                    )}
                  </div>
                )}
                {formData.type === 'Supplier Payment' && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Supplier *</label>
                    <select
                      value={formData.supplierId}
                      onChange={(e) => handleInputChange('supplierId', e.target.value)}
                      className={`w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all duration-200 ${
                        errors.supplierId ? 'border-red-500' : 'border-gray-300'
                      }`}
                    >
                      <option value="">Select Supplier</option>
                      {suppliers.map(supplier => (
                        <option key={supplier.id} value={supplier.id}>{supplier.name}</option>
                      ))}
                    </select>
                    {errors.supplierId && (
                      <p className="mt-1 text-sm text-red-600">{errors.supplierId}</p>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Date and Status */}
            <div className="border-b border-gray-200 pb-6">
              <h4 className="text-md font-medium text-gray-900 mb-4 flex items-center">
                <CalendarIcon className="w-5 h-5 mr-2" />
                Date and Status
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Date *</label>
                  <input
                    type="date"
                    value={formData.date}
                    onChange={(e) => handleInputChange('date', e.target.value)}
                    className={`w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all duration-200 ${
                      errors.date ? 'border-red-500' : 'border-gray-300'
                    }`}
                  />
                  {errors.date && (
                    <p className="mt-1 text-sm text-red-600">{errors.date}</p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Status</label>
                  <select
                    value={formData.status}
                    onChange={(e) => handleInputChange('status', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all duration-200"
                  >
                    {statuses.map(status => (
                      <option key={status} value={status}>{status.charAt(0).toUpperCase() + status.slice(1)}</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Additional Information */}
            <div className="border-b border-gray-200 pb-6">
              <h4 className="text-md font-medium text-gray-900 mb-4">Additional Information</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Description</label>
                  <input
                    type="text"
                    value={formData.description}
                    onChange={(e) => handleInputChange('description', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all duration-200"
                    placeholder="Payment description"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Receipt Number</label>
                  <input
                    type="text"
                    value={formData.receiptNumber}
                    onChange={(e) => handleInputChange('receiptNumber', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all duration-200"
                    placeholder="Receipt number"
                  />
                </div>
              </div>
              <div className="mt-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">Notes</label>
                <textarea
                  value={formData.notes}
                  onChange={(e) => handleInputChange('notes', e.target.value)}
                  rows={3}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all duration-200"
                  placeholder="Additional notes"
                />
              </div>
            </div>

            {/* Form Actions */}
            <div className="flex justify-end space-x-3 pt-4">
              <button
                type="button"
                onClick={() => {
                  setShowForm(false);
                  setEditingPayment(null);
                  setFormData({
                    type: '',
                    reference: '',
                    amount: '',
                    paymentMethod: '',
                    date: '',
                    status: 'pending',
                    customerId: '',
                    supplierId: '',
                    bankAccountId: '',
                    description: '',
                    receiptNumber: '',
                    notes: ''
                  });
                  setErrors({});
                }}
                className="px-6 py-2 text-gray-700 bg-gray-100 rounded-md hover:bg-gray-200 transition-colors duration-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-6 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700 transition-colors duration-200"
              >
                {editingPayment ? 'Update Payment' : 'Add Payment'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Payments Table */}
      <div className="bg-white rounded-lg shadow-lg overflow-hidden border border-gray-200">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Payment</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Type</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Amount</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Date</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {filteredPayments.map((payment) => (
                <tr key={payment.id} className="hover:bg-gray-50 transition-colors duration-150">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center">
                      <div className="flex-shrink-0 h-10 w-10">
                        <div className="h-10 w-10 rounded-full bg-green-100 flex items-center justify-center">
                          <CreditCardIcon className="w-5 h-5 text-green-600" />
                        </div>
                      </div>
                      <div className="ml-4">
                        <div className="text-sm font-medium text-gray-900">{payment.reference}</div>
                        <div className="text-sm text-gray-500">{payment.description}</div>
                        <div className="text-sm text-gray-500">
                          {payment.type === 'Customer Payment' && payment.customerId && 
                           `Customer: ${getCustomerName(payment.customerId)}`}
                          {payment.type === 'Supplier Payment' && payment.supplierId && 
                           `Supplier: ${getSupplierName(payment.supplierId)}`}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className="inline-flex px-2 py-1 text-xs font-semibold rounded-full bg-blue-100 text-blue-800">
                      {payment.type}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    <div className="font-medium">{formatCurrency(payment.amount)}</div>
                    <div className="text-gray-500">{payment.paymentMethod}</div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    {new Date(payment.date).toLocaleDateString()}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                      payment.status === 'completed' ? 'bg-green-100 text-green-800' :
                      payment.status === 'pending' ? 'bg-yellow-100 text-yellow-800' :
                      payment.status === 'processing' ? 'bg-blue-100 text-blue-800' :
                      payment.status === 'failed' ? 'bg-red-100 text-red-800' :
                      'bg-gray-100 text-gray-800'
                    }`}>
                      {payment.status.charAt(0).toUpperCase() + payment.status.slice(1)}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                    <div className="flex space-x-2">
                      <button
                        onClick={() => handleEdit(payment)}
                        className="text-indigo-600 hover:text-indigo-900 transition-colors duration-150"
                        title="Edit Payment"
                      >
                        <PencilIcon className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDelete(payment.id)}
                        className="text-red-600 hover:text-red-900 transition-colors duration-150"
                        title="Delete Payment"
                      >
                        <TrashIcon className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {filteredPayments.length === 0 && (
          <div className="text-center py-12">
            <CreditCardIcon className="mx-auto h-12 w-12 text-gray-400" />
            <h3 className="mt-2 text-sm font-medium text-gray-900">No payments found</h3>
            <p className="mt-1 text-sm text-gray-500">
              {searchTerm || selectedType || selectedStatus ? 'Try adjusting your search or filter criteria.' : 'Get started by adding your first payment.'}
            </p>
            {!searchTerm && !selectedType && !selectedStatus && (
              <div className="mt-6">
                <button
                  onClick={() => setShowForm(true)}
                  className="btn-primary"
                >
                  <PlusIcon className="w-5 h-5 mr-2" />
                  Add Payment
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default Payments;
