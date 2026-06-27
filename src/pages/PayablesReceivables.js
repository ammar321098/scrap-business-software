import React, { useState, useEffect } from 'react';
import { formatCurrency } from '../utils/currency';
import { 
  ArrowUpIcon, 
  ArrowDownIcon,
  MagnifyingGlassIcon,
  PlusIcon,
  EyeIcon,
  PencilIcon,
  TrashIcon,
  ClockIcon,
  ExclamationTriangleIcon,
  CheckCircleIcon,
  XCircleIcon,
  BanknotesIcon,
  ChartBarIcon,
  CalendarIcon,
  UserIcon,
  TruckIcon,
  BuildingOfficeIcon,
  FunnelIcon,
  ArrowPathIcon
} from '@heroicons/react/24/outline';

const PayablesReceivables = () => {
  const [activeTab, setActiveTab] = useState('payables');
  const [payables, setPayables] = useState([]);
  const [receivables, setReceivables] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');
  const [filterPriority, setFilterPriority] = useState('all');
  const [showOverdueOnly, setShowOverdueOnly] = useState(false);
  const [showPaymentForm, setShowPaymentForm] = useState(false);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [showAgingAnalysis, setShowAgingAnalysis] = useState(false);
  const [selectedItem, setSelectedItem] = useState(null);
  const [paymentData, setPaymentData] = useState({
    amount: '',
    payment_date: new Date().toISOString().split('T')[0],
    payment_method: 'cash',
    reference_number: '',
    notes: ''
  });
  const [createData, setCreateData] = useState({
    type: 'payable',
    account_type: 'supplier',
    account_id: '',
    original_amount: '',
    due_date: '',
    description: '',
    notes: '',
    priority: 'normal'
  });
  const [dashboardSummary, setDashboardSummary] = useState({
    payables: { total: 0, count: 0, overdue: 0 },
    receivables: { total: 0, count: 0, overdue: 0 },
    overdue: { total: 0, count: 0 }
  });
  const [agingAnalysis, setAgingAnalysis] = useState([]);
  const [accounts, setAccounts] = useState({
    customers: [],
    suppliers: [],
    employees: [],
    vehicles: []
  });

  const tabs = [
    { id: 'payables', name: 'Payables', icon: ArrowUpIcon, color: 'red', description: 'Money we owe to others' },
    { id: 'receivables', name: 'Receivables', icon: ArrowDownIcon, color: 'green', description: 'Money others owe to us' },
    { id: 'aging', name: 'Aging Analysis', icon: ChartBarIcon, color: 'blue', description: 'Outstanding amounts by age' }
  ];

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      
      // Load payables and receivables
      const payablesReceivables = await window.electronAPI?.getPayablesReceivables?.() || { payables: [], receivables: [] };
      
      // Ensure we have arrays
      const payablesList = Array.isArray(payablesReceivables.payables) ? payablesReceivables.payables : [];
      const receivablesList = Array.isArray(payablesReceivables.receivables) ? payablesReceivables.receivables : [];
      
      setPayables(payablesList);
      setReceivables(receivablesList);
      
      // Load dashboard summary
      const summary = await window.electronAPI?.getDashboardPayablesReceivables?.() || dashboardSummary;
      setDashboardSummary(summary);
      
      // Load aging analysis
      const aging = await window.electronAPI?.getAgingAnalysis?.() || [];
      setAgingAnalysis(aging);
      
      // Load accounts for dropdowns
      const customers = await window.electronAPI?.getCustomers?.() || [];
      const suppliers = await window.electronAPI?.getSuppliers?.() || [];
      const employees = await window.electronAPI?.getEmployees?.() || [];
      const vehicles = await window.electronAPI?.getVehicles?.() || [];
      
      setAccounts({ customers, suppliers, employees, vehicles });
      
    } catch (error) {
      console.error('Error loading payables/receivables:', error);
    } finally {
      setLoading(false);
    }
  };

  const handlePayment = async (e) => {
    e.preventDefault();
    try {
      const amount = parseFloat(paymentData.amount);
      
      if (!selectedItem || amount <= 0) {
        alert('Please enter a valid amount');
        return;
      }

      // Record payment
      await window.electronAPI?.recordPayment?.({
        payable_receivable_id: selectedItem.id,
        amount: amount,
        payment_date: paymentData.payment_date,
        payment_method: paymentData.payment_method,
        reference_number: paymentData.reference_number,
        notes: paymentData.notes
      });

      // Reload data
      await loadData();
      setShowPaymentForm(false);
      setSelectedItem(null);
      setPaymentData({
        amount: '',
        payment_date: new Date().toISOString().split('T')[0],
        payment_method: 'cash',
        reference_number: '',
        notes: ''
      });
      
      alert('Payment recorded successfully');
    } catch (error) {
      console.error('Error processing payment:', error);
      alert('Error processing payment. Please try again.');
    }
  };

  const handleCreatePayableReceivable = async (e) => {
    e.preventDefault();
    try {
      if (!createData.account_id || !createData.original_amount) {
        alert('Please select an account and enter an amount');
        return;
      }

      await window.electronAPI?.createPayableReceivable?.(createData);

      // Reload data
      await loadData();
      setShowCreateForm(false);
      setCreateData({
        type: 'payable',
        account_type: 'supplier',
        account_id: '',
        original_amount: '',
        due_date: '',
        description: '',
        notes: '',
        priority: 'normal'
      });
      
      alert('Payable/Receivable created successfully');
    } catch (error) {
      console.error('Error creating payable/receivable:', error);
      alert('Error creating payable/receivable. Please try again.');
    }
  };

  const getCurrentData = () => {
    if (activeTab === 'aging') {
      return agingAnalysis;
    }
    return activeTab === 'payables' ? payables : receivables;
  };

  const filteredData = getCurrentData().filter(item => {
    const matchesSearch = item.account_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         item.description?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         item.invoice_number?.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesType = filterType === 'all' || item.account_type === filterType;
    const matchesStatus = filterStatus === 'all' || item.status === filterStatus;
    const matchesPriority = filterPriority === 'all' || item.priority === filterPriority;
    
    const isOverdue = showOverdueOnly ? 
      (item.due_date && new Date(item.due_date) < new Date() && item.status !== 'paid') : true;
    
    return matchesSearch && matchesType && matchesStatus && matchesPriority && isOverdue;
  });

  const getStatusIcon = (status) => {
    switch (status) {
      case 'paid': return <CheckCircleIcon className="w-5 h-5 text-green-500" />;
      case 'partial': return <ClockIcon className="w-5 h-5 text-yellow-500" />;
      case 'overdue': return <ExclamationTriangleIcon className="w-5 h-5 text-red-500" />;
      case 'pending': return <ClockIcon className="w-5 h-5 text-blue-500" />;
      default: return <XCircleIcon className="w-5 h-5 text-gray-500" />;
    }
  };

  const getPriorityColor = (priority) => {
    switch (priority) {
      case 'urgent': return 'bg-red-100 text-red-800';
      case 'high': return 'bg-orange-100 text-orange-800';
      case 'normal': return 'bg-blue-100 text-blue-800';
      case 'low': return 'bg-gray-100 text-gray-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getAccountIcon = (accountType) => {
    switch (accountType) {
      case 'customer': return <UserIcon className="w-5 h-5" />;
      case 'supplier': return <BuildingOfficeIcon className="w-5 h-5" />;
      case 'employee': return <UserIcon className="w-5 h-5" />;
      case 'vehicle': return <TruckIcon className="w-5 h-5" />;
      default: return <UserIcon className="w-5 h-5" />;
    }
  };

  const getAccountOptions = () => {
    const accountType = createData.account_type;
    return accounts[accountType + 's'] || [];
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading payables and receivables...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Payables & Receivables Management</h1>
          <p className="text-gray-600">Comprehensive tracking of money owed to and by your business</p>
        </div>
        <div className="flex space-x-3">
          <button
            onClick={() => setShowAgingAnalysis(true)}
            className="flex items-center px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
          >
            <ChartBarIcon className="w-5 h-5 mr-2" />
            Aging Analysis
          </button>
          <button
            onClick={() => setShowCreateForm(true)}
            className="flex items-center px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700"
          >
            <PlusIcon className="w-5 h-5 mr-2" />
            Create New
          </button>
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
                  {formatCurrency(dashboardSummary.payables.total)}
                </dd>
                <dd className="text-sm text-red-600">
                  {dashboardSummary.payables.overdue} overdue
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
                  {formatCurrency(dashboardSummary.receivables.total)}
                </dd>
                <dd className="text-sm text-red-600">
                  {dashboardSummary.receivables.overdue} overdue
                </dd>
              </dl>
            </div>
          </div>
        </div>

        <div className="bg-white p-6 rounded-lg shadow border-l-4 border-orange-500">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <ExclamationTriangleIcon className="h-8 w-8 text-orange-500" />
            </div>
            <div className="ml-5 w-0 flex-1">
              <dl>
                <dt className="text-sm font-medium text-gray-500 truncate">Overdue Amount</dt>
                <dd className="text-lg font-medium text-gray-900">
                  {formatCurrency(dashboardSummary.overdue.total)}
                </dd>
                <dd className="text-sm text-orange-600">
                  {dashboardSummary.overdue.count} items
                </dd>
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
                {tab.id === 'payables' ? payables.length : 
                 tab.id === 'receivables' ? receivables.length : 
                 agingAnalysis.length}
              </span>
            </button>
          ))}
        </nav>
      </div>

      {/* Search and Filters */}
      <div className="bg-white p-4 rounded-lg shadow">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
          <div className="relative">
            <MagnifyingGlassIcon className="w-5 h-5 absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              placeholder="Search..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10 pr-4 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent w-full"
            />
          </div>
          
          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className="border border-gray-300 rounded-md px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          >
            <option value="all">All Types</option>
            <option value="customer">Customers</option>
            <option value="supplier">Suppliers</option>
            <option value="employee">Employees</option>
            <option value="vehicle">Vehicles</option>
          </select>

          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="border border-gray-300 rounded-md px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          >
            <option value="all">All Status</option>
            <option value="pending">Pending</option>
            <option value="partial">Partial</option>
            <option value="paid">Paid</option>
            <option value="overdue">Overdue</option>
          </select>

          <select
            value={filterPriority}
            onChange={(e) => setFilterPriority(e.target.value)}
            className="border border-gray-300 rounded-md px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          >
            <option value="all">All Priority</option>
            <option value="urgent">Urgent</option>
            <option value="high">High</option>
            <option value="normal">Normal</option>
            <option value="low">Low</option>
          </select>

          <div className="flex items-center">
            <input
              type="checkbox"
              id="overdue-only"
              checked={showOverdueOnly}
              onChange={(e) => setShowOverdueOnly(e.target.checked)}
              className="mr-2"
            />
            <label htmlFor="overdue-only" className="text-sm text-gray-700">
              Overdue Only
            </label>
          </div>
        </div>
      </div>

      {/* Data Table */}
      <div className="bg-white rounded-lg shadow overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Account
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Invoice/Ref
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Amount
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Due Date
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Status
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Priority
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {filteredData.map((item, index) => (
                <tr key={`${item.account_type}-${item.account_id}-${index}`} className="hover:bg-gray-50">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center">
                      <div className="flex-shrink-0">
                        {getAccountIcon(item.account_type)}
                      </div>
                      <div className="ml-4">
                      <div className="text-sm font-medium text-gray-900">{item.account_name}</div>
                        <div className="text-sm text-gray-500">{item.account_contact}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm text-gray-900">{item.invoice_number || 'N/A'}</div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm font-medium text-gray-900">
                      {formatCurrency(item.balance_amount || item.total_outstanding || 0)}
                    </div>
                    {item.paid_amount > 0 && (
                      <div className="text-sm text-gray-500">
                        Paid: {formatCurrency(item.paid_amount)}
                      </div>
                    )}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm text-gray-900">
                      {item.due_date ? new Date(item.due_date).toLocaleDateString() : 'N/A'}
                    </div>
                    {item.days_overdue > 0 && (
                      <div className="text-sm text-red-600">
                        {item.days_overdue} days overdue
                      </div>
                    )}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center">
                      {getStatusIcon(item.status)}
                      <span className="ml-2 text-sm text-gray-900 capitalize">{item.status}</span>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getPriorityColor(item.priority)}`}>
                      {item.priority}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                    <div className="flex space-x-2">
                    <button
                      onClick={() => {
                          setSelectedItem(item);
                        setShowPaymentForm(true);
                      }}
                        className="text-blue-600 hover:text-blue-900"
                        title="Record Payment"
                      >
                        <BanknotesIcon className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => {
                          // View details
                          console.log('View details for:', item);
                        }}
                        className="text-gray-600 hover:text-gray-900"
                        title="View Details"
                      >
                        <EyeIcon className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => {
                          // Edit item
                          console.log('Edit item:', item);
                        }}
                        className="text-yellow-600 hover:text-yellow-900"
                        title="Edit"
                      >
                        <PencilIcon className="w-4 h-4" />
                    </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Payment Form Modal */}
      {showPaymentForm && selectedItem && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
          <div className="relative top-20 mx-auto p-5 border w-11/12 md:w-3/4 lg:w-1/2 shadow-lg rounded-md bg-white">
            <div className="mt-3">
              <h3 className="text-lg font-medium text-gray-900 mb-4">
                Record Payment - {selectedItem.account_name}
              </h3>
              
              <div className="mb-4 p-4 bg-gray-50 rounded-md">
                <div className="text-sm text-gray-600">Outstanding Balance:</div>
                <div className="text-lg font-medium text-gray-900">
                  {formatCurrency(selectedItem.balance_amount)}
                </div>
              </div>
              
              <form onSubmit={handlePayment} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700">Payment Amount *</label>
                  <input
                    type="number"
                    step="1"
                    required
                    max={selectedItem.balance_amount}
                    value={paymentData.amount}
                    onChange={(e) => setPaymentData({...paymentData, amount: e.target.value})}
                    className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700">Payment Date *</label>
                  <input
                    type="date"
                    required
                    value={paymentData.payment_date}
                    onChange={(e) => setPaymentData({...paymentData, payment_date: e.target.value})}
                    className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700">Payment Method</label>
                  <select
                    value={paymentData.payment_method}
                    onChange={(e) => setPaymentData({...paymentData, payment_method: e.target.value})}
                    className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="cash">Cash</option>
                    <option value="bank_transfer">Bank Transfer</option>
                    <option value="check">Check</option>
                    <option value="credit_card">Credit Card</option>
                    <option value="other">Other</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700">Reference Number</label>
                  <input
                    type="text"
                    value={paymentData.reference_number}
                    onChange={(e) => setPaymentData({...paymentData, reference_number: e.target.value})}
                    className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700">Notes</label>
                  <textarea
                    value={paymentData.notes}
                    onChange={(e) => setPaymentData({...paymentData, notes: e.target.value})}
                    rows={3}
                    className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div className="flex justify-end space-x-3 pt-4">
                  <button
                    type="button"
                    onClick={() => {
                      setShowPaymentForm(false);
                      setSelectedItem(null);
                    }}
                    className="px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
                  >
                    Record Payment
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Create Form Modal */}
      {showCreateForm && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
          <div className="relative top-20 mx-auto p-5 border w-11/12 md:w-3/4 lg:w-1/2 shadow-lg rounded-md bg-white">
            <div className="mt-3">
              <h3 className="text-lg font-medium text-gray-900 mb-4">
                Create New Payable/Receivable
              </h3>
              
              <form onSubmit={handleCreatePayableReceivable} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Type *</label>
                    <select
                      value={createData.type}
                      onChange={(e) => setCreateData({...createData, type: e.target.value})}
                      className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="payable">Payable (We owe them)</option>
                      <option value="receivable">Receivable (They owe us)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700">Account Type *</label>
                    <select
                      value={createData.account_type}
                      onChange={(e) => setCreateData({...createData, account_type: e.target.value, account_id: ''})}
                      className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="customer">Customer</option>
                      <option value="supplier">Supplier</option>
                      <option value="employee">Employee</option>
                      <option value="vehicle">Vehicle</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700">Account *</label>
                  <select
                    value={createData.account_id}
                    onChange={(e) => setCreateData({...createData, account_id: e.target.value})}
                    className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="">Select Account</option>
                    {getAccountOptions().map(account => (
                      <option key={account.id} value={account.id}>
                        {account.name} ({account.phone || account.plate_number || 'N/A'})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Amount *</label>
                    <input
                      type="number"
                      step="1"
                      required
                      value={createData.original_amount}
                      onChange={(e) => setCreateData({...createData, original_amount: e.target.value})}
                      className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700">Due Date</label>
                    <input
                      type="date"
                      value={createData.due_date}
                      onChange={(e) => setCreateData({...createData, due_date: e.target.value})}
                      className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700">Description</label>
                  <input
                    type="text"
                    value={createData.description}
                    onChange={(e) => setCreateData({...createData, description: e.target.value})}
                    className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700">Priority</label>
                  <select
                    value={createData.priority}
                    onChange={(e) => setCreateData({...createData, priority: e.target.value})}
                    className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="low">Low</option>
                    <option value="normal">Normal</option>
                    <option value="high">High</option>
                    <option value="urgent">Urgent</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700">Notes</label>
                  <textarea
                    value={createData.notes}
                    onChange={(e) => setCreateData({...createData, notes: e.target.value})}
                    rows={3}
                    className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div className="flex justify-end space-x-3 pt-4">
                  <button
                    type="button"
                    onClick={() => setShowCreateForm(false)}
                    className="px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700"
                  >
                    Create
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Aging Analysis Modal */}
      {showAgingAnalysis && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
          <div className="relative top-20 mx-auto p-5 border w-11/12 md:w-4/5 lg:w-3/4 shadow-lg rounded-md bg-white">
            <div className="mt-3">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg font-medium text-gray-900">Aging Analysis</h3>
                <button
                  onClick={() => setShowAgingAnalysis(false)}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <XCircleIcon className="w-6 h-6" />
                </button>
              </div>
              
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Account</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">0-30 Days</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">31-60 Days</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">61-90 Days</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Over 90 Days</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Total</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {agingAnalysis.map((item, index) => (
                      <tr key={index} className="hover:bg-gray-50">
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="text-sm font-medium text-gray-900">{item.account_name}</div>
                          <div className="text-sm text-gray-500">{item.account_type}</div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          {formatCurrency(item.current_0_30)}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          {formatCurrency(item.days_31_60)}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          {formatCurrency(item.days_61_90)}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          {formatCurrency(item.days_over_90)}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                          {formatCurrency(item.total_outstanding)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PayablesReceivables;