import React, { useState, useEffect, useMemo } from 'react';
import { formatCurrency } from '../utils/currency';
import { MagnifyingGlassIcon, ShoppingCartIcon, TrashIcon, PencilIcon } from '@heroicons/react/24/outline';
import BalanceHelper from '../utils/balanceHelper';
import { printData } from '../components/ActionButtons';

/**
 * Point of Sale (POS) component.
 * Layout: Products (left) under search + sale mode | Cart (right, full height).
 * Props: open, onClose, onSaleComplete, confirmDialog, editingSale
 */
const POS = ({ open, onClose, onSaleComplete, confirmDialog, editingSale = null }) => {
  const [customers, setCustomers] = useState([]);
  const [items, setItems] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [drivers, setDrivers] = useState([]);
  const [bankAccounts, setBankAccounts] = useState([]);
  const [purchases, setPurchases] = useState([]);
  const [sales, setSales] = useState([]);
  const [offloads, setOffloads] = useState([]);
  const [loading, setLoading] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');

  const [customerSearchTerm, setCustomerSearchTerm] = useState('');
  const [showCustomerSuggestions, setShowCustomerSuggestions] = useState(false);
  const [driverSearchTerm, setDriverSearchTerm] = useState('');
  const [showDriverSuggestions, setShowDriverSuggestions] = useState(false);
  const [vehicleSearchTerm, setVehicleSearchTerm] = useState('');
  const [showVehicleSuggestions, setShowVehicleSuggestions] = useState(false);
  const [itemSearchTerm, setItemSearchTerm] = useState('');
  const [truckSearchTerm, setTruckSearchTerm] = useState('');
  const [showItemSuggestions, setShowItemSuggestions] = useState(false);
  const [selectedDriver, setSelectedDriver] = useState(null);
  const [selectedVehicle, setSelectedVehicle] = useState(null);
  const [selectedItem, setSelectedItem] = useState(null);

  const [cart, setCart] = useState([]);
  const [saleMode, setSaleMode] = useState('warehouse'); // 'warehouse' or 'truck'
  const [currentItem, setCurrentItem] = useState({ itemName: '', weight: '', unitPrice: '', selectedItem: null });
  const [truckWiseData, setTruckWiseData] = useState({ selectedVehicle: null, vehicleNumber: '', items: [] });
  const [viewMode, setViewMode] = useState('items');

  const [formData, setFormData] = useState({
    customerId: '', customerName: '', date: new Date().toISOString().split('T')[0],
    vehicleNumber: '', vehicleDate: '', driverName: '', vehicleRent: '', driverPhone: '',
    rentPayer: 'owner', bank_account_id: '', notes: '',
    vehicles: [{ vehicleNumber: '', rentPerVehicle: '' }], numVehicles: 1,
    itemsPaymentType: 'credit', itemsPaymentMethod: null, itemsPaymentAmount: '', itemsPaymentAccountId: '',
    rentPaymentType: 'credit', rentPaymentMethod: null, rentPaymentAmount: '', rentPaymentAccountId: '',
    paymentType: 'credit', paymentMethod: null
  });

  const [showVehicleInfoModal, setShowVehicleInfoModal] = useState(false);
  const [showPaymentOptionsModal, setShowPaymentOptionsModal] = useState(false);
  const [showSaleRateModal, setShowSaleRateModal] = useState(false);
  const [selectedTruckForSale, setSelectedTruckForSale] = useState(null);
  const [saleRateInput, setSaleRateInput] = useState('');
  const [showPOSItemPopup, setShowPOSItemPopup] = useState(false);
  const [posPopupItem, setPosPopupItem] = useState(null);
  const [showTruckVehicleModal, setShowTruckVehicleModal] = useState(false);
  const [truckVehicleOptions, setTruckVehicleOptions] = useState([]);
  const [selectedTruckVehicle, setSelectedTruckVehicle] = useState(null);
  const [truckVehicleRent, setTruckVehicleRent] = useState('');
  const [showPaymentSummaryModal, setShowPaymentSummaryModal] = useState(false);
  const [summaryFormData, setSummaryFormData] = useState({
    receivingAccountId: '', rentPaymentAccountId: '', rentAmount: 0, receiveType: 'credit', rentPayType: 'credit', receiveAmount: 0,
    truckRentOption: 'already_paid', truckRentAmount: 0, truckRentPaymentAccountId: '',
    rentPayer: 'owner', shippingAddress: ''
  });
  const [editingCartItem, setEditingCartItem] = useState(null);
  const [editCartForm, setEditCartForm] = useState({
    weight: '',
    unitPrice: '',
    vehicleNumber: '',
    vehicleRent: ''
  });
  const [posPopupForm, setPosPopupForm] = useState({
    weight: '', ratePerKg: '', vehicleOption: 'combine',
    numVehicles: 1, vehicles: [{ vehicleNumber: '', loadedWeight: '', rentPerVehicle: '' }],
    rentPayer: 'owner'
  });

  // Business rule constants for add-item popup
  const POPUP_MAX_VEHICLES = 50;
  const POPUP_WEIGHT_MIN = 0.001;
  const POPUP_RATE_MIN = 0.01;
  const POPUP_SUM_TOLERANCE = 0.01;

  const getTotalStock = (itemName) => {
    if (!itemName) return 0;
    const item = items.find(i => (i.itemName || i.name) === itemName);
    if (!item) return 0;
    return parseFloat(item.weight || item.currentStock || item.stock_quantity || 0);
  };

  // Get warehouse stock only (warehouse destination or manually added)
  const getWarehouseStock = (itemName) => {
    if (!itemName) return 0;
    let stock = 0;
    const normalizedItemName = (itemName || '').trim().toLowerCase();
    
    // Find item by name (case-insensitive match)
    const item = items.find(i => {
      const iName = (i.itemName || i.name || '').trim();
      return iName.toLowerCase() === normalizedItemName;
    });
    
    if (!item) return 0;
    
    // Check if item has warehouse in description or is manually added (no purchase, no vehicle)
    const hasWarehouseInDesc = item.description && item.description.match(/Warehouse:\s*([^|]+)/i);
    const hasVehicleInDesc = item.description && (item.description.match(/Vehicles?:\s*/i) || item.description.match(/Vehicle:\s*[^|]+/i));
    
    // If item has warehouse in description, use its weight
    if (hasWarehouseInDesc) {
      stock += parseFloat(item.weight || item.currentStock || 0) || 0;
    } else if (!hasVehicleInDesc) {
      // Manually added items without vehicle info default to warehouse
      // But we need to subtract what's already accounted for in purchases (truck purchases)
      const itemWeight = parseFloat(item.weight || item.currentStock || 0) || 0;
      const truckPurchasedWeight = purchases
        .filter(p => {
          const pItemName = (p.itemName || p.item_name || '').trim().toLowerCase();
          return pItemName === normalizedItemName && (p.destination || 'vehicle') !== 'warehouse';
        })
        .reduce((sum, p) => {
          if (p.trucks && Array.isArray(p.trucks)) {
            return sum + p.trucks.reduce((s, t) => s + (parseFloat(t.weight || 0) || 0), 0);
          }
          return sum + (parseFloat(p.weight || p.quantity || 0) || 0);
        }, 0);
      // Only add if weight is not from truck purchases (i.e., manually added to warehouse)
      if (itemWeight > truckPurchasedWeight) {
        stock += (itemWeight - truckPurchasedWeight);
      } else if (itemWeight > 0 && truckPurchasedWeight === 0) {
        // If item has weight but no truck purchases, it's likely manually added to warehouse
        stock += itemWeight;
      }
    }
    
    // Add purchases with destination='warehouse'
    purchases.forEach(p => {
      const pItemName = (p.itemName || p.item_name || '').trim().toLowerCase();
      if (pItemName !== normalizedItemName) return;
      if ((p.destination || 'vehicle') === 'warehouse') {
        stock += parseFloat(p.weight || p.quantity || 0);
      }
    });
    
    // Subtract sales from warehouse
    sales.forEach(s => {
      const sItemName = (s.itemName || s.item_name || '').trim().toLowerCase();
      if (sItemName !== normalizedItemName) return;
      if ((s.source || 'vehicle') === 'warehouse') {
        stock -= parseFloat(s.weight || s.quantity || 0);
      }
    });
    
    // Add offloads (truck -> warehouse)
    (offloads || []).forEach(o => {
      const oItemName = (o.itemName || o.item_name || '').trim().toLowerCase();
      if (oItemName !== normalizedItemName) return;
      stock += parseFloat(o.quantity || 0);
    });
    
    // Subtract cart items from warehouse
    cart.forEach(cartItem => {
      const cartItemName = (cartItem.itemName || '').trim().toLowerCase();
      if (cartItemName === normalizedItemName && !cartItem.vehicleNumber) {
        stock -= parseFloat(cartItem.weight || 0);
      }
    });
    
    return Math.max(0, stock);
  };

  // Get truck stock only (vehicle destination, not warehouse)
  const getTruckStockOnly = (itemName) => {
    if (!itemName) return 0;
    let stock = 0;
    const normalizedItemName = (itemName || '').trim().toLowerCase();
    
    // Find item by name (case-insensitive match)
    const item = items.find(i => {
      const iName = (i.itemName || i.name || '').trim();
      return iName.toLowerCase() === normalizedItemName;
    });
    
    if (!item) return 0;
    
    // Check if item has vehicle info in description (manually added to truck)
    if (item.description) {
      const hasVehicleInDesc = item.description.match(/Vehicles?:\s*/i) || item.description.match(/Vehicle:\s*[^|]+/i);
      const hasWarehouseInDesc = item.description.match(/Warehouse:\s*([^|]+)/i);
      
      // If item has vehicle info in description (and not warehouse), include it
      if (hasVehicleInDesc && !hasWarehouseInDesc) {
        // Parse vehicle weights from description
        try {
          const vehiclesMatch = item.description.match(/Vehicles?:\s*(.+?)(?:\s*\||$)/i);
          if (vehiclesMatch) {
            const vehiclesText = vehiclesMatch[1];
            const vehicleEntries = vehiclesText.split(';').map(v => v.trim()).filter(v => v.length > 0);
            vehicleEntries.forEach(vehicleEntry => {
              const weightMatch = vehicleEntry.match(/\(([\d.,]+)\s*kg/i);
              const vehicleWeight = weightMatch ? parseFloat(weightMatch[1].replace(/,/g, '')) : 0;
              if (vehicleWeight > 0) stock += vehicleWeight;
            });
          }
        } catch (e) { console.warn('Error parsing item description for truck stock:', e); }
      }
    }
    
    // Add purchases with destination='vehicle' (trucks) - exclude warehouse and direct_sale
    purchases.forEach(p => {
      const pItemName = (p.itemName || p.item_name || '').trim();
      if (pItemName.toLowerCase() !== normalizedItemName.toLowerCase()) return;
      const dest = p.destination || 'vehicle';
      // Only include purchases that are on trucks (not warehouse, not direct_sale)
      if (dest !== 'warehouse' && dest !== 'direct_sale') {
        if (p.trucks && Array.isArray(p.trucks)) {
          p.trucks.forEach(truck => {
            stock += parseFloat(truck.weight || 0);
          });
        } else {
          stock += parseFloat(p.weight || p.quantity || 0);
        }
      }
    });
    
    // Subtract sales from vehicles
    sales.forEach(s => {
      const sItemName = (s.itemName || s.item_name || '').trim();
      if (sItemName.toLowerCase() !== normalizedItemName.toLowerCase()) return;
      if ((s.source || 'vehicle') === 'vehicle') {
        if (s.trucks && Array.isArray(s.trucks)) {
          s.trucks.forEach(truck => {
            stock -= parseFloat(truck.weight || 0);
          });
        } else {
          stock -= parseFloat(s.weight || s.quantity || 0);
        }
      }
    });
    
    // Subtract offloads (truck -> warehouse)
    (offloads || []).forEach(o => {
      const oItemName = (o.itemName || o.item_name || '').trim();
      if (oItemName.toLowerCase() !== normalizedItemName.toLowerCase()) return;
      stock -= parseFloat(o.quantity || 0);
    });
    
    // Subtract cart items from trucks (only those with vehicle numbers)
    cart.forEach(cartItem => {
      const cartItemName = (cartItem.itemName || '').trim();
      if (cartItemName.toLowerCase() === normalizedItemName.toLowerCase() && cartItem.vehicleNumber) {
        stock -= parseFloat(cartItem.weight || 0);
      }
    });
    
    return Math.max(0, stock);
  };

  const getStockByVehicle = (itemName, vehicleNumber) => {
    if (!itemName || !vehicleNumber) return 0;
    let stock = 0;
    const item = items.find(i => (i.itemName || i.name) === itemName);
    if (item && item.description) {
      try {
        const targetVehicle = (vehicleNumber || '').trim().toLowerCase();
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
                if (vehicleWeight > 0) stock += vehicleWeight;
              }
            }
          });
        }
      } catch (e) { console.warn('Error parsing item description:', e); }
    }
    purchases.forEach(p => {
      if ((p.itemName || p.item_name) !== itemName) return;
      if ((p.destination || 'vehicle') === 'direct_sale') return;
      if (p.trucks && Array.isArray(p.trucks)) {
        p.trucks.forEach(truck => {
          if ((truck.vehicleNumber || '').trim().toLowerCase() === (vehicleNumber || '').trim().toLowerCase())
            stock += parseFloat(truck.weight || 0);
        });
      }
    });
    sales.forEach(s => {
      if ((s.itemName || s.item_name) !== itemName) return;
      if ((s.source || 'vehicle') !== 'vehicle') return;
      const target = (vehicleNumber || '').trim().toLowerCase();
      if (s.trucks && Array.isArray(s.trucks) && s.trucks.length > 0) {
        s.trucks.forEach(truck => {
          if ((truck.vehicleNumber || '').trim().toLowerCase() === target)
            stock -= parseFloat(truck.weight || 0);
        });
      } else if ((s.vehicleNumber || s.vehicle_number || '').trim().toLowerCase() === target) {
        stock -= parseFloat(s.weight || s.quantity || 0);
      }
    });
    (offloads || []).forEach(o => {
      if ((o.itemName || o.item_name || '').trim().toLowerCase() !== (itemName || '').trim().toLowerCase()) return;
      if ((o.vehicleNumber || o.vehicle_number || '').trim().toLowerCase() !== (vehicleNumber || '').trim().toLowerCase()) return;
      stock -= parseFloat(o.quantity || 0);
    });
    cart.forEach(cartItem => {
      if (cartItem.itemName === itemName && cartItem.vehicleNumber &&
          (cartItem.vehicleNumber || '').trim().toLowerCase() === (vehicleNumber || '').trim().toLowerCase())
        stock -= parseFloat(cartItem.weight || 0);
    });
    return Math.max(0, stock);
  };

  // Get all vehicles that have stock of a specific item
  const getVehiclesWithItemStock = (itemName) => {
    if (!itemName) return [];
    const normalizedItemName = (itemName || '').trim().toLowerCase();
    const vehicleStockMap = new Map(); // vehicleNumber -> { vehicleNumber, stock, originalRent }
    
    // Check purchases for this item
    purchases.forEach(p => {
      const pItemName = (p.itemName || p.item_name || '').trim().toLowerCase();
      if (pItemName !== normalizedItemName) return;
      const dest = p.destination || 'vehicle';
      if (dest === 'warehouse' || dest === 'direct_sale') return;
      
      if (p.trucks && Array.isArray(p.trucks)) {
        p.trucks.forEach(truck => {
          const vNum = (truck.vehicleNumber || '').trim();
          if (!vNum) return;
          const stock = parseFloat(truck.weight || 0);
          if (stock <= 0) return;
          
          const key = vNum.toLowerCase();
          if (!vehicleStockMap.has(key)) {
            vehicleStockMap.set(key, {
              vehicleNumber: vNum,
              stock: 0,
              originalRent: parseFloat(truck.vehicleRent || 0) || 0
            });
          }
          const entry = vehicleStockMap.get(key);
          entry.stock += stock;
          // Use the rent from the purchase if available
          if (truck.vehicleRent && parseFloat(truck.vehicleRent) > 0) {
            entry.originalRent = parseFloat(truck.vehicleRent);
          }
        });
      }
    });
    
    // Check item descriptions for manually added items
    const item = items.find(i => {
      const iName = (i.itemName || i.name || '').trim();
      return iName.toLowerCase() === normalizedItemName;
    });
    
    if (item && item.description) {
      try {
        const vehiclesMatch = item.description.match(/Vehicles?:\s*(.+?)(?:\s*\||$)/i);
        if (vehiclesMatch) {
          const vehiclesText = vehiclesMatch[1];
          const vehicleEntries = vehiclesText.split(';').map(v => v.trim()).filter(v => v.length > 0);
          vehicleEntries.forEach(vehicleEntry => {
            const vehicleNumberMatch = vehicleEntry.match(/(?:Vehicle\s+\d+:\s*)?([A-Z0-9\s\-]+?)(?:\s*\(|\s*$)/i);
            if (vehicleNumberMatch) {
              const vNum = vehicleNumberMatch[1].trim();
              const key = vNum.toLowerCase();
              const weightMatch = vehicleEntry.match(/\(([\d.,]+)\s*kg/i);
              const w = weightMatch ? parseFloat(weightMatch[1].replace(/,/g, '')) : 0;
              if (w > 0) {
                if (!vehicleStockMap.has(key)) {
                  vehicleStockMap.set(key, {
                    vehicleNumber: vNum,
                    stock: 0,
                    originalRent: 0
                  });
                }
                vehicleStockMap.get(key).stock += w;
              }
            }
          });
        }
      } catch (e) { console.warn('Error parsing item description:', e); }
    }
    
    // Subtract sales
    sales.forEach(s => {
      const sItemName = (s.itemName || s.item_name || '').trim().toLowerCase();
      if (sItemName !== normalizedItemName) return;
      if ((s.source || 'vehicle') !== 'vehicle') return;
      
      if (s.trucks && Array.isArray(s.trucks)) {
        s.trucks.forEach(truck => {
          const vNum = (truck.vehicleNumber || '').trim();
          if (!vNum) return;
          const key = vNum.toLowerCase();
          if (vehicleStockMap.has(key)) {
            vehicleStockMap.get(key).stock -= parseFloat(truck.weight || 0);
          }
        });
      } else {
        const vNum = (s.vehicleNumber || s.vehicle_number || '').trim();
        if (!vNum) return;
        const key = vNum.toLowerCase();
        if (vehicleStockMap.has(key)) {
          vehicleStockMap.get(key).stock -= parseFloat(s.weight || s.quantity || 0);
        }
      }
    });
    
    // Subtract offloads
    (offloads || []).forEach(o => {
      const oItemName = (o.itemName || o.item_name || '').trim().toLowerCase();
      if (oItemName !== normalizedItemName) return;
      const vNum = (o.vehicleNumber || o.vehicle_number || '').trim();
      if (!vNum) return;
      const key = vNum.toLowerCase();
      if (vehicleStockMap.has(key)) {
        vehicleStockMap.get(key).stock -= parseFloat(o.quantity || 0);
      }
    });
    
    // Subtract cart items
    cart.forEach(cartItem => {
      const cartItemName = (cartItem.itemName || '').trim().toLowerCase();
      if (cartItemName !== normalizedItemName) return;
      if (!cartItem.vehicleNumber) return;
      const vNum = (cartItem.vehicleNumber || '').trim();
      const key = vNum.toLowerCase();
      if (vehicleStockMap.has(key)) {
        vehicleStockMap.get(key).stock -= parseFloat(cartItem.weight || 0);
      }
    });
    
    // Return vehicles with positive stock
    return Array.from(vehicleStockMap.values())
      .filter(v => v.stock > 0)
      .map(v => ({ ...v, stock: Math.max(0, v.stock) }));
  };

  const getTruckStockItems = (vehicleNumber) => {
    if (!vehicleNumber) return [];
    const truckItemsMap = {};
    const targetVehicle = (vehicleNumber || '').trim().replace(/\s+/g, ' ').toLowerCase();
    items.forEach(item => {
      const itemName = item.itemName || item.name || 'Unknown';
      if (!itemName || itemName === 'Unknown') return;
      if (item.description) {
        try {
          const vehiclesMatch = item.description.match(/Vehicles:\s*(.+?)(?:\s*\||$)/i);
          if (vehiclesMatch) {
            const vehicleEntries = vehiclesMatch[1].trim().split(';').map(v => v.trim()).filter(v => v.length > 0);
            vehicleEntries.forEach(vehicleEntry => {
              const vehicleNumberMatch = vehicleEntry.match(/(?:Vehicle\s+\d+:\s*)?([A-Z0-9\s\-]+?)(?:\s*\(|\s*$)/i);
              if (vehicleNumberMatch) {
                const entryVehicle = vehicleNumberMatch[1].trim().replace(/\s+/g, ' ').toLowerCase();
                if (entryVehicle === targetVehicle) {
                  const weightMatch = vehicleEntry.match(/\(([\d.,]+)\s*kg/i);
                  const w = weightMatch ? parseFloat(weightMatch[1].replace(/,/g, '')) : 0;
                  if (w > 0) {
                    if (!truckItemsMap[itemName]) truckItemsMap[itemName] = { itemName, weight: 0, unitPrice: 0 };
                    truckItemsMap[itemName].weight += w;
                    truckItemsMap[itemName].unitPrice = item.unit_price || item.unitPrice || item.purchasePrice || 0;
                  }
                }
              }
            });
          }
        } catch (e) { console.warn('Error parsing:', e); }
      }
    });
    purchases.forEach(p => {
      const dest = p.destination || 'vehicle';
      if (dest === 'direct_sale' || dest === 'warehouse') return;
      if (!p.trucks || !Array.isArray(p.trucks)) return;
      p.trucks.forEach(truck => {
        const vNum = (truck.vehicleNumber || truck.vehicle_number || p.vehicleNumber || '').trim().replace(/\s+/g, ' ').toLowerCase();
        if (vNum !== targetVehicle) return;
        const itemName = p.itemName || p.item_name || 'Unknown';
        if (!itemName) return;
        const w = parseFloat(truck.weight || 0);
        if (w <= 0) return;
        if (!truckItemsMap[itemName]) truckItemsMap[itemName] = { itemName, weight: 0, unitPrice: 0 };
        truckItemsMap[itemName].weight += w;
        truckItemsMap[itemName].unitPrice = p.unit_price || p.unitPrice || p.unitPrice || 0;
      });
    });
    sales.forEach(s => {
      if ((s.source || 'vehicle') !== 'vehicle') return;
      const itemName = s.itemName || s.item_name || 'Unknown';
      if (!truckItemsMap[itemName]) return;
      if (s.trucks && Array.isArray(s.trucks) && s.trucks.length > 0) {
        s.trucks.forEach(truck => {
          const vNum = (truck.vehicleNumber || '').trim().replace(/\s+/g, ' ').toLowerCase();
          if (vNum !== targetVehicle) return;
          truckItemsMap[itemName].weight -= parseFloat(truck.weight || 0);
        });
      } else {
        const vNum = (s.vehicleNumber || s.vehicle_number || '').trim().replace(/\s+/g, ' ').toLowerCase();
        if (vNum !== targetVehicle) return;
        truckItemsMap[itemName].weight -= parseFloat(s.weight || s.quantity || 0);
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
    cart.forEach(cartItem => {
      if (!cartItem.vehicleNumber) return;
      const vNum = (cartItem.vehicleNumber || '').trim().replace(/\s+/g, ' ').toLowerCase();
      if (vNum !== targetVehicle) return;
      const itemName = cartItem.itemName || 'Unknown';
      if (!truckItemsMap[itemName]) return;
      truckItemsMap[itemName].weight -= parseFloat(cartItem.weight || 0);
      if (truckItemsMap[itemName].weight <= 0) delete truckItemsMap[itemName];
    });
    return Object.values(truckItemsMap).filter(i => i.weight > 0).map(i => ({ ...i, weight: Math.max(0, i.weight) }));
  };

  const loadData = async () => {
    if (!open) return;
    setLoading(true);
    try {
      let realSales = [], realCustomers = [], realItems = [], realPurchases = [], realVehicles = [], realBankAccounts = [], realOffloads = [];
      if (window.electronAPI) {
        if (window.electronAPI.getSales) realSales = await window.electronAPI.getSales();
        if (window.electronAPI.getPurchases) realPurchases = await window.electronAPI.getPurchases();
        if (window.electronAPI.getOffloads) {
          try { 
            realOffloads = await window.electronAPI.getOffloads(); 
          } catch (_) {
            realOffloads = [];
          }
        }
        if (window.electronAPI.getCustomers) {
          realCustomers = await window.electronAPI.getCustomers();
          if (!Array.isArray(realCustomers)) realCustomers = [];
          else realCustomers = realCustomers.filter(c => c && (c.id || c.customer_id)).map(c => ({
            ...c, id: c.id || c.customer_id, name: c.name || 'Unnamed Customer',
            current_balance: parseFloat(c.current_balance || c.currentBalance || 0), phone: c.phone || '', address: c.address || ''
          }));
        }
        if (window.electronAPI.getItems) {
          realItems = await window.electronAPI.getItems();
          const itemMap = new Map();
          realItems.forEach(item => {
            const name = (item.name || item.itemName || '').trim().toLowerCase().replace(/\s+/g, ' ');
            if (!name) return;
            const w = parseFloat(item.weight || item.currentStock || 0) || 0;
            const up = parseFloat(item.unit_price || item.unitPrice || item.purchasePrice || 0) || 0;
            if (itemMap.has(name)) {
              const ex = itemMap.get(name);
              const tw = (parseFloat(ex.weight || ex.currentStock || 0) || 0) + w;
              const tp = (parseFloat(ex.unit_price || ex.unitPrice || 0) || 0) * (parseFloat(ex.weight || ex.currentStock || 0) || 0) + up * w;
              itemMap.set(name, { ...ex, weight: tw, currentStock: tw, unit_price: tw > 0 ? tp / tw : up, unitPrice: tw > 0 ? tp / tw : up });
            } else itemMap.set(name, { ...item, itemName: item.name || item.itemName, name: item.name || item.itemName, weight: w, currentStock: w, unit_price: up, unitPrice: up });
          });
          realItems = Array.from(itemMap.values());
        }
        if (window.electronAPI.getVehicles) {
          realVehicles = await window.electronAPI.getVehicles();
          const uniqueDrivers = [...new Set(realVehicles.map(v => v.driver_name || v.driverName).filter(Boolean))];
          setDrivers(uniqueDrivers.map(d => ({ name: d, driverName: d })));
          realVehicles = (realVehicles || []).filter(v => (v.plate_number || v.plateNumber || '').trim()).map(v => {
            const p = (v.plate_number || v.plateNumber || '').trim();
            return { id: v.id, plateNumber: p, plate_number: p, driverName: v.driver_name || v.driverName, driver_name: v.driver_name || v.driverName, make: v.make, model: v.model, year: v.year };
          });
        }
        if (window.electronAPI.getBankAccounts) realBankAccounts = await window.electronAPI.getBankAccounts();
      }
      setSales(realSales);
      setOffloads(realOffloads || []);
      setCustomers(realCustomers);
      setItems(realItems);
      setPurchases(realPurchases);
      setVehicles(realVehicles);
      setBankAccounts(realBankAccounts || []);
      const banks = realBankAccounts || [];
      if (banks.length > 0) {
        setFormData(prev => ({ ...prev, itemsPaymentAccountId: prev.itemsPaymentAccountId || String(banks[0].id), bank_account_id: prev.bank_account_id || String(banks[0].id) }));
      }
    } catch (e) {
      console.error('POS loadData error:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open) loadData();
  }, [open]);

  // Populate form and cart when editing a sale
  useEffect(() => {
    if (editingSale && open) {
      // Set customer
      if (editingSale.customerId) {
        setFormData(prev => ({
          ...prev,
          customerId: editingSale.customerId,
          date: editingSale.date || new Date().toISOString().split('T')[0],
          vehicleNumber: editingSale.vehicleNumber || editingSale.vehicle_number || '',
          vehicleDate: editingSale.vehicleDate || editingSale.vehicle_date || editingSale.date || '',
          driverName: editingSale.driverName || editingSale.driver_name || '',
          driverPhone: editingSale.driverPhone || editingSale.driver_phone || '',
          vehicleRent: editingSale.vehicleRent || editingSale.vehicle_rent || 0,
          rentPayer: editingSale.rentPayer || editingSale.rent_payer || 'owner',
          itemsPaymentType: editingSale.paymentType === 'immediate' ? 'immediate' : 'credit',
          itemsPaymentAccountId: editingSale.paymentAccountId || editingSale.payment_account_id || editingSale.bank_account_id || '',
          itemsPaymentAmount: editingSale.paymentAmount || editingSale.payment_amount || 0,
          rentPaymentType: editingSale.rentPaymentType || editingSale.rent_payment_type || 'credit',
          rentPaymentAccountId: editingSale.rentPaymentAccountId || editingSale.rent_payment_account_id || '',
          rentPaymentAmount: editingSale.rentPaymentAmount || editingSale.rent_payment_amount || 0,
          notes: editingSale.notes || '',
          shippingAddress: editingSale.shippingAddress || editingSale.shipping_address || ''
        }));
      }
      
      // Set cart with sale item(s)
      if (editingSale.trucks && Array.isArray(editingSale.trucks) && editingSale.trucks.length > 0) {
        // Multiple trucks - create cart items for each
        const cartItems = editingSale.trucks.map((truck, idx) => {
          const item = items.find(i => (i.itemName || i.name) === editingSale.itemName);
          return {
            id: Date.now() + idx,
            itemName: editingSale.itemName || editingSale.item_name || 'Unknown',
            weight: parseFloat(truck.weight || editingSale.weight || 0),
            unitPrice: parseFloat(editingSale.unitPrice || editingSale.unit_price || 0),
            subtotal: parseFloat(truck.weight || editingSale.weight || 0) * parseFloat(editingSale.unitPrice || editingSale.unit_price || 0),
            selectedItem: item,
            vehicleNumber: truck.vehicleNumber || truck.vehicle_number || '',
            vehicleRent: parseFloat(truck.vehicleRent || truck.vehicle_rent || 0),
            rentPayer: editingSale.rentPayer || editingSale.rent_payer || 'owner'
          };
        });
        setCart(cartItems);
        setSaleMode('truck');
      } else if (editingSale.itemName || editingSale.item_name) {
        // Single item sale
        const item = items.find(i => (i.itemName || i.name) === (editingSale.itemName || editingSale.item_name));
        const cartItem = {
          id: Date.now(),
          itemName: editingSale.itemName || editingSale.item_name || 'Unknown',
          weight: parseFloat(editingSale.weight || editingSale.quantity || 0),
          unitPrice: parseFloat(editingSale.unitPrice || editingSale.unit_price || 0),
          subtotal: parseFloat(editingSale.weight || editingSale.quantity || 0) * parseFloat(editingSale.unitPrice || editingSale.unit_price || 0),
          selectedItem: item,
          vehicleNumber: editingSale.vehicleNumber || editingSale.vehicle_number || null,
          vehicleRent: parseFloat(editingSale.vehicleRent || editingSale.vehicle_rent || 0),
          rentPayer: editingSale.rentPayer || editingSale.rent_payer || 'owner'
        };
        setCart([cartItem]);
        setSaleMode(editingSale.source === 'vehicle' || editingSale.vehicleNumber ? 'truck' : 'warehouse');
      }
    } else if (!editingSale && open) {
      // Reset form when not editing
      setCart([]);
      setFormData({
        customerId: '',
        date: new Date().toISOString().split('T')[0],
        vehicleNumber: '',
        vehicleDate: '',
        driverName: '',
        driverPhone: '',
        vehicleRent: 0,
        rentPayer: 'owner',
        itemsPaymentType: 'credit',
        itemsPaymentAccountId: '',
        itemsPaymentAmount: 0,
        rentPaymentType: 'credit',
        rentPaymentAccountId: '',
        rentPaymentAmount: 0,
        notes: '',
        shippingAddress: '',
        vehicles: [{ vehicleNumber: '', loadedWeight: '', rentPerVehicle: '' }],
        warehouseName: 'Main'
      });
    }
  }, [editingSale, open, items]);

  const filteredCustomers = useMemo(() => {
    if (!Array.isArray(customers)) return [];
    const term = (customerSearchTerm || '').toLowerCase().trim();
    if (!term) return customers.filter(c => c && (c.id || c.customer_id)).sort((a, b) => (a.name || '').localeCompare(b.name || ''));
    return customers.filter(c => {
      if (!c || !(c.id || c.customer_id)) return false;
      const n = (c.name || '').toLowerCase(), ph = (c.phone || '').toLowerCase(), ad = (c.address || '').toLowerCase();
      return n.includes(term) || ph.includes(term) || ad.includes(term);
    }).sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  }, [customers, customerSearchTerm]);

  /** Trucks that have stock (for truck-wise sale). Built from vehicles + purchases, filtered by getTruckStockItems. */
  const trucksWithStock = useMemo(() => {
    const seen = new Map(); // normalized (lower) -> display vehicleNumber
    (vehicles || []).forEach(v => {
      const p = (v.plate_number || v.plateNumber || '').trim();
      if (!p) return;
      const n = p.toLowerCase().replace(/\s+/g, ' ');
      if (!seen.has(n)) seen.set(n, p);
    });
    (purchases || []).forEach(p => {
      const trucks = p.trucks && Array.isArray(p.trucks) ? p.trucks : [];
      trucks.forEach(t => {
        const pn = (t.vehicleNumber || t.vehicle_number || '').trim();
        if (!pn) return;
        const n = pn.toLowerCase().replace(/\s+/g, ' ');
        if (!seen.has(n)) seen.set(n, pn);
      });
    });
    const out = [];
    seen.forEach((displayNum, norm) => {
      const items = getTruckStockItems(displayNum);
      if (!items || items.length === 0) return;
      const totalWeight = items.reduce((s, i) => s + (parseFloat(i.weight) || 0), 0);
      const vehicle = (vehicles || []).find(v => {
        const p = (v.plate_number || v.plateNumber || '').trim().toLowerCase().replace(/\s+/g, ' ');
        return p === norm;
      });
      const avgRate = items.reduce((s, i) => s + (parseFloat(i.unitPrice) || 0) * (parseFloat(i.weight) || 0), 0) / (totalWeight || 1);
      out.push({ vehicleNumber: displayNum, items, totalWeight, vehicle, averageRate: avgRate });
    });
    return out.sort((a, b) => (b.totalWeight || 0) - (a.totalWeight || 0));
  }, [vehicles, purchases, items, sales, offloads, cart]);

  const handleCustomerChange = (customerId) => {
    if (!customerId) {
      setFormData(prev => ({ ...prev, customerId: '', customerName: '' }));
      setCustomerSearchTerm('');
      setShowCustomerSuggestions(false);
      return;
    }
    const customer = (customers || []).find(c => (c.id || c.customer_id) == customerId);
    setFormData(prev => ({ ...prev, customerId, customerName: customer ? (customer.name || 'Unnamed Customer') : '' }));
    setCustomerSearchTerm(customer ? (customer.name || 'Unnamed Customer') : '');
    setShowCustomerSuggestions(false);
  };

  const calculateCartTotal = () => {
    try {
      const itemsTotal = (cart || []).reduce((sum, item) => {
        if (!item) return sum;
        return sum + (parseFloat(item.weight) || 0) * (parseFloat(item.unitPrice) || 0);
      }, 0);
      const formRent = parseFloat(formData.vehicleRent) || 0;
      const cartRent = (cart || []).reduce((sum, item) => sum + (parseFloat(item.vehicleRent) || 0), 0);
      return Math.round(itemsTotal + formRent + cartRent);
    } catch (e) { return 0; }
  };

  const resetForm = () => {
    setCart([]);
    setSaleMode('warehouse'); // Default to warehouse mode
    setCurrentItem({ itemName: '', weight: '', unitPrice: '', selectedItem: null });
    setTruckWiseData({ selectedVehicle: null, vehicleNumber: '', items: [] });
    setShowSaleRateModal(false);
    setSelectedTruckForSale(null);
    setSaleRateInput('');
    setItemSearchTerm(''); setShowItemSuggestions(false);
    setTruckSearchTerm('');
    setDriverSearchTerm(''); setShowDriverSuggestions(false);
    setCustomerSearchTerm(''); setShowCustomerSuggestions(false);
    setVehicleSearchTerm(''); setShowVehicleSuggestions(false);
    setSelectedDriver(null); setSelectedVehicle(null); setSelectedItem(null);
    setFormData({
      customerId: '', customerName: '', date: new Date().toISOString().split('T')[0],
      vehicleNumber: '', vehicleDate: '', driverName: '', vehicleRent: '', driverPhone: '', rentPayer: 'owner',
      bank_account_id: '', notes: '', itemsPaymentType: 'credit', itemsPaymentMethod: null, itemsPaymentAmount: '', itemsPaymentAccountId: '',
      rentPaymentType: 'credit', rentPaymentMethod: null, rentPaymentAmount: '', rentPaymentAccountId: '',
      paymentType: 'credit', paymentMethod: null
    });
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  const openPOSItemPopup = (item) => {
    const name = item.itemName || item.name || 'Unknown';
    const price = item.unit_price || item.unitPrice || item.purchasePrice || 0;
    
    // For truck mode: find vehicles with this item and show vehicle selection modal
    if (saleMode === 'truck') {
      const vehiclesWithStock = getVehiclesWithItemStock(name);
      
      if (vehiclesWithStock.length === 0) {
        confirmDialog.confirmAction({ 
          title: 'No Stock', 
          message: 'No available truck stock for this item.', 
          type: 'error', 
          confirmText: 'OK', 
          onConfirm: () => {} 
        });
        return;
      }
      
      // If only one vehicle, auto-select it
      if (vehiclesWithStock.length === 1) {
        const vehicle = vehiclesWithStock[0];
        setPosPopupItem({ itemName: name, selectedItem: item, stock: vehicle.stock, vehicleNumber: vehicle.vehicleNumber, originalRent: vehicle.originalRent });
        setSelectedTruckVehicle(vehicle);
        setTruckVehicleRent(vehicle.originalRent > 0 ? String(vehicle.originalRent) : '');
        setSaleRateInput(price > 0 ? String(price) : '');
        setShowTruckVehicleModal(true);
      } else {
        // Multiple vehicles - show selection modal
        setPosPopupItem({ itemName: name, selectedItem: item });
        setTruckVehicleOptions(vehiclesWithStock);
        setSelectedTruckVehicle(null);
        setTruckVehicleRent('');
        setSaleRateInput(price > 0 ? String(price) : '');
        setShowTruckVehicleModal(true);
      }
      return;
    }
    
    // For warehouse mode: show full popup with weight, rate, vehicle options
    const stockFunc = getWarehouseStock;
    const availableStock = stockFunc(name);
    const existingCartWeight = (cart || []).filter(i => i.itemName === name && !i.vehicleNumber).reduce((s, i) => s + (parseFloat(i.weight) || 0), 0);
    const maxWeight = Math.max(0, availableStock - existingCartWeight);
    
    setPosPopupItem({ itemName: name, selectedItem: item });
    setPosPopupForm({
      weight: maxWeight > 0 ? String(maxWeight) : '', // Auto-fill with available stock
      ratePerKg: price > 0 ? String(price) : '', 
      vehicleOption: 'combine',
      numVehicles: 1, 
      vehicles: [{ vehicleNumber: '', loadedWeight: '', rentPerVehicle: '' }], 
    rentPayer: 'owner'
  });
  setShowPOSItemPopup(true);
  };

  const setPosPopupNumVehicles = (n) => {
    const parsed = parseInt(String(n).replace(/\D/g, ''), 10);
    const num = Math.min(POPUP_MAX_VEHICLES, Math.max(1, isNaN(parsed) ? 1 : parsed));
    setPosPopupForm(prev => {
      const totalWeight = parseFloat(prev.weight) || 0;
      const currentNum = prev.vehicles.length;
      const v = [...prev.vehicles];
      
      if (num > currentNum) {
        // Adding vehicles - distribute weight evenly
        const weightPerVehicle = totalWeight > 0 && num > 0 ? totalWeight / num : 0;
        while (v.length < num) {
          v.push({ 
            vehicleNumber: '', 
            loadedWeight: totalWeight > 0 ? String(Math.floor(weightPerVehicle * 1000) / 1000) : '', 
            rentPerVehicle: '' 
          });
        }
        // Recalculate to ensure sum equals total
        if (totalWeight > 0 && v.length > 0) {
          const distributed = v.slice(0, -1).reduce((sum, veh) => sum + (parseFloat(veh.loadedWeight) || 0), 0);
          v[v.length - 1].loadedWeight = String((totalWeight - distributed).toFixed(3));
        }
      } else {
        // Removing vehicles - redistribute weight
        const removed = v.slice(num);
        const removedWeight = removed.reduce((sum, veh) => sum + (parseFloat(veh.loadedWeight) || 0), 0);
        const remaining = v.slice(0, num);
        if (remaining.length > 0 && removedWeight > 0) {
          const weightPerVehicle = removedWeight / remaining.length;
          remaining.forEach((veh, i) => {
            const current = parseFloat(veh.loadedWeight) || 0;
            veh.loadedWeight = String((current + weightPerVehicle).toFixed(3));
          });
          // Adjust last one for precision
          const distributed = remaining.slice(0, -1).reduce((sum, veh) => sum + (parseFloat(veh.loadedWeight) || 0), 0);
          const lastWeight = totalWeight - distributed;
          remaining[remaining.length - 1].loadedWeight = String(lastWeight.toFixed(3));
        }
        return { ...prev, numVehicles: num, vehicles: remaining };
      }
      
      return { ...prev, numVehicles: num, vehicles: v.slice(0, num) };
    });
  };

  const setFormDataNumVehicles = (n) => {
    const parsed = parseInt(String(n).replace(/\D/g, ''), 10);
    const num = Math.min(POPUP_MAX_VEHICLES, Math.max(1, isNaN(parsed) ? 1 : parsed));
    setFormData(prev => {
      const v = [...prev.vehicles];
      while (v.length < num) v.push({ vehicleNumber: '', rentPerVehicle: '' });
      return { ...prev, numVehicles: num, vehicles: v.slice(0, num) };
    });
  };

  const sanitizeNumeric = (val) => {
    const s = String(val).replace(/[^\d.]/g, '');
    const parts = s.split('.');
    if (parts.length > 2) return parts[0] + '.' + parts.slice(1).join('');
    return s;
  };

  const clampWeightOnBlur = (val, max) => {
    const n = parseFloat(sanitizeNumeric(val));
    if (Number.isNaN(n) || n <= 0) return '';
    if (max <= 0) return '';
    const clamped = Math.max(POPUP_WEIGHT_MIN, Math.min(max, n));
    return String(Number(clamped.toFixed(3)));
  };

  const clampRateOnBlur = (val) => {
    const n = parseFloat(sanitizeNumeric(val));
    if (Number.isNaN(n) || n <= 0) return '';
    return String(Math.max(POPUP_RATE_MIN, n));
  };

  const sanitizeLoadedWeight = (val) => {
    const s = sanitizeNumeric(val);
    const n = parseFloat(s);
    if (Number.isNaN(n) || n < 0) return '';
    return s;
  };

  const sanitizeRent = (val) => {
    const s = sanitizeNumeric(val);
    const n = parseFloat(s);
    if (Number.isNaN(n) || n < 0) return '';
    return String(Math.max(0, n));
  };

  const addToCartFromPopup = () => {
    if (!posPopupItem?.itemName) return;
    const weight = parseFloat(posPopupForm.weight);
    const rate = parseFloat(posPopupForm.ratePerKg) || 0;
    
    // Business Rule 1: Weight validation
    if (!weight || weight < POPUP_WEIGHT_MIN) {
      confirmDialog.confirmAction({ title: 'Weight Required', message: `Enter a valid weight (min ${POPUP_WEIGHT_MIN} kg).`, type: 'warning', confirmText: 'OK', onConfirm: () => {} });
      return;
    }
    
    // Business Rule 2: Rate validation
    if (rate < POPUP_RATE_MIN) {
      confirmDialog.confirmAction({ title: 'Rate Required', message: `Enter a valid rate per kg (min ${POPUP_RATE_MIN}).`, type: 'warning', confirmText: 'OK', onConfirm: () => {} });
      return;
    }
    
    // Business Rule 3: Stock validation (use correct stock function based on sale mode)
    const stockFunc = saleMode === 'warehouse' ? getWarehouseStock : getTotalStock;
    const availableStock = stockFunc(posPopupItem.itemName);
    const existingCartWeight = (cart || []).filter(i => 
      i.itemName === posPopupItem.itemName && 
      (saleMode === 'warehouse' ? !i.vehicleNumber : (posPopupForm.vehicleOption === 'separate' ? i.vehicleNumber : true))
    ).reduce((s, i) => s + (parseFloat(i.weight) || 0), 0);
    const maxWeight = Math.max(0, availableStock - existingCartWeight);
    
    if (maxWeight <= 0) {
      confirmDialog.confirmAction({ 
        title: 'No Stock', 
        message: `No available ${saleMode === 'warehouse' ? 'warehouse' : ''} stock for this item.`, 
        type: 'error', 
        confirmText: 'OK', 
        onConfirm: () => {} 
      });
      return;
    }
    
    if (weight > maxWeight) {
      confirmDialog.confirmAction({ 
        title: 'Insufficient Stock', 
        message: `Max ${maxWeight.toFixed(3)} kg available (${saleMode === 'warehouse' ? 'warehouse' : 'total'} stock: ${availableStock.toFixed(3)} kg, already in cart: ${existingCartWeight.toFixed(3)} kg).`, 
        type: 'error', 
        confirmText: 'OK', 
        onConfirm: () => {} 
      });
      return;
    }
    // Business Rule 4: Add to cart based on vehicle option
    if (posPopupForm.vehicleOption === 'combine') {
      // Combine: single cart item without vehicle number
      setCart(prev => [...prev, {
        id: Date.now(), itemName: posPopupItem.itemName, weight, unitPrice: rate,
        subtotal: Math.round(weight * rate * 100) / 100, selectedItem: posPopupItem.selectedItem,
        vehicleNumber: null, vehicleOption: 'combine'
      }]);
      setSuccessMessage(`${posPopupItem.itemName} (${weight} kg) added to cart!`);
      setTimeout(() => setSuccessMessage(''), 3000);
    } else {
      // Business Rule 5: Separate vehicle validation
      const { vehicles, rentPayer } = posPopupForm;
      let totalLoaded = 0;
      const vehicleErrors = [];
      
      for (let i = 0; i < vehicles.length; i++) {
        const v = vehicles[i];
        const w = parseFloat(v.loadedWeight) || 0;
        const rent = parseFloat(v.rentPerVehicle) || 0;
        const vNum = (v.vehicleNumber || '').trim();
        
        // Validate vehicle number
        if (!vNum) {
          vehicleErrors.push(`Vehicle ${i + 1}: Vehicle number is required`);
        }
        
        // Validate loaded weight
        if (w <= 0) {
          vehicleErrors.push(`Vehicle ${i + 1}: Loaded weight must be > 0 kg`);
        } else if (w > weight) {
          vehicleErrors.push(`Vehicle ${i + 1}: Loaded weight (${w} kg) cannot exceed total weight (${weight} kg)`);
        }
        
        // Validate rent
        if (rent < 0) {
          vehicleErrors.push(`Vehicle ${i + 1}: Rent must be ≥ 0`);
        }
        
        totalLoaded += w;
      }
      
      if (vehicleErrors.length > 0) {
        confirmDialog.confirmAction({ 
          title: 'Vehicle Details Invalid', 
          message: vehicleErrors.join('\n'), 
          type: 'warning', 
          confirmText: 'OK', 
          onConfirm: () => {} 
        });
        return;
      }
      
      // Business Rule 6: Sum of loaded weights must equal total weight
      if (Math.abs(totalLoaded - weight) > POPUP_SUM_TOLERANCE) {
        confirmDialog.confirmAction({ 
          title: 'Weight Mismatch', 
          message: `Sum of loaded weights (${totalLoaded.toFixed(3)} kg) must equal total weight (${weight.toFixed(3)} kg). Difference: ${Math.abs(totalLoaded - weight).toFixed(3)} kg.`, 
          type: 'warning', 
          confirmText: 'OK', 
          onConfirm: () => {} 
        });
        return;
      }
      // Create separate cart items for each vehicle
      const newItems = vehicles.map((v, i) => {
        const w = parseFloat(v.loadedWeight) || 0;
        const rent = Math.max(0, parseFloat(v.rentPerVehicle) || 0);
        return {
          id: Date.now() + i, itemName: posPopupItem.itemName, weight: w, unitPrice: rate,
          subtotal: Math.round(w * rate * 100) / 100, selectedItem: posPopupItem.selectedItem,
          vehicleNumber: (v.vehicleNumber || '').trim(), vehicleOption: 'separate', vehicleRent: rent, rentPayer
        };
      });
      setCart(prev => [...prev, ...newItems]);
      setSuccessMessage(`${posPopupItem.itemName} (${vehicles.length} vehicle(s), ${weight} kg total) added to cart!`);
      setTimeout(() => setSuccessMessage(''), 3000);
    }
    setShowPOSItemPopup(false);
    setPosPopupItem(null);
  };

  const removeFromCart = (id) => setCart(prev => prev.filter(i => i.id !== id));

  // Edit cart item
  const handleEditCartItem = (item) => {
    setEditingCartItem(item);
    setEditCartForm({
      weight: String(item.weight || ''),
      unitPrice: String(item.unitPrice || ''),
      vehicleNumber: item.vehicleNumber || '',
      vehicleRent: String(item.vehicleRent || '')
    });
  };

  const handleSaveCartItem = () => {
    if (!editingCartItem) return;

    const weight = parseFloat(editCartForm.weight) || 0;
    const unitPrice = parseFloat(editCartForm.unitPrice) || 0;
    const vehicleRent = parseFloat(editCartForm.vehicleRent) || 0;

    // Validation
    if (weight <= 0) {
      confirmDialog.confirmAction({
        title: 'Invalid Weight',
        message: 'Weight must be greater than 0.',
        type: 'warning',
        confirmText: 'OK',
        onConfirm: () => {}
      });
      return;
    }

    if (unitPrice <= 0) {
      confirmDialog.confirmAction({
        title: 'Invalid Price',
        message: 'Unit price must be greater than 0.',
        type: 'warning',
        confirmText: 'OK',
        onConfirm: () => {}
      });
      return;
    }

    if (vehicleRent < 0) {
      confirmDialog.confirmAction({
        title: 'Invalid Rent',
        message: 'Vehicle rent cannot be negative.',
        type: 'warning',
        confirmText: 'OK',
        onConfirm: () => {}
      });
      return;
    }

    // Check stock availability if weight increased
    const originalWeight = parseFloat(editingCartItem.weight) || 0;
    if (weight > originalWeight) {
      const weightIncrease = weight - originalWeight;
      const itemName = editingCartItem.itemName;
      const vehicleNumber = editCartForm.vehicleNumber.trim() || null;

      let availableStock = 0;
      if (vehicleNumber) {
        // Check truck stock
        availableStock = getStockByVehicle(itemName, vehicleNumber);
        // Subtract other cart items for same vehicle
        const otherCartItems = cart.filter(c => 
          c.id !== editingCartItem.id && 
          c.itemName === itemName && 
          (c.vehicleNumber || '').trim().toLowerCase() === vehicleNumber.toLowerCase()
        );
        const otherCartWeight = otherCartItems.reduce((s, i) => s + (parseFloat(i.weight) || 0), 0);
        availableStock = Math.max(0, availableStock - otherCartWeight);
      } else {
        // Check warehouse stock
        availableStock = getWarehouseStock(itemName);
        // Subtract other cart items (warehouse items)
        const otherCartItems = cart.filter(c => 
          c.id !== editingCartItem.id && 
          c.itemName === itemName && 
          !c.vehicleNumber
        );
        const otherCartWeight = otherCartItems.reduce((s, i) => s + (parseFloat(i.weight) || 0), 0);
        availableStock = Math.max(0, availableStock - otherCartWeight);
      }

      if (weightIncrease > availableStock) {
        confirmDialog.confirmAction({
          title: 'Insufficient Stock',
          message: `Available stock: ${availableStock.toFixed(2)} kg. Cannot increase weight by ${weightIncrease.toFixed(2)} kg.`,
          type: 'error',
          confirmText: 'OK',
          onConfirm: () => {}
        });
        return;
      }
    }

    // Update cart item
    const updatedItem = {
      ...editingCartItem,
      weight: weight,
      unitPrice: unitPrice,
      subtotal: Math.round(weight * unitPrice * 100) / 100,
      vehicleNumber: editCartForm.vehicleNumber.trim() || null,
      vehicleRent: vehicleRent > 0 ? vehicleRent : null
    };

    setCart(prev => prev.map(item => item.id === editingCartItem.id ? updatedItem : item));
    setEditingCartItem(null);
    setEditCartForm({ weight: '', unitPrice: '', vehicleNumber: '', vehicleRent: '' });
    setSuccessMessage(`Cart item updated successfully!`);
    setTimeout(() => setSuccessMessage(''), 2000);
  };

  const handleCancelEditCartItem = () => {
    setEditingCartItem(null);
    setEditCartForm({ weight: '', unitPrice: '', vehicleNumber: '', vehicleRent: '' });
  };

  const handleAddTruckItemToCart = () => {
    if (!posPopupItem || !selectedTruckVehicle || !saleRateInput || parseFloat(saleRateInput) <= 0) {
      confirmDialog.confirmAction({ 
        title: 'Invalid Input', 
        message: 'Select a vehicle and enter a valid sale rate (greater than 0).', 
        type: 'warning', 
        confirmText: 'OK', 
        onConfirm: () => {} 
      });
      return;
    }
    const rate = parseFloat(saleRateInput);
    const itemName = posPopupItem.itemName;
    const stock = selectedTruckVehicle.stock || 0;
    const vehicleNumber = selectedTruckVehicle.vehicleNumber;
    const originalRent = selectedTruckVehicle.originalRent || 0;
    
    if (stock <= 0) {
      confirmDialog.confirmAction({ title: 'No Stock', message: 'No available truck stock for this item on selected vehicle.', type: 'error', confirmText: 'OK', onConfirm: () => {} });
      return;
    }
    
    // Check if stock is available for this vehicle
    const availableStock = getStockByVehicle(itemName, vehicleNumber);
    const inCartWeight = (cart || []).filter(i => i.itemName === itemName && i.vehicleNumber === vehicleNumber).reduce((s, i) => s + (parseFloat(i.weight) || 0), 0);
    const maxAvailable = Math.max(0, availableStock - inCartWeight);
    
    if (stock > maxAvailable) {
      confirmDialog.confirmAction({ 
        title: 'Insufficient Stock', 
        message: `Available stock on ${vehicleNumber}: ${maxAvailable.toFixed(2)} kg.`, 
        type: 'error', 
        confirmText: 'OK', 
        onConfirm: () => {} 
      });
      return;
    }
    
    // Add to cart with vehicle number (rent will be set in payment form)
    const selectedItem = (items || []).find(it => {
      const itName = (it.itemName || it.name || '').trim();
      return itName.toLowerCase() === (itemName || '').trim().toLowerCase();
    });
    
    const newCartItem = {
      id: Date.now(),
      itemName: itemName,
      weight: stock,
      unitPrice: rate,
      subtotal: Math.round(stock * rate * 100) / 100,
      selectedItem: selectedItem || posPopupItem.selectedItem || null,
      vehicleNumber: vehicleNumber,
      vehicleRent: originalRent, // Store original rent, can be modified in payment form
      originalRent: originalRent, // Keep original for reference
      rentPayer: 'owner',
      vehicleOption: 'combine'
    };
    
    setCart(prev => [...prev, newCartItem]);
    setSuccessMessage(`${itemName} (${stock.toFixed(2)} kg) from ${vehicleNumber} added to cart at ${formatCurrency(rate)}/kg`);
    setTimeout(() => setSuccessMessage(''), 3000);
    setShowTruckVehicleModal(false);
    setShowSaleRateModal(false);
    setPosPopupItem(null);
    setSelectedTruckVehicle(null);
    setTruckVehicleOptions([]);
    setTruckVehicleRent('');
    setSaleRateInput('');
  };

  const handleAddTruckToCart = () => {
    if (!selectedTruckForSale || !saleRateInput || parseFloat(saleRateInput) <= 0) {
      confirmDialog.confirmAction({ title: 'Invalid Sale Rate', message: 'Enter a valid sale rate (greater than 0).', type: 'warning', confirmText: 'OK', onConfirm: () => {} });
      return;
    }
    const rate = parseFloat(saleRateInput);
    const stockErrors = [];
    (selectedTruckForSale.items || []).forEach(item => {
      const available = getStockByVehicle(item.itemName, selectedTruckForSale.vehicleNumber);
      const w = parseFloat(item.weight) || 0;
      const inCart = (cart || []).filter(c => c.itemName === item.itemName && (c.vehicleNumber || '').trim().toLowerCase() === (selectedTruckForSale.vehicleNumber || '').trim().toLowerCase()).reduce((s, c) => s + (parseFloat(c.weight) || 0), 0);
      if (w > Math.max(0, available - inCart)) {
        stockErrors.push(`${item.itemName}: ${w} kg exceeds available ${Math.max(0, available - inCart)} kg`);
      }
    });
    if (stockErrors.length > 0) {
      confirmDialog.confirmAction({ title: 'Stock Validation Failed', message: `Cannot add truck.\n\n${stockErrors.join('\n')}\n\nCheck inventory or cart.`, type: 'error', confirmText: 'OK', onConfirm: () => {} });
      return;
    }
    const newItems = (selectedTruckForSale.items || []).map((item, i) => {
      const w = parseFloat(item.weight) || 0;
      const selectedItem = (items || []).find(it => (it.itemName || it.name || '').trim().toLowerCase() === (item.itemName || '').trim().toLowerCase());
      return {
        id: Date.now() + i,
        itemName: item.itemName,
        weight: w,
        unitPrice: rate,
        subtotal: Math.round(w * rate * 100) / 100,
        selectedItem: selectedItem || item.selectedItem || null,
        vehicleNumber: selectedTruckForSale.vehicleNumber,
        vehicleRent: 0,
        rentPayer: formData.rentPayer || 'owner'
      };
    });
    setCart(prev => [...prev, ...newItems]);
    setSuccessMessage(`Added ${(selectedTruckForSale.items || []).length} item(s) from ${selectedTruckForSale.vehicleNumber} at ${formatCurrency(rate)}/kg`);
    setTimeout(() => setSuccessMessage(''), 3000);
    setShowSaleRateModal(false);
    setSelectedTruckForSale(null);
    setSaleRateInput('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!cart.length) {
      confirmDialog.confirmAction({ title: 'Empty Cart', message: 'Add at least one item.', type: 'warning', confirmText: 'OK', onConfirm: () => {} });
      return;
    }
    if (!formData.customerId) {
      confirmDialog.confirmAction({ title: 'Customer Required', message: 'Select a customer.', type: 'warning', confirmText: 'OK', onConfirm: () => {} });
      return;
    }
    // Check if vehicle info is needed (for warehouse mode items without vehicle - optional)
    if (saleMode === 'warehouse') {
      const itemsNeedingVehicle = (cart || []).filter(item => !item.vehicleNumber || !(item.vehicleNumber || '').trim());
      if (itemsNeedingVehicle.length > 0 && !formData.vehicleNumber) {
        confirmDialog.confirmAction({
          title: 'Vehicle Information (Optional)',
          message: `${itemsNeedingVehicle.length} item(s) in cart do not have vehicle information. Would you like to add vehicle details (optional) before completing the sale?`,
          type: 'info',
          confirmText: 'Add Vehicle Info',
          cancelText: 'Continue Without',
          onConfirm: () => setShowVehicleInfoModal(true),
          onCancel: () => {
            // Continue with sale - vehicle info is optional in warehouse mode
            handleProcessSale();
          }
        });
        return;
      }
    }
    const itemsPaymentType = formData.itemsPaymentType || formData.paymentType;
    if (itemsPaymentType === 'credit' && !formData.itemsPaymentAccountId && !formData.bank_account_id) {
      confirmDialog.confirmAction({ title: 'Bank Account Required', message: 'Set payment in Payment Options.', type: 'warning', confirmText: 'OK', onConfirm: () => {} });
      return;
    }
    handleProcessSale();
  };

  // Print sale bill function
  const printSaleBill = async (saleData) => {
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
    
    // Build items table rows
    const itemsRows = (saleData.items || []).map(item => `
      <tr>
        <td style="border: 1px solid #ddd; padding: 12px;">${item.itemName || 'N/A'}</td>
        <td style="border: 1px solid #ddd; padding: 12px;">${item.weight || 0} kg</td>
        <td style="border: 1px solid #ddd; padding: 12px;">${formatCurrency(item.unitPrice || 0)}</td>
        <td style="border: 1px solid #ddd; padding: 12px; font-weight: bold;">${formatCurrency(item.subtotal || 0)}</td>
        ${item.vehicleNumber ? `<td style="border: 1px solid #ddd; padding: 12px;">${item.vehicleNumber}</td>` : '<td style="border: 1px solid #ddd; padding: 12px;">-</td>'}
      </tr>
    `).join('');
    
    // Build vehicles/trucks section
    let vehiclesSection = '';
    if (saleData.trucks && saleData.trucks.length > 0) {
      vehiclesSection = `
        <div style="margin-top: 20px; margin-bottom: 20px;">
          <h3 style="margin: 0 0 10px 0; color: #333;">Vehicle/Truck Details</h3>
          <table style="width: 100%; border-collapse: collapse;">
            <thead>
              <tr style="background-color: #f8f9fa;">
                <th style="border: 1px solid #ddd; padding: 8px; text-align: left;">Vehicle Number</th>
                <th style="border: 1px solid #ddd; padding: 8px; text-align: left;">Weight</th>
                <th style="border: 1px solid #ddd; padding: 8px; text-align: left;">Rent</th>
                ${saleData.trucks.some(t => t.driverName) ? '<th style="border: 1px solid #ddd; padding: 8px; text-align: left;">Driver</th>' : ''}
              </tr>
            </thead>
            <tbody>
              ${saleData.trucks.map(truck => `
                <tr>
                  <td style="border: 1px solid #ddd; padding: 8px;">${truck.vehicleNumber || 'N/A'}</td>
                  <td style="border: 1px solid #ddd; padding: 8px;">${parseFloat(truck.weight || 0).toFixed(2)} kg</td>
                  <td style="border: 1px solid #ddd; padding: 8px;">${formatCurrency(parseFloat(truck.vehicleRent || 0))}</td>
                  ${saleData.trucks.some(t => t.driverName) ? `<td style="border: 1px solid #ddd; padding: 8px;">${truck.driverName || '-'}${truck.driverPhone ? ` (${truck.driverPhone})` : ''}</td>` : ''}
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `;
    } else if (saleData.items && saleData.items.some(item => item.vehicleNumber)) {
      // Single vehicle from items
      const vehicleItem = saleData.items.find(item => item.vehicleNumber);
      if (vehicleItem) {
        vehiclesSection = `
          <div style="margin-top: 20px; margin-bottom: 20px;">
            <h3 style="margin: 0 0 10px 0; color: #333;">Vehicle Details</h3>
            <p style="margin: 5px 0;"><strong>Vehicle:</strong> ${vehicleItem.vehicleNumber}</p>
            ${vehicleItem.vehicleRent > 0 ? `<p style="margin: 5px 0;"><strong>Vehicle Rent:</strong> ${formatCurrency(vehicleItem.vehicleRent)}</p>` : ''}
          </div>
        `;
      }
    }
    
    // Build payment information section
    let paymentSection = '';
    if (saleData.paymentType === 'immediate' || saleData.paymentType === 'cash') {
      paymentSection = `
        <div style="margin-top: 20px; padding: 15px; background-color: #f8f9fa; border-radius: 5px;">
          <h3 style="margin: 0 0 10px 0; color: #333;">Payment Information</h3>
          <p style="margin: 5px 0;"><strong>Payment Type:</strong> Cash Payment</p>
          ${saleData.paymentAmount > 0 ? `<p style="margin: 5px 0;"><strong>Amount Received:</strong> <span style="color: #28a745; font-weight: bold;">${formatCurrency(saleData.paymentAmount)}</span></p>` : ''}
          ${saleData.balance > 0 ? `<p style="margin: 5px 0;"><strong>Balance:</strong> <span style="color: #dc3545; font-weight: bold;">${formatCurrency(saleData.balance)}</span></p>` : ''}
          ${saleData.balance === 0 ? `<p style="margin: 5px 0; color: #28a745; font-weight: bold;">✓ Fully Paid</p>` : ''}
        </div>
      `;
    } else {
      paymentSection = `
        <div style="margin-top: 20px; padding: 15px; background-color: #fff3cd; border-radius: 5px;">
          <h3 style="margin: 0 0 10px 0; color: #333;">Payment Information</h3>
          <p style="margin: 5px 0;"><strong>Payment Type:</strong> Credit Sale</p>
          <p style="margin: 5px 0;"><strong>Amount Owed:</strong> <span style="color: #dc3545; font-weight: bold;">${formatCurrency(saleData.totalAmount)}</span></p>
        </div>
      `;
    }
    
    // Build rent payment section
    let rentPaymentSection = '';
    if (saleData.vehicleRent > 0) {
      rentPaymentSection = `
        <div style="margin-top: 15px; padding: 15px; background-color: #fff3cd; border-radius: 5px;">
          <h3 style="margin: 0 0 10px 0; color: #333;">Rent Information</h3>
          <p style="margin: 5px 0;"><strong>Total Rent:</strong> ${formatCurrency(saleData.vehicleRent)}</p>
          <p style="margin: 5px 0;"><strong>Rent:</strong> ${saleData.rentPayer === 'owner' ? 'You' : saleData.rentPayer === 'customer' ? 'Customer' : saleData.rentPayer === 'supplier' ? 'Supplier' : saleData.rentPayer === 'pay_from_customer' ? 'Pay from customer account' : saleData.rentPayer === 'pay_from_supplier' ? 'Pay from supplier account' : (saleData.rentPayer || 'N/A')}</p>
          ${saleData.rentPaymentType === 'pay_now' && saleData.rentPaymentAmount > 0 ? `<p style="margin: 5px 0;"><strong>Rent Paid:</strong> <span style="color: #28a745; font-weight: bold;">${formatCurrency(saleData.rentPaymentAmount)}</span></p>` : ''}
          ${saleData.rentPaymentType === 'credit' ? `<p style="margin: 5px 0; color: #856404;">Rent will be paid later (Credit)</p>` : ''}
          ${saleData.truckRentPayAmount > 0 ? `<p style="margin: 5px 0;"><strong>Additional Rent Paid:</strong> <span style="color: #28a745; font-weight: bold;">${formatCurrency(saleData.truckRentPayAmount)}</span></p>` : ''}
        </div>
      `;
    }
    
    const billContent = `
      <div style="font-family: Arial, sans-serif; max-width: 800px; margin: 0 auto; padding: 20px;">
        ${companyHeaderHtml}
        <div style="text-align: center; border-bottom: 2px solid #333; padding-bottom: 20px; margin-bottom: 30px;">
          <h1 style="font-size: 28px; margin: 0; color: #333;">SALE BILL</h1>
          <p style="margin: 5px 0; color: #666;">Bill #${saleData.id}</p>
          <p style="margin: 5px 0; color: #666;">Date: ${new Date(saleData.date).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}</p>
        </div>
        
        <div style="display: flex; justify-content: space-between; margin-bottom: 30px;">
          <div style="flex: 1;">
            <h3 style="margin: 0 0 10px 0; color: #333;">Customer Information</h3>
            <p style="margin: 5px 0;"><strong>Name:</strong> ${saleData.customerName}</p>
            ${saleData.customerPhone ? `<p style="margin: 5px 0;"><strong>Phone:</strong> ${saleData.customerPhone}</p>` : ''}
            ${saleData.customerAddress ? `<p style="margin: 5px 0;"><strong>Address:</strong> ${saleData.customerAddress}</p>` : ''}
            ${saleData.shippingAddress ? `<p style="margin: 5px 0;"><strong>Shipping Address:</strong> ${saleData.shippingAddress}</p>` : ''}
          </div>
        </div>
        
        <table style="width: 100%; border-collapse: collapse; margin-bottom: 30px;">
          <thead>
            <tr style="background-color: #f8f9fa;">
              <th style="border: 1px solid #ddd; padding: 12px; text-align: left;">Item</th>
              <th style="border: 1px solid #ddd; padding: 12px; text-align: left;">Weight</th>
              <th style="border: 1px solid #ddd; padding: 12px; text-align: left;">Unit Price</th>
              <th style="border: 1px solid #ddd; padding: 12px; text-align: left;">Total</th>
              <th style="border: 1px solid #ddd; padding: 12px; text-align: left;">Vehicle</th>
            </tr>
          </thead>
          <tbody>
            ${itemsRows || '<tr><td colspan="5" style="border: 1px solid #ddd; padding: 12px; text-align: center;">No items</td></tr>'}
          </tbody>
        </table>
        
        ${vehiclesSection}
        
        <div style="text-align: right; font-size: 18px; font-weight: bold; margin-top: 30px; padding-top: 20px; border-top: 2px solid #333;">
          <p style="margin: 5px 0;">Items Total: ${formatCurrency(saleData.itemsTotal || 0)}</p>
          ${saleData.vehicleRent > 0 ? `<p style="margin: 5px 0;">Vehicle Rent: ${formatCurrency(saleData.vehicleRent)}</p>` : ''}
          <p style="margin: 10px 0 0 0; font-size: 20px; color: #333;">Total Amount: ${formatCurrency(saleData.totalAmount || 0)}</p>
        </div>
        
        ${paymentSection}
        ${rentPaymentSection}
        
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
    
    await printData(`Sale Bill #${saleData.id}`, billContent, companyDetails);
  };

  // Helper function to reverse sale effects (for editing)
  const reverseSaleEffects = async (oldSale) => {
    try {
      if (!oldSale || !oldSale.id) return;
      
      // Reverse customer balance - subtract what was added
      if (oldSale.customerId && window.electronAPI?.updateAccountBalance) {
        const itemsTotal = (parseFloat(oldSale.weight || oldSale.quantity || 0) * parseFloat(oldSale.unitPrice || oldSale.unit_price || 0));
        const itemsPaymentAmount = parseFloat(oldSale.paymentAmount || oldSale.payment_amount || 0);
        const itemsCreditAmount = itemsTotal - itemsPaymentAmount;
        
        // Reverse items credit (subtract from customer balance)
        if (itemsCreditAmount > 0) {
          await window.electronAPI.updateAccountBalance('customer', oldSale.customerId, itemsCreditAmount, 'subtract');
          console.log(`🔄 Reversed items credit: -${itemsCreditAmount} from customer ${oldSale.customerId}`);
        }
        
        // Reverse rent "pay from customer account" (we had added to customer; subtract back)
        const payFromCustAmt = parseFloat(oldSale.rentPaymentAmount || oldSale.rent_payment_amount) || 0;
        const payFromCustReversal = payFromCustAmt > 0 ? payFromCustAmt : (parseFloat(oldSale.vehicleRent || oldSale.vehicle_rent) || 0);
        if (oldSale.rentPayer === 'pay_from_customer' && payFromCustReversal > 0) {
          await window.electronAPI.updateAccountBalance('customer', oldSale.customerId, payFromCustReversal, 'subtract');
          console.log(`🔄 Reversed pay-from-customer rent: -${payFromCustReversal} from customer ${oldSale.customerId}`);
        }
      }
      
      // Stock is calculated dynamically from purchases/sales, so updating the sale record will automatically update stock
      console.log(`🔄 Reversed customer balance effects for sale #${oldSale.id}`);
    } catch (error) {
      console.error('Error reversing sale effects:', error);
      throw error;
    }
  };

  // Helper function to apply sale effects (for editing - after reversing old sale)
  const applySaleEffects = async (newSaleData) => {
    try {
      if (!newSaleData) return;
      
      // Apply customer balance - add what should be added
      if (newSaleData.customerId && window.electronAPI?.updateAccountBalance) {
        const itemsTotal = (parseFloat(newSaleData.weight || newSaleData.quantity || 0) * parseFloat(newSaleData.unitPrice || newSaleData.unit_price || 0));
        const itemsPaymentAmount = parseFloat(newSaleData.paymentAmount || newSaleData.payment_amount || 0);
        const itemsCreditAmount = itemsTotal - itemsPaymentAmount;
        
        // Apply items credit (add to customer balance)
        if (itemsCreditAmount > 0) {
          await window.electronAPI.updateAccountBalance('customer', newSaleData.customerId, itemsCreditAmount, 'add');
          console.log(`✅ Applied items credit: +${itemsCreditAmount} to customer ${newSaleData.customerId}`);
        }
        
        // Apply rent "pay from customer account" (add to customer – they owe us)
        const payFromCustApplyAmt = parseFloat(newSaleData.rentPaymentAmount || newSaleData.rent_payment_amount) || 0;
        const payFromCustApply = payFromCustApplyAmt > 0 ? payFromCustApplyAmt : (parseFloat(newSaleData.vehicleRent || newSaleData.vehicle_rent) || 0);
        if (newSaleData.rentPayer === 'pay_from_customer' && payFromCustApply > 0) {
          await window.electronAPI.updateAccountBalance('customer', newSaleData.customerId, payFromCustApply, 'add');
          console.log(`✅ Applied pay-from-customer rent: +${payFromCustApply} to customer ${newSaleData.customerId}`);
        }
      }
      
      // Stock is calculated dynamically, so updating the sale record will automatically update stock
      console.log(`✅ Applied customer balance effects for sale #${newSaleData.id || 'NEW'}`);
    } catch (error) {
      console.error('Error applying sale effects:', error);
      throw error;
    }
  };

  const handleProcessSale = () => {
    // Check if rent was paid at purchase time for vehicles in cart
    const checkRentPaidAtPurchase = () => {
      // Get all vehicle numbers from cart
      const cartVehicleNumbers = new Set();
      cart.forEach(item => {
        if (item.vehicleNumber && (item.vehicleNumber || '').trim()) {
          cartVehicleNumbers.add((item.vehicleNumber || '').trim().toLowerCase());
        }
      });
      
      // Also check form-level vehicle
      if (formData.vehicleNumber && (formData.vehicleNumber || '').trim()) {
        cartVehicleNumbers.add((formData.vehicleNumber || '').trim().toLowerCase());
      }
      
      if (cartVehicleNumbers.size === 0) return false;
      
      // Check purchases to see if rent was paid at purchase time
      for (const purchase of (purchases || [])) {
        // Check if this purchase has rent paid by business owner
        const rentPayer = purchase.rentPayer || purchase.rent_payer;
        const rentPaymentType = purchase.rentPaymentType || purchase.rent_payment_type;
        
        // If business owner paid rent at purchase (immediate payment), rent was already paid
        if (rentPayer === 'owner' && rentPaymentType === 'immediate') {
          // Check if this purchase has trucks matching our cart vehicles
          if (purchase.trucks && Array.isArray(purchase.trucks)) {
            for (const truck of purchase.trucks) {
              const vNum = (truck.vehicleNumber || '').trim().toLowerCase();
              if (cartVehicleNumbers.has(vNum)) {
                return true; // Rent was paid at purchase for this vehicle
              }
            }
          }
        }
      }
      
      return false; // Rent was not paid at purchase
    };
    
    const rentPaidAtPurchase = checkRentPaidAtPurchase();
    const currentRentPayer = formData.rentPayer || cart.find(item => item.rentPayer)?.rentPayer || 'owner';
    const hasTruckSale = (cart || []).some(i => (i.vehicleNumber || '').toString().trim());
    
    // Determine default truckRentOption:
    // - If rent was paid at purchase, default to 'already_paid'
    // - If rent was NOT paid at purchase AND business is paying rent, default to 'pay_more' (rent needs to be paid)
    // - Otherwise, default to 'already_paid' (for cases where customer/supplier pays rent)
    const defaultTruckRentOption = (hasTruckSale && currentRentPayer === 'owner' && !rentPaidAtPurchase) 
      ? 'pay_more' 
      : 'already_paid';
    
    // Open payment summary modal instead of directly processing
    setSummaryFormData({
      receivingAccountId: formData.itemsPaymentAccountId || formData.bank_account_id || '',
      rentPaymentAccountId: '', rentAmount: 0, receiveType: 'credit', rentPayType: 'credit',
      truckRentOption: defaultTruckRentOption, truckRentAmount: 0, truckRentPaymentAccountId: '',
      rentPayer: currentRentPayer,
      shippingAddress: ''
    });
    setShowPaymentSummaryModal(true);
  };

  const handleConfirmPayment = async () => {
    // Calculate totals
    const itemsTotal = cart.reduce((s, i) => s + (i.subtotal || 0), 0);
    const vehicleRent = (cart.reduce((s, i) => s + (parseFloat(i.vehicleRent) || 0), 0)) + (formData.vehicles.reduce((s, v) => s + (parseFloat(v.rentPerVehicle) || 0), 0));
    
    // BUSINESS RULE 1: Validate receiving account selection
    if (summaryFormData.receiveType === 'receive_now' && !summaryFormData.receivingAccountId) {
      confirmDialog.confirmAction({ 
        title: 'Receiving Account Required', 
        message: 'Select a receiving account for the sale.', 
        type: 'warning', 
        confirmText: 'OK', 
        onConfirm: () => {} 
      });
      return;
    }
    
    // BUSINESS RULE 2: Validate receive amount
    if (summaryFormData.receiveType === 'receive_now') {
      const receiveAmount = parseFloat(summaryFormData.receiveAmount) || itemsTotal;
      
      if (receiveAmount < 0) {
        confirmDialog.confirmAction({ 
          title: 'Invalid Receive Amount', 
          message: 'Receive amount cannot be negative.', 
          type: 'error', 
          confirmText: 'OK', 
          onConfirm: () => {} 
        });
        return;
      }
      
      if (receiveAmount > itemsTotal) {
        confirmDialog.confirmAction({ 
          title: 'Invalid Receive Amount', 
          message: `Receive amount (${formatCurrency(receiveAmount)}) cannot exceed items total (${formatCurrency(itemsTotal)}).`, 
          type: 'error', 
          confirmText: 'OK', 
          onConfirm: () => {} 
        });
        return;
      }
      
      // BUSINESS RULE 3: Validate receiving account balance
      const receivingAccount = (bankAccounts || []).find(b => String(b.id) === String(summaryFormData.receivingAccountId));
      if (receivingAccount) {
        const accountBalance = receivingAccount.currentBalance || receivingAccount.current_balance || 0;
        // Receiving increases balance, so no need to check minimum balance
        // But we can show a warning if balance is negative
        if (accountBalance < 0) {
          const newBalance = accountBalance + receiveAmount;
          if (newBalance < 0) {
            confirmDialog.confirmAction({ 
              title: 'Account Balance Warning', 
              message: `Receiving account has negative balance (${formatCurrency(accountBalance)}). After receiving ${formatCurrency(receiveAmount)}, balance will be ${formatCurrency(newBalance)}.`, 
              type: 'warning', 
              confirmText: 'Continue', 
              cancelText: 'Cancel',
              onConfirm: () => {},
              onCancel: () => {}
            });
          }
        }
      }
    }
    
    // BUSINESS RULE 4: Validate rent payer
    if (vehicleRent > 0 && !formData.rentPayer) {
      confirmDialog.confirmAction({
        title: 'Rent Payer Required',
        message: 'Vehicle rent is added. Please specify who will pay the rent in Vehicle Information.',
        type: 'warning',
        confirmText: 'Set Rent Payer',
        cancelText: 'Cancel',
        onConfirm: () => { setShowPaymentSummaryModal(false); setShowVehicleInfoModal(true); },
        onCancel: () => {}
      });
      return;
    }
    
    // BUSINESS RULE 5: Validate rent payment account if business pays and pay now selected, or pay_from_customer / pay_from_supplier
    const finalRentPayer = summaryFormData.rentPayer || formData.rentPayer || (cart.find(item => item.rentPayer)?.rentPayer) || 'owner';
    const payFromCustomerOrSupplier = finalRentPayer === 'pay_from_customer' || finalRentPayer === 'pay_from_supplier';
    if (vehicleRent > 0 && ((finalRentPayer === 'owner' && summaryFormData.rentPayType === 'pay_now') || payFromCustomerOrSupplier)) {
      if (!summaryFormData.rentPaymentAccountId) {
        confirmDialog.confirmAction({ 
          title: 'Rent Payment Account Required', 
          message: payFromCustomerOrSupplier 
            ? "For 'Pay from customer account' or 'Pay from supplier account', select your bank/cash account." 
            : 'Select an account to pay rent from.', 
          type: 'warning', 
          confirmText: 'OK', 
          onConfirm: () => {} 
        });
        return;
      }
      if (payFromCustomerOrSupplier) {
        const ra = parseFloat(summaryFormData.rentAmount) || 0;
        if (ra <= 0) {
          confirmDialog.confirmAction({ 
            title: 'Rent Amount Required', 
            message: "For 'Pay from customer account' or 'Pay from supplier account', enter the amount to pay from business (partial allowed).", 
            type: 'warning', 
            confirmText: 'OK', 
            onConfirm: () => {} 
          });
          return;
        }
        if (ra > vehicleRent) {
          confirmDialog.confirmAction({ 
            title: 'Invalid Rent Amount', 
            message: `Rent payment amount cannot exceed total rent (${formatCurrency(vehicleRent)}).`, 
            type: 'warning', 
            confirmText: 'OK', 
            onConfirm: () => {} 
          });
          return;
        }
      }
      
      // BUSINESS RULE 6: Validate rent amount
      const rentPayAmount = parseFloat(summaryFormData.rentAmount) || vehicleRent;
      
      if (rentPayAmount < 0) {
        confirmDialog.confirmAction({ 
          title: 'Invalid Rent Amount', 
          message: 'Rent payment amount cannot be negative.', 
          type: 'error', 
          confirmText: 'OK', 
          onConfirm: () => {} 
        });
        return;
      }
      
      if (rentPayAmount > vehicleRent) {
        confirmDialog.confirmAction({ 
          title: 'Invalid Rent Amount', 
          message: `Rent payment amount (${formatCurrency(rentPayAmount)}) cannot exceed total rent (${formatCurrency(vehicleRent)}).`, 
          type: 'error', 
          confirmText: 'OK', 
          onConfirm: () => {} 
        });
        return;
      }
      
      // BUSINESS RULE 7: Validate rent payment account balance
      const rentPaymentAccount = (bankAccounts || []).find(b => String(b.id) === String(summaryFormData.rentPaymentAccountId));
      if (rentPaymentAccount) {
        const accountBalance = rentPaymentAccount.currentBalance || rentPaymentAccount.current_balance || 0;
        const accountName = rentPaymentAccount.accountName || rentPaymentAccount.name || 'Account';
        
        if (rentPayAmount > accountBalance) {
          confirmDialog.confirmAction({ 
            title: 'Insufficient Balance', 
            message: `Insufficient balance in ${accountName}!\n\nRequired: ${formatCurrency(rentPayAmount)}\nAvailable: ${formatCurrency(accountBalance)}\nShortfall: ${formatCurrency(rentPayAmount - accountBalance)}\n\nPlease reduce the rent payment amount or select a different account.`, 
            type: 'error', 
            confirmText: 'OK', 
            onConfirm: () => {} 
          });
          return;
        }
        
        // BUSINESS RULE 8: Check if same account is used for both receive and pay
        if (summaryFormData.receiveType === 'receive_now' && 
            summaryFormData.receivingAccountId === summaryFormData.rentPaymentAccountId) {
          const receiveAmount = parseFloat(summaryFormData.receiveAmount) || itemsTotal;
          const netChange = receiveAmount - rentPayAmount;
          const newBalance = accountBalance + netChange;
          
          if (newBalance < 0) {
            confirmDialog.confirmAction({ 
              title: 'Insufficient Balance', 
              message: `Using the same account for receiving and paying rent will result in negative balance!\n\nAccount: ${accountName}\nCurrent Balance: ${formatCurrency(accountBalance)}\nReceive: +${formatCurrency(receiveAmount)}\nPay Rent: -${formatCurrency(rentPayAmount)}\nNet Change: ${formatCurrency(netChange)}\nNew Balance: ${formatCurrency(newBalance)}\n\nPlease use different accounts or adjust amounts.`, 
              type: 'error', 
              confirmText: 'OK', 
              onConfirm: () => {} 
            });
            return;
          }
        }
      }
    }
    
    // BUSINESS RULE 9: Validate items total is greater than zero
    if (itemsTotal <= 0) {
      confirmDialog.confirmAction({ 
        title: 'Invalid Sale', 
        message: 'Items total must be greater than zero.', 
        type: 'error', 
        confirmText: 'OK', 
        onConfirm: () => {} 
      });
      return;
    }
    
    // BUSINESS RULE 10: Validate customer is selected
    if (!formData.customerId) {
      confirmDialog.confirmAction({ 
        title: 'Customer Required', 
        message: 'Please select a customer for this sale.', 
        type: 'warning', 
        confirmText: 'OK', 
        onConfirm: () => {} 
      });
      return;
    }
    
    const hasTruckSale = (cart || []).some(i => (i.vehicleNumber || '').toString().trim());
    
    // BUSINESS RULE 11: Truck rent "Pay more" – require account and validate balance
    if (hasTruckSale && summaryFormData.truckRentOption === 'pay_more') {
      const truckRentAmt = parseFloat(summaryFormData.truckRentAmount) || 0;
      if (truckRentAmt > 0) {
        if (!summaryFormData.truckRentPaymentAccountId) {
          confirmDialog.confirmAction({ title: 'Truck Rent Account Required', message: 'Select a payment account to pay truck rent from.', type: 'warning', confirmText: 'OK', onConfirm: () => {} });
          return;
        }
        if (truckRentAmt < 0) {
          confirmDialog.confirmAction({ title: 'Invalid Amount', message: 'Truck rent pay amount cannot be negative.', type: 'error', confirmText: 'OK', onConfirm: () => {} });
          return;
        }
        const truckRentAcc = (bankAccounts || []).find(b => String(b.id) === String(summaryFormData.truckRentPaymentAccountId));
        if (truckRentAcc) {
          const bal = truckRentAcc.currentBalance ?? truckRentAcc.current_balance ?? 0;
          if (truckRentAmt > bal) {
            confirmDialog.confirmAction({
              title: 'Insufficient Balance',
              message: `Insufficient balance in ${truckRentAcc.accountName || truckRentAcc.name || (truckRentAcc.account_type === 'cash' ? 'Cash' : (truckRentAcc.account_type === 'bank' ? 'Bank Account' : 'Account'))}.\nRequired: ${formatCurrency(truckRentAmt)}\nAvailable: ${formatCurrency(bal)}`,
              type: 'error',
              confirmText: 'OK',
              onConfirm: () => {}
            });
            return;
          }
        }
      }
    }
    
    // All validations passed - show confirmation with summary
    const grandTotal = calculateCartTotal();
    const receiveAmount = summaryFormData.receiveType === 'receive_now' 
      ? (parseFloat(summaryFormData.receiveAmount) || itemsTotal)
      : 0;
    const rentPayAmount = (vehicleRent > 0 && finalRentPayer === 'owner' && summaryFormData.rentPayType === 'pay_now')
      ? (parseFloat(summaryFormData.rentAmount) || vehicleRent)
      : 0;
    
    // Build confirmation message
    let confirmMessage = `Complete sale with ${cart.length} item(s)?\n\n`;
    confirmMessage += `Items Total: ${formatCurrency(itemsTotal)}\n`;
    if (vehicleRent > 0) {
      confirmMessage += `Vehicle Rent: ${formatCurrency(vehicleRent)}\n`;
    }
    confirmMessage += `Grand Total: ${formatCurrency(grandTotal)}\n\n`;
    
    confirmMessage += `Payment Details:\n`;
    if (summaryFormData.receiveType === 'receive_now') {
      const receivingAccount = (bankAccounts || []).find(b => String(b.id) === String(summaryFormData.receivingAccountId));
      confirmMessage += `- Receive: ${formatCurrency(receiveAmount)} to ${receivingAccount?.accountName || receivingAccount?.name || (receivingAccount?.account_type === 'cash' ? 'Cash' : (receivingAccount?.account_type === 'bank' ? 'Bank Account' : 'Account'))}\n`;
      if (receiveAmount < itemsTotal) {
        confirmMessage += `- Credit: ${formatCurrency(itemsTotal - receiveAmount)}\n`;
      }
    } else {
      confirmMessage += `- Credit: ${formatCurrency(itemsTotal)}\n`;
    }
    
    if (rentPayAmount > 0) {
      const rentPaymentAccount = (bankAccounts || []).find(b => String(b.id) === String(summaryFormData.rentPaymentAccountId));
      confirmMessage += `- Pay Rent: ${formatCurrency(rentPayAmount)} from ${rentPaymentAccount?.accountName || rentPaymentAccount?.name || (rentPaymentAccount?.account_type === 'cash' ? 'Cash' : (rentPaymentAccount?.account_type === 'bank' ? 'Bank Account' : 'Account'))}\n`;
    } else if (vehicleRent > 0) {
      const rentPayerText = finalRentPayer === 'owner' ? 'You pay later' : finalRentPayer === 'customer' ? 'Customer' : finalRentPayer === 'supplier' ? 'Supplier' : finalRentPayer === 'pay_from_customer' ? 'From customer account' : finalRentPayer === 'pay_from_supplier' ? 'From supplier account' : 'Not assigned';
      confirmMessage += `- Rent: Credit (${rentPayerText})\n`;
    }
    const truckRentPayMore = hasTruckSale && summaryFormData.truckRentOption === 'pay_more' && (parseFloat(summaryFormData.truckRentAmount) || 0) > 0;
    const truckRentPayAmt = truckRentPayMore ? (parseFloat(summaryFormData.truckRentAmount) || 0) : 0;
    if (truckRentPayMore && truckRentPayAmt > 0) {
      const truckRentAcc = (bankAccounts || []).find(b => String(b.id) === String(summaryFormData.truckRentPaymentAccountId));
      confirmMessage += `- Truck rent (pay more): ${formatCurrency(truckRentPayAmt)} from ${truckRentAcc?.accountName || truckRentAcc?.name || 'Account'}\n`;
    }
    
    confirmDialog.confirmAction({
      title: 'Confirm Sale',
      message: confirmMessage,
      type: 'info', 
      confirmText: 'Confirm Sale', 
      cancelText: 'Cancel',
      onConfirm: async () => {
        try {
          // Calculate actual amounts
          const actualReceiveAmount = summaryFormData.receiveType === 'receive_now' 
            ? (parseFloat(summaryFormData.receiveAmount) || itemsTotal)
            : 0;
          const actualRentPayAmount = (vehicleRent > 0 && (
            (finalRentPayer === 'owner' && summaryFormData.rentPayType === 'pay_now') ||
            finalRentPayer === 'pay_from_customer' ||
            finalRentPayer === 'pay_from_supplier'
          ))
            ? (parseFloat(summaryFormData.rentAmount) || vehicleRent)
            : 0;
          
          // BUSINESS RULE: Handle balance settlement when receiving payment
          // When receiving payment, it first offsets existing customer balance, then applies to new sale
          const currentCustomer = (customers || []).find(c => c && (c.id || c.customer_id) == formData.customerId);
          const customerCurrentBalance = currentCustomer?.current_balance || currentCustomer?.currentBalance || 0;
          let balanceSettlementAmount = 0;
          let remainingForNewSale = actualReceiveAmount;
          
          if (summaryFormData.receiveType === 'receive_now' && actualReceiveAmount > 0 && customerCurrentBalance !== 0) {
            // Calculate how much of received amount goes to settle existing balance
            if (customerCurrentBalance > 0) {
              // Positive balance = Receivable (they owe us) - payment reduces it
              balanceSettlementAmount = Math.min(actualReceiveAmount, customerCurrentBalance);
              remainingForNewSale = actualReceiveAmount - balanceSettlementAmount;
            } else if (customerCurrentBalance < 0) {
              // Negative balance = Payable (we owe them) - payment increases what we owe (reduces negative)
              balanceSettlementAmount = Math.min(actualReceiveAmount, Math.abs(customerCurrentBalance));
              remainingForNewSale = actualReceiveAmount - balanceSettlementAmount;
            }
            
            // Settle existing balance if there's any settlement amount
            if (balanceSettlementAmount > 0 && window.electronAPI?.updateAccountBalance) {
              console.log(`💰 Settling customer balance: ${balanceSettlementAmount} (Current: ${customerCurrentBalance})`);
              
              // For positive balance (receivable): subtract (reduce what they owe)
              // For negative balance (payable): add (reduce what we owe, making it less negative)
              const operation = customerCurrentBalance > 0 ? 'subtract' : 'add';
              await window.electronAPI.updateAccountBalance('customer', formData.customerId, balanceSettlementAmount, operation);
              
              // Create transaction record for balance settlement
              if (window.electronAPI?.addTransaction) {
                const receivingAccount = (bankAccounts || []).find(b => String(b.id) === String(summaryFormData.receivingAccountId));
                await window.electronAPI.addTransaction({
                  type: 'receipt',
                  date: formData.date,
                  description: `Payment received from ${currentCustomer?.name || 'Customer'} - Balance settlement`,
                  amount: balanceSettlementAmount,
                  total_amount: balanceSettlementAmount,
                  payment_method: receivingAccount?.account_type === 'cash' ? 'cash' : 'bank_transfer',
                  notes: `Balance settlement for sale transaction`,
                  from_account_type: 'customer',
                  from_account_id: formData.customerId,
                  to_account_type: receivingAccount?.account_type === 'cash' ? 'cash' : 'bank',
                  to_account_id: receivingAccount?.account_type === 'cash' ? null : summaryFormData.receivingAccountId,
                  skip_balance_update: false
                });
              }
            }
          }
          
          // Proportional receive allocation: avoid rounding drift; put remainder on last item
          const receiveAmounts = [];
          if (remainingForNewSale > 0 && itemsTotal > 0) {
            let allocated = 0;
            for (let i = 0; i < cart.length; i++) {
              const ratio = (cart[i].subtotal || 0) / itemsTotal;
              const exact = remainingForNewSale * ratio;
              const amt = i < cart.length - 1
                ? Math.floor(exact * 100) / 100
                : Math.round((remainingForNewSale - allocated) * 100) / 100;
              receiveAmounts.push(Math.max(0, amt));
              allocated += amt;
            }
          } else {
            const imm = summaryFormData.receiveType === 'receive_now';
            cart.forEach((c) => receiveAmounts.push(imm ? (c.subtotal || 0) : 0));
          }
          
          // Handle form-level vehicles (additional vehicles not tied to specific items)
          const formLevelVehicles = formData.vehicles && formData.vehicles.length > 0
            ? formData.vehicles
                .filter(v => (v.vehicleNumber || '').trim() && (parseFloat(v.rentPerVehicle) || 0) > 0)
                .map(v => ({
                  vehicleNumber: (v.vehicleNumber || '').trim(),
                  weight: 0,
                  vehicleRent: parseFloat(v.rentPerVehicle) || 0,
                  driverName: formData.driverName || '',
                  driverPhone: formData.driverPhone || ''
                }))
            : [];
          const formLevelRent = formLevelVehicles.reduce((s, v) => s + (v.vehicleRent || 0), 0);
          
          // Resolve receiving/rent account: use 'cash' when cash account selected (addSale expects it)
          const receivingAccount = (bankAccounts || []).find(b => String(b.id) === String(summaryFormData.receivingAccountId));
          // For truck sales with pay_more, use truckRentPaymentAccountId, otherwise use rentPaymentAccountId
          const rentPaymentAccountId = (hasTruckSale && summaryFormData.truckRentOption === 'pay_more' && summaryFormData.truckRentPaymentAccountId) 
            ? summaryFormData.truckRentPaymentAccountId 
            : summaryFormData.rentPaymentAccountId;
          const rentPaymentAccount = (bankAccounts || []).find(b => String(b.id) === String(rentPaymentAccountId));
          const receivingAccountIdVal = summaryFormData.receivingAccountId
            ? (receivingAccount?.account_type === 'cash' ? 'cash' : summaryFormData.receivingAccountId)
            : null;
          const rentPaymentAccountIdVal = rentPaymentAccountId
            ? (rentPaymentAccount?.account_type === 'cash' ? 'cash' : rentPaymentAccountId)
            : null;
          
          // Calculate final rent for truck sales (original + additional if pay_more)
          const truckRentPayMoreCalc = hasTruckSale && summaryFormData.truckRentOption === 'pay_more';
          const additionalRent = truckRentPayMoreCalc ? (parseFloat(summaryFormData.truckRentAmount) || 0) : 0;
          
          // Calculate total vehicle rent for rent share calculation (includes additional rent for truck sales)
          let totalVehicleRentForShare = 0;
          cart.forEach((item, idx) => {
            let itemRent = parseFloat(item.vehicleRent) || 0;
            // Add additional rent only to first truck sale item
            if (saleMode === 'truck' && item.vehicleNumber && truckRentPayMoreCalc && idx === 0) {
              itemRent += additionalRent;
            }
            totalVehicleRentForShare += itemRent;
          });
          totalVehicleRentForShare += formLevelRent;
          
          const saleIds = [];
          let isFirstSale = true;
          for (let idx = 0; idx < cart.length; idx++) {
            const cartItem = cart[idx];
            const itemsPaymentType = summaryFormData.receiveType === 'receive_now' ? 'immediate' : 'credit';
            const itemReceiveAmount = receiveAmounts[idx] ?? 0;
            
            // Determine rent payer: use summaryFormData if set (from payment form), otherwise use cart item or form data
            const saleRentPayer = summaryFormData.rentPayer || cartItem.rentPayer || formData.rentPayer || 'owner';
            
            // For truck sales, calculate final rent (original + additional if pay_more)
            let cartItemRent = parseFloat(cartItem.vehicleRent) || 0;
            if (saleMode === 'truck' && cartItem.vehicleNumber && truckRentPayMoreCalc && isFirstSale) {
              // Add additional rent to first truck sale item only
              cartItemRent += additionalRent;
            }
            
            // First sale includes form-level rent; others only cart item rent
            const saleVehicleRent = isFirstSale ? cartItemRent + formLevelRent : cartItemRent;
            
            // Build trucks array
            const trucks = [];
            // For truck mode sales, use cart item's vehicle number and calculated rent
            if (saleMode === 'truck' && cartItem.vehicleNumber && (cartItem.vehicleNumber || '').trim()) {
              trucks.push({
                vehicleNumber: cartItem.vehicleNumber.trim(),
                weight: cartItem.weight,
                vehicleRent: cartItemRent, // Use calculated rent (includes additional if pay_more)
                driverName: formData.driverName || '',
                driverPhone: formData.driverPhone || ''
              });
            } else if (cartItem.vehicleNumber && (cartItem.vehicleNumber || '').trim()) {
              // Warehouse mode with vehicle info
              trucks.push({
                vehicleNumber: cartItem.vehicleNumber.trim(),
                weight: cartItem.weight,
                vehicleRent: parseFloat(cartItem.vehicleRent) || 0,
                driverName: formData.driverName || '',
                driverPhone: formData.driverPhone || ''
              });
            } else if (formData.vehicleNumber && (formData.vehicleNumber || '').trim()) {
              // Form-level vehicle info
              trucks.push({
                vehicleNumber: formData.vehicleNumber.trim(),
                weight: cartItem.weight,
                vehicleRent: 0,
                driverName: formData.driverName || '',
                driverPhone: formData.driverPhone || ''
              });
            }
            if (isFirstSale && formLevelVehicles.length > 0) {
              trucks.push(...formLevelVehicles);
              isFirstSale = false;
            }
            
            // For truck mode, use cart item's vehicle number and rent
            const saleVehicleNumber = (saleMode === 'truck' && cartItem.vehicleNumber) 
              ? cartItem.vehicleNumber 
              : (cartItem.vehicleNumber || formData.vehicleNumber || null);
            
            // Calculate rent share for payment (owner+pay_now or pay_from_customer or pay_from_supplier)
            const rentPaidByBusiness = saleRentPayer === 'owner' && summaryFormData.rentPayType === 'pay_now';
            const rentPayFromAccount = saleRentPayer === 'pay_from_customer' || saleRentPayer === 'pay_from_supplier';
            const rentShare = totalVehicleRentForShare > 0 && (rentPaidByBusiness || rentPayFromAccount) && actualRentPayAmount > 0
              ? (actualRentPayAmount * saleVehicleRent) / totalVehicleRentForShare
              : 0;
            
            const saleData = {
              customerId: formData.customerId, 
              customer_id: formData.customerId,
              customerName: (customers || []).find(c => (c.id || c.customer_id) == formData.customerId)?.name || '',
              date: formData.date, 
              itemName: cartItem.itemName,
              itemId: cartItem.selectedItem?.id || null,
              selectedItemId: cartItem.selectedItem?.id || null,
              weight: cartItem.weight, 
              quantity: cartItem.weight,
              unit: 'kg', 
              unitPrice: cartItem.unitPrice, 
              totalAmount: (cartItem.subtotal || 0) + saleVehicleRent,
              vehicleNumber: saleVehicleNumber,
              vehicleDate: formData.vehicleDate || formData.date, 
              vehicleRent: saleVehicleRent,
              driverName: formData.driverName || '', 
              driverPhone: formData.driverPhone || '',
              rentPayer: saleRentPayer,
              shippingAddress: summaryFormData.shippingAddress || '',
              paymentType: itemsPaymentType,
              paymentMethod: itemsPaymentType === 'immediate' ? (formData.itemsPaymentMethod || formData.paymentMethod) : null,
              paymentAmount: itemReceiveAmount,
              paymentAccountId: summaryFormData.receiveType === 'receive_now' ? receivingAccountIdVal : null,
              bank_account_id: itemsPaymentType === 'credit' ? receivingAccountIdVal : (summaryFormData.receiveType === 'receive_now' ? receivingAccountIdVal : null),
              rentPaymentType: saleRentPayer === 'owner' && summaryFormData.rentPayType === 'pay_now' ? 'immediate' : (saleRentPayer === 'owner' ? 'credit' : null),
              rentPaymentAccountId: (saleRentPayer === 'owner' && summaryFormData.rentPayType === 'pay_now') || rentPayFromAccount ? rentPaymentAccountIdVal : null,
              rentPaymentAmount: rentShare > 0 ? Math.round(rentShare * 100) / 100 : null,
              trucks: trucks.length > 0 ? trucks : undefined,
              source: saleMode === 'truck' || trucks.length > 0 ? 'vehicle' : 'warehouse',
              warehouse_name: (saleMode === 'truck' || trucks.length > 0) ? null : (formData.warehouseName || 'Main'),
              notes: formData.notes || ''
            };
            
            if (editingSale && editingSale.id) {
              // Update existing sale - first reverse old sale effects, then apply new sale
              if (window.electronAPI?.updateSale) {
                // Reverse old sale: restore stock and reverse customer balance
                await reverseSaleEffects(editingSale);
                
                // Update the sale record
                const updateResult = await window.electronAPI.updateSale(editingSale.id, saleData);
                if (updateResult?.id) saleIds.push(updateResult.id);
                
                // Apply new sale effects (customer balance, stock, transactions)
                await applySaleEffects(saleData);
              }
            } else if (window.electronAPI?.addSale) {
              const saleResult = await window.electronAPI.addSale(saleData);
              if (saleResult?.id) saleIds.push(saleResult.id);
            }
          }
          
          // Update receiving account for balance settlement only. Items PayNow and rent PayNow are handled by addSale.
          if (balanceSettlementAmount > 0 && summaryFormData.receivingAccountId) {
            const recvAcc = (bankAccounts || []).find(b => String(b.id) === String(summaryFormData.receivingAccountId));
            if (recvAcc) {
              if (recvAcc.account_type === 'cash') {
                await window.electronAPI?.updateCashBalance?.(balanceSettlementAmount, 'add');
              } else {
                await window.electronAPI?.updateBankAccountBalance?.(summaryFormData.receivingAccountId, balanceSettlementAmount, 'add');
              }
              console.log(`✅ Updated receiving account for balance settlement: +${balanceSettlementAmount}`);
            }
          }
          
          // Truck rent "pay more" (optional): deduct from selected account and create transaction
          const hasTruckSaleInner = (cart || []).some(i => (i.vehicleNumber || '').toString().trim());
          const truckRentPayMore = hasTruckSaleInner && summaryFormData.truckRentOption === 'pay_more';
          const truckRentPayAmount = truckRentPayMore ? (parseFloat(summaryFormData.truckRentAmount) || 0) : 0;
          if (truckRentPayAmount > 0 && summaryFormData.truckRentPaymentAccountId) {
            const truckRentAcc = (bankAccounts || []).find(b => String(b.id) === String(summaryFormData.truckRentPaymentAccountId));
            if (truckRentAcc) {
              if (truckRentAcc.account_type === 'cash') {
                await window.electronAPI?.updateCashBalance?.(truckRentPayAmount, 'subtract');
              } else {
                await window.electronAPI?.updateBankAccountBalance?.(summaryFormData.truckRentPaymentAccountId, truckRentPayAmount, 'subtract');
              }
              const custName = (customers || []).find(c => (c.id || c.customer_id) == formData.customerId)?.name || 'Customer';
              if (window.electronAPI?.addTransaction) {
                await window.electronAPI.addTransaction({
                  type: 'expense',
                  reference_no: `TRK-RENT-${Date.now()}`,
                  date: formData.date,
                  description: `Truck rent (pay more) – sale for ${custName}`,
                  amount: truckRentPayAmount,
                  total_amount: truckRentPayAmount,
                  balance_amount: 0,
                  payment_method: truckRentAcc.account_type === 'cash' ? 'cash' : 'bank',
                  status: 'completed',
                  notes: 'Optional truck rent payment at confirm',
                  from_account_type: truckRentAcc.account_type === 'cash' ? 'cash' : 'bank',
                  from_account_id: truckRentAcc.account_type === 'cash' ? null : summaryFormData.truckRentPaymentAccountId,
                  to_account_type: null,
                  to_account_id: null
                });
              }
              console.log(`✅ Truck rent pay more: -${truckRentPayAmount} from ${truckRentAcc.accountName || truckRentAcc.name}`);
            }
          }
          
          // Prepare sale data for printing
          const customerForPrint = (customers || []).find(c => c && (c.id || c.customer_id) == formData.customerId);
          const saleDataForPrint = {
            id: saleIds.length > 0 ? saleIds[0] : 'NEW',
            date: formData.date,
            customerName: customerForPrint?.name || 'Customer',
            customerPhone: customerForPrint?.phone || '',
            customerAddress: customerForPrint?.address || '',
            items: cart.map(item => ({
              itemName: item.itemName,
              weight: item.weight,
              unitPrice: item.unitPrice,
              subtotal: item.subtotal,
              vehicleNumber: item.vehicleNumber || null,
              vehicleRent: parseFloat(item.vehicleRent) || 0
            })),
            trucks: trucks.length > 0 ? trucks : [],
            itemsTotal: itemsTotal,
            vehicleRent: vehicleRent,
            totalAmount: grandTotal,
            paymentType: itemsPaymentType,
            paymentAmount: actualReceiveAmount,
            balance: grandTotal - actualReceiveAmount,
            rentPayer: finalRentPayer,
            rentPaymentType: summaryFormData.rentPayType,
            rentPaymentAmount: actualRentPayAmount,
            truckRentPayAmount: truckRentPayAmount,
            shippingAddress: summaryFormData.shippingAddress || '',
            notes: formData.notes || ''
          };
          
          // Print bill automatically after successful sale (only for new sales, not edits)
          if (!editingSale) {
            try {
              await printSaleBill(saleDataForPrint);
            } catch (printError) {
              console.error('Error printing bill:', printError);
              // Don't block sale completion if print fails
            }
          }
          
          const successMsg = editingSale ? 'Sale updated successfully!' : 'Sale completed!';
          setSuccessMessage(successMsg);
          setTimeout(() => setSuccessMessage(''), 3000);
          if (onSaleComplete) onSaleComplete();
          setShowPaymentSummaryModal(false);
          handleClose();
          
          // Show success with summary
          let successMessage = `Sale completed successfully!\n\n`;
          successMessage += `Items: ${formatCurrency(itemsTotal)}\n`;
          if (vehicleRent > 0) {
            successMessage += `Rent: ${formatCurrency(vehicleRent)}\n`;
          }
          successMessage += `Total: ${formatCurrency(grandTotal)}\n\n`;
          if (balanceSettlementAmount > 0) {
            successMessage += `Balance Settled: ${formatCurrency(balanceSettlementAmount)}\n`;
          }
          if (actualReceiveAmount > 0) {
            successMessage += `Received: ${formatCurrency(actualReceiveAmount)}\n`;
          }
          if (actualRentPayAmount > 0) {
            successMessage += `Rent Paid: ${formatCurrency(actualRentPayAmount)}\n`;
          }
          if (truckRentPayAmount > 0) {
            successMessage += `Truck Rent (pay more): ${formatCurrency(truckRentPayAmount)}`;
          }
          
          confirmDialog.confirmAction({ 
            title: 'Sale Completed', 
            message: successMessage, 
            type: 'success', 
            confirmText: 'OK', 
            onConfirm: () => {} 
          });
        } catch (err) {
          console.error('POS processSale error:', err);
          confirmDialog.confirmAction({ 
            title: 'Sale Failed', 
            message: err.message || 'Error completing sale. Please try again.', 
            type: 'danger', 
            confirmText: 'OK', 
            onConfirm: () => {} 
          });
        }
      }
    });
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 bg-slate-100 z-50 flex flex-col">
      <div className="bg-slate-800 text-white shadow-md">
        <div className="flex items-center justify-between px-5 py-4">
          <div className="flex items-center gap-6">
            <h2 className="text-xl font-semibold tracking-tight">Point of Sale</h2>
            <span className="text-slate-400 text-sm">{new Date().toLocaleDateString(undefined, { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' })}</span>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={handleClose} className="px-4 py-2 text-sm font-medium rounded-lg bg-slate-600 hover:bg-slate-500">Close</button>
          </div>
        </div>
        <div className="px-5 py-3 bg-slate-900/50 flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3">
            <label className="text-slate-300 text-sm font-medium">Customer</label>
            <div className="relative min-w-[280px]">
              <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
              <input
                type="text"
                value={formData.customerId ? (formData.customerName || customerSearchTerm) : customerSearchTerm}
                onChange={(e) => {
                  const v = e.target.value;
                  setCustomerSearchTerm(v);
                  setShowCustomerSuggestions(true);
                  if (formData.customerId) setFormData(prev => ({ ...prev, customerId: '', customerName: '' }));
                }}
                onFocus={() => setShowCustomerSuggestions(true)}
                onBlur={() => setTimeout(() => setShowCustomerSuggestions(false), 200)}
                placeholder="Search customer..."
                className="w-full pl-10 pr-8 py-2 bg-slate-800 border border-slate-600 text-white placeholder-slate-500 rounded-lg text-sm"
              />
              {formData.customerId && (
                <button type="button" onClick={(e) => { e.preventDefault(); handleCustomerChange(''); }} className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white">×</button>
              )}
              {showCustomerSuggestions && filteredCustomers.length > 0 && (
                <div className="absolute left-0 right-0 top-full mt-1 z-50 min-w-[280px] bg-white border border-slate-300 rounded-lg shadow-xl max-h-60 overflow-auto">
                  {filteredCustomers.slice(0, 20).map(c => {
                    const id = c.id || c.customer_id;
                    return (
                      <div key={id} onMouseDown={(e) => e.preventDefault()} onClick={() => handleCustomerChange(id)} className="px-4 py-3 hover:bg-emerald-50 cursor-pointer border-b border-slate-100 last:border-b-0">
                        <div className="font-medium text-slate-900">{c.name || 'Unnamed'}</div>
                        {(c.phone || c.address) && <div className="text-xs text-slate-500 mt-0.5">{[c.phone, c.address].filter(Boolean).join(' · ')}</div>}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          {customers.length > 0 && <span className="text-slate-400 text-xs">{customers.length} customers</span>}
          </div>
          <button onClick={() => setShowVehicleInfoModal(true)} className="px-3 py-2 text-sm font-medium rounded-lg border border-slate-500 text-slate-200 hover:bg-slate-700">Vehicle Info</button>
        </div>
      </div>
      <div className="flex flex-1 overflow-hidden">
        {/* LEFT: Search + Sale mode, then Products */}
        <div className="flex-1 flex flex-col min-w-0 min-h-0 bg-white">
          <div className="flex-shrink-0 px-5 py-4 border-b border-slate-200 flex flex-wrap items-center gap-4">
            <div className="flex-1 min-w-[200px] max-w-sm relative">
              <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
              <input type="text" value={itemSearchTerm} onChange={(e) => { setItemSearchTerm(e.target.value); }} placeholder="Search items..." className="w-full pl-10 pr-4 py-2.5 text-sm border border-slate-300 rounded-lg bg-white" />
            </div>
            <div className="flex items-center gap-4">
              <span className="text-sm font-medium text-slate-700">Sale mode</span>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="radio" name="posSaleMode" checked={saleMode === 'warehouse'} onChange={() => { setSaleMode('warehouse'); setCurrentItem({ itemName: '', weight: '', unitPrice: '', selectedItem: null }); setTruckWiseData({ selectedVehicle: null, vehicleNumber: '', items: [] }); setShowSaleRateModal(false); setSelectedTruckForSale(null); setSaleRateInput(''); setTruckSearchTerm(''); }} />
                <span className="text-sm">Warehouse item-weight</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="radio" name="posSaleMode" checked={saleMode === 'truck'} onChange={() => { setSaleMode('truck'); setCurrentItem({ itemName: '', weight: '', unitPrice: '', selectedItem: null }); setTruckWiseData({ selectedVehicle: null, vehicleNumber: '', items: [] }); setShowSaleRateModal(false); setSelectedTruckForSale(null); setSaleRateInput(''); setTruckSearchTerm(''); }} />
                <span className="text-sm">On Truck</span>
              </label>
            </div>
          </div>
          <div className="flex-1 min-h-0 overflow-y-auto p-5">
            {loading ? <div className="flex items-center justify-center h-full text-slate-500">Loading...</div> : (() => {
              // Deduplicate items by name (case-insensitive)
              const itemMap = new Map();
              (items || []).forEach(i => {
                const name = (i.itemName || i.name || 'Unknown').trim();
                const key = name.toLowerCase();
                if (!itemMap.has(key)) {
                  itemMap.set(key, { ...i, itemName: name, name });
                }
              });
              
              const filteredItems = Array.from(itemMap.values()).filter(i => {
                const name = i.itemName || i.name || 'Unknown';
                // Use correct stock function based on sale mode
                const stock = saleMode === 'warehouse' ? getWarehouseStock(name) : getTruckStockOnly(name);
                const matchesSearch = !itemSearchTerm || name.toLowerCase().includes(itemSearchTerm.toLowerCase());
                return matchesSearch && stock > 0;
              });
              
              if (filteredItems.length === 0) {
                return (
                  <div className="flex flex-col items-center justify-center h-full text-slate-500 py-12">
                    <div className="w-24 h-24 bg-slate-100 rounded-full flex items-center justify-center mb-4">
                      <svg className="w-12 h-12 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                      </svg>
                    </div>
                    <h3 className="text-lg font-medium text-slate-900 mb-2">
                      No {saleMode === 'warehouse' ? 'warehouse' : 'truck'} stock available
                    </h3>
                    <p className="text-sm text-slate-500 text-center max-w-md">
                      {saleMode === 'warehouse' 
                        ? 'Items will appear here when you have warehouse stock. Add items manually to warehouse or purchase items with warehouse destination.'
                        : 'Items will appear here when you have truck stock. Purchase items with vehicle destination or add items manually to trucks.'}
                    </p>
                  </div>
                );
              }
              
              return (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
                  {filteredItems.map((item, idx) => {
                    const name = item.itemName || item.name || 'Unknown';
                    // Use correct stock function based on sale mode
                    const stock = saleMode === 'warehouse' ? getWarehouseStock(name) : getTruckStockOnly(name);
                  const price = item.unit_price || item.unitPrice || 0;
                  const hasPrice = price != null && !isNaN(price) && Number(price) >= 0;
                  const inCart = (cart || []).some(ci => 
                    ci.itemName === name && 
                    (saleMode === 'warehouse' ? !ci.vehicleNumber : true)
                  );
                    return (
                      <div key={idx} className={`rounded-xl border-2 p-4 cursor-pointer ${inCart ? (saleMode === 'warehouse' ? 'border-emerald-400 bg-emerald-50/50' : 'border-blue-400 bg-blue-50/50') : (saleMode === 'warehouse' ? 'border-slate-200 hover:border-emerald-400 hover:shadow-md' : 'border-slate-200 hover:border-blue-400 hover:shadow-md')} ${inCart ? 'opacity-80' : ''}`}
                          onClick={() => { if (inCart) return; openPOSItemPopup({ ...item, itemName: name, name }); }}>
                          <div className={`w-10 h-10 rounded-lg flex items-center justify-center mx-auto mb-2 ${saleMode === 'warehouse' ? 'bg-emerald-100' : 'bg-blue-100'}`}>
                            {saleMode === 'warehouse' ? (
                              <svg className="w-5 h-5 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                              </svg>
                            ) : (
                              <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
                              </svg>
                            )}
                          </div>
                          <div className="text-center font-semibold text-sm text-slate-900 line-clamp-2">{name}</div>
                          <div className="text-center text-xs mt-1">
                            <span className="text-slate-500">{saleMode === 'warehouse' ? 'Warehouse ' : 'On Truck '}</span>
                            <span className={stock > 0 ? (saleMode === 'warehouse' ? 'text-emerald-600 font-semibold' : 'text-blue-600 font-semibold') : 'text-red-600'}>{stock.toFixed(2)} kg</span>
                          </div>
                          <div className="text-center text-xs text-slate-500">Price per kg</div>
                          <div className={`text-sm font-bold text-center ${hasPrice ? 'text-slate-900' : 'text-slate-400'}`}>{hasPrice ? `${formatCurrency(price)}/kg` : '—'}</div>
                          {inCart && <div className="mt-2 text-center"><span className={`text-xs font-medium px-2 py-0.5 rounded-full ${saleMode === 'warehouse' ? 'bg-emerald-100 text-emerald-700' : 'bg-blue-100 text-blue-700'}`}>In cart</span></div>}
                        </div>
                      );
                    })}
                </div>
              );
            })()}
          </div>
        </div>
        {/* RIGHT: Cart (full height) */}
        <div className="w-[400px] flex-shrink-0 flex flex-col h-full min-h-0 bg-slate-50 border-l border-slate-200">
          <div className="px-5 py-4 border-b border-slate-200 bg-white flex justify-between items-center">
            <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2"><ShoppingCartIcon className="w-5 h-5 text-emerald-600" /> Cart <span className="text-slate-500 font-normal">({cart.length})</span></h3>
            {cart.length > 0 && <button onClick={() => { setCart([]); setCurrentItem({ itemName: '', weight: '', unitPrice: '', selectedItem: null }); }} className="text-sm text-red-600 hover:text-red-700 font-medium">Clear all</button>}
          </div>
          <div className="flex-1 min-h-0 overflow-y-auto p-5">
            {cart.length === 0 ? (
              <div className="flex flex-col items-center justify-center min-h-[200px] text-slate-400">
                <div className="w-16 h-16 rounded-full bg-slate-200 flex items-center justify-center mb-4"><ShoppingCartIcon className="w-8 h-8 text-slate-400" /></div>
                <p className="text-base font-medium text-slate-500">Cart is empty</p>
                <p className="text-sm mt-1">Click items or trucks to add them</p>
              </div>
            ) : (
              <div className="space-y-3">{cart.map(item => (
                <div key={item.id} className="bg-white rounded-lg p-3 border border-slate-200">
                  <div className="flex justify-between items-start mb-2">
                    <div className="flex-1">
                      <div className="font-medium text-slate-900">{item.itemName}</div>
                      <div className="text-xs text-slate-500 mt-1">
                        {item.weight} kg × {formatCurrency(item.unitPrice)} = {formatCurrency(item.subtotal)}
                      </div>
                      {(item.vehicleNumber && (item.vehicleNumber || '').trim()) || item.vehicleOption === 'combine' ? (
                        <div className="text-xs text-blue-600 font-medium mt-1 flex items-center gap-1">
                          <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
                          </svg>
                          Vehicle: {item.vehicleOption === 'combine' ? 'Multiple' : item.vehicleNumber}
                        </div>
                      ) : null}
                      {item.vehicleRent && parseFloat(item.vehicleRent) > 0 && (
                        <div className="text-xs text-purple-600 font-medium mt-1">
                          Rent: {formatCurrency(parseFloat(item.vehicleRent))}
                          {item.rentPayer && <span className="text-slate-500"> ({item.rentPayer})</span>}
                        </div>
                      )}
                    </div>
                    <div className="flex gap-1 flex-shrink-0 ml-2">
                      <button onClick={() => handleEditCartItem(item)} className="p-1 text-blue-600 hover:bg-blue-50 rounded" title="Edit item">
                        <PencilIcon className="w-4 h-4" />
                      </button>
                      <button onClick={() => removeFromCart(item.id)} className="p-1 text-red-600 hover:bg-red-50 rounded" title="Remove item">
                        <TrashIcon className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}</div>
            )}
          </div>
          <div className="border-t border-slate-200 bg-white px-5 py-4 space-y-2">
            <div className="flex justify-between text-sm text-slate-700"><span>Items total</span><span className="font-medium">{formatCurrency((cart || []).reduce((s, i) => s + (i.subtotal || 0), 0))}</span></div>
            <div className="flex justify-between text-lg font-bold text-slate-900 pt-2 border-t border-slate-200"><span>Total</span><span className="text-emerald-600">{formatCurrency(calculateCartTotal())}</span></div>
          </div>
          <div className="p-5 border-t border-slate-200 bg-white">
            <form onSubmit={handleSubmit}>
              {(() => {
                const hasItems = cart.length > 0;
                const hasCustomer = !!formData.customerId;
                const needsAccount = (formData.itemsPaymentType || formData.paymentType) === 'credit' && !formData.itemsPaymentAccountId && !formData.bank_account_id;
                const isDisabled = !hasItems || !hasCustomer || needsAccount;
                const itemsWithVehicles = cart.filter(item => (item.vehicleNumber && (item.vehicleNumber || '').trim()) || item.vehicleOption === 'combine').length;
                const itemsWithoutVehicles = cart.length - itemsWithVehicles;
                
                return (
                  <>
                    {cart.length > 0 && (
                      <div className="mb-3 text-xs text-slate-600 space-y-1">
                        <div className="flex justify-between">
                          <span>Items with vehicles:</span>
                          <span className="font-medium text-blue-600">{itemsWithVehicles}</span>
                        </div>
                        {itemsWithoutVehicles > 0 && (
                          <div className="flex justify-between">
                            <span>Items without vehicles:</span>
                            <span className="font-medium text-amber-600">{itemsWithoutVehicles}</span>
                          </div>
                        )}
                      </div>
                    )}
                    <button 
                      type="submit" 
                      disabled={isDisabled} 
                      className="w-full py-3.5 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white font-semibold rounded-xl transition-colors"
                      title={!hasItems ? 'Add items to cart' : !hasCustomer ? 'Select a customer' : needsAccount ? 'Select payment account' : 'Proceed to payment'}
                    >
                      {!hasItems ? 'Add Items First' : !hasCustomer ? 'Select Customer' : needsAccount ? 'Select Payment Account' : 'Proceed to Payment'}
                    </button>
                  </>
                );
              })()}
            </form>
          </div>
        </div>
      </div>

      {/* POS Item popup (weight-wise) */}
      {showPOSItemPopup && posPopupItem && (() => {
        const stockFunc = saleMode === 'warehouse' ? getWarehouseStock : getTotalStock;
        const availableStock = stockFunc(posPopupItem.itemName);
        const existingCartWeight = (cart || []).filter(i => i.itemName === posPopupItem.itemName && (saleMode === 'warehouse' ? !i.vehicleNumber : i.vehicleNumber)).reduce((s, i) => s + (parseFloat(i.weight) || 0), 0);
        const maxWeight = Math.max(0, availableStock - existingCartWeight);
        const totalWeight = parseFloat(posPopupForm.weight) || 0;
        const totalLoaded = posPopupForm.vehicleOption === 'separate' ? posPopupForm.vehicles.reduce((s, v) => s + (parseFloat(v.loadedWeight) || 0), 0) : 0;
        const loadedSumValid = posPopupForm.vehicleOption !== 'separate' || Math.abs(totalLoaded - totalWeight) <= POPUP_SUM_TOLERANCE;

        const weightError = !posPopupForm.weight.trim() ? 'Required' : totalWeight <= 0 ? `Must be > ${POPUP_WEIGHT_MIN} kg` : maxWeight <= 0 ? 'No stock' : totalWeight > maxWeight ? `Max ${maxWeight} kg` : '';
        const rateNum = parseFloat(posPopupForm.ratePerKg) || 0;
        const rateError = !posPopupForm.ratePerKg.trim() ? 'Required' : rateNum <= 0 ? `Must be > ${POPUP_RATE_MIN}` : '';
        const vehiclesValid = posPopupForm.vehicleOption !== 'separate' || (
          posPopupForm.vehicles.every(v => (v.vehicleNumber || '').trim() && (parseFloat(v.loadedWeight) || 0) > 0) &&
          loadedSumValid
        );
        const vehicleErrors = posPopupForm.vehicleOption === 'separate' ? posPopupForm.vehicles.map(v => {
          const num = (v.vehicleNumber || '').trim();
          const w = parseFloat(v.loadedWeight) || 0;
          const r = parseFloat(v.rentPerVehicle) || 0;
          return {
            vehicleNumber: !num ? 'Required' : '',
            loadedWeight: w <= 0 ? 'Must be > 0' : (w > totalWeight ? `Cannot exceed total weight (${totalWeight.toFixed(3)} kg)` : ''),
            rentPerVehicle: r < 0 ? 'Must be ≥ 0' : ''
          };
        }) : [];
        const vehiclesError = posPopupForm.vehicleOption === 'separate' && !loadedSumValid && totalWeight > 0
          ? `Sum of loaded weights must equal ${totalWeight} kg (currently ${totalLoaded} kg)` : '';

        const weightValid = totalWeight > 0 && totalWeight <= maxWeight && maxWeight > 0;
        const rateValid = rateNum >= POPUP_RATE_MIN;
        const canAdd = weightValid && rateValid && vehiclesValid;

        return (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[60]" onClick={(e) => e.target === e.currentTarget && (setShowPOSItemPopup(false), setPosPopupItem(null))}>
            <div className="bg-white rounded-xl p-6 max-w-lg w-full mx-4 shadow-2xl max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
              <h3 className="text-lg font-bold text-gray-900 mb-4">Add Item – {posPopupItem.itemName}</h3>
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Weight (kg) *</label>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={posPopupForm.weight}
                      onChange={(e) => {
                        const newWeight = sanitizeNumeric(e.target.value);
                        setPosPopupForm(prev => {
                          const updated = { ...prev, weight: newWeight };
                          // Auto-redistribute weights if in separate mode
                          if (prev.vehicleOption === 'separate' && prev.vehicles.length > 0) {
                            const totalWeight = parseFloat(newWeight) || 0;
                            if (totalWeight > 0) {
                              const weightPerVehicle = totalWeight / prev.vehicles.length;
                              updated.vehicles = prev.vehicles.map((v, i) => {
                                if (i === prev.vehicles.length - 1) {
                                  // Last vehicle gets remainder for precision
                                  const distributed = prev.vehicles.slice(0, -1).reduce((sum, veh) => sum + (parseFloat(veh.loadedWeight) || 0), 0);
                                  return { ...v, loadedWeight: String((totalWeight - distributed).toFixed(3)) };
                                }
                                return { ...v, loadedWeight: String(Math.floor(weightPerVehicle * 1000) / 1000) };
                              });
                            }
                          }
                          return updated;
                        });
                      }}
                      onBlur={() => setPosPopupForm(prev => ({ ...prev, weight: clampWeightOnBlur(prev.weight, maxWeight) }))}
                      placeholder="0"
                      className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-green-500 ${weightError ? 'border-red-400 bg-red-50/30' : 'border-gray-300'}`}
                    />
                    {weightError ? <p className="text-xs text-red-600 mt-1">{weightError}</p> : <p className="text-xs text-gray-500 mt-1">Max: {maxWeight} kg · min {POPUP_WEIGHT_MIN} kg</p>}
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Sale Rate per kg *</label>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={posPopupForm.ratePerKg}
                      onChange={(e) => setPosPopupForm(prev => ({ ...prev, ratePerKg: sanitizeNumeric(e.target.value) }))}
                      onBlur={() => setPosPopupForm(prev => ({ ...prev, ratePerKg: clampRateOnBlur(prev.ratePerKg) }))}
                      placeholder="0"
                      className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-green-500 ${rateError ? 'border-red-400 bg-red-50/30' : 'border-gray-300'}`}
                    />
                    {rateError ? <p className="text-xs text-red-600 mt-1">{rateError}</p> : (
                      <div className="mt-1">
                        <p className="text-xs text-gray-500">Min {POPUP_RATE_MIN}</p>
                        {totalWeight > 0 && rateNum >= POPUP_RATE_MIN && (
                          <p className="text-xs font-semibold text-green-600 mt-0.5">Total: {formatCurrency(totalWeight * rateNum)}</p>
                        )}
                      </div>
                    )}
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Vehicle Option</label>
                  <div className="flex gap-4">
                    <label className="flex items-center cursor-pointer p-3 border-2 rounded-lg transition-all flex-1 justify-center hover:bg-gray-50" style={{ borderColor: posPopupForm.vehicleOption === 'combine' ? '#10b981' : '#e5e7eb' }}>
                      <input 
                        type="radio" 
                        name="popupVehicle" 
                        value="combine" 
                        checked={posPopupForm.vehicleOption === 'combine'} 
                        onChange={() => setPosPopupForm(prev => ({ ...prev, vehicleOption: 'combine' }))} 
                        className="mr-2" 
                      />
                      <div>
                        <div className="font-medium">Combine</div>
                        <div className="text-xs text-gray-500">Single vehicle for all weight</div>
                      </div>
                    </label>
                    <label className="flex items-center cursor-pointer p-3 border-2 rounded-lg transition-all flex-1 justify-center hover:bg-gray-50" style={{ borderColor: posPopupForm.vehicleOption === 'separate' ? '#10b981' : '#e5e7eb' }}>
                      <input 
                        type="radio" 
                        name="popupVehicle" 
                        value="separate" 
                        checked={posPopupForm.vehicleOption === 'separate'} 
                        onChange={() => {
                          const totalWeight = parseFloat(posPopupForm.weight) || 0;
                          const numVehicles = posPopupForm.numVehicles || 1;
                          const weightPerVehicle = totalWeight > 0 && numVehicles > 0 ? totalWeight / numVehicles : 0;
                          
                          setPosPopupForm(prev => {
                            const newVehicles = Array(numVehicles).fill(null).map((_, i) => ({
                              vehicleNumber: '',
                              loadedWeight: totalWeight > 0 ? String(Math.floor(weightPerVehicle * 1000) / 1000) : '',
                              rentPerVehicle: ''
                            }));
                            // Last vehicle gets the remainder
                            if (totalWeight > 0 && newVehicles.length > 0) {
                              const distributed = newVehicles.slice(0, -1).reduce((sum, v) => sum + (parseFloat(v.loadedWeight) || 0), 0);
                              newVehicles[newVehicles.length - 1].loadedWeight = String((totalWeight - distributed).toFixed(3));
                            }
                            return { ...prev, vehicleOption: 'separate', vehicles: newVehicles };
                          });
                        }} 
                        className="mr-2" 
                      />
                      <div>
                        <div className="font-medium">Separate</div>
                        <div className="text-xs text-gray-500">Multiple vehicles with individual weights</div>
                      </div>
                    </label>
                  </div>
                </div>
                {posPopupForm.vehicleOption === 'separate' && (
                  <>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Number of vehicles</label>
                      <input
                        type="number"
                        min={1}
                        max={POPUP_MAX_VEHICLES}
                        value={posPopupForm.numVehicles}
                        onChange={(e) => setPosPopupNumVehicles(e.target.value)}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500"
                      />
                      <p className="text-xs text-gray-500 mt-1">Min 1, max {POPUP_MAX_VEHICLES}</p>
                    </div>
                    {posPopupForm.vehicles.map((v, i) => {
                      // Calculate remaining weight to distribute
                      const remainingWeight = totalWeight - posPopupForm.vehicles.slice(0, i).reduce((sum, veh) => sum + (parseFloat(veh.loadedWeight) || 0), 0);
                      const suggestedWeight = i === posPopupForm.vehicles.length - 1 && posPopupForm.vehicles.length > 1 
                        ? remainingWeight 
                        : Math.floor(remainingWeight / (posPopupForm.vehicles.length - i) * 100) / 100;
                      
                      return (
                        <div key={i} className="p-3 bg-gray-50 rounded-lg border space-y-2">
                          <div className="flex justify-between items-center">
                            <div className="text-sm font-medium">Vehicle {i + 1}</div>
                            {i === posPopupForm.vehicles.length - 1 && posPopupForm.vehicles.length > 1 && remainingWeight > 0 && !v.loadedWeight && (
                              <button
                                type="button"
                                onClick={() => {
                                  const u = [...posPopupForm.vehicles];
                                  u[i] = { ...u[i], loadedWeight: String(suggestedWeight) };
                                  setPosPopupForm(prev => ({ ...prev, vehicles: u }));
                                }}
                                className="text-xs text-blue-600 hover:text-blue-700 font-medium"
                              >
                                Auto-fill remaining ({suggestedWeight.toFixed(3)} kg)
                              </button>
                            )}
                          </div>
                          <div className="grid grid-cols-3 gap-2">
                            <div>
                              <label className="block text-xs text-gray-600">Vehicle number *</label>
                              <input
                                type="text"
                                value={v.vehicleNumber}
                                onChange={(e) => { const u = [...posPopupForm.vehicles]; u[i] = { ...u[i], vehicleNumber: e.target.value }; setPosPopupForm(prev => ({ ...prev, vehicles: u })); }}
                                onBlur={(e) => setPosPopupForm(prev => { const u = [...prev.vehicles]; u[i] = { ...u[i], vehicleNumber: (e.target.value || '').trim() }; return { ...prev, vehicles: u }; })}
                                placeholder="e.g. ABC-123"
                                className={`w-full px-2 py-1.5 text-sm border rounded focus:ring-1 focus:ring-blue-500 ${vehicleErrors[i]?.vehicleNumber ? 'border-red-400 bg-red-50/30' : 'border-gray-300'}`}
                                list={`vehicle-suggestions-${i}`}
                              />
                              <datalist id={`vehicle-suggestions-${i}`}>
                                {vehicles.slice(0, 10).map(veh => (
                                  <option key={veh.id} value={veh.plateNumber || veh.plate_number || ''} />
                                ))}
                              </datalist>
                              {vehicleErrors[i]?.vehicleNumber && <p className="text-xs text-red-600 mt-0.5">{vehicleErrors[i].vehicleNumber}</p>}
                            </div>
                            <div>
                              <label className="block text-xs text-gray-600">Loaded weight (kg) *</label>
                              <input
                                type="text"
                                inputMode="decimal"
                                value={v.loadedWeight}
                                onChange={(e) => {
                                  const newWeight = sanitizeLoadedWeight(e.target.value);
                                  const w = parseFloat(newWeight) || 0;
                                  // Business Rule: Individual vehicle weight cannot exceed total weight
                                  const maxAllowed = totalWeight;
                                  const clampedWeight = w > maxAllowed ? maxAllowed : w;
                                  const finalWeight = clampedWeight !== w ? String(maxAllowed) : newWeight;
                                  
                                  const u = [...posPopupForm.vehicles];
                                  u[i] = { ...u[i], loadedWeight: finalWeight };
                                  setPosPopupForm(prev => ({ ...prev, vehicles: u }));
                                }}
                                onBlur={(e) => {
                                  const w = parseFloat(e.target.value) || 0;
                                  if (w > totalWeight) {
                                    const u = [...posPopupForm.vehicles];
                                    u[i] = { ...u[i], loadedWeight: String(totalWeight) };
                                    setPosPopupForm(prev => ({ ...prev, vehicles: u }));
                                  }
                                }}
                                placeholder="0"
                                max={totalWeight > 0 ? totalWeight : undefined}
                                className={`w-full px-2 py-1.5 text-sm border rounded focus:ring-1 focus:ring-blue-500 ${vehicleErrors[i]?.loadedWeight ? 'border-red-400 bg-red-50/30' : 'border-gray-300'}`}
                              />
                              {vehicleErrors[i]?.loadedWeight && <p className="text-xs text-red-600 mt-0.5">{vehicleErrors[i].loadedWeight}</p>}
                              {!vehicleErrors[i]?.loadedWeight && remainingWeight > 0 && (
                                <p className="text-xs text-gray-400 mt-0.5">Remaining: {remainingWeight.toFixed(3)} kg (max: {totalWeight.toFixed(3)} kg)</p>
                              )}
                            </div>
                            <div>
                              <label className="block text-xs text-gray-600">Vehicle Rent</label>
                              <input
                                type="text"
                                inputMode="decimal"
                                value={v.rentPerVehicle}
                                onChange={(e) => { const u = [...posPopupForm.vehicles]; u[i] = { ...u[i], rentPerVehicle: sanitizeRent(e.target.value) }; setPosPopupForm(prev => ({ ...prev, vehicles: u })); }}
                                placeholder="0"
                                className={`w-full px-2 py-1.5 text-sm border rounded focus:ring-1 focus:ring-blue-500 ${vehicleErrors[i]?.rentPerVehicle ? 'border-red-400 bg-red-50/30' : 'border-gray-300'}`}
                              />
                              {vehicleErrors[i]?.rentPerVehicle && <p className="text-xs text-red-600 mt-0.5">{vehicleErrors[i].rentPerVehicle}</p>}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Who pays rent?</label>
                      <select value={posPopupForm.rentPayer} onChange={(e) => setPosPopupForm(prev => ({ ...prev, rentPayer: e.target.value }))} className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500">
                        <option value="owner">1. You</option>
                        <option value="customer">2. Customer</option>
                        <option value="supplier">3. Supplier</option>
                        <option value="pay_from_customer">4. Pay from customer account</option>
                        <option value="pay_from_supplier">5. Pay from supplier account</option>
                      </select>
                    </div>
                    {totalWeight > 0 && (
                      <div className={`p-3 rounded-lg border text-sm font-medium ${loadedSumValid ? 'bg-green-50 border-green-300 text-green-800' : 'bg-amber-50 border-amber-300 text-amber-800'}`}>
                        <div className="flex items-center justify-between">
                          <span>Sum of loaded weights:</span>
                          <span className="font-bold">{totalLoaded.toFixed(3)} kg</span>
                        </div>
                        <div className="flex items-center justify-between mt-1">
                          <span>Total weight:</span>
                          <span className="font-bold">{totalWeight.toFixed(3)} kg</span>
                        </div>
                        {loadedSumValid ? (
                          <div className="mt-2 text-green-700 flex items-center gap-1">
                            <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                            </svg>
                            Weights match perfectly!
                          </div>
                        ) : (
                          <div className="mt-2 text-amber-700">
                            Difference: {(totalWeight - totalLoaded).toFixed(3)} kg
                          </div>
                        )}
                      </div>
                    )}
                    {vehiclesError && (
                      <div className="p-3 bg-red-50 border border-red-300 rounded-lg">
                        <p className="text-sm text-red-600 font-medium">{vehiclesError}</p>
                      </div>
                    )}
                  </>
                )}
              </div>
              <div className="flex justify-end gap-3 mt-6 pt-4 border-t">
                <button type="button" onClick={() => { setShowPOSItemPopup(false); setPosPopupItem(null); }} className="px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200">Cancel</button>
                <button type="button" onClick={addToCartFromPopup} disabled={!canAdd} className="px-4 py-2 bg-green-600 text-white font-semibold rounded-lg hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed">Add to Cart</button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Truck-wise: Vehicle selection and sale rate modal */}
      {showTruckVehicleModal && posPopupItem && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[60]" onClick={(e) => e.target === e.currentTarget && (setShowTruckVehicleModal(false), setPosPopupItem(null), setSelectedTruckVehicle(null), setTruckVehicleOptions([]), setTruckVehicleRent(''), setSaleRateInput(''))}>
          <div className="bg-white rounded-xl p-6 max-w-md w-full mx-4 shadow-2xl" onClick={e => e.stopPropagation()}>
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-bold text-gray-900">Sell on Truck - {posPopupItem.itemName}</h3>
              <button type="button" onClick={() => { setShowTruckVehicleModal(false); setPosPopupItem(null); setSelectedTruckVehicle(null); setTruckVehicleOptions([]); setTruckVehicleRent(''); setSaleRateInput(''); }} className="p-1 text-gray-400 hover:text-gray-600 rounded">×</button>
            </div>
            
            {truckVehicleOptions.length > 1 && !selectedTruckVehicle && (
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">Select Vehicle *</label>
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {truckVehicleOptions.map((vehicle, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        setSelectedTruckVehicle(vehicle);
                      }}
                      className="w-full p-3 text-left border-2 rounded-lg hover:border-blue-400 transition-all bg-white"
                    >
                      <div className="font-semibold text-gray-900">{vehicle.vehicleNumber}</div>
                      <div className="text-sm text-gray-600 mt-1">
                        Stock: <span className="font-medium">{vehicle.stock.toFixed(2)} kg</span>
                        {vehicle.originalRent > 0 && (
                          <span className="ml-2">· Original rent: {formatCurrency(vehicle.originalRent)}</span>
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
            
            {selectedTruckVehicle && (
              <>
                <div className="mb-4 p-3 bg-blue-50 rounded-lg border border-blue-200">
                  <div className="font-semibold text-blue-900">{selectedTruckVehicle.vehicleNumber}</div>
                  <div className="text-sm text-blue-700 mt-1">
                    Available stock: <span className="font-semibold">{selectedTruckVehicle.stock.toFixed(2)} kg</span>
                    {selectedTruckVehicle.originalRent > 0 && (
                      <span className="ml-2">· Original rent: {formatCurrency(selectedTruckVehicle.originalRent)}</span>
                    )}
                  </div>
                </div>
                
                <div className="mb-4">
                  <label className="block text-sm font-medium text-gray-700 mb-1">Sale rate (price per kg) *</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={saleRateInput}
                    onChange={(e) => setSaleRateInput(sanitizeNumeric(e.target.value))}
                    onBlur={() => setSaleRateInput(s => { const n = parseFloat(sanitizeNumeric(s)); return (Number.isNaN(n) || n < POPUP_RATE_MIN) ? '' : String(Math.max(POPUP_RATE_MIN, n)); })}
                    placeholder="0"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    autoFocus
                  />
                  <p className="text-xs text-gray-500 mt-1">Min {POPUP_RATE_MIN}</p>
                </div>
                
                {saleRateInput && parseFloat(saleRateInput) >= POPUP_RATE_MIN && (
                  <div className="mb-4 p-3 bg-blue-50 rounded-lg border border-blue-200">
                    <div className="flex justify-between items-center">
                      <span className="text-sm font-medium text-blue-900">Items Total</span>
                      <span className="font-bold text-blue-900">{formatCurrency((selectedTruckVehicle.stock || 0) * parseFloat(saleRateInput))}</span>
                    </div>
                    <div className="text-xs text-blue-700 mt-1">{selectedTruckVehicle.stock.toFixed(2)} kg × {formatCurrency(parseFloat(saleRateInput))}/kg</div>
                    {selectedTruckVehicle.originalRent > 0 && (
                      <div className="text-xs text-blue-600 mt-2 pt-2 border-t border-blue-200">
                        Original rent: {formatCurrency(selectedTruckVehicle.originalRent)} (will be set in payment form)
                      </div>
                    )}
                  </div>
                )}
                
                <div className="flex gap-3">
                  <button 
                    type="button" 
                    onClick={() => { 
                      setShowTruckVehicleModal(false); 
                      setPosPopupItem(null); 
                      setSelectedTruckVehicle(null); 
                      setTruckVehicleOptions([]); 
                      setTruckVehicleRent(''); 
                      setSaleRateInput(''); 
                    }} 
                    className="flex-1 px-4 py-2 bg-gray-200 text-gray-800 rounded-lg hover:bg-gray-300"
                  >
                    Cancel
                  </button>
                  <button 
                    type="button" 
                    onClick={handleAddTruckItemToCart} 
                    disabled={!saleRateInput || parseFloat(saleRateInput) < POPUP_RATE_MIN} 
                    className="flex-1 px-4 py-2 bg-blue-600 text-white font-semibold rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Add to Cart
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Truck-wise: Sale rate modal for whole trucks */}
      {showSaleRateModal && selectedTruckForSale && !posPopupItem && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[60]" onClick={(e) => e.target === e.currentTarget && (setShowSaleRateModal(false), setSelectedTruckForSale(null), setSaleRateInput(''))}>
          <div className="bg-white rounded-xl p-6 max-w-lg w-full mx-4 shadow-2xl max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-bold text-gray-900">Add truck to cart</h3>
              <button type="button" onClick={() => { setShowSaleRateModal(false); setSelectedTruckForSale(null); setSaleRateInput(''); }} className="p-1 text-gray-400 hover:text-gray-600 rounded">×</button>
            </div>
            <div className="mb-4 p-3 bg-slate-50 rounded-lg">
              <div className="font-semibold text-slate-900">{selectedTruckForSale.vehicleNumber}</div>
              <div className="text-sm text-slate-600 mt-1">{Math.round(selectedTruckForSale.totalWeight || 0)} kg · {(selectedTruckForSale.items || []).length} item(s)</div>
              {(selectedTruckForSale.vehicle?.driverName || selectedTruckForSale.vehicle?.driver_name) && (
                <div className="text-xs text-slate-500 mt-1">Driver: {selectedTruckForSale.vehicle.driverName || selectedTruckForSale.vehicle.driver_name}</div>
              )}
            </div>
            <div className="mb-4 max-h-40 overflow-y-auto border rounded-lg">
              <table className="min-w-full text-sm">
                <thead className="bg-slate-100 sticky top-0">
                  <tr>
                    <th className="px-3 py-2 text-left font-medium text-slate-700">Item</th>
                    <th className="px-3 py-2 text-right font-medium text-slate-700">Weight</th>
                    <th className="px-3 py-2 text-right font-medium text-slate-700">Price/kg</th>
                  </tr>
                </thead>
                <tbody>
                  {(selectedTruckForSale.items || []).map((item, i) => (
                    <tr key={i} className="border-t border-slate-200">
                      <td className="px-3 py-2 text-slate-900">{item.itemName}</td>
                      <td className="px-3 py-2 text-right text-slate-600">{Math.round(parseFloat(item.weight) || 0)} kg</td>
                      <td className="px-3 py-2 text-right text-slate-600">{formatCurrency(item.unitPrice || 0)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {selectedTruckForSale.averageRate > 0 && (
              <p className="text-xs text-slate-500 mb-2">Avg purchase rate: {formatCurrency(selectedTruckForSale.averageRate)}/kg</p>
            )}
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-1">Sale rate (price per kg) *</label>
              <input
                type="text"
                inputMode="decimal"
                value={saleRateInput}
                onChange={(e) => setSaleRateInput(sanitizeNumeric(e.target.value))}
                onBlur={() => setSaleRateInput(s => { const n = parseFloat(sanitizeNumeric(s)); return (Number.isNaN(n) || n < POPUP_RATE_MIN) ? '' : String(Math.max(POPUP_RATE_MIN, n)); })}
                placeholder="0"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500"
                autoFocus
                onKeyDown={(e) => { if (e.key === 'Enter' && saleRateInput && parseFloat(saleRateInput) >= POPUP_RATE_MIN) handleAddTruckToCart(); }}
              />
            </div>
            {saleRateInput && parseFloat(saleRateInput) >= POPUP_RATE_MIN && (
              <div className="mb-4 p-3 bg-green-50 rounded-lg border border-green-200">
                <div className="flex justify-between items-center">
                  <span className="text-sm font-medium text-green-900">Total</span>
                  <span className="font-bold text-green-900">{formatCurrency((selectedTruckForSale.totalWeight || 0) * parseFloat(saleRateInput))}</span>
                </div>
                <div className="text-xs text-green-700 mt-1">{Math.round(selectedTruckForSale.totalWeight || 0)} kg × {formatCurrency(parseFloat(saleRateInput))}/kg</div>
              </div>
            )}
            <div className="flex gap-3">
              <button type="button" onClick={() => { setShowSaleRateModal(false); setSelectedTruckForSale(null); setSaleRateInput(''); }} className="flex-1 px-4 py-2 bg-gray-200 text-gray-800 rounded-lg hover:bg-gray-300">Cancel</button>
              <button type="button" onClick={handleAddTruckToCart} disabled={!saleRateInput || parseFloat(saleRateInput) < POPUP_RATE_MIN} className="flex-1 px-4 py-2 bg-green-600 text-white font-semibold rounded-lg hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed">Add to Cart</button>
            </div>
          </div>
        </div>
      )}

      {/* Vehicle Info modal */}
      {showVehicleInfoModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[60]" onClick={(e) => e.target === e.currentTarget && setShowVehicleInfoModal(false)}>
          <div className="bg-white rounded-xl p-6 max-w-md w-full mx-4 shadow-2xl max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <h3 className="text-lg font-bold text-gray-900 mb-4">Vehicle Information</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Number of vehicles</label>
                <input
                  type="number"
                  min={1}
                  max={POPUP_MAX_VEHICLES}
                  value={formData.numVehicles}
                  onChange={(e) => setFormDataNumVehicles(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500"
                />
                <p className="text-xs text-gray-500 mt-1">Min 1, max {POPUP_MAX_VEHICLES}</p>
              </div>
              {formData.vehicles.map((v, i) => (
                <div key={i} className="p-3 bg-gray-50 rounded-lg border space-y-2">
                  <div className="text-sm font-medium">Vehicle {i + 1}</div>
                  <div className="space-y-2">
                    <div>
                      <label className="block text-xs text-gray-600 mb-1">Vehicle number *</label>
                      <input
                        type="text"
                        value={v.vehicleNumber}
                        onChange={(e) => {
                          const u = [...formData.vehicles];
                          u[i] = { ...u[i], vehicleNumber: e.target.value };
                          setFormData(prev => ({ ...prev, vehicles: u }));
                        }}
                        onBlur={(e) => {
                          setFormData(prev => {
                            const u = [...prev.vehicles];
                            u[i] = { ...u[i], vehicleNumber: (e.target.value || '').trim() };
                            return { ...prev, vehicles: u };
                          });
                        }}
                        placeholder="e.g. ABC-123"
                        className="w-full px-2 py-1.5 text-sm border border-gray-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-gray-600 mb-1">Vehicle Rent</label>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={v.rentPerVehicle}
                        onChange={(e) => {
                          const u = [...formData.vehicles];
                          u[i] = { ...u[i], rentPerVehicle: sanitizeRent(e.target.value) };
                          setFormData(prev => ({ ...prev, vehicles: u }));
                        }}
                        placeholder="0"
                        className="w-full px-2 py-1.5 text-sm border border-gray-300 rounded-lg"
                      />
                    </div>
                  </div>
                </div>
              ))}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Who pays rent?</label>
                <select value={formData.rentPayer} onChange={(e) => setFormData(prev => ({ ...prev, rentPayer: e.target.value }))} className="w-full px-3 py-2 border border-gray-300 rounded-lg">
                  <option value="owner">1. You</option>
                  <option value="customer">2. Customer</option>
                  <option value="supplier">3. Supplier</option>
                  <option value="pay_from_customer">4. Pay from customer account</option>
                  <option value="pay_from_supplier">5. Pay from supplier account</option>
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2 mt-6">
              <button type="button" onClick={() => setShowVehicleInfoModal(false)} className="px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200">Close</button>
              <button type="button" onClick={() => { 
                setShowVehicleInfoModal(false);
                // After saving vehicle info, check if we can proceed with sale
                // The vehicle info is now in formData, so items without vehicle will use formData.vehicleNumber
                setTimeout(() => {
                  // Check if all validations pass, then proceed
                  if (cart.length > 0 && formData.customerId) {
                    const itemsPaymentType = formData.itemsPaymentType || formData.paymentType;
                    if (itemsPaymentType === 'credit' && !formData.itemsPaymentAccountId && !formData.bank_account_id) {
                      // Still need payment account
                      return;
                    }
                    handleProcessSale();
                  }
                }, 100);
              }} className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700">Save & Continue</button>
            </div>
          </div>
        </div>
      )}

      {/* Payment Summary modal */}
      {showPaymentSummaryModal && (() => {
        const itemsTotal = cart.reduce((s, i) => s + (i.subtotal || 0), 0);
        const cartRent = cart.reduce((s, i) => s + (parseFloat(i.vehicleRent) || 0), 0);
        const formRent = formData.vehicles.reduce((s, v) => s + (parseFloat(v.rentPerVehicle) || 0), 0);
        const rentTotal = cartRent + formRent;
        const grandTotal = calculateCartTotal();
        const customerForSummary = (customers || []).find(c => c && (c.id || c.customer_id) == formData.customerId);
        const hasTruckSale = (cart || []).some(i => (i.vehicleNumber || '').toString().trim());
        
        // Check if rent was paid at purchase time for vehicles in cart
        const checkRentPaidAtPurchase = () => {
          // Get all vehicle numbers from cart
          const cartVehicleNumbers = new Set();
          cart.forEach(item => {
            if (item.vehicleNumber && (item.vehicleNumber || '').trim()) {
              cartVehicleNumbers.add((item.vehicleNumber || '').trim().toLowerCase());
            }
          });
          
          // Also check form-level vehicle
          if (formData.vehicleNumber && (formData.vehicleNumber || '').trim()) {
            cartVehicleNumbers.add((formData.vehicleNumber || '').trim().toLowerCase());
          }
          
          if (cartVehicleNumbers.size === 0) return false;
          
          // Check purchases to see if rent was paid at purchase time
          for (const purchase of (purchases || [])) {
            // Check if this purchase has rent paid by business owner
            const rentPayer = purchase.rentPayer || purchase.rent_payer;
            const rentPaymentType = purchase.rentPaymentType || purchase.rent_payment_type;
            
            // If business owner paid rent at purchase (immediate payment), rent was already paid
            if (rentPayer === 'owner' && rentPaymentType === 'immediate') {
              // Check if this purchase has trucks matching our cart vehicles
              if (purchase.trucks && Array.isArray(purchase.trucks)) {
                for (const truck of purchase.trucks) {
                  const vNum = (truck.vehicleNumber || '').trim().toLowerCase();
                  if (cartVehicleNumbers.has(vNum)) {
                    return true; // Rent was paid at purchase for this vehicle
                  }
                }
              }
            }
          }
          
          return false; // Rent was not paid at purchase
        };
        
        const rentPaidAtPurchase = checkRentPaidAtPurchase();
        const currentRentPayer = summaryFormData.rentPayer || formData.rentPayer || (cart.find(item => item.rentPayer)?.rentPayer) || 'owner';
        const shouldShowRentPayment = (currentRentPayer === 'owner' || cart.some(item => item.rentPayer === 'owner')) && !rentPaidAtPurchase;

        // Calculate dynamic values for summary
        const receiveAmount = summaryFormData.receiveAmount || itemsTotal;
        const actualReceiveAmount = summaryFormData.receiveType === 'receive_now' ? receiveAmount : 0;
        const rentPayAmount = summaryFormData.rentAmount || rentTotal;
        const actualRentPayAmount = (summaryFormData.rentPayType === 'pay_now' && currentRentPayer === 'owner') ? rentPayAmount : 0;
        const actualTruckRentPayAmount = (hasTruckSale && summaryFormData.truckRentOption === 'pay_more') ? (parseFloat(summaryFormData.truckRentAmount) || 0) : 0;
        
        // Customer balance calculations (customer = write on bill only; pay_from_customer = we add to customer – they owe us)
        const customerCurrentBalance = customerForSummary?.current_balance || customerForSummary?.currentBalance || 0;
        const payFromCustRent = (formData.rentPayer === 'pay_from_customer' && rentTotal > 0) ? (parseFloat(summaryFormData.rentAmount) || rentTotal) : 0;
        const rentAmountForCustomer = payFromCustRent;
        
        // Calculate balance offset when receiving payment
        // When receiving payment, it first offsets existing balance, then applies to new sale
        let balanceAfterOffset = customerCurrentBalance;
        let amountUsedToSettleBalance = 0;
        let remainingReceivedAmount = 0;
        
        if (summaryFormData.receiveType === 'receive_now' && actualReceiveAmount > 0) {
          // Received amount first settles existing balance
          if (customerCurrentBalance > 0) {
            // Positive balance = Receivable (they owe us)
            // Received amount reduces what they owe
            amountUsedToSettleBalance = Math.min(actualReceiveAmount, customerCurrentBalance);
            balanceAfterOffset = customerCurrentBalance - amountUsedToSettleBalance;
            remainingReceivedAmount = actualReceiveAmount - amountUsedToSettleBalance;
          } else if (customerCurrentBalance < 0) {
            // Negative balance = Payable (we owe them)
            // Received amount increases what we owe (reduces the negative)
            amountUsedToSettleBalance = Math.min(actualReceiveAmount, Math.abs(customerCurrentBalance));
            balanceAfterOffset = customerCurrentBalance + amountUsedToSettleBalance;
            remainingReceivedAmount = actualReceiveAmount - amountUsedToSettleBalance;
          } else {
            // Zero balance
            remainingReceivedAmount = actualReceiveAmount;
          }
        }
        
        // Calculate items credit amount based on payment type
        // If "Receive Now": remaining received amount goes to new sale, rest is credit
        // If "Credit": add full itemsTotal
        const itemsCreditAmount = summaryFormData.receiveType === 'receive_now' 
          ? Math.max(0, itemsTotal - remainingReceivedAmount)  // Credit portion after received amount
          : itemsTotal;  // Full amount as credit
        
        // New balance = balance after offset + new sale credit + rent (rentAmountForCustomer is 0 or negative for pay_from_customer)
        const totalAmountToAddToCustomer = itemsCreditAmount + rentAmountForCustomer;
        const customerNewBalance = BalanceHelper.addSale(balanceAfterOffset, totalAmountToAddToCustomer);
        const customerBalanceType = BalanceHelper.getBalanceType('customer', customerCurrentBalance);
        const customerBalanceColor = `text-${BalanceHelper.getBalanceColor('customer', customerCurrentBalance)}-600`;
        const customerNewBalanceType = BalanceHelper.getBalanceType('customer', customerNewBalance);
        const customerNewBalanceColor = `text-${BalanceHelper.getBalanceColor('customer', customerNewBalance)}-600`;
        
        // Receiving account calculations
        const receivingAccount = summaryFormData.receiveType === 'receive_now' && summaryFormData.receivingAccountId
          ? (bankAccounts || []).find(b => String(b.id) === String(summaryFormData.receivingAccountId))
          : null;
        const receivingAccountCurrentBalance = receivingAccount?.currentBalance || receivingAccount?.current_balance || 0;
        const receivingAccountNewBalance = receivingAccount ? receivingAccountCurrentBalance + actualReceiveAmount : null;
        
        // Rent payment account calculations
        const rentPaymentAccount = (summaryFormData.rentPayType === 'pay_now' && summaryFormData.rentPaymentAccountId)
          ? (bankAccounts || []).find(b => String(b.id) === String(summaryFormData.rentPaymentAccountId))
          : null;
        const rentPaymentAccountCurrentBalance = rentPaymentAccount?.currentBalance || rentPaymentAccount?.current_balance || 0;
        const rentPaymentAccountNewBalance = rentPaymentAccount ? rentPaymentAccountCurrentBalance - actualRentPayAmount : null;

        return (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[60]" onClick={(e) => e.target === e.currentTarget && setShowPaymentSummaryModal(false)}>
          <div className="bg-white rounded-xl p-6 max-w-6xl w-full mx-4 shadow-2xl max-h-[90vh] overflow-hidden flex flex-col" onClick={e => e.stopPropagation()}>
            <h3 className="text-lg font-bold text-gray-900 mb-4">Confirm Payments</h3>
            
            <div className="flex-1 overflow-y-auto">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* LEFT SIDE - FORM INPUTS */}
                <div className="space-y-4">
                  {/* Receive Amount */}
                  <div className="p-4 bg-emerald-50 rounded-lg border border-emerald-200">
                    <h4 className="font-semibold text-gray-900 mb-3 text-sm">Items Payment</h4>
                    <div className="mb-3">
                      <div className="text-xs text-gray-600 mb-2">Total Items Amount: <span className="font-semibold text-gray-900">{formatCurrency(itemsTotal)}</span></div>
                    </div>
                    <div className="flex gap-4 mb-3">
                      <label className="flex items-center text-sm cursor-pointer">
                        <input type="radio" name="receiveType" value="receive_now" checked={summaryFormData.receiveType === 'receive_now'} onChange={(e) => setSummaryFormData(prev => ({ ...prev, receiveType: e.target.value }))} className="mr-2" />
                        <span>Receive Now</span>
                      </label>
                      <label className="flex items-center text-sm cursor-pointer">
                        <input type="radio" name="receiveType" value="credit" checked={summaryFormData.receiveType === 'credit'} onChange={(e) => setSummaryFormData(prev => ({ ...prev, receiveType: e.target.value }))} className="mr-2" />
                        <span>Credit</span>
                      </label>
                    </div>
                    {summaryFormData.receiveType === 'receive_now' && (
                      <div className="space-y-3">
                        <div>
                          <label className="block text-xs font-medium text-gray-700 mb-1">Amount to Receive (optional for partial payment)</label>
                          <input
                            type="text"
                            inputMode="decimal"
                            value={summaryFormData.receiveAmount || ''}
                            onChange={(e) => {
                              const val = e.target.value.replace(/[^\d.]/g, '');
                              const parts = val.split('.');
                              const sanitized = parts.length > 2 ? parts[0] + '.' + parts.slice(1).join('') : val;
                              setSummaryFormData(prev => ({ ...prev, receiveAmount: sanitized ? parseFloat(sanitized) : 0 }));
                            }}
                            placeholder={`Default: ${formatCurrency(itemsTotal)}`}
                            className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500"
                          />
                          <p className="text-xs text-gray-500 mt-1">Leave empty to receive full amount</p>
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-gray-700 mb-1">Select Receiving Account *</label>
                          <select value={summaryFormData.receivingAccountId} onChange={(e) => setSummaryFormData(prev => ({ ...prev, receivingAccountId: e.target.value }))} className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500">
                            <option value="">Choose account</option>
                            {(bankAccounts || []).map(b => <option key={b.id} value={b.id}>{b.accountName || b.name || (b.account_type === 'cash' ? 'Cash' : (b.account_type === 'bank' ? 'Bank Account' : 'Account'))}</option>)}
                          </select>
                          {summaryFormData.receivingAccountId && receivingAccount && (
                            <p className="text-xs text-emerald-700 mt-1 font-medium">Current Balance: {formatCurrency(receivingAccountCurrentBalance)}</p>
                          )}
                        </div>
                      </div>
                    )}
                    {summaryFormData.receiveType === 'credit' && (
                      <div className="text-xs text-gray-600 bg-gray-100 p-2 rounded">
                        Amount will be added to customer account as credit
                      </div>
                    )}
                  </div>

                  {/* Unified Rent & Rent Payment Section */}
                  {rentTotal > 0 && (
                    <div className="p-4 bg-amber-50 rounded-lg border border-amber-200">
                      <h4 className="font-semibold text-gray-900 mb-3 text-sm">Rent & Rent Payment</h4>
                      <div className="mb-3">
                        <div className="text-xs text-gray-600 mb-2">Total Rent: <span className="font-semibold text-gray-900">{formatCurrency(rentTotal)}</span></div>
                        {hasTruckSale && (
                          <p className="text-xs text-gray-600 mb-2">Truck sale: Set rent amount (same as original or pay more).</p>
                        )}
                      </div>
                      
                      {/* For truck sales: Rent amount option (Already paid / Pay more) */}
                      {hasTruckSale && (
                        <div className="mb-4">
                          <label className="block text-xs font-medium text-gray-700 mb-2">Rent Amount</label>
                          <div className="flex gap-4 mb-3">
                            {rentPaidAtPurchase ? (
                              <label className="flex items-center text-sm cursor-pointer">
                                <input type="radio" name="truckRentOption" value="already_paid" checked={summaryFormData.truckRentOption === 'already_paid'} onChange={(e) => setSummaryFormData(prev => ({ ...prev, truckRentOption: e.target.value, truckRentAmount: 0, truckRentPaymentAccountId: '' }))} className="mr-2" />
                                <span>Same rent (already paid)</span>
                              </label>
                            ) : (
                              <label className="flex items-center text-sm cursor-pointer">
                                <input type="radio" name="truckRentOption" value="pay_more" checked={summaryFormData.truckRentOption === 'pay_more'} onChange={(e) => setSummaryFormData(prev => ({ ...prev, truckRentOption: e.target.value }))} className="mr-2" />
                                <span>Pay rent (Rs {formatCurrency(rentTotal)})</span>
                              </label>
                            )}
                            {rentPaidAtPurchase && (
                              <label className="flex items-center text-sm cursor-pointer">
                                <input type="radio" name="truckRentOption" value="pay_more" checked={summaryFormData.truckRentOption === 'pay_more'} onChange={(e) => setSummaryFormData(prev => ({ ...prev, truckRentOption: e.target.value }))} className="mr-2" />
                                <span>Pay more</span>
                              </label>
                            )}
                          </div>
                          {summaryFormData.truckRentOption === 'pay_more' && (
                            <>
                              {rentPaidAtPurchase && (
                                <div className="mb-3">
                                  <label className="block text-xs font-medium text-gray-700 mb-1">Additional Rent Amount</label>
                                  <input
                                    type="text"
                                    inputMode="decimal"
                                    value={summaryFormData.truckRentAmount || ''}
                                    onChange={(e) => {
                                      const val = e.target.value.replace(/[^\d.]/g, '');
                                      const parts = val.split('.');
                                      const sanitized = parts.length > 2 ? parts[0] + '.' + parts.slice(1).join('') : val;
                                      setSummaryFormData(prev => ({ ...prev, truckRentAmount: sanitized ? parseFloat(sanitized) : 0 }));
                                    }}
                                    placeholder="0"
                                    className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-amber-500"
                                  />
                                  <p className="text-xs text-gray-500 mt-1">Enter additional amount to pay on top of the already paid rent</p>
                                </div>
                              )}
                              
                              {/* Who will pay rent - Show when pay_more is selected AND rent was not paid at purchase, OR when pay_more is selected for additional rent */}
                              {(!rentPaidAtPurchase || summaryFormData.truckRentAmount > 0) && (
                                <div className="mb-3">
                                  <label className="block text-xs font-medium text-gray-700 mb-2">Who Will Pay Rent?</label>
                                  <select
                                    value={summaryFormData.rentPayer || 'owner'}
                                    onChange={(e) => setSummaryFormData(prev => ({ ...prev, rentPayer: e.target.value }))}
                                    className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-amber-500"
                                  >
                                    <option value="owner">1. You</option>
                                    <option value="customer">2. Customer</option>
                                    <option value="supplier">3. Supplier</option>
                                    <option value="pay_from_customer">4. Pay from customer account</option>
                                    <option value="pay_from_supplier">5. Pay from supplier account</option>
                                  </select>
                                  {(summaryFormData.rentPayer === 'pay_from_customer' || summaryFormData.rentPayer === 'pay_from_supplier') && (
                                    <div className="mt-2 p-2 bg-amber-50 border border-amber-200 rounded text-xs text-amber-800">
                                      Business pays from own account; rent payable by {summaryFormData.rentPayer === 'pay_from_customer' ? 'customer' : 'supplier'} → we {summaryFormData.rentPayer === 'pay_from_customer' ? 'add to customer' : 'deduct from supplier'}. Select account and amount below.
                                    </div>
                                  )}
                                </div>
                              )}
                            </>
                          )}
                        </div>
                      )}
                      
                      {/* Rent: Pay from customer/supplier account – account + amount */}
                      {vehicleRent > 0 && !rentPaidAtPurchase && (summaryFormData.rentPayer === 'pay_from_customer' || summaryFormData.rentPayer === 'pay_from_supplier') && (
                        <div className="mb-3 space-y-2">
                          <label className="block text-xs font-medium text-gray-700">Rent payment from business</label>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <div>
                              <label className="block text-xs text-gray-600 mb-1">Account *</label>
                              <select
                                value={summaryFormData.rentPaymentAccountId || ''}
                                onChange={(e) => setSummaryFormData(prev => ({ ...prev, rentPaymentAccountId: e.target.value }))}
                                className="w-full px-2 py-1.5 text-sm border border-gray-300 rounded-lg"
                              >
                                <option value="">Choose account</option>
                                {(bankAccounts || []).map(b => (
                                  <option key={b.id} value={b.id}>{b.accountName || b.name || (b.account_type === 'cash' ? 'Cash' : 'Account')} – {formatCurrency(b.currentBalance ?? b.current_balance ?? 0)}</option>
                                ))}
                              </select>
                            </div>
                            <div>
                              <label className="block text-xs text-gray-600 mb-1">Amount *</label>
                              <input
                                type="text"
                                inputMode="decimal"
                                value={summaryFormData.rentAmount ?? ''}
                                onChange={(e) => {
                                  const v = e.target.value.replace(/[^\d.]/g, '');
                                  const parts = v.split('.');
                                  const s = parts.length > 2 ? parts[0] + '.' + parts.slice(1).join('') : v;
                                  setSummaryFormData(prev => ({ ...prev, rentAmount: s ? parseFloat(s) : 0 }));
                                }}
                                placeholder={`Max: ${formatCurrency(vehicleRent)}`}
                                className="w-full px-2 py-1.5 text-sm border border-gray-300 rounded-lg"
                              />
                            </div>
                          </div>
                        </div>
                      )}
                      
                      {/* Rent Payment Type - Only show when business pays and rent was NOT paid at purchase */}
                      {shouldShowRentPayment && (
                        <div className="mb-3">
                          <label className="block text-xs font-medium text-gray-700 mb-2">Rent Payment</label>
                          <div className="flex gap-4 mb-3">
                            <label className="flex items-center text-sm cursor-pointer">
                              <input type="radio" name="rentPayType" value="pay_now" checked={summaryFormData.rentPayType === 'pay_now'} onChange={(e) => setSummaryFormData(prev => ({ ...prev, rentPayType: e.target.value }))} className="mr-2" />
                              <span>Pay Now</span>
                            </label>
                            <label className="flex items-center text-sm cursor-pointer">
                              <input type="radio" name="rentPayType" value="credit" checked={summaryFormData.rentPayType === 'credit'} onChange={(e) => setSummaryFormData(prev => ({ ...prev, rentPayType: e.target.value }))} className="mr-2" />
                              <span>Credit</span>
                            </label>
                          </div>
                          {summaryFormData.rentPayType === 'pay_now' && (
                            <div className="space-y-3">
                              <div>
                                <label className="block text-xs font-medium text-gray-700 mb-1">Amount to Pay {hasTruckSale && summaryFormData.truckRentOption === 'pay_more' ? '(rent + additional)' : '(optional for partial payment)'}</label>
                                <input
                                  type="text"
                                  inputMode="decimal"
                                  value={summaryFormData.rentAmount || ''}
                                  onChange={(e) => {
                                    const val = e.target.value.replace(/[^\d.]/g, '');
                                    const parts = val.split('.');
                                    const sanitized = parts.length > 2 ? parts[0] + '.' + parts.slice(1).join('') : val;
                                    setSummaryFormData(prev => ({ ...prev, rentAmount: sanitized ? parseFloat(sanitized) : 0 }));
                                  }}
                                  placeholder={`Default: ${formatCurrency(rentTotal + (hasTruckSale && summaryFormData.truckRentOption === 'pay_more' ? (parseFloat(summaryFormData.truckRentAmount) || 0) : 0))}`}
                                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-amber-500"
                                />
                                <p className="text-xs text-gray-500 mt-1">Leave empty to pay full amount</p>
                              </div>
                              <div>
                                <label className="block text-xs font-medium text-gray-700 mb-1">Select Payment Account *</label>
                                <select 
                                  value={hasTruckSale && summaryFormData.truckRentOption === 'pay_more' ? (summaryFormData.truckRentPaymentAccountId || summaryFormData.rentPaymentAccountId) : summaryFormData.rentPaymentAccountId} 
                                  onChange={(e) => {
                                    const accId = e.target.value;
                                    if (hasTruckSale && summaryFormData.truckRentOption === 'pay_more') {
                                      setSummaryFormData(prev => ({ ...prev, truckRentPaymentAccountId: accId, rentPaymentAccountId: accId }));
                                    } else {
                                      setSummaryFormData(prev => ({ ...prev, rentPaymentAccountId: accId }));
                                    }
                                  }} 
                                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-amber-500"
                                >
                                  <option value="">Choose account</option>
                                  {(bankAccounts || []).map(b => <option key={b.id} value={b.id}>{b.accountName || b.name || (b.account_type === 'cash' ? 'Cash' : (b.account_type === 'bank' ? 'Bank Account' : 'Account'))}</option>)}
                                </select>
                                {(() => {
                                  const accId = hasTruckSale && summaryFormData.truckRentOption === 'pay_more' ? (summaryFormData.truckRentPaymentAccountId || summaryFormData.rentPaymentAccountId) : summaryFormData.rentPaymentAccountId;
                                  const acc = accId ? (bankAccounts || []).find(b => String(b.id) === String(accId)) : null;
                                  return acc ? <p className="text-xs text-amber-700 mt-1 font-medium">Current Balance: {formatCurrency(acc.currentBalance ?? acc.current_balance ?? 0)}</p> : null;
                                })()}
                              </div>
                            </div>
                          )}
                          {summaryFormData.rentPayType === 'credit' && (
                            <div className="text-xs text-gray-600 bg-gray-100 p-2 rounded">
                              Rent will be recorded as credit (you pay later)
                            </div>
                          )}
                        </div>
                      )}
                      
                      {/* Show message if rent was already paid at purchase */}
                      {rentPaidAtPurchase && currentRentPayer === 'owner' && (
                        <div className="mb-3">
                          <div className="text-xs text-gray-600 bg-green-50 border border-green-200 p-2 rounded">
                            <span className="font-medium text-green-700">Rent was already paid at purchase time.</span>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                  
                  {/* Shipping Address */}
                  <div className="p-4 bg-indigo-50 rounded-lg border border-indigo-200">
                    <h4 className="font-semibold text-gray-900 mb-3 text-sm">Shipping Address</h4>
                    <textarea
                      value={summaryFormData.shippingAddress || ''}
                      onChange={(e) => setSummaryFormData(prev => ({ ...prev, shippingAddress: e.target.value }))}
                      placeholder="Enter shipping address..."
                      rows={3}
                      className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 resize-none"
                    />
                    <p className="text-xs text-gray-500 mt-1">Optional: Enter delivery address for this sale</p>
                  </div>
                </div>

                {/* RIGHT SIDE - DYNAMIC SUMMARY */}
                <div className="space-y-4">
                  {/* Customer & Sale Overview */}
                  <div className="p-4 bg-blue-50 rounded-lg border border-blue-200">
                    <h4 className="font-semibold text-gray-900 mb-3 text-sm">Customer & Sale Overview</h4>
                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between">
                        <span className="text-gray-600">Customer:</span>
                        <span className="font-medium text-gray-900">{customerForSummary?.name || 'Unknown'}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">Current Balance:</span>
                        <span className={`font-medium ${customerBalanceColor}`}>
                          {formatCurrency(Math.abs(customerCurrentBalance))} ({customerBalanceType})
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">Items Count:</span>
                        <span className="font-medium">{cart.length} item(s)</span>
                      </div>
                      <div className="border-t pt-2 space-y-2">
                        <div className="flex justify-between font-semibold">
                          <span className="text-emerald-700">Receive Amount:</span>
                          <span className="text-emerald-600 font-bold">
                            {summaryFormData.receiveType === 'receive_now' 
                              ? formatCurrency(actualReceiveAmount)
                              : formatCurrency(itemsTotal) + ' (Credit)'
                            }
                          </span>
                        </div>
                        {actualRentPayAmount > 0 && (
                          <div className="flex justify-between font-semibold">
                            <span className="text-red-700">Pay Rent:</span>
                            <span className="text-red-600 font-bold">
                              {formatCurrency(actualRentPayAmount)}
                            </span>
                          </div>
                        )}
                        {actualTruckRentPayAmount > 0 && (
                          <div className="flex justify-between font-semibold">
                            <span className="text-slate-700">Truck rent (pay more):</span>
                            <span className="text-slate-800 font-bold">
                              {formatCurrency(actualTruckRentPayAmount)}
                            </span>
                          </div>
                        )}
                        {actualRentPayAmount === 0 && rentTotal > 0 && (
                          <div className="flex justify-between text-xs text-gray-500">
                            <span>Rent Payment:</span>
                            <span>Credit ({formData.rentPayer === 'owner' ? 'You pay later' : formData.rentPayer === 'customer' ? 'Customer' : formData.rentPayer === 'supplier' ? 'Supplier' : formData.rentPayer === 'pay_from_customer' ? 'From customer account' : formData.rentPayer === 'pay_from_supplier' ? 'From supplier account' : formData.rentPayer || 'Not assigned'})</span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Items Details */}
                  <div className="p-4 bg-gray-50 rounded-lg border border-gray-200">
                    <h4 className="font-semibold text-gray-900 mb-3 text-sm">Items Details</h4>
                    <div className="space-y-2 max-h-48 overflow-y-auto">
                      {cart.map((item, idx) => (
                        <div key={item.id} className="space-y-1 border-t pt-2 text-xs first:border-t-0 first:pt-0">
                          <div className="font-medium text-gray-800">{item.itemName}</div>
                          <div className="grid grid-cols-2 gap-2 ml-2">
                            <div className="flex justify-between text-gray-600">
                              <span>Weight:</span>
                              <span>{item.weight} kg</span>
                            </div>
                            <div className="flex justify-between text-gray-600">
                              <span>Rate:</span>
                              <span>{formatCurrency(item.unitPrice)}/kg</span>
                            </div>
                            {((item.vehicleNumber && (item.vehicleNumber || '').trim()) || item.vehicleOption === 'combine') && (
                              <div className="flex justify-between text-blue-600">
                                <span>Vehicle:</span>
                                <span className="font-medium">{item.vehicleOption === 'combine' ? 'Multiple' : item.vehicleNumber}</span>
                              </div>
                            )}
                            {item.vehicleRent && parseFloat(item.vehicleRent) > 0 && (
                              <div className="flex justify-between text-purple-600">
                                <span>Rent:</span>
                                <span className="font-medium">{formatCurrency(parseFloat(item.vehicleRent))}</span>
                              </div>
                            )}
                          </div>
                          <div className="flex justify-between font-semibold text-gray-900 ml-2 border-t pt-1 mt-1">
                            <span>Amount:</span>
                            <span>{formatCurrency(item.subtotal)}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                    <div className="border-t pt-2 mt-2">
                      <div className="flex justify-between text-sm font-semibold">
                        <span>Items Total:</span>
                        <span>{formatCurrency(itemsTotal)}</span>
                      </div>
                      {rentTotal > 0 && (
                        <div className="flex justify-between text-sm font-semibold mt-1">
                          <span>Vehicle Rent:</span>
                          <span className="text-purple-600">{formatCurrency(rentTotal)}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Additional Vehicles (from formData.vehicles) */}
                  {formData.vehicles && formData.vehicles.length > 0 && formData.vehicles.some(v => (v.vehicleNumber || '').trim()) && (
                    <div className="p-4 bg-purple-50 rounded-lg border border-purple-200">
                      <h4 className="font-semibold text-gray-900 mb-3 text-sm">Additional Vehicles</h4>
                      <div className="space-y-2 text-xs">
                        {formData.vehicles.map((v, idx) => {
                          const rent = parseFloat(v.rentPerVehicle) || 0;
                          if (!(v.vehicleNumber || '').trim() && rent === 0) return null;
                          return (
                            <div key={idx} className="flex justify-between">
                              <span className="text-gray-600">{v.vehicleNumber || `Vehicle ${idx + 1}`}:</span>
                              <span className="font-medium">{formatCurrency(rent)}</span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Customer Account Summary */}
                  {customer && (
                    <div className="p-4 bg-gray-50 rounded-lg border border-gray-200">
                      <h5 className="font-medium text-gray-900 mb-3">Customer Account</h5>
                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between">
                          <span className="text-gray-600">Current Balance:</span>
                          <span className={`font-medium ${customerBalanceColor}`}>
                            {formatCurrency(Math.abs(customerCurrentBalance))} ({customerBalanceType})
                          </span>
                        </div>
                        
                        {/* Show balance settlement when receiving payment */}
                        {summaryFormData.receiveType === 'receive_now' && actualReceiveAmount > 0 && customerCurrentBalance !== 0 && (
                          <>
                            <div className="flex justify-between border-t pt-2">
                              <span className="text-gray-600 font-medium">Balance Settlement:</span>
                            </div>
                            {amountUsedToSettleBalance > 0 && (
                              <div className="flex justify-between text-xs ml-2">
                                <span className="text-gray-500">Used to settle balance:</span>
                                <span className="font-medium text-emerald-600">-{formatCurrency(amountUsedToSettleBalance)}</span>
                              </div>
                            )}
                            {amountUsedToSettleBalance > 0 && (
                              <div className="flex justify-between text-xs ml-2">
                                <span className="text-gray-500">Balance after settlement:</span>
                                <span className={`font-medium ${BalanceHelper.getBalanceColor('customer', balanceAfterOffset) === 'green' ? 'text-green-600' : BalanceHelper.getBalanceColor('customer', balanceAfterOffset) === 'red' ? 'text-red-600' : 'text-gray-600'}`}>
                                  {formatCurrency(Math.abs(balanceAfterOffset))} ({BalanceHelper.getBalanceType('customer', balanceAfterOffset)})
                                </span>
                              </div>
                            )}
                            {remainingReceivedAmount > 0 && (
                              <div className="flex justify-between text-xs ml-2">
                                <span className="text-gray-500">Remaining for new sale:</span>
                                <span className="font-medium text-emerald-600">{formatCurrency(remainingReceivedAmount)}</span>
                              </div>
                            )}
                          </>
                        )}
                        
                        {/* New Sale Details */}
                        <div className="flex justify-between border-t pt-2">
                          <span className="text-gray-600 font-medium">New Sale:</span>
                        </div>
                        {summaryFormData.receiveType === 'receive_now' ? (
                          <>
                            <div className="flex justify-between text-xs ml-2">
                              <span className="text-gray-500">Items Total:</span>
                              <span className="font-medium text-gray-700">{formatCurrency(itemsTotal)}</span>
                            </div>
                            {remainingReceivedAmount > 0 && (
                              <div className="flex justify-between text-xs ml-2">
                                <span className="text-gray-500">Applied from received:</span>
                                <span className="font-medium text-emerald-600">-{formatCurrency(Math.min(remainingReceivedAmount, itemsTotal))}</span>
                              </div>
                            )}
                            {itemsCreditAmount > 0 && (
                              <div className="flex justify-between text-xs ml-2">
                                <span className="text-gray-500">Items Credit Amount:</span>
                                <span className="font-medium text-blue-600">+{formatCurrency(itemsCreditAmount)}</span>
                              </div>
                            )}
                            {itemsCreditAmount === 0 && (
                              <div className="flex justify-between text-xs text-gray-500 italic ml-2">
                                <span>Items Payment:</span>
                                <span>Fully paid</span>
                              </div>
                            )}
                          </>
                        ) : (
                          <div className="flex justify-between text-xs ml-2">
                            <span className="text-gray-500">Items Amount (Credit):</span>
                            <span className="font-medium text-blue-600">+{formatCurrency(itemsCreditAmount)}</span>
                          </div>
                        )}
                        {rentAmountForCustomer > 0 && (
                          <div className="flex justify-between">
                            <span className="text-gray-600">Vehicle Rent (Customer Pays):</span>
                            <span className="font-medium text-blue-600">+{formatCurrency(rentAmountForCustomer)}</span>
                          </div>
                        )}
                        {rentTotal > 0 && rentAmountForCustomer === 0 && (
                          <div className="flex justify-between text-xs text-gray-500 italic">
                            <span>Vehicle Rent:</span>
                            <span>Not added ({formData.rentPayer === 'owner' ? 'You pay' : formData.rentPayer === 'customer' ? 'Customer' : formData.rentPayer === 'supplier' ? 'Supplier' : formData.rentPayer === 'pay_from_customer' ? 'From customer account' : formData.rentPayer === 'pay_from_supplier' ? 'From supplier account' : formData.rentPayer || 'Not assigned'})</span>
                          </div>
                        )}
                        <div className="border-t pt-2">
                          <div className="flex justify-between font-bold">
                            <span>New Balance:</span>
                            <span className={`${customerNewBalanceColor}`}>
                              {formatCurrency(Math.abs(customerNewBalance))} ({customerNewBalanceType})
                            </span>
                          </div>
                          <div className="text-xs text-gray-500 mt-1">
                            {customerNewBalanceType === 'Receivable' 
                              ? 'Amount receivable from customer' 
                              : customerNewBalanceType === 'Payable'
                              ? 'Amount payable to customer'
                              : 'Balance settled'
                            }
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Receiving Account Summary (Dynamic) */}
                  {summaryFormData.receiveType === 'receive_now' && receivingAccount && (
                    <div className="p-4 bg-emerald-50 rounded-lg border border-emerald-200">
                      <h5 className="font-medium text-gray-900 mb-3">Receiving Account</h5>
                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between">
                          <span className="text-gray-600">Account:</span>
                          <span className="font-medium">{receivingAccount.accountName || receivingAccount.name || (receivingAccount.account_type === 'cash' ? 'Cash' : (receivingAccount.account_type === 'bank' ? 'Bank Account' : 'Account'))}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-600">Current Balance:</span>
                          <span className="font-medium text-emerald-600">{formatCurrency(receivingAccountCurrentBalance)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-600">Amount to Receive:</span>
                          <span className="font-medium text-emerald-600">+{formatCurrency(actualReceiveAmount)}</span>
                        </div>
                        {receivingAccountNewBalance !== null && (
                          <div className="border-t pt-2">
                            <div className="flex justify-between font-bold">
                              <span>New Balance:</span>
                              <span className="text-emerald-600">
                                {formatCurrency(receivingAccountNewBalance)}
                              </span>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Rent Payment Account Summary (Dynamic) */}
                  {summaryFormData.rentPayType === 'pay_now' && rentPaymentAccount && (
                    <div className="p-4 bg-amber-50 rounded-lg border border-amber-200">
                      <h5 className="font-medium text-gray-900 mb-3">Rent Payment Account</h5>
                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between">
                          <span className="text-gray-600">Account:</span>
                          <span className="font-medium">{rentPaymentAccount.accountName || rentPaymentAccount.name || (rentPaymentAccount.account_type === 'cash' ? 'Cash' : (rentPaymentAccount.account_type === 'bank' ? 'Bank Account' : 'Account'))}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-600">Current Balance:</span>
                          <span className="font-medium text-amber-600">{formatCurrency(rentPaymentAccountCurrentBalance)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-600">Amount to Pay:</span>
                          <span className="font-medium text-red-600">-{formatCurrency(actualRentPayAmount)}</span>
                        </div>
                        {rentPaymentAccountNewBalance !== null && (
                          <div className="border-t pt-2">
                            <div className="flex justify-between font-bold">
                              <span>New Balance:</span>
                              <span className={rentPaymentAccountNewBalance >= 0 ? 'text-emerald-600' : 'text-red-600'}>
                                {formatCurrency(rentPaymentAccountNewBalance)}
                              </span>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                </div>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-4 mt-4 border-t">
              <button type="button" onClick={() => setShowPaymentSummaryModal(false)} className="px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 text-sm">Back</button>
              <button type="button" onClick={handleConfirmPayment} className="px-4 py-2 bg-emerald-600 text-white font-semibold rounded-lg hover:bg-emerald-700 text-sm">Complete Sale</button>
            </div>
          </div>
        </div>
        );
      })(      )}

      {/* Edit Cart Item Modal */}
      {editingCartItem && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg max-w-md w-full p-6">
            <h2 className="text-xl font-bold text-gray-900 mb-4">Edit Cart Item</h2>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Item Name
                </label>
                <input
                  type="text"
                  value={editingCartItem.itemName}
                  disabled
                  className="w-full px-3 py-2 border border-gray-300 rounded-md bg-gray-100 text-gray-600"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Weight (kg) *
                  </label>
                  <input
                    type="number"
                    required
                    min="0.001"
                    step="0.001"
                    value={editCartForm.weight}
                    onChange={(e) => setEditCartForm(prev => ({ ...prev, weight: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Rate per kg (PKR) *
                  </label>
                  <input
                    type="number"
                    required
                    min="0.01"
                    step="0.01"
                    value={editCartForm.unitPrice}
                    onChange={(e) => setEditCartForm(prev => ({ ...prev, unitPrice: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Vehicle Number (Optional)
                </label>
                <input
                  type="text"
                  value={editCartForm.vehicleNumber}
                  onChange={(e) => setEditCartForm(prev => ({ ...prev, vehicleNumber: e.target.value }))}
                  placeholder="Enter vehicle number"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Vehicle Rent (PKR) (Optional)
                </label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={editCartForm.vehicleRent}
                  onChange={(e) => setEditCartForm(prev => ({ ...prev, vehicleRent: e.target.value }))}
                  placeholder="Enter rent amount"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="bg-gray-50 p-3 rounded-md">
                <div className="text-sm text-gray-600">
                  <div className="flex justify-between mb-1">
                    <span>Subtotal:</span>
                    <span className="font-medium text-gray-900">
                      {formatCurrency((parseFloat(editCartForm.weight) || 0) * (parseFloat(editCartForm.unitPrice) || 0))}
                    </span>
                  </div>
                  {parseFloat(editCartForm.vehicleRent) > 0 && (
                    <div className="flex justify-between">
                      <span>Rent:</span>
                      <span className="font-medium text-gray-900">
                        {formatCurrency(parseFloat(editCartForm.vehicleRent) || 0)}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="flex justify-end space-x-3 mt-6">
              <button
                type="button"
                onClick={handleCancelEditCartItem}
                className="px-4 py-2 bg-gray-500 text-white rounded-lg hover:bg-gray-600"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveCartItem}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default POS;
