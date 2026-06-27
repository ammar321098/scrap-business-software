import React, { useState, useEffect } from 'react';
import { formatCurrency } from '../../utils/currency';
import withConfirmDialog from '../../components/withConfirmDialog';
import Pagination from '../../components/Pagination';
import SearchFilters from '../../components/SearchFilters';
import TableActions from '../../components/TableActions';
import { exportToCSV, printData } from '../../components/ActionButtons';
import { TruckIcon, PlusIcon, PencilIcon, TrashIcon, EyeIcon } from '@heroicons/react/24/outline';

const Vehicles = ({ confirmDialog }) => {
  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState(null);
  const [showStatement, setShowStatement] = useState(false);
  const [selectedVehicleForStatement, setSelectedVehicleForStatement] = useState(null);
  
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
    plateNumber: '',
    vehicleRent: '',
    vehicleStatus: 'active' // purchased, on_the_way, on_measure_scale, sold, active
  });
  
  const [formErrors, setFormErrors] = useState({});

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    if (formData.balanceType === 'nil') {
      setFormData(prev => ({ ...prev, openingBalance: '' }));
    }
  }, [formData.balanceType]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, filters]);

  const loadData = async () => {
    try {
      setLoading(true);
      
      let vehiclesData = [];
      try {
        vehiclesData = await window.electronAPI?.getVehicles() || [];
        // Get vehicles from purchases and sales for auto-discovery
        const purchases = await window.electronAPI?.getPurchases() || [];
        const sales = await window.electronAPI?.getSales() || [];
        
        const vehiclesFromTransactions = new Set();
        purchases.forEach(purchase => {
          // Check for vehicles in trucks array (new format)
          if (purchase.trucks && Array.isArray(purchase.trucks)) {
            purchase.trucks.forEach(truck => {
              if (truck.vehicleNumber && truck.vehicleNumber.trim()) {
                vehiclesFromTransactions.add(truck.vehicleNumber.trim());
              }
            });
          }
          // Check for single vehicleNumber (backward compatibility)
          if (purchase.vehicleNumber && purchase.vehicleNumber.trim()) {
            // Handle comma-separated vehicle numbers
            const vehicleNumbers = purchase.vehicleNumber.split(',').map(v => v.trim()).filter(v => v);
            vehicleNumbers.forEach(vn => {
              if (vn) vehiclesFromTransactions.add(vn);
            });
          }
        });
        
        sales.forEach(sale => {
          if (sale.vehicleNumber && sale.vehicleNumber.trim()) {
            vehiclesFromTransactions.add(sale.vehicleNumber.trim());
          }
        });
        
        // Add vehicles from transactions that are not already in the vehicles list
        const existingVehicleNumbers = new Set(
          vehiclesData.map(v => (v.plate_number || v.plateNumber || '').toLowerCase().trim())
        );
        
        const newVehicles = [];
        vehiclesFromTransactions.forEach(vehicleNumber => {
          if (!existingVehicleNumbers.has(vehicleNumber.toLowerCase().trim())) {
            newVehicles.push({
              id: `auto-${vehicleNumber}-${Date.now()}`,
              name: vehicleNumber,
              plate_number: vehicleNumber,
              plateNumber: vehicleNumber,
              model: 'Unknown',
              year: new Date().getFullYear(),
              capacity: 0,
              type: 'Truck',
              status: 'active',
              vehicleStatus: 'active',
              notes: `Auto-discovered from transactions`,
              created_at: new Date().toISOString(),
              current_balance: 0,
              opening_balance: 0
            });
          }
        });
        
        if (newVehicles.length > 0) {
          vehiclesData = [...vehiclesData, ...newVehicles];
        }
        
        // Add usage statistics
        vehiclesData = vehiclesData.map(vehicle => {
          const vehicleNumber = vehicle.plate_number || vehicle.plateNumber || '';
          const purchaseCount = purchases.filter(p => p.vehicleNumber === vehicleNumber).length;
          const saleCount = sales.filter(s => s.vehicleNumber === vehicleNumber).length;
          const totalUsage = purchaseCount + saleCount;
          
          return {
            ...vehicle,
            vehicleStatus: vehicle.vehicleStatus || vehicle.status || 'active',
            purchaseCount,
            saleCount,
            totalUsage
          };
        });
        
      } catch (error) {
        console.error('Error loading vehicles:', error);
      }

      setVehicles(Array.isArray(vehiclesData) ? vehiclesData : []);
    } catch (error) {
      console.error('Error loading vehicles:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!validateForm()) {
      return;
    }
    
    const vehicleName = formData.name;
    
    if (editingVehicle) {
      confirmDialog.confirmUpdate({
        title: 'Update Vehicle',
        message: `Are you sure you want to update "${vehicleName}"?`,
        itemName: vehicleName,
        onConfirm: async () => {
          try {
            let processedFormData = {
              name: formData.name,
              phone: formData.phone,
              address: formData.address,
              notes: formData.notes,
              type: formData.balanceType,
              plateNumber: formData.plateNumber,
              vehicleRent: formData.vehicleRent,
              vehicleStatus: formData.vehicleStatus
            };
            
            const updateResult = await window.electronAPI?.updateVehicle?.(editingVehicle.id, processedFormData);
            
            if (updateResult !== false) {
              await loadData();
              setShowForm(false);
              setEditingVehicle(null);
              resetForm();
            } else {
              throw new Error('Update operation failed');
            }
          } catch (error) {
            console.error('Error saving vehicle:', error);
            alert('Error saving vehicle. Please try again.');
          }
        }
      });
    } else {
      confirmDialog.confirmSave({
        title: 'Add New Vehicle',
        message: `Are you sure you want to add a new vehicle "${vehicleName}"?`,
        itemName: vehicleName,
        onConfirm: async () => {
          try {
            let processedFormData = { ...formData };
            processedFormData.type = formData.balanceType;
            
            if (formData.balanceType === 'nil') {
              processedFormData.openingBalance = '';
            }
            
            const addResult = await window.electronAPI?.addVehicle?.(processedFormData);
            
            if (addResult) {
              await loadData();
              setShowForm(false);
              setEditingVehicle(null);
              resetForm();
            } else {
              throw new Error('Add operation failed');
            }
          } catch (error) {
            console.error('Error saving vehicle:', error);
            alert('Error saving vehicle. Please try again.');
          }
        }
      });
    }
  };

  const handleEdit = (vehicle) => {
    setEditingVehicle(vehicle);
    
    const balanceType = vehicle.type || 'nil';
    
    setFormData({
      name: vehicle.name || '',
      phone: vehicle.phone || '',
      address: vehicle.address || '',
      type: vehicle.type || 'payable',
      openingBalance: Math.abs(vehicle.opening_balance || vehicle.openingBalance || 0),
      balanceType: balanceType,
      notes: vehicle.notes || '',
      plateNumber: vehicle.plate_number || vehicle.plateNumber || '',
      vehicleRent: vehicle.vehicleRent || vehicle.current_balance || '',
      vehicleStatus: vehicle.vehicleStatus || vehicle.status || 'active'
    });
    setShowForm(true);
  };

  const handleDelete = async (vehicle) => {
    const vehicleId = vehicle.id || vehicle.vehicle_id;
    
    if (!confirmDialog || !confirmDialog.confirmDelete || !vehicleId) {
      console.error('Missing required dependencies for delete operation');
      return;
    }
    
    // Check if this is an auto-discovered vehicle
    const vehicleIdStr = String(vehicleId);
    if (vehicleIdStr.startsWith('auto-')) {
      confirmDialog.confirmAction({
        title: 'Cannot Delete Auto-Discovered Vehicle',
        message: 'This vehicle was auto-discovered from transactions and cannot be permanently deleted. It will be hidden when there are no more transactions referencing it.',
        type: 'info',
        confirmText: 'OK',
        onConfirm: () => {}
      });
      return;
    }
    
    try {
      confirmDialog.confirmDelete({
        title: 'Delete Vehicle',
        message: `Are you sure you want to delete "${vehicle.plate_number || vehicle.plateNumber || vehicle.name || 'this vehicle'}"? This action cannot be undone.`,
        itemName: vehicle.plate_number || vehicle.plateNumber || vehicle.name || 'this vehicle',
        onConfirm: async () => {
          try {
            const deleteResult = await window.electronAPI?.deleteVehicle?.(vehicleId);
            
            // Delete related transactions
            try {
              const transactions = await window.electronAPI?.getTransactions?.() || [];
              const vehicleTransactions = transactions.filter(t => 
                t.vehicleNumber === (vehicle.plate_number || vehicle.plateNumber) ||
                t.vehicle_id === vehicleId ||
                t.vehicleNumber === vehicle.name
              );
              
              for (const transaction of vehicleTransactions) {
                await window.electronAPI?.deleteTransaction?.(transaction.id);
              }
            } catch (error) {
              console.error('Error deleting related transactions:', error);
            }
            
            if (deleteResult !== false) {
              await loadData();
            } else {
              throw new Error('Delete operation failed');
            }
          } catch (error) {
            console.error('Error deleting vehicle:', error);
            confirmDialog.confirmAction({
              title: 'Delete Failed',
              message: `Error deleting vehicle: ${error.message}`,
              type: 'danger',
              confirmText: 'OK',
              onConfirm: () => {}
            });
          }
        }
      });
    } catch (error) {
      console.error('Error showing confirmation dialog:', error);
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

  const validateAmount = (amount, fieldName) => {
    if (!amount || amount === '') {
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

  const validateForm = () => {
    const errors = {};
    
    const nameError = validateName(formData.name);
    if (nameError) errors.name = nameError;
    
    const phoneError = validatePhone(formData.phone);
    if (phoneError) errors.phone = phoneError;
    
    if (!formData.plateNumber || formData.plateNumber.trim() === '') {
      errors.plateNumber = 'Vehicle number is required';
    }
    
    const vehicleRentError = validateAmount(formData.vehicleRent, 'Vehicle rent');
    if (vehicleRentError) errors.vehicleRent = vehicleRentError;
    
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
      plateNumber: '',
      vehicleRent: '',
      vehicleStatus: 'active'
    });
    setFormErrors({});
  };

  // Filtering and pagination logic
  const filteredVehicles = vehicles?.filter(vehicle => {
    const matchesSearch = !searchTerm || 
      vehicle.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      vehicle.plate_number?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      vehicle.phone?.includes(searchTerm);

    return matchesSearch;
  }) || [];

  const totalPages = Math.ceil(filteredVehicles.length / itemsPerPage);
  const safeCurrentPage = Math.min(currentPage, Math.max(1, totalPages));
  const startIndex = (safeCurrentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const paginatedVehicles = filteredVehicles.slice(startIndex, endIndex);

  // Handler functions
  const handlePageChange = (page) => setCurrentPage(page);
  const handleItemsPerPageChange = (newItemsPerPage) => {
    setItemsPerPage(newItemsPerPage);
    setCurrentPage(1);
  };
  const handleFilterChange = (filterId, value) => {
    setFilters(prev => ({ ...prev, [filterId]: value }));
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
  const handleItemSelect = (vehicle, isSelected) => {
    if (isSelected) {
      setSelectedItems(prev => [...prev, vehicle]);
    } else {
      setSelectedItems(prev => prev.filter(item => item.id !== vehicle.id));
    }
  };
  const handleSelectAll = (isSelected) => {
    if (isSelected) {
      setSelectedItems([...paginatedVehicles]);
    } else {
      setSelectedItems([]);
    }
  };

  // Action handlers
  const handleBulkExport = () => {
    const dataToExport = selectedItems.length > 0 ? selectedItems : filteredVehicles;
    const filename = selectedItems.length > 0 ? 'selected_vehicles.csv' : 'vehicles.csv';
    const headers = ['Plate Number', 'Vehicle Status', 'Vehicle Rent', 'Status', 'Notes'];
    exportToCSV(dataToExport, filename, headers);
  };

  const handleBulkPrint = async () => {
    const dataToPrint = selectedItems.length > 0 ? selectedItems : filteredVehicles;
    const reportTitle = 'Vehicles Report';
    
    const printDataArray = dataToPrint.map(item => ({
      'Plate Number': item.plateNumber || item.plate_number || '',
      'Vehicle Status': item.vehicleStatus || item.status || 'active',
      'Vehicle Rent': formatCurrency(item.vehicleRent || 0),
      'Status': item.status || 'active',
      'Notes': item.notes || ''
    }));
    
    try {
      await printData(reportTitle, printDataArray);
    } catch (error) {
      console.error('Print error:', error);
      alert('Error printing data. Please try again.');
    }
  };

  const getVehicleBalance = (vehicle) => {
    return vehicle.current_balance || vehicle.currentBalance || 0;
  };

  const getBalanceColor = (vehicle) => {
    const balance = getVehicleBalance(vehicle);
    if (balance === 0) return 'text-gray-600';
    if (balance > 0) return 'text-green-600';
    if (balance < 0) return 'text-red-600';
    return 'text-gray-600';
  };

  const showVehicleStatement = (vehicle) => {
    setSelectedVehicleForStatement(vehicle);
    setShowStatement(true);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading vehicles...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Vehicle Management</h1>
          <p className="text-gray-600">Manage all your vehicle accounts</p>
        </div>
        <button
          onClick={() => setShowForm(true)}
          className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 flex items-center space-x-2"
        >
          <PlusIcon className="w-5 h-5" />
          <span>Add Vehicle</span>
        </button>
      </div>

      {/* Search and Filter Bar */}
      <SearchFilters
        searchTerm={searchTerm}
        onSearchChange={setSearchTerm}
        filters={[]}
        onFilterChange={handleFilterChange}
        onClearFilters={handleClearFilters}
        placeholder="Search vehicles..."
        showAdvancedFilters={false}
      />

      {/* Table Actions */}
      <TableActions
        selectedItems={selectedItems}
        onBulkAction={handleBulkExport}
        onView={() => setSelectedItems([])}
        onPrint={handleBulkPrint}
        onExport={handleBulkExport}
        availableActions={['view', 'print', 'export']}
        showBulkActions={true}
      />

      {/* Vehicles Table */}
      <div className="bg-white rounded-lg shadow overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  <input
                    type="checkbox"
                    checked={selectedItems.length === paginatedVehicles.length && paginatedVehicles.length > 0}
                    onChange={(e) => handleSelectAll(e.target.checked)}
                    className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                  />
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Vehicle Details
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Contact Info
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Vehicle Info
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Opening Balance
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Current Balance
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Usage Stats
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {paginatedVehicles.map((vehicle, index) => (
                <tr key={vehicle.id || vehicle.vehicle_id || `vehicle-${index}`} className="hover:bg-gray-50">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <input
                      type="checkbox"
                      checked={selectedItems.some(item => item.id === vehicle.id)}
                      onChange={(e) => handleItemSelect(vehicle, e.target.checked)}
                      className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                    />
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div>
                      <div className="text-sm font-medium text-gray-900">{vehicle.name}</div>
                      <div className="text-sm text-gray-500">{vehicle.notes}</div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div>
                      <div className="text-sm text-gray-900">{vehicle.phone}</div>
                      <div className="text-sm text-gray-500">{vehicle.address}</div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div>
                      <div className="text-sm font-medium text-gray-900">
                        {vehicle.plate_number || vehicle.plateNumber || 'No Plate Number'}
                      </div>
                      <div className="text-xs text-gray-500">
                        {vehicle.model || 'Unknown Model'} ({vehicle.year || 'N/A'})
                      </div>
                      <div className="mt-1">
                        <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                          (vehicle.vehicleStatus || vehicle.status) === 'purchased' ? 'bg-blue-100 text-blue-800' :
                          (vehicle.vehicleStatus || vehicle.status) === 'on_the_way' ? 'bg-yellow-100 text-yellow-800' :
                          (vehicle.vehicleStatus || vehicle.status) === 'on_measure_scale' ? 'bg-purple-100 text-purple-800' :
                          (vehicle.vehicleStatus || vehicle.status) === 'sold' ? 'bg-green-100 text-green-800' :
                          'bg-gray-100 text-gray-800'
                        }`}>
                          {(vehicle.vehicleStatus || vehicle.status || 'active').replace('_', ' ').toUpperCase()}
                        </span>
                      </div>
                      {vehicle.notes && vehicle.notes.includes('Auto-discovered') && (
                        <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800 mt-1">
                          Auto-discovered
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div>
                      <div className={`text-sm font-medium ${getBalanceColor(vehicle)}`}>
                        {formatCurrency(Math.abs(vehicle.opening_balance || 0))}
                      </div>
                      <div className="text-xs text-gray-500">
                        {(() => {
                          const openingBalance = parseFloat(vehicle.opening_balance || 0);
                          if (openingBalance === 0) return 'Nil';
                          if (openingBalance > 0) return 'Payable';
                          return 'Receivable';
                        })()}
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div>
                      <div className={`text-sm font-medium ${getBalanceColor(vehicle)}`}>
                        {formatCurrency(Math.abs(vehicle.current_balance || 0))}
                      </div>
                      <div className="text-xs text-gray-500">
                        {(vehicle.current_balance || 0) > 0 ? 'Credit' :
                         (vehicle.current_balance || 0) < 0 ? 'Outstanding Rent' : 'No Balance'}
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-xs text-gray-500">
                      {vehicle.purchaseCount || 0} Purchases • {vehicle.saleCount || 0} Sales
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                    <div className="flex space-x-2">
                      <button
                        onClick={() => showVehicleStatement(vehicle)}
                        className="text-green-600 hover:text-green-900"
                        title="View Statement"
                      >
                        <EyeIcon className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleEdit(vehicle)}
                        className="text-blue-600 hover:text-blue-900"
                        title="Edit"
                      >
                        <PencilIcon className="w-4 h-4" />
                      </button>
                      <button
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          handleDelete(vehicle);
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
        totalItems={filteredVehicles.length}
        onItemsPerPageChange={handleItemsPerPageChange}
      />

      {/* Form Modal */}
      {showForm && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
          <div className="relative top-20 mx-auto p-5 border w-11/12 md:w-3/4 lg:w-1/2 shadow-lg rounded-md bg-white">
            <div className="mt-3">
              <h3 className="text-lg font-medium text-gray-900 mb-4">
                {editingVehicle ? 'Edit' : 'Add'} Vehicle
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

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Vehicle Number *</label>
                    <input
                      type="text"
                      required
                      value={formData.plateNumber}
                      onChange={(e) => {
                        const value = e.target.value;
                        setFormData({...formData, plateNumber: value});
                        if (formErrors.plateNumber) {
                          setFormErrors({...formErrors, plateNumber: ''});
                        }
                      }}
                      className={`mt-1 block w-full border rounded-md px-3 py-2 focus:outline-none focus:ring-2 ${
                        formErrors.plateNumber 
                          ? 'border-red-300 focus:ring-red-500' 
                          : 'border-gray-300 focus:ring-blue-500'
                      }`}
                      placeholder="e.g., ABC-123"
                    />
                    {formErrors.plateNumber && (
                      <p className="mt-1 text-sm text-red-600">{formErrors.plateNumber}</p>
                    )}
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Vehicle Status *</label>
                    <select
                      required
                      value={formData.vehicleStatus}
                      onChange={(e) => setFormData({...formData, vehicleStatus: e.target.value})}
                      className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="active">Active</option>
                      <option value="purchased">Purchased</option>
                      <option value="on_the_way">On The Way</option>
                      <option value="on_measure_scale">On Measure Scale</option>
                      <option value="sold">Sold</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Rent to Pay</label>
                    <input
                      type="number"
                      step="1"
                      min="0"
                      max="999999999"
                      value={formData.vehicleRent}
                      onChange={(e) => {
                        const value = e.target.value;
                        if (value === '' || /^\d+$/.test(value)) {
                          setFormData({...formData, vehicleRent: value});
                          if (formErrors.vehicleRent) {
                            setFormErrors({...formErrors, vehicleRent: ''});
                          }
                        }
                      }}
                      className={`mt-1 block w-full border rounded-md px-3 py-2 focus:outline-none focus:ring-2 ${
                        formErrors.vehicleRent 
                          ? 'border-red-300 focus:ring-red-500' 
                          : 'border-gray-300 focus:ring-blue-500'
                      }`}
                      placeholder="0.00"
                    />
                    {formErrors.vehicleRent && (
                      <p className="mt-1 text-sm text-red-600">{formErrors.vehicleRent}</p>
                    )}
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
                      setEditingVehicle(null);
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
                    {editingVehicle ? 'Update' : 'Create'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Vehicle Statement Modal */}
      {showStatement && selectedVehicleForStatement && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
          <div className="relative top-20 mx-auto p-5 border w-11/12 md:w-3/4 lg:w-2/3 shadow-lg rounded-md bg-white">
            <div className="mt-3">
              <h3 className="text-lg font-medium text-gray-900 mb-4">
                Vehicle Statement - {selectedVehicleForStatement.name}
              </h3>
              
              <div className="mb-4 p-4 bg-gray-50 rounded-md">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <div className="text-sm text-gray-600">Account Type:</div>
                    <div className="text-sm font-medium text-gray-900">Vehicle</div>
                  </div>
                  <div>
                    <div className="text-sm text-gray-600">Current Balance:</div>
                    <div className={`text-sm font-medium ${getBalanceColor(selectedVehicleForStatement)}`}>
                      {formatCurrency(Math.abs(getVehicleBalance(selectedVehicleForStatement)))}
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <div>
                  <h4 className="text-md font-medium text-gray-900 mb-2">Vehicle Details</h4>
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <span className="text-gray-600">Name:</span> {selectedVehicleForStatement.name}
                    </div>
                    <div>
                      <span className="text-gray-600">Plate Number:</span> {selectedVehicleForStatement.plate_number || selectedVehicleForStatement.plateNumber || 'N/A'}
                    </div>
                    <div>
                      <span className="text-gray-600">Vehicle Status:</span> {(selectedVehicleForStatement.vehicleStatus || selectedVehicleForStatement.status || 'active').replace('_', ' ').toUpperCase()}
                    </div>
                    <div>
                      <span className="text-gray-600">Usage:</span> {(selectedVehicleForStatement.purchaseCount || 0) + (selectedVehicleForStatement.saleCount || 0)} transactions
                    </div>
                    <div>
                      <span className="text-gray-600">Status:</span> {selectedVehicleForStatement.status || 'Active'}
                    </div>
                    <div className="col-span-2">
                      <span className="text-gray-600">Notes:</span> {selectedVehicleForStatement.notes || 'N/A'}
                    </div>
                  </div>
                </div>

                <div>
                  <h4 className="text-md font-medium text-gray-900 mb-2">Recent Transactions</h4>
                  <div className="text-sm text-gray-600">
                    Transaction history would be displayed here. This would show all purchases, sales, payments, and receipts related to this vehicle.
                  </div>
                </div>
              </div>

              <div className="flex justify-end pt-4">
                <button
                  onClick={() => setShowStatement(false)}
                  className="px-4 py-2 bg-gray-600 text-white rounded-md hover:bg-gray-700"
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

export default withConfirmDialog(Vehicles);
