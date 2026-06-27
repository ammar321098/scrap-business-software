import React, { useState, useEffect, useMemo } from 'react';
import { formatCurrency, formatCurrencyWithDecimals, formatCurrencyCompact, formatNumberCompact } from '../utils/currency';
import { PlusIcon, PencilIcon, TrashIcon, MagnifyingGlassIcon, EyeIcon, CurrencyDollarIcon, UserGroupIcon, ShoppingCartIcon, ChartBarIcon } from '@heroicons/react/24/outline';
import PrintModule, { PrintTable, PrintSummary, PrintSection } from '../components/PrintModule';
import { PrintButton, ExportButton, ActionButtonGroup, exportToCSV } from '../components/ActionButtons';
import withConfirmDialog from '../components/withConfirmDialog';
import BalanceHelper from '../utils/balanceHelper';
import POS from './POS';
import SaleDetail from './Sales/SaleDetail';

const Sales = ({ confirmDialog }) => {
  // State management
  const [sales, setSales] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingSale, setEditingSale] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState('');
  const [dateFilter, setDateFilter] = useState('all');
  const [selectedSales, setSelectedSales] = useState([]);
  const [selectAllSales, setSelectAllSales] = useState(false);
  const [showSaleDetail, setShowSaleDetail] = useState(false);
  const [detailedSale, setDetailedSale] = useState(null);
  const [showPrintModule, setShowPrintModule] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');
  const [drivers, setDrivers] = useState([]);
  const [driverSearchTerm, setDriverSearchTerm] = useState('');
  const [showDriverSuggestions, setShowDriverSuggestions] = useState(false);
  const [selectedDriver, setSelectedDriver] = useState(null);
  const [vehicles, setVehicles] = useState([]);
  const [vehicleSearchTerm, setVehicleSearchTerm] = useState('');
  const [showVehicleSuggestions, setShowVehicleSuggestions] = useState(false);
  const [selectedVehicle, setSelectedVehicle] = useState(null);
  const [itemSearchTerm, setItemSearchTerm] = useState('');
  const [showItemSuggestions, setShowItemSuggestions] = useState(false);
  const [selectedItem, setSelectedItem] = useState(null);
  
  // Customer combobox state
  const [customerSearchTerm, setCustomerSearchTerm] = useState('');
  const [showCustomerSuggestions, setShowCustomerSuggestions] = useState(false);

  // Form validation state
  const [formErrors, setFormErrors] = useState({});
  const [isFormValid, setIsFormValid] = useState(false);

  const [bankAccounts, setBankAccounts] = useState([]);
  
  // POS Cart State
  const [cart, setCart] = useState([]);
  const [saleMode, setSaleMode] = useState('itemWeight'); // 'itemWeight' or 'truckWise'
  const [currentItem, setCurrentItem] = useState({
    itemName: '',
    weight: '',
    unitPrice: '',
    selectedItem: null
  });
  const [truckWiseData, setTruckWiseData] = useState({
    selectedVehicle: null,
    vehicleNumber: '',
    items: [] // Array of { itemName, weight, unitPrice, selectedItem }
  });
  
  // Form data state
  const [formData, setFormData] = useState({
    customerId: '',
    customerName: '',
    date: new Date().toISOString().split('T')[0],
    vehicleNumber: '',
    vehicleDate: '', // Vehicle date for weight-wise sales
    driverName: '',
    vehicleRent: '',
    driverPhone: '',
    rentPayer: 'owner', // Who will pay the rent: owner, customer, driver
    bank_account_id: '',
    notes: '',
    // Items payment fields
    itemsPaymentType: 'credit', // cash or credit for items
    itemsPaymentMethod: null, // bank account or cash for items
    itemsPaymentAmount: '', // Amount paid for items (for immediate payment)
    itemsPaymentAccountId: '', // Account ID for items payment
    // Rent payment fields
    rentPaymentType: 'credit', // immediate or credit for rent
    rentPaymentMethod: null, // bank account or cash for rent
    rentPaymentAmount: '', // Amount paid for rent (for immediate payment)
    rentPaymentAccountId: '', // Account ID for rent payment
    // Legacy fields (kept for backward compatibility)
    paymentType: 'credit', // cash or credit (maps to itemsPaymentType)
    paymentMethod: null // bank account or cash (maps to itemsPaymentMethod)
  });

  // Vehicle info modal state
  const [showVehicleInfoModal, setShowVehicleInfoModal] = useState(false);
  const [showPaymentOptionsModal, setShowPaymentOptionsModal] = useState(false);
  const [saleConfirmationPending, setSaleConfirmationPending] = useState(false);
  const [pendingSaleData, setPendingSaleData] = useState(null);
  const [viewMode, setViewMode] = useState('items'); // 'items' or 'trucks'
  const [purchases, setPurchases] = useState([]); // Store purchases for stock calculation
  const [offloads, setOffloads] = useState([]);
  const [showSaleRateModal, setShowSaleRateModal] = useState(false);
  const [selectedTruckForSale, setSelectedTruckForSale] = useState(null);
  const [saleRateInput, setSaleRateInput] = useState('');
  // POS Item Weight-wise popup (replaces inline card)
  const [showPOSItemPopup, setShowPOSItemPopup] = useState(false);
  const [posPopupItem, setPosPopupItem] = useState(null); // { itemName, selectedItem }
  const [posPopupForm, setPosPopupForm] = useState({
    weight: '',
    ratePerKg: '',
    vehicleOption: 'combine', // 'separate' | 'combine'
    numVehicles: 1,
    vehicles: [{ vehicleNumber: '', loadedWeight: '', rentPerVehicle: '' }],
    rentPayer: 'owner' // owner | customer | supplier | pay_from_customer | pay_from_supplier
  });

  // Helper function to get available stock for an item in a specific vehicle
  const getStockByVehicle = (itemName, vehicleNumber) => {
    if (!itemName || !vehicleNumber) return 0;
    
    let stock = 0;
    
    // First, check items that were manually added with vehicle information (from Stock.js)
    const item = items.find(i => (i.itemName || i.name) === itemName);
    if (item && item.description) {
      try {
        const targetVehicle = (vehicleNumber || '').trim().toLowerCase();
        // Check for vehicle in description format: "Vehicles: Vehicle 1: ABC-123 (100 kg, ...)"
        const vehiclesMatch = item.description.match(/Vehicles:\s*(.+?)(?:\s*\||$)/i);
        if (vehiclesMatch) {
          const vehiclesText = vehiclesMatch[1].trim();
          const vehicleEntries = vehiclesText.split(';').map(v => v.trim()).filter(v => v.length > 0);
          
          vehicleEntries.forEach(vehicleEntry => {
            const vehicleNumberMatch = vehicleEntry.match(/(?:Vehicle\s+\d+:\s*)?([A-Z0-9\s\-]+?)(?:\s*\(|\s*$)/i);
            if (vehicleNumberMatch) {
              const entryVehicleNumber = vehicleNumberMatch[1].trim().toLowerCase();
              if (entryVehicleNumber === targetVehicle) {
                const weightMatch = vehicleEntry.match(/\(([\d.,]+)\s*kg/i);
                const vehicleWeight = weightMatch ? parseFloat(weightMatch[1].replace(/,/g, '')) : 0;
                if (vehicleWeight > 0) {
                  stock += vehicleWeight;
                }
              }
            }
          });
        }
      } catch (e) {
        console.warn('Error parsing item description for vehicle stock:', e);
      }
    }
    
    // Then, calculate stock from purchases (exclude direct_sale)
    purchases.forEach(purchase => {
      if (purchase.itemName !== itemName && purchase.item_name !== itemName) return;
      if ((purchase.destination || 'vehicle') === 'direct_sale') return;
      
      // Check if purchase has trucks array
      if (purchase.trucks && Array.isArray(purchase.trucks)) {
        purchase.trucks.forEach(truck => {
          const truckVehicleNumber = (truck.vehicleNumber || '').trim().toLowerCase();
          const targetVehicle = (vehicleNumber || '').trim().toLowerCase();
          if (truckVehicleNumber === targetVehicle) {
            stock += parseFloat(truck.weight || 0);
          }
        });
      }
      
      // Check notes for vehicle information (backward compatibility)
      if (purchase.notes) {
        try {
          const notesMatch = purchase.notes.match(/Additional Data: ({.*})/s);
          if (notesMatch) {
            const additionalData = JSON.parse(notesMatch[1]);
            if (additionalData.trucks && Array.isArray(additionalData.trucks)) {
              additionalData.trucks.forEach(truck => {
                const truckVehicleNumber = (truck.vehicleNumber || '').trim().toLowerCase();
                const targetVehicle = (vehicleNumber || '').trim().toLowerCase();
                if (truckVehicleNumber === targetVehicle) {
                  stock += parseFloat(truck.weight || 0);
                }
              });
            }
          }
          
          // Check for vehicle in description format: "Vehicles: Vehicle 1: ABC-123 (100 kg, ...)"
          const vehiclesMatch = purchase.notes.match(/Vehicles:\s*(.+?)(?:\s*\||$)/i);
          if (vehiclesMatch) {
            const vehiclesText = vehiclesMatch[1].trim();
            const vehicleEntries = vehiclesText.split(';').map(v => v.trim()).filter(v => v.length > 0);
            
            vehicleEntries.forEach(vehicleEntry => {
              const vehicleNumberMatch = vehicleEntry.match(/(?:Vehicle\s+\d+:\s*)?([A-Z0-9\s\-]+?)(?:\s*\(|\s*$)/i);
              if (vehicleNumberMatch) {
                const entryVehicleNumber = vehicleNumberMatch[1].trim().toLowerCase();
                const targetVehicle = (vehicleNumber || '').trim().toLowerCase();
                if (entryVehicleNumber === targetVehicle) {
                  const weightMatch = vehicleEntry.match(/\(([\d.,]+)\s*kg/i);
                  const vehicleWeight = weightMatch ? parseFloat(weightMatch[1].replace(/,/g, '')) : 0;
                  if (vehicleWeight > 0) {
                    stock += vehicleWeight;
                  }
                }
              }
            });
          }
        } catch (e) {
          console.warn('Error parsing purchase notes for vehicle stock:', e);
        }
      }
    });
    
    // Subtract sales from this vehicle (only source=vehicle; use sale.trucks when available)
    sales.forEach(sale => {
      if (sale.itemName !== itemName && sale.item_name !== itemName) return;
      if ((sale.source || 'vehicle') !== 'vehicle') return;
      const target = (vehicleNumber || '').trim().toLowerCase();
      if (sale.trucks && Array.isArray(sale.trucks) && sale.trucks.length > 0) {
        sale.trucks.forEach(truck => {
          if ((truck.vehicleNumber || '').trim().toLowerCase() === target)
            stock -= parseFloat(truck.weight || 0);
        });
      } else {
        const saleVehicleNumber = (sale.vehicleNumber || sale.vehicle_number || '').trim().toLowerCase();
        if (saleVehicleNumber === target) stock -= parseFloat(sale.weight || sale.quantity || 0);
      }
    });
    (offloads || []).forEach(o => {
      if ((o.itemName || o.item_name || '').trim().toLowerCase() !== (itemName || '').trim().toLowerCase()) return;
      if ((o.vehicleNumber || o.vehicle_number || '').trim().toLowerCase() !== (vehicleNumber || '').trim().toLowerCase()) return;
      stock -= parseFloat(o.quantity || 0);
    });
    
    // Subtract items already in cart for this vehicle
    cart.forEach(cartItem => {
      if (cartItem.itemName === itemName && cartItem.vehicleNumber) {
        const cartVehicleNumber = (cartItem.vehicleNumber || '').trim().toLowerCase();
        const targetVehicle = (vehicleNumber || '').trim().toLowerCase();
        if (cartVehicleNumber === targetVehicle) {
          stock -= parseFloat(cartItem.weight || 0);
        }
      }
    });
    
    return Math.max(0, stock);
  };

  // Helper function to get total available stock for an item (across all vehicles/warehouses)
  const getTotalStock = (itemName) => {
    if (!itemName) return 0;
    const item = items.find(i => (i.itemName || i.name) === itemName);
    if (!item) return 0;
    return parseFloat(item.weight || item.currentStock || item.stock_quantity || 0);
  };

  // Helper function to get all items and their weights in a specific truck
  const getTruckStockItems = (vehicleNumber) => {
    if (!vehicleNumber) return [];
    
    const truckItemsMap = {};
    // Normalize target vehicle number: trim, lowercase, and remove extra spaces
    const targetVehicle = (vehicleNumber || '').trim().replace(/\s+/g, ' ').toLowerCase();
    
    // First, check items that were manually added with vehicle information (from Stock.js)
    items.forEach(item => {
      const itemName = item.itemName || item.name || 'Unknown';
      if (!itemName || itemName === 'Unknown') return;
      
      // Check if item has vehicle information in description (from manual stock addition)
      if (item.description) {
        try {
          // Check for vehicle in description format: "Vehicles: Vehicle 1: ABC-123 (100 kg, ...)"
          const vehiclesMatch = item.description.match(/Vehicles:\s*(.+?)(?:\s*\||$)/i);
          if (vehiclesMatch) {
            const vehiclesText = vehiclesMatch[1].trim();
            const vehicleEntries = vehiclesText.split(';').map(v => v.trim()).filter(v => v.length > 0);
            
            vehicleEntries.forEach(vehicleEntry => {
              const vehicleNumberMatch = vehicleEntry.match(/(?:Vehicle\s+\d+:\s*)?([A-Z0-9\s\-]+?)(?:\s*\(|\s*$)/i);
              if (vehicleNumberMatch) {
                const entryVehicleNumber = vehicleNumberMatch[1].trim().replace(/\s+/g, ' ').toLowerCase();
                if (entryVehicleNumber === targetVehicle) {
                  const weightMatch = vehicleEntry.match(/\(([\d.,]+)\s*kg/i);
                  const vehicleWeight = weightMatch ? parseFloat(weightMatch[1].replace(/,/g, '')) : 0;
                  if (vehicleWeight > 0) {
                    if (!truckItemsMap[itemName]) {
                      truckItemsMap[itemName] = {
                        itemName: itemName,
                        weight: 0,
                        unitPrice: item.unit_price || item.unitPrice || item.purchasePrice || 0,
                        selectedItem: item
                      };
                    }
                    truckItemsMap[itemName].weight += vehicleWeight;
                  }
                }
              }
            });
          }
        } catch (e) {
          console.warn('Error parsing item description for vehicle stock:', e);
        }
      }
    });
    
    // Then, calculate stock from purchases (exclude direct_sale)
    purchases.forEach(purchase => {
      const itemName = purchase.itemName || purchase.item_name || 'Unknown';
      if (!itemName || itemName === 'Unknown') return;
      if ((purchase.destination || 'vehicle') === 'direct_sale') return;
      
      // Parse trucks data from purchase (matching Stock.js logic)
      let trucks = [];
      if (purchase.trucks && Array.isArray(purchase.trucks)) {
        trucks = purchase.trucks;
      } else if (purchase.notes) {
        try {
          const notesMatch = purchase.notes.match(/Additional Data: ({.*})/s);
          if (notesMatch) {
            const additionalData = JSON.parse(notesMatch[1]);
            if (additionalData.trucks && Array.isArray(additionalData.trucks)) {
              trucks = additionalData.trucks;
            }
            // Also check if trucks were merged into purchase object (from getPurchase parsing)
            if (!trucks.length && purchase.trucks && Array.isArray(purchase.trucks)) {
              trucks = purchase.trucks;
            }
          }
        } catch (e) {
          console.warn('Error parsing purchase notes:', e);
        }
      }
      
      
      // Process each truck/vehicle in the purchase
      trucks.forEach(truck => {
        // Prioritize truck.vehicleNumber over purchase.vehicleNumber
        // Normalize vehicle number: trim, lowercase, and remove extra spaces
        const truckVehicleNumber = (
          truck.vehicleNumber || 
          truck.vehicle_number || 
          purchase.vehicleNumber || 
          ''
        ).trim().replace(/\s+/g, ' ').toLowerCase();
        
        // Match vehicle numbers (handle both exact match and partial match for flexibility)
        if (truckVehicleNumber && truckVehicleNumber === targetVehicle) {
          const itemWeight = parseFloat(truck.weight || 0);
          if (itemWeight > 0) {
            if (!truckItemsMap[itemName]) {
              truckItemsMap[itemName] = {
                itemName: itemName,
                weight: 0,
                unitPrice: purchase.unitPrice || purchase.unit_price || 0,
                selectedItem: items.find(i => (i.itemName || i.name) === itemName) || null
              };
            }
            truckItemsMap[itemName].weight += itemWeight;
          }
        }
      });
      
      // Also check notes for vehicle information in description format
      if (purchase.notes && trucks.length === 0) {
        try {
          // Check for vehicle in description format: "Vehicles: Vehicle 1: ABC-123 (100 kg, ...)"
          const vehiclesMatch = purchase.notes.match(/Vehicles:\s*(.+?)(?:\s*\||$)/i);
          if (vehiclesMatch) {
            const vehiclesText = vehiclesMatch[1].trim();
            const vehicleEntries = vehiclesText.split(';').map(v => v.trim()).filter(v => v.length > 0);
            
            vehicleEntries.forEach(vehicleEntry => {
              const vehicleNumberMatch = vehicleEntry.match(/(?:Vehicle\s+\d+:\s*)?([A-Z0-9\s\-]+?)(?:\s*\(|\s*$)/i);
              if (vehicleNumberMatch) {
                const entryVehicleNumber = vehicleNumberMatch[1].trim().replace(/\s+/g, ' ').toLowerCase();
                if (entryVehicleNumber === targetVehicle) {
                  const weightMatch = vehicleEntry.match(/\(([\d.,]+)\s*kg/i);
                  const vehicleWeight = weightMatch ? parseFloat(weightMatch[1].replace(/,/g, '')) : 0;
                  if (vehicleWeight > 0) {
                    if (!truckItemsMap[itemName]) {
                      truckItemsMap[itemName] = {
                        itemName: itemName,
                        weight: 0,
                        unitPrice: purchase.unitPrice || purchase.unit_price || 0,
                        selectedItem: items.find(i => (i.itemName || i.name) === itemName) || null
                      };
                    }
                    truckItemsMap[itemName].weight += vehicleWeight;
                  }
                }
              }
            });
          }
        } catch (e) {
          console.warn('Error parsing purchase notes for truck stock:', e);
        }
      }
    });
    
    // Subtract sales from this vehicle (only source=vehicle; use sale.trucks when available)
    sales.forEach(sale => {
      const itemName = sale.itemName || sale.item_name || 'Unknown';
      if (!itemName || itemName === 'Unknown' || !truckItemsMap[itemName]) return;
      if ((sale.source || 'vehicle') !== 'vehicle') return;
      const targetNorm = (vehicleNumber || '').trim().replace(/\s+/g, ' ').toLowerCase();
      if (sale.trucks && Array.isArray(sale.trucks) && sale.trucks.length > 0) {
        sale.trucks.forEach(truck => {
          const vNum = (truck.vehicleNumber || '').trim().replace(/\s+/g, ' ').toLowerCase();
          if (vNum !== targetNorm) return;
          truckItemsMap[itemName].weight -= parseFloat(truck.weight || 0);
        });
      } else {
        const saleV = (sale.vehicleNumber || sale.vehicle_number || '').trim().replace(/\s+/g, ' ').toLowerCase();
        if (saleV !== targetNorm) return;
        truckItemsMap[itemName].weight -= parseFloat(sale.weight || sale.quantity || 0);
      }
      if (truckItemsMap[itemName].weight <= 0) delete truckItemsMap[itemName];
    });
    (offloads || []).forEach(o => {
      const vNum = (o.vehicleNumber || o.vehicle_number || '').trim().replace(/\s+/g, ' ').toLowerCase();
      if (vNum !== targetVehicle) return;
      const iname = (o.itemName || o.item_name || '').trim();
      const k = Object.keys(truckItemsMap || {}).find(x => (x || '').toLowerCase().trim() === (iname || '').toLowerCase().trim());
      if (!k) return;
      truckItemsMap[k].weight -= parseFloat(o.quantity || 0);
      if (truckItemsMap[k].weight <= 0) delete truckItemsMap[k];
    });
    
    // Subtract items already in cart for this vehicle
    cart.forEach(cartItem => {
      if (cartItem.vehicleNumber) {
        const cartVehicleNumber = (cartItem.vehicleNumber || '').trim().replace(/\s+/g, ' ').toLowerCase();
        const targetVehicleNormalized = (vehicleNumber || '').trim().replace(/\s+/g, ' ').toLowerCase();
        if (cartVehicleNumber === targetVehicleNormalized && cartItem.itemName) {
          if (truckItemsMap[cartItem.itemName]) {
            truckItemsMap[cartItem.itemName].weight -= parseFloat(cartItem.weight || 0);
            if (truckItemsMap[cartItem.itemName].weight <= 0) {
              delete truckItemsMap[cartItem.itemName];
            }
          }
        }
      }
    });
    
    // Return array of items with positive weight
    return Object.values(truckItemsMap)
      .filter(item => item.weight > 0)
      .map(item => ({
        ...item,
        weight: Math.max(0, item.weight)
      }));
  };

  useEffect(() => {
    loadData();
  }, []);

  // Reload vehicles when POS form opens (in case new vehicles were added)
  useEffect(() => {
    if (showForm && saleMode === 'truckWise') {
      const reloadVehicles = async () => {
        if (window.electronAPI && window.electronAPI.getVehicles) {
          try {
            const vehiclesData = await window.electronAPI.getVehicles();
            if (vehiclesData && vehiclesData.length > 0) {
              const vehiclesForSearch = vehiclesData
                .filter(v => {
                  if (!v) return false;
                  const plateNum = (v.plate_number || v.plateNumber || '').trim();
                  return plateNum !== '';
                })
                .map(v => {
                  const plateNum = (v.plate_number || v.plateNumber || '').trim();
                  return {
                    id: v.id,
                    plateNumber: plateNum,
                    plate_number: plateNum,
                    driverName: v.driver_name || v.driverName || null,
                    driver_name: v.driver_name || v.driverName || null,
                    make: v.make || null,
                    model: v.model || null,
                    year: v.year || null,
                    current_balance: v.current_balance || 0,
                    notes: v.notes || null
                  };
                });
              setVehicles(vehiclesForSearch);
            }
          } catch (error) {
            console.error('Error reloading vehicles:', error);
          }
        }
      };
      reloadVehicles();
    }
  }, [showForm, saleMode]);

  // Real-time form validation (for POS system)
  const validateForm = (data) => {
    const errors = {};
    
    if (!data.customerId) errors.customerId = 'Customer is required';
    if (!data.date) errors.date = 'Date is required';
    
    // Vehicle date validation for weight-wise mode
    if (saleMode === 'itemWeight' && (data.vehicleNumber || data.vehicleRent)) {
      if (!data.vehicleDate || data.vehicleDate.trim() === '') {
        errors.vehicleDate = 'Vehicle date is required when vehicle information is provided';
      }
    }
    
    // Driver and Vehicle are optional - only validate if vehicle rent is entered
    if (data.vehicleRent && parseFloat(data.vehicleRent) > 0) {
      if (!data.driverName || data.driverName.trim() === '') errors.driverName = 'Driver name is required when vehicle rent is entered';
      if (!data.vehicleNumber || data.vehicleNumber.trim() === '') errors.vehicleNumber = 'Vehicle number is required when vehicle rent is entered';
    }
    
    // Items payment validation
    const itemsPaymentType = data.itemsPaymentType || data.paymentType;
    if (!itemsPaymentType) {
      errors.itemsPaymentType = 'Items payment type must be selected';
    } else {
      if (itemsPaymentType === 'cash') {
        if (!data.itemsPaymentMethod && !data.paymentMethod) {
          errors.itemsPaymentMethod = 'Items payment method is required for cash payment';
        }
      } else if (itemsPaymentType === 'credit') {
        if (!data.itemsPaymentAccountId && !data.bank_account_id) {
          errors.itemsPaymentAccountId = 'Bank account is required for credit sales';
        }
      }
    }
    
    // Rent payment validation (only if rent > 0)
    const vehicleRent = parseFloat(data.vehicleRent) || 0;
    if (vehicleRent > 0) {
      const rentPaymentType = data.rentPaymentType || 'credit';
      if (rentPaymentType === 'immediate') {
        if (!data.rentPaymentMethod) {
          errors.rentPaymentMethod = 'Rent payment method is required for immediate payment';
        }
      }
      // For credit, validation depends on rentPayer (handled in database)
    }
    
    if (cart.length === 0) errors.cart = 'At least one item must be added to cart';
    
    setFormErrors(errors);
    setIsFormValid(Object.keys(errors).length === 0);
    
    return Object.keys(errors).length === 0;
  };

  // Effect to validate form when formData changes
  useEffect(() => {
    if (showForm) {
      validateForm(formData);
    }
  }, [formData, showForm]);

  const loadData = async () => {
    try {
      setLoading(true);
      
      // Load real data from database
      let realSales = [];
      let realCustomers = [];
      let realItems = [];
      let realPurchases = [];
      let realOffloads = [];
      
      if (window.electronAPI) {
        try {
          // Load sales
          if (window.electronAPI.getSales) {
            realSales = await window.electronAPI.getSales();
          }
          
          // Load purchases (needed for vehicle-specific stock calculation)
          if (window.electronAPI.getPurchases) {
            realPurchases = await window.electronAPI.getPurchases();
          }
          if (window.electronAPI.getOffloads) try { realOffloads = await window.electronAPI.getOffloads(); } catch (_) {}
          
          // Load customers
          if (window.electronAPI.getCustomers) {
            realCustomers = await window.electronAPI.getCustomers();
            // Ensure customers is an array and normalize data structure
            if (!Array.isArray(realCustomers)) {
              console.warn('Customers data is not an array:', realCustomers);
              realCustomers = [];
            } else {
              // Normalize customer data structure - ensure all customers have required fields
              realCustomers = realCustomers
                .filter(customer => customer && (customer.id || customer.customer_id))
                .map(customer => ({
                  ...customer,
                  id: customer.id || customer.customer_id,
                  name: customer.name || 'Unnamed Customer',
                  current_balance: parseFloat(customer.current_balance || customer.currentBalance || 0),
                  phone: customer.phone || '',
                  address: customer.address || ''
                }));
              console.log(`Loaded ${realCustomers.length} customers for POS`);
            }
          }
          
          // Load items (getItems already deduplicates items by name)
          if (window.electronAPI.getItems) {
            realItems = await window.electronAPI.getItems();
            
            // Additional frontend deduplication as safety measure
            // Group items by normalized name (case-insensitive, trimmed, whitespace normalized)
            const itemMap = new Map();
            realItems.forEach(item => {
              // Normalize item name: trim, lowercase, and collapse multiple spaces (same as database)
              const itemName = (item.name || item.itemName || '').trim().toLowerCase().replace(/\s+/g, ' ');
              if (!itemName) return;
              
              const weight = parseFloat(item.weight || item.currentStock || 0) || 0;
              const unitPrice = parseFloat(item.unit_price || item.unitPrice || item.purchasePrice || 0) || 0;
              
              if (itemMap.has(itemName)) {
                // Merge duplicate - aggregate weights and use weighted average price
                const existing = itemMap.get(itemName);
                const existingWeight = parseFloat(existing.weight || existing.currentStock || 0) || 0;
                const existingPrice = parseFloat(existing.unit_price || existing.unitPrice || existing.purchasePrice || 0) || 0;
                
                const totalWeight = existingWeight + weight;
                let averagePrice = 0;
                if (totalWeight > 0) {
                  const totalValue = (existingWeight * existingPrice) + (weight * unitPrice);
                  averagePrice = totalValue / totalWeight;
                } else {
                  averagePrice = existingPrice > 0 ? existingPrice : (unitPrice > 0 ? unitPrice : 0);
                }
                
                // Update existing item with merged values
                existing.weight = totalWeight;
                existing.currentStock = totalWeight;
                existing.unit_price = averagePrice;
                existing.unitPrice = averagePrice;
                existing.purchasePrice = averagePrice;
                // Keep the original name from the first item (not normalized)
                if (!existing.name && !existing.itemName) {
                  existing.name = item.name || item.itemName;
                  existing.itemName = item.name || item.itemName;
                }
              } else {
                // First occurrence - keep original name
                itemMap.set(itemName, { 
                  ...item,
                  name: item.name || item.itemName,
                  itemName: item.name || item.itemName
                });
              }
            });
            
            // Convert back to array and filter out empty items
            realItems = Array.from(itemMap.values()).filter(item => {
              const weight = parseFloat(item.weight || item.currentStock || 0) || 0;
              const price = parseFloat(item.unit_price || item.unitPrice || item.purchasePrice || 0) || 0;
              return weight > 0 || price > 0;
            });
          }
          
          // Load bank accounts
          if (window.electronAPI?.getBankAccounts) {
            try {
              const banksData = await window.electronAPI.getBankAccounts() || [];
              // Filter to show only owner bank accounts (non-cash accounts where isOwner is not false)
              const ownerBanks = banksData.filter(acc => {
                const accountType = acc.account_type || acc.accountType;
                // Exclude cash accounts
                if (accountType === 'cash') return false;
                // Include if isOwner is true, or if isOwner is not set (default to owner)
                return acc.isOwner !== false && acc.is_owner !== false;
              });
              setBankAccounts(ownerBanks);
            } catch (error) {
              console.error('Error loading bank accounts:', error);
              setBankAccounts([]);
            }
          } else if (window.electronAPI?.storageGetAll) {
            // Fallback to storageGetAll
            try {
              const banksData = await window.electronAPI.storageGetAll('bank_accounts') || [];
              // Filter to show only owner bank accounts (non-cash accounts where isOwner is not false)
              const ownerBanks = banksData.filter(acc => {
                const accountType = acc.account_type || acc.accountType;
                // Exclude cash accounts
                if (accountType === 'cash') return false;
                // Include if isOwner is true, or if isOwner is not set (default to owner)
                return acc.isOwner !== false && acc.is_owner !== false;
              });
              setBankAccounts(ownerBanks);
            } catch (error) {
              console.error('Error loading bank accounts (fallback):', error);
              setBankAccounts([]);
            }
          }
          
          // Load drivers and vehicles from database
          if (window.electronAPI && window.electronAPI.getVehicles) {
            try {
              const vehiclesData = await window.electronAPI.getVehicles();
              
              if (!vehiclesData || vehiclesData.length === 0) {
                console.log('No vehicles found in database');
                setDrivers([]);
                setVehicles([]);
              } else {
                console.log(`Loaded ${vehiclesData.length} vehicles from database`);
                
                // Extract unique drivers from vehicles
                const uniqueDrivers = vehiclesData
                  .filter(v => v && (v.driver_name || v.driverName))
                  .map(v => ({
                    id: v.id,
                    driverName: v.driver_name || v.driverName,
                    plateNumber: v.plate_number || v.plateNumber,
                    current_balance: v.current_balance || 0
                  }))
                  .filter((driver, index, self) => 
                    index === self.findIndex(d => d.driverName === driver.driverName)
                  );
                setDrivers(uniqueDrivers);
                
                // Load vehicles for vehicle search - only use vehicles from database
                const vehiclesForSearch = vehiclesData
                  .filter(v => {
                    if (!v) return false;
                    // Check for plate_number (database field) first, then plateNumber
                    const plateNum = v.plate_number || v.plateNumber;
                    if (!plateNum || plateNum.trim() === '') {
                      console.warn('Vehicle without plate number:', v);
                      return false;
                    }
                    return true;
                  })
                  .map(v => {
                    // Use plate_number (database field) as primary source
                    const plateNum = (v.plate_number || v.plateNumber || '').trim();
                    return {
                      id: v.id,
                      plateNumber: plateNum,
                      plate_number: plateNum, // Ensure both fields are set
                      driverName: v.driver_name || v.driverName || null,
                      driver_name: v.driver_name || v.driverName || null,
                      make: v.make || null,
                      model: v.model || null,
                      year: v.year || null,
                      current_balance: v.current_balance || 0,
                      notes: v.notes || null
                    };
                  });
                setVehicles(vehiclesForSearch);
                console.log(`Set ${vehiclesForSearch.length} vehicles for display:`, vehiclesForSearch.map(v => v.plateNumber));
              }
            } catch (error) {
              console.error('Error loading vehicles from database:', error);
              setDrivers([]);
              setVehicles([]);
            }
          } else {
            console.error('Electron API not available - cannot load vehicles');
            setDrivers([]);
            setVehicles([]);
          }
        } catch (error) {
          console.error('Error loading from database:', error);
        }
      }
      
      // Fallback to mock data if database fails or not available
      if (realSales.length === 0) {
        realSales = [];
      }
      
      if (realCustomers.length === 0) {
        realCustomers = [];
      }
      
      if (realItems.length === 0) {
        realItems = [];
      }
      
      setSales(realSales);
      setCustomers(realCustomers);
      setItems(realItems);
      setPurchases(realPurchases);
      setOffloads(realOffloads || []);
      setLoading(false);
    } catch (error) {
      console.error('Error loading data:', error);
      setLoading(false);
    }
  };

  // Refresh data function
  const refreshData = async () => {
    await loadData();
    setSuccessMessage('Data refreshed successfully!');
    setTimeout(() => setSuccessMessage(''), 3000);
  };

  // Calculate cart totals (includes form vehicle rent + per-item vehicle rent from popup separate flow)
  const calculateCartTotal = () => {
    try {
      const itemsTotal = (cart || []).reduce((sum, item) => {
        if (!item) return sum;
        const weight = parseFloat(item.weight) || 0;
        const unitPrice = parseFloat(item.unitPrice) || 0;
        return sum + (weight * unitPrice);
      }, 0);
      const formVehicleRent = parseFloat(formData.vehicleRent) || 0;
      const cartItemRent = (cart || []).reduce((sum, item) => sum + (parseFloat(item.vehicleRent) || 0), 0);
      return Math.round(itemsTotal + formVehicleRent + cartItemRent);
    } catch (error) {
      console.error('Error calculating cart total:', error);
      return 0;
    }
  };

  // Add item to cart
  const addToCart = () => {
    if (!currentItem.itemName) {
      confirmDialog.confirmAction({
        title: 'Item Not Selected',
        message: 'Please select an item from the grid first.',
        type: 'warning',
        confirmText: 'OK',
        onConfirm: () => {}
      });
      return;
    }

    if (!currentItem.weight || parseFloat(currentItem.weight) <= 0) {
      confirmDialog.confirmAction({
        title: 'Weight Required',
        message: 'Please enter a valid weight (greater than 0 kg).',
        type: 'warning',
        confirmText: 'OK',
        onConfirm: () => {}
      });
      return;
    }

    const weight = parseFloat(currentItem.weight);
    const unitPrice = parseFloat(currentItem.unitPrice) || 0;
    
    if (weight <= 0) {
      confirmDialog.confirmAction({
        title: 'Invalid Weight',
        message: 'Weight must be greater than 0 kg.',
        type: 'warning',
        confirmText: 'OK',
        onConfirm: () => {}
      });
      return;
    }

    if (unitPrice <= 0) {
      confirmDialog.confirmAction({
        title: 'Invalid Price',
        message: 'Price per kg must be greater than 0.',
        type: 'warning',
        confirmText: 'OK',
        onConfirm: () => {}
      });
      return;
    }

    // Check stock availability - STRICT VALIDATION
    // For weight-wise mode: check total stock
    // For truck-wise mode: check vehicle-specific stock
    if (currentItem.selectedItem) {
      let availableStock = 0;
      
      if (saleMode === 'truckWise' && truckWiseData.vehicleNumber) {
        // Truck-wise mode: check stock in specific vehicle
        availableStock = getStockByVehicle(currentItem.itemName, truckWiseData.vehicleNumber);
      } else {
        // Weight-wise mode: check total stock
        availableStock = getTotalStock(currentItem.itemName);
      }
      
      // Check if weight exceeds available stock
      if (weight > availableStock) {
        const stockType = saleMode === 'truckWise' ? `in vehicle ${truckWiseData.vehicleNumber}` : 'total';
        confirmDialog.confirmAction({
          title: 'Insufficient Stock',
          message: `Cannot add ${weight} kg. Available stock ${stockType}: ${availableStock} kg.\n\nPlease reduce the weight or check inventory.`,
          type: 'error',
          confirmText: 'OK',
          onConfirm: () => {
            // Auto-set weight to available stock
            setCurrentItem({
              ...currentItem,
              weight: availableStock.toString()
            });
          }
        });
        return;
      }

      // Check if item is already in cart and would exceed stock when combined
      let existingCartItems = [];
      if (saleMode === 'truckWise' && truckWiseData.vehicleNumber) {
        // For truck-wise: only check items for this specific vehicle
        existingCartItems = (cart || []).filter(item => 
          item && 
          item.itemName === currentItem.itemName && 
          item.vehicleNumber && 
          item.vehicleNumber.toLowerCase() === truckWiseData.vehicleNumber.toLowerCase()
        );
      } else {
        // For weight-wise: check all items with same name
        existingCartItems = (cart || []).filter(item => item && item.itemName === currentItem.itemName);
      }
      
      const totalCartWeight = existingCartItems.reduce((sum, item) => {
        if (!item) return sum;
        return sum + (parseFloat(item.weight) || 0);
      }, 0);
      
      if (totalCartWeight + weight > availableStock) {
        const remainingStock = availableStock - totalCartWeight;
        const stockType = saleMode === 'truckWise' ? `in vehicle ${truckWiseData.vehicleNumber}` : 'total';
        confirmDialog.confirmAction({
          title: 'Stock Limit Exceeded',
          message: `You already have ${totalCartWeight} kg in cart. Only ${remainingStock.toFixed(2)} kg remaining ${stockType}.\n\nTotal would be ${(totalCartWeight + weight).toFixed(2)} kg but only ${availableStock} kg available.`,
          type: 'error',
          confirmText: 'OK',
          onConfirm: () => {
            // Auto-set weight to remaining stock
            setCurrentItem({
              ...currentItem,
              weight: remainingStock > 0 ? remainingStock.toString() : '0'
            });
          }
        });
        return;
      }
    }

    const newCartItem = {
      id: Date.now(),
      itemName: currentItem.itemName,
      weight: weight,
      unitPrice: unitPrice,
      subtotal: Math.round(weight * unitPrice * 100) / 100, // Round to 2 decimals
      selectedItem: currentItem.selectedItem,
      vehicleNumber: saleMode === 'truckWise' && truckWiseData.vehicleNumber ? truckWiseData.vehicleNumber : null
    };

    setCart([...cart, newCartItem]);
    setCurrentItem({
      itemName: '',
      weight: '',
      unitPrice: '',
      selectedItem: null
    });
    setItemSearchTerm('');
    setShowItemSuggestions(false);
    
    // Show success feedback
    setSuccessMessage(`${currentItem.itemName} (${weight} kg) added to cart!`);
    setTimeout(() => setSuccessMessage(''), 2000);
  };

  // Remove item from cart
  const removeFromCart = (itemId) => {
    setCart(cart.filter(item => item.id !== itemId));
  };

  // Open POS Item Weight-wise popup (replaces inline card)
  const openPOSItemPopup = (item) => {
    const itemName = item.itemName || item.name || 'Unknown';
    const itemPrice = item.unit_price || item.unitPrice || item.sellingPrice || item.purchasePrice || 0;
    setPosPopupItem({ itemName, selectedItem: item });
    setPosPopupForm({
      weight: '',
      ratePerKg: itemPrice > 0 ? itemPrice.toString() : '',
      vehicleOption: 'combine',
      numVehicles: 1,
      vehicles: [{ vehicleNumber: '', loadedWeight: '', rentPerVehicle: '' }],
      rentPayer: 'owner'
    });
    setShowPOSItemPopup(true);
    setItemSearchTerm('');
  };

  // Sync vehicles array when numVehicles changes
  const setPosPopupNumVehicles = (n) => {
    const num = Math.max(1, parseInt(n, 10) || 1);
    setPosPopupForm(prev => {
      const vehicles = [...prev.vehicles];
      while (vehicles.length < num) {
        vehicles.push({ vehicleNumber: '', loadedWeight: '', rentPerVehicle: '' });
      }
      return { ...prev, numVehicles: num, vehicles: vehicles.slice(0, num) };
    });
  };

  // Add to cart from POS Item popup (weight-wise only)
  const addToCartFromPopup = () => {
    if (!posPopupItem?.itemName) return;
    const weight = parseFloat(posPopupForm.weight);
    const rate = parseFloat(posPopupForm.ratePerKg) || 0;
    if (!weight || weight <= 0) {
      confirmDialog.confirmAction({
        title: 'Weight Required',
        message: 'Please enter a valid weight (greater than 0 kg).',
        type: 'warning',
        confirmText: 'OK',
        onConfirm: () => {}
      });
      return;
    }
    if (rate <= 0) {
      confirmDialog.confirmAction({
        title: 'Rate Required',
        message: 'Please enter a valid rate per kg.',
        type: 'warning',
        confirmText: 'OK',
        onConfirm: () => {}
      });
      return;
    }
    const availableStock = getTotalStock(posPopupItem.itemName);
    if (weight > availableStock) {
      confirmDialog.confirmAction({
        title: 'Insufficient Stock',
        message: `Cannot add ${weight} kg. Available stock: ${availableStock} kg.`,
        type: 'error',
        confirmText: 'OK',
        onConfirm: () => {}
      });
      return;
    }
    const existingWeight = (cart || []).filter(i => i.itemName === posPopupItem.itemName).reduce((s, i) => s + (parseFloat(i.weight) || 0), 0);
    if (existingWeight + weight > availableStock) {
      confirmDialog.confirmAction({
        title: 'Stock Limit Exceeded',
        message: `Only ${(availableStock - existingWeight).toFixed(2)} kg remaining for ${posPopupItem.itemName}.`,
        type: 'error',
        confirmText: 'OK',
        onConfirm: () => {}
      });
      return;
    }

    if (posPopupForm.vehicleOption === 'combine') {
      const newItem = {
        id: Date.now(),
        itemName: posPopupItem.itemName,
        weight,
        unitPrice: rate,
        subtotal: Math.round(weight * rate * 100) / 100,
        selectedItem: posPopupItem.selectedItem,
        vehicleNumber: null,
        vehicleOption: 'combine'
      };
      setCart([...cart, newItem]);
      setSuccessMessage(`${posPopupItem.itemName} (${weight} kg) added to cart!`);
    } else {
      // separate: one cart item per vehicle
      const { vehicles, rentPayer } = posPopupForm;
      let totalLoaded = 0;
      for (const v of vehicles) {
        const w = parseFloat(v.loadedWeight) || 0;
        if (w <= 0) {
          confirmDialog.confirmAction({
            title: 'Vehicle Details Required',
            message: 'Please enter loaded weight for all vehicles.',
            type: 'warning',
            confirmText: 'OK',
            onConfirm: () => {}
          });
          return;
        }
        if (!(v.vehicleNumber || '').trim()) {
          confirmDialog.confirmAction({
            title: 'Vehicle Details Required',
            message: 'Please enter vehicle number for all vehicles.',
            type: 'warning',
            confirmText: 'OK',
            onConfirm: () => {}
          });
          return;
        }
        totalLoaded += w;
      }
      if (Math.abs(totalLoaded - weight) > 0.01) {
        confirmDialog.confirmAction({
          title: 'Weight Mismatch',
          message: `Total loaded weight (${totalLoaded} kg) must equal item weight (${weight} kg).`,
          type: 'warning',
          confirmText: 'OK',
          onConfirm: () => {}
        });
        return;
      }
      const newItems = vehicles.map((v, idx) => {
        const w = parseFloat(v.loadedWeight) || 0;
        const rent = parseFloat(v.rentPerVehicle) || 0;
        return {
          id: Date.now() + idx,
          itemName: posPopupItem.itemName,
          weight: w,
          unitPrice: rate,
          subtotal: Math.round(w * rate * 100) / 100,
          selectedItem: posPopupItem.selectedItem,
          vehicleNumber: (v.vehicleNumber || '').trim(),
          vehicleOption: 'separate',
          vehicleRent: rent,
          rentPayer
        };
      });
      setCart([...cart, ...newItems]);
      setSuccessMessage(`${posPopupItem.itemName} (${vehicles.length} vehicle(s)) added to cart!`);
    }
    setShowPOSItemPopup(false);
    setPosPopupItem(null);
    setTimeout(() => setSuccessMessage(''), 2000);
  };

  // Calculate total amount when cart or vehicle rent changes
  useEffect(() => {
    const total = calculateCartTotal();
    setFormData(prev => ({
      ...prev,
      totalAmount: total
    }));
  }, [cart, formData.vehicleRent]);

  // Handle driver search
  const handleDriverSearch = (searchTerm) => {
    setDriverSearchTerm(searchTerm);
    setFormData(prev => ({ ...prev, driverName: searchTerm }));
    setShowDriverSuggestions(searchTerm.length > 0);
  };

  // Handle driver selection
  const handleDriverSelect = (driver) => {
    setSelectedDriver(driver);
    setFormData(prev => ({ ...prev, driverName: driver.name }));
    setDriverSearchTerm(driver.name);
    setShowDriverSuggestions(false);
  };

  // Create new driver
  const createNewDriver = async (driverName) => {
    try {
      // Create a new vehicle account for this driver
      const newDriver = {
        name: driverName,
        phone: '',
        plate_number: `DRIVER-${Date.now()}`,
        plateNumber: `DRIVER-${Date.now()}`,
        driver_name: driverName,
        driverName: driverName,
        model: 'Driver Account',
        year: new Date().getFullYear(),
        capacity: 0,
        type: 'Driver',
        status: 'active',
        current_balance: 0,
        opening_balance: 0,
        notes: `Auto-created driver account for ${driverName}`,
        created_at: new Date().toISOString()
      };
      
      const savedDriver = await window.electronAPI.addVehicle(newDriver);
      // Update local drivers list
      setDrivers(prev => [...prev, {
        id: savedDriver.id,
        name: savedDriver.driver_name || savedDriver.driverName,
        vehicle_number: savedDriver.plate_number || savedDriver.plateNumber,
        current_balance: savedDriver.current_balance || 0
      }]);
      
      setSelectedDriver({
        id: savedDriver.id,
        name: savedDriver.driver_name || savedDriver.driverName,
        vehicle_number: savedDriver.plate_number || savedDriver.plateNumber,
        current_balance: savedDriver.current_balance || 0
      });
      
      return savedDriver;
    } catch (error) {
      console.error('Error creating new driver:', error);
      throw error;
    }
  };

  // Handle vehicle search
  const handleVehicleSearch = (searchTerm) => {
    setVehicleSearchTerm(searchTerm);
    setFormData(prev => ({ ...prev, vehicleNumber: searchTerm }));
    setShowVehicleSuggestions(searchTerm.length > 0);
  };

  // Handle vehicle selection
  const handleVehicleSelect = (vehicle) => {
    setSelectedVehicle(vehicle);
    setFormData(prev => ({ ...prev, vehicleNumber: vehicle.plate_number || vehicle.name }));
    setVehicleSearchTerm(vehicle.plate_number || vehicle.name);
    setShowVehicleSuggestions(false);
  };

  // Create new vehicle
  const createNewVehicle = async (vehicleNumber, driverName) => {
    try {
      // Create a new vehicle account
      const newVehicle = {
        name: vehicleNumber,
        phone: '',
        plate_number: vehicleNumber,
        plateNumber: vehicleNumber,
        driver_name: driverName || 'Unknown Driver',
        driverName: driverName || 'Unknown Driver',
        model: 'Unknown',
        year: new Date().getFullYear(),
        capacity: 0,
        type: 'Truck',
        status: 'active',
        current_balance: 0,
        opening_balance: 0,
        notes: `Auto-created vehicle account - Driver: ${driverName || 'Unknown'}`,
        created_at: new Date().toISOString()
      };
      
      const savedVehicle = await window.electronAPI.addVehicle(newVehicle);
      // Update local vehicles list
      setVehicles(prev => [...prev, {
        id: savedVehicle.id,
        name: savedVehicle.plate_number || savedVehicle.plateNumber,
        plate_number: savedVehicle.plate_number || savedVehicle.plateNumber,
        driver_name: savedVehicle.driver_name || savedVehicle.driverName,
        model: savedVehicle.model,
        year: savedVehicle.year,
        current_balance: savedVehicle.current_balance || 0,
        notes: savedVehicle.notes
      }]);
      
      setSelectedVehicle({
        id: savedVehicle.id,
        name: savedVehicle.plate_number || savedVehicle.plateNumber,
        plate_number: savedVehicle.plate_number || savedVehicle.plateNumber,
        driver_name: savedVehicle.driver_name || savedVehicle.driverName,
        model: savedVehicle.model,
        year: savedVehicle.year,
        current_balance: savedVehicle.current_balance || 0,
        notes: savedVehicle.notes
      });
      
      return savedVehicle;
    } catch (error) {
      console.error('Error creating new vehicle:', error);
      throw error;
    }
  };

  // Helper function to get selected item
  const getSelectedItem = () => {
    try {
      const selectedItem = (items || []).find(item => item && (item.itemName || item.name) === formData.itemName);
      return selectedItem;
    } catch (error) {
      console.error('Error in getSelectedItem:', error);
      return null;
    }
  };

  // Handler function for adding truck to cart with sale rate
  const handleAddTruckToCart = () => {
    if (!selectedTruckForSale || !saleRateInput || parseFloat(saleRateInput) <= 0) {
      confirmDialog.confirmAction({
        title: 'Invalid Sale Rate',
        message: 'Please enter a valid sale rate (greater than 0).',
        type: 'warning',
        confirmText: 'OK',
        onConfirm: () => {}
      });
      return;
    }

    const saleRate = parseFloat(saleRateInput);
    
    // Validate stock one more time
    const stockErrors = [];
    selectedTruckForSale.items.forEach(item => {
      const availableStock = getStockByVehicle(item.itemName, selectedTruckForSale.vehicleNumber);
      if (item.weight > availableStock) {
        stockErrors.push(`${item.itemName}: Weight ${item.weight} kg exceeds available stock ${availableStock} kg`);
      }
    });

    if (stockErrors.length > 0) {
      confirmDialog.confirmAction({
        title: 'Stock Validation Failed',
        message: `Cannot add truck to cart. Stock errors:\n\n${stockErrors.join('\n')}\n\nPlease check inventory.`,
        type: 'error',
        confirmText: 'OK',
        onConfirm: () => {}
      });
      return;
    }
    
    // Add all items from truck to cart with the entered sale rate
    selectedTruckForSale.items.forEach(item => {
      const newCartItem = {
        id: Date.now() + Math.random(),
        itemName: item.itemName,
        weight: item.weight,
        unitPrice: saleRate, // Use the entered sale rate
        subtotal: Math.round(item.weight * saleRate * 100) / 100,
        selectedItem: item.selectedItem,
        vehicleNumber: selectedTruckForSale.vehicleNumber
      };
      setCart(prev => [...prev, newCartItem]);
    });
    
    setSuccessMessage(`Added ${selectedTruckForSale.items.length} item(s) from ${selectedTruckForSale.vehicleNumber} to cart at ${formatCurrency(saleRate)}/kg!`);
    setTimeout(() => setSuccessMessage(''), 3000);
    
    // Close modal
    setShowSaleRateModal(false);
    setSelectedTruckForSale(null);
    setSaleRateInput('');
  };



  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      // Validate cart and required fields
      if (cart.length === 0) {
        confirmDialog.confirmAction({
          title: 'Empty Cart',
          message: 'Please add at least one item to the cart before completing the sale.',
          type: 'warning',
          confirmText: 'OK',
          onConfirm: () => {}
        });
        return;
      }

      // Detailed validation with clear error messages
      if (!formData.customerId) {
        confirmDialog.confirmAction({
          title: 'Customer Required',
          message: 'Please select a customer from the dropdown to continue.',
          type: 'warning',
          confirmText: 'OK',
          onConfirm: () => {}
        });
        return;
      }

      // Driver and Vehicle are optional - only validate if vehicle rent is entered
      if (formData.vehicleRent && parseFloat(formData.vehicleRent) > 0) {
        if (!formData.driverName || formData.driverName.trim() === '') {
          confirmDialog.confirmAction({
            title: 'Driver Required',
            message: 'Please enter or select a driver name when vehicle rent is entered.',
            type: 'warning',
            confirmText: 'OK',
            onConfirm: () => {}
          });
          return;
        }

        if (!formData.vehicleNumber || formData.vehicleNumber.trim() === '') {
          confirmDialog.confirmAction({
            title: 'Vehicle Required',
            message: 'Please enter or select a vehicle number when vehicle rent is entered.',
            type: 'warning',
            confirmText: 'OK',
            onConfirm: () => {}
          });
          return;
        }
      }

      // Validate vehicle date for weight-wise mode
      if (saleMode === 'itemWeight' && (formData.vehicleNumber || formData.vehicleRent)) {
        if (!formData.vehicleDate || formData.vehicleDate.trim() === '') {
          confirmDialog.confirmAction({
            title: 'Vehicle Date Required',
            message: 'Please enter vehicle date when vehicle information is provided for weight-wise sales.',
            type: 'warning',
            confirmText: 'OK',
            onConfirm: () => {}
          });
          return;
        }
      }

      // Validate items payment
      const itemsPaymentType = formData.itemsPaymentType || formData.paymentType;
      if (!itemsPaymentType) {
        confirmDialog.confirmAction({
          title: 'Items Payment Type Required',
          message: 'Please select a payment type (Cash or Credit) for items in the Payment Options modal.',
          type: 'warning',
          confirmText: 'OK',
          onConfirm: () => {}
        });
        return;
      }
      
      if (itemsPaymentType === 'credit' && !formData.itemsPaymentAccountId && !formData.bank_account_id) {
        confirmDialog.confirmAction({
          title: 'Bank Account Required',
          message: 'Please select a bank account for items credit payment (receivable) in the Payment Options modal.',
          type: 'warning',
          confirmText: 'OK',
          onConfirm: () => {}
        });
        return;
      }
      
      if (itemsPaymentType === 'cash' && !formData.itemsPaymentMethod && !formData.paymentMethod) {
        confirmDialog.confirmAction({
          title: 'Payment Method Required',
          message: 'Please select a payment method (Cash or Bank Account) for items cash payment in the Payment Options modal.',
          type: 'warning',
          confirmText: 'OK',
          onConfirm: () => {}
        });
        return;
      }

      // Validate rent payment (only if rent > 0)
      const vehicleRent = parseFloat(formData.vehicleRent) || 0;
      if (vehicleRent > 0) {
        const rentPaymentType = formData.rentPaymentType || 'credit';
        if (rentPaymentType === 'immediate' && !formData.rentPaymentMethod) {
          confirmDialog.confirmAction({
            title: 'Rent Payment Method Required',
            message: 'Please select a payment method (Cash or Bank Account) for rent immediate payment in the Payment Options modal.',
            type: 'warning',
            confirmText: 'OK',
            onConfirm: () => {}
          });
          return;
        }
      }

      // Show confirmation dialog before completing sale
      const cartTotal = cart.reduce((sum, item) => sum + item.subtotal, 0);
      const cartItemRent = cart.reduce((sum, item) => sum + (parseFloat(item.vehicleRent) || 0), 0);
      const totalVehicleRent = vehicleRent + cartItemRent;
      const grandTotal = calculateCartTotal();
      
      // Build payment summary (itemsPaymentType already declared above)
      const itemsPaymentMethod = formData.itemsPaymentMethod || formData.paymentMethod;
      const itemsPaymentAmount = parseFloat(formData.itemsPaymentAmount) || cartTotal;
      const itemsPaymentSummary = itemsPaymentType === 'cash' 
        ? `Cash (${itemsPaymentMethod === 'cash' ? 'Cash' : (bankAccounts.find(b => b.id == itemsPaymentMethod)?.accountName || 'Bank')}) - ${formatCurrency(itemsPaymentAmount)}`
        : `Credit (${bankAccounts.find(b => b.id == (formData.itemsPaymentAccountId || formData.bank_account_id))?.accountName || 'Bank'})`;
      
      let rentPaymentSummary = '';
      if (totalVehicleRent > 0) {
        const rentPaymentType = formData.rentPaymentType || 'credit';
        if (rentPaymentType === 'immediate' && vehicleRent > 0) {
          const rentPaymentMethod = formData.rentPaymentMethod;
          const rentPaymentAmount = parseFloat(formData.rentPaymentAmount) || vehicleRent;
          rentPaymentSummary = `Immediate (${rentPaymentMethod === 'cash' ? 'Cash' : (bankAccounts.find(b => b.id == rentPaymentMethod)?.accountName || 'Bank')}) - ${formatCurrency(rentPaymentAmount)}${cartItemRent > 0 ? ` + ${formatCurrency(cartItemRent)} per-item rent` : ''}`;
        } else {
          const rp = formData.rentPayer || 'owner';
          const rpLabel = rp === 'owner' ? 'You' : rp === 'pay_from_customer' ? 'From customer account' : rp === 'pay_from_supplier' ? 'From supplier account' : rp;
          rentPaymentSummary = `Credit (${rpLabel})${cartItemRent > 0 ? ` + per-item rent from popup` : ''}`;
        }
      }
      
      // Show confirmation dialog
      confirmDialog.confirmAction({
        title: 'Confirm Sale',
        message: `Complete sale with ${cart.length} item(s)?\n\nItems Total: ${formatCurrency(cartTotal)}\n${totalVehicleRent > 0 ? `Vehicle Rent: ${formatCurrency(totalVehicleRent)}\n` : ''}Grand Total: ${formatCurrency(grandTotal)}\n\nCustomer: ${(customers || []).find(c => c && c.id == formData.customerId)?.name || 'Unknown'}\n\nItems Payment: ${itemsPaymentSummary}${totalVehicleRent > 0 ? `\nRent Payment: ${rentPaymentSummary}` : ''}`,
        type: 'info',
        confirmText: 'Confirm Sale',
        cancelText: 'Cancel',
        onConfirm: async () => {
          await processSaleCompletion(cartTotal, totalVehicleRent, grandTotal);
        }
      });
      return; // Exit early, processSaleCompletion will be called on confirm
    } catch (error) {
      console.error('Error in handleSubmit:', error);
      confirmDialog.confirmAction({
        title: 'Save Failed',
        message: `Error saving sale: ${error.message || 'Unknown error occurred'}`,
        type: 'danger',
        confirmText: 'OK',
        onConfirm: () => {}
      });
    }
  };

  // Process sale after confirmation
  const processSaleCompletion = async (cartTotal, vehicleRent, grandTotal) => {
    try {
      // Validate stock one more time before processing
      const stockErrors = [];
      for (const cartItem of cart) {
        if (cartItem.selectedItem) {
          let availableStock = 0;
          
          // For truck-wise sales: check vehicle-specific stock
          if (cartItem.vehicleNumber) {
            availableStock = getStockByVehicle(cartItem.itemName, cartItem.vehicleNumber);
          } else {
            // For weight-wise sales: check total stock
            availableStock = getTotalStock(cartItem.itemName);
          }
          
          // Also check other items in cart for the same item/vehicle combination
          const otherCartItems = cart.filter(item => 
            item.itemName === cartItem.itemName &&
            (cartItem.vehicleNumber 
              ? (item.vehicleNumber && item.vehicleNumber.toLowerCase() === cartItem.vehicleNumber.toLowerCase())
              : !item.vehicleNumber
            ) &&
            item.id !== cartItem.id
          );
          const totalCartWeight = otherCartItems.reduce((sum, item) => sum + (parseFloat(item.weight) || 0), 0);
          
          if (totalCartWeight + cartItem.weight > availableStock) {
            const stockType = cartItem.vehicleNumber ? `in vehicle ${cartItem.vehicleNumber}` : 'total';
            stockErrors.push(`${cartItem.itemName}${cartItem.vehicleNumber ? ` (${cartItem.vehicleNumber})` : ''}: Total weight ${(totalCartWeight + cartItem.weight).toFixed(2)} kg exceeds available stock ${stockType} ${availableStock} kg`);
          }
        }
      }

      if (stockErrors.length > 0) {
        confirmDialog.confirmAction({
          title: 'Stock Validation Failed',
          message: `Cannot proceed with sale. Stock errors:\n\n${stockErrors.join('\n')}\n\nPlease adjust quantities or check inventory.`,
          type: 'error',
          confirmText: 'OK',
          onConfirm: () => {}
        });
        return;
      }

      // Process each cart item as a separate sale
      let successCount = 0;
      let errorCount = 0;
      const errors = [];
      let firstSaleId = null; // Track first sale ID for vehicle rent linking
      
      for (let i = 0; i < cart.length; i++) {
        const cartItem = cart[i];
        try {
          // Each item is a separate sale with its own subtotal
          // Vehicle rent is only added to the first item if single item, or handled separately
          // Ensure payment type is set (should be validated before this point)
          if (!formData.paymentType) {
            throw new Error('Payment type must be selected before completing sale');
          }
          
          // Determine vehicle number for this sale
          // For truck-wise mode: use vehicleNumber from cart item
          // For item weight-wise mode: use vehicleNumber from formData if set, or from cart item (popup separate flow)
          const saleVehicleNumber = cartItem.vehicleNumber || formData.vehicleNumber || null;
          
          // Determine vehicle rent for this sale
          // Per-item vehicle rent (from POS popup separate flow) takes precedence
          let saleVehicleRent = 0;
          if (cartItem.vehicleRent != null && parseFloat(cartItem.vehicleRent) > 0) {
            saleVehicleRent = parseFloat(cartItem.vehicleRent) || 0;
          } else if (saleMode === 'truckWise' && saleVehicleNumber) {
            // Truck-wise: add rent to first item of each unique truck
            const itemsForThisVehicle = cart.filter(item => 
              item.vehicleNumber && item.vehicleNumber.toLowerCase() === saleVehicleNumber.toLowerCase()
            );
            const isFirstItemForVehicle = itemsForThisVehicle.length > 0 && itemsForThisVehicle[0]?.id === cartItem.id;
            if (isFirstItemForVehicle && formData.rentPayer === 'owner' && formData.vehicleRent) {
              saleVehicleRent = parseFloat(formData.vehicleRent) || 0;
            }
          } else if (saleMode === 'itemWeight' && i === 0 && formData.rentPayer === 'owner' && formData.vehicleRent) {
            saleVehicleRent = parseFloat(formData.vehicleRent) || 0;
          }
          
          // Calculate items payment amount (default to full amount if not specified)
          const itemsPaymentType = formData.itemsPaymentType || formData.paymentType || 'credit';
          const itemsPaymentAmount = formData.itemsPaymentAmount 
            ? parseFloat(formData.itemsPaymentAmount) 
            : (itemsPaymentType === 'cash' ? cartItem.subtotal : 0);
          const itemsPaymentAccountId = itemsPaymentType === 'cash' 
            ? (formData.itemsPaymentMethod || formData.paymentMethod || 'cash')
            : (formData.itemsPaymentAccountId || formData.bank_account_id || null);
          
          // Calculate rent payment amount (only for first item if rent applies)
          const rentPaymentType = saleVehicleRent > 0 ? (formData.rentPaymentType || 'credit') : null;
          const rentPaymentAmount = saleVehicleRent > 0 && rentPaymentType === 'immediate'
            ? (formData.rentPaymentAmount ? parseFloat(formData.rentPaymentAmount) : saleVehicleRent)
            : 0;
          const rentPaymentAccountId = saleVehicleRent > 0 && rentPaymentType === 'immediate'
            ? (formData.rentPaymentMethod || 'cash')
            : null;
          
          const saleData = {
            customerId: formData.customerId,
            customer_id: formData.customerId,
            customerName: (customers || []).find(c => c && c.id == formData.customerId)?.name || formData.customerName || '',
            customer_name: (customers || []).find(c => c && c.id == formData.customerId)?.name || formData.customerName || '',
            date: formData.date,
            itemName: cartItem.itemName,
            item_name: cartItem.itemName,
            weight: parseFloat(cartItem.weight) || 0,
            quantity: parseFloat(cartItem.weight) || 0,
            unit: 'kg',
            unitPrice: parseFloat(cartItem.unitPrice) || 0,
            unit_price: parseFloat(cartItem.unitPrice) || 0,
            totalAmount: cartItem.subtotal + saleVehicleRent,
            total_amount: cartItem.subtotal + saleVehicleRent,
            vehicleNumber: saleVehicleNumber,
            vehicle_number: saleVehicleNumber,
            vehicleDate: saleMode === 'itemWeight' ? (formData.vehicleDate || formData.date) : null,
            vehicle_date: saleMode === 'itemWeight' ? (formData.vehicleDate || formData.date) : null,
            vehicleRent: saleVehicleRent,
            vehicle_rent: saleVehicleRent,
            driverName: formData.driverName || null,
            driver_name: formData.driverName || null,
            driverPhone: formData.driverPhone || null,
            driver_phone: formData.driverPhone || null,
            rentPayer: cartItem.rentPayer || formData.rentPayer || 'owner',
            rent_payer: cartItem.rentPayer || formData.rentPayer || 'owner',
            // Items payment fields
            paymentType: itemsPaymentType === 'cash' ? 'immediate' : 'credit',
            payment_type: itemsPaymentType === 'cash' ? 'immediate' : 'credit',
            paymentMethod: itemsPaymentType === 'cash' ? (formData.itemsPaymentMethod || formData.paymentMethod) : null,
            payment_method: itemsPaymentType === 'cash' ? (formData.itemsPaymentMethod || formData.paymentMethod) : null,
            paymentAmount: itemsPaymentAmount,
            payment_amount: itemsPaymentAmount,
            paymentAccountId: itemsPaymentAccountId,
            payment_account_id: itemsPaymentAccountId,
            bank_account_id: itemsPaymentType === 'credit' ? (formData.itemsPaymentAccountId || formData.bank_account_id) : null,
            // Rent payment fields
            rentPaymentType: rentPaymentType,
            rent_payment_type: rentPaymentType,
            rentPaymentMethod: rentPaymentType === 'immediate' ? (formData.rentPaymentMethod || 'cash') : null,
            rent_payment_method: rentPaymentType === 'immediate' ? (formData.rentPaymentMethod || 'cash') : null,
            rentPaymentAmount: rentPaymentAmount,
            rent_payment_amount: rentPaymentAmount,
            rentPaymentAccountId: rentPaymentAccountId,
            rent_payment_account_id: rentPaymentAccountId,
            notes: formData.notes || ''
          };

          if (window.electronAPI && window.electronAPI.addSale) {
            const saleId = await window.electronAPI.addSale(saleData);
            // Create sale object with all data for frontend
            const newSale = {
              id: saleId,
              ...saleData,
              customerId: saleData.customerId,
              customerName: saleData.customerName,
              itemName: saleData.itemName,
              weight: saleData.weight,
              unitPrice: saleData.unitPrice,
              totalAmount: saleData.totalAmount,
              vehicleNumber: saleData.vehicleNumber,
              vehicleRent: saleData.vehicleRent,
              date: saleData.date
            };
            if (!firstSaleId) firstSaleId = saleId; // Store first sale ID
            setSales(prev => [...prev, newSale]);
            successCount++;
          } else {
            throw new Error('addSale API not available');
          }
        } catch (error) {
          console.error('❌ Error creating sale for item:', cartItem.itemName);
          console.error('Full error object:', error);
          console.error('Error message:', error.message);
          console.error('Error stack:', error.stack);
          const errorMsg = error.message || error.toString() || 'Unknown error';
          errors.push(`${cartItem.itemName}: ${errorMsg}`);
          errorCount++;
        }
      }

      // Handle vehicle rent separately for truck-wise mode with multiple trucks
      // For truck-wise: rent should be associated with each truck's first item
      // For item weight-wise: rent is already added to first item above
      // No need to create separate rent sale entries - rent is included in the sale items

      if (successCount > 0) {
        // Show success message immediately
        setSuccessMessage(`✅ Sale completed successfully! ${successCount} item(s) sold. Total: ${formatCurrency(grandTotal)}`);
        
        // Reload data to refresh the list and stock
        await loadData();
        
        // Close form and reset
        setShowForm(false);
        setEditingSale(null);
        resetForm();
        
        // Show success dialog
        confirmDialog.confirmAction({
          title: 'Sale Completed Successfully! 🎉',
          message: `Successfully created sale with ${successCount} item(s).\n\nTotal Amount: ${formatCurrency(grandTotal)}\n\n✅ Stock reduced\n✅ Customer balance updated\n✅ Transaction recorded\n✅ ${formData.paymentType === 'cash' ? 'Payment: Cash (Amount added to account)' : 'Payment: Credit (Shown in Receivables)'}${errors.length > 0 ? `\n\n⚠️ Note: ${errors.length} item(s) had errors.` : ''}`,
          type: 'success',
          confirmText: 'OK',
          onConfirm: () => {
            setSuccessMessage(''); // Clear message when dialog is closed
          }
        });
        
        // Clear success message after 8 seconds
        setTimeout(() => setSuccessMessage(''), 8000);
      } else {
        confirmDialog.confirmAction({
          title: 'Sale Failed',
          message: `Failed to create sale.\n\n${errors.length > 0 ? errors.join('\n') : 'Unknown error occurred.'}\n\nPlease check:\n- Stock availability\n- Customer selection\n- Payment options\n- Required fields`,
          type: 'error',
          confirmText: 'OK',
          onConfirm: () => {}
        });
      }
    } catch (error) {
      console.error('Error saving sale:', error);
      confirmDialog.confirmAction({
        title: 'Save Failed',
        message: `Error saving sale: ${error.message || 'Unknown error occurred'}`,
        type: 'danger',
        confirmText: 'OK',
        onConfirm: () => {}
      });
    }
  };

  const handleEdit = (sale) => {
    setEditingSale(sale);
    setFormData({
      customerId: sale.customerId,
      customerName: sale.customerName,
      date: sale.date,
      vehicleNumber: sale.vehicleNumber || '',
      vehicleDate: sale.vehicleDate || sale.vehicle_date || '',
      driverName: sale.driverName || '',
      vehicleRent: sale.vehicleRent || '',
      driverPhone: sale.driverPhone || '',
      rentPayer: sale.rentPayer || 'owner',
      totalAmount: sale.totalAmount || 0,
      bank_account_id: sale.bank_account_id || '',
      notes: sale.notes || '',
      // Items payment fields
      itemsPaymentType: sale.itemsPaymentType || sale.paymentType || 'credit',
      itemsPaymentMethod: sale.itemsPaymentMethod || sale.paymentMethod || null,
      itemsPaymentAmount: sale.itemsPaymentAmount || sale.paymentAmount || '',
      itemsPaymentAccountId: sale.itemsPaymentAccountId || sale.paymentAccountId || '',
      // Rent payment fields
      rentPaymentType: sale.rentPaymentType || sale.rent_payment_type || 'credit',
      rentPaymentMethod: sale.rentPaymentMethod || null,
      rentPaymentAmount: sale.rentPaymentAmount || sale.rent_payment_amount || '',
      rentPaymentAccountId: sale.rentPaymentAccountId || sale.rent_payment_account_id || '',
      // Legacy fields
      paymentType: sale.itemsPaymentType || sale.paymentType || 'credit',
      paymentMethod: sale.itemsPaymentMethod || sale.paymentMethod || null
    });
    // Add sale item to cart for editing
    if (sale.itemName && sale.weight && sale.unitPrice) {
      setCart([{
        id: Date.now(),
        itemName: sale.itemName,
        weight: parseFloat(sale.weight) || 0,
        unitPrice: parseFloat(sale.unitPrice) || 0,
        subtotal: (parseFloat(sale.weight) || 0) * (parseFloat(sale.unitPrice) || 0),
        selectedItem: (items || []).find(item => item && (item.itemName || item.name) === sale.itemName)
      }]);
    }
    setShowForm(true);
  };

  const handleDelete = async (saleId) => {
    // Validate saleId
    if (!saleId || saleId === null || saleId === undefined) {
      console.error('Invalid saleId provided to handleDelete:', saleId);
      confirmDialog.confirmAction({
        title: 'Delete Failed',
        message: 'Invalid sale ID provided for deletion.',
        type: 'danger',
        confirmText: 'OK',
        onConfirm: () => {}
      });
      return;
    }

    const saleToDelete = sales.find(sale => sale.id === saleId);
    const saleName = saleToDelete ? (saleToDelete.itemName || saleToDelete.customerName || `Sale ID ${saleId}`) : `Sale ID ${saleId}`;
    
    confirmDialog.confirmDelete({
      title: 'Delete Sale',
      message: `Are you sure you want to delete "${saleName}"? This will reverse the stock and customer balance changes.`,
      itemName: saleName,
      onConfirm: async () => {
        try {
          if (!saleToDelete) {
            confirmDialog.confirmAction({
              title: 'Sale Not Found',
              message: 'Sale not found.',
              type: 'warning',
              confirmText: 'OK',
              onConfirm: () => {}
            });
            return;
          }

        // Delete from database (all effects are automatically reversed by deleteSale method)
        if (window.electronAPI && window.electronAPI.deleteSale) {
          await window.electronAPI.deleteSale(saleId);
          } else if (window.electronAPI && window.electronAPI.storageDelete) {
          await window.electronAPI.storageDelete('sales', saleId);
          }

        // Update local state
        setSales(prev => prev.filter(sale => sale.id !== saleId));
        setSuccessMessage('Sale deleted successfully! All effects have been automatically reversed (stock, customer balance, bank/cash balance, transactions, receivables, payments).');
        setTimeout(() => setSuccessMessage(''), 3000);
        
        // Reload data to refresh balances and stock
        await loadData();
        
        // Note: We don't need to call loadData() here because:
        // 1. We've already updated the local sales state
          // 2. We've already updated customer balances and stock locally
          // 3. Calling loadData() would overwrite our local changes
        } catch (error) {
          console.error('Error deleting sale:', error);
          confirmDialog.confirmAction({
            title: 'Delete Failed',
            message: `Error deleting sale: ${error.message || 'Unknown error occurred'}`,
            type: 'danger',
            confirmText: 'OK',
            onConfirm: () => {}
          });
        }
      }
    });
  };



  // Update customer balance when sale is made
  const updateCustomerBalance = async (saleData) => {
    try {
      if (!saleData.customerId) {
        console.error('No customer ID provided for balance update');
        return;
      }
      
      const customer = (customers || []).find(c => c && c.id == saleData.customerId);
      if (customer) {
        const oldBalance = customer.current_balance || 0;
        // For sales, customer owes us money (receivable)
        // Use BalanceHelper to calculate new balance
        const newBalance = BalanceHelper.addSale(oldBalance, saleData.totalAmount);
        
        // Update local state
        setCustomers(prev => prev.map(c => 
          c.id == customer.id ? { ...c, current_balance: newBalance } : c
        ));
        
        // Update in database if API available
        if (window.electronAPI && window.electronAPI.updateCustomerBalance) {
          try {
            await window.electronAPI.updateCustomerBalance(customer.id, newBalance);
            } catch (error) {
            console.error('Error updating customer balance in database:', error);
            // Revert local state change if database update fails
            setCustomers(prev => prev.map(c => 
              c.id == customer.id ? { ...c, current_balance: oldBalance } : c
            ));
          }
        }
      } else {
        console.error('Customer not found for balance update:', saleData.customerId);
      }
    } catch (error) {
      console.error('Error updating customer balance:', error);
    }
  };

  // Comprehensive function to reverse all sale effects when deleting
  const reverseSaleEffects = async (saleData) => {
    try {
      if (!saleData || !saleData.id) {
        console.error('Invalid sale data provided for reversal');
        return;
      }
      
      console.log(`🔄 Reversing all effects for sale #${saleData.id}...`);
      
      // 1. Reverse customer balance - subtract what was added
      if (saleData.customerId && window.electronAPI?.updateAccountBalance) {
        // Calculate items total and credit
        const itemsTotal = parseFloat(saleData.itemsTotal || saleData.items_total || 
          (parseFloat(saleData.weight || saleData.quantity || 0) * parseFloat(saleData.unitPrice || saleData.unit_price || 0)) || 0);
        const itemsPaymentAmount = parseFloat(saleData.paymentAmount || saleData.payment_amount || 0);
        const itemsCreditAmount = itemsTotal - itemsPaymentAmount;
        
        // Reverse items credit (subtract from customer balance)
        if (itemsCreditAmount > 0) {
          await window.electronAPI.updateAccountBalance('customer', saleData.customerId, itemsCreditAmount, 'subtract');
          console.log(`🔄 Reversed items credit: -${itemsCreditAmount} from customer ${saleData.customerId}`);
        }
        
        // Reverse "pay from customer account" rent (we had deducted; add back)
        const vehicleRent = parseFloat(saleData.vehicleRentTotal || saleData.vehicle_rent_total || saleData.vehicleRent || saleData.vehicle_rent || 0);
        if (saleData.rentPayer === 'pay_from_customer' && vehicleRent > 0) {
          await window.electronAPI.updateAccountBalance('customer', saleData.customerId, vehicleRent, 'add');
          console.log(`🔄 Reversed pay-from-customer rent: +${vehicleRent} to customer ${saleData.customerId}`);
        }
      }
      
      // 2. Reverse bank/cash balance for immediate payments
      if (window.electronAPI) {
        // Reverse items payment if it was immediate
        const itemsPaymentAmount = parseFloat(saleData.paymentAmount || saleData.payment_amount || 0);
        const paymentAccountId = saleData.paymentAccountId || saleData.payment_account_id;
        
        if (saleData.paymentType === 'immediate' && itemsPaymentAmount > 0 && paymentAccountId) {
          if (paymentAccountId === 'cash') {
            if (window.electronAPI.updateCashBalance) {
              await window.electronAPI.updateCashBalance(itemsPaymentAmount, 'add');
              console.log(`🔄 Reversed items payment: +${itemsPaymentAmount} to Cash`);
            }
          } else {
            const bankAccountId = parseInt(paymentAccountId);
            if (!isNaN(bankAccountId) && window.electronAPI.updateBankAccountBalance) {
              await window.electronAPI.updateBankAccountBalance(bankAccountId, itemsPaymentAmount, 'add');
              console.log(`🔄 Reversed items payment: +${itemsPaymentAmount} to Bank Account ${bankAccountId}`);
            }
          }
        }
        
        // Reverse rent payment if it was immediate and business paid
        const rentPaymentAmount = parseFloat(saleData.rentPaymentAmount || saleData.rent_payment_amount || 0);
        const rentPaymentAccountId = saleData.rentPaymentAccountId || saleData.rent_payment_account_id;
        
        if (saleData.rentPayer === 'owner' && 
            saleData.rentPaymentType === 'immediate' && 
            rentPaymentAmount > 0 && 
            rentPaymentAccountId) {
          if (rentPaymentAccountId === 'cash') {
            if (window.electronAPI.updateCashBalance) {
              await window.electronAPI.updateCashBalance(rentPaymentAmount, 'add');
              console.log(`🔄 Reversed rent payment: +${rentPaymentAmount} to Cash`);
            }
          } else {
            const rentBankAccountId = parseInt(rentPaymentAccountId);
            if (!isNaN(rentBankAccountId) && window.electronAPI.updateBankAccountBalance) {
              await window.electronAPI.updateBankAccountBalance(rentBankAccountId, rentPaymentAmount, 'add');
              console.log(`🔄 Reversed rent payment: +${rentPaymentAmount} to Bank Account ${rentBankAccountId}`);
            }
          }
        }
      }
      
      // 3. Delete related transactions
      if (window.electronAPI?.getTransactions) {
        try {
          const transactions = await window.electronAPI.getTransactions();
          const saleTransactions = transactions.filter(t => 
            t.sale_id === saleData.id || 
            t.transaction_id === saleData.id ||
            (t.description && t.description.includes(`sale ${saleData.referenceNo || saleData.reference_no || saleData.id}`))
          );
          
          for (const transaction of saleTransactions) {
            if (window.electronAPI.deleteTransaction) {
              await window.electronAPI.deleteTransaction(transaction.id);
              console.log(`🔄 Deleted transaction ${transaction.id} related to sale ${saleData.id}`);
            }
          }
        } catch (error) {
          console.error('Error deleting related transactions:', error);
        }
      }
      
      // 4. Delete related receivables
      if (window.electronAPI?.getPayablesReceivables) {
        try {
          const receivables = await window.electronAPI.getPayablesReceivables();
          const saleReceivables = receivables.filter(r => 
            r.transaction_id === saleData.id ||
            (r.invoice_number && r.invoice_number.includes(saleData.referenceNo || saleData.reference_no || '')) ||
            (r.invoice_number && r.invoice_number.includes(`SALE-${saleData.id}`)) ||
            (r.invoice_number && r.invoice_number.includes(`RENT-SALE-${saleData.id}`))
          );
          
          for (const receivable of saleReceivables) {
            // First delete any payment records linked to this receivable
            // Try to query payments table directly if getPayments doesn't exist
            try {
              let payments = [];
              if (window.electronAPI.getPayments) {
                payments = await window.electronAPI.getPayments();
              } else if (window.electronAPI.query) {
                // Fallback: query payments table directly
                payments = await window.electronAPI.query('payments', { payable_receivable_id: receivable.id });
              } else if (window.electronAPI.getAll) {
                // Another fallback: get all payments and filter
                const allPayments = await window.electronAPI.getAll('payments');
                payments = allPayments.filter(p => p.payable_receivable_id === receivable.id);
              }
              
              for (const payment of payments) {
                if (window.electronAPI.deletePayment) {
                  await window.electronAPI.deletePayment(payment.id);
                  console.log(`🔄 Deleted payment ${payment.id} linked to receivable ${receivable.id}`);
                } else if (window.electronAPI.run) {
                  // Fallback: direct database deletion
                  await window.electronAPI.run('DELETE FROM payments WHERE id = ?', [payment.id]);
                  console.log(`🔄 Deleted payment ${payment.id} linked to receivable ${receivable.id}`);
                }
              }
            } catch (error) {
              console.error('Error deleting payments linked to receivable:', error);
            }
            
            // Then delete the receivable entry
            if (window.electronAPI.deletePayableReceivable) {
              await window.electronAPI.deletePayableReceivable(receivable.id);
              console.log(`🔄 Deleted receivable ${receivable.id} related to sale ${saleData.id}`);
            } else if (window.electronAPI.run) {
              // Fallback: direct database deletion
              await window.electronAPI.run('DELETE FROM payables_receivables WHERE id = ?', [receivable.id]);
              console.log(`🔄 Deleted receivable ${receivable.id} related to sale ${saleData.id}`);
            }
          }
        } catch (error) {
          console.error('Error deleting related receivables:', error);
        }
      }
      
      // 5. Stock is automatically reversed when the sale is deleted from the database
      // (Stock is calculated dynamically from purchases/sales)
      
      console.log(`✅ Reversed all effects for sale #${saleData.id}`);
    } catch (error) {
      console.error('Error reversing sale effects:', error);
      throw error;
    }
  };

  const handleCustomerChange = (customerId) => {
    if (!customerId) {
      setFormData({
        ...formData,
        customerId: '',
        customerName: ''
      });
      setCustomerSearchTerm('');
      setShowCustomerSuggestions(false);
      return;
    }
    
    const customer = (customers || []).find(c => {
      if (!c) return false;
      const cId = c.id || c.customer_id;
      return cId == customerId || cId === customerId;
    });
    
    setFormData({
      ...formData,
      customerId: customerId,
      customerName: customer ? (customer.name || 'Unnamed Customer') : ''
    });
    setCustomerSearchTerm(customer ? (customer.name || 'Unnamed Customer') : '');
    setShowCustomerSuggestions(false);
  };

  // Filter customers based on search term
  const filteredCustomers = useMemo(() => {
    if (!Array.isArray(customers)) return [];
    if (!customerSearchTerm.trim()) {
      return customers
        .filter(customer => customer && (customer.id || customer.customer_id))
        .sort((a, b) => {
          const nameA = (a.name || '').toLowerCase();
          const nameB = (b.name || '').toLowerCase();
          return nameA.localeCompare(nameB);
        });
    }
    
    const searchLower = customerSearchTerm.toLowerCase().trim();
    return customers
      .filter(customer => {
        if (!customer || !(customer.id || customer.customer_id)) return false;
        const name = (customer.name || '').toLowerCase();
        const phone = (customer.phone || '').toLowerCase();
        const address = (customer.address || '').toLowerCase();
        return name.includes(searchLower) || 
               phone.includes(searchLower) || 
               address.includes(searchLower);
      })
      .sort((a, b) => {
        const nameA = (a.name || '').toLowerCase();
        const nameB = (b.name || '').toLowerCase();
        return nameA.localeCompare(nameB);
      });
  }, [customers, customerSearchTerm]);

  // Reset form to default values
  const resetForm = () => {
    setCart([]);
    setSaleMode('itemWeight');
    setCurrentItem({ itemName: '', weight: '', unitPrice: '', selectedItem: null });
    setTruckWiseData({ selectedVehicle: null, vehicleNumber: '', items: [] });
    setItemSearchTerm('');
    setShowItemSuggestions(false);
    setDriverSearchTerm('');
    setShowDriverSuggestions(false);
    setCustomerSearchTerm('');
    setShowCustomerSuggestions(false);
    setVehicleSearchTerm('');
    setShowVehicleSuggestions(false);
    setSelectedDriver(null);
    setSelectedVehicle(null);
    setSelectedItem(null);
    setFormData({
      customerId: '',
      customerName: '',
      date: new Date().toISOString().split('T')[0],
      vehicleNumber: '',
      vehicleDate: '', // Vehicle date for weight-wise sales
      driverName: '',
      vehicleRent: '',
      driverPhone: '',
      rentPayer: 'owner', // Who will pay the rent: owner, customer, driver
      bank_account_id: '',
      notes: '',
      // Items payment fields
      itemsPaymentType: 'credit', // cash or credit for items
      itemsPaymentMethod: null, // bank account or cash for items
      itemsPaymentAmount: '', // Amount paid for items (for immediate payment)
      itemsPaymentAccountId: '', // Account ID for items payment
      // Rent payment fields
      rentPaymentType: 'credit', // immediate or credit for rent
      rentPaymentMethod: null, // bank account or cash for rent
      rentPaymentAmount: '', // Amount paid for rent (for immediate payment)
      rentPaymentAccountId: '', // Account ID for rent payment
      // Legacy fields (kept for backward compatibility)
      paymentType: 'credit', // cash or credit (maps to itemsPaymentType)
      paymentMethod: null // bank account or cash (maps to itemsPaymentMethod)
    });
  };
  
  // Filter sales based on search and filters
  const filteredSales = (sales || []).filter(sale => {
    if (!sale) return false;
    const customerName = (sale.customerName || sale.customer_name || '').toLowerCase();
    const itemName = (sale.itemName || sale.item_name || '').toLowerCase();
    const vehicleNumber = (sale.vehicleNumber || sale.vehicle_number || '').toLowerCase();
    const searchLower = (searchTerm || '').toLowerCase();
    const matchesSearch = !searchTerm || 
      customerName.includes(searchLower) || 
      itemName.includes(searchLower) || 
      vehicleNumber.includes(searchLower);
    const matchesCustomer = !selectedCustomer || sale.customerId == selectedCustomer;
    
    let matchesDate = true;
    if (dateFilter === 'today') {
      const today = new Date().toISOString().split('T')[0];
      matchesDate = sale.date === today;
    } else if (dateFilter === 'week') {
      const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
      matchesDate = sale.date >= weekAgo;
    } else if (dateFilter === 'month') {
      const monthAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
      matchesDate = sale.date >= monthAgo;
    }
    
    return matchesSearch && matchesCustomer && matchesDate;
  });

  // Bulk actions
  const handleSelectAll = () => {
    if (selectedSales.length === filteredSales.length) {
      setSelectedSales([]);
    } else {
      setSelectedSales(filteredSales.map(s => s.id));
    }
    setSelectAllSales(!selectAllSales);
  };

  const handleSelectSale = (saleId) => {
    setSelectedSales(prev => 
      prev.includes(saleId) 
        ? prev.filter(id => id !== saleId)
        : [...prev, saleId]
    );
  };

  const handleBulkDelete = async () => {
    if (selectedSales.length === 0) {
      confirmDialog.confirmAction({
        title: 'No Selection',
        message: 'Please select sales to delete.',
        type: 'warning',
        confirmText: 'OK',
        onConfirm: () => {}
      });
      return;
    }
    
    confirmDialog.confirmDelete({
      title: 'Delete Multiple Sales',
      message: `Are you sure you want to delete ${selectedSales.length} selected sale(s)? This will reverse the stock and customer balance changes for all selected sales.`,
      itemName: `${selectedSales.length} sales`,
      onConfirm: async () => {
        try {
          const deletionResults = {
            successful: [],
            failed: [],
            notFound: []
          };
          
          if (window.electronAPI && window.electronAPI.deleteSale) {
            // Delete each sale from database
            for (const saleId of selectedSales) {
              try {
                // Find the sale to get its data for reversal
                const saleToDelete = sales.find(s => s.id === saleId);
                
                if (!saleToDelete) {
                  deletionResults.notFound.push(saleId);
                  continue;
                }
                
                // Reverse all sale effects (customer balance, bank/cash balance, transactions, receivables)
                // Delete from database (all effects are automatically reversed by deleteSale method)
                const result = await window.electronAPI.deleteSale(saleId);
                
                if (result && result.message && result.message.includes('not found')) {
                  deletionResults.notFound.push(saleId);
                } else {
                  deletionResults.successful.push(saleId);
                }
              } catch (error) {
                console.error(`Error deleting sale ${saleId}:`, error);
                if (error.message && error.message.includes('not found')) {
                  deletionResults.notFound.push(saleId);
                } else {
                  deletionResults.failed.push(saleId);
                }
              }
            }
            }
          
          // Update local state - remove all selected sales regardless of deletion result
          setSales(prev => prev.filter(s => !selectedSales.includes(s.id)));
          setSelectedSales([]);
          setSelectAllSales(false);
          
          // Show summary of deletion results
          let message = '';
          if (deletionResults.successful.length > 0) {
            message += `✅ Successfully deleted ${deletionResults.successful.length} sale(s)\n`;
          }
          if (deletionResults.notFound.length > 0) {
            message += `⚠️ ${deletionResults.notFound.length} sale(s) were already deleted\n`;
          }
          if (deletionResults.failed.length > 0) {
            message += `❌ Failed to delete ${deletionResults.failed.length} sale(s)\n`;
          }
          
          if (deletionResults.failed.length > 0) {
            confirmDialog.confirmAction({
              title: 'Bulk Delete Results',
              message: message,
              type: 'warning',
              confirmText: 'OK',
              onConfirm: () => {}
            });
          } else if (message) {
            confirmDialog.confirmAction({
              title: 'Bulk Delete Results',
              message: message,
              type: 'success',
              confirmText: 'OK',
              onConfirm: () => {}
            });
          }
        } catch (error) {
          console.error('Error in bulk delete:', error);
          confirmDialog.confirmAction({
            title: 'Bulk Delete Failed',
            message: `Error deleting sales: ${error.message || 'Unknown error occurred'}`,
            type: 'danger',
            confirmText: 'OK',
            onConfirm: () => {}
          });
        }
      }
    });
  };

  // Export functions
  const exportSelectedSales = () => {
    const salesToExport = sales.filter(s => selectedSales.includes(s.id));
    if (salesToExport.length === 0) {
      confirmDialog.confirmAction({
        title: 'No Selection',
        message: 'Please select sales to export.',
        type: 'warning',
        confirmText: 'OK',
        onConfirm: () => {}
      });
      return;
    }
    exportToCSV(salesToExport, 'selected_sales');
  };

  const exportAllSales = () => {
    if (filteredSales.length === 0) {
      confirmDialog.confirmAction({
        title: 'No Data',
        message: 'No sales data to export.',
        type: 'warning',
        confirmText: 'OK',
        onConfirm: () => {}
      });
      return;
    }
    exportToCSV(filteredSales, 'all_sales');
  };

  const exportSalesToCSV = (salesData, filename) => {
    const headers = ['ID', 'Customer', 'Date', 'Item Name', 'Weight', 'Unit Price', 'Vehicle Number', 'Vehicle Rent', 'Total Amount', 'Notes', 'Created Date'];
    const csvData = salesData.map(sale => [
      sale.id,
      sale.customerName,
      sale.date,
      sale.itemName || 'N/A',
      sale.weight || 'N/A',
      sale.unitPrice || 'N/A',
      sale.vehicleNumber || 'N/A',
      sale.vehicleRent || 'N/A',
      sale.totalAmount,
      sale.notes || 'N/A',
      sale.created_at
    ]);

    const csvContent = [headers, ...csvData]
      .map(row => row.map(cell => `"${cell}"`).join(','))
      .join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sales_${filename}_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  // Print function
  const printAllSales = () => {
    setShowPrintModule(true);
  };

  // Print individual sale bill
  const printSaleBill = async (sale) => {
    const saleData = sale;
    
    // Fetch company settings
    let companyDetails = null;
    if (window.electronAPI && window.electronAPI.storageGetCompanySettings) {
      try {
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
      } catch (error) {
        console.error('Error loading company settings:', error);
      }
    }
    
    // Build company header HTML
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
    
    const billContent = `
      <div style="font-family: Arial, sans-serif; max-width: 800px; margin: 0 auto; padding: 20px;">
        ${companyHeaderHtml}
        <div style="text-align: center; border-bottom: 2px solid #333; padding-bottom: 20px; margin-bottom: 30px;">
          <h1 style="font-size: 28px; margin: 0; color: #333;">SALE BILL</h1>
          <p style="margin: 5px 0; color: #666;">Bill #${saleData.id}</p>
          <p style="margin: 5px 0; color: #666;">Date: ${new Date(saleData.date).toLocaleDateString()}</p>
        </div>
        
        <div style="display: flex; justify-content: space-between; margin-bottom: 30px;">
          <div style="flex: 1;">
            <h3 style="margin: 0 0 10px 0; color: #333;">Customer Information</h3>
            <p style="margin: 5px 0;"><strong>Name:</strong> ${saleData.customerName}</p>
            <p style="margin: 5px 0;"><strong>Phone:</strong> ${saleData.customerPhone || 'N/A'}</p>
            ${saleData.customerAddress ? `<p style="margin: 5px 0;"><strong>Address:</strong> ${saleData.customerAddress}</p>` : ''}
          </div>
          <div style="flex: 1;">
            <h3 style="margin: 0 0 10px 0; color: #333;">Vehicle Details</h3>
            <p style="margin: 5px 0;"><strong>Vehicle:</strong> ${saleData.vehicleNumber || 'N/A'}</p>
            <p style="margin: 5px 0;"><strong>Driver:</strong> ${saleData.driverName || 'N/A'}</p>
            <p style="margin: 5px 0;"><strong>Vehicle Rent:</strong> ${formatCurrency(saleData.vehicleRent || 0)}</p>
          </div>
        </div>
        
        <table style="width: 100%; border-collapse: collapse; margin-bottom: 30px;">
          <thead>
            <tr style="background-color: #f8f9fa;">
              <th style="border: 1px solid #ddd; padding: 12px; text-align: left;">Item</th>
              <th style="border: 1px solid #ddd; padding: 12px; text-align: left;">Weight</th>
              <th style="border: 1px solid #ddd; padding: 12px; text-align: left;">Unit Price</th>
              <th style="border: 1px solid #ddd; padding: 12px; text-align: left;">Total</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td style="border: 1px solid #ddd; padding: 12px;">${saleData.itemName}</td>
              <td style="border: 1px solid #ddd; padding: 12px;">${saleData.weight} kg</td>
              <td style="border: 1px solid #ddd; padding: 12px;">${formatCurrency(saleData.unitPrice)}</td>
              <td style="border: 1px solid #ddd; padding: 12px; font-weight: bold;">${formatCurrency(saleData.weight * saleData.unitPrice)}</td>
            </tr>
          </tbody>
        </table>
        
        <div style="text-align: right; font-size: 18px; font-weight: bold; margin-top: 30px; padding-top: 20px; border-top: 2px solid #333;">
          <p style="margin: 5px 0;">Items Value: ${formatCurrency(saleData.weight * saleData.unitPrice)}</p>
          ${saleData.vehicleRent > 0 ? `<p style="margin: 5px 0;">Vehicle Rent: ${formatCurrency(saleData.vehicleRent)}</p>` : ''}
          <p style="margin: 10px 0 0 0; font-size: 20px; color: #333;">Total Amount: ${formatCurrency(saleData.totalAmount)}</p>
          ${saleData.amountReceived > 0 ? `<p style="margin: 5px 0; color: #28a745;">Amount Received: ${formatCurrency(saleData.amountReceived)}</p>` : ''}
          ${saleData.balance > 0 ? `<p style="margin: 5px 0; color: #dc3545;">Balance: ${formatCurrency(saleData.balance)}</p>` : ''}
        </div>
        
        ${saleData.notes ? `
          <div style="margin-top: 30px;">
            <h3 style="margin: 0 0 10px 0; color: #333;">Notes</h3>
            <p style="margin: 5px 0; padding: 10px; background-color: #f8f9fa; border-radius: 5px;">${saleData.notes}</p>
        </div>
        ` : ''}
        
        <div style="text-align: center; margin-top: 50px; color: #666;">
          <p>Thank you for your business!</p>
        </div>
      </div>
    `;
    
    await printData(`Sale Bill #${saleData.id}`, billContent);
  };

  // View sale details
  const handleViewSale = (sale) => {
    setDetailedSale(sale);
    setShowSaleDetail(true);
  };

  // Calculate financial summary
  const calculateFinancialSummary = () => {
    const totalSales = filteredSales.length;
    const totalAmount = filteredSales.reduce((sum, s) => sum + (s.totalAmount || 0), 0);
    const totalBalance = filteredSales.reduce((sum, s) => sum + (s.totalAmount || 0), 0);
    
    return {
      totalSales,
      totalAmount,
      totalBalance
    };
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Sales Management</h1>
          <p className="text-gray-600">Manage your sales transactions and customer accounts</p>
        </div>
        <div className="flex space-x-3">
          <button
            onClick={refreshData}
            className="px-4 py-2 bg-purple-600 text-white rounded-md hover:bg-purple-700 flex items-center space-x-2"
            title="Refresh Data"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            <span>Refresh</span>
          </button>
        <button
          onClick={() => setShowForm(true)}
            className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 flex items-center space-x-2"
        >
          <PlusIcon className="w-5 h-5" />
          <span>New Sale</span>
        </button>
        </div>
      </div>

      {/* Success Message */}
      {successMessage && (
        <div className="bg-green-50 border border-green-200 rounded-md p-4">
          <div className="flex">
            <div className="flex-shrink-0">
              <svg className="h-5 w-5 text-green-400" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
              </svg>
            </div>
            <div className="ml-3">
              <p className="text-sm font-medium text-green-800">{successMessage}</p>
            </div>
          </div>
        </div>
      )}

      {/* Dashboard Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-blue-50 p-4 rounded-lg border border-blue-200">
          <div className="flex items-center">
            <div className="p-2 bg-blue-100 rounded-lg">
              <ShoppingCartIcon className="w-6 h-6 text-blue-600" />
            </div>
            <div className="ml-3">
              <p className="text-sm font-medium text-blue-600">Total Sales</p>
              <p className="text-2xl font-bold text-blue-900">{formatNumberCompact(filteredSales.length)}</p>
            </div>
          </div>
        </div>
        
        <div className="bg-green-50 p-4 rounded-lg border border-green-200">
          <div className="flex items-center">
            <div className="p-2 bg-green-100 rounded-lg">
              <CurrencyDollarIcon className="w-6 h-6 text-green-600" />
            </div>
            <div className="ml-3">
              <p className="text-sm font-medium text-green-600">Total Amount</p>
              <p className="text-2xl font-bold text-green-900">
                {formatCurrency(filteredSales.reduce((sum, s) => sum + (s.totalAmount || 0), 0))}
              </p>
            </div>
          </div>
        </div>
        
        <div className="bg-purple-50 p-4 rounded-lg border border-purple-200">
          <div className="flex items-center">
            <div className="p-2 bg-purple-100 rounded-lg">
              <ChartBarIcon className="w-6 h-6 text-purple-600" />
            </div>
            <div className="ml-3">
              <p className="text-sm font-medium text-purple-600">Total Received</p>
              <p className="text-2xl font-bold text-purple-900">
                {formatCurrencyCompact(filteredSales.reduce((sum, s) => sum + (s.receivedAmount || 0), 0))}
              </p>
            </div>
          </div>
        </div>
        
        <div className="bg-orange-50 p-4 rounded-lg border border-orange-200">
          <div className="flex items-center">
            <div className="p-2 bg-orange-100 rounded-lg">
              <UserGroupIcon className="w-6 h-6 text-orange-600" />
            </div>
            <div className="ml-3">
              <p className="text-sm font-medium text-orange-600">Total Balance</p>
              <p className="text-2xl font-bold text-orange-900">
                {formatCurrencyCompact(filteredSales.reduce((sum, s) => sum + (s.balance || 0), 0))}
              </p>
              <p className="text-xs text-orange-600">Amount owed by customers</p>
            </div>
          </div>
        </div>
      </div>

      {/* Search and Filters */}
      <div className="bg-white p-6 rounded-lg shadow border">
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="relative">
          <MagnifyingGlassIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
          <input
            type="text"
            placeholder="Search sales by customer..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          />
        </div>
        <select
          value={selectedCustomer}
          onChange={(e) => setSelectedCustomer(e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
        >
          <option value="">All Customers</option>
          {customers.map(customer => (
            <option key={customer.id} value={customer.id}>{customer.name}</option>
          ))}
        </select>
            <select
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="all">All Dates</option>
              <option value="today">Today</option>
              <option value="week">This Week</option>
              <option value="month">This Month</option>
        </select>
        <div className="text-sm text-gray-600 flex items-center">
          {filteredSales.length} of {sales.length} sales
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center justify-between pt-2 border-t border-gray-200">
            <div className="flex items-center space-x-2">
              <button
                onClick={() => setSelectedSales.length > 0 ? setSelectedSales([]) : handleSelectAll()}
                className="px-3 py-2 text-sm text-gray-600 bg-gray-100 rounded-md hover:bg-gray-200"
              >
                {selectedSales.length === 0 ? 'Select All' : 'Clear Selection'}
              </button>
              {selectedSales.length > 0 && (
                <div className="flex items-center space-x-2">
                  <button
                    onClick={handleBulkDelete}
                    className="px-3 py-2 text-sm text-red-600 bg-red-100 rounded-md hover:bg-red-200"
                  >
                    Delete Selected ({selectedSales.length})
                  </button>
                  <ExportButton
                    onClick={exportSelectedSales}
                    variant="success"
                    label="Export Selected"
                    disabled={selectedSales.length === 0}
                  />
                </div>
              )}
            </div>
            <ActionButtonGroup
              buttons={[
                {
                  type: 'print',
                  onClick: printAllSales,
                  variant: 'secondary',
                  label: 'Print All'
                },
                {
                  type: 'export',
                  onClick: exportAllSales,
                  variant: 'primary',
                  label: 'Export All'
                }
              ]}
            />
          </div>
        </div>
      </div>

      {showForm && (
        <POS
          open={showForm}
          onClose={() => { setShowForm(false); setEditingSale(null); }}
          onSaleComplete={async () => { 
            setEditingSale(null);
            await loadData(); 
          }}
          confirmDialog={confirmDialog}
          editingSale={editingSale}
        />
      )}

      {/* Single Comprehensive Sales Table */}
      <div className="bg-white rounded-lg shadow overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-200">
          <h3 className="text-lg font-medium text-gray-900">All Sales</h3>
        </div>
        {filteredSales.length === 0 ? (
          <div className="text-center py-12">
            <div className="mx-auto w-24 h-24 bg-gray-100 rounded-full flex items-center justify-center mb-4">
              <ShoppingCartIcon className="w-12 h-12 text-gray-400" />
            </div>
            <h3 className="text-lg font-medium text-gray-900 mb-2">No sales found</h3>
            <p className="text-gray-500">No sales data available for the selected filters.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    <input
                      type="checkbox"
                      checked={selectedSales.length === filteredSales.length && filteredSales.length > 0}
                      onChange={handleSelectAll}
                      className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                    />
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Date</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Customer</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Item</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Weight</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Unit Price</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Vehicle/Truck</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Vehicle Rent</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Rent Payer</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Source</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Payment</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Total Amount</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {filteredSales.map((sale) => {
                  const saleDate = sale.date ? new Date(sale.date).toLocaleDateString() : 'N/A';
                  const customerName = sale.customerName || sale.customer_name || (customers.find(c => (c.id || c.customer_id) == sale.customerId)?.name) || 'N/A';
                  const itemName = sale.itemName || sale.item_name || 'N/A';
                  const weight = parseFloat(sale.weight) || 0;
                  const unitPrice = parseFloat(sale.unitPrice || sale.unit_price) || 0;
                  const vehicleNumber = sale.vehicleNumber || sale.vehicle_number || null;
                  const vehicleRent = parseFloat(sale.vehicleRent || sale.vehicle_rent) || 0;
                  const rentPayer = sale.rentPayer || sale.rent_payer || null;
                  const source = sale.source || (vehicleNumber ? 'vehicle' : 'warehouse');
                  const paymentType = sale.paymentType || sale.payment_type || 'credit';
                  const totalAmount = parseFloat(sale.totalAmount || sale.total_amount) || 0;
                  const shippingAddress = sale.shippingAddress || sale.shipping_address || null;
                  
                  return (
                    <tr key={sale.id} className="hover:bg-gray-50">
                      <td className="px-4 py-4 whitespace-nowrap">
                        <input
                          type="checkbox"
                          checked={selectedSales.includes(sale.id)}
                          onChange={() => handleSelectSale(sale.id)}
                          className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                        />
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap">
                        <div className="text-sm text-gray-900">{saleDate}</div>
                      </td>
                      <td className="px-4 py-4">
                        <div className="text-sm font-medium text-gray-900">{customerName}</div>
                      </td>
                      <td className="px-4 py-4">
                        <div className="text-sm font-medium text-gray-900">{itemName}</div>
                        {shippingAddress && (
                          <div className="text-xs text-gray-500 mt-1">📍 {shippingAddress}</div>
                        )}
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap">
                        <div className="text-sm text-gray-900">{weight > 0 ? `${weight.toFixed(2)} kg` : 'N/A'}</div>
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap">
                        <div className="text-sm text-gray-900">{unitPrice > 0 ? formatCurrency(unitPrice) : 'N/A'}</div>
                        {unitPrice > 0 && <div className="text-xs text-gray-500">per kg</div>}
                      </td>
                      <td className="px-4 py-4">
                        <div className="text-sm text-gray-900">
                          {vehicleNumber ? (
                            <>
                              <div className="font-medium">{vehicleNumber}</div>
                              {sale.driverName && (
                                <div className="text-xs text-gray-500">Driver: {sale.driverName}</div>
                              )}
                              {sale.driverPhone && (
                                <div className="text-xs text-gray-500">{sale.driverPhone}</div>
                              )}
                            </>
                          ) : (
                            <span className="text-gray-400">—</span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap">
                        {vehicleRent > 0 ? (
                          <div className="text-sm font-medium text-gray-900">{formatCurrency(vehicleRent)}</div>
                        ) : (
                          <span className="text-gray-400">—</span>
                        )}
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap">
                        {rentPayer ? (
                          <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                            rentPayer === 'owner' ? 'bg-blue-100 text-blue-800' :
                            rentPayer === 'customer' ? 'bg-green-100 text-green-800' :
                            rentPayer === 'supplier' ? 'bg-purple-100 text-purple-800' :
                            rentPayer === 'pay_from_customer' ? 'bg-amber-100 text-amber-800' :
                            rentPayer === 'pay_from_supplier' ? 'bg-amber-100 text-amber-800' :
                            'bg-gray-100 text-gray-800'
                          }`}>
                            {rentPayer === 'owner' ? 'You' :
                             rentPayer === 'customer' ? 'Customer' :
                             rentPayer === 'supplier' ? 'Supplier' :
                             rentPayer === 'pay_from_customer' ? 'From customer' :
                             rentPayer === 'pay_from_supplier' ? 'From supplier' : rentPayer}
                          </span>
                        ) : (
                          <span className="text-gray-400">—</span>
                        )}
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap">
                        <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                          sale.trade_id ? 'bg-purple-100 text-purple-800' :
                          source === 'vehicle' || source === 'truck' ? 'bg-orange-100 text-orange-800' :
                          source === 'warehouse' ? 'bg-indigo-100 text-indigo-800' :
                          'bg-gray-100 text-gray-800'
                        }`}>
                          {sale.trade_id ? 'Direct Trade' :
                           source === 'vehicle' || source === 'truck' ? 'Truck' :
                           source === 'warehouse' ? 'Warehouse' : source || 'N/A'}
                        </span>
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap">
                        <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                          paymentType === 'immediate' || paymentType === 'cash' ? 'bg-green-100 text-green-800' :
                          paymentType === 'credit' ? 'bg-yellow-100 text-yellow-800' :
                          'bg-gray-100 text-gray-800'
                        }`}>
                          {paymentType === 'immediate' || paymentType === 'cash' ? 'Cash' :
                           paymentType === 'credit' ? 'Credit' : paymentType || 'N/A'}
                        </span>
                        {sale.paymentAmount > 0 && (
                          <div className="text-xs text-gray-500 mt-1">
                            Paid: {formatCurrency(sale.paymentAmount)}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap">
                        <div className="text-sm font-semibold text-green-600">{formatCurrency(totalAmount)}</div>
                        {vehicleRent > 0 && (
                          <div className="text-xs text-gray-500">
                            Items: {formatCurrency(totalAmount - vehicleRent)}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap text-sm font-medium">
                        <div className="flex space-x-2">
                          <button
                            onClick={() => handleViewSale(sale)}
                            className="text-blue-600 hover:text-blue-900"
                            title="View Details"
                          >
                            <EyeIcon className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleEdit(sale)}
                            className="text-indigo-600 hover:text-indigo-900"
                            title="Edit Sale"
                          >
                            <PencilIcon className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDelete(sale.id)}
                            className="text-red-600 hover:text-red-900"
                            title="Delete Sale"
                          >
                            <TrashIcon className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Original Sales Table - Hidden but kept for reference */}
      {false && (
      <div className="bg-white rounded-lg shadow overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  <input
                    type="checkbox"
                    checked={selectedSales.length === filteredSales.length && filteredSales.length > 0}
                    onChange={handleSelectAll}
                    className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                  />
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Sale Details</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Customer</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Date</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Items & Vehicle</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Amount</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {filteredSales.map((sale) => (
                <tr key={sale.id} className="hover:bg-gray-50">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <input
                      type="checkbox"
                      checked={selectedSales.includes(sale.id)}
                      onChange={() => handleSelectSale(sale.id)}
                      className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                    />
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div>
                      <div className="text-sm font-medium text-gray-900">Sale #{sale.id}</div>
                      <div className="text-sm text-gray-500">{sale.itemName || 'N/A'}</div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    {sale.customerName}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    {new Date(sale.date).toLocaleDateString()}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div>
                      <div className="text-sm font-medium text-gray-900">{sale.itemName || 'N/A'}</div>
                      <div className="text-sm text-gray-500">Weight: {sale.weight || 'N/A'} kg</div>
                      {sale.vehicleNumber && (
                        <div className="text-sm text-gray-500">Vehicle: {sale.vehicleNumber}</div>
                      )}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div>
                      <div className="text-sm font-medium text-gray-900">{formatCurrency(sale.totalAmount)}</div>
                      <div className="text-sm text-red-600">Customer owes: {formatCurrency(sale.totalAmount)}</div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className="inline-flex px-2 py-1 text-xs font-semibold rounded-full bg-yellow-100 text-yellow-800">
                      Pending
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                    <div className="flex space-x-2">
                      <button
                        onClick={() => handleViewSale(sale)}
                        className="text-blue-600 hover:text-blue-900"
                        title="View Details"
                      >
                        <EyeIcon className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleEdit(sale)}
                        className="text-indigo-600 hover:text-indigo-900"
                        title="Edit Sale"
                      >
                        <PencilIcon className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => printSaleBill(sale)}
                        className="text-green-600 hover:text-green-900"
                        title="Print Bill"
                      >
                        🖨️
                      </button>
                      <button
                        onClick={() => handleDelete(sale.id)}
                        className="text-red-600 hover:text-red-900"
                        title="Delete Sale"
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
        {filteredSales.length === 0 && (
          <div className="text-center py-8 text-gray-500">
            {searchTerm || selectedCustomer || dateFilter !== 'all' ? 'No sales found matching your criteria.' : 'No sales found.'}
          </div>
        )}
      </div>
      )}

      {/* Sale Detail Modal */}
      {showSaleDetail && detailedSale && (
        <SaleDetail
          sale={detailedSale}
          customers={customers}
          bankAccounts={bankAccounts}
          vehicles={vehicles}
          onClose={() => setShowSaleDetail(false)}
          onPrint={printSaleBill}
        />
      )}

      {/* Print Module */}
      {showPrintModule && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-4xl w-full mx-4 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-medium text-gray-900">Print Sales Report</h3>
              <button
                onClick={() => setShowPrintModule(false)}
                className="text-gray-400 hover:text-gray-600"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            
            <PrintModule
              title="Sales Report"
              subtitle="Complete sales database"
            >
              <PrintSection title="Sales Summary">
                <PrintSummary
                  items={[
                    { label: "Total Sales", value: filteredSales.length },
                    { label: "Total Revenue", value: formatCurrency(filteredSales.reduce((sum, s) => sum + (s.totalAmount || 0), 0)) },
                    { label: "Total Collected", value: formatCurrency(filteredSales.reduce((sum, s) => sum + (s.receivedAmount || 0), 0)) },
                    { label: "Total Outstanding", value: formatCurrency(filteredSales.reduce((sum, s) => sum + (s.balance || 0), 0)) },
                    { label: "Filters Applied", value: 
                      `${selectedCustomer ? `Customer: ${(customers || []).find(c => c && c.id == selectedCustomer)?.name || 'Unknown'}` : ''} ${dateFilter !== 'all' ? `Date: ${dateFilter}` : ''} ${searchTerm ? `Search: "${searchTerm}"` : ''}`.trim() || 'None'
                    }
                  ]}
                />
              </PrintSection>

              <PrintSection title="Sales Details">
                <PrintTable
                  headers={["ID", "Customer", "Date", "Total Amount", "Received", "Balance", "Items", "Status"]}
                  data={filteredSales.map(sale => [
                    sale.id,
                    sale.customerName,
                    new Date(sale.date).toLocaleDateString(),
                    formatCurrency(sale.totalAmount),
                    formatCurrency(sale.receivedAmount),
                    formatCurrency(sale.balance),
                    sale.items.map(item => `${item.itemName}(${item.quantity})`).join('; '),
                    sale.balance <= 0 ? 'Paid' : 'Pending'
                  ])}
                />
              </PrintSection>
            </PrintModule>
          </div>
        </div>
      )}

      {/* Sale Rate Modal for Truck-wise Sales */}
      {showSaleRateModal && selectedTruckForSale && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50" onClick={() => {
          setShowSaleRateModal(false);
          setSelectedTruckForSale(null);
          setSaleRateInput('');
        }}>
          <div className="relative top-20 mx-auto p-5 border w-full max-w-2xl shadow-lg rounded-md bg-white" onClick={(e) => e.stopPropagation()}>
            <div className="mt-3">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-medium text-gray-900">Enter Sale Rate for {selectedTruckForSale.vehicleNumber}</h3>
                <button
                  onClick={() => {
                    setShowSaleRateModal(false);
                    setSelectedTruckForSale(null);
                    setSaleRateInput('');
                  }}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              {/* Truck Details */}
              <div className="mb-4 p-4 bg-blue-50 rounded-lg border border-blue-200">
                <div className="grid grid-cols-2 gap-4 mb-3">
                  <div>
                    <div className="text-sm font-medium text-gray-700">Vehicle Number</div>
                    <div className="text-lg font-bold text-gray-900">{selectedTruckForSale.vehicleNumber}</div>
                  </div>
                  <div>
                    <div className="text-sm font-medium text-gray-700">Total Weight</div>
                    <div className="text-lg font-bold text-gray-900">{Math.round(selectedTruckForSale.totalWeight)} kg</div>
                  </div>
                </div>
                {selectedTruckForSale.vehicle?.driver_name || selectedTruckForSale.vehicle?.driverName ? (
                  <div className="text-sm text-gray-600">
                    Driver: {selectedTruckForSale.vehicle.driver_name || selectedTruckForSale.vehicle.driverName}
                  </div>
                ) : null}
              </div>

              {/* Items List */}
              <div className="mb-4">
                <h4 className="text-sm font-medium text-gray-700 mb-2">Items in Truck:</h4>
                <div className="max-h-48 overflow-y-auto border border-gray-200 rounded-lg">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50 sticky top-0">
                      <tr>
                        <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Item</th>
                        <th className="px-4 py-2 text-right text-xs font-medium text-gray-500 uppercase">Weight (kg)</th>
                        <th className="px-4 py-2 text-right text-xs font-medium text-gray-500 uppercase">Purchase Rate</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {selectedTruckForSale.items.map((item, idx) => (
                        <tr key={idx}>
                          <td className="px-4 py-2 text-sm text-gray-900">{item.itemName}</td>
                          <td className="px-4 py-2 text-sm text-gray-900 text-right">{Math.round(item.weight)}</td>
                          <td className="px-4 py-2 text-sm text-gray-600 text-right">{formatCurrency(item.unitPrice)}/kg</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Sale Rate Input */}
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Sale Rate (Price per kg) <span className="text-red-500">*</span>
                </label>
                <input
                  type="number"
                  step="1"
                  min="0"
                  value={saleRateInput}
                  onChange={(e) => setSaleRateInput(e.target.value)}
                  placeholder="Enter sale rate per kg"
                  className="w-full px-3 py-2 border-2 border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-lg"
                  autoFocus
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && saleRateInput && parseFloat(saleRateInput) > 0) {
                      handleAddTruckToCart();
                    }
                  }}
                />
                {selectedTruckForSale.averageRate > 0 && (
                  <div className="mt-1 text-xs text-gray-500">
                    Average purchase rate: {formatCurrency(selectedTruckForSale.averageRate)}/kg
                  </div>
                )}
              </div>

              {/* Calculated Total */}
              {saleRateInput && parseFloat(saleRateInput) > 0 && (
                <div className="mb-4 p-4 bg-green-50 rounded-lg border border-green-200">
                  <div className="flex justify-between items-center">
                    <span className="text-sm font-medium text-green-900">Total Sale Amount:</span>
                    <span className="text-2xl font-bold text-green-900">
                      {formatCurrency(selectedTruckForSale.totalWeight * parseFloat(saleRateInput))}
                    </span>
                  </div>
                  <div className="text-xs text-green-700 mt-1">
                    {Math.round(selectedTruckForSale.totalWeight)} kg × {formatCurrency(parseFloat(saleRateInput))}/kg
                  </div>
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex space-x-3 pt-4">
                <button
                  onClick={() => {
                    setShowSaleRateModal(false);
                    setSelectedTruckForSale(null);
                    setSaleRateInput('');
                  }}
                  className="flex-1 px-4 py-2 bg-gray-200 text-gray-800 rounded-md hover:bg-gray-300 transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleAddTruckToCart}
                  disabled={!saleRateInput || parseFloat(saleRateInput) <= 0}
                  className="flex-1 px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed"
                >
                  Add to Cart
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default withConfirmDialog(Sales);
