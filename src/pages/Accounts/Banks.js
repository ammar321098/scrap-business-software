import React, { useState, useEffect } from "react";
import { formatCurrency } from "../../utils/currency";
import withConfirmDialog from "../../components/withConfirmDialog";
import Pagination from "../../components/Pagination";
import SearchFilters from "../../components/SearchFilters";
import TableActions from "../../components/TableActions";
import { exportToCSV, printData } from "../../components/ActionButtons";
import {
  BuildingOfficeIcon,
  PlusIcon,
  PencilIcon,
  TrashIcon,
  EyeIcon,
} from "@heroicons/react/24/outline";

const Banks = ({ confirmDialog }) => {
  const [bankAccounts, setBankAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingBankAccount, setEditingBankAccount] = useState(null);
  const [showStatement, setShowStatement] = useState(false);
  const [selectedBankAccountForStatement, setSelectedBankAccountForStatement] =
    useState(null);

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(25);
  const [selectedItems, setSelectedItems] = useState([]);

  // Advanced filters state
  const [filters, setFilters] = useState({
    accountType: "",
    balanceRange: { min: "", max: "" },
  });

  const [formData, setFormData] = useState({
    name: "",
    notes: "",
    accountNumber: "",
    bankName: "",
    accountType: "cash", // Default to cash
    openingBalance: "",
    openingBalanceDate: "",
  });

  // Form validation state
  const [formErrors, setFormErrors] = useState({});

  useEffect(() => {
    loadData();
  }, []);

  // Reset pagination when search term or filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, filters]);

  const loadData = async () => {
    try {
      setLoading(true);

      let bankAccountsData = [];
      try {
        bankAccountsData =
          (await window.electronAPI?.getBankAccounts?.()) || [];
      } catch (error) {
        console.error("Error loading bank accounts:", error);
      }

      setBankAccounts(Array.isArray(bankAccountsData) ? bankAccountsData : []);
    } catch (error) {
      console.error("Error loading bank accounts:", error);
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

    const bankAccountName = formData.name;

    // Show confirmation dialog
    if (editingBankAccount) {
      // Update confirmation
      confirmDialog.confirmUpdate({
        title: "Update Bank Account",
        message: `Are you sure you want to update "${bankAccountName}"?`,
        itemName: bankAccountName,
        onConfirm: async () => {
          try {
            // Process form data for update
            let processedFormData = {
              name: formData.name,
              notes: formData.notes,
              accountNumber: formData.accountNumber,
              bankName: formData.bankName,
              accountType: formData.accountType,
            };

            const updateResult = await window.electronAPI?.updateBankAccount?.(
              editingBankAccount.id,
              processedFormData,
            );

            if (updateResult !== false) {
              await loadData();
              setShowForm(false);
              setEditingBankAccount(null);
              resetForm();
            } else {
              throw new Error("Update operation failed");
            }
          } catch (error) {
            console.error("Error saving bank account:", error);
            alert("Error saving bank account. Please try again.");
          }
        },
      });
    } else {
      // Save confirmation for new bank account
      confirmDialog.confirmSave({
        title: "Add New Bank Account",
        message: `Are you sure you want to add a new bank account "${bankAccountName}"?`,
        itemName: bankAccountName,
        onConfirm: async () => {
          try {
            // Process form data for new account - add opening balance to current balance
            const openingBalance = parseFloat(formData.openingBalance) || 0;
            const processedFormData = {
              ...formData,
              openingBalance: openingBalance,
              currentBalance: openingBalance, // Set current balance to opening balance
              current_balance: openingBalance, // Also set snake_case version for compatibility
              openingBalanceDate: formData.openingBalanceDate || null,
              opening_balance_date: formData.openingBalanceDate || null,
            };

            const addResult =
              await window.electronAPI?.addBankAccount?.(processedFormData);

            if (addResult) {
              await loadData();
              setShowForm(false);
              setEditingBankAccount(null);
              resetForm();
            } else {
              throw new Error("Add operation failed");
            }
          } catch (error) {
            console.error("Error saving bank account:", error);
            alert("Error saving bank account. Please try again.");
          }
        },
      });
    }
  };

  const handleEdit = (bankAccount) => {
    setEditingBankAccount(bankAccount);

    setFormData({
      name: bankAccount.account_name || "",
      notes: bankAccount.notes || "",
      accountNumber:
        bankAccount.account_number || bankAccount.accountNumber || "",
      bankName: bankAccount.bank_name || bankAccount.bankName || "",
      accountType:
        bankAccount.account_type || bankAccount.accountType || "cash",
      openingBalance: "", // Don't show balance on edit
    });
    setShowForm(true);
  };

  const handleDelete = async (bankAccount) => {
    const bankAccountId = bankAccount.id || bankAccount.bank_account_id;

    if (!confirmDialog || !confirmDialog.confirmDelete || !bankAccountId) {
      console.error("Missing required dependencies for delete operation");
      return;
    }

    try {
      confirmDialog.confirmDelete({
        title: "Delete Bank Account",
        message: `Are you sure you want to delete "${bankAccount.name}"? This action cannot be undone.`,
        itemName: bankAccount.name,
        onConfirm: async () => {
          try {
            const deleteResult =
              await window.electronAPI?.deleteBankAccount?.(bankAccountId);

            if (deleteResult !== false) {
              await loadData();
            } else {
              throw new Error("Delete operation failed");
            }
          } catch (error) {
            console.error("Error deleting bank account:", error);
            confirmDialog.confirmAction({
              title: "Delete Failed",
              message: `Error deleting bank account: ${error.message}`,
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

  const validateBankName = (bankName, accountType) => {
    // Bank name only required for bank accounts, not cash
    if (accountType !== "cash" && (!bankName || bankName.trim() === "")) {
      return "Bank name is required for bank accounts";
    }
    return "";
  };

  const validateAccountNumber = (accountNumber, accountType) => {
    // Account number only required for bank accounts, not cash
    if (
      accountType !== "cash" &&
      (!accountNumber || accountNumber.trim() === "")
    ) {
      return "Account number is required for bank accounts";
    }
    if (
      accountNumber &&
      accountNumber.trim().length > 0 &&
      accountNumber.trim().length < 8
    ) {
      return "Account number must be at least 8 digits";
    }
    return "";
  };

  const validateForm = () => {
    const errors = {};

    const nameError = validateName(formData.name);
    if (nameError) errors.name = nameError;

    const accountNumberError = validateAccountNumber(
      formData.accountNumber,
      formData.accountType,
    );
    if (accountNumberError) errors.accountNumber = accountNumberError;

    const bankNameError = validateBankName(
      formData.bankName,
      formData.accountType,
    );
    if (bankNameError) errors.bankName = bankNameError;

    // Validate opening balance for new accounts
    if (
      !editingBankAccount &&
      formData.openingBalance &&
      !/^\d+$/.test(formData.openingBalance)
    ) {
      errors.openingBalance = "Balance must be a whole number";
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const resetForm = () => {
    setFormData({
      name: "",
      notes: "",
      accountNumber: "",
      bankName: "",
      accountType: "cash",
      openingBalance: "",
      openingBalanceDate: "",
    });
    setFormErrors({});
  };

  // Advanced filtering logic
  const filteredBankAccounts =
    bankAccounts?.filter((bankAccount) => {
      const matchesSearch =
        !searchTerm ||
        bankAccount.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        bankAccount.bank_name
          ?.toLowerCase()
          .includes(searchTerm.toLowerCase()) ||
        bankAccount.account_number?.includes(searchTerm);

      const accType = bankAccount.account_type || bankAccount.accountType;
      const filterAccType = filters.accountType;
      const matchesAccountType =
        !filterAccType ||
        (filterAccType === "cash"
          ? accType === "cash"
          : accType === "bank" &&
            ["checking", "savings", "business"].includes(filterAccType));

      const currentBalance = parseFloat(bankAccount.current_balance || 0);
      const matchesBalanceMin =
        !filters.balanceRange.min ||
        currentBalance >= parseFloat(filters.balanceRange.min);
      const matchesBalanceMax =
        !filters.balanceRange.max ||
        currentBalance <= parseFloat(filters.balanceRange.max);

      return (
        matchesSearch &&
        matchesAccountType &&
        matchesBalanceMin &&
        matchesBalanceMax
      );
    }) || [];

  // Pagination logic
  const totalPages = Math.ceil(filteredBankAccounts.length / itemsPerPage);
  const safeCurrentPage = Math.min(currentPage, Math.max(1, totalPages));
  const startIndex = (safeCurrentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const paginatedBankAccounts = filteredBankAccounts.slice(
    startIndex,
    endIndex,
  );

  // Filter options for bank accounts
  const getFilterOptions = () => {
    return [
      {
        id: "accountType",
        label: "Account Type",
        type: "select",
        value: filters.accountType,
        options: [
          { value: "cash", label: "Cash" },
          { value: "checking", label: "Checking" },
          { value: "savings", label: "Savings" },
          { value: "business", label: "Business" },
        ],
      },
      {
        id: "balanceRange",
        label: "Balance Range",
        type: "numberRange",
        value: filters.balanceRange,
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
      accountType: "",
      balanceRange: { min: "", max: "" },
    });
  };

  const handleItemSelect = (bankAccount, isSelected) => {
    if (isSelected) {
      setSelectedItems((prev) => [...prev, bankAccount]);
    } else {
      setSelectedItems((prev) =>
        prev.filter((item) => item.id !== bankAccount.id),
      );
    }
  };

  const handleSelectAll = (isSelected) => {
    if (isSelected) {
      setSelectedItems([...paginatedBankAccounts]);
    } else {
      setSelectedItems([]);
    }
  };

  // Action handlers
  const handleBulkExport = () => {
    const dataToExport =
      selectedItems.length > 0 ? selectedItems : filteredBankAccounts;
    const filename =
      selectedItems.length > 0
        ? "selected_bank_accounts.csv"
        : "bank_accounts.csv";

    const headers = [
      "Name",
      "Bank Name",
      "Account Number",
      "Account Type",
      "Current Balance",
      "Address",
      "Notes",
    ];
    exportToCSV(dataToExport, filename, headers);
  };

  const handleBulkPrint = async () => {
    const dataToPrint =
      selectedItems.length > 0 ? selectedItems : filteredBankAccounts;
    const reportTitle = "Bank Accounts Report";

    const printDataArray = dataToPrint.map((item) => ({
      Name: item.name || "",
      "Bank Name": item.bank_name || item.bankName || "",
      "Account Number": item.account_number || item.accountNumber || "",
      "Account Type": item.account_type || item.accountType || "",
      "Current Balance": formatCurrency(item.current_balance || 0),
      Address: item.address || "",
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

  const getBankAccountBalance = (bankAccount) => {
    return bankAccount.current_balance || bankAccount.currentBalance || 0;
  };

  const getBalanceColor = (bankAccount) => {
    const balance = getBankAccountBalance(bankAccount);
    if (balance === 0) return "text-gray-600";
    if (balance > 0) return "text-green-600";
    if (balance < 0) return "text-red-600";
    return "text-gray-600";
  };

  const showBankAccountStatement = (bankAccount) => {
    setSelectedBankAccountForStatement(bankAccount);
    setShowStatement(true);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading bank accounts...</p>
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
              Cash & Bank Accounts
            </h1>
            <p className="text-gray-600">
              Manage your cash in hand and bank accounts
            </p>
          </div>
          <button
            onClick={() => setShowForm(true)}
            className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 flex items-center space-x-2"
          >
            <PlusIcon className="w-5 h-5" />
            <span>Add Cash/Bank Account</span>
          </button>
        </div>

        {/* Search and Filter Bar */}
        <SearchFilters
          searchTerm={searchTerm}
          onSearchChange={setSearchTerm}
          filters={getFilterOptions()}
          onFilterChange={handleFilterChange}
          onClearFilters={handleClearFilters}
          placeholder="Search bank accounts..."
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

        {/* Bank Accounts Table */}
        <div className="bg-white rounded-lg shadow overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    <input
                      type="checkbox"
                      checked={
                        selectedItems.length === paginatedBankAccounts.length &&
                        paginatedBankAccounts.length > 0
                      }
                      onChange={(e) => handleSelectAll(e.target.checked)}
                      className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                    />
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Account Name
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Account Details
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Account Info
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Balance
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {paginatedBankAccounts.map((bankAccount, index) => (
                  <tr
                    key={
                      bankAccount.id ||
                      bankAccount.bank_account_id ||
                      `bank-${index}`
                    }
                    className="hover:bg-gray-50"
                  >
                    <td className="px-6 py-4 whitespace-nowrap">
                      <input
                        type="checkbox"
                        checked={selectedItems.some(
                          (item) => item.id === bankAccount.id,
                        )}
                        onChange={(e) =>
                          handleItemSelect(bankAccount, e.target.checked)
                        }
                        className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                      />
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div>
                        <div className="text-sm font-medium text-gray-900">
                          {bankAccount.account_name}
                        </div>
                        <div className="text-sm text-gray-500">
                          {bankAccount.notes}
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div>
                        {bankAccount.account_type === "cash" ||
                        bankAccount.accountType === "cash" ? (
                          <>
                            <div className="text-sm font-medium text-green-600">
                              Cash in Hand
                            </div>
                            <div className="text-xs text-gray-500">
                              Physical cash
                            </div>
                          </>
                        ) : (
                          <>
                            <div className="text-sm text-gray-900">
                              {bankAccount.bank_name || bankAccount.bankName}
                            </div>
                            <div className="text-sm text-gray-500">
                              {bankAccount.account_number ||
                                bankAccount.accountNumber}
                            </div>
                            <div className="text-xs text-gray-500 capitalize">
                              {bankAccount.account_type ||
                                bankAccount.accountType}
                            </div>
                          </>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div
                        className={`text-sm font-medium ${getBalanceColor(bankAccount)}`}
                      >
                        {formatCurrency(
                          Math.abs(getBankAccountBalance(bankAccount)),
                        )}
                      </div>
                      <div className="text-xs text-gray-500">
                        Current Balance
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                      <div className="flex space-x-2">
                        <button
                          onClick={() => showBankAccountStatement(bankAccount)}
                          className="text-green-600 hover:text-green-900"
                          title="View Statement"
                        >
                          <EyeIcon className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleEdit(bankAccount)}
                          className="text-blue-600 hover:text-blue-900"
                          title="Edit"
                        >
                          <PencilIcon className="w-4 h-4" />
                        </button>
                        <button
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            handleDelete(bankAccount);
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
          totalItems={filteredBankAccounts.length}
          onItemsPerPageChange={handleItemsPerPageChange}
        />

        {/* Bank Account Statement Modal */}
        {showStatement && selectedBankAccountForStatement && (
          <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
            <div className="relative top-20 mx-auto p-5 border w-11/12 md:w-3/4 lg:w-2/3 shadow-lg rounded-md bg-white">
              <div className="mt-3">
                <h3 className="text-lg font-medium text-gray-900 mb-4">
                  Bank Account Statement -{" "}
                  {selectedBankAccountForStatement.name}
                </h3>

                <div className="mb-4 p-4 bg-gray-50 rounded-md">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <div className="text-sm text-gray-600">Account Type:</div>
                      <div className="text-sm font-medium text-gray-900">
                        Bank Account
                      </div>
                    </div>
                    <div>
                      <div className="text-sm text-gray-600">
                        Current Balance:
                      </div>
                      <div
                        className={`text-sm font-medium ${getBalanceColor(selectedBankAccountForStatement)}`}
                      >
                        {formatCurrency(
                          Math.abs(
                            getBankAccountBalance(
                              selectedBankAccountForStatement,
                            ),
                          ),
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="space-y-4">
                  <div>
                    <h4 className="text-md font-medium text-gray-900 mb-2">
                      Bank Account Details
                    </h4>
                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div>
                        <span className="text-gray-600">Name:</span>{" "}
                        {selectedBankAccountForStatement.name}
                      </div>
                      <div>
                        <span className="text-gray-600">Bank Name:</span>{" "}
                        {selectedBankAccountForStatement.bank_name ||
                          selectedBankAccountForStatement.bankName ||
                          "N/A"}
                      </div>
                      <div>
                        <span className="text-gray-600">Account Number:</span>{" "}
                        {selectedBankAccountForStatement.account_number ||
                          selectedBankAccountForStatement.accountNumber ||
                          "N/A"}
                      </div>
                      <div>
                        <span className="text-gray-600">Account Type:</span>{" "}
                        {(
                          selectedBankAccountForStatement.account_type ||
                          selectedBankAccountForStatement.accountType ||
                          ""
                        ).toUpperCase()}
                      </div>
                      <div>
                        <span className="text-gray-600">Current Balance:</span>
                        <span
                          className={`ml-1 font-medium ${getBalanceColor(selectedBankAccountForStatement)}`}
                        >
                          {formatCurrency(
                            Math.abs(
                              getBankAccountBalance(
                                selectedBankAccountForStatement,
                              ),
                            ),
                          )}
                        </span>
                      </div>
                      <div className="col-span-2">
                        <span className="text-gray-600">Address:</span>{" "}
                        {selectedBankAccountForStatement.address || "N/A"}
                      </div>
                      <div className="col-span-2">
                        <span className="text-gray-600">Notes:</span>{" "}
                        {selectedBankAccountForStatement.notes || "N/A"}
                      </div>
                    </div>
                  </div>

                  <div>
                    <h4 className="text-md font-medium text-gray-900 mb-2">
                      Recent Transactions
                    </h4>
                    <div className="text-sm text-gray-600">
                      Transaction history would be displayed here. This would
                      show all deposits, withdrawals, transfers, and other
                      banking transactions related to this account.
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

      <div>
        {/* Form Modal */}
        {showForm && (
          <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
            <div className="relative top-20 mx-auto p-5 border w-11/12 md:w-3/4 lg:w-1/2 shadow-lg rounded-md bg-white">
              <div className="mt-3">
                <h3 className="text-lg font-medium text-gray-900 mb-4">
                  {editingBankAccount ? "Edit" : "Add"} Cash/Bank Account
                </h3>

                <form onSubmit={handleSubmit} className="space-y-4">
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
                      placeholder="Enter account name (no numbers)"
                    />
                    {formErrors.name && (
                      <p className="mt-1 text-sm text-red-600">
                        {formErrors.name}
                      </p>
                    )}
                  </div>

                  {/* Account Type Selection */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700">
                      Account Type *
                    </label>
                    <select
                      value={formData.accountType}
                      onChange={(e) => {
                        setFormData({
                          ...formData,
                          accountType: e.target.value,
                        });
                        // Clear bank-specific fields if switching to cash
                        if (e.target.value === "cash") {
                          setFormData((prev) => ({
                            ...prev,
                            accountType: "cash",
                            bankName: "",
                            accountNumber: "",
                          }));
                        }
                      }}
                      className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="cash">Cash</option>
                      <option value="checking">Bank</option>
                    </select>
                    <p className="mt-1 text-xs text-gray-500">
                      Select "Cash" for cash in hand, or a bank account type
                    </p>
                  </div>

                  {/* Bank Account Info - Only show for non-cash accounts */}
                  {formData.accountType !== "cash" && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700">
                          Bank Name *
                        </label>
                        <input
                          type="text"
                          required
                          value={formData.bankName}
                          onChange={(e) => {
                            const value = e.target.value;
                            setFormData({ ...formData, bankName: value });
                            if (formErrors.bankName) {
                              setFormErrors({ ...formErrors, bankName: "" });
                            }
                          }}
                          className={`mt-1 block w-full border rounded-md px-3 py-2 focus:outline-none focus:ring-2 ${
                            formErrors.bankName
                              ? "border-red-300 focus:ring-red-500"
                              : "border-gray-300 focus:ring-blue-500"
                          }`}
                          placeholder="e.g., HBL, MCB, UBL"
                        />
                        {formErrors.bankName && (
                          <p className="mt-1 text-sm text-red-600">
                            {formErrors.bankName}
                          </p>
                        )}
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700">
                          Account Number *
                        </label>
                        <input
                          type="text"
                          required
                          value={formData.accountNumber}
                          onChange={(e) => {
                            const value = e.target.value;
                            setFormData({ ...formData, accountNumber: value });
                            if (formErrors.accountNumber) {
                              setFormErrors({
                                ...formErrors,
                                accountNumber: "",
                              });
                            }
                          }}
                          className={`mt-1 block w-full border rounded-md px-3 py-2 focus:outline-none focus:ring-2 ${
                            formErrors.accountNumber
                              ? "border-red-300 focus:ring-red-500"
                              : "border-gray-300 focus:ring-blue-500"
                          }`}
                          placeholder="e.g., 1234567890123"
                        />
                        {formErrors.accountNumber && (
                          <p className="mt-1 text-sm text-red-600">
                            {formErrors.accountNumber}
                          </p>
                        )}
                      </div>
                      {/* <div>
                    <label className="block text-sm font-medium text-gray-700">Routing Number</label>
                    <input
                      type="text"
                      value={formData.routingNumber}
                      onChange={(e) => setFormData({...formData, routingNumber: e.target.value})}
                      className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="e.g., 123456789"
                    />
                  </div> */}
                    </div>
                  )}

                  {/* Opening Balance - Only for new accounts */}
                  {!editingBankAccount && (
                    <>
                      <div>
                        <label className="block text-sm font-medium text-gray-700">
                          Opening Balance
                        </label>
                        <input
                          type="number"
                          step="1"
                          min="0"
                          value={formData.openingBalance}
                          onChange={(e) => {
                            const value = e.target.value;
                            if (value === "" || /^\d+$/.test(value)) {
                              setFormData({
                                ...formData,
                                openingBalance: value,
                              });
                              if (formErrors.openingBalance) {
                                setFormErrors({
                                  ...formErrors,
                                  openingBalance: "",
                                });
                              }
                            }
                          }}
                          className={`mt-1 block w-full border rounded-md px-3 py-2 focus:outline-none focus:ring-2 ${
                            formErrors.openingBalance
                              ? "border-red-300 focus:ring-red-500"
                              : "border-gray-300 focus:ring-blue-500"
                          }`}
                          placeholder="Enter opening balance (whole number)"
                        />
                        {formErrors.openingBalance && (
                          <p className="mt-1 text-sm text-red-600">
                            {formErrors.openingBalance}
                          </p>
                        )}
                        <p className="mt-1 text-xs text-gray-500">
                          Initial amount in this account
                        </p>
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-gray-700">
                          Date of Opening Balance
                        </label>
                        <input
                          type="date"
                          max={new Date().toISOString().split("T")[0]}
                          value={formData.openingBalanceDate}
                          onChange={(e) => {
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
                          }}
                          className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                        <p className="mt-1 text-xs text-gray-500">
                          Select the date when the opening balance was
                          established (cannot be a future date)
                        </p>
                      </div>
                    </>
                  )}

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
                        setEditingBankAccount(null);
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
                      {editingBankAccount ? "Update" : "Create"}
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

export default withConfirmDialog(Banks);
