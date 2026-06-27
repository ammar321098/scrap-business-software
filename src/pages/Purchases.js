import React, { useState, useEffect, useCallback, useRef } from "react";
import {
  formatCurrency,
  formatCurrencyWithDecimals,
  formatNumberCompact,
} from "../utils/currency";
import {
  PlusIcon,
  PencilIcon,
  TrashIcon,
  MagnifyingGlassIcon,
  PlusCircleIcon,
  MinusCircleIcon,
} from "@heroicons/react/24/outline";
import {
  PrintButton,
  ExportButton,
  ActionButtonGroup,
  exportToCSV,
  printData,
} from "../components/ActionButtons";
import withConfirmDialog from "../components/withConfirmDialog";
import BalanceHelper from "../utils/balanceHelper";
import { printPurchaseBill } from "./Purchases/PurchaseBill";

const Purchases = ({ confirmDialog }) => {
  // Add print styles
  useEffect(() => {
    const style = document.createElement("style");
    style.textContent = `
      @media print {
        body * {
          visibility: hidden;
        }
        #purchase-bill, #purchase-bill * {
          visibility: visible;
        }
        #purchase-bill {
          position: absolute;
          left: 0;
          top: 0;
          width: 100%;
          height: 100%;
          background: white;
          padding: 20px;
        }
        .no-print {
          display: none !important;
        }
      }
    `;
    document.head.appendChild(style);

    return () => {
      document.head.removeChild(style);
    };
  }, []);

  const [purchases, setPurchases] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [supplierAccounts, setSupplierAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [showCategoryForm, setShowCategoryForm] = useState(false);
  const [editingPurchase, setEditingPurchase] = useState(null);
  const [editingItem, setEditingItem] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const confirmationInProgressRef = useRef(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedSupplier, setSelectedSupplier] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [dateFilter, setDateFilter] = useState("all");
  const [activeTab, setActiveTab] = useState("purchases");
  const [showBill, setShowBill] = useState(false);
  const [selectedPurchase, setSelectedPurchase] = useState(null);
  const [selectedPurchases, setSelectedPurchases] = useState([]);
  const [selectAllPurchases, setSelectAllPurchases] = useState(false);
  const [showPurchaseDetail, setShowPurchaseDetail] = useState(false);
  const [detailedPurchase, setDetailedPurchase] = useState(null);
  const [successMessage, setSuccessMessage] = useState("");
  const [vehicles, setVehicles] = useState([]);
  const [vehicleSearchTerm, setVehicleSearchTerm] = useState("");
  const [showVehicleSuggestions, setShowVehicleSuggestions] = useState(false);
  const [selectedVehicle, setSelectedVehicle] = useState(null);
  const [itemSearchTerm, setItemSearchTerm] = useState("");
  const [showItemSuggestions, setShowItemSuggestions] = useState(false);
  const [selectedItem, setSelectedItem] = useState(null);

  // Form validation state
  const [formErrors, setFormErrors] = useState({});
  const [isFormValid, setIsFormValid] = useState(false);

  // Purchase popup state
  const [showPurchasePopup, setShowPurchasePopup] = useState(false);
  const [newPurchaseData, setNewPurchaseData] = useState(null);

  // Stock management state
  const [showStockForm, setShowStockForm] = useState(false);
  const [editingStockItem, setEditingStockItem] = useState(null);
  const [stockFormData, setStockFormData] = useState({
    itemName: "",
    weight: "",
    unitPrice: "",
    category: "",
    notes: "",
  });

  const [formData, setFormData] = useState({
    supplierId: "",
    supplierName: "",
    date: new Date().toISOString().split("T")[0],
    fromAddress: "", // From address (optional)
    itemName: "",
    weight: "",
    unit: "kg", // 'kg' or 'truck'
    truckWeights: [], // Array of weights for each truck in KG (only when unit is 'truck') - DEPRECATED, use trucks array
    trucks: [], // Array of truck objects: [{ weight, vehicleNumber, vehicleRent }] (only when unit is 'truck')
    unitPrice: "",
    vehicleNumber: "", // DEPRECATED for trucks, kept for backward compatibility
    vehicleRent: "", // DEPRECATED for trucks, kept for backward compatibility
    rentPayer: "", // Who will pay the rent: owner, customer, supplier
    totalAmount: "",
    isNewItem: false, // Toggle between existing and new items
    selectedItemId: "", // ID of selected existing item
    itemSearchTerm: "", // Search term for existing items
    // Payment fields for Items
    paymentType: "credit", // 'credit' or 'immediate'
    paymentAccountId: "", // Bank account ID or 'cash'
    paymentAmount: "", // Amount to pay immediately for items
    paymentNotes: "", // Payment notes
    // Payment fields for Rent (only when rentPayer is 'owner')
    rentPaymentType: "credit", // 'credit' or 'immediate'
    rentPaymentAccountId: "", // Bank account ID or 'cash'
    rentPaymentAmount: "", // Amount to pay immediately for rent
    bank_account_id: "", // Owner Bank for all purchases
  });

  // State for bank accounts and cash balance
  const [bankAccounts, setBankAccounts] = useState([]);
  const [cashBalance, setCashBalance] = useState(0);

  // State for company settings
  const [companySettings, setCompanySettings] = useState(null);

  // Calculate total amount whenever weight, unit price, or vehicle rent changes
  // CRITICAL FIX: Use ref to prevent infinite loops and only update if value actually changed
  const prevTotalRef = useRef("");
  useEffect(() => {
    const weight = parseFloat(formData.weight) || 0;
    const unitPrice = parseFloat(formData.unitPrice) || 0;

    // Calculate actual weight in KG and total vehicle rent
    let actualWeightInKg = 0;
    let totalVehicleRent = 0;

    if (formData.unit === "truck") {
      // Use trucks array if available, otherwise fall back to truckWeights for backward compatibility
      if (formData.trucks && formData.trucks.length > 0) {
        actualWeightInKg = formData.trucks.reduce(
          (sum, truck) => sum + (parseFloat(truck.weight) || 0),
          0,
        );
        totalVehicleRent = formData.trucks.reduce(
          (sum, truck) => sum + (parseFloat(truck.vehicleRent) || 0),
          0,
        );
      } else {
        // Backward compatibility: use truckWeights and single vehicleRent
        actualWeightInKg = (formData.truckWeights || []).reduce(
          (sum, w) => sum + (parseFloat(w) || 0),
          0,
        );
        totalVehicleRent = parseFloat(formData.vehicleRent) || 0;
      }
    } else {
      actualWeightInKg = weight;
      totalVehicleRent = parseFloat(formData.vehicleRent) || 0;
    }

    const itemsTotal = Math.round(actualWeightInKg * unitPrice);
    const totalAmount = Math.round(itemsTotal + totalVehicleRent);

    // Only update if totalAmount actually changed (prevents infinite loops)
    // Removed console.log to prevent unnecessary re-renders
    if (prevTotalRef.current !== totalAmount) {
      prevTotalRef.current = totalAmount;
      setFormData((prev) => {
        // Only update if the value is different
        if (prev.totalAmount === totalAmount) {
          return prev; // Return same reference to prevent re-render
        }
        return {
          ...prev,
          totalAmount: totalAmount,
        };
      });
    }
  }, [
    formData.weight,
    formData.unitPrice,
    formData.vehicleRent,
    formData.trucks,
    formData.truckWeights,
    formData.unit,
  ]);

  // Handle vehicle search
  const handleVehicleSearch = (searchTerm) => {
    setVehicleSearchTerm(searchTerm);
    setFormData((prev) => ({ ...prev, vehicleNumber: searchTerm }));
    setShowVehicleSuggestions(searchTerm.length > 0);
  };

  // Handle vehicle selection
  const handleVehicleSelect = (vehicle) => {
    setSelectedVehicle(vehicle);
    setFormData((prev) => ({
      ...prev,
      vehicleNumber: vehicle.plate_number || vehicle.name,
    }));
    setVehicleSearchTerm(vehicle.plate_number || vehicle.name);
    setShowVehicleSuggestions(false);
  };

  // Create new vehicle
  const createNewVehicle = async (vehicleNumber) => {
    try {
      // Create a new vehicle account
      const newVehicle = {
        name: vehicleNumber,
        plate_number: vehicleNumber,
        plateNumber: vehicleNumber,
        model: "Unknown",
        year: new Date().getFullYear(),
        capacity: 0,
        type: "Truck",
        status: "active",
        vehicleStatus: "active",
        current_balance: 0,
        opening_balance: 0,
        notes: `Auto-created vehicle account`,
        created_at: new Date().toISOString(),
      };

      const savedVehicle = await window.electronAPI.createVehicle(newVehicle);

      // Update local vehicles list
      setVehicles((prev) => [
        ...prev,
        {
          id: savedVehicle.id,
          name: savedVehicle.plate_number || savedVehicle.plateNumber,
          plate_number: savedVehicle.plate_number || savedVehicle.plateNumber,
          model: savedVehicle.model,
          year: savedVehicle.year,
          current_balance: savedVehicle.current_balance || 0,
          notes: savedVehicle.notes,
        },
      ]);

      setSelectedVehicle({
        id: savedVehicle.id,
        name: savedVehicle.plate_number || savedVehicle.plateNumber,
        plate_number: savedVehicle.plate_number || savedVehicle.plateNumber,
        model: savedVehicle.model,
        year: savedVehicle.year,
        current_balance: savedVehicle.current_balance || 0,
        notes: savedVehicle.notes,
      });

      return savedVehicle;
    } catch (error) {
      console.error("Error creating new vehicle:", error);
      throw error;
    }
  };

  // Filter existing items based on search term; when empty show all items so user can select without typing
  const filteredExistingItems = items.filter((item) => {
    const term = (formData.itemSearchTerm || "").trim().toLowerCase();
    if (!term) return true;
    const name = (item.name || item.itemName || "").toLowerCase();
    const category = (item.category || "").toLowerCase();
    return name.includes(term) || category.includes(term);
  });

  // Handle existing item selection
  const handleExistingItemSelect = (itemId) => {
    // Find item using flexible comparison (handle string/number types)
    const selectedItem = items.find((item) => {
      const match =
        item.id == itemId ||
        item.id === itemId ||
        String(item.id) === String(itemId);
      return match;
    });

    if (selectedItem) {
      const itemName = selectedItem.name || selectedItem.itemName || "";
      const currentStockWeight = parseFloat(
        selectedItem.currentStock || selectedItem.weight || 0,
      );
      const storedUnitPrice =
        selectedItem.purchasePrice ||
        selectedItem.unitPrice ||
        selectedItem.unit_price ||
        0;

      // Calculate average price from purchase history if available
      let averagePrice = storedUnitPrice;
      if (purchases && purchases.length > 0) {
        const itemPurchases = purchases.filter(
          (p) =>
            (p.itemName || p.item_name) &&
            (p.itemName || p.item_name).toLowerCase().trim() ===
              itemName.toLowerCase().trim(),
        );

        if (itemPurchases.length > 0) {
          // Calculate weighted average price from purchases
          let totalValue = 0;
          let totalWeight = 0;

          itemPurchases.forEach((purchase) => {
            const weight = parseFloat(
              purchase.quantity || purchase.weight || 0,
            );
            const unitPrice = parseFloat(
              purchase.unitPrice || purchase.unit_price || 0,
            );
            if (weight > 0 && unitPrice > 0) {
              totalValue += weight * unitPrice;
              totalWeight += weight;
            }
          });

          // Also include current stock in the calculation
          if (currentStockWeight > 0 && storedUnitPrice > 0) {
            totalValue += currentStockWeight * storedUnitPrice;
            totalWeight += currentStockWeight;
          }

          if (totalWeight > 0) {
            averagePrice = totalValue / totalWeight;
          }
        }
      }

      // Use the actual item.id from the found item to ensure type consistency
      const actualItemId = selectedItem.id;

      setFormData((prev) => {
        const newFormData = {
          ...prev,
          selectedItemId: actualItemId, // Use actual item ID for consistency
          itemName: itemName, // Ensure itemName is set
          unitPrice:
            averagePrice > 0
              ? averagePrice.toString()
              : storedUnitPrice > 0
                ? storedUnitPrice.toString()
                : "",
          weight: "", // Leave weight empty for user to enter new purchase weight
          itemSearchTerm: "", // Clear search term to hide dropdown
          isNewItem: false,
          // Store current stock weight for reference (will be used to show existing weight)
          _currentStockWeight: currentStockWeight,
          _storedUnitPrice: storedUnitPrice,
        };
        return newFormData;
      });
    } else {
      console.error("Item not found for selection:", {
        itemId,
        itemIdType: typeof itemId,
        availableItemIds: items.map((i) => i.id),
        itemTypes: items.map((i) => ({
          id: i.id,
          type: typeof i.id,
          name: i.name || i.itemName,
        })),
      });
    }
  };

  const [inventoryForm, setInventoryForm] = useState({
    name: "",
    category: "",
    description: "",
    unit: "",
    purchasePrice: "",
    sellingPrice: "",
    minStock: "",
    currentStock: "",
  });

  const [categoryForm, setCategoryForm] = useState({
    name: "",
    description: "",
  });

  useEffect(() => {
    loadData();
    loadCompanySettings();
  }, []);

  // Load company settings
  const loadCompanySettings = async () => {
    try {
      if (window.electronAPI && window.electronAPI.storageGetCompanySettings) {
        const settings = await window.electronAPI.storageGetCompanySettings();
        if (settings) {
          setCompanySettings({
            name: settings.name || "Company Name",
            address: settings.address || "",
            phone: settings.phone || "",
            email: settings.email || "",
            logo_path: settings.logo_path || null,
          });
        }
      }
    } catch (error) {
      console.error("Error loading company settings:", error);
    }
  };

  // CRITICAL FIX: Reload bank accounts ONLY once when form opens (BEFORE user starts typing)
  // NEVER reload while form is open - this causes input field crashes
  // Use ref to track if we've already reloaded for this form opening
  const bankAccountsReloadedRef = useRef(false);

  useEffect(() => {
    if (showForm && !bankAccountsReloadedRef.current) {
      // Form just opened and we haven't reloaded yet - reload bank accounts ONCE
      bankAccountsReloadedRef.current = true;

      // Use a small timeout to ensure form is rendered, then reload ONCE
      const timer = setTimeout(async () => {
        try {
          let bankAccountsData = [];
          let cashBalanceData = 0;

          try {
            bankAccountsData =
              (await window.electronAPI?.getBankAccounts?.()) || [];
            // Filter to show only owner bank accounts
            const ownerBanks = bankAccountsData.filter((acc) => {
              const accountType = acc.account_type || acc.accountType;
              if (accountType === "cash") return false;
              return acc.isOwner !== false && acc.is_owner !== false;
            });
            // CRITICAL: Use functional update and preserve object references
            setBankAccounts((prev) => {
              // Create a map of existing accounts by ID for quick lookup
              const existingMap = new Map(prev.map((acc) => [acc.id, acc]));

              // Check if anything actually changed
              const hasChanges =
                ownerBanks.length !== prev.length ||
                ownerBanks.some((newAcc) => {
                  const existing = existingMap.get(newAcc.id);
                  return (
                    !existing ||
                    existing.current_balance !== newAcc.current_balance ||
                    existing.currentBalance !== newAcc.currentBalance
                  );
                });

              // Return same reference if nothing changed (prevents re-render)
              if (!hasChanges) {
                return prev;
              }

              // Return new array only if balances changed
              return ownerBanks.map((newAcc) => {
                const existing = existingMap.get(newAcc.id);
                const newBalance =
                  newAcc.current_balance || newAcc.currentBalance || 0;
                const existingBalance = existing
                  ? existing.current_balance || existing.currentBalance || 0
                  : null;

                if (existing && existingBalance === newBalance) {
                  return existing; // Keep existing reference (no re-render)
                }
                return newAcc; // New object needed (balance changed)
              });
            });
          } catch (error) {
            console.error("Error loading bank accounts:", error);
          }

          try {
            // Get cash balance from cash accounts
            const allBankAccounts =
              (await window.electronAPI?.getBankAccounts?.()) || [];
            const cashAccounts = allBankAccounts.filter((acc) => {
              const accountType = acc.account_type || acc.accountType;
              return accountType === "cash";
            });
            cashBalanceData = cashAccounts.reduce((sum, acc) => {
              return (
                sum +
                (parseFloat(acc.current_balance || acc.currentBalance) || 0)
              );
            }, 0);
            // CRITICAL: Only update cash balance if it actually changed (prevents unnecessary re-renders)
            setCashBalance((prev) => {
              if (prev === cashBalanceData) {
                return prev; // Return same value to prevent re-render
              }
              return cashBalanceData;
            });
          } catch (error) {
            console.error("Error loading cash balance:", error);
          }
        } catch (error) {
          console.error("Error reloading bank accounts:", error);
        }
      }, 100); // Small delay to ensure form is rendered

      return () => {
        clearTimeout(timer);
      };
    } else if (!showForm) {
      // Form closed - reset flag so it reloads next time form opens
      bankAccountsReloadedRef.current = false;
    }
  }, [showForm]); // Only trigger when showForm changes

  // Real-time form validation
  const validateForm = (data) => {
    const errors = {};

    if (!data.supplierId) errors.supplierId = "Supplier is required";
    if (!data.date) errors.date = "Date is required";

    // Item validation - check if existing item is selected OR new item name is provided
    if (!data.isNewItem) {
      // For existing items, check if selectedItemId is set
      if (!data.selectedItemId) {
        errors.selectedItemId = "Please select an existing item";
      }
      // Also ensure itemName is set (it should be set by handleExistingItemSelect)
      if (!data.itemName || data.itemName.trim() === "") {
        errors.itemName = "Item name is required";
      }
    } else {
      // For new items, check if itemName is provided
      if (!data.itemName || data.itemName.trim() === "") {
        errors.itemName = "Item name is required";
      }
    }

    if (!data.weight || parseFloat(data.weight) <= 0)
      errors.weight = "Weight must be greater than 0";
    if (!data.unitPrice || parseFloat(data.unitPrice) <= 0)
      errors.unitPrice = "Unit price must be greater than 0";

    // Vehicle number validation - only required for 'kg' unit when vehicle rent exists
    if (data.unit === "kg") {
      const vehicleRent = parseFloat(data.vehicleRent) || 0;
      if (
        vehicleRent > 0 &&
        (!data.vehicleNumber || data.vehicleNumber.trim() === "")
      ) {
        errors.vehicleNumber =
          "Vehicle number is required when vehicle rent is specified";
      }
    }

    // For 'truck' unit, validate that each truck has required fields
    if (data.unit === "truck" && data.trucks && data.trucks.length > 0) {
      data.trucks.forEach((truck, index) => {
        if (!truck.weight || parseFloat(truck.weight) <= 0) {
          errors[`truck_${index}_weight`] =
            `Truck ${index + 1} weight is required`;
        }
        if (
          truck.vehicleRent &&
          parseFloat(truck.vehicleRent) > 0 &&
          (!truck.vehicleNumber || truck.vehicleNumber.trim() === "")
        ) {
          errors[`truck_${index}_vehicleNumber`] =
            `Truck ${index + 1} vehicle number is required when rent is specified`;
        }
      });
    }

    // Payment account is required for immediate payments
    if (data.paymentType === "immediate") {
      if (!data.paymentAccountId) {
        errors.paymentAccountId =
          "Please select a payment account (Bank or Cash)";
      }
      if (!data.paymentAmount || parseFloat(data.paymentAmount) <= 0) {
        errors.paymentAmount = "Please enter a valid payment amount";
      }
    }

    // Numeric validation
    if (data.weight && isNaN(parseFloat(data.weight)))
      errors.weight = "Weight must be a valid number";
    if (data.unitPrice && isNaN(parseFloat(data.unitPrice)))
      errors.unitPrice = "Unit price must be a valid number";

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

      // Load real suppliers from database with improved error handling
      let realSuppliers = [];
      if (window.electronAPI && window.electronAPI.getSuppliers) {
        try {
          realSuppliers = await window.electronAPI.getSuppliers();

          // Validate suppliers data
          if (!Array.isArray(realSuppliers)) {
            throw new Error("Invalid suppliers data format");
          }
        } catch (error) {
          console.error("Error loading suppliers from database:", error);
          // Fallback to mock suppliers if database fails
          realSuppliers = [
            { id: 1, name: "Metal Corp Ltd" },
            { id: 2, name: "Plastic Solutions" },
          ];
        }
      } else {
        // Fallback to mock suppliers if electronAPI not available
        realSuppliers = [
          { id: 1, name: "Metal Corp Ltd" },
          { id: 2, name: "Plastic Solutions" },
        ];
      }

      // Load real items from database
      let realItems = [];
      if (window.electronAPI && window.electronAPI.getItems) {
        try {
          realItems = await window.electronAPI.getItems();
        } catch (error) {
          console.error("Error loading items from database:", error);
          // Fallback to mock items if database fails
          realItems = [];
        }
      } else {
        // Fallback to mock items if electronAPI not available
        realItems = [];
      }

      // Load categories from backend
      let categoriesData = [];
      try {
        categoriesData = await window.electronAPI.getCategories();
      } catch (error) {
        console.error("Error loading categories:", error);
        categoriesData = [];
      }

      // Load real purchases from database
      let realPurchases = [];
      if (window.electronAPI && window.electronAPI.getPurchases) {
        try {
          realPurchases = await window.electronAPI.getPurchases();
        } catch (error) {
          console.error("Error loading purchases from database:", error);
          // Fallback to empty array
          realPurchases = [];
        }
      } else {
        realPurchases = [];
      }

      // Add sample purchase for testing if no purchases exist
      if (realPurchases.length === 0) {
        realPurchases = [];
      }

      // Create supplier accounts based on real suppliers
      const supplierAccounts = realSuppliers.map((supplier) => ({
        id: supplier.id,
        supplierId: supplier.id,
        supplierName: supplier.name,
        openingBalance: supplier.opening_balance || 0.0,
        currentBalance: supplier.current_balance || 0.0,
      }));

      setPurchases(realPurchases);
      setSuppliers(realSuppliers);
      setItems(realItems);
      setCategories(categoriesData);
      setSupplierAccounts(supplierAccounts);

      // Load bank accounts and cash balance
      let bankAccountsData = [];
      let cashBalanceData = 0;

      try {
        bankAccountsData =
          (await window.electronAPI?.getBankAccounts?.()) || [];
        // Filter to show only owner bank accounts (non-cash accounts where isOwner is not false)
        const ownerBanks = bankAccountsData.filter((acc) => {
          const accountType = acc.account_type || acc.accountType;
          // Exclude cash accounts
          if (accountType === "cash") return false;
          // Include if isOwner is true, or if isOwner is not set (default to owner)
          return acc.isOwner !== false && acc.is_owner !== false;
        });
        setBankAccounts(ownerBanks);
      } catch (error) {
        console.error("Error loading bank accounts:", error);
      }

      try {
        // Get cash balance from cash accounts
        const allBankAccounts =
          (await window.electronAPI?.getBankAccounts?.()) || [];
        const cashAccounts = allBankAccounts.filter((acc) => {
          const accountType = acc.account_type || acc.accountType;
          return accountType === "cash";
        });
        cashBalanceData = cashAccounts.reduce((sum, acc) => {
          return (
            sum + (parseFloat(acc.current_balance || acc.currentBalance) || 0)
          );
        }, 0);
        setCashBalance(cashBalanceData);
      } catch (error) {
        console.error("Error loading cash balance:", error);
      }

      // Load vehicles for vehicle search
      if (window.electronAPI && window.electronAPI.getVehicles) {
        try {
          const vehiclesData = await window.electronAPI.getVehicles();
          const vehiclesForSearch = vehiclesData.map((v) => ({
            id: v.id,
            plateNumber: v.plate_number || v.plateNumber,
            plate_number: v.plate_number || v.plateNumber,
            model: v.model,
            year: v.year,
            current_balance: v.current_balance || 0,
            notes: v.notes,
          }));
          setVehicles(vehiclesForSearch);
        } catch (error) {
          console.error("Error loading vehicles:", error);
          setVehicles([]);
        }
      } else {
        console.error("Electron API not available - cannot load vehicles");
        setVehicles([]);
      }
      setLoading(false);
    } catch (error) {
      console.error("Error loading data:", error);
      setLoading(false);
    }
  };

  const handlePurchaseSubmit = async (e) => {
    e.preventDefault();

    // Prevent double submission
    if (isSubmitting) {
      console.warn(
        "⚠️ Purchase submission already in progress, ignoring duplicate submission",
      );
      return;
    }

    try {
      setIsSubmitting(true);

      // Use real-time validation
      if (!validateForm(formData)) {
        setIsSubmitting(false);
        confirmationInProgressRef.current = false;
        confirmDialog.confirmAction({
          title: "Validation Error",
          message:
            "Please fix all form errors before submitting. Check required fields: supplier, date, item, weight, and unit price.",
          type: "warning",
          confirmText: "OK",
          onConfirm: () => {},
        });
        return;
      }

      // Validate immediate payment for items if selected
      if (formData.paymentType === "immediate") {
        if (!formData.paymentAccountId) {
          setIsSubmitting(false);
          confirmationInProgressRef.current = false;
          confirmDialog.confirmAction({
            title: "Payment Account Required",
            message:
              "Please select a payment account (Bank or Cash) for items payment.",
            type: "warning",
            confirmText: "OK",
            onConfirm: () => {},
          });
          return;
        }

        const paymentAmount = parseFloat(formData.paymentAmount) || 0;
        if (paymentAmount <= 0) {
          setIsSubmitting(false);
          confirmationInProgressRef.current = false;
          confirmDialog.confirmAction({
            title: "Invalid Payment Amount",
            message:
              "Please enter a valid payment amount greater than zero for items.",
            type: "warning",
            confirmText: "OK",
            onConfirm: () => {},
          });
          return;
        }

        // Check available balance
        const availableBalance =
          formData.paymentAccountId === "cash"
            ? cashBalance
            : bankAccounts.find((acc) => acc.id == formData.paymentAccountId)
                ?.current_balance ||
              bankAccounts.find((acc) => acc.id == formData.paymentAccountId)
                ?.currentBalance ||
              0;

        if (paymentAmount > availableBalance) {
          const accountName =
            formData.paymentAccountId === "cash"
              ? "Cash"
              : bankAccounts.find((acc) => acc.id == formData.paymentAccountId)
                  ?.accountName || "Account";

          setIsSubmitting(false);
          confirmationInProgressRef.current = false;
          confirmDialog.confirmAction({
            title: "Insufficient Balance",
            message: `Insufficient balance in ${accountName}!\n\nRequired: ${formatCurrency(paymentAmount)}\nAvailable: ${formatCurrency(availableBalance)}\nShortfall: ${formatCurrency(paymentAmount - availableBalance)}\n\nPlease reduce the payment amount or select a different account.`,
            type: "danger",
            confirmText: "OK",
            onConfirm: () => {},
          });
          return;
        }
      }

      // Calculate total vehicle rent (from trucks array or single vehicleRent)
      let totalVehicleRentForValidation = 0;
      if (
        formData.unit === "truck" &&
        formData.trucks &&
        formData.trucks.length > 0
      ) {
        totalVehicleRentForValidation = formData.trucks.reduce(
          (sum, truck) => sum + (parseFloat(truck.vehicleRent) || 0),
          0,
        );
      } else {
        totalVehicleRentForValidation = parseFloat(formData.vehicleRent) || 0;
      }

      // Validate that rent payer is selected when vehicle rent exists
      if (totalVehicleRentForValidation > 0 && !formData.rentPayer) {
        setIsSubmitting(false);
        confirmDialog.confirmAction({
          title: "Rent Payer Required",
          message: "Please select who will pay the vehicle rent.",
          type: "warning",
          confirmText: "OK",
          onConfirm: () => {},
        });
        return;
      }

      // Validate immediate rent payment if owner pays and immediate payment is selected
      if (formData.rentPayer === "owner" && totalVehicleRentForValidation > 0) {
        if (formData.rentPaymentType === "immediate") {
          if (!formData.rentPaymentAccountId) {
            setIsSubmitting(false);
            confirmDialog.confirmAction({
              title: "Rent Payment Account Required",
              message:
                "Please select a payment account (Bank or Cash) for rent payment.",
              type: "warning",
              confirmText: "OK",
              onConfirm: () => {},
            });
            return;
          }

          const rentPaymentAmount = parseFloat(formData.rentPaymentAmount) || 0;
          const rentAmount = totalVehicleRentForValidation;

          if (rentPaymentAmount <= 0) {
            setIsSubmitting(false);
            confirmDialog.confirmAction({
              title: "Invalid Rent Payment Amount",
              message:
                "Please enter a valid rent payment amount greater than zero.",
              type: "warning",
              confirmText: "OK",
              onConfirm: () => {},
            });
            return;
          }

          if (rentPaymentAmount > rentAmount) {
            setIsSubmitting(false);
            confirmDialog.confirmAction({
              title: "Invalid Rent Payment Amount",
              message: `Rent payment amount (${formatCurrency(rentPaymentAmount)}) cannot exceed rent amount (${formatCurrency(rentAmount)}).`,
              type: "warning",
              confirmText: "OK",
              onConfirm: () => {},
            });
            return;
          }

          // Check available balance for rent payment
          const rentAvailableBalance =
            formData.rentPaymentAccountId === "cash"
              ? cashBalance
              : bankAccounts.find(
                  (acc) => acc.id == formData.rentPaymentAccountId,
                )?.current_balance ||
                bankAccounts.find(
                  (acc) => acc.id == formData.rentPaymentAccountId,
                )?.currentBalance ||
                0;

          // Check if rent payment account is the same as items payment account
          // If same, check combined total doesn't exceed balance
          if (
            formData.paymentType === "immediate" &&
            formData.paymentAccountId &&
            formData.paymentAccountId === formData.rentPaymentAccountId
          ) {
            // Same account for both payments - check combined total
            const combinedPaymentAmount =
              parseFloat(formData.paymentAmount || 0) + rentPaymentAmount;
            if (combinedPaymentAmount > rentAvailableBalance) {
              const accountName =
                formData.rentPaymentAccountId === "cash"
                  ? "Cash"
                  : bankAccounts.find(
                      (acc) => acc.id == formData.rentPaymentAccountId,
                    )?.accountName || "Account";

              setIsSubmitting(false);
              confirmDialog.confirmAction({
                title: "Insufficient Balance",
                message: `Insufficient balance in ${accountName}!\n\nItems Payment: ${formatCurrency(parseFloat(formData.paymentAmount || 0))}\nRent Payment: ${formatCurrency(rentPaymentAmount)}\nCombined Total: ${formatCurrency(combinedPaymentAmount)}\nAvailable: ${formatCurrency(rentAvailableBalance)}\nShortfall: ${formatCurrency(combinedPaymentAmount - rentAvailableBalance)}\n\nPlease reduce the payment amounts or select different accounts.`,
                type: "danger",
                confirmText: "OK",
                onConfirm: () => {},
              });
              return;
            }
          } else {
            // Different accounts or no items payment - check rent payment only
            if (rentPaymentAmount > rentAvailableBalance) {
              const accountName =
                formData.rentPaymentAccountId === "cash"
                  ? "Cash"
                  : bankAccounts.find(
                      (acc) => acc.id == formData.rentPaymentAccountId,
                    )?.accountName || "Account";

              setIsSubmitting(false);
              confirmDialog.confirmAction({
                title: "Insufficient Balance for Rent",
                message: `Insufficient balance in ${accountName} for rent payment!\n\nRequired: ${formatCurrency(rentPaymentAmount)}\nAvailable: ${formatCurrency(rentAvailableBalance)}\nShortfall: ${formatCurrency(rentPaymentAmount - rentAvailableBalance)}\n\nPlease reduce the rent payment amount or select a different account.`,
                type: "danger",
                confirmText: "OK",
                onConfirm: () => {},
              });
              return;
            }
          }
        }
      }

      // Validate pay_from_supplier: require account and amount (partial allowed)
      if (
        formData.rentPayer === "pay_from_supplier" &&
        totalVehicleRentForValidation > 0
      ) {
        if (!formData.rentPaymentAccountId) {
          setIsSubmitting(false);
          confirmDialog.confirmAction({
            title: "Rent Payment Account Required",
            message:
              "For 'Pay from supplier account', select your bank/cash account.",
            type: "warning",
            confirmText: "OK",
            onConfirm: () => {},
          });
          return;
        }
        const ra = parseFloat(formData.rentPaymentAmount) || 0;
        if (ra <= 0) {
          setIsSubmitting(false);
          confirmDialog.confirmAction({
            title: "Invalid Rent Payment Amount",
            message:
              "For 'Pay from supplier account', enter the amount to pay from business (partial allowed).",
            type: "warning",
            confirmText: "OK",
            onConfirm: () => {},
          });
          return;
        }
        if (ra > totalVehicleRentForValidation) {
          setIsSubmitting(false);
          confirmDialog.confirmAction({
            title: "Invalid Rent Payment Amount",
            message: `Rent payment amount (${formatCurrency(ra)}) cannot exceed total rent (${formatCurrency(totalVehicleRentForValidation)}).`,
            type: "warning",
            confirmText: "OK",
            onConfirm: () => {},
          });
          return;
        }
        const rentAvail =
          formData.rentPaymentAccountId === "cash"
            ? cashBalance
            : (bankAccounts.find(
                (acc) => acc.id == formData.rentPaymentAccountId,
              )?.current_balance ??
              bankAccounts.find(
                (acc) => acc.id == formData.rentPaymentAccountId,
              )?.currentBalance ??
              0);
        if (
          formData.paymentType === "immediate" &&
          formData.paymentAccountId === formData.rentPaymentAccountId
        ) {
          const combined = parseFloat(formData.paymentAmount || 0) + ra;
          if (combined > rentAvail) {
            setIsSubmitting(false);
            const accName =
              formData.rentPaymentAccountId === "cash"
                ? "Cash"
                : bankAccounts.find(
                    (acc) => acc.id == formData.rentPaymentAccountId,
                  )?.accountName || "Account";
            confirmDialog.confirmAction({
              title: "Insufficient Balance",
              message: `Insufficient balance in ${accName} for items + rent.`,
              type: "danger",
              confirmText: "OK",
              onConfirm: () => {},
            });
            return;
          }
        } else if (ra > rentAvail) {
          setIsSubmitting(false);
          const accName =
            formData.rentPaymentAccountId === "cash"
              ? "Cash"
              : bankAccounts.find(
                  (acc) => acc.id == formData.rentPaymentAccountId,
                )?.accountName || "Account";
          confirmDialog.confirmAction({
            title: "Insufficient Balance for Rent",
            message: `Insufficient balance in ${accName} for rent payment.`,
            type: "danger",
            confirmText: "OK",
            onConfirm: () => {},
          });
          return;
        }
      }

      // Validate item selection based on mode
      if (!formData.isNewItem) {
        // For existing items, check if selectedItemId is set (handle both string and number types)
        const selectedItemId = formData.selectedItemId;
        const hasSelectedItemId =
          selectedItemId !== null &&
          selectedItemId !== undefined &&
          selectedItemId !== "" &&
          selectedItemId !== 0;

        if (!hasSelectedItemId) {
          setIsSubmitting(false);
          confirmDialog.confirmAction({
            title: "Item Selection Required",
            message:
              "Please select an existing item from the dropdown by clicking on it.",
            type: "warning",
            confirmText: "OK",
            onConfirm: () => {},
          });
          return;
        }
        // Also verify itemName is set (should be set automatically when item is selected)
        if (!formData.itemName || formData.itemName.trim() === "") {
          setIsSubmitting(false);
          confirmDialog.confirmAction({
            title: "Item Selection Incomplete",
            message:
              "Please select an existing item from the dropdown. The item name should be automatically filled when you click on an item.",
            type: "warning",
            confirmText: "OK",
            onConfirm: () => {},
          });
          return;
        }
      } else {
        // For new items, check if itemName is provided
        if (!formData.itemName || formData.itemName.trim() === "") {
          setIsSubmitting(false);
          confirmDialog.confirmAction({
            title: "Item Name Required",
            message: "Please enter a name for the new item.",
            type: "warning",
            confirmText: "OK",
            onConfirm: () => {},
          });
          return;
        }
      }

      const purchaseWeight = parseFloat(formData.weight) || 0;
      const purchaseUnitPrice = parseFloat(formData.unitPrice) || 0; // Always per KG

      // Calculate actual weight in kg for stock tracking and total vehicle rent
      let actualWeightInKg = 0;
      let totalVehicleRent = 0;

      if (formData.unit === "truck") {
        // Use trucks array if available, otherwise fall back to truckWeights for backward compatibility
        if (formData.trucks && formData.trucks.length > 0) {
          actualWeightInKg = formData.trucks.reduce(
            (sum, truck) => sum + (parseFloat(truck.weight) || 0),
            0,
          );
          totalVehicleRent = formData.trucks.reduce(
            (sum, truck) => sum + (parseFloat(truck.vehicleRent) || 0),
            0,
          );
        } else {
          // Backward compatibility: use truckWeights and single vehicleRent
          actualWeightInKg = (formData.truckWeights || []).reduce(
            (sum, w) => sum + (parseFloat(w) || 0),
            0,
          );
          totalVehicleRent = parseFloat(formData.vehicleRent) || 0;
        }
      } else {
        actualWeightInKg = purchaseWeight;
        totalVehicleRent = parseFloat(formData.vehicleRent) || 0;
      }

      // Items total = actual weight in KG * unit price per KG
      const itemsTotal = Math.round(actualWeightInKg * purchaseUnitPrice);
      const totalAmount = Math.round(itemsTotal + totalVehicleRent);

      const purchaseData = {
        ...formData,
        weight: actualWeightInKg, // Store actual weight in kg for stock tracking
        trucks:
          formData.unit === "truck" &&
          formData.trucks &&
          formData.trucks.length > 0
            ? formData.trucks.map((truck) => ({
                weight: parseFloat(truck.weight) || 0,
                vehicleNumber: truck.vehicleNumber || "",
                vehicleRent: parseFloat(truck.vehicleRent) || 0,
              }))
            : undefined, // Store trucks array if applicable
        truckWeights:
          formData.unit === "truck" &&
          formData.trucks &&
          formData.trucks.length > 0
            ? formData.trucks.map((truck) => parseFloat(truck.weight) || 0)
            : formData.unit === "truck"
              ? (formData.truckWeights || []).map((w) => parseFloat(w) || 0)
              : undefined, // Store for backward compatibility
        numberOfTrucks: formData.unit === "truck" ? purchaseWeight : undefined, // Store number of trucks if applicable
        unit: formData.unit || "kg", // Include unit (kg or truck)
        unitPrice: purchaseUnitPrice,
        vehicleRent: totalVehicleRent, // Total rent from all trucks
        totalAmount: totalAmount,
        // Ensure selectedItemId is included if it's set (for existing items)
        selectedItemId: formData.selectedItemId || undefined,
        itemId: formData.selectedItemId || undefined, // Also send as itemId for new schema
        // Ensure itemName is set (either from selected item or new item)
        itemName: formData.itemName || "",
        // Payment information for items
        paymentType: formData.paymentType || "credit", // 'credit' or 'immediate'
        paymentAccountId: formData.paymentAccountId || null, // Bank account ID or 'cash'
        paymentAmount: formData.paymentAmount || null, // Amount paid immediately
        // Rent payment information
        rentPayer: formData.rentPayer || undefined,
        rentPaymentType:
          formData.rentPayer === "owner"
            ? formData.rentPaymentType || "credit"
            : undefined,
        rentPaymentAccountId:
          (formData.rentPayer === "owner" &&
            formData.rentPaymentType === "immediate") ||
          formData.rentPayer === "pay_from_supplier"
            ? formData.rentPaymentAccountId
            : undefined,
        rentPaymentAmount:
          (formData.rentPayer === "owner" &&
            formData.rentPaymentType === "immediate") ||
          formData.rentPayer === "pay_from_supplier"
            ? formData.rentPaymentAmount || undefined
            : undefined,
        // Only include bank_account_id if it's provided (for backward compatibility)
        bank_account_id: formData.bank_account_id
          ? parseInt(formData.bank_account_id)
          : undefined,
      };

      // Remove bank_account_id from purchaseData if it's not set
      if (!purchaseData.bank_account_id) {
        delete purchaseData.bank_account_id;
      }

      // Validate all critical fields are present
      console.log("📋 Purchase Data Validation:");
      console.log("  - Supplier ID:", purchaseData.supplierId);
      console.log("  - Supplier Name:", purchaseData.supplierName);
      console.log("  - Item Name:", purchaseData.itemName);
      console.log("  - Date:", purchaseData.date);
      console.log("  - Unit:", purchaseData.unit);
      console.log("  - Unit Price:", purchaseData.unitPrice);
      console.log("  - Weight:", purchaseData.weight);
      console.log("  - Total Amount:", purchaseData.totalAmount);
      console.log(
        "  - Trucks Array:",
        purchaseData.trucks ? `${purchaseData.trucks.length} trucks` : "none",
      );
      console.log("  - Number of Trucks:", purchaseData.numberOfTrucks);
      console.log("  - Payment Type:", purchaseData.paymentType);
      console.log("  - Payment Account ID:", purchaseData.paymentAccountId);
      console.log("  - Rent Payer:", purchaseData.rentPayer);
      console.log("  - Rent Payment Type:", purchaseData.rentPaymentType);
      console.log(
        "  - Rent Payment Account ID:",
        purchaseData.rentPaymentAccountId,
      );

      if (purchaseData.trucks && Array.isArray(purchaseData.trucks)) {
        console.log("  - Trucks Details:");
        purchaseData.trucks.forEach((truck, index) => {
          console.log(`    Truck ${index + 1}:`, {
            weight: truck.weight,
            vehicleNumber: truck.vehicleNumber,
            vehicleRent: truck.vehicleRent,
          });
        });
      }

      // Validate required fields
      if (!purchaseData.supplierId) {
        throw new Error("Supplier is required");
      }
      if (!purchaseData.itemName) {
        throw new Error("Item name is required");
      }
      if (!purchaseData.date) {
        throw new Error("Date is required");
      }
      if (purchaseData.unitPrice <= 0) {
        console.warn("⚠️ Warning: Unit price is 0 or missing");
      }
      if (
        purchaseData.unit === "truck" &&
        !purchaseData.trucks &&
        !purchaseData.truckWeights
      ) {
        console.warn(
          "⚠️ Warning: Truck unit selected but no trucks data provided",
        );
      }

      // Prepare confirmation message details with better formatting
      const unitLabel = formData.unit === "truck" ? "truck(s)" : "kg";

      // Build structured confirmation message
      let confirmationMessage =
        "Are you sure you want to save this purchase?\n\n";
      confirmationMessage += "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n";
      confirmationMessage += "PURCHASE DETAILS\n";
      confirmationMessage += "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n";

      confirmationMessage += `Supplier: ${formData.supplierName || "N/A"}\n`;
      confirmationMessage += `Item: ${formData.itemName || "N/A"}\n`;
      confirmationMessage += `Unit: ${formData.unit === "truck" ? "Truck" : "Kilogram (kg)"}\n`;
      confirmationMessage += `${formData.unit === "truck" ? "Number of Trucks" : "Weight"}: ${purchaseWeight} ${unitLabel}\n`;

      if (
        formData.unit === "truck" &&
        formData.trucks &&
        formData.trucks.length > 0
      ) {
        const totalWeight = actualWeightInKg;
        formData.trucks.forEach((truck, index) => {
          if (truck && truck.weight) {
            confirmationMessage += `  Truck ${index + 1}:\n`;
            confirmationMessage += `    Weight: ${truck.weight} kg\n`;
            if (truck.vehicleNumber) {
              confirmationMessage += `    Vehicle: ${truck.vehicleNumber}\n`;
            }
            if (truck.vehicleRent) {
              confirmationMessage += `    Rent: ${formatCurrency(parseFloat(truck.vehicleRent || 0))}\n`;
            }
          }
        });
        confirmationMessage += `Total Weight: ${totalWeight} kg\n`;
        confirmationMessage += `Total Rent: ${formatCurrency(totalVehicleRent)}\n`;
      } else if (
        formData.unit === "truck" &&
        formData.truckWeights &&
        formData.truckWeights.length > 0
      ) {
        // Backward compatibility
        const totalWeight = actualWeightInKg;
        formData.truckWeights.forEach((w, index) => {
          if (w) {
            confirmationMessage += `  Truck ${index + 1} Weight: ${w} kg\n`;
          }
        });
        confirmationMessage += `Total Weight: ${totalWeight} kg\n`;
      }

      confirmationMessage += `Unit Price: ${formatCurrency(purchaseUnitPrice)}/kg\n`;
      confirmationMessage += `Items Total: ${formatCurrency(itemsTotal)}\n`;

      if (totalVehicleRent > 0 && formData.unit !== "truck") {
        // Only show single vehicle rent if not using trucks array
        confirmationMessage += `\nVehicle Rent: ${formatCurrency(totalVehicleRent)}\n`;
        if (formData.vehicleNumber) {
          confirmationMessage += `Vehicle: ${formData.vehicleNumber}\n`;
        }
        if (formData.rentPayer) {
          const rentLabel =
            formData.rentPayer === "owner"
              ? "You"
              : formData.rentPayer === "pay_from_customer"
                ? "Pay from customer account"
                : formData.rentPayer === "pay_from_supplier"
                  ? "Pay from supplier account"
                  : formData.rentPayer.charAt(0).toUpperCase() +
                    formData.rentPayer.slice(1);
          confirmationMessage += `Rent: ${rentLabel}\n`;
        }
      }

      confirmationMessage += `\nTotal Amount: ${formatCurrency(totalAmount)}\n`;

      // Payment Information
      const paymentDetails = [];
      if (formData.paymentType === "immediate" && formData.paymentAmount) {
        const paymentAmount = parseFloat(formData.paymentAmount);
        const accountName =
          formData.paymentAccountId === "cash"
            ? "Cash"
            : bankAccounts.find((acc) => acc.id == formData.paymentAccountId)
                ?.accountName || "Account";
        paymentDetails.push(
          `Items: ${formatCurrency(paymentAmount)} from ${accountName}`,
        );
      } else if (formData.paymentType === "credit") {
        paymentDetails.push("Items: Credit (Pay Later)");
      }

      if (
        formData.rentPayer === "owner" &&
        formData.rentPaymentType === "immediate" &&
        formData.rentPaymentAmount
      ) {
        const rentPaymentAmount = parseFloat(formData.rentPaymentAmount);
        const rentAccountName =
          formData.rentPaymentAccountId === "cash"
            ? "Cash"
            : bankAccounts.find(
                (acc) => acc.id == formData.rentPaymentAccountId,
              )?.accountName || "Account";
        paymentDetails.push(
          `Rent: ${formatCurrency(rentPaymentAmount)} from ${rentAccountName}`,
        );
      }
      if (
        formData.rentPayer === "pay_from_supplier" &&
        formData.rentPaymentAccountId &&
        formData.rentPaymentAmount
      ) {
        const ra = parseFloat(formData.rentPaymentAmount);
        const accName =
          formData.rentPaymentAccountId === "cash"
            ? "Cash"
            : bankAccounts.find(
                (acc) => acc.id == formData.rentPaymentAccountId,
              )?.accountName || "Account";
        paymentDetails.push(
          `Rent (from supplier account): ${formatCurrency(ra)} from ${accName}`,
        );
      } else if (
        formData.rentPayer === "owner" &&
        formData.rentPaymentType === "credit"
      ) {
        paymentDetails.push("Rent: Credit (Pay Later)");
      }

      if (paymentDetails.length > 0) {
        confirmationMessage += "\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n";
        confirmationMessage += "PAYMENT INFORMATION\n";
        confirmationMessage += "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n";
        paymentDetails.forEach((detail) => {
          confirmationMessage += `${detail}\n`;
        });
      }

      confirmationMessage += "\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n";
      confirmationMessage += "⚠️  IMPORTANT NOTE\n";
      confirmationMessage += "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n";
      confirmationMessage += "This will:\n";
      confirmationMessage += "• Add items to stock inventory\n";
      confirmationMessage += "• Update supplier account balance\n";
      if (totalVehicleRent > 0) {
        confirmationMessage += "• Create vehicle rent transaction\n";
      }
      confirmationMessage += "\nPlease review all details before confirming.";

      if (editingPurchase) {
        // Show confirmation dialog before updating
        confirmDialog.confirmAction({
          title: "Confirm Purchase Update",
          message: confirmationMessage
            .replace("save this purchase", "update this purchase")
            .replace("add stock", "update stock")
            .replace("create", "update"),
          type: "warning",
          confirmText: "Update Purchase",
          cancelText: "Cancel",
          onConfirm: async () => {
            // Update existing purchase
            if (window.electronAPI && window.electronAPI.updatePurchase) {
              try {
                // Reverse old purchase effects before updating
                await reversePurchaseEffects(editingPurchase);

                // Update the purchase record
                const updatedPurchase = await window.electronAPI.updatePurchase(
                  editingPurchase.id,
                  purchaseData,
                );

                // Apply new purchase effects
                await applyPurchaseEffects(purchaseData);

                setPurchases((prev) =>
                  prev.map((purchase) =>
                    purchase.id === editingPurchase.id
                      ? updatedPurchase
                      : purchase,
                  ),
                );

                // Close form and reset after successful update
                setShowForm(false);
                setEditingPurchase(null);

                // Reset form data
                setFormData({
                  supplierId: "",
                  supplierName: "",
                  date: new Date().toISOString().split("T")[0],
                  fromAddress: "",
                  itemName: "",
                  weight: "",
                  unit: "kg", // Reset to default kg
                  trucks: [], // Reset trucks array
                  truckWeights: [], // Reset truck weights
                  unitPrice: "",
                  vehicleNumber: "",
                  vehicleRent: "",
                  rentPayer: "",
                  totalAmount: "",
                  isNewItem: false,
                  selectedItemId: "",
                  itemSearchTerm: "",
                  paymentType: "credit",
                  paymentAccountId: "",
                  paymentAmount: "",
                  paymentNotes: "",
                  rentPaymentType: "credit",
                  rentPaymentAccountId: "",
                  rentPaymentAmount: "",
                  bank_account_id: "",
                  destination: "vehicle",
                  warehouseName: "Main",
                });

                // Show success message
                confirmDialog.confirmAction({
                  title: "Purchase Updated",
                  message: `Purchase updated successfully! Stock, supplier balance, and vehicle rent transactions have been updated.`,
                  type: "success",
                  confirmText: "OK",
                  onConfirm: () => {},
                });

                // Reload data to refresh balances
                await loadData();
              } catch (error) {
                console.error("Error updating purchase:", error);
                confirmDialog.confirmAction({
                  title: "Update Failed",
                  message: `Error updating purchase: ${error.message || "Unknown error occurred"}`,
                  type: "danger",
                  confirmText: "OK",
                  onConfirm: () => {},
                });
              }
            } else {
              // Fallback for development
              const updatedPurchases = purchases.map((purchase) =>
                purchase.id === editingPurchase.id
                  ? {
                      ...purchase,
                      ...purchaseData,
                      updated_at: new Date().toISOString(),
                    }
                  : purchase,
              );
              setPurchases(updatedPurchases);
              setShowForm(false);
              setEditingPurchase(null);
            }
          },
        });
        return; // Exit early after showing confirmation dialog
      } else {
        // Add new purchase - Show confirmation dialog before saving
        confirmDialog.confirmAction({
          title: "Confirm Purchase",
          message: confirmationMessage,
          type: "warning",
          confirmText: "Save Purchase",
          cancelText: "Cancel",
          onConfirm: async () => {
            // Prevent double submission - check both isSubmitting and confirmationInProgressRef
            if (isSubmitting || confirmationInProgressRef.current) {
              console.warn(
                "⚠️ Purchase submission already in progress, ignoring duplicate confirmation",
              );
              return;
            }

            confirmationInProgressRef.current = true;
            setIsSubmitting(true);

            try {
              // Add new purchase
              if (window.electronAPI && window.electronAPI.addPurchase) {
                console.log(
                  "🚀 Sending purchase data to backend:",
                  JSON.stringify(purchaseData, null, 2),
                );
                const newPurchase =
                  await window.electronAPI.addPurchase(purchaseData);
                console.log("✅ Purchase created successfully:", newPurchase);
                console.log("📦 Received purchase from backend:", {
                  id: newPurchase?.id,
                  supplierId: newPurchase?.supplierId,
                  itemName: newPurchase?.itemName,
                  unit: newPurchase?.unit,
                  unitPrice: newPurchase?.unitPrice,
                  trucks: newPurchase?.trucks
                    ? `${newPurchase.trucks.length} trucks`
                    : "none",
                  paymentType: newPurchase?.paymentType,
                  rentPaymentType: newPurchase?.rentPaymentType,
                });
                // Refresh purchases from database to ensure we have the complete saved data
                // Add a small delay to ensure database write is complete
                await new Promise((resolve) => setTimeout(resolve, 100));

                try {
                  const refreshedPurchases =
                    (await window.electronAPI?.getPurchases?.()) || [];
                  if (refreshedPurchases.length > 0) {
                    setPurchases(refreshedPurchases);
                    console.log(
                      "✅ Refreshed purchases list from database:",
                      refreshedPurchases.length,
                      "purchases",
                    );
                    // Verify the new purchase is in the list
                    const foundPurchase = refreshedPurchases.find(
                      (p) => p.id === newPurchase.id,
                    );
                    if (foundPurchase) {
                      console.log(
                        "✅ New purchase found in refreshed list:",
                        foundPurchase.id,
                      );
                    } else {
                      console.warn(
                        "⚠️ New purchase not found in refreshed list, adding manually",
                      );
                      setPurchases((prev) => {
                        // Check if purchase already exists
                        if (prev.find((p) => p.id === newPurchase.id)) {
                          return prev;
                        }
                        return [...prev, newPurchase];
                      });
                    }
                  } else {
                    console.warn(
                      "⚠️ No purchases returned from database, using local state",
                    );
                    setPurchases((prev) => {
                      // Check if purchase already exists
                      if (prev.find((p) => p.id === newPurchase.id)) {
                        return prev;
                      }
                      return [...prev, newPurchase];
                    });
                  }
                } catch (refreshError) {
                  console.error(
                    "Error refreshing purchases, using local state:",
                    refreshError,
                  );
                  // Fallback to local state update
                  setPurchases((prev) => {
                    // Check if purchase already exists
                    if (prev.find((p) => p.id === newPurchase.id)) {
                      return prev;
                    }
                    return [...prev, newPurchase];
                  });
                }

                // Update stock for the purchased item
                await updateStockFromPurchase(purchaseData);

                // Auto-register vehicle if enabled
                await autoRegisterVehicle(purchaseData);

                // Update supplier account balance
                await updateSupplierAccount(purchaseData);

                // Process immediate payment if selected
                if (
                  formData.paymentType === "immediate" &&
                  formData.paymentAccountId &&
                  formData.paymentAmount
                ) {
                  const paymentAmount = parseFloat(formData.paymentAmount);
                  const accountName =
                    formData.paymentAccountId === "cash"
                      ? "Cash"
                      : bankAccounts.find(
                          (acc) => acc.id == formData.paymentAccountId,
                        )?.accountName || "Account";

                  try {
                    // Get all bank accounts to find cash account if needed
                    const allBankAccounts =
                      (await window.electronAPI?.getBankAccounts?.()) || [];
                    let fromAccountType = "bank_account";
                    let fromAccountId = null;

                    // If paying from cash, find the cash account
                    if (formData.paymentAccountId === "cash") {
                      const cashAccount = allBankAccounts.find((acc) => {
                        const accountType = acc.account_type || acc.accountType;
                        return accountType === "cash";
                      });
                      if (cashAccount) {
                        fromAccountType = "bank_account";
                        fromAccountId = cashAccount.id;
                      } else {
                        console.warn(
                          "No cash account found, proceeding with cash payment anyway",
                        );
                      }
                    } else {
                      // Paying from bank account
                      fromAccountType = "bank_account";
                      fromAccountId = parseInt(formData.paymentAccountId);
                    }

                    // Create payment transaction
                    const paymentTransaction = {
                      type: "payment", // Use 'payment' type for manual transactions
                      date: formData.date,
                      description: `Immediate payment for purchase from ${formData.supplierName}`,
                      amount: paymentAmount,
                      total_amount: paymentAmount,
                      payment_method:
                        formData.paymentAccountId === "cash"
                          ? "cash"
                          : "bank_transfer",
                      notes:
                        formData.paymentNotes ||
                        "Immediate payment at time of purchase",
                      from_account_type: fromAccountType,
                      from_account_id: fromAccountId,
                      to_account_type: "supplier",
                      to_account_id: parseInt(formData.supplierId),
                    };

                    await window.electronAPI?.addTransaction?.(
                      paymentTransaction,
                    );

                    // The transaction will automatically update balances via updateAccountBalancesFromTransaction
                    // No need to manually update balances here - it's handled by the transaction system

                    // CRITICAL FIX: If full payment is made, mark both supplier payable and vehicle rent payable as paid
                    try {
                      // Get all payables to find the ones related to this purchase
                      const allPayables =
                        (await window.electronAPI?.getPayablesReceivables?.()) || {
                          payables: [],
                          receivables: [],
                        };
                      const allPayablesList = allPayables.payables || [];

                      // Find supplier payable for this purchase
                      // CRITICAL FIX: Match by reference_no (which is the purchase reference number) or transaction_id
                      const purchaseReferenceNo =
                        newPurchase.reference_no ||
                        newPurchase.referenceNo ||
                        `PUR-${newPurchase.id}`;
                      const supplierPayable = allPayablesList.find(
                        (pr) =>
                          pr.account_type === "supplier" &&
                          pr.account_id === parseInt(formData.supplierId) &&
                          pr.type === "payable" &&
                          (pr.transaction_id === newPurchase.id ||
                            pr.invoice_number === purchaseReferenceNo ||
                            pr.reference_no === purchaseReferenceNo ||
                            pr.invoice_number === `PUR-${newPurchase.id}` ||
                            pr.reference_no === `PUR-${newPurchase.id}`),
                      );

                      // Calculate amounts
                      // CRITICAL FIX: Use itemsTotal if available, otherwise calculate from totalAmount - vehicleRent
                      // The purchaseData should have itemsTotal field from the database
                      let itemsAmount = 0;
                      if (
                        purchaseData.itemsTotal !== undefined &&
                        purchaseData.itemsTotal !== null
                      ) {
                        itemsAmount = parseFloat(purchaseData.itemsTotal) || 0;
                      } else if (
                        purchaseData.items_total !== undefined &&
                        purchaseData.items_total !== null
                      ) {
                        itemsAmount = parseFloat(purchaseData.items_total) || 0;
                      } else {
                        // Fallback: calculate from totalAmount - vehicleRent
                        const totalAmount = parseFloat(
                          purchaseData.totalAmount ||
                            purchaseData.total_amount ||
                            0,
                        );
                        const vehicleRent = parseFloat(
                          purchaseData.vehicleRent ||
                            purchaseData.vehicle_rent ||
                            0,
                        );
                        itemsAmount = totalAmount - vehicleRent;
                      }

                      const vehicleRentAmount = parseFloat(
                        purchaseData.vehicleRent ||
                          purchaseData.vehicle_rent ||
                          0,
                      );

                      // Mark supplier payable as paid (items amount only, excluding rent)
                      if (supplierPayable && itemsAmount > 0) {
                        const supplierPaymentData = {
                          payable_receivable_id: supplierPayable.id,
                          amount: itemsAmount,
                          payment_date: formData.date,
                          payment_method:
                            formData.paymentAccountId === "cash"
                              ? "cash"
                              : "bank_transfer",
                          reference_number: `PAY-PUR-${newPurchase.id}-SUP`,
                          notes: `Immediate payment for purchase items (purchase ${newPurchase.id})`,
                          from_account_type: fromAccountType,
                          from_account_id: fromAccountId,
                        };

                        if (window.electronAPI?.recordPayment) {
                          await window.electronAPI.recordPayment(
                            supplierPaymentData,
                          );
                        }
                      } else if (itemsAmount > 0) {
                        // Log warning if payable entry not found but payment was made
                        console.warn(
                          `⚠️ Supplier payable entry not found for purchase ${newPurchase.id} (reference: ${purchaseReferenceNo}), but payment was made. The transaction was recorded but payable entry may need manual update.`,
                        );
                      }

                      // Mark vehicle rent payable as paid (if rent exists and rent payment is immediate)
                      if (
                        vehicleRentAmount > 0 &&
                        purchaseData.vehicleNumber &&
                        formData.rentPaymentType === "immediate" &&
                        formData.rentPaymentAccountId
                      ) {
                        // Find vehicle rent payable linked to this purchase
                        // CRITICAL FIX: Match by reference number or transaction_id, and vehicle number in description
                        const purchaseReferenceNo =
                          newPurchase.reference_no ||
                          newPurchase.referenceNo ||
                          `PUR-${newPurchase.id}`;
                        const vehicleRentPayable = allPayablesList.find(
                          (pr) =>
                            pr.account_type === "vehicle" &&
                            pr.type === "payable" &&
                            (pr.transaction_id === newPurchase.id ||
                              pr.invoice_number === purchaseReferenceNo ||
                              pr.reference_no === purchaseReferenceNo ||
                              pr.invoice_number === `PUR-${newPurchase.id}` ||
                              pr.reference_no === `PUR-${newPurchase.id}` ||
                              (pr.description &&
                                (purchaseData.vehicleNumber ||
                                  purchaseData.vehicle_number) &&
                                pr.description.includes(
                                  purchaseData.vehicleNumber ||
                                    purchaseData.vehicle_number ||
                                    "",
                                )) ||
                              pr.sourceId === newPurchase.id ||
                              pr.source_id === newPurchase.id),
                        );

                        if (vehicleRentPayable) {
                          // Get all bank accounts to find cash account if needed for rent payment
                          const allBankAccountsForRent =
                            (await window.electronAPI?.getBankAccounts?.()) ||
                            [];
                          let rentFromAccountType = "bank_account";
                          let rentFromAccountId = null;

                          // If paying rent from cash, find the cash account
                          if (formData.rentPaymentAccountId === "cash") {
                            const cashAccount = allBankAccountsForRent.find(
                              (acc) => {
                                const accountType =
                                  acc.account_type || acc.accountType;
                                return accountType === "cash";
                              },
                            );
                            if (cashAccount) {
                              rentFromAccountType = "bank_account";
                              rentFromAccountId = cashAccount.id;
                            }
                          } else {
                            // Paying rent from bank account
                            rentFromAccountType = "bank_account";
                            rentFromAccountId = parseInt(
                              formData.rentPaymentAccountId,
                            );
                          }

                          const vehiclePaymentData = {
                            payable_receivable_id: vehicleRentPayable.id,
                            amount: vehicleRentAmount,
                            payment_date: formData.date,
                            payment_method:
                              formData.rentPaymentAccountId === "cash"
                                ? "cash"
                                : "bank_transfer",
                            reference_number: `PAY-PUR-${newPurchase.id}-VEH`,
                            notes: `Immediate payment for vehicle rent (purchase ${newPurchase.id})`,
                            from_account_type: rentFromAccountType,
                            from_account_id: rentFromAccountId,
                          };

                          if (window.electronAPI?.recordPayment) {
                            await window.electronAPI.recordPayment(
                              vehiclePaymentData,
                            );
                          }
                        } else {
                          // Log warning if vehicle rent payable not found but payment was made
                          console.warn(
                            `⚠️ Vehicle rent payable not found for purchase ${newPurchase.id} (reference: ${purchaseReferenceNo}), vehicle ${purchaseData.vehicleNumber || purchaseData.vehicle_number || "N/A"}. The transaction was recorded but payable entry may need manual update.`,
                          );
                        }
                      }
                    } catch (paymentRecordError) {
                      console.error(
                        "Error marking payables as paid:",
                        paymentRecordError,
                      );
                      // Don't fail the entire purchase if payment recording fails
                    }

                    setSuccessMessage(
                      `Purchase saved and payment of ${formatCurrency(paymentAmount)} made from ${accountName}! Stock updated for ${purchaseData.itemName}`,
                    );
                  } catch (paymentError) {
                    console.error(
                      "Error processing immediate payment:",
                      paymentError,
                    );
                    setSuccessMessage(
                      `Purchase saved but payment failed: ${paymentError.message}. Please pay manually from Payables.`,
                    );
                  }
                } else {
                  setSuccessMessage(
                    `Purchase saved successfully! Stock updated for ${purchaseData.itemName}`,
                  );
                }

                setTimeout(() => setSuccessMessage(""), 5000);

                // Reload data to refresh balances and ensure purchases list is up to date
                try {
                  await loadData();
                  // Also explicitly refresh purchases to ensure they're displayed
                  const latestPurchases =
                    (await window.electronAPI?.getPurchases?.()) || [];
                  setPurchases(latestPurchases);
                  console.log(
                    "✅ Final purchases refresh:",
                    latestPurchases.length,
                    "purchases",
                  );
                } catch (loadError) {
                  console.error("Error reloading data:", loadError);
                }

                // Show purchase popup
                setNewPurchaseData(purchaseData);
                setShowPurchasePopup(true);

                // Close form and reset after successful save
                setShowForm(false);

                // Reset form data
                setFormData({
                  supplierId: "",
                  supplierName: "",
                  date: new Date().toISOString().split("T")[0],
                  itemName: "",
                  weight: "",
                  unit: "kg", // Reset to default kg
                  truckWeights: [], // Reset truck weights
                  unitPrice: "",
                  vehicleNumber: "",
                  vehicleRent: "",
                  rentPayer: "",
                  totalAmount: "",
                  isNewItem: false,
                  selectedItemId: "",
                  itemSearchTerm: "",
                  paymentType: "credit",
                  paymentAccountId: "",
                  paymentAmount: "",
                  paymentNotes: "",
                  rentPaymentType: "credit",
                  rentPaymentAccountId: "",
                  rentPaymentAmount: "",
                });

                // Reset all suggestion states
                setVehicleSearchTerm("");
                setShowVehicleSuggestions(false);
                setSelectedVehicle(null);
                setItemSearchTerm("");
                setShowItemSuggestions(false);
                setSelectedItem(null);

                // Reset submission flag
                confirmationInProgressRef.current = false;
                setIsSubmitting(false);
              } else {
                console.error(
                  "window.electronAPI.addPurchase is not available",
                );
                confirmationInProgressRef.current = false;
                setIsSubmitting(false);
                confirmDialog.confirmAction({
                  title: "Add Failed",
                  message:
                    "Purchase API is not available. Please refresh the application.",
                  type: "danger",
                  confirmText: "OK",
                  onConfirm: () => {},
                });
              }
            } catch (error) {
              console.error("Error adding purchase:", error);
              confirmationInProgressRef.current = false;
              setIsSubmitting(false);
              confirmDialog.confirmAction({
                title: "Add Failed",
                message: `Error adding purchase: ${error.message || "Unknown error occurred"}`,
                type: "danger",
                confirmText: "OK",
                onConfirm: () => {},
              });
            } finally {
              // Ensure flags are reset even if there's an unexpected error
              confirmationInProgressRef.current = false;
              setIsSubmitting(false);
            }
          },
        });
        return; // Exit early after showing confirmation dialog
      }
    } catch (error) {
      console.error("Error saving purchase:", error);
      setIsSubmitting(false);
      confirmDialog.confirmAction({
        title: "Save Failed",
        message: `Error saving purchase: ${error.message || "Unknown error occurred"}`,
        type: "danger",
        confirmText: "OK",
        onConfirm: () => {},
      });
    }
  };

 

  const updateStockFromPurchase = async (purchaseData) => {
    try {
      console.log("Updating stock from purchase:", purchaseData);

      if (!purchaseData.isNewItem && purchaseData.selectedItemId) {
        // Update existing item stock
        const existingItem = items.find(
          (item) => item.id == purchaseData.selectedItemId,
        );

        if (existingItem) {
          const newStock =
            (existingItem.currentStock || 0) +
            (parseFloat(purchaseData.weight) || 0);
          const updatedItem = {
            ...existingItem,
            currentStock: newStock,
            purchasePrice: purchaseData.unitPrice, // Update purchase price
          };

          console.log("Updating existing item stock:", {
            itemName: existingItem.name,
            oldStock: existingItem.currentStock,
            newStock: newStock,
            addedWeight: purchaseData.weight,
          });

          // Update local state
          setItems((prevItems) =>
            prevItems.map((item) =>
              item.id === existingItem.id ? updatedItem : item,
            ),
          );

          // Update in database if API available
          if (window.electronAPI && window.electronAPI.updateItem) {
            try {
              await window.electronAPI.updateItem(existingItem.id, {
                currentStock: newStock,
                purchasePrice: purchaseData.unitPrice,
              });
              console.log("Item stock updated in database:", {
                itemId: existingItem.id,
                newStock,
              });
            } catch (error) {
              console.error("Error updating item stock in database:", error);
            }
          }
        }
      } else if (purchaseData.isNewItem && purchaseData.itemName) {
        // Create new item
        const newItem = {
          id: Date.now(),
          name: purchaseData.itemName,
          category: "Scrap",
          description: `Purchased item - ${purchaseData.itemName}`,
          unit: "kg",
          purchasePrice: purchaseData.unitPrice,
          sellingPrice: Math.round(purchaseData.unitPrice * 1.1), // 10% markup
          currentStock: parseFloat(purchaseData.weight) || 0,
          created_at: new Date().toISOString(),
        };

        console.log("Creating new item for stock:", newItem);

        // Add to local state
        setItems((prevItems) => [...prevItems, newItem]);

        // Save to database if API available
        if (window.electronAPI && window.electronAPI.addItem) {
          try {
            const savedItem = await window.electronAPI.addItem(newItem);
            console.log("New item saved to database:", savedItem);

            // Update local state with the saved item (to get the real ID)
            setItems((prevItems) =>
              prevItems.map((item) =>
                item.id === newItem.id ? savedItem : item,
              ),
            );
          } catch (error) {
            console.error("Error saving new item to database:", error);
          }
        }
      }

      console.log("Stock update completed successfully");
    } catch (error) {
      console.error("Error updating stock:", error);
    }
  };

  const autoRegisterVehicle = async (vehicleData) => {
    try {
      if (!vehicleData.vehicleNumber || !formData.autoRegisterVehicle) return;

      // Check if vehicle already exists
      const existingVehicle = vehicles.find(
        (v) =>
          (v.plate_number &&
            vehicleData.vehicleNumber &&
            v.plate_number.toLowerCase() ===
              vehicleData.vehicleNumber.toLowerCase()) ||
          (v.plateNumber &&
            vehicleData.vehicleNumber &&
            v.plateNumber.toLowerCase() ===
              vehicleData.vehicleNumber.toLowerCase()),
      );

      if (!existingVehicle) {
        const newVehicle = {
          name: vehicleData.vehicleNumber,
          plate_number: vehicleData.vehicleNumber,
          plateNumber: vehicleData.vehicleNumber,
          type: "Truck",
          model: "Unknown",
          year: new Date().getFullYear(),
          capacity: 0,
          status: "active",
          notes: `Auto-registered during purchase on ${new Date().toLocaleDateString()}`,
        };

        console.log("Auto-registering vehicle:", newVehicle);

        if (window.electronAPI && window.electronAPI.createVehicle) {
          try {
            const savedVehicle =
              await window.electronAPI.createVehicle(newVehicle);
            console.log("Vehicle auto-registered:", savedVehicle);
            // Update local vehicles state
            setVehicles((prev) => [...prev, savedVehicle]);
          } catch (error) {
            console.error("Error auto-registering vehicle:", error);
          }
        }
      }
    } catch (error) {
      console.error("Error in auto-register vehicle:", error);
    }
  };

  const updateSupplierAccount = async (purchaseData) => {
    try {
      // NOTE: This function should NOT update the balance in the database
      // The balance is already updated in storage.js addPurchase() method
      // This function only updates the local UI state for display purposes
      // The actual balance update happens in the backend (storage.js)

      const supplierAccount = supplierAccounts.find(
        (acc) => acc.supplierId == purchaseData.supplierId,
      );
      if (supplierAccount) {
        // Refresh supplier account from database to get the actual updated balance
        // Don't calculate here - use the balance from the database
        try {
          const supplier = await window.electronAPI?.getSupplier?.(
            purchaseData.supplierId,
          );
          if (supplier) {
            const actualBalance = parseFloat(supplier.current_balance) || 0;
            const updatedAccount = {
              ...supplierAccount,
              currentBalance: actualBalance,
            };

            // Update local state with actual balance from database
            setSupplierAccounts((prevAccounts) =>
              prevAccounts.map((acc) =>
                acc.id === supplierAccount.id ? updatedAccount : acc,
              ),
            );

            console.log(
              "✅ Supplier account UI updated with actual balance from database:",
              {
                supplierId: supplierAccount.supplierId,
                balance: actualBalance,
              },
            );
          }
        } catch (error) {
          console.error("Error refreshing supplier balance for UI:", error);
          // Fallback: just refresh all data
          await loadData();
        }
      }
    } catch (error) {
      console.error("Error updating supplier account:", error);
    }
  };

  const handleInventorySubmit = async (e) => {
    e.preventDefault();
    try {
      const itemData = {
        ...inventoryForm,
        purchasePrice: parseFloat(inventoryForm.purchasePrice) || 0,
        sellingPrice: parseFloat(inventoryForm.sellingPrice) || 0,
        minStock: parseFloat(inventoryForm.minStock) || 0,
        currentStock: parseFloat(inventoryForm.currentStock) || 0,
      };

      if (editingItem) {
        // Update existing item
        if (window.electronAPI && window.electronAPI.updateItem) {
          try {
            const updatedItem = await window.electronAPI.updateItem(
              editingItem.id,
              itemData,
            );
            setItems((prev) =>
              prev.map((item) =>
                item.id === editingItem.id ? updatedItem : item,
              ),
            );
            console.log("Item updated successfully:", updatedItem);
          } catch (error) {
            console.error("Error updating item:", error);
            confirmDialog.confirmAction({
              title: "Update Failed",
              message: `Error updating item: ${error.message || "Unknown error occurred"}`,
              type: "danger",
              confirmText: "OK",
              onConfirm: () => {},
            });
            return;
          }
        } else {
          // Fallback for development
          const updatedItems = items.map((item) =>
            item.id === editingItem.id
              ? { ...item, ...itemData, updated_at: new Date().toISOString() }
              : item,
          );
          setItems(updatedItems);
        }
      } else {
        // Add new item
        if (window.electronAPI && window.electronAPI.addItem) {
          try {
            const newItem = await window.electronAPI.addItem(itemData);
            setItems((prev) => [...prev, newItem]);
            console.log("Item added successfully:", newItem);
          } catch (error) {
            console.error("Error adding item:", error);
            confirmDialog.confirmAction({
              title: "Add Failed",
              message: `Error adding item: ${error.message || "Unknown error occurred"}`,
              type: "danger",
              confirmText: "OK",
              onConfirm: () => {},
            });
            return;
          }
        } else {
          // Fallback for development
          const newItem = {
            id: Date.now(),
            ...itemData,
            created_at: new Date().toISOString(),
          };
          setItems((prev) => [...prev, newItem]);
        }
      }

      setEditingItem(null);
      setInventoryForm({
        name: "",
        category: "",
        description: "",
        unit: "",
        purchasePrice: "",
        sellingPrice: "",
        minStock: "",
        currentStock: "",
      });
    } catch (error) {
      console.error("Error saving item:", error);
      confirmDialog.confirmAction({
        title: "Save Failed",
        message: `Error saving item: ${error.message || "Unknown error occurred"}`,
        type: "danger",
        confirmText: "OK",
        onConfirm: () => {},
      });
    }
  };

  const handleCategorySubmit = async (e) => {
    e.preventDefault();
    try {
      const newCategory = {
        id: Date.now(),
        ...categoryForm,
        created_at: new Date().toISOString(),
      };
      setCategories([...categories, newCategory]);

      setShowCategoryForm(false);
      setCategoryForm({ name: "", description: "" });
    } catch (error) {
      console.error("Error saving category:", error);
    }
  };

  const handleStockAdjustment = async (itemId, adjustment) => {
    try {
      const item = items.find((i) => i.id === itemId);
      if (!item) return;

      const newStock = Math.max(0, item.currentStock + adjustment);
      const updatedItem = { ...item, currentStock: newStock };

      setItems(items.map((i) => (i.id === itemId ? updatedItem : i)));
    } catch (error) {
      console.error("Error adjusting stock:", error);
    }
  };

  // Helper function to reverse purchase effects (for editing)
  const reversePurchaseEffects = async (oldPurchase) => {
    try {
      if (!oldPurchase || !oldPurchase.id) return;

      // Reverse supplier balance - subtract what was added
      if (oldPurchase.supplierId && window.electronAPI?.updateAccountBalance) {
        const itemsTotal = (() => {
          if (
            oldPurchase.unit === "truck" &&
            oldPurchase.trucks &&
            oldPurchase.trucks.length > 0
          ) {
            const totalWeight = oldPurchase.trucks.reduce(
              (sum, truck) => sum + (parseFloat(truck.weight) || 0),
              0,
            );
            return Math.round(
              totalWeight *
                (parseFloat(oldPurchase.unitPrice || oldPurchase.unit_price) ||
                  0),
            );
          } else {
            return Math.round(
              (parseFloat(oldPurchase.weight) || 0) *
                (parseFloat(oldPurchase.unitPrice || oldPurchase.unit_price) ||
                  0),
            );
          }
        })();

        const itemsPaymentAmount = parseFloat(
          oldPurchase.paidAmount || oldPurchase.paid_amount || 0,
        );
        const itemsCreditAmount = itemsTotal - itemsPaymentAmount;

        // Reverse items credit (subtract from supplier balance)
        if (itemsCreditAmount > 0) {
          await window.electronAPI.updateAccountBalance(
            "supplier",
            oldPurchase.supplierId,
            itemsCreditAmount,
            "subtract",
          );
          console.log(
            `🔄 Reversed items credit: -${itemsCreditAmount} from supplier ${oldPurchase.supplierId}`,
          );
        }

        // Reverse rent if supplier was paying
        const totalVehicleRent = (() => {
          if (
            oldPurchase.unit === "truck" &&
            oldPurchase.trucks &&
            oldPurchase.trucks.length > 0
          ) {
            return oldPurchase.trucks.reduce(
              (sum, truck) =>
                sum +
                (parseFloat(truck.vehicleRent || truck.vehicle_rent) || 0),
              0,
            );
          } else {
            return (
              parseFloat(oldPurchase.vehicleRent || oldPurchase.vehicle_rent) ||
              0
            );
          }
        })();

        const payFromSupplierAmt =
          parseFloat(
            oldPurchase.rentPaymentAmount || oldPurchase.rent_payment_amount,
          ) || 0;
        const reversalAmt =
          payFromSupplierAmt > 0 ? payFromSupplierAmt : totalVehicleRent;
        if (oldPurchase.rentPayer === "pay_from_supplier" && reversalAmt > 0) {
          await window.electronAPI.updateAccountBalance(
            "supplier",
            oldPurchase.supplierId,
            reversalAmt,
            "add",
          );
          console.log(
            `🔄 Reversed pay-from-supplier rent: +${reversalAmt} to supplier ${oldPurchase.supplierId}`,
          );
        }
      }

      // Stock is calculated dynamically from purchases/sales, so updating the purchase record will automatically update stock
      console.log(
        `🔄 Reversed supplier balance effects for purchase #${oldPurchase.id}`,
      );
    } catch (error) {
      console.error("Error reversing purchase effects:", error);
      throw error;
    }
  };

  // Helper function to apply purchase effects (for editing - after reversing old purchase)
  const applyPurchaseEffects = async (newPurchaseData) => {
    try {
      if (!newPurchaseData) return;

      // Apply supplier balance - add what should be added
      if (
        newPurchaseData.supplierId &&
        window.electronAPI?.updateAccountBalance
      ) {
        const itemsTotal = (() => {
          if (
            newPurchaseData.unit === "truck" &&
            newPurchaseData.trucks &&
            newPurchaseData.trucks.length > 0
          ) {
            const totalWeight = newPurchaseData.trucks.reduce(
              (sum, truck) => sum + (parseFloat(truck.weight) || 0),
              0,
            );
            return Math.round(
              totalWeight * (parseFloat(newPurchaseData.unitPrice) || 0),
            );
          } else {
            return Math.round(
              (parseFloat(newPurchaseData.weight) || 0) *
                (parseFloat(newPurchaseData.unitPrice) || 0),
            );
          }
        })();

        const itemsPaymentAmount = parseFloat(
          newPurchaseData.paymentAmount || 0,
        );
        const itemsCreditAmount = itemsTotal - itemsPaymentAmount;

        // Apply items credit (add to supplier balance)
        if (itemsCreditAmount > 0) {
          await window.electronAPI.updateAccountBalance(
            "supplier",
            newPurchaseData.supplierId,
            itemsCreditAmount,
            "add",
          );
          console.log(
            `✅ Applied items credit: +${itemsCreditAmount} to supplier ${newPurchaseData.supplierId}`,
          );
        }

        // Apply rent if supplier is paying
        const totalVehicleRent = (() => {
          if (
            newPurchaseData.unit === "truck" &&
            newPurchaseData.trucks &&
            newPurchaseData.trucks.length > 0
          ) {
            return newPurchaseData.trucks.reduce(
              (sum, truck) => sum + (parseFloat(truck.vehicleRent) || 0),
              0,
            );
          } else {
            return parseFloat(newPurchaseData.vehicleRent) || 0;
          }
        })();

        const payFromSupplierAmtNew =
          parseFloat(
            newPurchaseData.rentPaymentAmount ||
              newPurchaseData.rent_payment_amount,
          ) || 0;
        const applyAmt =
          payFromSupplierAmtNew > 0 ? payFromSupplierAmtNew : totalVehicleRent;
        if (newPurchaseData.rentPayer === "pay_from_supplier" && applyAmt > 0) {
          await window.electronAPI.updateAccountBalance(
            "supplier",
            newPurchaseData.supplierId,
            applyAmt,
            "subtract",
          );
          console.log(
            `✅ Applied pay-from-supplier rent: -${applyAmt} from supplier ${newPurchaseData.supplierId}`,
          );
        }
      }

      // Stock is calculated dynamically, so updating the purchase record will automatically update stock
      console.log(
        `✅ Applied supplier balance effects for purchase #${newPurchaseData.id || "NEW"}`,
      );
    } catch (error) {
      console.error("Error applying purchase effects:", error);
      throw error;
    }
  };

  const handleEdit = (item) => {
    if (activeTab === "purchases") {
      setEditingPurchase(item);

      // Load trucks array if available, otherwise construct from legacy fields
      let trucksArray = [];
      if (item.trucks && Array.isArray(item.trucks) && item.trucks.length > 0) {
        trucksArray = item.trucks.map((truck) => ({
          weight: (parseFloat(truck.weight) || 0).toString(),
          vehicleNumber: truck.vehicleNumber || truck.vehicle_number || "",
          vehicleRent: (
            parseFloat(truck.vehicleRent || truck.vehicle_rent) || 0
          ).toString(),
        }));
      } else if (
        item.unit === "truck" &&
        item.truckWeights &&
        item.truckWeights.length > 0
      ) {
        // Backward compatibility: construct trucks array from truckWeights
        trucksArray = item.truckWeights.map((w, idx) => ({
          weight: (parseFloat(w) || 0).toString(),
          vehicleNumber: "",
          vehicleRent:
            idx === 0 ? (parseFloat(item.vehicleRent) || 0).toString() : "0",
        }));
      } else if (item.unit === "truck" && item.truckWeight) {
        // Single truck weight
        trucksArray = [
          {
            weight: (parseFloat(item.truckWeight) || 0).toString(),
            vehicleNumber: item.vehicleNumber || "",
            vehicleRent: (parseFloat(item.vehicleRent) || 0).toString(),
          },
        ];
      }

      // Find the item by name to get selectedItemId
      const existingItem = items.find(
        (i) =>
          (i.name &&
            item.itemName &&
            i.name.toLowerCase() === item.itemName.toLowerCase()) ||
          (i.itemName &&
            item.itemName &&
            i.itemName.toLowerCase() === item.itemName.toLowerCase()),
      );

      // Determine payment type and account from purchase data
      const paymentType =
        item.bank_account_id || item.payment_account_id
          ? "immediate"
          : "credit";
      const paymentAccountId =
        item.bank_account_id || item.payment_account_id || "";
      const paidAmount = parseFloat(item.paidAmount || item.paid_amount || 0);

      // Determine rent payment type from purchase data
      const rentPaymentType =
        item.rentPaymentType || item.rent_payment_type || "credit";
      const rentPaymentAccountId =
        item.rentPaymentAccountId || item.rent_payment_account_id || "";
      const rentPaymentAmount = parseFloat(
        item.rentPaymentAmount || item.rent_payment_amount || 0,
      );

      setFormData({
        supplierId: item.supplierId || item.supplier_id || "",
        supplierName: item.supplierName || item.supplier_name || "",
        date: item.date || new Date().toISOString().split("T")[0],
        fromAddress: item.fromAddress || item.from_address || "",
        itemName: item.itemName || item.item_name || "",
        weight:
          item.unit === "truck" && trucksArray.length > 0
            ? trucksArray
                .reduce((sum, t) => sum + (parseFloat(t.weight) || 0), 0)
                .toString()
            : item.weight
              ? item.weight.toString()
              : "",
        unit: item.unit || "kg",
        trucks:
          trucksArray.length > 0
            ? trucksArray
            : item.unit === "truck"
              ? [{ weight: "", vehicleNumber: "", vehicleRent: "" }]
              : [],
        truckWeights: item.truckWeights
          ? item.truckWeights.map((w) => w.toString())
          : item.truckWeight
            ? [item.truckWeight.toString()]
            : [],
        unitPrice:
          item.unitPrice || item.unit_price
            ? (item.unitPrice || item.unit_price).toString()
            : "",
        vehicleNumber: item.vehicleNumber || item.vehicle_number || "",
        vehicleRent:
          item.vehicleRent || item.vehicle_rent
            ? (item.vehicleRent || item.vehicle_rent).toString()
            : "",
        rentPayer: item.rentPayer || item.rent_payer || "owner",
        totalAmount:
          item.totalAmount || item.total_amount
            ? (item.totalAmount || item.total_amount).toString()
            : "",
        // Payment fields
        paymentType: paymentType,
        paymentAccountId:
          paymentAccountId === "cash" ? "cash" : paymentAccountId.toString(),
        paymentAmount: paidAmount > 0 ? paidAmount.toString() : "",
        paymentNotes: item.paymentNotes || item.payment_notes || "",
        // Rent payment fields
        rentPaymentType: rentPaymentType,
        rentPaymentAccountId:
          rentPaymentAccountId === "cash"
            ? "cash"
            : rentPaymentAccountId.toString(),
        rentPaymentAmount:
          rentPaymentAmount > 0 ? rentPaymentAmount.toString() : "",
        // Item selection fields
        isNewItem: false,
        selectedItemId: existingItem
          ? existingItem.id || existingItem.item_id || ""
          : "",
        itemSearchTerm: item.itemName || item.item_name || "",
        bank_account_id: item.bank_account_id || item.payment_account_id || "",
        destination: item.destination || "vehicle",
        warehouseName: item.warehouse_name || item.warehouseName || "Main",
      });
      setShowForm(true);
    } else {
      setEditingItem(item);
      setInventoryForm({
        name: item.name,
        category: item.category,
        description: item.description,
        unit: item.unit,
        purchasePrice: item.purchasePrice.toString(),
        sellingPrice: item.sellingPrice.toString(),
        minStock: item.minStock.toString(),
        currentStock: item.currentStock.toString(),
      });
    }
  };

  // State for delete reason dialog
  const [showDeleteReasonDialog, setShowDeleteReasonDialog] = useState(false);
  const [deleteReason, setDeleteReason] = useState("");
  const [pendingDeleteId, setPendingDeleteId] = useState(null);
  const [pendingDeleteItem, setPendingDeleteItem] = useState(null);

  const handleDelete = async (itemId) => {
    // Validate itemId
    if (!itemId || itemId === null || itemId === undefined) {
      console.error("Invalid itemId provided to handleDelete:", itemId);
      confirmDialog.confirmAction({
        title: "Delete Failed",
        message: "Invalid item ID provided for deletion.",
        type: "danger",
        confirmText: "OK",
        onConfirm: () => {},
      });
      return;
    }

    const itemType = activeTab === "purchases" ? "purchase" : "item";
    const item =
      activeTab === "purchases"
        ? purchases.find((p) => p.id === itemId)
        : items.find((i) => i.id === itemId);

    const itemName = item
      ? item.itemName || item.name || `ID ${itemId}`
      : `ID ${itemId}`;

    // For purchases, show reason dialog first
    if (activeTab === "purchases" && item) {
      const purchase = item;
      setPendingDeleteId(itemId);
      setPendingDeleteItem(purchase);
      setDeleteReason("");
      setShowDeleteReasonDialog(true);
      return;
    }

    // For items (not purchases), use the standard confirmation
    confirmDialog.confirmDelete({
      title: `Delete ${itemType.charAt(0).toUpperCase() + itemType.slice(1)}`,
      message: `Are you sure you want to delete "${itemName}"? This action cannot be undone and will permanently remove the ${itemType} and all related stock data.`,
      itemName: itemName,
      onConfirm: async () => {
        try {
          if (window.electronAPI && window.electronAPI.deleteItem) {
            try {
              await window.electronAPI.deleteItem(itemId);
              setItems((prev) => prev.filter((item) => item.id !== itemId));
              console.log("Item deleted successfully");
            } catch (error) {
              console.error("Error deleting item:", error);
              confirmDialog.confirmAction({
                title: "Delete Failed",
                message: `Error deleting item: ${error.message || "Unknown error occurred"}`,
                type: "danger",
                confirmText: "OK",
                onConfirm: () => {},
              });
            }
          } else {
            setItems((prev) => prev.filter((item) => item.id !== itemId));
          }
        } catch (error) {
          console.error(`Error deleting ${itemType}:`, error);
          confirmDialog.confirmAction({
            title: "Delete Failed",
            message: `Error deleting ${itemType}: ${error.message || "Unknown error occurred"}`,
            type: "danger",
            confirmText: "OK",
            onConfirm: () => {},
          });
        }
      },
    });
  };

  // Handle purchase deletion with reason
  const handlePurchaseDeleteWithReason = async () => {
    if (!deleteReason || deleteReason.trim() === "") {
      confirmDialog.confirmAction({
        title: "Reason Required",
        message: "Please provide a reason for deleting this purchase.",
        type: "warning",
        confirmText: "OK",
        onConfirm: () => {},
      });
      return;
    }

    const itemId = pendingDeleteId;
    const purchase = pendingDeleteItem;

    if (!itemId || !purchase) {
      setShowDeleteReasonDialog(false);
      return;
    }

    const purchaseDetails = [];

    if (purchase.itemName) {
      if (purchase.unit === "truck" && purchase.numberOfTrucks) {
        // Support both old (single truckWeight) and new (array truckWeights) format
        const truckWeights =
          purchase.truckWeights ||
          (purchase.truckWeight ? [purchase.truckWeight] : []);
        const totalWeight = truckWeights.reduce(
          (sum, w) => sum + (parseFloat(w) || 0),
          0,
        );
        const weightDetails =
          truckWeights.length > 0
            ? truckWeights.map((w, i) => `Truck ${i + 1}: ${w} kg`).join(", ")
            : `${purchase.numberOfTrucks} truck(s)`;
        purchaseDetails.push(
          `• Item: ${purchase.itemName} (${weightDetails}, Total: ${totalWeight} kg) - will be removed from stock`,
        );
      } else {
        purchaseDetails.push(
          `• Item: ${purchase.itemName} (${purchase.weight || 0} kg) - will be removed from stock`,
        );
      }
    }
    if (purchase.vehicleRent && parseFloat(purchase.vehicleRent) > 0) {
      purchaseDetails.push(
        `• Vehicle rent: ${formatCurrency(purchase.vehicleRent)} - transaction will be deleted`,
      );
    }
    if (purchase.supplierName) {
      purchaseDetails.push(`• Supplier balance will be adjusted`);
    }

    const detailedMessage = `Are you sure you want to delete this purchase?\n\nReason: ${deleteReason}\n\nThis will:\n${purchaseDetails.join("\n")}\n\nThis action cannot be undone.`;

    confirmDialog.confirmDelete({
      title: "Confirm Purchase Deletion",
      message: detailedMessage,
      itemName: purchase.itemName || `Purchase #${itemId}`,
      onConfirm: async () => {
        setShowDeleteReasonDialog(false);
        try {
          if (window.electronAPI && window.electronAPI.deletePurchase) {
            try {
              // Pass reason to deletePurchase function
              const result = await window.electronAPI.deletePurchase(
                itemId,
                deleteReason.trim(),
              );
              console.log("Purchase deletion result:", result);

              // Remove from local state regardless of result
              setPurchases((prev) =>
                prev.filter((purchase) => purchase.id !== itemId),
              );

              // Refresh data to ensure UI is synchronized
              try {
                const updatedPurchases =
                  (await window.electronAPI?.getPurchases?.()) || [];
                setPurchases(updatedPurchases);
                await loadData(); // Reload all data to refresh balances
              } catch (refreshError) {
                console.error("Error refreshing purchases:", refreshError);
              }

              // Check if it was actually deleted or just not found
              if (
                result &&
                result.message &&
                result.message.includes("not found")
              ) {
                console.log("Purchase was already deleted from database");
              } else {
                console.log("Purchase deleted successfully");
                confirmDialog.confirmAction({
                  title: "Purchase Deleted",
                  message:
                    "Purchase has been deleted successfully. All related data (stock, supplier balance, bank/cash balance, vehicle rent, transactions, payables, purchase payments) have been reversed.",
                  type: "success",
                  confirmText: "OK",
                  onConfirm: () => {},
                });
              }
            } catch (error) {
              console.error("Error deleting purchase:", error);

              // Even if there's an error, remove from local state to keep UI in sync
              setPurchases((prev) =>
                prev.filter((purchase) => purchase.id !== itemId),
              );

              // Refresh data to ensure UI is synchronized
              try {
                const updatedPurchases =
                  (await window.electronAPI?.getPurchases?.()) || [];
                setPurchases(updatedPurchases);
                await loadData(); // Reload all data to refresh balances
              } catch (refreshError) {
                console.error("Error refreshing purchases:", refreshError);
              }

              // Only show error if it's not a "not found" error
              if (!error.message || !error.message.includes("not found")) {
                confirmDialog.confirmAction({
                  title: "Delete Failed",
                  message: `Error deleting purchase: ${error.message || "Unknown error occurred"}`,
                  type: "danger",
                  confirmText: "OK",
                  onConfirm: () => {},
                });
              }
            }
          } else {
            // Fallback for development
            setPurchases((prev) =>
              prev.filter((purchase) => purchase.id !== itemId),
            );
          }
        } catch (error) {
          console.error("Error deleting purchase:", error);
          confirmDialog.confirmAction({
            title: "Delete Failed",
            message: `Error deleting purchase: ${error.message || "Unknown error occurred"}`,
            type: "danger",
            confirmText: "OK",
            onConfirm: () => {},
          });
        } finally {
          setDeleteReason("");
          setPendingDeleteId(null);
          setPendingDeleteItem(null);
        }
      },
    });
  };

  const handleSupplierChange = (supplierId) => {
    const supplier = suppliers.find((s) => s.id == supplierId);
    if (supplier) {
      setFormData({
        ...formData,
        supplierId: supplierId,
        supplierName: supplier.name,
      });
      console.log("Selected supplier:", supplier);
    } else {
      setFormData({
        ...formData,
        supplierId: "",
        supplierName: "",
      });
    }
  };

  // Function to refresh suppliers from database
  const refreshSuppliers = async () => {
    try {
      if (window.electronAPI && window.electronAPI.getSuppliers) {
        const freshSuppliers = await window.electronAPI.getSuppliers();
        setSuppliers(freshSuppliers);
        console.log("Refreshed suppliers:", freshSuppliers);

        // Update supplier accounts as well
        const updatedSupplierAccounts = freshSuppliers.map((supplier) => ({
          id: supplier.id,
          supplierId: supplier.id,
          supplierName: supplier.name,
          openingBalance: supplier.opening_balance || 0.0,
          currentBalance: supplier.current_balance || 0.0,
        }));
        setSupplierAccounts(updatedSupplierAccounts);
      }
    } catch (error) {
      console.error("Error refreshing suppliers:", error);
    }
  };

  // Function to refresh all data from database
  const refreshAllData = async () => {
    try {
      setLoading(true);
      console.log("Refreshing all data from database...");

      // Refresh suppliers
      if (window.electronAPI && window.electronAPI.getSuppliers) {
        const freshSuppliers = await window.electronAPI.getSuppliers();
        setSuppliers(freshSuppliers);
        console.log("Refreshed suppliers:", freshSuppliers);

        // Update supplier accounts
        const updatedSupplierAccounts = freshSuppliers.map((supplier) => ({
          id: supplier.id,
          supplierId: supplier.id,
          supplierName: supplier.name,
          openingBalance: supplier.opening_balance || 0.0,
          currentBalance: supplier.current_balance || 0.0,
        }));
        setSupplierAccounts(updatedSupplierAccounts);
      }

      // Refresh purchases
      if (window.electronAPI && window.electronAPI.getPurchases) {
        const freshPurchases = await window.electronAPI.getPurchases();
        setPurchases(freshPurchases);
        console.log("Refreshed purchases:", freshPurchases);
      }

      // Refresh items
      if (window.electronAPI && window.electronAPI.getItems) {
        const freshItems = await window.electronAPI.getItems();
        setItems(freshItems);
        console.log("Refreshed items:", freshItems);
      }

      setLoading(false);
      console.log("Data refresh completed");
    } catch (error) {
      console.error("Error refreshing data:", error);
      setLoading(false);
      confirmDialog.confirmAction({
        title: "Refresh Failed",
        message: `Error refreshing data: ${error.message || "Unknown error occurred"}`,
        type: "danger",
        confirmText: "OK",
        onConfirm: () => {},
      });
    }
  };

  // Function to calculate and display financial summary
  const calculateFinancialSummary = () => {
    const totalPayable = supplierAccounts.reduce(
      (sum, acc) => sum + (acc.currentBalance > 0 ? acc.currentBalance : 0),
      0,
    );
    const totalReceivable = supplierAccounts.reduce(
      (sum, acc) =>
        sum + (acc.currentBalance < 0 ? Math.abs(acc.currentBalance) : 0),
      0,
    );
    const netBalance = totalReceivable - totalPayable;

    return {
      totalPayable,
      totalReceivable,
      netBalance,
      netBalanceType: netBalance > 0 ? "Receivable" : "Payable",
    };
  };

  const generateBill = (purchase) => {
    console.log("Generating bill for purchase:", purchase);
    console.log("Purchase unit:", purchase?.unit);
    console.log("Purchase unitPrice:", purchase?.unitPrice);
    console.log("Purchase trucks:", purchase?.trucks);
    console.log("Purchase numberOfTrucks:", purchase?.numberOfTrucks);
    setSelectedPurchase(purchase);
    setShowBill(true);
  };

  const printNewPurchaseBill = async (purchaseData) => {
    await printPurchaseBill(
      purchaseData,
      companySettings,
      supplierAccounts,
      confirmDialog,
    );
  };

  const printBill = async () => {
    if (!selectedPurchase) return;
    await printPurchaseBill(
      selectedPurchase,
      companySettings,
      supplierAccounts,
      confirmDialog,
    );
  };

  const closeBill = () => {
    setShowBill(false);
    setSelectedPurchase(null);
  };

  // Handle select all purchases
  const handleSelectAllPurchases = () => {
    if (selectAllPurchases) {
      setSelectedPurchases([]);
      setSelectAllPurchases(false);
    } else {
      setSelectedPurchases(filteredPurchases.map((p) => p.id));
      setSelectAllPurchases(true);
    }
  };

  // Handle individual purchase selection
  const handleSelectPurchase = (purchaseId) => {
    if (selectedPurchases.includes(purchaseId)) {
      setSelectedPurchases((prev) => prev.filter((id) => id !== purchaseId));
      setSelectAllPurchases(false);
    } else {
      setSelectedPurchases((prev) => [...prev, purchaseId]);
      if (selectedPurchases.length + 1 === filteredPurchases.length) {
        setSelectAllPurchases(true);
      }
    }
  };

  // Bulk delete purchases
  const handleBulkDelete = async () => {
    if (selectedPurchases.length === 0) {
      confirmDialog.confirmAction({
        title: "No Selection",
        message: "Please select purchases to delete.",
        type: "warning",
        confirmText: "OK",
        onConfirm: () => {},
      });
      return;
    }

    confirmDialog.confirmDelete({
      title: "Delete Multiple Purchases",
      message: `Are you sure you want to delete ${selectedPurchases.length} selected purchase(s)? This action cannot be undone and will permanently remove all selected purchases and related stock data.`,
      itemName: `${selectedPurchases.length} purchases`,
      onConfirm: async () => {
        try {
          const deletionResults = {
            successful: [],
            failed: [],
            notFound: [],
          };

          if (window.electronAPI && window.electronAPI.deletePurchase) {
            // Delete each purchase from database
            // The database deletePurchase function handles all reversals automatically
            for (const purchaseId of selectedPurchases) {
              try {
                // Find the purchase to get its data (for logging purposes)
                const purchaseToDelete = purchases.find(
                  (p) => p.id === purchaseId,
                );

                if (!purchaseToDelete) {
                  deletionResults.notFound.push(purchaseId);
                  continue;
                }

                // Call deletePurchase - it handles all reversals (stock, supplier balance, bank/cash balance, transactions, payables, purchase_payments)
                const result = await window.electronAPI.deletePurchase(
                  purchaseId,
                  "Bulk delete",
                );

                if (
                  result &&
                  result.message &&
                  result.message.includes("not found")
                ) {
                  deletionResults.notFound.push(purchaseId);
                } else {
                  deletionResults.successful.push(purchaseId);
                }
              } catch (error) {
                console.error(`Error deleting purchase ${purchaseId}:`, error);
                if (error.message && error.message.includes("not found")) {
                  deletionResults.notFound.push(purchaseId);
                } else {
                  deletionResults.failed.push(purchaseId);
                }
              }
            }
            console.log("Bulk delete completed:", deletionResults);
          }

          // Update local state - remove all selected purchases regardless of deletion result
          setPurchases((prev) =>
            prev.filter((p) => !selectedPurchases.includes(p.id)),
          );
          setSelectedPurchases([]);
          setSelectAllPurchases(false);

          // Refresh data to ensure UI is synchronized
          try {
            const updatedPurchases =
              (await window.electronAPI?.getPurchases?.()) || [];
            setPurchases(updatedPurchases);
          } catch (refreshError) {
            console.error(
              "Error refreshing purchases after bulk delete:",
              refreshError,
            );
          }

          // Show summary of deletion results
          let message = "";
          if (deletionResults.successful.length > 0) {
            message += `✅ Successfully deleted ${deletionResults.successful.length} purchase(s)\n`;
          }
          if (deletionResults.notFound.length > 0) {
            message += `⚠️ ${deletionResults.notFound.length} purchase(s) were already deleted\n`;
          }
          if (deletionResults.failed.length > 0) {
            message += `❌ Failed to delete ${deletionResults.failed.length} purchase(s)\n`;
          }

          if (deletionResults.failed.length > 0) {
            confirmDialog.confirmAction({
              title: "Bulk Delete Results",
              message: message,
              type: "warning",
              confirmText: "OK",
              onConfirm: () => {},
            });
          } else if (message) {
            confirmDialog.confirmAction({
              title: "Bulk Delete Results",
              message: message,
              type: "success",
              confirmText: "OK",
              onConfirm: () => {},
            });
          }
        } catch (error) {
          console.error("Error in bulk delete:", error);
          confirmDialog.confirmAction({
            title: "Bulk Delete Failed",
            message: `Error deleting purchases: ${error.message || "Unknown error occurred"}`,
            type: "danger",
            confirmText: "OK",
            onConfirm: () => {},
          });
        }
      },
    });
  };

  // Export selected purchases
  const exportSelectedPurchases = () => {
    if (selectedPurchases.length === 0) {
      confirmDialog.confirmAction({
        title: "No Selection",
        message: "Please select purchases to export.",
        type: "warning",
        confirmText: "OK",
        onConfirm: () => {},
      });
      return;
    }
    const purchasesToExport = purchases.filter((p) =>
      selectedPurchases.includes(p.id),
    );
    exportToCSV(purchasesToExport, "selected_purchases");
  };

  // Export all purchases to CSV
  const exportAllPurchases = () => {
    if (filteredPurchases.length === 0) {
      confirmDialog.confirmAction({
        title: "No Data",
        message: "No purchases to export.",
        type: "warning",
        confirmText: "OK",
        onConfirm: () => {},
      });
      return;
    }
    exportToCSV(filteredPurchases, "all_purchases");
  };

  // Export function
  const exportPurchasesToCSV = (purchasesToExport) => {
    const headers = [
      "ID",
      "Supplier",
      "Date",
      "Item Name",
      "Unit",
      "Quantity",
      "Unit Price",
      "Current Stock",
      "Vehicle Number",
      "Vehicle Rent",
      "Total Amount",
    ];
    const csvContent = [
      headers.join(","),
      ...purchasesToExport.map((p) => {
        const currentItem = items.find(
          (item) =>
            (item.name &&
              p.itemName &&
              item.name.toLowerCase() === p.itemName.toLowerCase()) ||
            (item.itemName &&
              p.itemName &&
              item.itemName.toLowerCase() === p.itemName.toLowerCase()),
        );
        const currentStock = currentItem
          ? currentItem.currentStock || currentItem.weight || 0
          : 0;
        const unit = p.unit || "kg";
        const quantityLabel =
          unit === "truck" ? `${p.weight} truck(s)` : `${p.weight} kg`;

        return [
          p.id,
          `"${p.supplierName}"`,
          p.date,
          `"${p.itemName}"`,
          unit.toUpperCase(),
          quantityLabel,
          `${formatCurrency(p.unitPrice || 0)}/${unit}`,
          currentStock,
          `"${p.vehicleNumber || ""}"`,
          p.vehicleRent || 0,
          p.totalAmount,
        ].join(",");
      }),
    ].join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    link.setAttribute("href", url);
    link.setAttribute(
      "download",
      `purchases_${new Date().toISOString().split("T")[0]}.csv`,
    );
    link.style.visibility = "hidden";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Print all purchases
  const printAllPurchases = async () => {
    const printContent = `
      <div style="font-family: Arial, sans-serif; max-width: 1200px; margin: 0 auto; padding: 20px;">
        <div style="text-align: center; border-bottom: 2px solid #333; padding-bottom: 20px; margin-bottom: 30px;">
          <h1 style="font-size: 28px; margin: 0; color: #333;">ALL PURCHASES REPORT</h1>
          <p style="margin: 5px 0; color: #666;">Generated on: ${new Date().toLocaleDateString()}</p>
          <p style="margin: 5px 0; color: #666;">Total Purchases: ${filteredPurchases.length}</p>
          </div>
          
        <div style="margin: 20px 0; padding: 20px; background-color: #f8f9fa; border-radius: 8px; border: 1px solid #dee2e6;">
          <h3 style="margin: 0 0 15px 0; color: #333; font-size: 18px;">Summary</h3>
          <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 15px;">
            <div style="padding: 10px; background: white; border-radius: 5px; text-align: center;">
              <div style="font-size: 14px; color: #666; margin-bottom: 5px;">Total Amount</div>
              <div style="font-size: 20px; font-weight: bold; color: #28a745;">${formatCurrency(filteredPurchases.reduce((sum, p) => sum + (p.totalAmount || 0), 0))}</div>
            </div>
            <div style="padding: 10px; background: white; border-radius: 5px; text-align: center;">
              <div style="font-size: 14px; color: #666; margin-bottom: 5px;">Total Quantity</div>
              <div style="font-size: 20px; font-weight: bold; color: #007bff;">
                ${(() => {
                  const kgPurchases = filteredPurchases.filter(
                    (p) => !p.unit || p.unit === "kg",
                  );
                  const truckPurchases = filteredPurchases.filter(
                    (p) => p.unit === "truck",
                  );
                  const totalKg = Math.round(
                    kgPurchases.reduce((sum, p) => sum + (p.weight || 0), 0),
                  );
                  const totalTrucks = Math.round(
                    truckPurchases.reduce((sum, p) => sum + (p.weight || 0), 0),
                  );
                  let result = "";
                  if (totalKg > 0) result += `${totalKg} kg`;
                  if (totalKg > 0 && totalTrucks > 0) result += " + ";
                  if (totalTrucks > 0) result += `${totalTrucks} truck(s)`;
                  return result || "0";
                })()}
              </div>
            </div>
            <div style="padding: 10px; background: white; border-radius: 5px; text-align: center;">
              <div style="font-size: 14px; color: #666; margin-bottom: 5px;">Unique Suppliers</div>
              <div style="font-size: 20px; font-weight: bold; color: #6f42c1;">${[...new Set(filteredPurchases.map((p) => p.supplierName))].length}</div>
            </div>
          </div>
          </div>

        <table style="width: 100%; border-collapse: collapse; margin-top: 20px;">
            <thead>
            <tr style="background-color: #f8f9fa;">
              <th style="border: 1px solid #ddd; padding: 8px; text-align: left;">ID</th>
              <th style="border: 1px solid #ddd; padding: 8px; text-align: left;">Supplier</th>
              <th style="border: 1px solid #ddd; padding: 8px; text-align: left;">Date</th>
              <th style="border: 1px solid #ddd; padding: 8px; text-align: left;">Item Name</th>
              <th style="border: 1px solid #ddd; padding: 8px; text-align: left;">Unit</th>
              <th style="border: 1px solid #ddd; padding: 8px; text-align: left;">Quantity</th>
              <th style="border: 1px solid #ddd; padding: 8px; text-align: left;">Unit Price</th>
              <th style="border: 1px solid #ddd; padding: 8px; text-align: left;">Current Stock</th>
              <th style="border: 1px solid #ddd; padding: 8px; text-align: left;">Vehicle</th>
              <th style="border: 1px solid #ddd; padding: 8px; text-align: left;">Total Amount</th>
              </tr>
            </thead>
            <tbody>
              ${filteredPurchases
                .map((p) => {
                  const currentItem = items.find(
                    (item) =>
                      (item.name &&
                        p.itemName &&
                        item.name.toLowerCase() === p.itemName.toLowerCase()) ||
                      (item.itemName &&
                        p.itemName &&
                        item.itemName.toLowerCase() ===
                          p.itemName.toLowerCase()),
                  );
                  const currentStock = currentItem
                    ? currentItem.currentStock || currentItem.weight || 0
                    : 0;

                  return `
                <tr>
                <td style="border: 1px solid #ddd; padding: 8px;">${p.id}</td>
                <td style="border: 1px solid #ddd; padding: 8px;">${p.supplierName}</td>
                <td style="border: 1px solid #ddd; padding: 8px;">${p.date}</td>
                <td style="border: 1px solid #ddd; padding: 8px;">${p.itemName}</td>
                <td style="border: 1px solid #ddd; padding: 8px;">${(p.unit || "kg").toUpperCase()}</td>
                <td style="border: 1px solid #ddd; padding: 8px;">
                  ${
                    p.unit === "truck" && p.numberOfTrucks
                      ? (() => {
                          const truckWeights =
                            p.truckWeights ||
                            (p.truckWeight ? [p.truckWeight] : []);
                          const totalWeight = truckWeights.reduce(
                            (sum, w) => sum + (parseFloat(w) || 0),
                            0,
                          );
                          return `${p.numberOfTrucks} truck(s)${totalWeight > 0 ? ` (Total: ${Math.round(totalWeight)} kg)` : ""}`;
                        })()
                      : `${Math.round(p.weight || 0)} kg`
                  }
                </td>
                <td style="border: 1px solid #ddd; padding: 8px;">${formatCurrency(p.unitPrice || 0)}/kg</td>
                <td style="border: 1px solid #ddd; padding: 8px;">${Math.round(currentStock)} kg</td>
                <td style="border: 1px solid #ddd; padding: 8px;">${p.vehicleNumber || "N/A"}</td>
                <td style="border: 1px solid #ddd; padding: 8px; font-weight: bold;">${formatCurrency(p.totalAmount || 0)}</td>
                </tr>
              `;
                })
                .join("")}
            </tbody>
          </table>
      </div>
    `;

    await printData("All Purchases Report", printContent);
  };

  // Sort purchases by date (newest first) and then by ID (newest first) for consistent ordering
  const sortedPurchases = [...purchases].sort((a, b) => {
    // First sort by date (newest first)
    const dateA = new Date(a.date || a.created_at || 0);
    const dateB = new Date(b.date || b.created_at || 0);
    if (dateB.getTime() !== dateA.getTime()) {
      return dateB.getTime() - dateA.getTime();
    }
    // If dates are equal, sort by ID (newest first)
    return (b.id || 0) - (a.id || 0);
  });

  const filteredPurchases = sortedPurchases.filter((purchase) => {
    const matchesSearch =
      !searchTerm ||
      (purchase.supplierName &&
        purchase.supplierName
          .toLowerCase()
          .includes(searchTerm.toLowerCase())) ||
      (purchase.itemName &&
        purchase.itemName.toLowerCase().includes(searchTerm.toLowerCase()));
    const matchesSupplier =
      !selectedSupplier || purchase.supplierId == selectedSupplier;

    // Date filtering
    let matchesDate = true;
    if (dateFilter !== "all") {
      const purchaseDate = new Date(purchase.date);
      const today = new Date();
      const startOfDay = new Date(
        today.getFullYear(),
        today.getMonth(),
        today.getDate(),
      );

      switch (dateFilter) {
        case "today":
          matchesDate = purchaseDate >= startOfDay;
          break;
        case "week":
          const startOfWeek = new Date(startOfDay);
          startOfWeek.setDate(startOfDay.getDate() - startOfDay.getDay());
          matchesDate = purchaseDate >= startOfWeek;
          break;
        case "month":
          const startOfMonth = new Date(
            today.getFullYear(),
            today.getMonth(),
            1,
          );
          matchesDate = purchaseDate >= startOfMonth;
          break;
        case "year":
          const startOfYear = new Date(today.getFullYear(), 0, 1);
          matchesDate = purchaseDate >= startOfYear;
          break;
      }
    }

    return matchesSearch && matchesSupplier && matchesDate;
  });

  const filteredItems = items.filter((item) => {
    const matchesSearch =
      (item.name &&
        searchTerm &&
        item.name.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (item.itemName &&
        searchTerm &&
        item.itemName.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (item.description &&
        searchTerm &&
        item.description.toLowerCase().includes(searchTerm.toLowerCase()));
    const matchesCategory =
      !selectedCategory || item.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  // Removed console.logs to prevent unnecessary re-renders and improve performance

  return (
    <>
      <div className="space-y-6">
        {/* Dashboard Header */}
        <div className="flex justify-between items-center py-4">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">
              Purchases & Inventory
            </h1>
            <p className="text-gray-600">
              Manage purchases and inventory items
            </p>
          </div>

          <div className="flex flex-wrap gap-3 mt-6">
            <button
              onClick={() => setShowForm(true)}
              className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
            >
              New Purchase
            </button>
          </div>
        </div>

        {/* Success Message */}
        {successMessage && (
          <div className="bg-green-50 border border-green-200 rounded-md p-4">
            <div className="flex">
              <div className="flex-shrink-0">
                <svg
                  className="h-5 w-5 text-green-400"
                  viewBox="0 0 20 20"
                  fill="currentColor"
                >
                  <path
                    fillRule="evenodd"
                    d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                    clipRule="evenodd"
                  />
                </svg>
              </div>
              <div className="ml-3">
                <p className="text-sm font-medium text-green-800">
                  {successMessage}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Dashboard Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-blue-50 p-4 rounded-lg border border-blue-200">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-blue-100 rounded-lg flex-shrink-0">
                <svg
                  className="w-5 h-5 sm:w-6 sm:h-6 text-blue-600"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                  />
                </svg>
              </div>
              <div className="ml-3 flex-1 min-w-0">
                <p className="text-sm font-medium text-blue-600">
                  Total Purchases
                </p>
                <p className="text-lg sm:text-xl lg:text-2xl font-bold text-blue-900 truncate">
                  {formatNumberCompact(purchases.length)}
                </p>
              </div>
            </div>
          </div>

          <div className="bg-orange-50 p-4 rounded-lg border border-orange-200">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-orange-100 rounded-lg flex-shrink-0">
                <svg
                  className="w-5 h-5 sm:w-6 sm:h-6 text-orange-600"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"
                  />
                </svg>
              </div>
              <div className="ml-3 flex-1 min-w-0">
                <p className="text-sm font-medium text-orange-600">
                  Total Suppliers
                </p>
                <p className="text-lg sm:text-xl lg:text-2xl font-bold text-orange-900 truncate">
                  {formatNumberCompact(suppliers.length)}
                </p>
              </div>
            </div>
          </div>

          <div className="bg-purple-50 p-4 rounded-lg border border-purple-200">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-purple-100 rounded-lg flex-shrink-0">
                <svg
                  className="w-5 h-5 sm:w-6 sm:h-6 text-purple-600"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4"
                  />
                </svg>
              </div>
              <div className="ml-3 flex-1 min-w-0">
                <p className="text-sm font-medium text-purple-600">
                  Total Stock Items
                </p>
                <p className="text-lg sm:text-xl lg:text-2xl font-bold text-purple-900 truncate">
                  {formatNumberCompact(items.length)}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Search and Filters */}
        <div className="bg-white p-4 rounded-lg shadow border">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {/* Search */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Search
              </label>
              <input
                type="text"
                placeholder="Search by supplier, item name..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>

            {/* Supplier Filter */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Supplier
              </label>
              <select
                value={selectedSupplier}
                onChange={(e) => setSelectedSupplier(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="">All Suppliers</option>
                {suppliers.map((supplier) => (
                  <option key={supplier.id} value={supplier.id}>
                    {supplier.name}
                  </option>
                ))}
              </select>
              {formErrors.supplierId && (
                <p className="mt-1 text-sm text-red-600">
                  {formErrors.supplierId}
                </p>
              )}
            </div>

            {/* Date Range Filter */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Date Range
              </label>
              <select
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="all">All Dates</option>
                <option value="today">Today</option>
                <option value="week">This Week</option>
                <option value="month">This Month</option>
                <option value="year">This Year</option>
              </select>
            </div>

            {/* Actions */}
            <div className="flex items-end space-x-2">
              <ActionButtonGroup
                buttons={[
                  {
                    type: "print",
                    onClick: printAllPurchases,
                    variant: "secondary",
                    label: "Print",
                    title: "Print All Purchases",
                  },
                  {
                    type: "export",
                    onClick: exportAllPurchases,
                    variant: "success",
                    label: "Export",
                    title: "Export to CSV",
                  },
                ]}
              />
            </div>
          </div>
        </div>

        {/* Bulk Actions */}
        {selectedPurchases.length > 0 && (
          <div className="bg-yellow-50 border border-yellow-200 p-4 rounded-lg">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-4">
                <span className="text-yellow-800 font-medium">
                  {selectedPurchases.length} purchase(s) selected
                </span>
                <button
                  onClick={() => setSelectedPurchases([])}
                  className="text-yellow-600 hover:text-yellow-800 text-sm underline"
                >
                  Clear Selection
                </button>
              </div>
              <div className="flex space-x-2">
                <ExportButton
                  onClick={exportSelectedPurchases}
                  disabled={selectedPurchases.length === 0}
                  variant="success"
                  label="Export Selected"
                />
                <button
                  onClick={handleBulkDelete}
                  className="px-3 py-2 bg-red-600 text-white rounded-md hover:bg-red-700 text-sm"
                >
                  Delete Selected
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Purchases Table */}
        <div className="bg-white rounded-lg shadow overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    <input
                      type="checkbox"
                      checked={selectAllPurchases}
                      onChange={handleSelectAllPurchases}
                      className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                    />
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Purchase Details
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Current Stock
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Supplier
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Date
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Vehicle
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Payment Status
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Amount
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {filteredPurchases.map((purchase) => (
                  <tr key={purchase.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <input
                        type="checkbox"
                        checked={selectedPurchases.includes(purchase.id)}
                        onChange={() => handleSelectPurchase(purchase.id)}
                        className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                      />
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium text-gray-900">
                            {purchase.itemName}
                          </span>
                          {(purchase.destination === "direct_sale" ||
                            purchase.trade_id) && (
                            <span className="inline-flex px-2 py-0.5 text-xs font-medium rounded-full bg-purple-100 text-purple-800">
                              Direct Trade
                            </span>
                          )}
                        </div>
                        <div className="text-sm text-gray-500">
                          <span className="font-semibold">
                            {purchase.unit === "truck" &&
                            purchase.numberOfTrucks
                              ? `${purchase.numberOfTrucks} truck(s)`
                              : `${Math.round(purchase.weight || 0)} kg`}
                          </span>
                          {purchase.unit === "truck" &&
                            (() => {
                              const truckWeights =
                                purchase.truckWeights ||
                                (purchase.truckWeight
                                  ? [purchase.truckWeight]
                                  : []);
                              const totalWeight = truckWeights.reduce(
                                (sum, w) => sum + (parseFloat(w) || 0),
                                0,
                              );
                              return (
                                totalWeight > 0 && (
                                  <span className="text-xs text-gray-400 ml-1">
                                    (Total: {Math.round(totalWeight)} kg)
                                  </span>
                                )
                              );
                            })()}
                          <span className="ml-2">@</span>
                          <span className="font-semibold text-blue-600 ml-1">
                            {formatCurrency(purchase.unitPrice || 0)}/kg
                          </span>
                        </div>
                        <div className="text-xs text-green-600 mt-1">
                          Items Total:{" "}
                          {formatCurrency(
                            purchase.unit === "truck" && purchase.numberOfTrucks
                              ? (() => {
                                  // Use trucks array if available, otherwise fall back to truckWeights for backward compatibility
                                  if (
                                    purchase.trucks &&
                                    purchase.trucks.length > 0
                                  ) {
                                    const totalWeight = purchase.trucks.reduce(
                                      (sum, truck) =>
                                        sum + (parseFloat(truck.weight) || 0),
                                      0,
                                    );
                                    return Math.round(
                                      totalWeight * (purchase.unitPrice || 0),
                                    );
                                  } else {
                                    const truckWeights =
                                      purchase.truckWeights ||
                                      (purchase.truckWeight
                                        ? [purchase.truckWeight]
                                        : []);
                                    const totalWeight = truckWeights.reduce(
                                      (sum, w) => sum + (parseFloat(w) || 0),
                                      0,
                                    );
                                    return Math.round(
                                      totalWeight * (purchase.unitPrice || 0),
                                    );
                                  }
                                })()
                              : Math.round(
                                  (purchase.weight || 0) *
                                    (purchase.unitPrice || 0),
                                ),
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      {(() => {
                        // Find all items with matching name (to handle duplicates)
                        const matchingItems = items.filter((item) => {
                          const itemName = (item.itemName || item.name || "")
                            .toLowerCase()
                            .trim();
                          const purchaseName = (purchase.itemName || "")
                            .toLowerCase()
                            .trim();
                          return itemName === purchaseName && itemName !== "";
                        });

                        if (matchingItems.length > 0) {
                          // Sum up all matching items' stock
                          const totalStock = matchingItems.reduce(
                            (sum, item) => {
                              return (
                                sum +
                                parseFloat(
                                  item.weight || item.currentStock || 0,
                                )
                              );
                            },
                            0,
                          );

                          return (
                            <div>
                              <div className="text-sm font-medium text-blue-600">
                                {Math.round(totalStock)} kg
                              </div>
                              {matchingItems.length > 1 && (
                                <div className="text-xs text-gray-500">
                                  ({matchingItems.length} entries)
                                </div>
                              )}
                            </div>
                          );
                        }
                        return (
                          <div className="text-sm text-gray-400">
                            Not in stock
                          </div>
                        );
                      })()}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {purchase.supplierName}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {new Date(purchase.date).toLocaleDateString()}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div>
                        <div className="text-sm font-medium text-gray-900">
                          {purchase.trucks && purchase.trucks.length > 0
                            ? purchase.trucks
                                .map((t) => t.vehicleNumber || "")
                                .filter(Boolean)
                                .join(", ") || "N/A"
                            : purchase.vehicleNumber || "N/A"}
                        </div>
                        <div className="text-sm text-gray-500">
                          Rent:{" "}
                          {formatCurrency(
                            purchase.vehicleRent ??
                              purchase.vehicle_rent_total ??
                              0,
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="space-y-1">
                        {(() => {
                          // Calculate items total (excluding rent)
                          const itemsTotal =
                            purchase.unit === "truck" && purchase.numberOfTrucks
                              ? (() => {
                                  if (
                                    purchase.trucks &&
                                    purchase.trucks.length > 0
                                  ) {
                                    const totalWeight = purchase.trucks.reduce(
                                      (sum, truck) =>
                                        sum + (parseFloat(truck.weight) || 0),
                                      0,
                                    );
                                    return Math.round(
                                      totalWeight * (purchase.unitPrice || 0),
                                    );
                                  } else {
                                    const truckWeights =
                                      purchase.truckWeights ||
                                      (purchase.truckWeight
                                        ? [purchase.truckWeight]
                                        : []);
                                    const totalWeight = truckWeights.reduce(
                                      (sum, w) => sum + (parseFloat(w) || 0),
                                      0,
                                    );
                                    return Math.round(
                                      totalWeight * (purchase.unitPrice || 0),
                                    );
                                  }
                                })()
                              : Math.round(
                                  (purchase.weight || 0) *
                                    (purchase.unitPrice || 0),
                                );

                          // Calculate items payment status
                          const paidAmount = parseFloat(
                            purchase.paidAmount || purchase.paid_amount || 0,
                          );
                          const paymentType =
                            purchase.paymentType || purchase.payment_type;
                          let itemsPaymentStatus = "Credit";
                          let itemsStatusColor = "text-red-600";

                          if (paidAmount >= itemsTotal) {
                            itemsPaymentStatus = "Paid";
                            itemsStatusColor = "text-green-600";
                          } else if (
                            paidAmount > 0 &&
                            paidAmount < itemsTotal
                          ) {
                            itemsPaymentStatus = "Partial";
                            itemsStatusColor = "text-yellow-600";
                          } else {
                            // No payment made - determine who will pay
                            if (
                              paymentType === "credit" ||
                              paymentType === undefined
                            ) {
                              // Items on credit - supplier will pay (we owe supplier)
                              itemsPaymentStatus = "Supplier will pay";
                              itemsStatusColor = "text-blue-600";
                            } else {
                              itemsPaymentStatus = "Credit";
                              itemsStatusColor = "text-red-600";
                            }
                          }

                          // Calculate rent payment status
                          const vehicleRent = parseFloat(
                            purchase.vehicleRent || 0,
                          );
                          let rentPaymentStatus = "N/A";
                          let rentStatusColor = "text-gray-500";

                          if (vehicleRent > 0) {
                            const rentPayer =
                              purchase.rentPayer || purchase.rent_payer;

                            if (rentPayer === "supplier") {
                              rentPaymentStatus = "Written on bill only";
                              rentStatusColor = "text-gray-600";
                            } else if (rentPayer === "customer") {
                              rentPaymentStatus = "Written on bill only";
                              rentStatusColor = "text-gray-600";
                            } else if (rentPayer === "pay_from_supplier") {
                              rentPaymentStatus = "From supplier account";
                              rentStatusColor = "text-green-600";
                            } else if (rentPayer === "pay_from_customer") {
                              rentPaymentStatus = "From customer account";
                              rentStatusColor = "text-amber-600";
                            } else if (rentPayer === "owner") {
                              // Parse rent payment amount - handle both string and number
                              const rentPaymentAmount = parseFloat(
                                purchase.rentPaymentAmount ||
                                  purchase.rent_payment_amount ||
                                  0,
                              );
                              const rentPaymentType =
                                purchase.rentPaymentType ||
                                purchase.rent_payment_type;

                              // Check if rent was paid immediately
                              if (
                                rentPaymentType === "immediate" &&
                                rentPaymentAmount > 0
                              ) {
                                // Use a small tolerance for floating point comparison
                                if (
                                  Math.abs(rentPaymentAmount - vehicleRent) <
                                    0.01 ||
                                  rentPaymentAmount >= vehicleRent
                                ) {
                                  rentPaymentStatus = "Paid";
                                  rentStatusColor = "text-green-600";
                                } else if (
                                  rentPaymentAmount > 0 &&
                                  rentPaymentAmount < vehicleRent
                                ) {
                                  rentPaymentStatus = "Partial";
                                  rentStatusColor = "text-yellow-600";
                                } else {
                                  rentPaymentStatus = "Credit";
                                  rentStatusColor = "text-red-600";
                                }
                              } else {
                                // If rentPaymentType is not 'immediate' or rentPaymentAmount is 0, it's credit
                                rentPaymentStatus = "Credit";
                                rentStatusColor = "text-red-600";
                              }
                            } else {
                              // Default to credit if rentPayer is not specified
                              rentPaymentStatus = "Credit";
                              rentStatusColor = "text-red-600";
                            }
                          }

                          return (
                            <>
                              <div className="text-xs">
                                <span className="text-gray-600">Items: </span>
                                <span
                                  className={`font-medium ${itemsStatusColor}`}
                                >
                                  {itemsPaymentStatus}
                                </span>
                              </div>
                              {vehicleRent > 0 && (
                                <div className="text-xs">
                                  <span className="text-gray-600">Rent: </span>
                                  <span
                                    className={`font-medium ${rentStatusColor}`}
                                  >
                                    {rentPaymentStatus}
                                  </span>
                                </div>
                              )}
                            </>
                          );
                        })()}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div>
                        <div className="text-sm font-medium text-gray-900">
                          {formatCurrency(purchase.totalAmount || 0)}
                        </div>
                        <div className="text-xs text-gray-500">
                          Items:{" "}
                          {formatCurrency(
                            (purchase.weight || 0) * (purchase.unitPrice || 0),
                          )}
                        </div>
                        {purchase.vehicleRent && purchase.vehicleRent > 0 && (
                          <div className="text-xs text-blue-600">
                            +Rent: {formatCurrency(purchase.vehicleRent)}
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                      <div className="flex space-x-2">
                        <button
                          onClick={() => {
                            setDetailedPurchase(purchase);
                            setShowPurchaseDetail(true);
                          }}
                          className="text-blue-600 hover:text-blue-900"
                          title="View Details"
                        >
                          <svg
                            className="w-4 h-4"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                            />
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
                            />
                          </svg>
                        </button>
                        <button
                          onClick={() => handleEdit(purchase)}
                          className="text-indigo-600 hover:text-indigo-900"
                          title="Edit Purchase"
                        >
                          <PencilIcon className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => generateBill(purchase)}
                          className="text-green-600 hover:text-green-900"
                          title="Generate Bill"
                        >
                          <svg
                            className="w-4 h-4"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                            />
                          </svg>
                        </button>
                        <button
                          onClick={() => handleDelete(purchase.id)}
                          className="text-red-600 hover:text-red-900"
                          title="Delete Purchase"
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
          {filteredPurchases.length === 0 && (
            <div className="text-center py-8 text-gray-500">
              {searchTerm || selectedSupplier
                ? "No purchases found matching your criteria."
                : "No purchases found."}
            </div>
          )}
        </div>

        {/* Purchase Bill Modal */}
        {showBill && selectedPurchase && (
          <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
            <div className="relative top-20 mx-auto p-5 border w-11/12 md:w-3/4 lg:w-1/2 shadow-lg rounded-md bg-white">
              <div className="mt-3">
                {/* Bill Header */}
                <div className="flex justify-between items-center mb-6 no-print">
                  <h3 className="text-lg font-medium text-gray-900">
                    Purchase Bill
                  </h3>
                  <div className="flex space-x-2">
                    <button
                      onClick={printBill}
                      className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
                    >
                      Print Bill
                    </button>
                    <button
                      onClick={closeBill}
                      className="px-4 py-2 bg-gray-500 text-white rounded-md hover:bg-gray-600"
                    >
                      Close
                    </button>
                  </div>
                </div>

                {/* Bill Content */}
                <div id="purchase-bill" className="space-y-6">
                  {/* Company Header */}
                  <div className="text-center border-b-2 border-gray-300 pb-4">
                    {companySettings?.logo_path && (
                      <div className="mb-3 flex justify-center">
                        <img
                          src={companySettings.logo_path}
                          alt="Company Logo"
                          className="max-h-16 max-w-48"
                        />
                      </div>
                    )}
                    <h1 className="text-2xl font-bold text-gray-900">
                      {companySettings?.name || "SCRAP MANAGEMENT SYSTEM"}
                    </h1>
                    <p className="text-gray-600">Purchase Bill</p>
                    {companySettings?.address && (
                      <p className="text-sm text-gray-500">
                        {companySettings.address}
                      </p>
                    )}
                    <div className="text-sm text-gray-500">
                      {companySettings?.phone && (
                        <span>Phone: {companySettings.phone}</span>
                      )}
                      {companySettings?.phone && companySettings?.email && (
                        <span> | </span>
                      )}
                      {companySettings?.email && (
                        <span>Email: {companySettings.email}</span>
                      )}
                      {!companySettings?.phone && !companySettings?.email && (
                        <span>Contact not set</span>
                      )}
                    </div>
                  </div>

                  {/* Bill Details */}
                  <div className="grid grid-cols-2 gap-6">
                    <div>
                      <h4 className="font-semibold text-gray-900 mb-2">
                        Bill To:
                      </h4>
                      <p className="text-gray-700">
                        {selectedPurchase.supplierName}
                      </p>
                      <p className="text-gray-500">
                        Supplier ID: {selectedPurchase.supplierId}
                      </p>
                    </div>
                    <div className="text-right">
                      <h4 className="font-semibold text-gray-900 mb-2">
                        Bill Details:
                      </h4>
                      <p className="text-gray-700">
                        Bill #: {selectedPurchase.id}
                      </p>
                      <p className="text-gray-700">
                        Date:{" "}
                        {new Date(selectedPurchase.date).toLocaleDateString()}
                      </p>
                    </div>
                  </div>

                  {/* Items Table */}
                  <div className="border border-gray-300 rounded-lg overflow-hidden">
                    <table className="min-w-full">
                      <thead className="bg-gray-50">
                        <tr>
                          <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider border-b border-gray-300">
                            Item Description
                          </th>
                          {selectedPurchase.unit === "truck" &&
                          (selectedPurchase.trucks?.length > 0 ||
                            selectedPurchase.numberOfTrucks > 0) ? (
                            <>
                              <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider border-b border-gray-300">
                                Truck #
                              </th>
                              <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider border-b border-gray-300">
                                Weight (kg)
                              </th>
                              <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider border-b border-gray-300">
                                Rent (PKR)
                              </th>
                            </>
                          ) : (
                            <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider border-b border-gray-300">
                              Weight (kg)
                            </th>
                          )}
                          <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider border-b border-gray-300">
                            Unit Price (PKR/kg)
                          </th>
                          <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider border-b border-gray-300">
                            Item Total (PKR)
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {selectedPurchase.unit === "truck" &&
                        (selectedPurchase.trucks?.length > 0 ||
                          selectedPurchase.numberOfTrucks > 0) ? (
                          (() => {
                            // Use trucks array if available, otherwise fall back to truckWeights
                            if (
                              selectedPurchase.trucks &&
                              selectedPurchase.trucks.length > 0
                            ) {
                              return selectedPurchase.trucks.map(
                                (truck, index) => {
                                  const truckWeight =
                                    parseFloat(truck.weight) || 0;
                                  const truckRent =
                                    parseFloat(truck.vehicleRent) || 0;
                                  const truckItemTotal = Math.round(
                                    truckWeight *
                                      (selectedPurchase.unitPrice || 0),
                                  );
                                  return (
                                    <tr
                                      key={`purchase-truck-${selectedPurchase.id}-${index}-${truck.vehicleNumber || index}`}
                                    >
                                      <td className="px-4 py-3 text-sm text-gray-900 border-b border-gray-300">
                                        {index === 0
                                          ? selectedPurchase.itemName
                                          : ""}
                                      </td>
                                      <td className="px-4 py-3 text-sm text-gray-900 text-center border-b border-gray-300">
                                        {index + 1}
                                      </td>
                                      <td className="px-4 py-3 text-sm text-gray-900 text-right border-b border-gray-300">
                                        {Math.round(truckWeight)} kg
                                      </td>
                                      <td className="px-4 py-3 text-sm text-gray-900 text-right border-b border-gray-300">
                                        {formatCurrency(truckRent)}
                                      </td>
                                      <td className="px-4 py-3 text-sm text-gray-900 text-right border-b border-gray-300">
                                        {formatCurrency(
                                          selectedPurchase.unitPrice || 0,
                                        )}
                                        /kg
                                      </td>
                                      <td className="px-4 py-3 text-sm text-gray-900 text-right border-b border-gray-300 font-medium">
                                        {formatCurrency(truckItemTotal)}
                                      </td>
                                    </tr>
                                  );
                                },
                              );
                            } else if (
                              selectedPurchase.truckWeights &&
                              selectedPurchase.truckWeights.length > 0
                            ) {
                              // Fallback to truckWeights array
                              return selectedPurchase.truckWeights.map(
                                (weight, index) => {
                                  const truckWeight = parseFloat(weight) || 0;
                                  const totalRent =
                                    parseFloat(selectedPurchase.vehicleRent) ||
                                    0;
                                  const rentPerTruck =
                                    selectedPurchase.truckWeights.length > 0
                                      ? totalRent /
                                        selectedPurchase.truckWeights.length
                                      : 0;
                                  const truckItemTotal = Math.round(
                                    truckWeight *
                                      (selectedPurchase.unitPrice || 0),
                                  );
                                  return (
                                    <tr
                                      key={`purchase-truck-weight-${selectedPurchase.id}-${index}`}
                                    >
                                      <td className="px-4 py-3 text-sm text-gray-900 border-b border-gray-300">
                                        {index === 0
                                          ? selectedPurchase.itemName
                                          : ""}
                                      </td>
                                      <td className="px-4 py-3 text-sm text-gray-900 text-center border-b border-gray-300">
                                        {index + 1}
                                      </td>
                                      <td className="px-4 py-3 text-sm text-gray-900 text-right border-b border-gray-300">
                                        {Math.round(truckWeight)} kg
                                      </td>
                                      <td className="px-4 py-3 text-sm text-gray-900 text-right border-b border-gray-300">
                                        {formatCurrency(rentPerTruck)}
                                      </td>
                                      <td className="px-4 py-3 text-sm text-gray-900 text-right border-b border-gray-300">
                                        {formatCurrency(
                                          selectedPurchase.unitPrice || 0,
                                        )}
                                        /kg
                                      </td>
                                      <td className="px-4 py-3 text-sm text-gray-900 text-right border-b border-gray-300 font-medium">
                                        {formatCurrency(truckItemTotal)}
                                      </td>
                                    </tr>
                                  );
                                },
                              );
                            } else {
                              // Single truck fallback
                              return (
                                <tr>
                                  <td className="px-4 py-3 text-sm text-gray-900 border-b border-gray-300">
                                    {selectedPurchase.itemName}
                                  </td>
                                  <td className="px-4 py-3 text-sm text-gray-900 text-center border-b border-gray-300">
                                    1
                                  </td>
                                  <td className="px-4 py-3 text-sm text-gray-900 text-right border-b border-gray-300">
                                    {Math.round(selectedPurchase.weight || 0)}{" "}
                                    kg
                                  </td>
                                  <td className="px-4 py-3 text-sm text-gray-900 text-right border-b border-gray-300">
                                    {formatCurrency(
                                      selectedPurchase.vehicleRent || 0,
                                    )}
                                  </td>
                                  <td className="px-4 py-3 text-sm text-gray-900 text-right border-b border-gray-300">
                                    {formatCurrency(
                                      selectedPurchase.unitPrice || 0,
                                    )}
                                    /kg
                                  </td>
                                  <td className="px-4 py-3 text-sm text-gray-900 text-right border-b border-gray-300 font-medium">
                                    {formatCurrency(
                                      (selectedPurchase.weight || 0) *
                                        (selectedPurchase.unitPrice || 0),
                                    )}
                                  </td>
                                </tr>
                              );
                            }
                          })()
                        ) : (
                          <tr>
                            <td className="px-4 py-3 text-sm text-gray-900 border-b border-gray-300">
                              {selectedPurchase.itemName}
                            </td>
                            <td className="px-4 py-3 text-sm text-gray-900 text-right border-b border-gray-300">
                              {Math.round(selectedPurchase.weight || 0)} kg
                            </td>
                            <td className="px-4 py-3 text-sm text-gray-900 text-right border-b border-gray-300">
                              {formatCurrency(selectedPurchase.unitPrice || 0)}
                              /kg
                            </td>
                            <td className="px-4 py-3 text-sm text-gray-900 text-right border-b border-gray-300 font-medium">
                              {formatCurrency(
                                (selectedPurchase.weight || 0) *
                                  (selectedPurchase.unitPrice || 0),
                              )}
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>

                  {/* Totals */}
                  <div className="flex justify-end">
                    <div className="w-80 space-y-2">
                      <div className="space-y-1">
                        <div className="flex justify-between">
                          <span className="text-gray-600">Items Total:</span>
                          <span className="font-medium">
                            {formatCurrency(
                              selectedPurchase.unit === "truck" &&
                                selectedPurchase.numberOfTrucks
                                ? (() => {
                                    // Use trucks array if available, otherwise fall back to truckWeights for backward compatibility
                                    if (
                                      selectedPurchase.trucks &&
                                      selectedPurchase.trucks.length > 0
                                    ) {
                                      const totalWeight =
                                        selectedPurchase.trucks.reduce(
                                          (sum, truck) =>
                                            sum +
                                            (parseFloat(truck.weight) || 0),
                                          0,
                                        );
                                      return Math.round(
                                        totalWeight *
                                          (selectedPurchase.unitPrice || 0),
                                      );
                                    } else {
                                      const truckWeights =
                                        selectedPurchase.truckWeights ||
                                        (selectedPurchase.truckWeight
                                          ? [selectedPurchase.truckWeight]
                                          : []);
                                      const totalWeight = truckWeights.reduce(
                                        (sum, w) => sum + (parseFloat(w) || 0),
                                        0,
                                      );
                                      return Math.round(
                                        totalWeight *
                                          (selectedPurchase.unitPrice || 0),
                                      );
                                    }
                                  })()
                                : Math.round(
                                    (selectedPurchase.weight || 0) *
                                      (selectedPurchase.unitPrice || 0),
                                  ),
                            )}
                          </span>
                        </div>
                        <div className="flex justify-between text-xs">
                          <span className="text-gray-500">Items Payment:</span>
                          <span
                            className={`font-medium ${selectedPurchase.bank_account_id || selectedPurchase.paymentType === "immediate" ? "text-green-600" : "text-red-600"}`}
                          >
                            {selectedPurchase.bank_account_id ||
                            selectedPurchase.paymentType === "immediate"
                              ? "✓ Paid"
                              : "Credit"}
                          </span>
                        </div>
                      </div>
                      {(() => {
                        const totalVehicleRent =
                          selectedPurchase.unit === "truck" &&
                          selectedPurchase.trucks &&
                          selectedPurchase.trucks.length > 0
                            ? selectedPurchase.trucks.reduce(
                                (sum, truck) =>
                                  sum + (parseFloat(truck.vehicleRent) || 0),
                                0,
                              )
                            : parseFloat(selectedPurchase.vehicleRent) || 0;
                        return (
                          totalVehicleRent > 0 && (
                            <div className="space-y-1">
                              <div className="flex justify-between">
                                <span className="text-gray-600">
                                  Rent Total:
                                </span>
                                <span className="font-medium">
                                  {formatCurrency(totalVehicleRent)}
                                </span>
                              </div>
                              <div className="flex justify-between text-xs">
                                <span className="text-gray-500">
                                  Rent Payment:
                                </span>
                                <span
                                  className={`font-medium ${
                                    selectedPurchase.rentPayer === "owner" &&
                                    (selectedPurchase.rentPaymentType ===
                                      "immediate" ||
                                      selectedPurchase.rentPaymentAccountId)
                                      ? "text-green-600"
                                      : selectedPurchase.rentPayer === "owner"
                                        ? "text-red-600"
                                        : "text-gray-600"
                                  }`}
                                >
                                  {selectedPurchase.rentPayer === "owner" &&
                                  (selectedPurchase.rentPaymentType ===
                                    "immediate" ||
                                    selectedPurchase.rentPaymentAccountId)
                                    ? "✓ Paid"
                                    : selectedPurchase.rentPayer === "owner"
                                      ? "Credit"
                                      : selectedPurchase.rentPayer
                                        ? `Paid by ${selectedPurchase.rentPayer}`
                                        : "Not assigned"}
                                </span>
                              </div>
                            </div>
                          )
                        );
                      })()}
                      <div className="border-t pt-2 mt-2">
                        <div className="flex justify-between text-lg font-bold text-gray-900">
                          <span>Total Amount:</span>
                          <span>
                            {formatCurrency(selectedPurchase.totalAmount)}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Supplier Account Summary */}
                  <div className="border-t-2 border-gray-300 pt-4">
                    <h4 className="font-semibold text-gray-900 mb-3">
                      Supplier Account Summary
                    </h4>
                    <div className="bg-gray-50 p-4 rounded-lg">
                      {(() => {
                        const supplierAccount = supplierAccounts.find(
                          (acc) =>
                            acc.supplierId == selectedPurchase.supplierId,
                        );
                        if (supplierAccount) {
                          const currentBalance =
                            supplierAccount.currentBalance || 0;

                          // Calculate itemsTotal correctly (same logic as Items Total above)
                          const itemsTotal = Math.round(
                            selectedPurchase.unit === "truck" &&
                              selectedPurchase.numberOfTrucks
                              ? (() => {
                                  // Use trucks array if available, otherwise fall back to truckWeights for backward compatibility
                                  if (
                                    selectedPurchase.trucks &&
                                    selectedPurchase.trucks.length > 0
                                  ) {
                                    const totalWeight =
                                      selectedPurchase.trucks.reduce(
                                        (sum, truck) =>
                                          sum + (parseFloat(truck.weight) || 0),
                                        0,
                                      );
                                    return (
                                      totalWeight *
                                      (selectedPurchase.unitPrice || 0)
                                    );
                                  } else {
                                    const truckWeights =
                                      selectedPurchase.truckWeights ||
                                      (selectedPurchase.truckWeight
                                        ? [selectedPurchase.truckWeight]
                                        : []);
                                    const totalWeight = truckWeights.reduce(
                                      (sum, w) => sum + (parseFloat(w) || 0),
                                      0,
                                    );
                                    return (
                                      totalWeight *
                                      (selectedPurchase.unitPrice || 0)
                                    );
                                  }
                                })()
                              : (selectedPurchase.weight || 0) *
                                  (selectedPurchase.unitPrice || 0),
                          );

                          const totalVehicleRent =
                            selectedPurchase.unit === "truck" &&
                            selectedPurchase.trucks &&
                            selectedPurchase.trucks.length > 0
                              ? selectedPurchase.trucks.reduce(
                                  (sum, truck) =>
                                    sum + (parseFloat(truck.vehicleRent) || 0),
                                  0,
                                )
                              : parseFloat(selectedPurchase.vehicleRent) || 0;
                          const vehicleRent = totalVehicleRent;
                          const rentDeduct =
                            selectedPurchase.rentPayer ===
                              "pay_from_supplier" && totalVehicleRent > 0
                              ? parseFloat(
                                  selectedPurchase.rentPaymentAmount ||
                                    selectedPurchase.rent_payment_amount,
                                ) || totalVehicleRent
                              : 0;
                          const totalAmountToAdd = itemsTotal - rentDeduct;

                          const newBalance = BalanceHelper.addPurchase(
                            currentBalance,
                            totalAmountToAdd,
                          );

                          // Use BalanceHelper for balance type
                          const supplier = suppliers.find(
                            (s) => s.id == selectedPurchase.supplierId,
                          );
                          // Use BalanceHelper for simple, consistent logic
                          const balanceType = BalanceHelper.getBalanceType(
                            "supplier",
                            currentBalance,
                          );
                          const balanceColor = `text-${BalanceHelper.getBalanceColor("supplier", currentBalance)}-600`;
                          const newBalanceType = BalanceHelper.getBalanceType(
                            "supplier",
                            newBalance,
                          );
                          const newBalanceColor = `text-${BalanceHelper.getBalanceColor("supplier", newBalance)}-600`;

                          return (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                              <div className="space-y-3">
                                <div className="flex justify-between">
                                  <span className="text-gray-600 font-medium">
                                    Current Balance:
                                  </span>
                                  <span className={`font-bold ${balanceColor}`}>
                                    {formatCurrency(Math.abs(currentBalance))} (
                                    {balanceType})
                                  </span>
                                </div>
                                <div className="border-t pt-2 space-y-2">
                                  <div>
                                    <div className="flex justify-between">
                                      <span className="text-gray-600">
                                        Items Amount:
                                      </span>
                                      <span className="font-medium text-blue-600">
                                        +{formatCurrency(itemsTotal)}
                                      </span>
                                    </div>
                                    <div className="flex justify-between text-xs mt-1">
                                      <span className="text-gray-500">
                                        Items Payment:
                                      </span>
                                      <span
                                        className={`font-medium ${selectedPurchase.bank_account_id || selectedPurchase.paymentType === "immediate" ? "text-green-600" : "text-red-600"}`}
                                      >
                                        {selectedPurchase.bank_account_id ||
                                        selectedPurchase.paymentType ===
                                          "immediate"
                                          ? "✓ Paid"
                                          : "Credit"}
                                      </span>
                                    </div>
                                  </div>
                                  {rentDeduct > 0 ? (
                                    <div>
                                      <div className="flex justify-between">
                                        <span className="text-gray-600">
                                          Rent (from supplier account):
                                        </span>
                                        <span className="font-medium text-green-600">
                                          -{formatCurrency(rentDeduct)}
                                        </span>
                                      </div>
                                      <div className="flex justify-between text-xs mt-1">
                                        <span className="text-gray-500">
                                          Rent:
                                        </span>
                                        <span className="font-medium text-gray-600">
                                          Deducted from supplier
                                        </span>
                                      </div>
                                    </div>
                                  ) : vehicleRent > 0 ? (
                                    <div>
                                      <div className="flex justify-between text-xs text-gray-500 italic">
                                        <span>Vehicle Rent:</span>
                                        <span>
                                          {selectedPurchase.rentPayer ===
                                          "owner"
                                            ? "You pay"
                                            : selectedPurchase.rentPayer ===
                                                  "customer" ||
                                                selectedPurchase.rentPayer ===
                                                  "supplier"
                                              ? "Written on bill only"
                                              : selectedPurchase.rentPayer ===
                                                  "pay_from_customer"
                                                ? "From customer account"
                                                : selectedPurchase.rentPayer ||
                                                  "Not assigned"}
                                        </span>
                                      </div>
                                      <div className="flex justify-between text-xs mt-1">
                                        <span className="text-gray-500">
                                          Rent Payment:
                                        </span>
                                        <span
                                          className={`font-medium ${
                                            selectedPurchase.rentPayer ===
                                              "owner" &&
                                            (selectedPurchase.rentPaymentType ===
                                              "immediate" ||
                                              selectedPurchase.rentPaymentAccountId)
                                              ? "text-green-600"
                                              : selectedPurchase.rentPayer ===
                                                  "owner"
                                                ? "text-red-600"
                                                : "text-gray-600"
                                          }`}
                                        >
                                          {selectedPurchase.rentPayer ===
                                            "owner" &&
                                          (selectedPurchase.rentPaymentType ===
                                            "immediate" ||
                                            selectedPurchase.rentPaymentAccountId)
                                            ? "✓ You paid"
                                            : selectedPurchase.rentPayer ===
                                                "owner"
                                              ? "Credit (You)"
                                              : selectedPurchase.rentPayer ===
                                                  "pay_from_customer"
                                                ? "From customer account"
                                                : selectedPurchase.rentPayer ===
                                                    "pay_from_supplier"
                                                  ? "From supplier account"
                                                  : selectedPurchase.rentPayer
                                                    ? String(
                                                        selectedPurchase.rentPayer,
                                                      )
                                                    : "Not assigned"}
                                        </span>
                                      </div>
                                    </div>
                                  ) : null}
                                </div>
                              </div>
                              <div className="space-y-2">
                                <div className="flex justify-between">
                                  <span className="text-gray-600">
                                    New Balance:
                                  </span>
                                  <span
                                    className={`font-bold text-lg ${newBalanceColor}`}
                                  >
                                    {formatCurrency(Math.abs(newBalance))} (
                                    {newBalanceType})
                                  </span>
                                </div>
                                <div className="text-xs text-gray-500 mt-2">
                                  {newBalanceType === "Payable"
                                    ? "Amount payable to supplier"
                                    : newBalanceType === "Receivable"
                                      ? "Amount receivable from supplier"
                                      : "Balance settled"}
                                </div>
                              </div>
                            </div>
                          );
                        }
                        return (
                          <p className="text-gray-500">
                            No account information available
                          </p>
                        );
                      })()}
                    </div>
                  </div>

                  {/* Vehicle Rent Section */}
                  {(() => {
                    // Calculate total vehicle rent
                    const totalVehicleRent =
                      selectedPurchase.unit === "truck" &&
                      selectedPurchase.trucks &&
                      selectedPurchase.trucks.length > 0
                        ? selectedPurchase.trucks.reduce(
                            (sum, truck) =>
                              sum + (parseFloat(truck.vehicleRent) || 0),
                            0,
                          )
                        : parseFloat(selectedPurchase.vehicleRent) || 0;

                    // Show if there's vehicle rent
                    if (totalVehicleRent > 0) {
                      return (
                        <div className="border-t-2 border-gray-300 pt-4">
                          <h4 className="font-semibold text-gray-900 mb-3">
                            Vehicle Rent Details
                          </h4>
                          <div className="bg-blue-50 p-4 rounded-lg border border-blue-200">
                            {selectedPurchase.unit === "truck" &&
                            selectedPurchase.trucks &&
                            selectedPurchase.trucks.length > 0 ? (
                              <>
                                {/* Truck Rent Details Table */}
                                <div className="overflow-x-auto mb-4">
                                  <table className="min-w-full border-collapse border border-blue-300">
                                    <thead>
                                      <tr className="bg-blue-100">
                                        <th className="px-3 py-2 text-left text-xs font-medium text-gray-700 border border-blue-300">
                                          Truck #
                                        </th>
                                        <th className="px-3 py-2 text-left text-xs font-medium text-gray-700 border border-blue-300">
                                          Vehicle Number
                                        </th>
                                        <th className="px-3 py-2 text-right text-xs font-medium text-gray-700 border border-blue-300">
                                          Weight (kg)
                                        </th>
                                        <th className="px-3 py-2 text-right text-xs font-medium text-gray-700 border border-blue-300">
                                          Rent (PKR)
                                        </th>
                                        <th className="px-3 py-2 text-right text-xs font-medium text-gray-700 border border-blue-300">
                                          Item Total (PKR)
                                        </th>
                                      </tr>
                                    </thead>
                                    <tbody>
                                      {selectedPurchase.trucks.map(
                                        (truck, index) => {
                                          const truckWeight =
                                            parseFloat(truck.weight) || 0;
                                          const truckRent =
                                            parseFloat(truck.vehicleRent) || 0;
                                          const truckItemTotal = Math.round(
                                            truckWeight *
                                              (selectedPurchase.unitPrice || 0),
                                          );
                                          return (
                                            <tr
                                              key={`bill-truck-${selectedPurchase.id}-${index}-${truck.vehicleNumber || index}`}
                                              className="bg-white"
                                            >
                                              <td className="px-3 py-2 border border-blue-300">
                                                {index + 1}
                                              </td>
                                              <td className="px-3 py-2 border border-blue-300">
                                                {truck.vehicleNumber || "N/A"}
                                              </td>
                                              <td className="px-3 py-2 text-right border border-blue-300">
                                                {truckWeight}
                                              </td>
                                              <td className="px-3 py-2 text-right border border-blue-300">
                                                {formatCurrency(truckRent)}
                                              </td>
                                              <td className="px-3 py-2 text-right border border-blue-300 font-medium">
                                                {formatCurrency(truckItemTotal)}
                                              </td>
                                            </tr>
                                          );
                                        },
                                      )}
                                      <tr className="bg-blue-100 font-bold">
                                        <td
                                          colSpan="2"
                                          className="px-3 py-2 border border-blue-300"
                                        >
                                          Total
                                        </td>
                                        <td className="px-3 py-2 text-right border border-blue-300">
                                          {Math.round(
                                            selectedPurchase.trucks.reduce(
                                              (sum, truck) =>
                                                sum +
                                                (parseFloat(truck.weight) || 0),
                                              0,
                                            ),
                                          )}
                                        </td>
                                        <td className="px-3 py-2 text-right border border-blue-300">
                                          {formatCurrency(totalVehicleRent)}
                                        </td>
                                        <td className="px-3 py-2 text-right border border-blue-300">
                                          {formatCurrency(
                                            Math.round(
                                              selectedPurchase.trucks.reduce(
                                                (sum, truck) =>
                                                  sum +
                                                  (parseFloat(truck.weight) ||
                                                    0),
                                                0,
                                              ) *
                                                (selectedPurchase.unitPrice ||
                                                  0),
                                            ),
                                          )}
                                        </td>
                                      </tr>
                                    </tbody>
                                  </table>
                                </div>
                              </>
                            ) : (
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div>
                                  {selectedPurchase.vehicleNumber && (
                                    <div className="flex justify-between mb-2">
                                      <span className="text-gray-600">
                                        Vehicle Number:
                                      </span>
                                      <span className="font-medium">
                                        {selectedPurchase.vehicleNumber}
                                      </span>
                                    </div>
                                  )}
                                </div>
                                <div>
                                  <div className="flex justify-between mb-2">
                                    <span className="text-gray-600">
                                      Rent Amount:
                                    </span>
                                    <span className="font-medium text-blue-600">
                                      {formatCurrency(totalVehicleRent)}
                                    </span>
                                  </div>
                                </div>
                              </div>
                            )}
                            <div className="mt-4 pt-4 border-t border-blue-300">
                              <div className="flex justify-between mb-2">
                                <span className="text-gray-700 font-semibold">
                                  Total Vehicle Rent:
                                </span>
                                <span className="font-bold text-blue-600 text-lg">
                                  {formatCurrency(totalVehicleRent)}
                                </span>
                              </div>
                              {selectedPurchase.rentPayer && (
                                <div className="flex justify-between mb-2 text-sm">
                                  <span className="text-gray-600">Rent:</span>
                                  <span className="font-medium">
                                    {selectedPurchase.rentPayer === "owner"
                                      ? "You"
                                      : selectedPurchase.rentPayer ===
                                          "pay_from_customer"
                                        ? "Pay from customer account"
                                        : selectedPurchase.rentPayer ===
                                            "pay_from_supplier"
                                          ? "Pay from supplier account"
                                          : String(selectedPurchase.rentPayer)}
                                  </span>
                                </div>
                              )}
                              <div className="text-xs text-blue-600 mt-2 italic">
                                💡 This amount is separate from supplier payment
                                {selectedPurchase.rentPayer === "owner"
                                  ? "; you pay from business bank/cash"
                                  : selectedPurchase.rentPayer === "customer" ||
                                      selectedPurchase.rentPayer === "supplier"
                                    ? "; written on bill only"
                                    : selectedPurchase.rentPayer ===
                                        "pay_from_customer"
                                      ? "; business pays, added to customer balance (they owe us)"
                                      : selectedPurchase.rentPayer ===
                                          "pay_from_supplier"
                                        ? "; business pays, deducted from supplier balance"
                                        : ""}
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    }
                    return null;
                  })()}

                  {/* Terms and Footer */}
                  <div className="border-t-2 border-gray-300 pt-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div>
                        <h4 className="font-semibold text-gray-900 mb-2">
                          Terms & Conditions:
                        </h4>
                        <ul className="text-sm text-gray-600 space-y-1">
                          <li>• Payment due within 30 days</li>
                          <li>• Goods received in good condition</li>
                          <li>• No returns accepted for scrap items</li>
                          <li>• Prices subject to market fluctuations</li>
                        </ul>
                      </div>
                      <div className="text-right">
                        <div className="border-2 border-gray-300 p-4 rounded-lg">
                          <p className="text-sm text-gray-600 mb-2">
                            Authorized Signature
                          </p>
                          <div className="border-t-2 border-gray-400 w-32 mx-auto"></div>
                          <p className="text-xs text-gray-500 mt-2">
                            Company Stamp
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Footer */}
                  <div className="text-center text-sm text-gray-500 border-t border-gray-300 pt-4">
                    <p>Thank you for your business!</p>
                    <p>This is a computer generated bill</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Purchase Detail Modal */}
        {showPurchaseDetail && detailedPurchase && (
          <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50 flex items-start justify-center pb-8">
            <div className="relative top-10 mx-auto p-5 border w-11/12 md:w-3/4 lg:w-1/2 shadow-lg rounded-md bg-white max-h-[calc(100vh-5rem)] overflow-y-auto flex flex-col">
              <div className="mt-3 flex-1 min-h-0">
                {/* Modal Header */}
                <div className="flex justify-between items-center mb-6">
                  <h3 className="text-lg font-medium text-gray-900">
                    Purchase Details
                  </h3>
                  <div className="flex space-x-2">
                    <button
                      onClick={() => generateBill(detailedPurchase)}
                      className="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700"
                    >
                      Generate Bill
                    </button>
                    <button
                      onClick={() => {
                        setShowPurchaseDetail(false);
                        setDetailedPurchase(null);
                      }}
                      className="px-4 py-2 bg-gray-500 text-white rounded-md hover:bg-gray-600"
                    >
                      Close
                    </button>
                  </div>
                </div>

                {/* Purchase Details */}
                <div className="space-y-6">
                  {/* Basic Information */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <h4 className="font-semibold text-gray-900 mb-3">
                        Basic Information
                      </h4>
                      <div className="space-y-2">
                        <div className="flex justify-between">
                          <span className="text-gray-600">Purchase ID:</span>
                          <span className="font-medium">
                            #{detailedPurchase.id}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-600">Date:</span>
                          <span className="font-medium">
                            {new Date(
                              detailedPurchase.date,
                            ).toLocaleDateString()}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-600">Supplier:</span>
                          <span className="font-medium">
                            {detailedPurchase.supplierName}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-600">Vehicle(s):</span>
                          <span className="font-medium">
                            {detailedPurchase.trucks &&
                            detailedPurchase.trucks.length > 0
                              ? detailedPurchase.trucks
                                  .map(
                                    (t, i) =>
                                      `${t.vehicleNumber || ""}${t.vehicleRent ? ` (Rent: ${formatCurrency(t.vehicleRent)})` : ""}`,
                                  )
                                  .filter(Boolean)
                                  .join(", ") || "N/A"
                              : detailedPurchase.vehicleNumber || "N/A"}
                          </span>
                        </div>
                        {(detailedPurchase.vehicleRent ||
                          detailedPurchase.vehicle_rent_total) > 0 && (
                          <div className="flex justify-between">
                            <span className="text-gray-600">
                              Total Vehicle Rent:
                            </span>
                            <span className="font-medium">
                              {formatCurrency(
                                detailedPurchase.vehicleRent ??
                                  detailedPurchase.vehicle_rent_total ??
                                  0,
                              )}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>

                    <div>
                      <h4 className="font-semibold text-gray-900 mb-3">
                        Item Details
                      </h4>
                      <div className="space-y-2">
                        <div className="flex justify-between">
                          <span className="text-gray-600">Item Name:</span>
                          <span className="font-medium">
                            {detailedPurchase.itemName}
                          </span>
                        </div>
                        {detailedPurchase.unit === "truck" &&
                        detailedPurchase.numberOfTrucks ? (
                          <>
                            <div className="flex justify-between">
                              <span className="text-gray-600">
                                Number of Trucks:
                              </span>
                              <span className="font-medium">
                                {detailedPurchase.numberOfTrucks} truck(s)
                              </span>
                            </div>
                            {(() => {
                              const truckWeights =
                                detailedPurchase.truckWeights ||
                                (detailedPurchase.truckWeight
                                  ? [detailedPurchase.truckWeight]
                                  : []);
                              const totalWeight = truckWeights.reduce(
                                (sum, w) => sum + (parseFloat(w) || 0),
                                0,
                              );
                              return (
                                <>
                                  {truckWeights
                                    .filter((w) => w)
                                    .map((w, index) => (
                                      <div
                                        key={`truck-weight-detail-${index}-${w}`}
                                        className="flex justify-between"
                                      >
                                        <span className="text-gray-600">
                                          Truck {index + 1} Weight:
                                        </span>
                                        <span className="font-medium">
                                          {w} kg
                                        </span>
                                      </div>
                                    ))}
                                  <div className="flex justify-between">
                                    <span className="text-gray-600">
                                      Total Weight:
                                    </span>
                                    <span className="font-medium">
                                      {Math.round(totalWeight)} kg
                                    </span>
                                  </div>
                                  <div className="flex justify-between">
                                    <span className="text-gray-600">
                                      Unit Price:
                                    </span>
                                    <span className="font-medium">
                                      {formatCurrency(
                                        detailedPurchase.unitPrice,
                                      )}
                                      /kg
                                    </span>
                                  </div>
                                  {truckWeights
                                    .filter((w) => w)
                                    .map((w, index) => (
                                      <div
                                        key={`truck-total-detail-${index}-${w}`}
                                        className="flex justify-between"
                                      >
                                        <span className="text-gray-600">
                                          Truck {index + 1} Total:
                                        </span>
                                        <span className="font-medium">
                                          {formatCurrency(
                                            (detailedPurchase.unitPrice || 0) *
                                              (parseFloat(w) || 0),
                                          )}
                                        </span>
                                      </div>
                                    ))}
                                </>
                              );
                            })()}
                          </>
                        ) : (
                          <>
                            <div className="flex justify-between">
                              <span className="text-gray-600">Weight:</span>
                              <span className="font-medium">
                                {Math.round(detailedPurchase.weight || 0)} kg
                              </span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-gray-600">Unit Price:</span>
                              <span className="font-medium">
                                {formatCurrency(detailedPurchase.unitPrice)}/kg
                              </span>
                            </div>
                          </>
                        )}
                        <div className="flex justify-between">
                          <span className="text-gray-600">Vehicle Rent:</span>
                          <span className="font-medium">
                            {formatCurrency(detailedPurchase.vehicleRent || 0)}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Financial Summary */}
                  <div className="border-t pt-4">
                    <h4 className="font-semibold text-gray-900 mb-3">
                      Financial Summary
                    </h4>
                    <div className="bg-gray-50 p-4 rounded-lg">
                      <div className="space-y-2">
                        <div className="flex justify-between">
                          <span className="text-gray-600">Items Total:</span>
                          <span className="font-medium">
                            {formatCurrency(
                              detailedPurchase.unit === "truck" &&
                                detailedPurchase.numberOfTrucks
                                ? (() => {
                                    const truckWeights =
                                      detailedPurchase.truckWeights ||
                                      (detailedPurchase.truckWeight
                                        ? [detailedPurchase.truckWeight]
                                        : []);
                                    const totalWeight = truckWeights.reduce(
                                      (sum, w) => sum + (parseFloat(w) || 0),
                                      0,
                                    );
                                    return (
                                      totalWeight *
                                      (detailedPurchase.unitPrice || 0)
                                    );
                                  })()
                                : (detailedPurchase.weight || 0) *
                                    (detailedPurchase.unitPrice || 0),
                            )}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-600">Vehicle Rent:</span>
                          <span className="font-medium">
                            {formatCurrency(detailedPurchase.vehicleRent || 0)}
                          </span>
                        </div>
                        <div className="border-t pt-2">
                          <div className="flex justify-between text-lg font-bold text-blue-600">
                            <span>Total Amount:</span>
                            <span>
                              {formatCurrency(detailedPurchase.totalAmount)}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Supplier Account Info */}
                  <div className="border-t pt-4">
                    <h4 className="font-semibold text-gray-900 mb-3">
                      Supplier Account
                    </h4>
                    {(() => {
                      const supplierAccount = supplierAccounts.find(
                        (acc) => acc.supplierId == detailedPurchase.supplierId,
                      );
                      if (supplierAccount) {
                        // Use supplier's actual current_balance from DB (same source as elsewhere)
                        const newBalance = parseFloat(
                          supplierAccount.current_balance ??
                            supplierAccount.currentBalance ??
                            0,
                        );

                        // Calculate this purchase's effect on supplier (items credit minus any rent deducted from supplier)
                        const itemsTotal = Math.round(
                          detailedPurchase.unit === "truck" &&
                            detailedPurchase.numberOfTrucks
                            ? (() => {
                                const truckWeights =
                                  detailedPurchase.truckWeights ||
                                  (detailedPurchase.truckWeight
                                    ? [detailedPurchase.truckWeight]
                                    : []);
                                const totalWeight = truckWeights.reduce(
                                  (sum, w) => sum + (parseFloat(w) || 0),
                                  0,
                                );
                                return (
                                  totalWeight *
                                  (detailedPurchase.unitPrice || 0)
                                );
                              })()
                            : (detailedPurchase.weight || 0) *
                                (detailedPurchase.unitPrice || 0),
                        );

                        const vehicleRent =
                          parseFloat(detailedPurchase.vehicleRent) || 0;
                        const rentDeduct =
                          detailedPurchase.rentPayer === "pay_from_supplier" &&
                          vehicleRent > 0
                            ? vehicleRent
                            : 0;
                        const totalAmountToAdd = itemsTotal - rentDeduct;
                        const balanceBeforeThisPurchase =
                          newBalance - totalAmountToAdd;

                        const balanceBeforeType = BalanceHelper.getBalanceType(
                          "supplier",
                          balanceBeforeThisPurchase,
                        );
                        const balanceBeforeColor = `text-${BalanceHelper.getBalanceColor("supplier", balanceBeforeThisPurchase)}-600`;
                        const newBalanceType = BalanceHelper.getBalanceType(
                          "supplier",
                          newBalance,
                        );
                        const newBalanceColor = `text-${BalanceHelper.getBalanceColor("supplier", newBalance)}-600`;

                        return (
                          <div className="bg-gray-50 p-4 rounded-lg">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                              <div className="space-y-2">
                                <div className="flex justify-between">
                                  <span className="text-gray-600">
                                    Balance before this purchase:
                                  </span>
                                  <span
                                    className={`font-medium ${balanceBeforeColor}`}
                                  >
                                    {formatCurrency(
                                      Math.abs(balanceBeforeThisPurchase),
                                    )}{" "}
                                    ({balanceBeforeType})
                                  </span>
                                </div>
                                <div className="flex justify-between">
                                  <span className="text-gray-600">
                                    Items Amount:
                                  </span>
                                  <span className="font-medium text-blue-600">
                                    +{formatCurrency(itemsTotal)}
                                  </span>
                                </div>
                                {rentDeduct > 0 && (
                                  <div className="flex justify-between">
                                    <span className="text-gray-600">
                                      Rent (from supplier account):
                                    </span>
                                    <span className="font-medium text-green-600">
                                      -{formatCurrency(rentDeduct)}
                                    </span>
                                  </div>
                                )}
                                {vehicleRent > 0 && rentDeduct === 0 && (
                                  <div className="flex justify-between text-xs text-gray-500 italic">
                                    <span>Vehicle Rent:</span>
                                    <span>
                                      {detailedPurchase.rentPayer === "owner"
                                        ? "You pay"
                                        : detailedPurchase.rentPayer ===
                                              "customer" ||
                                            detailedPurchase.rentPayer ===
                                              "supplier"
                                          ? "Written on bill only"
                                          : detailedPurchase.rentPayer ===
                                              "pay_from_customer"
                                            ? "From customer account"
                                            : detailedPurchase.rentPayer
                                              ? String(
                                                  detailedPurchase.rentPayer,
                                                )
                                              : "Not assigned"}
                                    </span>
                                  </div>
                                )}
                              </div>
                              <div className="space-y-2">
                                <div className="flex justify-between">
                                  <span className="text-gray-600">
                                    New Balance (current):
                                  </span>
                                  <span
                                    className={`font-bold text-lg ${newBalanceColor}`}
                                  >
                                    {formatCurrency(Math.abs(newBalance))} (
                                    {newBalanceType})
                                  </span>
                                </div>
                                <div className="text-xs text-gray-500 mt-2">
                                  {newBalanceType === "Payable"
                                    ? "Amount payable to supplier"
                                    : newBalanceType === "Receivable"
                                      ? "Amount receivable from supplier"
                                      : "Balance settled"}
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      }
                      return (
                        <p className="text-gray-500">
                          No account information available
                        </p>
                      );
                    })()}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Delete Reason Dialog */}
        {showDeleteReasonDialog && pendingDeleteItem && (
          <div className="fixed inset-0 bg-black bg-opacity-50 overflow-y-auto h-full w-full z-50 flex items-center justify-center p-4">
            <div className="relative bg-white rounded-lg shadow-2xl w-full max-w-md transform transition-all">
              {/* Header */}
              <div className="bg-red-50 border-b border-red-200 px-6 py-4 rounded-t-lg">
                <div className="flex items-center">
                  <div className="flex-shrink-0 w-10 h-10 bg-red-100 rounded-full flex items-center justify-center">
                    <svg
                      className="w-6 h-6 text-red-600"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                      />
                    </svg>
                  </div>
                  <div className="ml-4">
                    <h3 className="text-lg font-semibold text-gray-900">
                      Delete Purchase
                    </h3>
                    <p className="text-sm text-gray-600">
                      Reason required for deletion
                    </p>
                  </div>
                </div>
              </div>

              {/* Body */}
              <div className="px-6 py-5">
                {/* Purchase Details Card */}
                <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 mb-4">
                  <p className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-2">
                    Purchase Details
                  </p>
                  <div className="space-y-1">
                    <p className="text-sm text-gray-900">
                      <span className="font-medium">Item:</span>{" "}
                      {pendingDeleteItem.itemName || "N/A"}
                    </p>
                    <p className="text-sm text-gray-900">
                      <span className="font-medium">Supplier:</span>{" "}
                      {pendingDeleteItem.supplierName || "N/A"}
                    </p>
                    <p className="text-sm text-gray-900">
                      <span className="font-medium">Amount:</span>{" "}
                      {formatCurrency(pendingDeleteItem.totalAmount || 0)}
                    </p>
                    {pendingDeleteItem.date && (
                      <p className="text-sm text-gray-900">
                        <span className="font-medium">Date:</span>{" "}
                        {new Date(pendingDeleteItem.date).toLocaleDateString()}
                      </p>
                    )}
                  </div>
                </div>

                {/* Info Message */}
                <div className="bg-blue-50 border-l-4 border-blue-400 p-3 mb-4">
                  <div className="flex">
                    <div className="flex-shrink-0">
                      <svg
                        className="h-5 w-5 text-blue-400"
                        fill="currentColor"
                        viewBox="0 0 20 20"
                      >
                        <path
                          fillRule="evenodd"
                          d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z"
                          clipRule="evenodd"
                        />
                      </svg>
                    </div>
                    <div className="ml-3">
                      <p className="text-sm text-blue-700">
                        Please provide a reason for deleting this purchase. This
                        will help maintain accurate records and will be logged
                        for audit purposes.
                      </p>
                    </div>
                  </div>
                </div>

                {/* Reason Input */}
                <div className="mb-4">
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Reason for Deletion <span className="text-red-600">*</span>
                  </label>
                  <textarea
                    value={deleteReason}
                    onChange={(e) => setDeleteReason(e.target.value)}
                    placeholder="e.g., Wrong entry, Duplicate purchase, Cancelled order, Data correction, etc."
                    rows={4}
                    className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-red-500 transition-colors resize-none"
                    required
                    autoFocus
                  />
                  {!deleteReason || deleteReason.trim() === "" ? (
                    <p className="mt-2 text-xs text-red-600 flex items-center">
                      <svg
                        className="w-4 h-4 mr-1"
                        fill="currentColor"
                        viewBox="0 0 20 20"
                      >
                        <path
                          fillRule="evenodd"
                          d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z"
                          clipRule="evenodd"
                        />
                      </svg>
                      Please enter a reason to continue
                    </p>
                  ) : (
                    <p className="mt-2 text-xs text-gray-500">
                      This reason will be logged for audit purposes.
                    </p>
                  )}
                </div>
              </div>

              {/* Footer */}
              <div className="bg-gray-50 px-6 py-4 rounded-b-lg border-t border-gray-200 flex justify-end space-x-3">
                <button
                  onClick={() => {
                    setShowDeleteReasonDialog(false);
                    setDeleteReason("");
                    setPendingDeleteId(null);
                    setPendingDeleteItem(null);
                  }}
                  className="px-5 py-2.5 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gray-500 transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handlePurchaseDeleteWithReason}
                  disabled={!deleteReason || deleteReason.trim() === ""}
                  className="px-5 py-2.5 text-sm font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-red-600 transition-colors flex items-center"
                >
                  <svg
                    className="w-4 h-4 mr-2"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                    />
                  </svg>
                  Continue to Delete
                </button>
              </div>
            </div>
          </div>
        )}

        {/* New Purchase Success Popup */}
        {showPurchasePopup && newPurchaseData && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
              {/* Header */}
              <div className="bg-gradient-to-r from-green-500 to-green-600 text-white p-6 rounded-t-xl">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    <div className="w-12 h-12 bg-white bg-opacity-20 rounded-full flex items-center justify-center">
                      <svg
                        className="w-6 h-6"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M5 13l4 4L19 7"
                        />
                      </svg>
                    </div>
                    <div>
                      <h3 className="text-xl font-bold">
                        Purchase Created Successfully!
                      </h3>
                      <p className="text-green-100">
                        Stock has been automatically updated
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      setShowPurchasePopup(false);
                      setNewPurchaseData(null);
                    }}
                    className="text-white hover:text-green-200 transition-colors"
                  >
                    <svg
                      className="w-6 h-6"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M6 18L18 6M6 6l12 12"
                      />
                    </svg>
                  </button>
                </div>
              </div>

              {/* Content */}
              <div className="p-6">
                {/* Purchase Summary Card */}
                <div className="bg-gray-50 rounded-lg p-6 mb-6">
                  <h4 className="text-lg font-semibold text-gray-800 mb-4 flex items-center">
                    <svg
                      className="w-5 h-5 text-blue-600 mr-2"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                      />
                    </svg>
                    Purchase Details
                  </h4>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Left Column */}
                    <div className="space-y-4">
                      <div className="flex justify-between items-center py-2 border-b border-gray-200">
                        <span className="text-gray-600 font-medium">
                          Supplier:
                        </span>
                        <span className="text-gray-900 font-semibold">
                          {newPurchaseData.supplierName}
                        </span>
                      </div>
                      <div className="flex justify-between items-center py-2 border-b border-gray-200">
                        <span className="text-gray-600 font-medium">Date:</span>
                        <span className="text-gray-900">
                          {new Date(newPurchaseData.date).toLocaleDateString()}
                        </span>
                      </div>
                      <div className="flex justify-between items-center py-2 border-b border-gray-200">
                        <span className="text-gray-600 font-medium">Item:</span>
                        <span className="text-gray-900 font-semibold">
                          {newPurchaseData.itemName}
                        </span>
                      </div>
                      <div className="flex justify-between items-center py-2 border-b border-gray-200">
                        <span className="text-gray-600 font-medium">
                          Weight:
                        </span>
                        <span className="text-gray-900 font-semibold">
                          {newPurchaseData.weight} kg
                        </span>
                      </div>
                    </div>

                    {/* Right Column */}
                    <div className="space-y-4">
                      <div className="flex justify-between items-center py-2 border-b border-gray-200">
                        <span className="text-gray-600 font-medium">
                          Unit Price:
                        </span>
                        <span className="text-gray-900">
                          {formatCurrency(
                            parseFloat(newPurchaseData.unitPrice),
                          )}
                          /kg
                        </span>
                      </div>
                      <div className="flex justify-between items-center py-2 border-b border-gray-200">
                        <span className="text-gray-600 font-medium">
                          Items Total:
                        </span>
                        <span className="text-blue-600 font-semibold">
                          {formatCurrency(
                            parseFloat(newPurchaseData.weight) *
                              parseFloat(newPurchaseData.unitPrice),
                          )}
                        </span>
                      </div>
                      {newPurchaseData.vehicleRent &&
                        parseFloat(newPurchaseData.vehicleRent) > 0 && (
                          <div className="flex justify-between items-center py-2 border-b border-gray-200">
                            <span className="text-gray-600 font-medium">
                              Vehicle Rent:
                            </span>
                            <span className="text-gray-900">
                              {formatCurrency(
                                parseFloat(newPurchaseData.vehicleRent),
                              )}
                            </span>
                          </div>
                        )}
                      <div className="flex justify-between items-center py-3 bg-green-50 rounded-lg px-4">
                        <span className="text-gray-800 font-bold text-lg">
                          Total Amount:
                        </span>
                        <span className="text-green-600 font-bold text-xl">
                          {formatCurrency(
                            parseFloat(newPurchaseData.totalAmount),
                          )}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Vehicle Information */}
                {newPurchaseData.vehicleNumber && (
                  <div className="bg-blue-50 rounded-lg p-4 mb-6">
                    <h4 className="text-lg font-semibold text-blue-800 mb-3 flex items-center">
                      <svg
                        className="w-5 h-5 text-blue-600 mr-2"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M8 7v8a2 2 0 002 2h6M8 7V5a2 2 0 012-2h4.586a1 1 0 01.707.293l4.414 4.414a1 1 0 01.293.707V15a2 2 0 01-2 2h-2M8 7H6a2 2 0 00-2 2v10a2 2 0 002 2h8a2 2 0 002-2v-2"
                        />
                      </svg>
                      Vehicle Information
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="flex justify-between items-center">
                        <span className="text-blue-700 font-medium">
                          Vehicle Number:
                        </span>
                        <span className="text-blue-900 font-semibold">
                          {newPurchaseData.vehicleNumber}
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                {/* Stock Update Notice */}
                <div className="bg-green-50 border border-green-200 rounded-lg p-4 mb-6">
                  <div className="flex items-center">
                    <div className="w-10 h-10 bg-green-100 rounded-full flex items-center justify-center mr-3">
                      <svg
                        className="w-5 h-5 text-green-600"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                        />
                      </svg>
                    </div>
                    <div>
                      <h4 className="text-green-800 font-semibold">
                        Stock Automatically Updated
                      </h4>
                      <p className="text-green-700 text-sm">
                        Added{" "}
                        <span className="font-bold">
                          {newPurchaseData.weight} kg
                        </span>{" "}
                        of{" "}
                        <span className="font-bold">
                          {newPurchaseData.itemName}
                        </span>{" "}
                        to inventory
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Footer Actions */}
              <div className="bg-gray-50 px-6 py-4 rounded-b-xl flex justify-end space-x-3">
                <button
                  onClick={() => {
                    setShowPurchasePopup(false);
                    setNewPurchaseData(null);
                  }}
                  className="px-6 py-2 bg-gray-300 text-gray-700 rounded-lg hover:bg-gray-400 transition-colors font-medium"
                >
                  Close
                </button>
                <button
                  onClick={async () => {
                    await printNewPurchaseBill(newPurchaseData);
                  }}
                  className="px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors font-medium flex items-center space-x-2"
                >
                  <svg
                    className="w-5 h-5"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z"
                    />
                  </svg>
                  <span>Print Bill</span>
                </button>
                <button
                  onClick={() => {
                    setShowPurchasePopup(false);
                    setNewPurchaseData(null);
                    setShowForm(true);
                  }}
                  className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium"
                >
                  Add Another Purchase
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Purchase Form Popup */}
      <div>
        {showForm && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-xl shadow-2xl w-full max-w-6xl">
              {/* Header */}
              <div className="bg-gradient-to-r from-blue-500 to-blue-600 text-white p-6 rounded-t-xl w-full">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    <div className="w-12 h-12 bg-white bg-opacity-20 rounded-full flex items-center justify-center">
                      <svg
                        className="w-6 h-6"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M12 6v6m0 0v6m0-6h6m-6 0H6"
                        />
                      </svg>
                    </div>
                    <div>
                      <h3 className="text-xl font-bold">
                        {editingPurchase ? "Edit Purchase" : "New Purchase"}
                      </h3>
                      <p className="text-blue-100">
                        Fill in the details below to{" "}
                        {editingPurchase ? "update" : "create"} a purchase
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      setShowForm(false);
                      setEditingPurchase(null);
                      setFormData({
                        supplierId: "",
                        supplierName: "",
                        date: new Date().toISOString().split("T")[0],
                        fromAddress: "",
                        itemName: "",
                        weight: "",
                        unit: "kg", // Reset to default kg
                        unitPrice: "",
                        vehicleNumber: "",
                        vehicleRent: "",
                        totalAmount: "",
                        autoRegisterVehicle: false,
                        isNewItem: false,
                        selectedItemId: "",
                        itemSearchTerm: "",
                      });
                    }}
                    className="text-white hover:text-blue-200 transition-colors"
                  >
                    <svg
                      className="w-6 h-6"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M6 18L18 6M6 6l12 12"
                      />
                    </svg>
                  </button>
                </div>
              </div>

              {/* Content */}
              <div className="p-6 max-h-[75vh] overflow-y-auto">
                <form onSubmit={handlePurchaseSubmit} className="space-y-8">
                  {/* Supplier Details Section */}
                  <div className="bg-white border border-gray-200 rounded-lg p-6">
                    <div className="flex items-center mb-4">
                      <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center mr-3">
                        <svg
                          className="w-5 h-5 text-blue-600"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"
                          />
                        </svg>
                      </div>
                      <h3 className="text-lg font-semibold text-gray-900">
                        Supplier Details
                      </h3>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          Supplier *
                        </label>
                        <select
                          required
                          value={formData.supplierId}
                          onChange={(e) => handleSupplierChange(e.target.value)}
                          className={`w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                            formErrors.supplierId
                              ? "border-red-500"
                              : "border-gray-300"
                          }`}
                        >
                          <option value="">Select Supplier</option>
                          {suppliers.map((supplier) => (
                            <option key={supplier.id} value={supplier.id}>
                              {supplier.name}
                            </option>
                          ))}
                        </select>
                        {formData.supplierId && (
                          <div className="mt-2 p-3 bg-gray-50 rounded-lg border border-gray-200 text-xs">
                            <p className="text-gray-700 font-medium mb-2">
                              Selected: {formData.supplierName}
                            </p>
                            {supplierAccounts.find(
                              (acc) => acc.supplierId == formData.supplierId,
                            ) && (
                              <div className="space-y-2">
                                {(() => {
                                  const supplierAccount = supplierAccounts.find(
                                    (acc) =>
                                      acc.supplierId == formData.supplierId,
                                  );
                                  const supplier = suppliers.find(
                                    (s) => s.id == formData.supplierId,
                                  );

                                  if (supplierAccount && supplier) {
                                    const openingBalance = parseFloat(
                                      supplier.opening_balance ||
                                        supplierAccount.openingBalance ||
                                        0,
                                    );
                                    const currentBalance =
                                      supplierAccount.currentBalance || 0;

                                    // Determine opening balance type
                                    let openingBalanceType = "Nil";
                                    let openingBalanceColor = "text-gray-600";
                                    if (openingBalance !== 0) {
                                      if (supplier.type === "payable") {
                                        openingBalanceType =
                                          openingBalance > 0
                                            ? "Payable"
                                            : "Receivable";
                                        openingBalanceColor =
                                          openingBalance > 0
                                            ? "text-red-600"
                                            : "text-green-600";
                                      } else if (
                                        supplier.type === "receivable"
                                      ) {
                                        openingBalanceType =
                                          openingBalance > 0
                                            ? "Receivable"
                                            : "Payable";
                                        openingBalanceColor =
                                          openingBalance > 0
                                            ? "text-green-600"
                                            : "text-red-600";
                                      } else {
                                        openingBalanceType =
                                          openingBalance > 0
                                            ? "Payable"
                                            : "Receivable";
                                        openingBalanceColor =
                                          openingBalance > 0
                                            ? "text-red-600"
                                            : "text-green-600";
                                      }
                                    }

                                    // Current balance logic
                                    let balanceType, balanceColor, description;

                                    if (currentBalance === 0) {
                                      balanceType = "Settled";
                                      balanceColor = "text-gray-600";
                                      description = "No balance";
                                    } else if (supplier.type === "payable") {
                                      balanceType =
                                        currentBalance > 0
                                          ? "Payable"
                                          : "Receivable";
                                      balanceColor =
                                        currentBalance > 0
                                          ? "text-red-600"
                                          : "text-green-600";
                                      description =
                                        currentBalance > 0
                                          ? "Amount we owe to supplier"
                                          : "Amount receivable from supplier";
                                    } else {
                                      balanceType =
                                        currentBalance > 0
                                          ? "Payable"
                                          : "Receivable";
                                      balanceColor =
                                        currentBalance > 0
                                          ? "text-red-600"
                                          : "text-green-600";
                                      description =
                                        currentBalance > 0
                                          ? "Amount we owe to supplier"
                                          : "Amount receivable from supplier";
                                    }

                                    return (
                                      <div className="space-y-1">
                                        {/* Current Balance */}
                                        <div className="flex justify-between items-center border-t pt-1">
                                          <span className="text-gray-600">
                                            Current Balance:
                                          </span>
                                          <span
                                            className={`font-medium ${balanceColor}`}
                                          >
                                            {formatCurrency(
                                              Math.abs(currentBalance),
                                            )}{" "}
                                            ({balanceType})
                                          </span>
                                        </div>

                                        {/* Description */}
                                        <p
                                          className={`text-xs mt-1 ${balanceColor}`}
                                        >
                                          {description}
                                        </p>
                                      </div>
                                    );
                                  }
                                  return null;
                                })()}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          Date *
                        </label>
                        <input
                          type="date"
                          required
                          value={formData.date}
                          onChange={(e) =>
                            setFormData({ ...formData, date: e.target.value })
                          }
                          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          From Address (Optional)
                        </label>
                        <textarea
                          value={formData.fromAddress || ""}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              fromAddress: e.target.value,
                            })
                          }
                          placeholder="Enter address where items are purchased from..."
                          rows={2}
                          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
                        />
                        <p className="text-xs text-gray-500 mt-1">
                          Optional: Enter the location/address where items are
                          purchased from
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Vehicle Details & Stock Items Section */}
                  <div className="bg-white border border-gray-200 rounded-lg p-6">
                    <div className="flex items-center mb-4">
                      <div className="w-8 h-8 bg-gradient-to-br from-green-100 to-orange-100 rounded-full flex items-center justify-center mr-3">
                        <svg
                          className="w-5 h-5 text-green-600"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M8 7v8a2 2 0 002 2h6M8 7V5a2 2 0 012-2h4.586a1 1 0 01.707.293l4.414 4.414a1 1 0 01.293.707V15a2 2 0 01-2 2h-2M8 7H6a2 2 0 00-2 2v10a2 2 0 002 2h8a2 2 0 002-2v-2"
                          />
                        </svg>
                      </div>
                      <h3 className="text-lg font-semibold text-gray-900">
                        Vehicle Details & Stock Items
                      </h3>
                    </div>

                    {/* Item Selection Toggle */}
                    <div className="mb-4 p-4 bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-lg">
                      <div className="flex items-center justify-between mb-2">
                        <h4 className="text-sm font-semibold text-gray-800">
                          Item Selection Mode
                        </h4>
                        <div className="flex items-center space-x-1 text-xs text-gray-600">
                          <span className="w-2 h-2 bg-green-500 rounded-full"></span>
                          <span>Smart Search Available</span>
                        </div>
                      </div>
                      <div className="flex items-center space-x-6">
                        <label className="flex items-center cursor-pointer">
                          <input
                            type="radio"
                            name="itemType"
                            checked={!formData.isNewItem}
                            onChange={() =>
                              setFormData((prev) => ({
                                ...prev,
                                isNewItem: false,
                                itemName: "",
                                selectedItemId: "",
                                itemSearchTerm: "",
                              }))
                            }
                            className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                          />
                          <div className="ml-3">
                            <span className="text-sm font-medium text-gray-700">
                              Select from existing stock
                            </span>
                            <p className="text-xs text-gray-500">
                              Search and select from {items.length} existing
                              items
                            </p>
                          </div>
                        </label>
                        <label className="flex items-center cursor-pointer">
                          <input
                            type="radio"
                            name="itemType"
                            checked={formData.isNewItem}
                            onChange={() =>
                              setFormData((prev) => ({
                                ...prev,
                                isNewItem: true,
                                selectedItemId: "",
                                itemSearchTerm: "",
                              }))
                            }
                            className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                          />
                          <div className="ml-3">
                            <span className="text-sm font-medium text-gray-700">
                              Add new item to stock
                            </span>
                            <p className="text-xs text-gray-500">
                              Create a completely new item
                            </p>
                          </div>
                        </label>
                      </div>
                    </div>

                    {/* Selection Summary */}
                    {(formData.selectedItemId || formData.itemName) && (
                      <div className="mb-4 p-3 bg-green-50 border border-green-200 rounded-md">
                        <div className="flex items-center">
                          <div className="w-5 h-5 text-green-600 mr-2">✓</div>
                          <div className="text-sm text-green-800">
                            <strong>Selected Item:</strong>{" "}
                            {formData.isNewItem
                              ? formData.itemName
                              : formData.itemName ||
                                items.find(
                                  (item) =>
                                    item.id == formData.selectedItemId ||
                                    item.id === formData.selectedItemId ||
                                    String(item.id) ===
                                      String(formData.selectedItemId),
                                )?.name ||
                                "Unknown Item"}
                            {!formData.isNewItem && formData.selectedItemId && (
                              <span className="ml-2 text-xs">
                                (Current Stock:{" "}
                                {Math.round(
                                  items.find(
                                    (item) =>
                                      item.id == formData.selectedItemId ||
                                      item.id === formData.selectedItemId ||
                                      String(item.id) ===
                                        String(formData.selectedItemId),
                                  )?.currentStock || 0,
                                )}{" "}
                                kg)
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div>
                        {!formData.isNewItem ? (
                          // Existing Item Selection
                          <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">
                              Select Existing Item *
                              {formData.selectedItemId && (
                                <span className="ml-2 text-xs text-green-600 font-normal">
                                  ✓ Item selected
                                </span>
                              )}
                            </label>
                            <div>
                              <div>
                                <div className="relative">
                                  <input
                                    type="text"
                                    required
                                    value={
                                      formData.selectedItemId
                                        ? formData.itemName ||
                                          items.find(
                                            (item) =>
                                              item.id ==
                                                formData.selectedItemId ||
                                              item.id ===
                                                formData.selectedItemId ||
                                              String(item.id) ===
                                                String(formData.selectedItemId),
                                          )?.name ||
                                          ""
                                        : formData.itemSearchTerm
                                    }
                                    onChange={(e) => {
                                      // Only allow changes if no item is selected
                                      if (!formData.selectedItemId) {
                                        setFormData((prev) => ({
                                          ...prev,
                                          itemSearchTerm: e.target.value,
                                          selectedItemId: "",
                                          itemName: "",
                                        }));
                                      }
                                    }}
                                    placeholder={
                                      formData.selectedItemId
                                        ? "Item selected"
                                        : "Type to search existing items..."
                                    }
                                    readOnly={!!formData.selectedItemId}
                                    className={`w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                                      formData.selectedItemId
                                        ? "border-green-300 bg-green-50 cursor-not-allowed"
                                        : "border-gray-300"
                                    }`}
                                  />
                                  <MagnifyingGlassIcon className="absolute right-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400 pointer-events-none" />
                                  {/* Show "Change" button if item is selected */}
                                  {formData.selectedItemId && (
                                    <button
                                      type="button"
                                      className="absolute right-3 top-1/2 transform -translate-y-1/2 text-xs text-blue-600 underline bg-white px-1"
                                      style={{
                                        zIndex: 2,
                                        background: "white",
                                        borderRadius: "3px",
                                        fontWeight: 400,
                                        boxShadow: "0 0 0 2px #ecfdf5",
                                      }}
                                      onClick={() =>
                                        setFormData((prev) => ({
                                          ...prev,
                                          selectedItemId: "",
                                          itemSearchTerm: "",
                                          itemName: "",
                                        }))
                                      }
                                    >
                                      Change
                                    </button>
                                  )}
                                </div>
                                {/* Dropdown for filtered items */}
                                {!formData.selectedItemId &&
                                  filteredExistingItems.length > 0 && (
                                    <div className="bg-white border border-gray-300 mt-2 p-3 rounded-md z-10 relative">
                                      <div className="px-3 py-2 text-xs text-gray-500 bg-gray-50 border-b ">
                                        Found {filteredExistingItems.length}{" "}
                                        item(s) - Click to select
                                      </div>
                                      {filteredExistingItems.map((item) => {
                                        // Calculate per/kg rate: if unitPrice is 0 or not available, calculate from purchase history
                                        let purchasePricePerKg =
                                          item.purchasePrice ||
                                          item.unitPrice ||
                                          item.unit_price ||
                                          0;
                                        let sellingPricePerKg =
                                          item.sellingPrice || 0;

                                        // If purchase price is 0, try to calculate from purchase history
                                        if (
                                          purchasePricePerKg === 0 &&
                                          purchases &&
                                          purchases.length > 0
                                        ) {
                                          const itemPurchases =
                                            purchases.filter(
                                              (p) =>
                                                (p.itemName || p.item_name) &&
                                                (p.itemName || p.item_name)
                                                  .toLowerCase()
                                                  .trim() ===
                                                  (
                                                    item.name ||
                                                    item.itemName ||
                                                    ""
                                                  )
                                                    .toLowerCase()
                                                    .trim(),
                                            );

                                          if (itemPurchases.length > 0) {
                                            // Calculate weighted average price from purchases
                                            let totalValue = 0;
                                            let totalWeight = 0;

                                            itemPurchases.forEach(
                                              (purchase) => {
                                                const weight = parseFloat(
                                                  purchase.quantity ||
                                                    purchase.weight ||
                                                    0,
                                                );
                                                const unitPrice = parseFloat(
                                                  purchase.unitPrice ||
                                                    purchase.unit_price ||
                                                    0,
                                                );
                                                if (
                                                  weight > 0 &&
                                                  unitPrice > 0
                                                ) {
                                                  totalValue +=
                                                    weight * unitPrice;
                                                  totalWeight += weight;
                                                }
                                              },
                                            );

                                            if (totalWeight > 0) {
                                              purchasePricePerKg =
                                                totalValue / totalWeight;
                                            }
                                          }
                                        }

                                        // If still 0, try to calculate from item's value and weight
                                        if (purchasePricePerKg === 0) {
                                          const itemWeight = parseFloat(
                                            item.weight ||
                                              item.currentStock ||
                                              0,
                                          );
                                          const itemValue = parseFloat(
                                            item.value || 0,
                                          );
                                          if (itemWeight > 0 && itemValue > 0) {
                                            purchasePricePerKg =
                                              itemValue / itemWeight;
                                          }
                                        }

                                        return (
                                          <div
                                            key={item.id}
                                            onClick={() => {
                                              // Use handleExistingItemSelect which properly sets all fields including selectedItemId
                                              handleExistingItemSelect(item.id);
                                            }}
                                            className="px-4 py-3 hover:bg-blue-50 cursor-pointer border-b border-gray-100 last:border-b-0 transition-colors"
                                          >
                                            <div className="flex justify-between items-center">
                                              <div className="flex-1">
                                                <div className="font-medium text-gray-900">
                                                  {item.name || item.itemName}
                                                </div>
                                                <div className="text-sm text-gray-500 mt-1">
                                                  {item.category && (
                                                    <span className="inline-block px-2 py-1 bg-blue-100 text-blue-800 text-xs rounded-full mr-2">
                                                      {item.category}
                                                    </span>
                                                  )}
                                                  <span className="text-gray-600">
                                                    Stock:{" "}
                                                    {Math.round(
                                                      item.currentStock ||
                                                        item.weight ||
                                                        0,
                                                    )}{" "}
                                                    {item.unit || "kg"}
                                                  </span>
                                                </div>
                                              </div>
                                              <div className="text-right">
                                                <div className="text-sm font-medium text-gray-900">
                                                  {formatCurrency(
                                                    purchasePricePerKg,
                                                  )}
                                                  /kg
                                                </div>
                                                <div className="text-xs text-gray-500">
                                                  Selling:{" "}
                                                  {formatCurrency(
                                                    sellingPricePerKg,
                                                  )}
                                                  /kg
                                                </div>
                                              </div>
                                            </div>
                                          </div>
                                        );
                                      })}
                                      <MagnifyingGlassIcon className="absolute right-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400 pointer-events-none" />
                                    </div>
                                  )}
                              </div>
                              {formData.itemSearchTerm &&
                                filteredExistingItems.length === 0 &&
                                !formData.selectedItemId && (
                                  <div className="mt-2 p-3 bg-yellow-50 border border-yellow-200 rounded-md">
                                    <div className="flex items-center">
                                      <div className="w-4 h-4 text-yellow-600 mr-2">
                                        ⚠️
                                      </div>
                                      <div className="text-sm text-yellow-800">
                                        No existing items found for "
                                        {formData.itemSearchTerm}".
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setFormData((prev) => ({
                                              ...prev,
                                              isNewItem: true,
                                              itemName: prev.itemSearchTerm,
                                            }))
                                          }
                                          className="ml-1 text-blue-600 hover:text-blue-800 underline"
                                        >
                                          Add as new item instead
                                        </button>
                                      </div>
                                    </div>
                                  </div>
                                )}
                            </div>
                          </div>
                        ) : (
                          // New Item Input
                          <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">
                              New Item Name *
                              <span className="ml-2 text-xs text-blue-600 font-normal">
                                🆕 Will be added to stock
                              </span>
                            </label>
                            <input
                              type="text"
                              required
                              value={formData.itemName}
                              onChange={(e) =>
                                setFormData({
                                  ...formData,
                                  itemName: e.target.value,
                                })
                              }
                              placeholder="e.g., Copper Wire, Aluminum Cans"
                              className="w-full px-3 py-2 border border-blue-300 bg-blue-50 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                            />
                            <div className="mt-1 text-xs text-gray-500">
                              This item will be automatically added to your
                              stock inventory
                            </div>
                          </div>
                        )}
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          Unit *
                        </label>
                        <select
                          value={formData.unit}
                          onChange={(e) => {
                            setFormData({
                              ...formData,
                              unit: e.target.value,
                              weight: "",
                              truckWeights: [],
                              unitPrice: "",
                            });
                          }}
                          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        >
                          <option value="kg">Kilogram (kg)</option>
                          <option value="truck">Truck</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          {formData.unit === "truck"
                            ? "Number of Trucks *"
                            : "Weight (kg) *"}
                        </label>
                        <input
                          type="number"
                          required
                          min="0"
                          step="1"
                          value={formData.weight}
                          onChange={(e) => {
                            const value = e.target.value;
                            // Only allow whole numbers (no decimals)
                            // Remove any decimal part if user tries to enter it
                            let cleanValue = value;
                            if (value.includes(".")) {
                              cleanValue = value.split(".")[0]; // Take only the integer part
                            }
                            // Prevent negative values
                            if (
                              parseFloat(cleanValue) >= 0 ||
                              cleanValue === ""
                            ) {
                              const numberOfTrucks = parseInt(cleanValue) || 0;
                              // Initialize trucks array when number of trucks changes
                              const newTrucks =
                                formData.unit === "truck"
                                  ? Array.from(
                                      { length: numberOfTrucks },
                                      (_, i) =>
                                        formData.trucks?.[i] || {
                                          weight: "",
                                          vehicleNumber: "",
                                          vehicleRent: "",
                                        },
                                    )
                                  : formData.trucks || [];
                              // Also maintain truckWeights for backward compatibility
                              const newTruckWeights =
                                formData.unit === "truck"
                                  ? Array.from(
                                      { length: numberOfTrucks },
                                      (_, i) =>
                                        formData.trucks?.[i]?.weight ||
                                        formData.truckWeights?.[i] ||
                                        "",
                                    )
                                  : formData.truckWeights || [];

                              // Recalculate average price if this is an existing item with price set
                              let newAveragePrice = null;
                              if (
                                !formData.isNewItem &&
                                formData.selectedItemId &&
                                formData.itemName &&
                                purchases &&
                                purchases.length > 0 &&
                                parseFloat(formData.unitPrice || 0) > 0
                              ) {
                                const itemPurchases = purchases.filter(
                                  (p) =>
                                    (p.itemName || p.item_name) &&
                                    (p.itemName || p.item_name)
                                      .toLowerCase()
                                      .trim() ===
                                      (formData.itemName || "")
                                        .toLowerCase()
                                        .trim(),
                                );

                                const currentStockWeight =
                                  formData._currentStockWeight || 0;
                                const newPurchaseWeight =
                                  formData.unit === "truck"
                                    ? 0
                                    : parseFloat(cleanValue) || 0; // For truck mode, weight is per truck
                                const newPurchasePrice = parseFloat(
                                  formData.unitPrice || 0,
                                );

                                if (
                                  itemPurchases.length > 0 &&
                                  newPurchaseWeight > 0 &&
                                  newPurchasePrice > 0
                                ) {
                                  let totalValue = 0;
                                  let totalWeight = 0;

                                  // Add existing purchases
                                  itemPurchases.forEach((purchase) => {
                                    const weight = parseFloat(
                                      purchase.quantity || purchase.weight || 0,
                                    );
                                    const unitPrice = parseFloat(
                                      purchase.unitPrice ||
                                        purchase.unit_price ||
                                        0,
                                    );
                                    if (weight > 0 && unitPrice > 0) {
                                      totalValue += weight * unitPrice;
                                      totalWeight += weight;
                                    }
                                  });

                                  // Add new purchase
                                  if (
                                    newPurchaseWeight > 0 &&
                                    newPurchasePrice > 0
                                  ) {
                                    totalValue +=
                                      newPurchaseWeight * newPurchasePrice;
                                    totalWeight += newPurchaseWeight;
                                  }

                                  if (totalWeight > 0) {
                                    newAveragePrice = (
                                      totalValue / totalWeight
                                    ).toFixed(2);
                                  }
                                }
                              }

                              setFormData({
                                ...formData,
                                weight: cleanValue,
                                trucks: newTrucks,
                                truckWeights: newTruckWeights,
                                _calculatedAveragePrice:
                                  newAveragePrice ||
                                  formData._calculatedAveragePrice,
                              });
                            }
                          }}
                          onKeyDown={(e) => {
                            // Prevent negative sign, decimal point, and 'e' or 'E' (scientific notation)
                            if (
                              e.key === "-" ||
                              e.key === "." ||
                              e.key === "e" ||
                              e.key === "E"
                            ) {
                              e.preventDefault();
                            }
                          }}
                          placeholder={
                            formData.unit === "truck"
                              ? "Enter number of trucks"
                              : "Enter weight in kg (whole number)"
                          }
                          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        />
                        {!formData.isNewItem &&
                          formData.selectedItemId &&
                          formData._currentStockWeight !== undefined && (
                            <div className="mt-1 text-xs text-gray-500">
                              Current stock:{" "}
                              {Math.round(formData._currentStockWeight || 0)}{" "}
                              kg.
                              {formData.weight &&
                              parseFloat(formData.weight) > 0 ? (
                                <span className="text-green-600 font-medium">
                                  {" "}
                                  New total will be:{" "}
                                  {Math.round(
                                    (formData._currentStockWeight || 0) +
                                      parseFloat(formData.weight),
                                  )}{" "}
                                  kg
                                </span>
                              ) : (
                                <span className="text-blue-600">
                                  {" "}
                                  Enter new weight to add to existing stock
                                </span>
                              )}
                            </div>
                          )}
                      </div>
                      {formData.unit === "truck" &&
                        formData.weight &&
                        parseInt(formData.weight) > 0 && (
                          <div className="md:col-span-2">
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                              Details for Each Truck *
                            </label>
                            <div className="space-y-4">
                              {Array.from(
                                { length: parseInt(formData.weight) || 0 },
                                (_, index) => {
                                  // Get truck data from trucks array, or create default
                                  const truck = formData.trucks?.[index] || {
                                    weight: "",
                                    vehicleNumber: "",
                                    vehicleRent: "",
                                  };
                                  const currentVehicleSearch = (
                                    truck.vehicleNumber || ""
                                  ).toLowerCase();

                                  return (
                                    <div
                                      key={index}
                                      className="border border-gray-300 rounded-lg p-4 bg-gray-50"
                                    >
                                      <div className="flex items-center mb-3">
                                        <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center mr-2">
                                          <span className="text-sm font-bold text-blue-600">
                                            {index + 1}
                                          </span>
                                        </div>
                                        <h4 className="text-sm font-semibold text-gray-900">
                                          Truck {index + 1}
                                        </h4>
                                      </div>
                                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                                        {/* Vehicle Number */}
                                        <div className="relative">
                                          <label className="block text-xs font-medium text-gray-700 mb-1">
                                            Vehicle Number *
                                          </label>
                                          <input
                                            type="text"
                                            required
                                            value={truck.vehicleNumber || ""}
                                            onChange={(e) => {
                                              const value = e.target.value;
                                              const newTrucks = [
                                                ...(formData.trucks || []),
                                              ];
                                              while (
                                                newTrucks.length <= index
                                              ) {
                                                newTrucks.push({
                                                  weight: "",
                                                  vehicleNumber: "",
                                                  vehicleRent: "",
                                                });
                                              }
                                              newTrucks[index] = {
                                                ...newTrucks[index],
                                                vehicleNumber: value,
                                              };
                                              setFormData({
                                                ...formData,
                                                trucks: newTrucks,
                                              });
                                            }}
                                            onFocus={(e) => {
                                              // Show suggestions when focused if there's a value
                                              if (e.target.value.length > 0) {
                                                // We'll show suggestions based on the input value
                                              }
                                            }}
                                            placeholder="e.g., ABC-123"
                                            className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                          />
                                          {truck.vehicleNumber &&
                                            truck.vehicleNumber.length > 0 && (
                                              <div className="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-md shadow-lg max-h-40 overflow-auto">
                                                {vehicles
                                                  .filter((vehicle) => {
                                                    const plate = (
                                                      vehicle.plateNumber ||
                                                      vehicle.plate_number ||
                                                      ""
                                                    ).toLowerCase();
                                                    return (
                                                      plate &&
                                                      plate.includes(
                                                        currentVehicleSearch,
                                                      )
                                                    );
                                                  })
                                                  .slice(0, 5)
                                                  .map((vehicle, vIndex) => (
                                                    <div
                                                      key={vIndex}
                                                      onClick={() => {
                                                        const newTrucks = [
                                                          ...(formData.trucks ||
                                                            []),
                                                        ];
                                                        while (
                                                          newTrucks.length <=
                                                          index
                                                        ) {
                                                          newTrucks.push({
                                                            weight: "",
                                                            vehicleNumber: "",
                                                            vehicleRent: "",
                                                          });
                                                        }
                                                        newTrucks[index] = {
                                                          ...newTrucks[index],
                                                          vehicleNumber:
                                                            vehicle.plateNumber ||
                                                            vehicle.plate_number,
                                                        };
                                                        setFormData({
                                                          ...formData,
                                                          trucks: newTrucks,
                                                        });
                                                      }}
                                                      className="px-3 py-2 hover:bg-gray-100 cursor-pointer text-xs border-b border-gray-100 last:border-b-0"
                                                    >
                                                      <div className="font-medium">
                                                        {vehicle.plateNumber ||
                                                          vehicle.plate_number}
                                                      </div>
                                                    </div>
                                                  ))}
                                              </div>
                                            )}
                                        </div>

                                        {/* Weight */}
                                        <div>
                                          <label className="block text-xs font-medium text-gray-700 mb-1">
                                            Weight (kg) *
                                          </label>
                                          <input
                                            type="number"
                                            required
                                            min="0"
                                            step="1"
                                            value={truck.weight || ""}
                                            onChange={(e) => {
                                              const value = e.target.value;
                                              let cleanValue = value;
                                              if (value.includes(".")) {
                                                cleanValue =
                                                  value.split(".")[0];
                                              }
                                              if (
                                                parseFloat(cleanValue) >= 0 ||
                                                cleanValue === ""
                                              ) {
                                                const newTrucks = [
                                                  ...(formData.trucks || []),
                                                ];
                                                while (
                                                  newTrucks.length <= index
                                                ) {
                                                  newTrucks.push({
                                                    weight: "",
                                                    vehicleNumber: "",
                                                    vehicleRent: "",
                                                  });
                                                }
                                                newTrucks[index] = {
                                                  ...newTrucks[index],
                                                  weight: cleanValue,
                                                };
                                                setFormData({
                                                  ...formData,
                                                  trucks: newTrucks,
                                                });
                                              }
                                            }}
                                            onKeyDown={(e) => {
                                              if (
                                                e.key === "-" ||
                                                e.key === "." ||
                                                e.key === "e" ||
                                                e.key === "E"
                                              ) {
                                                e.preventDefault();
                                              }
                                            }}
                                            placeholder="Weight in kg"
                                            className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                          />
                                        </div>

                                        {/* Vehicle Rent */}
                                        <div>
                                          <label className="block text-xs font-medium text-gray-700 mb-1">
                                            Rent (PKR) *
                                          </label>
                                          <input
                                            type="number"
                                            required
                                            min="0"
                                            step="1"
                                            value={truck.vehicleRent || ""}
                                            onChange={(e) => {
                                              const value = e.target.value;
                                              let cleanValue = value;
                                              if (value.includes(".")) {
                                                cleanValue =
                                                  value.split(".")[0];
                                              }
                                              if (
                                                parseFloat(cleanValue) >= 0 ||
                                                cleanValue === ""
                                              ) {
                                                const newTrucks = [
                                                  ...(formData.trucks || []),
                                                ];
                                                while (
                                                  newTrucks.length <= index
                                                ) {
                                                  newTrucks.push({
                                                    weight: "",
                                                    vehicleNumber: "",
                                                    vehicleRent: "",
                                                  });
                                                }
                                                newTrucks[index] = {
                                                  ...newTrucks[index],
                                                  vehicleRent: cleanValue,
                                                };
                                                setFormData({
                                                  ...formData,
                                                  trucks: newTrucks,
                                                });
                                              }
                                            }}
                                            onKeyDown={(e) => {
                                              if (
                                                e.key === "-" ||
                                                e.key === "." ||
                                                e.key === "e" ||
                                                e.key === "E"
                                              ) {
                                                e.preventDefault();
                                              }
                                            }}
                                            placeholder="Rent amount"
                                            className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                          />
                                        </div>
                                      </div>
                                      {truck.weight &&
                                        truck.vehicleNumber &&
                                        truck.vehicleRent && (
                                          <div className="mt-2 text-xs text-gray-600">
                                            Total: {truck.weight} kg ×{" "}
                                            {formatCurrency(
                                              parseFloat(
                                                formData.unitPrice || 0,
                                              ),
                                            )}
                                            /kg +{" "}
                                            {formatCurrency(
                                              parseFloat(
                                                truck.vehicleRent || 0,
                                              ),
                                            )}{" "}
                                            rent ={" "}
                                            {formatCurrency(
                                              parseFloat(
                                                formData.unitPrice || 0,
                                              ) *
                                                parseFloat(truck.weight || 0) +
                                                parseFloat(
                                                  truck.vehicleRent || 0,
                                                ),
                                            )}
                                          </div>
                                        )}
                                    </div>
                                  );
                                },
                              )}
                            </div>
                            <p className="mt-2 text-xs text-gray-500">
                              Total weight:{" "}
                              {(formData.trucks || []).reduce(
                                (sum, truck) =>
                                  sum + (parseFloat(truck.weight) || 0),
                                0,
                              )}{" "}
                              kg | Total rent:{" "}
                              {formatCurrency(
                                (formData.trucks || []).reduce(
                                  (sum, truck) =>
                                    sum + (parseFloat(truck.vehicleRent) || 0),
                                  0,
                                ),
                              )}
                            </p>
                          </div>
                        )}

                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          Unit Price (PKR/kg) *
                        </label>
                        {!formData.isNewItem &&
                          formData.selectedItemId &&
                          formData.itemName &&
                          purchases &&
                          purchases.length > 0 &&
                          (() => {
                            const itemPurchases = purchases.filter(
                              (p) =>
                                (p.itemName || p.item_name) &&
                                (p.itemName || p.item_name)
                                  .toLowerCase()
                                  .trim() ===
                                  (formData.itemName || "")
                                    .toLowerCase()
                                    .trim(),
                            );
                            const sorted = [...itemPurchases].sort((a, b) => {
                              const dA = new Date(
                                a.date || a.created_at || 0,
                              ).getTime();
                              const dB = new Date(
                                b.date || b.created_at || 0,
                              ).getTime();
                              return dB - dA;
                            });
                            const last = sorted[0];
                            const lastPrice = last
                              ? parseFloat(last.unitPrice || last.unit_price) ||
                                0
                              : 0;
                            return lastPrice > 0 ? (
                              <p className="text-xs text-gray-500 mb-1">
                                Previous:{" "}
                                <span className="font-medium text-gray-700">
                                  {formatCurrency(lastPrice)}
                                </span>
                                /kg
                              </p>
                            ) : null;
                          })()}
                        <input
                          type="number"
                          required
                          min="0"
                          step="1"
                          value={formData.unitPrice}
                          onChange={(e) => {
                            const value = e.target.value;
                            // Only allow whole numbers (no decimals) for PKR
                            // Remove any decimal part if user tries to enter it
                            let cleanValue = value;
                            if (value.includes(".")) {
                              cleanValue = value.split(".")[0]; // Take only the integer part
                            }
                            // Prevent negative values
                            if (
                              parseFloat(cleanValue) >= 0 ||
                              cleanValue === ""
                            ) {
                              // If this is an existing item and price is changing, calculate new average price
                              let newAveragePrice = cleanValue;
                              if (
                                !formData.isNewItem &&
                                formData.selectedItemId &&
                                formData.itemName &&
                                purchases &&
                                purchases.length > 0
                              ) {
                                const itemPurchases = purchases.filter(
                                  (p) =>
                                    (p.itemName || p.item_name) &&
                                    (p.itemName || p.item_name)
                                      .toLowerCase()
                                      .trim() ===
                                      (formData.itemName || "")
                                        .toLowerCase()
                                        .trim(),
                                );

                                const currentStockWeight =
                                  formData._currentStockWeight || 0;
                                const newPurchaseWeight =
                                  parseFloat(formData.weight) || 0;
                                const newPurchasePrice =
                                  parseFloat(cleanValue) || 0;

                                if (
                                  itemPurchases.length > 0 &&
                                  (currentStockWeight > 0 ||
                                    newPurchaseWeight > 0) &&
                                  newPurchasePrice > 0
                                ) {
                                  // Calculate weighted average: (existing stock value + new purchase value) / (existing weight + new weight)
                                  let totalValue = 0;
                                  let totalWeight = 0;

                                  // Add existing purchases
                                  itemPurchases.forEach((purchase) => {
                                    const weight = parseFloat(
                                      purchase.quantity || purchase.weight || 0,
                                    );
                                    const unitPrice = parseFloat(
                                      purchase.unitPrice ||
                                        purchase.unit_price ||
                                        0,
                                    );
                                    if (weight > 0 && unitPrice > 0) {
                                      totalValue += weight * unitPrice;
                                      totalWeight += weight;
                                    }
                                  });

                                  // Add new purchase
                                  if (
                                    newPurchaseWeight > 0 &&
                                    newPurchasePrice > 0
                                  ) {
                                    totalValue +=
                                      newPurchaseWeight * newPurchasePrice;
                                    totalWeight += newPurchaseWeight;
                                  }

                                  if (totalWeight > 0) {
                                    newAveragePrice = (
                                      totalValue / totalWeight
                                    ).toFixed(2);
                                  }
                                }
                              }

                              setFormData({
                                ...formData,
                                unitPrice: cleanValue,
                                _calculatedAveragePrice: newAveragePrice,
                              });
                            }
                          }}
                          onKeyDown={(e) => {
                            // Prevent negative sign, decimal point, and 'e' or 'E' (scientific notation)
                            if (
                              e.key === "-" ||
                              e.key === "." ||
                              e.key === "e" ||
                              e.key === "E"
                            ) {
                              e.preventDefault();
                            }
                          }}
                          placeholder="Enter price per kg (whole number)"
                          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        />
                        {!formData.isNewItem &&
                          formData.selectedItemId &&
                          formData._calculatedAveragePrice &&
                          parseFloat(formData.unitPrice || 0) > 0 &&
                          parseFloat(formData.weight || 0) > 0 &&
                          parseFloat(formData._calculatedAveragePrice) !==
                            parseFloat(formData.unitPrice || 0) && (
                            <div className="mt-1 text-xs text-blue-600">
                              <span className="font-medium">
                                Average price after this purchase:
                              </span>{" "}
                              {formatCurrency(
                                parseFloat(formData._calculatedAveragePrice),
                              )}
                              /kg
                            </div>
                          )}
                        {formData.unit === "truck" &&
                          formData.trucks &&
                          formData.trucks.length > 0 && (
                            <div className="mt-1 text-xs text-gray-500 space-y-1">
                              {formData.trucks
                                .filter((truck, index) => truck && truck.weight)
                                .map((truck, index) => (
                                  <p
                                    key={`truck-${index}-${truck.vehicleNumber || index}`}
                                  >
                                    Truck {index + 1}: {truck.weight} kg ×{" "}
                                    {formatCurrency(
                                      parseFloat(formData.unitPrice || 0),
                                    )}
                                    /kg ={" "}
                                    {formatCurrency(
                                      parseFloat(formData.unitPrice || 0) *
                                        parseFloat(truck.weight || 0),
                                    )}
                                    {truck.vehicleNumber &&
                                      ` (Vehicle: ${truck.vehicleNumber})`}
                                  </p>
                                ))}
                            </div>
                          )}

                        {/* Who Will Pay the Rent? - For truck unit */}
                        {formData.unit === "truck" &&
                          (() => {
                            const totalVehicleRent = (
                              formData.trucks || []
                            ).reduce(
                              (sum, truck) =>
                                sum + (parseFloat(truck.vehicleRent) || 0),
                              0,
                            );
                            return (
                              totalVehicleRent > 0 && (
                                <>
                                  <div className="grid grid-cols-1 md:grid-cols-1 gap-4 mt-4">
                                    <div>
                                      <label className="block text-sm font-medium text-gray-700 mb-1">
                                        Who Will Pay the Rent? *
                                      </label>
                                      <select
                                        value={formData.rentPayer}
                                        onChange={(e) => {
                                          const newRentPayer = e.target.value;
                                          setFormData({
                                            ...formData,
                                            rentPayer: newRentPayer,
                                            rentPaymentType:
                                              newRentPayer === "owner"
                                                ? "credit"
                                                : "",
                                            rentPaymentAccountId: "",
                                            rentPaymentAmount: "",
                                          });
                                        }}
                                        required
                                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                      >
                                        <option value="">
                                          Select who pays rent
                                        </option>
                                        <option value="owner">1. You</option>
                                        <option value="customer">
                                          2. Customer
                                        </option>
                                        <option value="supplier">
                                          3. Supplier
                                        </option>
                                        <option value="pay_from_customer">
                                          4. Pay from customer account
                                        </option>
                                        <option value="pay_from_supplier">
                                          5. Pay from supplier account
                                        </option>
                                      </select>
                                      <p className="mt-1 text-sm text-gray-500">
                                        {formData.rentPayer === "owner"
                                          ? "You pay from business bank/cash. Choose payment method below."
                                          : formData.rentPayer === "customer" ||
                                              formData.rentPayer === "supplier"
                                            ? "Written on bill only. No balance changes."
                                            : formData.rentPayer ===
                                                "pay_from_customer"
                                              ? "Written on bill and deducted from customer balance."
                                              : formData.rentPayer ===
                                                  "pay_from_supplier"
                                                ? "Written on bill and deducted from supplier balance."
                                                : formData.rentPayer
                                                  ? `Rent: ${formData.rentPayer}`
                                                  : "Who pays rent"}
                                      </p>
                                    </div>
                                  </div>

                                  {/* Rent Payment Options (only when owner pays) */}
                                  {formData.rentPayer === "owner" && (
                                    <div className="mt-4 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
                                      <h4 className="text-sm font-semibold text-gray-900 mb-3">
                                        🚚 Vehicle Rent Payment (Owner Pays)
                                      </h4>

                                      <div className="mb-4">
                                        <label className="block text-sm font-medium text-gray-700 mb-2">
                                          Rent Payment Type *
                                        </label>
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                          <label className="flex items-center p-3 bg-white border-2 border-gray-300 rounded-lg cursor-pointer hover:border-yellow-500 transition-colors">
                                            <input
                                              type="radio"
                                              name="rentPaymentType"
                                              value="credit"
                                              checked={
                                                formData.rentPaymentType ===
                                                "credit"
                                              }
                                              onChange={(e) =>
                                                setFormData({
                                                  ...formData,
                                                  rentPaymentType:
                                                    e.target.value,
                                                  rentPaymentAccountId: "",
                                                  rentPaymentAmount: "",
                                                })
                                              }
                                              className="rounded-full border-gray-300 text-yellow-600 focus:ring-yellow-500"
                                            />
                                            <div className="ml-3">
                                              <span className="block text-sm font-medium text-gray-900">
                                                Pay Rent Later (Credit)
                                              </span>
                                              <span className="block text-xs text-gray-500">
                                                Record rent and pay later
                                              </span>
                                            </div>
                                          </label>

                                          <label className="flex items-center p-3 bg-white border-2 border-gray-300 rounded-lg cursor-pointer hover:border-yellow-500 transition-colors">
                                            <input
                                              type="radio"
                                              name="rentPaymentType"
                                              value="immediate"
                                              checked={
                                                formData.rentPaymentType ===
                                                "immediate"
                                              }
                                              onChange={(e) =>
                                                setFormData({
                                                  ...formData,
                                                  rentPaymentType:
                                                    e.target.value,
                                                })
                                              }
                                              className="rounded-full border-gray-300 text-yellow-600 focus:ring-yellow-500"
                                            />
                                            <div className="ml-3">
                                              <span className="block text-sm font-medium text-gray-900">
                                                Pay Rent Now
                                              </span>
                                              <span className="block text-xs text-gray-500">
                                                Pay rent immediately from
                                                bank/cash
                                              </span>
                                            </div>
                                          </label>
                                        </div>
                                      </div>

                                      {/* Immediate Rent Payment Fields */}
                                      {formData.rentPaymentType ===
                                        "immediate" && (
                                        <div className="space-y-4 mt-4 p-4 bg-white rounded-lg border border-yellow-200">
                                          <h5 className="text-sm font-semibold text-gray-900 mb-3">
                                            💳 Rent Payment Details
                                          </h5>

                                          <div className="grid grid-cols-1 gap-4">
                                            <div>
                                              <label className="block text-sm font-medium text-gray-700 mb-2">
                                                Pay Rent From Account *
                                              </label>
                                              <select
                                                value={
                                                  formData.rentPaymentAccountId
                                                }
                                                onChange={(e) =>
                                                  setFormData({
                                                    ...formData,
                                                    rentPaymentAccountId:
                                                      e.target.value,
                                                  })
                                                }
                                                required={
                                                  formData.rentPaymentType ===
                                                  "immediate"
                                                }
                                                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-yellow-500 focus:border-transparent"
                                              >
                                                <option value="">
                                                  Select account
                                                </option>
                                                <option value="cash">
                                                  💵 Cash (Balance:{" "}
                                                  {formatCurrency(cashBalance)})
                                                </option>
                                                {bankAccounts.map((account) => (
                                                  <option
                                                    key={account.id}
                                                    value={account.id}
                                                  >
                                                    🏦{" "}
                                                    {account.accountName ||
                                                      account.name}{" "}
                                                    -{" "}
                                                    {formatCurrency(
                                                      account.current_balance ||
                                                        account.currentBalance ||
                                                        0,
                                                    )}
                                                  </option>
                                                ))}
                                              </select>
                                            </div>

                                            <div>
                                              <label className="block text-sm font-medium text-gray-700 mb-2">
                                                Rent Payment Amount *
                                              </label>
                                              <input
                                                type="number"
                                                min="0"
                                                max={totalVehicleRent}
                                                step="1"
                                                value={
                                                  formData.rentPaymentAmount
                                                }
                                                onChange={(e) => {
                                                  const value = e.target.value;
                                                  let cleanValue = value;
                                                  if (value.includes(".")) {
                                                    cleanValue =
                                                      value.split(".")[0];
                                                  }
                                                  const paymentAmount =
                                                    parseFloat(cleanValue) || 0;
                                                  if (
                                                    paymentAmount <=
                                                      totalVehicleRent ||
                                                    cleanValue === ""
                                                  ) {
                                                    setFormData({
                                                      ...formData,
                                                      rentPaymentAmount:
                                                        cleanValue,
                                                    });
                                                  }
                                                }}
                                                placeholder={`Max: ${formatCurrency(totalVehicleRent)}`}
                                                required={
                                                  formData.rentPaymentType ===
                                                  "immediate"
                                                }
                                                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-yellow-500 focus:border-transparent"
                                              />
                                              <p className="mt-1 text-xs text-gray-500">
                                                Total Rent:{" "}
                                                {formatCurrency(
                                                  totalVehicleRent,
                                                )}{" "}
                                                |
                                                <button
                                                  type="button"
                                                  onClick={() => {
                                                    setFormData({
                                                      ...formData,
                                                      rentPaymentAmount:
                                                        totalVehicleRent.toString(),
                                                    });
                                                  }}
                                                  className="ml-1 text-yellow-600 hover:underline"
                                                >
                                                  Pay Full Rent
                                                </button>
                                              </p>
                                            </div>
                                          </div>
                                        </div>
                                      )}
                                    </div>
                                  )}
                                  {formData.rentPayer ===
                                    "pay_from_supplier" && (
                                    <div className="mt-4 p-4 bg-amber-50 border border-amber-200 rounded-lg">
                                      <h4 className="text-sm font-semibold text-gray-900 mb-3">
                                        🚚 Rent: Pay from supplier account
                                      </h4>
                                      <p className="text-sm text-amber-800 mb-3">
                                        Business pays from own bank/cash; rent
                                        payable by supplier → we deduct from
                                        supplier. Partial allowed.
                                      </p>
                                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <div>
                                          <label className="block text-sm font-medium text-gray-700 mb-1">
                                            From (Your Account) *
                                          </label>
                                          <select
                                            value={
                                              formData.rentPaymentAccountId
                                            }
                                            onChange={(e) =>
                                              setFormData({
                                                ...formData,
                                                rentPaymentAccountId:
                                                  e.target.value,
                                              })
                                            }
                                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-amber-500"
                                          >
                                            <option value="">
                                              Select account
                                            </option>
                                            <option value="cash">
                                              💵 Cash (
                                              {formatCurrency(cashBalance)})
                                            </option>
                                            {bankAccounts
                                              .filter(
                                                (a) =>
                                                  (a.account_type ||
                                                    a.accountType) !== "cash",
                                              )
                                              .map((a) => (
                                                <option key={a.id} value={a.id}>
                                                  🏦 {a.accountName || a.name} -{" "}
                                                  {formatCurrency(
                                                    a.current_balance ??
                                                      a.currentBalance ??
                                                      0,
                                                  )}
                                                </option>
                                              ))}
                                          </select>
                                        </div>
                                        <div>
                                          <label className="block text-sm font-medium text-gray-700 mb-1">
                                            Amount (from business) *
                                          </label>
                                          <input
                                            type="number"
                                            min="0"
                                            max={totalVehicleRent}
                                            step="1"
                                            value={formData.rentPaymentAmount}
                                            onChange={(e) => {
                                              const v = e.target.value;
                                              const clean = v.includes(".")
                                                ? v.split(".")[0]
                                                : v;
                                              const amt =
                                                parseFloat(clean) || 0;
                                              if (
                                                amt <= totalVehicleRent ||
                                                clean === ""
                                              )
                                                setFormData({
                                                  ...formData,
                                                  rentPaymentAmount: clean,
                                                });
                                            }}
                                            placeholder={`Max: ${formatCurrency(totalVehicleRent)}`}
                                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-amber-500"
                                          />
                                          <p className="mt-1 text-xs text-gray-500">
                                            Total Rent:{" "}
                                            {formatCurrency(totalVehicleRent)} |{" "}
                                            <button
                                              type="button"
                                              onClick={() =>
                                                setFormData({
                                                  ...formData,
                                                  rentPaymentAmount:
                                                    String(totalVehicleRent),
                                                })
                                              }
                                              className="text-amber-600 hover:underline"
                                            >
                                              Pay full
                                            </button>
                                          </p>
                                        </div>
                                      </div>
                                    </div>
                                  )}
                                </>
                              )
                            );
                          })()}
                      </div>
                    </div>

                    {/* Vehicle Details - Only show when unit is 'kg' */}
                    {formData.unit === "kg" && (
                      <>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div className="relative">
                            <label className="block text-sm font-medium text-gray-700 mb-1">
                              Vehicle Number *
                            </label>
                            <input
                              type="text"
                              required
                              value={formData.vehicleNumber}
                              onChange={(e) => {
                                const value = e.target.value;
                                setFormData({
                                  ...formData,
                                  vehicleNumber: value,
                                });
                                setVehicleSearchTerm(value);
                                setShowVehicleSuggestions(value.length > 0);
                                setSelectedVehicle(null);
                              }}
                              onFocus={() =>
                                setShowVehicleSuggestions(
                                  vehicleSearchTerm.length > 0,
                                )
                              }
                              placeholder="e.g., ABC-123"
                              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                            />
                            {showVehicleSuggestions && (
                              <div className="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-md shadow-lg max-h-60 overflow-auto">
                                {vehicles
                                  .filter(
                                    (vehicle) =>
                                      (vehicle.plateNumber ||
                                        vehicle.plate_number) &&
                                      (
                                        vehicle.plateNumber ||
                                        vehicle.plate_number
                                      )
                                        .toLowerCase()
                                        .includes(
                                          vehicleSearchTerm.toLowerCase(),
                                        ),
                                  )
                                  .slice(0, 5)
                                  .map((vehicle, index) => (
                                    <div
                                      key={index}
                                      onClick={() => {
                                        setFormData({
                                          ...formData,
                                          vehicleNumber:
                                            vehicle.plateNumber ||
                                            vehicle.plate_number,
                                        });
                                        setSelectedVehicle(vehicle);
                                        setShowVehicleSuggestions(false);
                                      }}
                                      className="px-3 py-2 hover:bg-gray-100 cursor-pointer text-sm border-b border-gray-100 last:border-b-0"
                                    >
                                      <div className="font-medium">
                                        {vehicle.plateNumber ||
                                          vehicle.plate_number}
                                      </div>
                                      <div className="text-xs text-gray-500">
                                        Status:{" "}
                                        {(
                                          vehicle.vehicleStatus ||
                                          vehicle.status ||
                                          "active"
                                        )
                                          .replace("_", " ")
                                          .toUpperCase()}
                                      </div>
                                    </div>
                                  ))}
                              </div>
                            )}
                          </div>
                          <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">
                              Rent to Pay
                            </label>
                            <input
                              type="number"
                              step="1"
                              min="0"
                              value={formData.vehicleRent}
                              onChange={(e) => {
                                const value = e.target.value;
                                // Only allow whole numbers (no decimals) for PKR
                                // Remove any decimal part if user tries to enter it
                                let cleanValue = value;
                                if (value.includes(".")) {
                                  cleanValue = value.split(".")[0]; // Take only the integer part
                                }
                                // Prevent negative values
                                if (
                                  parseFloat(cleanValue) >= 0 ||
                                  cleanValue === ""
                                ) {
                                  setFormData({
                                    ...formData,
                                    vehicleRent: cleanValue,
                                  });
                                }
                              }}
                              onKeyDown={(e) => {
                                // Prevent negative sign, decimal point, and 'e' or 'E' (scientific notation)
                                if (
                                  e.key === "-" ||
                                  e.key === "." ||
                                  e.key === "e" ||
                                  e.key === "E"
                                ) {
                                  e.preventDefault();
                                }
                              }}
                              placeholder="Enter rent amount (whole number)"
                              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                            />
                          </div>
                        </div>

                        {/* Vehicle Rent Payment Information */}
                        <div className="grid grid-cols-1 md:grid-cols-1 gap-4 mt-4">
                          <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">
                              Who Will Pay the Rent?
                            </label>
                            <select
                              value={formData.rentPayer}
                              onChange={(e) => {
                                const newRentPayer = e.target.value;
                                setFormData({
                                  ...formData,
                                  rentPayer: newRentPayer,
                                  rentPaymentType:
                                    newRentPayer === "owner" ? "credit" : "",
                                  rentPaymentAccountId: "",
                                  rentPaymentAmount: "",
                                });
                              }}
                              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                            >
                              <option value="">Select who pays rent</option>
                              <option value="owner">1. You</option>
                              <option value="customer">2. Customer</option>
                              <option value="supplier">3. Supplier</option>
                              <option value="pay_from_customer">
                                4. Pay from customer account
                              </option>
                              <option value="pay_from_supplier">
                                5. Pay from supplier account
                              </option>
                            </select>
                            <p className="mt-1 text-sm text-gray-500">
                              {formData.rentPayer === "owner"
                                ? "You pay from business bank/cash. Choose payment method below."
                                : formData.rentPayer === "customer" ||
                                    formData.rentPayer === "supplier"
                                  ? "Written on bill only. No balance changes."
                                  : formData.rentPayer === "pay_from_customer"
                                    ? "Business pays from own account; rent payable by customer → add to customer balance (sale context)."
                                    : formData.rentPayer === "pay_from_supplier"
                                      ? "Business pays from own account; rent payable by supplier → deduct from supplier. Select account and amount below (partial allowed)."
                                      : formData.rentPayer
                                        ? `Rent: ${formData.rentPayer}`
                                        : "Who pays rent"}
                            </p>
                          </div>
                        </div>

                        {/* Rent Payment Options (only when owner pays) */}
                        {formData.rentPayer === "owner" &&
                          formData.vehicleRent &&
                          parseFloat(formData.vehicleRent) > 0 && (
                            <div className="mt-4 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
                              <h4 className="text-sm font-semibold text-gray-900 mb-3">
                                🚚 Vehicle Rent Payment (Owner Pays)
                              </h4>

                              <div className="mb-4">
                                <label className="block text-sm font-medium text-gray-700 mb-2">
                                  Rent Payment Type *
                                </label>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                  <label className="flex items-center p-3 bg-white border-2 border-gray-300 rounded-lg cursor-pointer hover:border-yellow-500 transition-colors">
                                    <input
                                      type="radio"
                                      name="rentPaymentType"
                                      value="credit"
                                      checked={
                                        formData.rentPaymentType === "credit"
                                      }
                                      onChange={(e) =>
                                        setFormData({
                                          ...formData,
                                          rentPaymentType: e.target.value,
                                          rentPaymentAccountId: "",
                                          rentPaymentAmount: "",
                                        })
                                      }
                                      className="rounded-full border-gray-300 text-yellow-600 focus:ring-yellow-500"
                                    />
                                    <div className="ml-3">
                                      <span className="block text-sm font-medium text-gray-900">
                                        Pay Rent Later (Credit)
                                      </span>
                                      <span className="block text-xs text-gray-500">
                                        Record rent and pay later
                                      </span>
                                    </div>
                                  </label>

                                  <label className="flex items-center p-3 bg-white border-2 border-gray-300 rounded-lg cursor-pointer hover:border-yellow-500 transition-colors">
                                    <input
                                      type="radio"
                                      name="rentPaymentType"
                                      value="immediate"
                                      checked={
                                        formData.rentPaymentType === "immediate"
                                      }
                                      onChange={(e) =>
                                        setFormData({
                                          ...formData,
                                          rentPaymentType: e.target.value,
                                        })
                                      }
                                      className="rounded-full border-gray-300 text-yellow-600 focus:ring-yellow-500"
                                    />
                                    <div className="ml-3">
                                      <span className="block text-sm font-medium text-gray-900">
                                        Pay Rent Now
                                      </span>
                                      <span className="block text-xs text-gray-500">
                                        Pay rent immediately from bank/cash
                                      </span>
                                    </div>
                                  </label>
                                </div>
                              </div>

                              {/* Immediate Rent Payment Fields */}
                              {formData.rentPaymentType === "immediate" && (
                                <div className="space-y-4 mt-4 p-4 bg-white rounded-lg border border-yellow-200">
                                  <h5 className="text-sm font-semibold text-gray-900 mb-3">
                                    💳 Rent Payment Details
                                  </h5>

                                  <div className="grid grid-cols-1 md:grid-cols-1 gap-4 mt-4">
                                    <div className="w-full">
                                      <label className="block text-sm font-medium text-gray-700 mb-2">
                                        Pay Rent From Account *
                                      </label>
                                      <select
                                        value={formData.rentPaymentAccountId}
                                        onChange={(e) =>
                                          setFormData({
                                            ...formData,
                                            rentPaymentAccountId:
                                              e.target.value,
                                          })
                                        }
                                        required={
                                          formData.rentPaymentType ===
                                          "immediate"
                                        }
                                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-yellow-500 focus:border-transparent"
                                      >
                                        <option value="">Select account</option>
                                        <option value="cash">
                                          💵 Cash (Balance:{" "}
                                          {formatCurrency(cashBalance)})
                                        </option>
                                        {bankAccounts.map((account) => (
                                          <option
                                            key={account.id}
                                            value={account.id}
                                          >
                                            🏦{" "}
                                            {account.accountName ||
                                              account.name}{" "}
                                            -{" "}
                                            {formatCurrency(
                                              account.current_balance ||
                                                account.currentBalance ||
                                                0,
                                            )}
                                          </option>
                                        ))}
                                      </select>
                                    </div>

                                    <div className="w-full">
                                      <label className="block text-sm font-medium text-gray-700 mb-2">
                                        Rent Payment Amount *
                                      </label>
                                      <input
                                        type="number"
                                        min="0"
                                        max={formData.vehicleRent}
                                        step="1"
                                        value={formData.rentPaymentAmount}
                                        onChange={(e) => {
                                          const value = e.target.value;
                                          let cleanValue = value;
                                          if (value.includes(".")) {
                                            cleanValue = value.split(".")[0];
                                          }
                                          const rentAmount =
                                            parseFloat(formData.vehicleRent) ||
                                            0;
                                          const paymentAmount =
                                            parseFloat(cleanValue) || 0;
                                          if (
                                            paymentAmount <= rentAmount ||
                                            cleanValue === ""
                                          ) {
                                            setFormData({
                                              ...formData,
                                              rentPaymentAmount: cleanValue,
                                            });
                                          }
                                        }}
                                        placeholder={`Max: ${formatCurrency(formData.vehicleRent || 0)}`}
                                        required={
                                          formData.rentPaymentType ===
                                          "immediate"
                                        }
                                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-yellow-500 focus:border-transparent"
                                      />
                                      <p className="mt-1 text-xs text-gray-500">
                                        Rent Amount:{" "}
                                        {formatCurrency(
                                          formData.vehicleRent || 0,
                                        )}{" "}
                                        |{" "}
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setFormData({
                                              ...formData,
                                              rentPaymentAmount:
                                                formData.vehicleRent || "",
                                            });
                                          }}
                                          className="ml-1 text-yellow-600 hover:underline"
                                        >
                                          Pay Full Rent
                                        </button>
                                      </p>
                                    </div>
                                  </div>
                                </div>
                              )}
                            </div>
                          )}
                        {formData.rentPayer === "pay_from_supplier" &&
                          formData.vehicleRent &&
                          parseFloat(formData.vehicleRent) > 0 && (
                            <div className="mt-4 p-4 bg-amber-50 border border-amber-200 rounded-lg">
                              <h4 className="text-sm font-semibold text-gray-900 mb-3">
                                🚚 Rent: Pay from supplier account
                              </h4>
                              <p className="text-sm text-amber-800 mb-3">
                                Business pays from own bank/cash; rent payable
                                by supplier → we deduct from supplier. Partial
                                allowed.
                              </p>
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                  <label className="block text-sm font-medium text-gray-700 mb-1">
                                    From (Your Account) *
                                  </label>
                                  <select
                                    value={formData.rentPaymentAccountId}
                                    onChange={(e) =>
                                      setFormData({
                                        ...formData,
                                        rentPaymentAccountId: e.target.value,
                                      })
                                    }
                                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-amber-500"
                                  >
                                    <option value="">Select account</option>
                                    <option value="cash">
                                      💵 Cash ({formatCurrency(cashBalance)})
                                    </option>
                                    {bankAccounts
                                      .filter(
                                        (a) =>
                                          (a.account_type || a.accountType) !==
                                          "cash",
                                      )
                                      .map((a) => (
                                        <option key={a.id} value={a.id}>
                                          🏦 {a.accountName || a.name} -{" "}
                                          {formatCurrency(
                                            a.current_balance ??
                                              a.currentBalance ??
                                              0,
                                          )}
                                        </option>
                                      ))}
                                  </select>
                                </div>
                                <div>
                                  <label className="block text-sm font-medium text-gray-700 mb-1">
                                    Amount (from business) *
                                  </label>
                                  <input
                                    type="number"
                                    min="0"
                                    max={formData.vehicleRent}
                                    step="1"
                                    value={formData.rentPaymentAmount}
                                    onChange={(e) => {
                                      const v = e.target.value;
                                      const clean = v.includes(".")
                                        ? v.split(".")[0]
                                        : v;
                                      const amt =
                                        parseFloat(formData.vehicleRent) || 0;
                                      const pay = parseFloat(clean) || 0;
                                      if (pay <= amt || clean === "")
                                        setFormData({
                                          ...formData,
                                          rentPaymentAmount: clean,
                                        });
                                    }}
                                    placeholder={`Max: ${formatCurrency(formData.vehicleRent || 0)}`}
                                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-amber-500"
                                  />
                                  <p className="mt-1 text-xs text-gray-500">
                                    Total Rent:{" "}
                                    {formatCurrency(formData.vehicleRent || 0)}{" "}
                                    |{" "}
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setFormData({
                                          ...formData,
                                          rentPaymentAmount:
                                            formData.vehicleRent || "",
                                        })
                                      }
                                      className="text-amber-600 hover:underline"
                                    >
                                      Pay full
                                    </button>
                                  </p>
                                </div>
                              </div>
                            </div>
                          )}
                      </>
                    )}
                  </div>

                  {/* Purchase Summary */}
                  <div className="border-t pt-4">
                    <h4 className="text-md font-medium text-gray-900 mb-3">
                      Purchase Summary
                    </h4>
                    <div className="bg-gray-50 p-4 rounded-lg">
                      {formData.weight && formData.unitPrice ? (
                        <div className="space-y-4">
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            {/* Left side - Calculations */}
                            <div className="space-y-3">
                              <div className="flex justify-between">
                                <span className="text-gray-600">
                                  {formData.unit === "truck"
                                    ? "Number of Trucks:"
                                    : "Weight:"}
                                </span>
                                <span className="font-medium">
                                  {formData.weight}{" "}
                                  {formData.unit === "truck"
                                    ? "truck(s)"
                                    : "kg"}
                                </span>
                              </div>
                              {formData.unit === "truck" &&
                                formData.trucks &&
                                formData.trucks.length > 0 && (
                                  <>
                                    {formData.trucks
                                      .filter((truck) => truck && truck.weight)
                                      .map((truck, index) => (
                                        <div
                                          key={`truck-weight-${index}-${truck.vehicleNumber || index}`}
                                          className="space-y-1"
                                        >
                                          <div className="flex justify-between">
                                            <span className="text-gray-600">
                                              Truck {index + 1} Weight:
                                            </span>
                                            <span className="font-medium">
                                              {truck.weight} kg
                                            </span>
                                          </div>
                                          {truck.vehicleNumber && (
                                            <div className="flex justify-between text-sm">
                                              <span className="text-gray-500">
                                                Vehicle:
                                              </span>
                                              <span className="font-medium">
                                                {truck.vehicleNumber}
                                              </span>
                                            </div>
                                          )}
                                          {truck.vehicleRent && (
                                            <div className="flex justify-between text-sm">
                                              <span className="text-gray-500">
                                                Rent:
                                              </span>
                                              <span className="font-medium">
                                                {formatCurrency(
                                                  parseFloat(
                                                    truck.vehicleRent || 0,
                                                  ),
                                                )}
                                              </span>
                                            </div>
                                          )}
                                        </div>
                                      ))}
                                    <div className="flex justify-between border-t pt-2 mt-2">
                                      <span className="text-gray-600">
                                        Total Weight:
                                      </span>
                                      <span className="font-medium">
                                        {(formData.trucks || []).reduce(
                                          (sum, truck) =>
                                            sum +
                                            (parseFloat(truck.weight) || 0),
                                          0,
                                        )}{" "}
                                        kg
                                      </span>
                                    </div>
                                    <div className="flex justify-between">
                                      <span className="text-gray-600">
                                        Total Rent:
                                      </span>
                                      <span className="font-medium">
                                        {formatCurrency(
                                          (formData.trucks || []).reduce(
                                            (sum, truck) =>
                                              sum +
                                              (parseFloat(truck.vehicleRent) ||
                                                0),
                                            0,
                                          ),
                                        )}
                                      </span>
                                    </div>
                                  </>
                                )}
                              <div className="flex justify-between">
                                <span className="text-gray-600">
                                  Unit Price:
                                </span>
                                <span className="font-medium">
                                  {formatCurrency(formData.unitPrice)}/kg
                                </span>
                              </div>
                              {formData.unit === "truck" &&
                                formData.trucks &&
                                formData.trucks.length > 0 && (
                                  <>
                                    {formData.trucks
                                      .filter((truck) => truck && truck.weight)
                                      .map((truck, index) => (
                                        <div
                                          key={`truck-total-${index}-${truck.vehicleNumber || index}`}
                                          className="space-y-1"
                                        >
                                          <div className="flex justify-between">
                                            <span className="text-gray-600">
                                              Truck {index + 1} Total:
                                            </span>
                                            <span className="font-medium">
                                              {formatCurrency(
                                                parseFloat(
                                                  formData.unitPrice || 0,
                                                ) *
                                                  parseFloat(truck.weight || 0),
                                              )}
                                            </span>
                                          </div>
                                          {truck.vehicleNumber && (
                                            <div className="flex justify-between text-sm text-gray-500">
                                              <span>Vehicle:</span>
                                              <span>{truck.vehicleNumber}</span>
                                            </div>
                                          )}
                                          {truck.vehicleRent && (
                                            <div className="flex justify-between text-sm text-gray-500">
                                              <span>Rent:</span>
                                              <span>
                                                {formatCurrency(
                                                  parseFloat(
                                                    truck.vehicleRent || 0,
                                                  ),
                                                )}
                                              </span>
                                            </div>
                                          )}
                                        </div>
                                      ))}
                                  </>
                                )}
                              <div className="flex justify-between">
                                <span className="text-gray-600">
                                  Items Total:
                                </span>
                                <span className="font-medium">
                                  {formatCurrency(
                                    formData.unit === "truck" &&
                                      formData.trucks &&
                                      formData.trucks.length > 0
                                      ? Math.round(
                                          (formData.trucks || []).reduce(
                                            (sum, truck) =>
                                              sum +
                                              (parseFloat(truck.weight) || 0),
                                            0,
                                          ) *
                                            parseFloat(formData.unitPrice || 0),
                                        )
                                      : parseFloat(formData.weight || 0) *
                                          parseFloat(formData.unitPrice || 0),
                                  )}
                                </span>
                              </div>
                              <div className="flex justify-between">
                                <span className="text-gray-600">
                                  Vehicle Rent:
                                </span>
                                <span className="font-medium">
                                  {formatCurrency(
                                    formData.unit === "truck" &&
                                      formData.trucks &&
                                      formData.trucks.length > 0
                                      ? (formData.trucks || []).reduce(
                                          (sum, truck) =>
                                            sum +
                                            (parseFloat(truck.vehicleRent) ||
                                              0),
                                          0,
                                        )
                                      : parseFloat(formData.vehicleRent) || 0,
                                  )}
                                </span>
                              </div>
                              <div className="border-t pt-2">
                                <div className="flex justify-between text-lg font-bold text-blue-600">
                                  <span>Total Amount:</span>
                                  <span className="flex items-center">
                                    {formatCurrency(formData.totalAmount || 0)}
                                    <span className="ml-2 text-xs text-green-600 bg-green-100 px-2 py-1 rounded">
                                      Auto-calculated
                                    </span>
                                  </span>
                                </div>
                              </div>
                            </div>

                            {/* Right side - Supplier Account */}
                            {formData.supplierId && (
                              <div className="space-y-3">
                                <h5 className="font-medium text-gray-900">
                                  Supplier Account
                                </h5>
                                {(() => {
                                  const supplierAccount = supplierAccounts.find(
                                    (acc) =>
                                      acc.supplierId == formData.supplierId,
                                  );
                                  const supplier = suppliers.find(
                                    (s) => s.id == formData.supplierId,
                                  );

                                  if (supplierAccount && supplier) {
                                    const currentBalance =
                                      supplierAccount.currentBalance || 0;

                                    // Calculate itemsTotal correctly (same logic as Items Total above)
                                    const itemsTotal = Math.round(
                                      formData.unit === "truck" &&
                                        formData.trucks &&
                                        formData.trucks.length > 0
                                        ? (formData.trucks || []).reduce(
                                            (sum, truck) =>
                                              sum +
                                              (parseFloat(truck.weight) || 0),
                                            0,
                                          ) *
                                            parseFloat(formData.unitPrice || 0)
                                        : parseFloat(formData.weight || 0) *
                                            parseFloat(formData.unitPrice || 0),
                                    );

                                    const totalVehicleRent =
                                      formData.unit === "truck" &&
                                      formData.trucks &&
                                      formData.trucks.length > 0
                                        ? (formData.trucks || []).reduce(
                                            (sum, truck) =>
                                              sum +
                                              (parseFloat(truck.vehicleRent) ||
                                                0),
                                            0,
                                          )
                                        : parseFloat(formData.vehicleRent) || 0;
                                    const rentDeduct =
                                      formData.rentPayer ===
                                        "pay_from_supplier" &&
                                      totalVehicleRent > 0
                                        ? parseFloat(
                                            formData.rentPaymentAmount,
                                          ) || 0
                                        : 0;

                                    // Items add to supplier balance (we owe more). Pay-from-supplier rent subtracts (we owe less).
                                    const totalAmountToAdd =
                                      itemsTotal - rentDeduct;
                                    const newBalance =
                                      BalanceHelper.addPurchase(
                                        currentBalance,
                                        totalAmountToAdd,
                                      );

                                    // Use BalanceHelper for balance type and color
                                    const currentBalanceType =
                                      BalanceHelper.getBalanceType(
                                        "supplier",
                                        currentBalance,
                                      );
                                    const currentBalanceColor = `text-${BalanceHelper.getBalanceColor("supplier", currentBalance)}-600`;
                                    const newBalanceType =
                                      BalanceHelper.getBalanceType(
                                        "supplier",
                                        newBalance,
                                      );
                                    const newBalanceColor = `text-${BalanceHelper.getBalanceColor("supplier", newBalance)}-600`;

                                    return (
                                      <>
                                        <div className="flex justify-between">
                                          <span className="text-gray-600">
                                            Current Balance:
                                          </span>
                                          <span
                                            className={`font-medium ${currentBalanceColor}`}
                                          >
                                            {formatCurrency(
                                              Math.abs(currentBalance),
                                            )}{" "}
                                            ({currentBalanceType})
                                          </span>
                                        </div>
                                        <div className="flex justify-between">
                                          <span className="text-gray-600">
                                            Items Amount:
                                          </span>
                                          <span className="font-medium text-blue-600">
                                            +{formatCurrency(itemsTotal)}
                                          </span>
                                        </div>
                                        {rentDeduct > 0 && (
                                          <div className="flex justify-between">
                                            <span className="text-gray-600">
                                              Rent (from supplier account):
                                            </span>
                                            <span className="font-medium text-green-600">
                                              -{formatCurrency(rentDeduct)}
                                            </span>
                                          </div>
                                        )}
                                        {totalVehicleRent > 0 &&
                                          rentDeduct === 0 && (
                                            <div className="flex justify-between text-xs text-gray-500 italic">
                                              <span>Vehicle Rent:</span>
                                              <span>
                                                {formData.rentPayer === "owner"
                                                  ? "You pay"
                                                  : formData.rentPayer ===
                                                        "customer" ||
                                                      formData.rentPayer ===
                                                        "supplier"
                                                    ? "Written on bill only"
                                                    : formData.rentPayer ===
                                                        "pay_from_customer"
                                                      ? "From customer account"
                                                      : formData.rentPayer
                                                        ? `Rent: ${formData.rentPayer}`
                                                        : "Not assigned"}
                                              </span>
                                            </div>
                                          )}
                                        <div className="border-t pt-2">
                                          <div className="flex justify-between text-lg font-bold">
                                            <span>New Balance:</span>
                                            <span
                                              className={`${newBalanceColor}`}
                                            >
                                              {formatCurrency(
                                                Math.abs(newBalance),
                                              )}{" "}
                                              ({newBalanceType})
                                            </span>
                                          </div>
                                          <div className="text-xs text-gray-500 mt-1">
                                            {newBalanceType === "Payable"
                                              ? "Amount payable to supplier"
                                              : newBalanceType === "Receivable"
                                                ? "Amount receivable from supplier"
                                                : "Balance settled"}
                                          </div>
                                        </div>
                                      </>
                                    );
                                  }
                                  return null;
                                })()}
                              </div>
                            )}
                          </div>
                        </div>
                      ) : (
                        <div className="text-center py-4 text-gray-500">
                          <p>Enter weight and unit price to see calculations</p>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Payment Options Section - FIRST */}
                  <div className="bg-gradient-to-br from-purple-50 to-pink-50 border border-purple-200 rounded-lg p-6">
                    <div className="flex items-center mb-4">
                      <div className="w-8 h-8 bg-purple-600 rounded-full flex items-center justify-center mr-3">
                        <svg
                          className="w-5 h-5 text-white"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z"
                          />
                        </svg>
                      </div>
                      <div>
                        <h3 className="text-lg font-semibold text-gray-900">
                          Items Payment Options
                        </h3>
                        <p className="text-sm text-gray-600">
                          Choose how you want to handle payment for items
                          (separate from rent)
                        </p>
                      </div>
                    </div>

                    {/* Payment Type Selection */}
                    <div className="mb-4">
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Payment Type *
                      </label>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <label className="flex items-center p-4 bg-white border-2 border-gray-300 rounded-lg cursor-pointer hover:border-purple-500 transition-colors">
                          <input
                            type="radio"
                            name="paymentType"
                            value="credit"
                            checked={formData.paymentType === "credit"}
                            onChange={(e) =>
                              setFormData({
                                ...formData,
                                paymentType: e.target.value,
                                paymentAccountId: "",
                                paymentAmount: "",
                              })
                            }
                            className="rounded-full border-gray-300 text-purple-600 focus:ring-purple-500"
                          />
                          <div className="ml-3">
                            <span className="block text-sm font-medium text-gray-900">
                              Pay Later (Credit)
                            </span>
                            <span className="block text-xs text-gray-500">
                              Record purchase and pay supplier later
                            </span>
                          </div>
                        </label>

                        <label className="flex items-center p-4 bg-white border-2 border-gray-300 rounded-lg cursor-pointer hover:border-purple-500 transition-colors">
                          <input
                            type="radio"
                            name="paymentType"
                            value="immediate"
                            checked={formData.paymentType === "immediate"}
                            onChange={(e) =>
                              setFormData({
                                ...formData,
                                paymentType: e.target.value,
                              })
                            }
                            className="rounded-full border-gray-300 text-purple-600 focus:ring-purple-500"
                          />
                          <div className="ml-3">
                            <span className="block text-sm font-medium text-gray-900">
                              Pay Now
                            </span>
                            <span className="block text-xs text-gray-500">
                              Pay immediately from bank/cash
                            </span>
                          </div>
                        </label>
                      </div>
                    </div>

                    {/* Immediate Payment Fields */}
                    {formData.paymentType === "immediate" && (
                      <div className="space-y-4 mt-4 p-4 bg-white rounded-lg border border-purple-200">
                        <h4 className="text-sm font-semibold text-gray-900 mb-3">
                          💳 Immediate Payment Details
                        </h4>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                              Pay From Account *
                            </label>
                            <select
                              value={formData.paymentAccountId}
                              onChange={(e) =>
                                setFormData({
                                  ...formData,
                                  paymentAccountId: e.target.value,
                                })
                              }
                              required={formData.paymentType === "immediate"}
                              className={`w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-purple-500 focus:border-transparent ${
                                formErrors.paymentAccountId
                                  ? "border-red-500"
                                  : "border-gray-300"
                              }`}
                            >
                              <option value="">Select Payment Account</option>
                              <option value="cash">
                                💵 Cash (Balance: {formatCurrency(cashBalance)})
                              </option>
                              {bankAccounts.map((acc) => (
                                <option key={acc.id} value={acc.id}>
                                  🏦{" "}
                                  {acc.name ||
                                    acc.accountName ||
                                    "Bank Account"}{" "}
                                  {acc.bankName ? `- ${acc.bankName}` : ""}{" "}
                                  (Balance:{" "}
                                  {formatCurrency(
                                    acc.current_balance ||
                                      acc.currentBalance ||
                                      0,
                                  )}
                                  )
                                </option>
                              ))}
                            </select>
                            {formErrors.paymentAccountId && (
                              <p className="mt-1 text-sm text-red-600">
                                {formErrors.paymentAccountId}
                              </p>
                            )}
                          </div>

                          <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                              Payment Amount *
                            </label>
                            <input
                              type="number"
                              step="1"
                              value={formData.paymentAmount}
                              onChange={(e) =>
                                setFormData({
                                  ...formData,
                                  paymentAmount: e.target.value,
                                })
                              }
                              placeholder="Enter amount to pay now"
                              max={(() => {
                                // Items total only (excluding vehicle rent)
                                if (
                                  formData.unit === "truck" &&
                                  formData.trucks &&
                                  formData.trucks.length > 0
                                ) {
                                  return Math.round(
                                    (formData.trucks || []).reduce(
                                      (sum, truck) =>
                                        sum + (parseFloat(truck.weight) || 0),
                                      0,
                                    ) * parseFloat(formData.unitPrice || 0),
                                  );
                                }
                                return (
                                  parseFloat(formData.weight || 0) *
                                  parseFloat(formData.unitPrice || 0)
                                );
                              })()}
                              required={formData.paymentType === "immediate"}
                              className={`w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-purple-500 focus:border-transparent ${
                                formErrors.paymentAmount
                                  ? "border-red-500"
                                  : "border-gray-300"
                              }`}
                            />
                            <p className="mt-1 text-sm text-gray-500">
                              Items Total:{" "}
                              {formatCurrency(
                                formData.unit === "truck" &&
                                  formData.trucks &&
                                  formData.trucks.length > 0
                                  ? Math.round(
                                      (formData.trucks || []).reduce(
                                        (sum, truck) =>
                                          sum + (parseFloat(truck.weight) || 0),
                                        0,
                                      ) * parseFloat(formData.unitPrice || 0),
                                    )
                                  : parseFloat(formData.weight || 0) *
                                      parseFloat(formData.unitPrice || 0),
                              )}{" "}
                              |
                              <button
                                type="button"
                                onClick={() => {
                                  const itemsTotal =
                                    formData.unit === "truck" &&
                                    formData.trucks &&
                                    formData.trucks.length > 0
                                      ? Math.round(
                                          (formData.trucks || []).reduce(
                                            (sum, truck) =>
                                              sum +
                                              (parseFloat(truck.weight) || 0),
                                            0,
                                          ) *
                                            parseFloat(formData.unitPrice || 0),
                                        )
                                      : parseFloat(formData.weight || 0) *
                                        parseFloat(formData.unitPrice || 0);
                                  setFormData({
                                    ...formData,
                                    paymentAmount: itemsTotal,
                                  });
                                }}
                                className="ml-1 text-purple-600 hover:underline"
                              >
                                Pay Full Items Amount
                              </button>
                            </p>
                            {formErrors.paymentAmount && (
                              <p className="mt-1 text-sm text-red-600">
                                {formErrors.paymentAmount}
                              </p>
                            )}
                          </div>
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-2">
                            Payment Notes
                          </label>
                          <textarea
                            value={formData.paymentNotes}
                            onChange={(e) =>
                              setFormData({
                                ...formData,
                                paymentNotes: e.target.value,
                              })
                            }
                            rows={2}
                            placeholder="Add payment notes (optional)"
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                          />
                        </div>

                        {/* Payment Validation Info */}
                        {formData.paymentAccountId &&
                          formData.paymentAmount && (
                            <div className="p-3 bg-blue-50 border border-blue-200 rounded-md">
                              <div className="text-sm text-blue-800">
                                {(() => {
                                  const paymentAmount =
                                    parseFloat(formData.paymentAmount) || 0;
                                  const availableBalance =
                                    formData.paymentAccountId === "cash"
                                      ? cashBalance
                                      : bankAccounts.find(
                                          (acc) =>
                                            acc.id == formData.paymentAccountId,
                                        )?.current_balance ||
                                        bankAccounts.find(
                                          (acc) =>
                                            acc.id == formData.paymentAccountId,
                                        )?.currentBalance ||
                                        0;

                                  if (paymentAmount > availableBalance) {
                                    return (
                                      <div className="flex items-start">
                                        <span className="text-red-600 mr-2">
                                          ❌
                                        </span>
                                        <div>
                                          <strong className="text-red-600">
                                            Insufficient Balance!
                                          </strong>
                                          <div className="mt-1">
                                            Available:{" "}
                                            {formatCurrency(availableBalance)}
                                          </div>
                                          <div>
                                            Required:{" "}
                                            {formatCurrency(paymentAmount)}
                                          </div>
                                          <div>
                                            Shortfall:{" "}
                                            {formatCurrency(
                                              paymentAmount - availableBalance,
                                            )}
                                          </div>
                                        </div>
                                      </div>
                                    );
                                  } else {
                                    const remaining =
                                      availableBalance - paymentAmount;
                                    return (
                                      <div className="flex items-start">
                                        <span className="text-green-600 mr-2">
                                          ✅
                                        </span>
                                        <div>
                                          <strong className="text-green-600">
                                            Payment Valid
                                          </strong>
                                          <div className="mt-1">
                                            Available:{" "}
                                            {formatCurrency(availableBalance)}
                                          </div>
                                          <div>
                                            Paying:{" "}
                                            {formatCurrency(paymentAmount)}
                                          </div>
                                          <div>
                                            Remaining:{" "}
                                            {formatCurrency(remaining)}
                                          </div>
                                        </div>
                                      </div>
                                    );
                                  }
                                })()}
                              </div>
                            </div>
                          )}
                      </div>
                    )}

                    {/* Info Message */}
                    <div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded-md">
                      <div className="text-sm text-blue-800">
                        <strong>ℹ️ Payment Information:</strong>
                        <ul className="mt-2 list-disc list-inside space-y-1">
                          <li>
                            <strong>Pay Later:</strong> Purchase will be
                            recorded as payable. You can pay the supplier later.
                          </li>
                          <li>
                            <strong>Pay Now:</strong> Payment will be deducted
                            from selected account immediately. Balance
                            validation applies.
                          </li>
                        </ul>
                      </div>
                    </div>
                  </div>

                  {/* Form Actions */}
                  <div className="flex justify-end space-x-3 border-t pt-4">
                    <button
                      type="button"
                      onClick={() => {
                        setShowForm(false);
                        setEditingPurchase(null);
                        setFormData({
                          supplierId: "",
                          supplierName: "",
                          date: new Date().toISOString().split("T")[0],
                          itemName: "",
                          weight: "",
                          unitPrice: "",
                          vehicleNumber: "",
                          vehicleRent: "",
                          totalAmount: "",
                          autoRegisterVehicle: false,
                          isNewItem: false,
                          selectedItemId: "",
                          itemSearchTerm: "",
                          paymentType: "credit",
                          paymentAccountId: "",
                          paymentAmount: "",
                          paymentNotes: "",
                        });
                      }}
                      className="px-6 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors font-medium"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className={`px-6 py-2 rounded-lg transition-colors font-medium ${
                        isSubmitting
                          ? "bg-gray-400 text-gray-200 cursor-not-allowed"
                          : "bg-blue-600 text-white hover:bg-blue-700"
                      }`}
                    >
                      {isSubmitting
                        ? editingPurchase
                          ? "Updating..."
                          : "Creating..."
                        : editingPurchase
                          ? "Update Purchase"
                          : "Create Purchase"}
                    </button>
                  </div>
                </form>
              </div>

              {/* Footer */}
              <div className="bg-gray-50 px-6 py-4 rounded-b-xl border-t w-full">
                <div className="flex items-center justify-between text-sm text-gray-600">
                  <div className="flex items-center space-x-4">
                    <span>
                      💡 Tip: Use Smart Search to find existing items quickly
                    </span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <span className="w-2 h-2 bg-green-500 rounded-full"></span>
                    <span>Auto Stock Updates Enabled</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
};

export default withConfirmDialog(Purchases);
