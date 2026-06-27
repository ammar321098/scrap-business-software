import React, { useState, useEffect } from 'react';
import { formatCurrency } from '../../utils/currency';
import withConfirmDialog from '../../components/withConfirmDialog';
import Pagination from '../../components/Pagination';
import SearchFilters from '../../components/SearchFilters';
import TableActions from '../../components/TableActions';
import { exportToCSV, printData } from '../../components/ActionButtons';
import AccountDetailView from '../../components/AccountDetailView';
const salaryCalculationService = require('../../services/salaryCalculationService');
import { 
  UserGroupIcon, 
  PlusIcon,
  PencilIcon,
  TrashIcon,
  EyeIcon,
  CurrencyDollarIcon,
} from '@heroicons/react/24/outline';

const Employees = ({ confirmDialog }) => {
  const [employees, setEmployees] = useState([]);
  const [payablesReceivables, setPayablesReceivables] = useState({ payables: [], receivables: [] });
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState(null);
  const [showStatement, setShowStatement] = useState(false);
  const [selectedEmployeeForStatement, setSelectedEmployeeForStatement] = useState(null);
  const [showIncrementForm, setShowIncrementForm] = useState(false);
  const [selectedEmployeeForIncrement, setSelectedEmployeeForIncrement] = useState(null);
  const [salaryIncrements, setSalaryIncrements] = useState([]);
  const [incrementFormData, setIncrementFormData] = useState({
    incrementDate: new Date().toISOString().split('T')[0],
    newSalary: '',
    notes: ''
  });
  
  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(25);
  const [selectedItems, setSelectedItems] = useState([]);
  
  // Advanced filters state
  const [filters, setFilters] = useState({
    type: '',
    balanceType: '',
    status: '',
    dateRange: { from: '', to: '' },
    balanceRange: { min: '', max: '' }
  });
  
  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    address: '',
    type: 'payable',
    openingBalance: '',
    balanceType: 'nil',
    notes: '',
    position: '',
    salary: '',
    hireDate: '',
    status: 'active'
  });
  
  // Form validation state
  const [formErrors, setFormErrors] = useState({});

  useEffect(() => {
    loadData();
  }, []);

  // Clear advance salary when balance type is set to 'nil'
  useEffect(() => {
    if (formData.balanceType === 'nil') {
      setFormData(prev => ({ ...prev, openingBalance: '' }));
    }
  }, [formData.balanceType]);

  // Reset pagination when search term or filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, filters]);

  const loadData = async () => {
    try {
      setLoading(true);
      
      let employeesData = [];
      let payablesReceivablesData = { payables: [], receivables: [] };

      try {
        employeesData = await window.electronAPI?.getEmployees() || [];
      } catch (error) {
        console.error('Error loading employees:', error);
      }

      try {
        payablesReceivablesData = await window.electronAPI?.getPayablesReceivables?.() || { payables: [], receivables: [] };
      } catch (error) {
        console.error('Error loading payables/receivables:', error);
      }

      let incrementsData = [];
      try {
        // Check if the API method exists before calling
        if (window.electronAPI && typeof window.electronAPI.getSalaryIncrements === 'function') {
          incrementsData = await window.electronAPI.getSalaryIncrements() || [];
        } else {
          console.warn('getSalaryIncrements API not available. Please restart the application.');
          incrementsData = [];
        }
      } catch (error) {
        console.error('Error loading salary increments:', error);
        // Continue with empty array if there's an error
        incrementsData = [];
      }

      let transactionsData = [];
      try {
        transactionsData = await window.electronAPI?.getTransactions?.() || [];
      } catch (error) {
        console.error('Error loading transactions:', error);
      }

      setEmployees(Array.isArray(employeesData) ? employeesData : []);
      setPayablesReceivables(payablesReceivablesData);
      setSalaryIncrements(Array.isArray(incrementsData) ? incrementsData : []);
      setTransactions(Array.isArray(transactionsData) ? transactionsData : []);
    } catch (error) {
      console.error('Error loading employees:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    // Validate form before proceeding
    if (!validateForm()) {
      return;
    }
    
    const employeeName = formData.name;
    
    // Show confirmation dialog
    if (editingEmployee) {
      // Update confirmation
      confirmDialog.confirmUpdate({
        title: 'Update Employee',
        message: `Are you sure you want to update "${employeeName}"?`,
        itemName: employeeName,
        onConfirm: async () => {
          try {
            // Process form data for update - allow advance salary changes
            let processedFormData = {
              name: formData.name,
              phone: formData.phone,
              address: formData.address,
              notes: formData.notes,
              position: formData.position,
              salary: formData.salary ? parseFloat(formData.salary) : 0,
              hireDate: formData.hireDate
            };
            
            // Process advance salary (opening balance) based on balance type
            if (formData.balanceType === 'nil') {
              processedFormData.opening_balance = 0;
              processedFormData.opening_balance_type = 'nil';
            } else {
              // Convert advance salary to number, or 0 if empty
              const openingBalanceValue = formData.openingBalance ? parseFloat(formData.openingBalance) : 0;
              processedFormData.opening_balance = openingBalanceValue > 0 ? openingBalanceValue : 0;
              processedFormData.opening_balance_type = formData.balanceType;
            }
            
            const updateResult = await window.electronAPI?.updateEmployee?.(editingEmployee.id, processedFormData);
            
            if (updateResult !== false) {
              await loadData();
              setShowForm(false);
              setEditingEmployee(null);
              resetForm();
            } else {
              throw new Error('Update operation failed');
            }
          } catch (error) {
            console.error('Error saving employee:', error);
            alert('Error saving employee. Please try again.');
          }
        }
      });
    } else {
      // Save confirmation for new employee
      confirmDialog.confirmSave({
        title: 'Add New Employee',
        message: `Are you sure you want to add a new employee "${employeeName}"?`,
        itemName: employeeName,
        onConfirm: async () => {
          try {
            // Process advance salary based on balance type for new employees
            let processedFormData = { ...formData };
            
            if (formData.balanceType === 'nil') {
              processedFormData.openingBalance = '';
            }
            
            const addResult = await window.electronAPI?.addEmployee?.(processedFormData);
            
            if (addResult) {
              await loadData();
              setShowForm(false);
              setEditingEmployee(null);
              resetForm();
            } else {
              throw new Error('Add operation failed');
            }
          } catch (error) {
            console.error('Error saving employee:', error);
            alert('Error saving employee. Please try again.');
          }
        }
      });
    }
  };

  const handleEdit = (employee) => {
    setEditingEmployee(employee);
    
    // Get advance salary (opening balance) - try multiple field name variations
    let openingBalance = parseFloat(employee.opening_balance || employee.openingBalance || 0);
    let openingBalanceType = employee.opening_balance_type || employee.openingBalanceType || 'nil';
    
    // If advance salary is 0 or nil, try to get from payables/receivables (fallback for accounts created before migration)
    if ((openingBalance === 0 || openingBalanceType === 'nil') && payablesReceivables) {
      const openingPR = [...payablesReceivables.payables, ...payablesReceivables.receivables].find(pr => 
        pr.account_type === 'employee' && 
        pr.account_id === employee.id && 
        pr.invoice_number && 
        pr.invoice_number.startsWith('OPEN-BAL-EMP-') &&
        pr.paid_amount === 0 &&
        pr.balance_amount === pr.original_amount
      );
      
      if (openingPR) {
        openingBalance = parseFloat(openingPR.original_amount || 0);
        openingBalanceType = openingPR.type || 'nil';
      }
    }
    
    // Format hire date for input field (YYYY-MM-DD)
    let hireDate = employee.hire_date || employee.hireDate || '';
    if (hireDate && hireDate !== '') {
      const dateObj = new Date(hireDate);
      if (!isNaN(dateObj.getTime())) {
        hireDate = dateObj.toISOString().split('T')[0];
      }
    }
    
    setFormData({
      name: employee.name || '',
      phone: employee.phone || '',
      address: employee.address || '',
      type: openingBalanceType === 'nil' ? 'payable' : openingBalanceType,
      openingBalance: openingBalanceType === 'nil' ? '' : (openingBalance > 0 ? openingBalance.toString() : ''),
      balanceType: openingBalanceType,
      notes: employee.notes || '',
      position: employee.position || '',
      salary: employee.salary ? employee.salary.toString() : '',
      hireDate: hireDate,
      status: employee.status || 'active'
    });
    setShowForm(true);
  };

  const handleIncrementSalary = (employee) => {
    setSelectedEmployeeForIncrement(employee);
    setIncrementFormData({
      incrementDate: new Date().toISOString().split('T')[0],
      newSalary: '',
      notes: ''
    });
    setShowIncrementForm(true);
  };

  const handleIncrementSubmit = async (e) => {
    e.preventDefault();
    
    if (!selectedEmployeeForIncrement) return;
    
    const newSalary = parseFloat(incrementFormData.newSalary);
    const oldSalary = parseFloat(selectedEmployeeForIncrement.salary) || 0;
    
    if (!newSalary || newSalary <= 0) {
      alert('Please enter a valid new salary amount');
      return;
    }
    
    if (newSalary <= oldSalary) {
      alert('New salary must be greater than current salary');
      return;
    }
    
    const incrementAmount = newSalary - oldSalary;
    const incrementPercentage = ((incrementAmount / oldSalary) * 100).toFixed(2);
    
    confirmDialog.confirmUpdate({
      title: 'Confirm Salary Increment',
      message: `Are you sure you want to increment salary for "${selectedEmployeeForIncrement.name}"?\n\nCurrent Salary: ${formatCurrency(oldSalary)}\nNew Salary: ${formatCurrency(newSalary)}\nIncrement: ${formatCurrency(incrementAmount)} (${incrementPercentage}%)`,
      itemName: selectedEmployeeForIncrement.name,
      onConfirm: async () => {
        try {
          const incrementData = {
            employee_id: selectedEmployeeForIncrement.id,
            increment_date: incrementFormData.incrementDate,
            old_salary: oldSalary,
            new_salary: newSalary,
            increment_amount: incrementAmount,
            increment_percentage: parseFloat(incrementPercentage),
            notes: incrementFormData.notes || null
          };
          
          await window.electronAPI?.addSalaryIncrement?.(incrementData);
          alert('Salary incremented successfully!');
          await loadData();
          setShowIncrementForm(false);
          setSelectedEmployeeForIncrement(null);
          setIncrementFormData({
            incrementDate: new Date().toISOString().split('T')[0],
            newSalary: '',
            notes: ''
          });
        } catch (error) {
          console.error('Error incrementing salary:', error);
          alert(`Error incrementing salary: ${error.message || 'Unknown error'}. Please try again.`);
        }
      }
    });
  };

  // Check if employee has any transactions (salary payments or other transactions)
  const hasTransactions = (employeeId) => {
    // Check for transactions (salary payments or other)
    const hasTrans = transactions.some(txn => 
      (txn.from_account_type === 'employee' && (txn.from_account_id === employeeId || txn.from_account_id == employeeId)) ||
      (txn.to_account_type === 'employee' && (txn.to_account_id === employeeId || txn.to_account_id == employeeId)) ||
      txn.is_salary_payment === true
    );
    
    // Check for payables/receivables (excluding opening balance entries)
    const hasPR = [...payablesReceivables.payables, ...payablesReceivables.receivables].some(pr => 
      pr.account_type === 'employee' && 
      pr.account_id === employeeId &&
      pr.invoice_number && 
      !pr.invoice_number.startsWith('OPEN-BAL-EMP-')
    );
    
    // Check for salary increments
    const hasIncrements = salaryIncrements.some(inc => inc.employee_id === employeeId);
    
    return hasTrans || hasPR || hasIncrements;
  };

  const handleDelete = async (employee) => {
    const employeeId = employee.id || employee.employee_id;
    
    if (!confirmDialog || !confirmDialog.confirmDelete || !employeeId) {
      console.error('Missing required dependencies for delete operation');
      return;
    }
    
    // Check if employee has transactions
    const hasTrans = hasTransactions(employeeId);
    const warningMessage = hasTrans 
      ? `⚠️ WARNING: This employee has existing transactions (salary payments, increments, or payables).\n\nDeleting will:\n- Remove all salary increments\n- Remove all salary payments\n- Remove all related payables/receivables entries\n- Remove balance change history\n- Clear transaction references\n\nAre you sure you want to delete "${employee.name}"? This action cannot be undone.`
      : `Are you sure you want to delete "${employee.name}"? This action cannot be undone.`;
    
    try {
      confirmDialog.confirmDelete({
        title: 'Delete Employee',
        message: warningMessage,
        itemName: employee.name,
        onConfirm: async () => {
          try {
            const deleteResult = await window.electronAPI?.deleteEmployee?.(employeeId);
            
            if (deleteResult !== false) {
              await loadData();
              confirmDialog.confirmAction({
                title: 'Success',
                message: `Employee "${employee.name}" has been deleted successfully.`,
                type: 'success',
                confirmText: 'OK',
                onConfirm: () => {}
              });
            } else {
              throw new Error('Delete operation failed');
            }
          } catch (error) {
            console.error('Error deleting employee:', error);
            confirmDialog.confirmAction({
              title: 'Delete Failed',
              message: `Error deleting employee: ${error.message || 'Unknown error'}`,
              type: 'danger',
              confirmText: 'OK',
              onConfirm: () => {}
            });
          }
        }
      });
    } catch (error) {
      console.error('Error showing confirmation dialog:', error);
      confirmDialog.confirmAction({
        title: 'Dialog Error',
        message: 'Error showing confirmation dialog. Please try again.',
        type: 'danger',
        confirmText: 'OK',
        onConfirm: () => {}
      });
    }
  };

  // Validation functions
  const validateName = (name) => {
    if (!name || name.trim() === '') {
      return 'Name is required';
    }
    if (/\d/.test(name)) {
      return 'Name cannot contain numbers';
    }
    if (name.trim().length < 2) {
      return 'Name must be at least 2 characters long';
    }
    return '';
  };

  const validatePhone = (phone) => {
    if (!phone || phone.trim() === '') {
      return '';
    }
    const cleanPhone = phone.replace(/\D/g, '');
    if (cleanPhone.length < 10) {
      return 'Phone number must be at least 10 digits';
    }
    if (cleanPhone.length > 15) {
      return 'Phone number cannot exceed 15 digits';
    }
    return '';
  };

  const validateAmount = (amount, fieldName, isRequired = false) => {
    if (!amount || amount === '') {
      if (isRequired) {
        return `${fieldName} is required`;
      }
      return '';
    }
    const numAmount = parseFloat(amount);
    if (isNaN(numAmount)) {
      return `${fieldName} must be a valid number`;
    }
    if (numAmount < 0) {
      return `${fieldName} cannot be negative`;
    }
    if (numAmount > 999999999) {
      return `${fieldName} cannot exceed 999,999,999`;
    }
    return '';
  };

  const validateBalanceType = (balanceType, openingBalance) => {
    if (balanceType === 'nil') {
      return '';
    }
    if (balanceType === 'receivable' || balanceType === 'payable') {
      if (!openingBalance || openingBalance === '') {
        return 'Advance salary amount is required when balance type is selected';
      }
      const amountError = validateAmount(openingBalance, 'Advance salary');
      if (amountError) {
        return amountError;
      }
    }
    return '';
  };

  const validateHireDate = (hireDate) => {
    if (!hireDate || hireDate.trim() === '') {
      return 'Hire date is required for salary calculation';
    }
    // Compare date strings directly to avoid timezone issues
    const hireDateStr = hireDate.split('T')[0]; // Get YYYY-MM-DD part
    const today = new Date();
    const todayStr = today.toISOString().split('T')[0]; // Get YYYY-MM-DD part
    if (hireDateStr > todayStr) {
      return 'Hire date cannot be in the future';
    }
    return '';
  };

  const validateForm = () => {
    const errors = {};
    
    const nameError = validateName(formData.name);
    if (nameError) errors.name = nameError;
    
    const phoneError = validatePhone(formData.phone);
    if (phoneError) errors.phone = phoneError;
    
    // Validate advance salary for both new and edit modes
    const balanceTypeError = validateBalanceType(formData.balanceType, formData.openingBalance);
    if (balanceTypeError) errors.balanceType = balanceTypeError;
    
    // CRITICAL: Monthly salary is mandatory for salary calculation
    const salaryError = validateAmount(formData.salary, 'Monthly salary', true);
    if (salaryError) errors.salary = salaryError;
    
    // Validate hire date - required for salary calculation
    const hireDateError = validateHireDate(formData.hireDate);
    if (hireDateError) errors.hireDate = hireDateError;
    
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const resetForm = () => {
    setFormData({
      name: '',
      phone: '',
      address: '',
      type: 'payable',
      openingBalance: '',
      balanceType: 'nil',
      notes: '',
      position: '',
      salary: '',
      hireDate: '',
      status: 'active'
    });
    setFormErrors({});
  };

  // Advanced filtering logic
  const filteredEmployees = employees?.filter(employee => {
    const matchesSearch = !searchTerm || 
      employee.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      employee.phone?.includes(searchTerm) ||
      employee.address?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      employee.email?.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesType = !filters.type || employee.opening_balance_type === filters.type;
    const matchesBalanceType = !filters.balanceType || employee.balance_type === filters.balanceType;
    const matchesStatus = !filters.status; // Status column doesn't exist in employees table

    // Date range filter (for employees - hire date)
    const matchesDateRange = !filters.dateRange.from || !employee.hire_date || 
      new Date(employee.hire_date) >= new Date(filters.dateRange.from);
    const matchesDateRangeTo = !filters.dateRange.to || !employee.hire_date || 
      new Date(employee.hire_date) <= new Date(filters.dateRange.to);

    const currentBalance = parseFloat(employee.current_balance || 0);
    const matchesBalanceMin = !filters.balanceRange.min || currentBalance >= parseFloat(filters.balanceRange.min);
    const matchesBalanceMax = !filters.balanceRange.max || currentBalance <= parseFloat(filters.balanceRange.max);

    return matchesSearch && matchesType && matchesBalanceType && matchesStatus && 
           matchesDateRange && matchesDateRangeTo && matchesBalanceMin && matchesBalanceMax;
  }) || [];

  // Pagination logic
  const totalPages = Math.ceil(filteredEmployees.length / itemsPerPage);
  const safeCurrentPage = Math.min(currentPage, Math.max(1, totalPages));
  const startIndex = (safeCurrentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const paginatedEmployees = filteredEmployees.slice(startIndex, endIndex);

  // Filter options for employees
  const getFilterOptions = () => {
    return [
      {
        id: 'type',
        label: 'Type',
        type: 'select',
        value: filters.type,
        options: [
          { value: 'payable', label: 'Payable' },
          { value: 'receivable', label: 'Receivable' }
        ]
      },
      {
        id: 'balanceType',
        label: 'Balance Type',
        type: 'select',
        value: filters.balanceType,
        options: [
          { value: 'payable', label: 'Payable' },
          { value: 'receivable', label: 'Receivable' },
          { value: 'nil', label: 'Nil' }
        ]
      },
      {
        id: 'status',
        label: 'Status',
        type: 'select',
        value: filters.status,
        options: [
          { value: 'active', label: 'Active' },
          { value: 'inactive', label: 'Inactive' }
        ]
      },
      {
        id: 'dateRange',
        label: 'Hire Date Range',
        type: 'dateRange',
        value: filters.dateRange
      },
      {
        id: 'balanceRange',
        label: 'Balance Range',
        type: 'numberRange',
        value: filters.balanceRange
      }
    ];
  };

  // Handler functions
  const handlePageChange = (page) => {
    setCurrentPage(page);
  };

  const handleItemsPerPageChange = (newItemsPerPage) => {
    setItemsPerPage(newItemsPerPage);
    setCurrentPage(1);
  };

  const handleFilterChange = (filterId, value) => {
    setFilters(prev => ({
      ...prev,
      [filterId]: value
    }));
  };

  const handleClearFilters = () => {
    setFilters({
      type: '',
      balanceType: '',
      status: '',
      dateRange: { from: '', to: '' },
      balanceRange: { min: '', max: '' }
    });
  };

  const handleItemSelect = (employee, isSelected) => {
    if (isSelected) {
      setSelectedItems(prev => [...prev, employee]);
    } else {
      setSelectedItems(prev => prev.filter(item => item.id !== employee.id));
    }
  };

  const handleSelectAll = (isSelected) => {
    if (isSelected) {
      setSelectedItems([...paginatedEmployees]);
    } else {
      setSelectedItems([]);
    }
  };

  // Action handlers
  const handleBulkExport = () => {
    const dataToExport = selectedItems.length > 0 ? selectedItems : filteredEmployees;
    const filename = selectedItems.length > 0 ? 'selected_employees.csv' : 'employees.csv';
    
    const headers = ['Name', 'Phone', 'Position', 'Address', 'Salary', 'Advance Salary', 'Advance Salary Type', 'Current Balance', 'Status', 'Hire Date'];
    exportToCSV(dataToExport, filename, headers);
  };

  const handleBulkPrint = async () => {
    const dataToPrint = selectedItems.length > 0 ? selectedItems : filteredEmployees;
    const reportTitle = 'Employees Accounts Report';
    
    const printDataArray = dataToPrint.map(item => ({
      'Name': item.name || '',
      'Phone': item.phone || '',
      'Position': item.position || '',
      'Address': item.address || '',
      'Salary': formatCurrency(item.salary || 0),
      'Advance Salary': formatCurrency(item.opening_balance || item.openingBalance || 0),
      'Advance Salary Type': item.opening_balance_type || item.openingBalanceType || 'Nil',
      'Current Balance': formatCurrency(item.current_balance || 0),
      'Status': item.status || '',
      'Hire Date': item.hireDate || item.hire_date || ''
    }));
    
    try {
      await printData(reportTitle, printDataArray);
    } catch (error) {
      console.error('Print error:', error);
      alert('Error printing data. Please try again.');
    }
  };

  const handleViewAll = () => {
    setSelectedItems([]);
  };

  const getEmployeeBalance = (employee) => {
    return employee.current_balance || employee.currentBalance || 0;
  };

  const getBalanceColor = (employee) => {
    const balance = getEmployeeBalance(employee);
    if (balance === 0) return 'text-gray-600';
    
    if (employee.opening_balance_type === 'receivable') {
      return 'text-green-600';
    } else if (employee.opening_balance_type === 'payable') {
      return 'text-red-600';
    }
    
    return 'text-gray-600';
  };

  const getBalanceTypeText = (employee) => {
    if (employee.opening_balance_type === 'receivable') return 'Receivable (They owe us)';
    if (employee.opening_balance_type === 'payable') return 'Payable (We owe them)';
    return 'Balanced';
  };

  const showEmployeeStatement = (employee) => {
    setSelectedEmployeeForStatement(employee);
    setShowStatement(true);
  };

  const getEmployeePayablesReceivables = (employee) => {
    const payables = payablesReceivables.payables.filter(p => 
      p.account_type === 'employee' && p.account_id === employee.id
    );
    const receivables = payablesReceivables.receivables.filter(r => 
      r.account_type === 'employee' && r.account_id === employee.id
    );
    
    return { payables, receivables };
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading employees...</p>
        </div>
      </div>
    );
  }

  return (
    <>
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Employee Management</h1>
          <p className="text-gray-600">Manage all your employee accounts</p>
        </div>
        <button
          onClick={() => setShowForm(true)}
          className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 flex items-center space-x-2"
        >
          <PlusIcon className="w-5 h-5" />
          <span>Add Employee</span>
        </button>
      </div>

      {/* Search and Filter Bar */}
      <SearchFilters
        searchTerm={searchTerm}
        onSearchChange={setSearchTerm}
        filters={getFilterOptions()}
        onFilterChange={handleFilterChange}
        onClearFilters={handleClearFilters}
        placeholder="Search employees..."
        showAdvancedFilters={true}
      />

      {/* Table Actions */}
      <TableActions
        selectedItems={selectedItems}
        onBulkAction={handleBulkExport}
        onView={handleViewAll}
        onPrint={handleBulkPrint}
        onExport={handleBulkExport}
        availableActions={['view', 'print', 'export']}
        showBulkActions={true}
      />

      {/* Employees Table */}
      <div className="bg-white rounded-lg shadow overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  <input
                    type="checkbox"
                    checked={selectedItems.length === paginatedEmployees.length && paginatedEmployees.length > 0}
                    onChange={(e) => handleSelectAll(e.target.checked)}
                    className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                  />
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Employee Details
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Contact Info
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Employment Info
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Advance Salary
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Current Balance
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Date
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {paginatedEmployees.map((employee, index) => (
                <tr key={employee.id || employee.employee_id || `employee-${index}`} className="hover:bg-gray-50">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <input
                      type="checkbox"
                      checked={selectedItems.some(item => item.id === employee.id)}
                      onChange={(e) => handleItemSelect(employee, e.target.checked)}
                      className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                    />
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div>
                      <div className="text-sm font-medium text-gray-900">{employee.name}</div>
                      <div className="text-sm text-gray-500">{employee.notes}</div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div>
                      <div className="text-sm text-gray-900">{employee.phone}</div>
                      <div className="text-sm text-gray-500">{employee.address}</div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div>
                      <div className="text-sm text-gray-900">{employee.position}</div>
                      <div className="text-sm text-gray-500">PKR {employee.salary}/month</div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    {(() => {
                      // First try to get from employee record
                      let openingBalance = parseFloat(employee.opening_balance || employee.openingBalance || 0);
                      let openingBalanceType = employee.opening_balance_type || employee.openingBalanceType || 'nil';
                      
                      // If advance salary is 0 or nil, try to get from payables/receivables (fallback for accounts created before migration)
                      if ((openingBalance === 0 || openingBalanceType === 'nil') && payablesReceivables) {
                        const openingPR = [...payablesReceivables.payables, ...payablesReceivables.receivables].find(pr => 
                          pr.account_type === 'employee' && 
                          pr.account_id === employee.id && 
                          pr.invoice_number && 
                          pr.invoice_number.startsWith('OPEN-BAL-EMP-') &&
                          pr.paid_amount === 0 &&
                          pr.balance_amount === pr.original_amount
                        );
                        
                        if (openingPR) {
                          openingBalance = parseFloat(openingPR.original_amount || 0);
                          openingBalanceType = openingPR.type || 'nil';
                        }
                      }
                      
                      if (openingBalance === 0 || openingBalanceType === 'nil') {
                        return (
                          <div className="text-sm text-gray-500">
                            Nil
                          </div>
                        );
                      }
                      
                      const color = openingBalanceType === 'receivable' ? 'text-green-600' : 
                                   openingBalanceType === 'payable' ? 'text-red-600' : 'text-gray-600';
                      
                      return (
                        <>
                          <div className={`text-sm font-medium ${color}`}>
                            {formatCurrency(openingBalance)}
                          </div>
                          <div className="text-xs text-gray-500">
                            {openingBalanceType === 'receivable' ? 'Receivable' : 
                             openingBalanceType === 'payable' ? 'Payable' : 'Nil'}
                          </div>
                        </>
                      );
                    })()}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className={`text-sm font-medium ${getBalanceColor(employee)}`}>
                      {formatCurrency(Math.abs(getEmployeeBalance(employee)))}
                    </div>
                    <div className="text-xs text-gray-500">
                      Current
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    {(() => {
                      // For employees, prefer hire_date, then opening_balance_date, then created_at
                      let dateValue = employee.hire_date || employee.hireDate || '';
                      if (!dateValue) {
                        dateValue = employee.opening_balance_date || employee.openingBalanceDate || '';
                      }
                      // If no date, try to get from payables/receivables
                      if (!dateValue && payablesReceivables) {
                        const openingPR = [...payablesReceivables.payables, ...payablesReceivables.receivables].find(pr => 
                          pr.account_type === 'employee' && 
                          pr.account_id === employee.id && 
                          pr.invoice_number && 
                          pr.invoice_number.startsWith('OPEN-BAL-EMP-')
                        );
                        if (openingPR && openingPR.due_date) {
                          dateValue = openingPR.due_date;
                        }
                      }
                      // If still no date, use created_at
                      if (!dateValue) {
                        dateValue = employee.created_at || '';
                      }
                      if (dateValue) {
                        const dateObj = new Date(dateValue);
                        if (!isNaN(dateObj.getTime())) {
                          return (
                            <div className="text-sm text-gray-900">
                              {dateObj.toLocaleDateString()}
                            </div>
                          );
                        }
                      }
                      return (
                        <div className="text-sm text-gray-400">
                          N/A
                        </div>
                      );
                    })()}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                    <div className="flex space-x-2">
                      <button
                        onClick={() => showEmployeeStatement(employee)}
                        className="text-green-600 hover:text-green-900"
                        title="View Statement"
                      >
                        <EyeIcon className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleIncrementSalary(employee)}
                        className="text-purple-600 hover:text-purple-900"
                        title="Increment Salary"
                      >
                        <CurrencyDollarIcon className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleEdit(employee)}
                        className="text-blue-600 hover:text-blue-900"
                        title="Edit"
                      >
                        <PencilIcon className="w-4 h-4" />
                      </button>
                      <button
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          handleDelete(employee);
                        }}
                        className="text-red-600 hover:text-red-900"
                        title="Delete"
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
      </div>

      {/* Pagination */}
      <Pagination
        currentPage={safeCurrentPage}
        totalPages={totalPages}
        onPageChange={handlePageChange}
        itemsPerPage={itemsPerPage}
        totalItems={filteredEmployees.length}
        onItemsPerPageChange={handleItemsPerPageChange}
      />

      

      {/* Employee Detail View */}
      {showStatement && selectedEmployeeForStatement && (() => {
        const employeeIncrements = salaryIncrements.filter(inc => inc.employee_id === selectedEmployeeForStatement.id);
        const salaryCalc = salaryCalculationService.calculateAccumulatedSalary(
          selectedEmployeeForStatement, 
          transactions, 
          employeeIncrements
        );
        
        return (
          <AccountDetailView
            account={selectedEmployeeForStatement}
            accountType="employee"
            onClose={() => {
              setShowStatement(false);
              setSelectedEmployeeForStatement(null);
            }}
            transactions={transactions}
            payablesReceivables={payablesReceivables}
            salaryIncrements={employeeIncrements}
            salaryCalculation={salaryCalc}
          />
        );
      })()}

      {/* Salary Increment Form Modal */}
      {showIncrementForm && selectedEmployeeForIncrement && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
          <div className="relative top-20 mx-auto p-5 border w-11/12 md:w-3/4 lg:w-1/2 shadow-lg rounded-md bg-white">
            <div className="mt-3">
              <h3 className="text-lg font-medium text-gray-900 mb-4">
                Increment Salary - {selectedEmployeeForIncrement.name}
              </h3>
              
              <form onSubmit={handleIncrementSubmit} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Current Salary *
                  </label>
                  <input
                    type="text"
                    value={formatCurrency(selectedEmployeeForIncrement.salary || 0)}
                    disabled
                    className="w-full px-3 py-2 border border-gray-300 rounded-md bg-gray-100 text-gray-600"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Increment Date *
                  </label>
                  <input
                    type="date"
                    value={incrementFormData.incrementDate}
                    onChange={(e) => setIncrementFormData({ ...incrementFormData, incrementDate: e.target.value })}
                    max={new Date().toISOString().split('T')[0]}
                    required
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    New Salary *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min={parseFloat(selectedEmployeeForIncrement.salary || 0) + 0.01}
                    value={incrementFormData.newSalary}
                    onChange={(e) => setIncrementFormData({ ...incrementFormData, newSalary: e.target.value })}
                    placeholder="Enter new salary amount"
                    required
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500"
                  />
                  {incrementFormData.newSalary && parseFloat(incrementFormData.newSalary) > parseFloat(selectedEmployeeForIncrement.salary || 0) && (
                    <div className="mt-1 text-sm text-gray-600">
                      Increment: {formatCurrency(parseFloat(incrementFormData.newSalary) - parseFloat(selectedEmployeeForIncrement.salary || 0))} 
                      ({(((parseFloat(incrementFormData.newSalary) - parseFloat(selectedEmployeeForIncrement.salary || 0)) / parseFloat(selectedEmployeeForIncrement.salary || 0)) * 100).toFixed(2)}%)
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Notes
                  </label>
                  <textarea
                    value={incrementFormData.notes}
                    onChange={(e) => setIncrementFormData({ ...incrementFormData, notes: e.target.value })}
                    placeholder="Enter notes (optional)"
                    rows={3}
                    maxLength={200}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>

                {/* Show salary increment history */}
                {(() => {
                  const employeeIncrements = salaryIncrements.filter(inc => inc.employee_id === selectedEmployeeForIncrement.id);
                  if (employeeIncrements.length > 0) {
                    return (
                      <div className="mt-4 p-3 bg-gray-50 rounded-md">
                        <h4 className="text-sm font-medium text-gray-700 mb-2">Previous Increments:</h4>
                        <div className="space-y-1">
                          {employeeIncrements.slice(0, 5).map((inc, idx) => (
                            <div key={inc.id} className="text-xs text-gray-600">
                              {new Date(inc.increment_date).toLocaleDateString()}: {formatCurrency(inc.old_salary)} → {formatCurrency(inc.new_salary)} 
                              ({inc.increment_percentage ? `${inc.increment_percentage}%` : 'N/A'})
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  }
                  return null;
                })()}

                <div className="flex justify-end space-x-3 pt-4">
                  <button
                    type="button"
                    onClick={() => {
                      setShowIncrementForm(false);
                      setSelectedEmployeeForIncrement(null);
                      setIncrementFormData({
                        incrementDate: new Date().toISOString().split('T')[0],
                        newSalary: '',
                        notes: ''
                      });
                    }}
                    className="px-4 py-2 bg-gray-300 text-gray-700 rounded-md hover:bg-gray-400"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
                  >
                    Increment Salary
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>

    <div>
      {/* Form Modal */}
      {showForm && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
          <div className="relative top-20 mx-auto p-5 border w-11/12 md:w-3/4 lg:w-1/2 shadow-lg rounded-md bg-white">
            <div className="mt-3">
              <h3 className="text-lg font-medium text-gray-900 mb-4">
                {editingEmployee ? 'Edit' : 'Add'} Employee
              </h3>
              
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Name *</label>
                    <input
                      type="text"
                      required
                      value={formData.name}
                      onChange={(e) => {
                        const value = e.target.value;
                        if (!/\d/.test(value)) {
                          setFormData({...formData, name: value});
                          if (formErrors.name) {
                            setFormErrors({...formErrors, name: ''});
                          }
                        }
                      }}
                      className={`mt-1 block w-full border rounded-md px-3 py-2 focus:outline-none focus:ring-2 ${
                        formErrors.name 
                          ? 'border-red-300 focus:ring-red-500' 
                          : 'border-gray-300 focus:ring-blue-500'
                      }`}
                      placeholder="Enter full name (no numbers)"
                    />
                    {formErrors.name && (
                      <p className="mt-1 text-sm text-red-600">{formErrors.name}</p>
                    )}
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Phone</label>
                    <input
                      type="tel"
                      value={formData.phone}
                      onChange={(e) => {
                        const value = e.target.value;
                        setFormData({...formData, phone: value});
                        if (formErrors.phone) {
                          setFormErrors({...formErrors, phone: ''});
                        }
                      }}
                      className={`mt-1 block w-full border rounded-md px-3 py-2 focus:outline-none focus:ring-2 ${
                        formErrors.phone 
                          ? 'border-red-300 focus:ring-red-500' 
                          : 'border-gray-300 focus:ring-blue-500'
                      }`}
                      placeholder="e.g., +92 300 1234567"
                    />
                    {formErrors.phone && (
                      <p className="mt-1 text-sm text-red-600">{formErrors.phone}</p>
                    )}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700">Address</label>
                  <textarea
                    maxLength={50}
                    value={formData.address}
                    onChange={(e) => setFormData({...formData, address: e.target.value})}
                    rows={2}
                    className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="Enter your address (50 characters max)"
                  />
                </div>

                {/* Employment Info */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Position</label>
                    <input
                      type="text"
                      value={formData.position}
                      onChange={(e) => setFormData({...formData, position: e.target.value})}
                      className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">
                      Monthly Salary *
                    </label>
                    <input
                      type="number"
                      step="1"
                      min="0"
                      max="999999999"
                      required
                      value={formData.salary}
                      onChange={(e) => {
                        const value = e.target.value;
                        if (value === '' || /^\d+$/.test(value)) {
                          setFormData({...formData, salary: value});
                          if (formErrors.salary) {
                            setFormErrors({...formErrors, salary: ''});
                          }
                        }
                      }}
                      className={`mt-1 block w-full border rounded-md px-3 py-2 focus:outline-none focus:ring-2 ${
                        formErrors.salary 
                          ? 'border-red-300 focus:ring-red-500' 
                          : 'border-gray-300 focus:ring-blue-500'
                      }`}
                      placeholder="Enter monthly salary"
                    />
                    {formErrors.salary && (
                      <p className="mt-1 text-sm text-red-600">{formErrors.salary}</p>
                    )}
                    <p className="text-xs text-gray-500 mt-1">
                      Daily salary = Monthly salary ÷ 30 days.
                    </p>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">
                      Hire Date *
                    </label>
                    <input
                      type="date"
                      required
                      max={new Date().toISOString().split('T')[0]}
                      value={formData.hireDate}
                      onChange={(e) => {
                        const selectedDate = e.target.value;
                        const today = new Date().toISOString().split('T')[0];
                        // Only allow dates up to today
                        if (selectedDate <= today) {
                          setFormData({...formData, hireDate: selectedDate});
                          if (formErrors.hireDate) {
                            setFormErrors({...formErrors, hireDate: ''});
                          }
                        }
                      }}
                      className={`mt-1 block w-full border rounded-md px-3 py-2 focus:outline-none focus:ring-2 ${
                        formErrors.hireDate 
                          ? 'border-red-300 focus:ring-red-500' 
                          : 'border-gray-300 focus:ring-blue-500'
                      }`}
                    />
                    {formErrors.hireDate && (
                      <p className="mt-1 text-sm text-red-600">{formErrors.hireDate}</p>
                    )}
                    <p className="text-xs text-gray-500 mt-1">
                      Salary accrues daily from this date (cannot be a future date).
                    </p>
                  </div>
                </div>

                {/* Advance Salary Section */}
                <div className="border-t pt-4">
                  <h4 className="text-md font-medium text-gray-900 mb-3">Advance Salary</h4>
                  {editingEmployee && (
                    <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-md">
                      <p className="text-sm text-blue-800">
                        <strong>Note:</strong> You can edit advance salary details (balance type and amount) for this employee.
                      </p>
                    </div>
                  )}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700">
                        Balance Type * (Advance Salary)
                      </label>
                      <select
                        required
                        value={formData.balanceType}
                        onChange={(e) => {
                          const value = e.target.value;
                          setFormData({...formData, balanceType: value});
                          if (formErrors.balanceType) {
                            setFormErrors({...formErrors, balanceType: ''});
                          }
                        }}
                        className={`mt-1 block w-full border rounded-md px-3 py-2 focus:outline-none focus:ring-2 ${
                          formErrors.balanceType 
                            ? 'border-red-300 focus:ring-red-500' 
                            : 'border-gray-300 focus:ring-blue-500'
                        }`}
                      >
                        <option value="nil">Nil (No Balance)</option>
                        <option value="receivable">Receivable (They are payer, we are receiver)</option>
                        <option value="payable">Payable (We are payer, they are receiver)</option>
                      </select>
                      {formErrors.balanceType && (
                        <p className="mt-1 text-sm text-red-600">{formErrors.balanceType}</p>
                      )}
                    </div>
                    
                    <div>
                      <label className="block text-sm font-medium text-gray-700">
                        Advance Salary Amount
                      </label>
                      <input
                        type="number"
                        step="1"
                        min="0"
                        max="999999999"
                        value={formData.balanceType === 'nil' ? '' : formData.openingBalance}
                        onChange={(e) => {
                          const value = e.target.value;
                          if (value === '' || /^\d+$/.test(value)) {
                            setFormData({...formData, openingBalance: value});
                            if (formErrors.balanceType) {
                              setFormErrors({...formErrors, balanceType: ''});
                            }
                          }
                        }}
                        placeholder={formData.balanceType === 'nil' ? 'Disabled' : '0.00'}
                        disabled={formData.balanceType === 'nil'}
                        className={`mt-1 block w-full border rounded-md px-3 py-2 focus:outline-none focus:ring-2 ${
                          formData.balanceType === 'nil'
                            ? 'bg-gray-100 cursor-not-allowed border-gray-300' 
                            : formErrors.balanceType 
                              ? 'border-red-300 focus:ring-red-500' 
                              : 'border-gray-300 focus:ring-blue-500'
                        }`}
                      />
                      <p className="text-xs text-gray-500 mt-1">
                        {formData.balanceType === 'receivable' && 'Enter advance salary amount (they owe us)'}
                        {formData.balanceType === 'payable' && 'Enter advance salary amount (we owe them)'}
                        {formData.balanceType === 'nil' && 'No advance salary - field disabled'}
                      </p>
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700">Notes</label>
                  <textarea
                    maxLength={50}
                    value={formData.notes}
                    onChange={(e) => setFormData({...formData, notes: e.target.value})}
                    rows={2}
                    placeholder="Enter your notes (50 characters max)"
                    className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div className="flex justify-end space-x-3 pt-4">
                  <button
                    type="button"
                    onClick={() => {
                      setShowForm(false);
                      setEditingEmployee(null);
                      resetForm();
                    }}
                    className="px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
                  >
                    {editingEmployee ? 'Update' : 'Create'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
    </>
  );
};

export default withConfirmDialog(Employees);
