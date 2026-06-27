import React, { useState, useEffect } from "react";
import { formatCurrency } from "../../utils/currency";
import withConfirmDialog from "../../components/withConfirmDialog";
import Pagination from "../../components/Pagination";
import SearchFilters from "../../components/SearchFilters";
import TableActions from "../../components/TableActions";
import { exportToCSV, printData } from "../../components/ActionButtons";
import AccountDetailView from "../../components/AccountDetailView";
import BalanceHelper from "../../utils/balanceHelper";
import {
  BuildingOfficeIcon,
  PlusIcon,
  PencilIcon,
  TrashIcon,
  EyeIcon,
} from "@heroicons/react/24/outline";

const Suppliers = ({ confirmDialog }) => {
  const [suppliers, setSuppliers] = useState([]);
  const [payablesReceivables, setPayablesReceivables] = useState({
    payables: [],
    receivables: [],
  });
  const [purchases, setPurchases] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState(null);
  const [showStatement, setShowStatement] = useState(false);
  const [selectedSupplierForStatement, setSelectedSupplierForStatement] =
    useState(null);

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(25);
  const [selectedItems, setSelectedItems] = useState([]);

  // Advanced filters state
  const [filters, setFilters] = useState({
    type: "",
    balanceType: "",
    status: "",
    dateRange: { from: "", to: "" },
    balanceRange: { min: "", max: "" },
  });

  const [formData, setFormData] = useState({
    name: "",
    phone: "",
    address: "",
    type: "payable",
    openingBalance: "",
    balanceType: "nil",
    openingBalanceDate: "",
    notes: "",
  });

  // Form validation state
  const [formErrors, setFormErrors] = useState({});

  useEffect(() => {
    loadData();
  }, []);

  // Clear opening balance and date when balance type is set to 'nil'
  useEffect(() => {
    if (formData.balanceType === "nil") {
      setFormData((prev) => ({
        ...prev,
        openingBalance: "",
        openingBalanceDate: "",
      }));
    }
  }, [formData.balanceType]);

  // Reset pagination when search term or filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, filters]);

  const loadData = async () => {
    try {
      setLoading(true);

      let suppliersData = [];
      let payablesReceivablesData = { payables: [], receivables: [] };
      let purchasesData = [];
      let transactionsData = [];

      try {
        suppliersData = (await window.electronAPI?.getSuppliers()) || [];
        if (suppliersData.length > 0) {
        }
      } catch (error) {
        console.error("Error loading suppliers:", error);
      }

      try {
        payablesReceivablesData =
          (await window.electronAPI?.getPayablesReceivables?.()) || {
            payables: [],
            receivables: [],
          };
      } catch (error) {
        console.error("Error loading payables/receivables:", error);
      }

      try {
        purchasesData = (await window.electronAPI?.getPurchases?.()) || [];
      } catch (error) {
        console.error("Error loading purchases:", error);
      }

      try {
        transactionsData =
          (await window.electronAPI?.getTransactions?.()) || [];
      } catch (error) {
        console.error("Error loading transactions:", error);
      }

      setSuppliers(Array.isArray(suppliersData) ? suppliersData : []);
      setPayablesReceivables(payablesReceivablesData);
      setPurchases(purchasesData);
      setTransactions(transactionsData);
    } catch (error) {
      console.error("Error loading suppliers:", error);
    } finally {
      setLoading(false);
    }
  };

  // Check if supplier has any transactions (purchases or payments)
  const hasTransactions = (supplierId) => {
    // Check for purchases
    const hasPurchases = purchases.some(
      (purchase) =>
        purchase.supplierId === supplierId ||
        purchase.supplier_id === supplierId,
    );

    // Check for transactions (payments/receipts)
    const hasTrans = transactions.some(
      (txn) =>
        (txn.from_account_type === "supplier" &&
          (txn.from_account_id === supplierId ||
            txn.from_account_id == supplierId)) ||
        (txn.to_account_type === "supplier" &&
          (txn.to_account_id === supplierId ||
            txn.to_account_id == supplierId)),
    );

    // Check for payables/receivables (excluding opening balance entries)
    const hasPR = [
      ...payablesReceivables.payables,
      ...payablesReceivables.receivables,
    ].some(
      (pr) =>
        pr.account_type === "supplier" &&
        pr.account_id === supplierId &&
        pr.invoice_number &&
        !pr.invoice_number.startsWith("OPEN-BAL-SUP-"),
    );

    return hasPurchases || hasTrans || hasPR;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    // Validate form before proceeding
    if (!validateForm()) {
      return;
    }

    const supplierName = formData.name;

    // Show confirmation dialog
    if (editingSupplier) {
      // Update confirmation
      confirmDialog.confirmUpdate({
        title: "Update Supplier",
        message: `Are you sure you want to update "${supplierName}"?`,
        itemName: supplierName,
        onConfirm: async () => {
          try {
            // Process form data for update
            let processedFormData = {
              name: formData.name,
              phone: formData.phone,
              address: formData.address,
              notes: formData.notes,
            };

            // Check if supplier has transactions
            const hasTrans = hasTransactions(editingSupplier.id);

            // Only allow editing opening balance if NO transactions exist
            if (!hasTrans) {
              // No transactions - allow full editing of opening balance
              if (formData.balanceType === "nil") {
                processedFormData.opening_balance = 0;
                processedFormData.opening_balance_type = "nil";
                processedFormData.opening_balance_date = null;
              } else {
                // Convert opening balance to number, or 0 if empty
                const openingBalanceValue = formData.openingBalance
                  ? parseFloat(formData.openingBalance)
                  : 0;
                processedFormData.opening_balance =
                  openingBalanceValue > 0 ? openingBalanceValue : 0;
                processedFormData.opening_balance_type = formData.balanceType;
                processedFormData.opening_balance_date =
                  formData.openingBalanceDate || null;
              }
            }
            // If has transactions, don't update opening balance fields at all

            const updateResult = await window.electronAPI?.updateSupplier?.(
              editingSupplier.id,
              processedFormData,
            );

            if (updateResult !== false) {
              await loadData();
              setShowForm(false);
              setEditingSupplier(null);
              resetForm();
            } else {
              throw new Error("Update operation failed");
            }
          } catch (error) {
            console.error("Error saving supplier:", error);
            alert("Error saving supplier. Please try again.");
          }
        },
      });
    } else {
      // Save confirmation for new supplier
      confirmDialog.confirmSave({
        title: "Add New Supplier",
        message: `Are you sure you want to add a new supplier "${supplierName}"?`,
        itemName: supplierName,
        onConfirm: async () => {
          try {
            // Process opening balance based on balance type for new suppliers
            let processedFormData = { ...formData };

            // Map balanceType to type for database
            processedFormData.type = formData.balanceType;

            if (formData.balanceType === "nil") {
              processedFormData.openingBalance = "";
            }
            const addResult =
              await window.electronAPI?.addSupplier?.(processedFormData);

            if (addResult) {
              await loadData();
              setShowForm(false);
              setEditingSupplier(null);
              resetForm();
            } else {
              throw new Error("Add operation failed");
            }
          } catch (error) {
            console.error("Error saving supplier:", error);
            alert("Error saving supplier. Please try again.");
          }
        },
      });
    }
  };

  const handleEdit = (supplier) => {
    setEditingSupplier(supplier);

    // Get opening balance - try multiple field name variations
    let openingBalance = parseFloat(
      supplier.opening_balance || supplier.openingBalance || 0,
    );
    let openingBalanceType =
      supplier.opening_balance_type || supplier.openingBalanceType || "nil";
    let openingBalanceDate =
      supplier.opening_balance_date || supplier.openingBalanceDate || "";

    // If opening balance is 0 or nil, try to get from payables/receivables (fallback for accounts created before migration)
    if (
      (openingBalance === 0 || openingBalanceType === "nil") &&
      payablesReceivables
    ) {
      const openingPR = [
        ...payablesReceivables.payables,
        ...payablesReceivables.receivables,
      ].find(
        (pr) =>
          pr.account_type === "supplier" &&
          pr.account_id === supplier.id &&
          pr.invoice_number &&
          pr.invoice_number.startsWith("OPEN-BAL-SUP-") &&
          pr.paid_amount === 0 &&
          pr.balance_amount === pr.original_amount,
      );

      if (openingPR) {
        openingBalance = parseFloat(openingPR.original_amount || 0);
        openingBalanceType = openingPR.type || "nil";
      }
    }

    // Format date for input field (YYYY-MM-DD)
    if (openingBalanceDate && openingBalanceDate !== "") {
      const dateObj = new Date(openingBalanceDate);
      if (!isNaN(dateObj.getTime())) {
        openingBalanceDate = dateObj.toISOString().split("T")[0];
      }
    }

    setFormData({
      name: supplier.name || "",
      phone: supplier.phone || "",
      address: supplier.address || "",
      type: supplier.type || "payable",
      openingBalance:
        openingBalanceType === "nil"
          ? ""
          : openingBalance > 0
            ? openingBalance.toString()
            : "",
      balanceType: openingBalanceType,
      openingBalanceDate: openingBalanceDate,
      notes: supplier.notes || "",
    });
    setShowForm(true);
  };

  const handleDelete = async (supplier) => {
    const supplierId = supplier.id || supplier.supplier_id;

    if (!confirmDialog || !confirmDialog.confirmDelete || !supplierId) {
      console.error("Missing required dependencies for delete operation");
      return;
    }

    // Check if supplier has transactions
    const hasTrans = hasTransactions(supplierId);
    const warningMessage = hasTrans
      ? `⚠️ WARNING: This supplier has existing transactions (purchases, payments, or payables).\n\nDeleting will:\n- Remove all related payables/receivables entries\n- Remove balance change history\n- Clear transaction references\n\nAre you sure you want to delete "${supplier.name}"? This action cannot be undone.`
      : `Are you sure you want to delete "${supplier.name}"? This action cannot be undone.`;

    try {
      confirmDialog.confirmDelete({
        title: "Delete Supplier",
        message: warningMessage,
        itemName: supplier.name,
        onConfirm: async () => {
          try {
            const deleteResult =
              await window.electronAPI?.deleteSupplier?.(supplierId);

            if (deleteResult !== false) {
              await loadData();
              confirmDialog.confirmAction({
                title: "Success",
                message: `Supplier "${supplier.name}" has been deleted successfully.`,
                type: "success",
                confirmText: "OK",
                onConfirm: () => {},
              });
            } else {
              throw new Error("Delete operation failed");
            }
          } catch (error) {
            console.error("Error deleting supplier:", error);
            confirmDialog.confirmAction({
              title: "Delete Failed",
              message: `Error deleting supplier: ${error.message || "Unknown error"}`,
              type: "danger",
              confirmText: "OK",
              onConfirm: () => {},
            });
          }
        },
      });
    } catch (error) {
      console.error("Error showing confirmation dialog:", error);
      confirmDialog.confirmAction({
        title: "Dialog Error",
        message: "Error showing confirmation dialog. Please try again.",
        type: "danger",
        confirmText: "OK",
        onConfirm: () => {},
      });
    }
  };

  // Validation functions
  const validateName = (name) => {
    if (!name || name.trim() === "") {
      return "Name is required";
    }
    if (/\d/.test(name)) {
      return "Name cannot contain numbers";
    }
    if (name.trim().length < 2) {
      return "Name must be at least 2 characters long";
    }
    return "";
  };

  const validatePhone = (phone) => {
    if (!phone || phone.trim() === "") {
      return "";
    }
    const cleanPhone = phone.replace(/\D/g, "");
    if (cleanPhone.length < 10) {
      return "Phone number must be at least 10 digits";
    }
    if (cleanPhone.length > 15) {
      return "Phone number cannot exceed 15 digits";
    }
    return "";
  };

  const validateAmount = (amount, fieldName) => {
    if (!amount || amount === "") {
      return "";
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
    return "";
  };

  const validateBalanceType = (
    balanceType,
    openingBalance,
    openingBalanceDate,
  ) => {
    if (balanceType === "nil") {
      return "";
    }
    if (balanceType === "receivable" || balanceType === "payable") {
      if (!openingBalance || openingBalance === "") {
        return "Opening balance amount is required when balance type is selected";
      }
      const amountError = validateAmount(openingBalance, "Opening balance");
      if (amountError) {
        return amountError;
      }
      if (!openingBalanceDate || openingBalanceDate === "") {
        return "Date of opening balance is required when balance type is selected";
      }
    }
    return "";
  };

  const validateForm = () => {
    const errors = {};

    const nameError = validateName(formData.name);
    if (nameError) errors.name = nameError;

    const phoneError = validatePhone(formData.phone);
    if (phoneError) errors.phone = phoneError;

    // Validate opening balance for both new and edit modes
    const balanceTypeError = validateBalanceType(
      formData.balanceType,
      formData.openingBalance,
      formData.openingBalanceDate,
    );
    if (balanceTypeError) errors.balanceType = balanceTypeError;

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const resetForm = () => {
    setFormData({
      name: "",
      phone: "",
      address: "",
      type: "",
      openingBalance: "",
      balanceType: "nil",
      openingBalanceDate: "",
      notes: "",
    });
    setFormErrors({});
  };

  // Advanced filtering logic
  const filteredSuppliers =
    suppliers?.filter((supplier) => {
      const matchesSearch =
        !searchTerm ||
        supplier.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        supplier.phone?.includes(searchTerm) ||
        supplier.address?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        supplier.email?.toLowerCase().includes(searchTerm.toLowerCase());

      const matchesType =
        !filters.type || supplier.opening_balance_type === filters.type;
      const balanceType =
        supplier.opening_balance_type ?? supplier.balance_type;
      const matchesBalanceType =
        !filters.balanceType || balanceType === filters.balanceType;
      const matchesStatus =
        !filters.status || supplier.status === filters.status;

      const currentBalance = parseFloat(supplier.current_balance || 0);
      const matchesBalanceMin =
        !filters.balanceRange.min ||
        currentBalance >= parseFloat(filters.balanceRange.min);
      const matchesBalanceMax =
        !filters.balanceRange.max ||
        currentBalance <= parseFloat(filters.balanceRange.max);

      return (
        matchesSearch &&
        matchesType &&
        matchesBalanceType &&
        matchesStatus &&
        matchesBalanceMin &&
        matchesBalanceMax
      );
    }) || [];

  // Pagination logic
  const totalPages = Math.ceil(filteredSuppliers.length / itemsPerPage);
  const safeCurrentPage = Math.min(currentPage, Math.max(1, totalPages));
  const startIndex = (safeCurrentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const paginatedSuppliers = filteredSuppliers.slice(startIndex, endIndex);

  // Filter options for suppliers
  const getFilterOptions = () => {
    return [
      {
        id: "type",
        label: "Type",
        type: "select",
        value: filters.type,
        options: [
          { value: "payable", label: "Payable" },
          { value: "receivable", label: "Receivable" },
          { value: "nil", label: "Nil" },
        ],
      },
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
    setFilters((prev) => ({
      ...prev,
      [filterId]: value,
    }));
  };

  const handleClearFilters = () => {
    setFilters({
      type: "",
      balanceType: "",
      status: "",
      dateRange: { from: "", to: "" },
      balanceRange: { min: "", max: "" },
    });
  };

  const handleItemSelect = (supplier, isSelected) => {
    if (isSelected) {
      setSelectedItems((prev) => [...prev, supplier]);
    } else {
      setSelectedItems((prev) =>
        prev.filter((item) => item.id !== supplier.id),
      );
    }
  };

  const handleSelectAll = (isSelected) => {
    if (isSelected) {
      setSelectedItems([...paginatedSuppliers]);
    } else {
      setSelectedItems([]);
    }
  };

  // Action handlers
  const handleBulkExport = () => {
    const dataToExport =
      selectedItems.length > 0 ? selectedItems : filteredSuppliers;
    const filename =
      selectedItems.length > 0 ? "selected_suppliers.csv" : "suppliers.csv";

    const headers = [
      "Name",
      "Phone",
      "Email",
      "Address",
      "Opening Balance",
      "Opening Balance Type",
      "Current Balance",
      "Type",
      "Notes",
    ];
    exportToCSV(dataToExport, filename, headers);
  };

  const handleBulkPrint = async () => {
    const dataToPrint =
      selectedItems.length > 0 ? selectedItems : filteredSuppliers;
    const reportTitle = "Suppliers Accounts Report";

    const printDataArray = dataToPrint.map((item) => ({
      Name: item.name || "",
      Phone: item.phone || "",
      Email: item.email || "",
      Address: item.address || "",
      "Opening Balance": formatCurrency(
        item.opening_balance || item.openingBalance || 0,
      ),
      "Opening Balance Type":
        item.opening_balance_type ||
        item.openingBalanceType ||
        item.type ||
        "Nil",
      "Current Balance": formatCurrency(item.current_balance || 0),
      Type: item.type || "",
      Notes: item.notes || "",
    }));

    try {
      await printData(reportTitle, printDataArray);
    } catch (error) {
      console.error("Print error:", error);
      alert("Error printing data. Please try again.");
    }
  };

  const handleViewAll = () => {
    setSelectedItems([]);
  };

  const getSupplierBalance = (supplier) => {
    return supplier.current_balance || supplier.currentBalance || 0;
  };

  const getBalanceColor = (supplier) => {
    const balance = getSupplierBalance(supplier);
    if (balance === 0) return "text-gray-600";

    // Use BalanceHelper logic: For suppliers, negative = receivable (green), positive = payable (red)
    // Don't rely on supplier.type - use the actual balance sign
    if (balance < 0) {
      return "text-green-600"; // Receivable (they owe us)
    } else if (balance > 0) {
      return "text-red-600"; // Payable (we owe them)
    }

    return "text-gray-600";
  };

  const getBalanceTypeText = (supplier) => {
    const balance = getSupplierBalance(supplier);
    // Use actual balance sign, not supplier.type
    if (balance < 0) return "Receivable (They owe us)";
    if (balance > 0) return "Payable (We owe them)";
    return "Balanced";
  };

  const showSupplierStatement = (supplier) => {
    setSelectedSupplierForStatement(supplier);
    setShowStatement(true);
  };

  const getSupplierPayablesReceivables = (supplier) => {
    const payables = payablesReceivables.payables.filter(
      (p) => p.account_type === "supplier" && p.account_id === supplier.id,
    );
    const receivables = payablesReceivables.receivables.filter(
      (r) => r.account_type === "supplier" && r.account_id === supplier.id,
    );

    return { payables, receivables };
  };

  // Calculate total outstanding (sum of payables and receivables) for a supplier
  const getSupplierTotalOutstanding = (supplier) => {
    const { payables, receivables } = getSupplierPayablesReceivables(supplier);

    // Sum all payable balances (excluding opening balance entries)
    const totalPayables = payables
      .filter(
        (p) => !p.invoice_number || !p.invoice_number.startsWith("OPEN-BAL-"),
      )
      .reduce(
        (sum, p) =>
          sum + parseFloat(p.balance_amount || p.total_outstanding || 0),
        0,
      );

    // Sum all receivable balances (excluding opening balance entries)
    const totalReceivables = receivables
      .filter(
        (r) => !r.invoice_number || !r.invoice_number.startsWith("OPEN-BAL-"),
      )
      .reduce(
        (sum, r) =>
          sum + parseFloat(r.balance_amount || r.total_outstanding || 0),
        0,
      );

    // Return total outstanding (sum of both)
    return totalPayables + totalReceivables;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading suppliers...</p>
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
            <h1 className="text-2xl font-bold text-gray-900">
              Supplier Management
            </h1>
            <p className="text-gray-600">Manage all your supplier accounts</p>
          </div>
          <button
            onClick={() => setShowForm(true)}
            className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 flex items-center space-x-2"
          >
            <PlusIcon className="w-5 h-5" />
            <span>Add Supplier</span>
          </button>
        </div>

        {/* Search and Filter Bar */}
        <SearchFilters
          searchTerm={searchTerm}
          onSearchChange={setSearchTerm}
          filters={getFilterOptions()}
          onFilterChange={handleFilterChange}
          onClearFilters={handleClearFilters}
          placeholder="Search suppliers..."
          showAdvancedFilters={true}
        />

        {/* Table Actions */}
        <TableActions
          selectedItems={selectedItems}
          onBulkAction={handleBulkExport}
          onView={handleViewAll}
          onPrint={handleBulkPrint}
          onExport={handleBulkExport}
          availableActions={["view", "print", "export"]}
          showBulkActions={true}
        />

        {/* Suppliers Table */}
        <div className="bg-white rounded-lg shadow overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    <input
                      type="checkbox"
                      checked={
                        selectedItems.length === paginatedSuppliers.length &&
                        paginatedSuppliers.length > 0
                      }
                      onChange={(e) => handleSelectAll(e.target.checked)}
                      className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                    />
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Supplier Details
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Contact Info
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Opening Balance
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
                {paginatedSuppliers.map((supplier, index) => (
                  <tr
                    key={
                      supplier.id || supplier.supplier_id || `supplier-${index}`
                    }
                    className="hover:bg-gray-50"
                  >
                    <td className="px-6 py-4 whitespace-nowrap">
                      <input
                        type="checkbox"
                        checked={selectedItems.some(
                          (item) => item.id === supplier.id,
                        )}
                        onChange={(e) =>
                          handleItemSelect(supplier, e.target.checked)
                        }
                        className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                      />
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div>
                        <div className="text-sm font-medium text-gray-900">
                          {supplier.name}
                        </div>
                        <div className="text-sm text-gray-500">
                          {supplier.notes}
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div>
                        <div className="text-sm text-gray-900">
                          {supplier.phone}
                        </div>
                        <div className="text-sm text-gray-500">
                          {supplier.address}
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      {(() => {
                        // First try to get from supplier record
                        let openingBalance = parseFloat(
                          supplier.opening_balance ||
                            supplier.openingBalance ||
                            0,
                        );
                        let openingBalanceType =
                          supplier.opening_balance_type ||
                          supplier.openingBalanceType ||
                          "nil";

                        // If opening balance is 0 or nil, try to get from payables/receivables (fallback for accounts created before migration)
                        if (
                          (openingBalance === 0 ||
                            openingBalanceType === "nil") &&
                          payablesReceivables
                        ) {
                          const openingPR = [
                            ...payablesReceivables.payables,
                            ...payablesReceivables.receivables,
                          ].find(
                            (pr) =>
                              pr.account_type === "supplier" &&
                              pr.account_id === supplier.id &&
                              pr.invoice_number &&
                              pr.invoice_number.startsWith("OPEN-BAL-SUP-") &&
                              pr.paid_amount === 0 &&
                              pr.balance_amount === pr.original_amount,
                          );

                          if (openingPR) {
                            openingBalance = parseFloat(
                              openingPR.original_amount || 0,
                            );
                            openingBalanceType = openingPR.type || "nil";
                          }
                        }

                        if (
                          openingBalance === 0 ||
                          openingBalanceType === "nil"
                        ) {
                          return (
                            <div className="text-sm text-gray-500">Nil</div>
                          );
                        }

                        const color =
                          openingBalanceType === "receivable"
                            ? "text-green-600"
                            : openingBalanceType === "payable"
                              ? "text-red-600"
                              : "text-gray-600";

                        return (
                          <>
                            <div className={`text-sm font-medium ${color}`}>
                              {formatCurrency(openingBalance)}
                            </div>
                            <div className="text-xs text-gray-500">
                              {openingBalanceType === "receivable"
                                ? "Receivable"
                                : openingBalanceType === "payable"
                                  ? "Payable"
                                  : "Nil"}
                            </div>
                          </>
                        );
                      })()}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      {(() => {
                        // Calculate total outstanding (sum of payables and receivables)
                        const totalOutstanding =
                          getSupplierTotalOutstanding(supplier);
                        const netBalance = getSupplierBalance(supplier);
                        const { payables, receivables } =
                          getSupplierPayablesReceivables(supplier);

                        // Filter out opening balance entries
                        const activePayables = payables.filter(
                          (p) =>
                            !p.invoice_number ||
                            !p.invoice_number.startsWith("OPEN-BAL-"),
                        );
                        const activeReceivables = receivables.filter(
                          (r) =>
                            !r.invoice_number ||
                            !r.invoice_number.startsWith("OPEN-BAL-"),
                        );

                        // If there are both payables and receivables, show total outstanding
                        if (
                          activePayables.length > 0 &&
                          activeReceivables.length > 0
                        ) {
                          const totalPayables = activePayables.reduce(
                            (sum, p) =>
                              sum +
                              parseFloat(
                                p.balance_amount || p.total_outstanding || 0,
                              ),
                            0,
                          );
                          const totalReceivables = activeReceivables.reduce(
                            (sum, r) =>
                              sum +
                              parseFloat(
                                r.balance_amount || r.total_outstanding || 0,
                              ),
                            0,
                          );

                          return (
                            <>
                              <div className="text-sm font-medium text-red-600">
                                {formatCurrency(totalOutstanding)}
                              </div>
                              <div className="text-xs text-gray-500 space-y-0.5">
                                <div>
                                  Payable: {formatCurrency(totalPayables)}
                                </div>
                                <div>
                                  Receivable: {formatCurrency(totalReceivables)}
                                </div>
                              </div>
                            </>
                          );
                        }

                        // Otherwise, show net balance (for backward compatibility)
                        const balanceType = BalanceHelper.getBalanceType(
                          "supplier",
                          netBalance,
                        );
                        const balanceColor = `text-${BalanceHelper.getBalanceColor("supplier", netBalance)}-600`;
                        return (
                          <>
                            <div
                              className={`text-sm font-medium ${balanceColor}`}
                            >
                              {formatCurrency(Math.abs(netBalance))}
                            </div>
                            <div className="text-xs text-gray-500">
                              {balanceType}
                            </div>
                          </>
                        );
                      })()}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      {(() => {
                        let openingBalanceDate =
                          supplier.opening_balance_date ||
                          supplier.openingBalanceDate ||
                          "";
                        // If no opening balance date, try to get from payables/receivables
                        if (!openingBalanceDate && payablesReceivables) {
                          const openingPR = [
                            ...payablesReceivables.payables,
                            ...payablesReceivables.receivables,
                          ].find(
                            (pr) =>
                              pr.account_type === "supplier" &&
                              pr.account_id === supplier.id &&
                              pr.invoice_number &&
                              pr.invoice_number.startsWith("OPEN-BAL-SUP-"),
                          );
                          if (openingPR && openingPR.due_date) {
                            openingBalanceDate = openingPR.due_date;
                          }
                        }
                        // If still no date, use created_at
                        if (!openingBalanceDate) {
                          openingBalanceDate = supplier.created_at || "";
                        }
                        if (openingBalanceDate) {
                          const dateObj = new Date(openingBalanceDate);
                          if (!isNaN(dateObj.getTime())) {
                            return (
                              <div className="text-sm text-gray-900">
                                {dateObj.toLocaleDateString()}
                              </div>
                            );
                          }
                        }
                        return <div className="text-sm text-gray-400">N/A</div>;
                      })()}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                      <div className="flex space-x-2">
                        <button
                          onClick={() => showSupplierStatement(supplier)}
                          className="text-green-600 hover:text-green-900"
                          title="View Statement"
                        >
                          <EyeIcon className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleEdit(supplier)}
                          className="text-blue-600 hover:text-blue-900"
                          title="Edit"
                        >
                          <PencilIcon className="w-4 h-4" />
                        </button>
                        <button
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            handleDelete(supplier);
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
          totalItems={filteredSuppliers.length}
          onItemsPerPageChange={handleItemsPerPageChange}
        />

        {/* Supplier Detail View */}
        {showStatement && selectedSupplierForStatement && (
          <AccountDetailView
            account={selectedSupplierForStatement}
            accountType="supplier"
            onClose={() => {
              setShowStatement(false);
              setSelectedSupplierForStatement(null);
            }}
            transactions={transactions}
            payablesReceivables={payablesReceivables}
            purchases={purchases}
          />
        )}
      </div>

      {/* Form Modal */}
      <div>
        {showForm && (
          <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
            <div className="relative top-20 mx-auto p-5 border w-11/12 md:w-3/4 lg:w-1/2 shadow-lg rounded-md bg-white">
              <div className="mt-3">
                <h3 className="text-lg font-medium text-gray-900 mb-4">
                  {editingSupplier ? "Edit" : "Add"} Supplier
                </h3>

                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700">
                        Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={formData.name}
                        onChange={(e) => {
                          const value = e.target.value;
                          if (!/\d/.test(value)) {
                            setFormData({ ...formData, name: value });
                            if (formErrors.name) {
                              setFormErrors({ ...formErrors, name: "" });
                            }
                          }
                        }}
                        className={`mt-1 block w-full border rounded-md px-3 py-2 focus:outline-none focus:ring-2 ${
                          formErrors.name
                            ? "border-red-300 focus:ring-red-500"
                            : "border-gray-300 focus:ring-blue-500"
                        }`}
                        placeholder="Enter full name (no numbers)"
                      />
                      {formErrors.name && (
                        <p className="mt-1 text-sm text-red-600">
                          {formErrors.name}
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700">
                        Phone
                      </label>
                      <input
                        type="tel"
                        value={formData.phone}
                        onChange={(e) => {
                          const value = e.target.value;
                          setFormData({ ...formData, phone: value });
                          if (formErrors.phone) {
                            setFormErrors({ ...formErrors, phone: "" });
                          }
                        }}
                        className={`mt-1 block w-full border rounded-md px-3 py-2 focus:outline-none focus:ring-2 ${
                          formErrors.phone
                            ? "border-red-300 focus:ring-red-500"
                            : "border-gray-300 focus:ring-blue-500"
                        }`}
                        placeholder="e.g., +92 300 1234567"
                      />
                      {formErrors.phone && (
                        <p className="mt-1 text-sm text-red-600">
                          {formErrors.phone}
                        </p>
                      )}
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700">
                      Address
                    </label>
                    <textarea
                      maxLength={50}
                      value={formData.address}
                      onChange={(e) =>
                        setFormData({ ...formData, address: e.target.value })
                      }
                      rows={2}
                      className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="Enter your address (50 characters max)"
                    />
                  </div>

                  {/* Opening Balance Section */}
                  <div className="border-t pt-4">
                    <h4 className="text-md font-medium text-gray-900 mb-3">
                      Opening Balance
                    </h4>
                    {editingSupplier && hasTransactions(editingSupplier.id) && (
                      <div className="mb-4 p-3 bg-yellow-50 border border-yellow-200 rounded-md">
                        <p className="text-sm text-yellow-800">
                          <strong>Note:</strong> This supplier has existing
                          transactions. Opening balance details cannot be
                          changed to preserve account history.
                        </p>
                      </div>
                    )}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700">
                          Balance Type *
                          {editingSupplier &&
                            hasTransactions(editingSupplier.id) && (
                              <span className="text-xs text-gray-500 ml-1">
                                (Cannot be changed)
                              </span>
                            )}
                        </label>
                        <select
                          required
                          value={formData.balanceType}
                          onChange={(e) => {
                            if (
                              !editingSupplier ||
                              !hasTransactions(editingSupplier.id)
                            ) {
                              const value = e.target.value;
                              setFormData({ ...formData, balanceType: value });
                              if (formErrors.balanceType) {
                                setFormErrors({
                                  ...formErrors,
                                  balanceType: "",
                                });
                              }
                            }
                          }}
                          disabled={
                            editingSupplier &&
                            hasTransactions(editingSupplier.id)
                          }
                          className={`mt-1 block w-full border rounded-md px-3 py-2 focus:outline-none focus:ring-2 ${
                            editingSupplier &&
                            hasTransactions(editingSupplier.id)
                              ? "bg-gray-100 cursor-not-allowed border-gray-300"
                              : formErrors.balanceType
                                ? "border-red-300 focus:ring-red-500"
                                : "border-gray-300 focus:ring-blue-500"
                          }`}
                        >
                          <option value="nil">Nil (No Balance)</option>
                          <option value="receivable">
                            Receivable (They are payer, we are receiver)
                          </option>
                          <option value="payable">
                            Payable (We are payer, they are receiver)
                          </option>
                        </select>
                        {formErrors.balanceType && (
                          <p className="mt-1 text-sm text-red-600">
                            {formErrors.balanceType}
                          </p>
                        )}
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-gray-700">
                          Opening Balance Amount
                          {editingSupplier &&
                            hasTransactions(editingSupplier.id) && (
                              <span className="text-xs text-gray-500 ml-1">
                                (Cannot be changed)
                              </span>
                            )}
                        </label>
                        <input
                          type="number"
                          step="1"
                          min="0"
                          max="999999999"
                          value={
                            formData.balanceType === "nil"
                              ? ""
                              : formData.openingBalance
                          }
                          onChange={(e) => {
                            if (
                              !editingSupplier ||
                              !hasTransactions(editingSupplier.id)
                            ) {
                              const value = e.target.value;
                              if (value === "" || /^\d+$/.test(value)) {
                                setFormData({
                                  ...formData,
                                  openingBalance: value,
                                });
                                if (formErrors.balanceType) {
                                  setFormErrors({
                                    ...formErrors,
                                    balanceType: "",
                                  });
                                }
                              }
                            }
                          }}
                          placeholder={
                            formData.balanceType === "nil" ? "Disabled" : "0.00"
                          }
                          disabled={
                            formData.balanceType === "nil" ||
                            (editingSupplier &&
                              hasTransactions(editingSupplier.id))
                          }
                          className={`mt-1 block w-full border rounded-md px-3 py-2 focus:outline-none focus:ring-2 ${
                            formData.balanceType === "nil" ||
                            (editingSupplier &&
                              hasTransactions(editingSupplier.id))
                              ? "bg-gray-100 cursor-not-allowed border-gray-300"
                              : formErrors.balanceType
                                ? "border-red-300 focus:ring-red-500"
                                : "border-gray-300 focus:ring-blue-500"
                          }`}
                        />
                        <p className="text-xs text-gray-500 mt-1">
                          {editingSupplier &&
                            hasTransactions(editingSupplier.id) &&
                            "Opening balance cannot be changed when transactions exist"}
                          {!editingSupplier &&
                            formData.balanceType === "receivable" &&
                            "Enter amount they owe us (they are payer, we are receiver)"}
                          {!editingSupplier &&
                            formData.balanceType === "payable" &&
                            "Enter amount we owe them (we are payer, they are receiver)"}
                          {!editingSupplier &&
                            formData.balanceType === "nil" &&
                            "No opening balance - field disabled"}
                        </p>
                      </div>
                    </div>

                    {formData.balanceType !== "nil" && (
                      <div>
                        <label className="block text-sm font-medium text-gray-700">
                          Date of Opening Balance *
                          {editingSupplier &&
                            hasTransactions(editingSupplier.id) && (
                              <span className="text-xs text-gray-500 ml-1">
                                (Cannot be changed)
                              </span>
                            )}
                        </label>
                        <input
                          type="date"
                          required={formData.balanceType !== "nil"}
                          max={new Date().toISOString().split("T")[0]}
                          value={formData.openingBalanceDate}
                          onChange={(e) => {
                            if (
                              !editingSupplier ||
                              !hasTransactions(editingSupplier.id)
                            ) {
                              const selectedDate = e.target.value;
                              const today = new Date()
                                .toISOString()
                                .split("T")[0];
                              // Only allow dates up to today
                              if (selectedDate <= today) {
                                setFormData({
                                  ...formData,
                                  openingBalanceDate: selectedDate,
                                });
                              }
                            }
                          }}
                          disabled={
                            editingSupplier &&
                            hasTransactions(editingSupplier.id)
                          }
                          className={`mt-1 block w-full border rounded-md px-3 py-2 focus:outline-none focus:ring-2 ${
                            editingSupplier &&
                            hasTransactions(editingSupplier.id)
                              ? "bg-gray-100 cursor-not-allowed border-gray-300"
                              : "border-gray-300 focus:ring-blue-500"
                          }`}
                        />
                        <p className="text-xs text-gray-500 mt-1">
                          Select the date when the opening balance was
                          established (cannot be a future date)
                        </p>
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700">
                      Notes
                    </label>
                    <textarea
                      maxLength={50}
                      value={formData.notes}
                      onChange={(e) =>
                        setFormData({ ...formData, notes: e.target.value })
                      }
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
                        setEditingSupplier(null);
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
                      {editingSupplier ? "Update" : "Create"}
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

export default withConfirmDialog(Suppliers);
