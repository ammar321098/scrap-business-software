import React, { useState, useEffect } from "react";
import {
  formatCurrency,
  formatCurrencyCompact,
  formatNumberCompact,
} from "../utils/currency";
import {
  PlusIcon,
  PencilIcon,
  TrashIcon,
  MagnifyingGlassIcon,
  DocumentTextIcon,
  CalendarIcon,
  CurrencyDollarIcon,
  TagIcon,
} from "@heroicons/react/24/outline";
import withConfirmDialog from "../components/withConfirmDialog";

const Expenses = ({ confirmDialog }) => {
  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingExpense, setEditingExpense] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [selectedStatus, setSelectedStatus] = useState("");
  const [dateRange, setDateRange] = useState({ start: "", end: "" });
  const [errors, setErrors] = useState({});

  const [formData, setFormData] = useState({
    title: "",
    description: "",
    amount: "",
    category: "",
    date: "",
    paymentMethod: "",
    paymentType: "credit", // 'credit' or 'paynow'
    paymentAccountId: "", // Bank account ID or 'cash'
    status: "pending",
    vendor: "",
    receiptNumber: "",
    notes: "",
  });

  const [bankAccounts, setBankAccounts] = useState([]);
  const [cashBalance, setCashBalance] = useState(0);
  const [showPaymentForm, setShowPaymentForm] = useState(false);
  const [selectedExpenseForPayment, setSelectedExpenseForPayment] =
    useState(null);
  const [submittingPayment, setSubmittingPayment] = useState(false);
  const [paymentData, setPaymentData] = useState({
    amount: "",
    date: new Date().toISOString().split("T")[0],
    paymentMethod: "cash",
    paymentAccountId: "",
    notes: "",
  });

  const [categories, setCategories] = useState([]);
  const [showCategoryManager, setShowCategoryManager] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);
  const [categoryFormData, setCategoryFormData] = useState({
    name: "",
    description: "",
  });

  const paymentMethods = ["Cash", "Bank Transfer"];

  const statuses = ["pending", "approved", "paid", "rejected", "cancelled"];

  useEffect(() => {
    loadExpenses();
    loadBankAccounts();
    loadCategories();
  }, []);

  const loadBankAccounts = async () => {
    try {
      let bankAccountsData = [];
      let cashBalanceData = 0;

      try {
        bankAccountsData =
          (await window.electronAPI?.getBankAccounts?.()) || [];
        // Filter to show only owner bank accounts and cash accounts for payment
        const paymentAccounts = bankAccountsData.filter((acc) => {
          const accountType = acc.account_type || acc.accountType;
          // Include cash accounts
          if (accountType === "cash") return true;
          // Include owner banks (non-cash accounts where isOwner is not false)
          return acc.isOwner !== false && acc.is_owner !== false;
        });
        bankAccountsData = paymentAccounts;

        // Calculate cash balance from all cash accounts
        const allBankAccounts =
          (await window.electronAPI?.getBankAccounts?.()) || [];
        const cashAccounts = allBankAccounts.filter((acc) => {
          const accountType = acc.account_type || acc.accountType;
          return accountType === "cash";
        });
        cashBalanceData = cashAccounts.reduce((sum, acc) => {
          return (
            sum +
            (parseFloat(acc.current_balance) ||
              parseFloat(acc.currentBalance) ||
              0)
          );
        }, 0);
      } catch (error) {
        console.error("Error loading bank accounts:", error);
      }

      setBankAccounts(bankAccountsData);
      setCashBalance(cashBalanceData);
    } catch (error) {
      console.error("Error loading bank accounts:", error);
    }
  };

  // Real-time form validation effect
  useEffect(() => {
    if (showForm) {
      validateForm();
    }
  }, [formData, showForm]);

  const loadExpenses = async () => {
    try {
      if (window.electronAPI) {
        const expensesData = await window.electronAPI.storageGetAll("expenses");
        setExpenses(expensesData);
      } else {
        console.error("Electron API not available - cannot load expenses");
        confirmDialog.confirmAction({
          title: "API Error",
          message:
            "Unable to connect to the application backend. Please restart the application.",
          type: "danger",
          confirmText: "OK",
          onConfirm: () => {},
        });
        setLoading(false);
        return;
      }
      setLoading(false);
    } catch (error) {
      console.error("Error loading expenses:", error);
      confirmDialog.confirmAction({
        title: "Load Failed",
        message: `Error loading expenses: ${error.message || "Unknown error occurred"}`,
        type: "danger",
        confirmText: "OK",
        onConfirm: () => {},
      });
      setLoading(false);
    }
  };

  const loadCategories = async () => {
    try {
      if (window.electronAPI) {
        const categoriesData =
          await window.electronAPI.storageGetAll("expense_categories");
        setCategories(categoriesData || []);
      } else {
        console.error("Electron API not available - cannot load categories");
      }
    } catch (error) {
      console.error("Error loading categories:", error);
    }
  };

  const handleAddCategory = async () => {
    if (!categoryFormData.name.trim()) {
      confirmDialog.confirmAction({
        title: "Validation Error",
        message: "Category name is required",
        type: "warning",
        confirmText: "OK",
        onConfirm: () => {},
      });
      return;
    }

    try {
      if (window.electronAPI) {
        const newCategory = await window.electronAPI.storageCreate(
          "expense_categories",
          {
            name: categoryFormData.name.trim(),
            description: categoryFormData.description.trim() || null,
          },
        );
        await loadCategories();
        setCategoryFormData({ name: "", description: "" });
        confirmDialog.confirmAction({
          title: "Success",
          message: "Category added successfully",
          type: "success",
          confirmText: "OK",
          onConfirm: () => {},
        });
      }
    } catch (error) {
      console.error("Error adding category:", error);
      confirmDialog.confirmAction({
        title: "Error",
        message: error.message?.includes("UNIQUE constraint")
          ? "Category name already exists"
          : `Error adding category: ${error.message || "Unknown error"}`,
        type: "error",
        confirmText: "OK",
        onConfirm: () => {},
      });
    }
  };

  const handleEditCategory = async () => {
    if (!categoryFormData.name.trim()) {
      confirmDialog.confirmAction({
        title: "Validation Error",
        message: "Category name is required",
        type: "warning",
        confirmText: "OK",
        onConfirm: () => {},
      });
      return;
    }

    try {
      if (window.electronAPI) {
        await window.electronAPI.storageUpdate(
          "expense_categories",
          editingCategory.id,
          {
            name: categoryFormData.name.trim(),
            description: categoryFormData.description.trim() || null,
          },
        );
        await loadCategories();
        setEditingCategory(null);
        setCategoryFormData({ name: "", description: "" });
        confirmDialog.confirmAction({
          title: "Success",
          message: "Category updated successfully",
          type: "success",
          confirmText: "OK",
          onConfirm: () => {},
        });
      }
    } catch (error) {
      console.error("Error updating category:", error);
      confirmDialog.confirmAction({
        title: "Error",
        message: error.message?.includes("UNIQUE constraint")
          ? "Category name already exists"
          : `Error updating category: ${error.message || "Unknown error"}`,
        type: "error",
        confirmText: "OK",
        onConfirm: () => {},
      });
    }
  };

  const handleDeleteCategory = async (category) => {
    // Check if category is used in any expenses
    const isUsed = expenses.some(
      (expense) => expense.category === category.name,
    );

    if (isUsed) {
      confirmDialog.confirmAction({
        title: "Cannot Delete",
        message: `This category is being used by ${expenses.filter((e) => e.category === category.name).length} expense(s). Please update those expenses before deleting this category.`,
        type: "warning",
        confirmText: "OK",
        onConfirm: () => {},
      });
      return;
    }

    confirmDialog.confirmDelete({
      title: "Delete Category",
      message: `Are you sure you want to delete the category "${category.name}"?`,
      itemName: category.name,
      onConfirm: async () => {
        try {
          if (window.electronAPI) {
            await window.electronAPI.storageDelete(
              "expense_categories",
              category.id,
            );
            await loadCategories();
            if (editingCategory && editingCategory.id === category.id) {
              setEditingCategory(null);
              setCategoryFormData({ name: "", description: "" });
            }
            confirmDialog.confirmAction({
              title: "Success",
              message: "Category deleted successfully",
              type: "success",
              confirmText: "OK",
              onConfirm: () => {},
            });
          }
        } catch (error) {
          console.error("Error deleting category:", error);
          confirmDialog.confirmAction({
            title: "Error",
            message: `Error deleting category: ${error.message || "Unknown error"}`,
            type: "error",
            confirmText: "OK",
            onConfirm: () => {},
          });
        }
      },
    });
  };

  const openCategoryManager = () => {
    setShowCategoryManager(true);
    setEditingCategory(null);
    setCategoryFormData({ name: "", description: "" });
  };

  const startEditCategory = (category) => {
    setEditingCategory(category);
    setCategoryFormData({
      name: category.name || "",
      description: category.description || "",
    });
  };

  const validateForm = () => {
    const newErrors = {};

    // Required field validation
    if (!formData.title.trim()) newErrors.title = "Title is required";
    if (!formData.amount) newErrors.amount = "Amount is required";
    if (!formData.category) newErrors.category = "Category is required";
    if (!formData.date) newErrors.date = "Date is required";

    // Enhanced amount validation
    if (formData.amount) {
      const amount = parseFloat(formData.amount);
      if (isNaN(amount)) {
        newErrors.amount = "Please enter a valid number";
      } else if (amount <= 0) {
        newErrors.amount = "Amount must be greater than 0";
      } else if (amount > 999999.99) {
        newErrors.amount = "Amount cannot exceed 999,999.99";
      }
    }

    // Enhanced date validation
    if (formData.date) {
      const inputDate = new Date(formData.date);
      const today = new Date();
      const oneYearAgo = new Date();
      oneYearAgo.setFullYear(today.getFullYear() - 1);

      if (isNaN(inputDate.getTime())) {
        newErrors.date = "Please enter a valid date";
      } else if (inputDate > today) {
        newErrors.date = "Date cannot be in the future";
      } else if (inputDate < oneYearAgo) {
        newErrors.date = "Date cannot be more than one year ago";
      }
    }

    // Title length validation
    if (formData.title.trim() && formData.title.trim().length > 100) {
      newErrors.title = "Title cannot exceed 100 characters";
    }

    // Description length validation
    if (
      formData.description.trim() &&
      formData.description.trim().length > 500
    ) {
      newErrors.description = "Description cannot exceed 500 characters";
    }

    // Payment account validation when Pay Now is selected
    if (formData.paymentType === "paynow" && !formData.paymentAccountId) {
      newErrors.paymentAccountId =
        "Please select a payment account (Bank or Cash)";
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
      if (editingExpense) {
        // Update existing expense
        if (window.electronAPI) {
          const updatedExpense = await window.electronAPI.storageUpdate(
            "expenses",
            editingExpense.id,
            formData,
          );
          const updatedExpenses = expenses.map((expense) =>
            expense.id === editingExpense.id ? updatedExpense : expense,
          );
          setExpenses(updatedExpenses);
        } else {
          // Fallback for development
          const updatedExpenses = expenses.map((expense) =>
            expense.id === editingExpense.id
              ? {
                  ...expense,
                  ...formData,
                  updated_at: new Date().toISOString(),
                }
              : expense,
          );
          setExpenses(updatedExpenses);
        }
      } else {
        // Add new expense
        const expenseAmount = parseFloat(formData.amount) || 0;
        let expenseStatus = formData.status;

        // If Pay Now is selected, create transaction and set status to paid
        if (formData.paymentType === "paynow" && formData.paymentAccountId) {
          // Get available balance for the selected payment account
          let availableBalance = 0;
          let paymentAccountName = "";

          if (formData.paymentAccountId === "cash") {
            availableBalance = cashBalance;
            paymentAccountName = "Cash";
          } else {
            const bankAccount = bankAccounts.find(
              (acc) => acc.id == formData.paymentAccountId,
            );
            if (bankAccount) {
              availableBalance =
                parseFloat(bankAccount.current_balance) ||
                parseFloat(bankAccount.currentBalance) ||
                0;
              paymentAccountName =
                bankAccount.accountName || bankAccount.name || "Bank Account";
            }
          }

          // Validate sufficient balance
          if (expenseAmount > availableBalance) {
            confirmDialog.confirmAction({
              title: "Insufficient Balance",
              message: `Insufficient balance in ${paymentAccountName}!\n\nRequired: ${formatCurrency(expenseAmount)}\nAvailable: ${formatCurrency(availableBalance)}\nShortfall: ${formatCurrency(expenseAmount - availableBalance)}\n\nPlease select a different payment account or use Credit instead.`,
              type: "warning",
              confirmText: "OK",
              onConfirm: () => {},
            });
            return;
          }

          // Create transaction for expense payment
          const transactionData = {
            type: "expense",
            date: formData.date,
            description: `Payment for expense: ${formData.title}`,
            amount: expenseAmount,
            total_amount: expenseAmount,
            payment_method:
              formData.paymentMethod ||
              (formData.paymentAccountId === "cash" ? "cash" : "bank_transfer"),
            notes:
              formData.notes ||
              `Expense: ${formData.title} - ${formData.category || "N/A"}`,
            from_account_type:
              formData.paymentAccountId === "cash" ? "cash" : "bank",
            from_account_id:
              formData.paymentAccountId === "cash"
                ? null
                : formData.paymentAccountId,
            to_account_type: null,
            to_account_id: null,
            skip_balance_update: false,
          };

          // Add transaction
          await window.electronAPI?.addTransaction?.(transactionData);

          // Set status to paid when payment is made
          expenseStatus = "paid";
        }

        const newExpenseData = {
          ...formData,
          amount: expenseAmount,
          status: expenseStatus,
          paymentType: formData.paymentType || "credit",
          paymentAccountId: formData.paymentAccountId || "",
          paymentMethod:
            formData.paymentMethod ||
            (formData.paymentAccountId === "cash" ? "cash" : "bank_transfer"),
        };

        if (window.electronAPI) {
          const newExpense = await window.electronAPI.storageCreate(
            "expenses",
            newExpenseData,
          );
          setExpenses([...expenses, newExpense]);
        } else {
          // Fallback for development
          const newExpense = {
            id: Date.now(),
            ...newExpenseData,
            created_at: new Date().toISOString(),
          };
          setExpenses([...expenses, newExpense]);
        }
      }

      setShowForm(false);
      setEditingExpense(null);
      setFormData({
        title: "",
        description: "",
        amount: "",
        category: "",
        date: "",
        paymentMethod: "",
        paymentType: "credit",
        paymentAccountId: "",
        status: "pending",
        vendor: "",
        receiptNumber: "",
        notes: "",
      });
      setErrors({});
    } catch (error) {
      console.error("Error saving expense:", error);
      confirmDialog.confirmAction({
        title: "Save Failed",
        message: `Error saving expense: ${error.message || "Unknown error occurred"}`,
        type: "danger",
        confirmText: "OK",
        onConfirm: () => {},
      });
    }
  };

  const handleEdit = (expense) => {
    setEditingExpense(expense);
    setFormData({
      title: expense.title,
      description: expense.description,
      amount: expense.amount.toString(),
      category: expense.category,
      date: expense.date,
      paymentMethod: expense.paymentMethod,
      paymentType: expense.paymentType || "credit",
      paymentAccountId: expense.paymentAccountId || "",
      status: expense.status,
      vendor: expense.vendor,
      receiptNumber: expense.receiptNumber,
      notes: expense.notes,
    });
    setErrors({});
    setShowForm(true);
  };

  const handleDelete = async (expenseId) => {
    // Validate expenseId
    if (!expenseId || expenseId === null || expenseId === undefined) {
      console.error("Invalid expenseId provided to handleDelete:", expenseId);
      confirmDialog.confirmAction({
        title: "Delete Failed",
        message: "Invalid expense ID provided for deletion.",
        type: "danger",
        confirmText: "OK",
        onConfirm: () => {},
      });
      return;
    }

    const expenseToDelete = expenses.find(
      (expense) => expense.id === expenseId,
    );
    const expenseName = expenseToDelete
      ? expenseToDelete.title || `Expense ID ${expenseId}`
      : `Expense ID ${expenseId}`;

    confirmDialog.confirmDelete({
      title: "Delete Expense",
      message: `Are you sure you want to delete "${expenseName}"? This action cannot be undone.`,
      itemName: expenseName,
      onConfirm: async () => {
        try {
          if (!expenseToDelete) {
            confirmDialog.confirmAction({
              title: "Expense Not Found",
              message: "Expense not found.",
              type: "warning",
              confirmText: "OK",
              onConfirm: () => {},
            });
            return;
          }

          if (window.electronAPI) {
            try {
              await window.electronAPI.storageDelete("expenses", expenseId);
            } catch (error) {
              console.error("Error deleting expense from database:", error);
              // Continue with local state update even if database deletion fails
            }
          }

          setExpenses(expenses.filter((expense) => expense.id !== expenseId));
        } catch (error) {
          console.error("Error deleting expense:", error);
          confirmDialog.confirmAction({
            title: "Delete Failed",
            message: `Error deleting expense: ${error.message || "Unknown error occurred"}`,
            type: "danger",
            confirmText: "OK",
            onConfirm: () => {},
          });
        }
      },
    });
  };

  const handleInputChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));

    // Clear error when user starts typing
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: "" }));
    }
  };

  const handlePayment = async (e) => {
    e.preventDefault();
    if (submittingPayment) return;

    const amount = parseFloat(paymentData.amount);
    const paymentAccountId = paymentData.paymentAccountId;

    // Validate payment account selection
    if (!paymentAccountId) {
      confirmDialog.confirmAction({
        title: "Payment Account Required",
        message: "Please select a payment account (Bank or Cash)",
        type: "warning",
        confirmText: "OK",
        onConfirm: () => {},
      });
      return;
    }

    // Get available balance for the selected payment account
    let availableBalance = 0;
    let paymentAccountName = "";

    if (paymentAccountId === "cash") {
      availableBalance = cashBalance;
      paymentAccountName = "Cash";
    } else {
      const bankAccount = bankAccounts.find(
        (acc) => acc.id == paymentAccountId,
      );
      if (!bankAccount) {
        confirmDialog.confirmAction({
          title: "Bank Account Not Found",
          message:
            "Selected bank account not found. Please select a different account.",
          type: "error",
          confirmText: "OK",
          onConfirm: () => {},
        });
        return;
      }
      availableBalance =
        parseFloat(bankAccount.current_balance) ||
        parseFloat(bankAccount.currentBalance) ||
        0;
      paymentAccountName =
        bankAccount.accountName || bankAccount.name || "Bank Account";
    }

    // Validate sufficient balance
    if (amount > availableBalance) {
      confirmDialog.confirmAction({
        title: "Insufficient Balance",
        message: `Insufficient balance in ${paymentAccountName}!\n\nRequired: ${formatCurrency(amount)}\nAvailable: ${formatCurrency(availableBalance)}\nShortfall: ${formatCurrency(amount - availableBalance)}\n\nPlease reduce the payment amount or select a different payment account.`,
        type: "warning",
        confirmText: "OK",
        onConfirm: () => {},
      });
      return;
    }

    const expenseAmount = parseFloat(selectedExpenseForPayment.amount) || 0;
    const remainingAmount = expenseAmount - amount;

    confirmDialog.confirmUpdate({
      title: "Confirm Payment",
      message: `Are you sure you want to pay ${formatCurrency(amount)} for expense "${selectedExpenseForPayment.title}" from ${paymentAccountName}?\n\nExpense Amount: ${formatCurrency(expenseAmount)}\nPayment Amount: ${formatCurrency(amount)}\nRemaining: ${formatCurrency(remainingAmount)}\n\nAvailable Balance: ${formatCurrency(availableBalance)}\nRemaining after payment: ${formatCurrency(availableBalance - amount)}`,
      itemName: selectedExpenseForPayment.title,
      onConfirm: async () => {
        setSubmittingPayment(true);
        try {
          // Create transaction for expense payment
          const transactionData = {
            type: "expense",
            date: paymentData.date,
            description: `Payment for expense: ${selectedExpenseForPayment.title}`,
            amount: amount,
            total_amount: amount,
            payment_method: paymentData.paymentMethod,
            notes:
              paymentData.notes ||
              `Expense: ${selectedExpenseForPayment.title} - ${selectedExpenseForPayment.category || "N/A"}`,
            from_account_type: paymentAccountId === "cash" ? "cash" : "bank",
            from_account_id:
              paymentAccountId === "cash" ? null : paymentAccountId,
            to_account_type: null,
            to_account_id: null,
            source: "expense",
            sourceId: selectedExpenseForPayment.id,
            skip_balance_update: false,
          };

          // Add transaction
          await window.electronAPI?.addTransaction?.(transactionData);

          // Update expense status based on payment
          const newStatus =
            remainingAmount <= 0
              ? "paid"
              : selectedExpenseForPayment.status === "pending"
                ? "partial"
                : selectedExpenseForPayment.status === "partial" ||
                    selectedExpenseForPayment.status === "paid"
                  ? "paid"
                  : "partial";

          // Update expense with new status
          await window.electronAPI?.storageUpdate?.(
            "expenses",
            selectedExpenseForPayment.id,
            {
              status: newStatus,
              updated_at: new Date().toISOString(),
            },
          );

          // Reload expenses to reflect changes
          await loadExpenses();

          // Close form immediately after successful payment
          setPaymentData({
            amount: "",
            date: new Date().toISOString().split("T")[0],
            paymentMethod: "cash",
            paymentAccountId: "",
            notes: "",
          });

          setShowPaymentForm(false);
          setSelectedExpenseForPayment(null);

          // Show success message after form is closed
          confirmDialog.confirmAction({
            title: "Payment Successful",
            message: `Payment processed successfully!\n\n${formatCurrency(amount)} paid for expense "${selectedExpenseForPayment.title}" from ${paymentAccountName}\n\nExpense status updated to: ${newStatus.charAt(0).toUpperCase() + newStatus.slice(1)}`,
            type: "success",
            confirmText: "OK",
            onConfirm: () => {},
          });
        } catch (error) {
          console.error("Error processing payment:", error);
          confirmDialog.confirmAction({
            title: "Payment Error",
            message: `Error processing payment: ${error.message || "Please try again."}`,
            type: "error",
            confirmText: "OK",
            onConfirm: () => {
              setSubmittingPayment(false);
            },
          });
        } finally {
          setSubmittingPayment(false);
        }
      },
    });
  };

  const filteredExpenses = expenses.filter((expense) => {
    const matchesSearch =
      !searchTerm ||
      (expense.title || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
      (expense.description || "")
        .toLowerCase()
        .includes(searchTerm.toLowerCase()) ||
      (expense.vendor || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
      (expense.receiptNumber || "")
        .toLowerCase()
        .includes(searchTerm.toLowerCase());
    const matchesCategory =
      !selectedCategory || expense.category === selectedCategory;
    const matchesStatus = !selectedStatus || expense.status === selectedStatus;
    const matchesDateRange =
      !dateRange.start ||
      !dateRange.end ||
      (expense.date &&
        new Date(expense.date) >= new Date(dateRange.start) &&
        new Date(expense.date) <= new Date(dateRange.end));
    return (
      matchesSearch && matchesCategory && matchesStatus && matchesDateRange
    );
  });

  const totalExpenses = filteredExpenses.reduce(
    (sum, expense) => sum + expense.amount,
    0,
  );
  const pendingExpenses = filteredExpenses.filter(
    (expense) => expense.status === "pending",
  );
  const totalPending = pendingExpenses.reduce(
    (sum, expense) => sum + expense.amount,
    0,
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  return (
    <>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Expenses</h1>
            <p className="text-gray-600">
              Track and manage your business expenses
            </p>
          </div>
          <div className="flex items-center space-x-3">
            <button
              onClick={openCategoryManager}
              className="btn-secondary flex items-center space-x-2 hover:bg-gray-100 transition-colors duration-200 border border-gray-300 text-gray-700 px-4 py-2 rounded-md font-medium"
            >
              <TagIcon className="w-5 h-5" />
              <span>Manage Categories</span>
            </button>
            <button
              onClick={() => setShowForm(true)}
              className="btn-primary flex items-center space-x-2 hover:bg-primary-700 transition-colors duration-200"
            >
              <PlusIcon className="w-5 h-5" />
              <span>Add Expense</span>
            </button>
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white p-6 rounded-lg shadow-lg border border-gray-200">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <div className="w-8 h-8 bg-red-100 rounded-full flex items-center justify-center">
                  <CurrencyDollarIcon className="w-5 h-5 text-red-600" />
                </div>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">
                  Total Expenses
                </p>
                <p className="text-2xl font-bold text-gray-900">
                  {formatCurrencyCompact(totalExpenses)}
                </p>
              </div>
            </div>
          </div>
          <div className="bg-white p-6 rounded-lg shadow-lg border border-gray-200">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <div className="w-8 h-8 bg-yellow-100 rounded-full flex items-center justify-center">
                  <DocumentTextIcon className="w-5 h-5 text-yellow-600" />
                </div>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">
                  Pending Expenses
                </p>
                <p className="text-2xl font-bold text-gray-900">
                  {formatCurrencyCompact(totalPending)}
                </p>
              </div>
            </div>
          </div>
          <div className="bg-white p-6 rounded-lg shadow-lg border border-gray-200">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center">
                  <DocumentTextIcon className="w-5 h-5 text-blue-600" />
                </div>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">
                  Total Records
                </p>
                <p className="text-2xl font-bold text-gray-900">
                  {formatNumberCompact(filteredExpenses.length)}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Search and Filters */}
        <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
          <div className="relative">
            <MagnifyingGlassIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input
              type="text"
              placeholder="Search expenses..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all duration-200"
            />
          </div>
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all duration-200"
          >
            <option value="">All Categories</option>
            {categories.map((category) => (
              <option key={category.id} value={category.name}>
                {category.name}
              </option>
            ))}
          </select>
          <select
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all duration-200"
          >
            <option value="">All Statuses</option>
            {statuses.map((status) => (
              <option key={status} value={status}>
                {status.charAt(0).toUpperCase() + status.slice(1)}
              </option>
            ))}
          </select>
          <input
            type="date"
            value={dateRange.start}
            onChange={(e) =>
              setDateRange({ ...dateRange, start: e.target.value })
            }
            className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all duration-200"
            placeholder="Start Date"
          />
          <input
            type="date"
            value={dateRange.end}
            onChange={(e) =>
              setDateRange({ ...dateRange, end: e.target.value })
            }
            className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all duration-200"
            placeholder="End Date"
          />
        </div>

        {/* Expenses Table */}
        <div className="bg-white rounded-lg shadow-lg overflow-hidden border border-gray-200">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Expense
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Category
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Amount
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Date
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Status
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {filteredExpenses.map((expense) => (
                  <tr
                    key={expense.id}
                    className="hover:bg-gray-50 transition-colors duration-150"
                  >
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center">
                        <div className="flex-shrink-0 h-10 w-10">
                          <div className="h-10 w-10 rounded-full bg-red-100 flex items-center justify-center">
                            <DocumentTextIcon className="w-5 h-5 text-red-600" />
                          </div>
                        </div>
                        <div className="ml-4">
                          <div className="text-sm font-medium text-gray-900">
                            {expense.title}
                          </div>
                          <div className="text-sm text-gray-500">
                            {expense.description}
                          </div>
                          <div className="text-sm text-gray-500">
                            Vendor: {expense.vendor || "N/A"}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className="inline-flex px-2 py-1 text-xs font-semibold rounded-full bg-blue-100 text-blue-800">
                        {expense.category}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      <div className="font-medium">
                        {formatCurrency(expense.amount)}
                      </div>
                      <div className="text-gray-500">
                        {expense.paymentMethod}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {new Date(expense.date).toLocaleDateString()}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span
                        className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                          expense.status === "paid"
                            ? "bg-green-100 text-green-800"
                            : expense.status === "pending"
                              ? "bg-yellow-100 text-yellow-800"
                              : expense.status === "approved"
                                ? "bg-blue-100 text-blue-800"
                                : expense.status === "rejected"
                                  ? "bg-red-100 text-red-800"
                                  : "bg-gray-100 text-gray-800"
                        }`}
                      >
                        {expense.status.charAt(0).toUpperCase() +
                          expense.status.slice(1)}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                      <div className="flex space-x-2">
                        <button
                          onClick={() => handleEdit(expense)}
                          className="text-indigo-600 hover:text-indigo-900 transition-colors duration-150"
                          title="Edit Expense"
                        >
                          <PencilIcon className="w-4 h-4" />
                        </button>
                        {expense.status !== "paid" && (
                          <button
                            onClick={() => {
                              setSelectedExpenseForPayment(expense);
                              const remainingAmount =
                                parseFloat(expense.amount) || 0;
                              setPaymentData({
                                amount:
                                  remainingAmount > 0
                                    ? remainingAmount.toString()
                                    : "",
                                date: new Date().toISOString().split("T")[0],
                                paymentMethod: "cash",
                                paymentAccountId: "",
                                notes: "",
                              });
                              setShowPaymentForm(true);
                            }}
                            className="text-green-600 hover:text-green-900 transition-colors duration-150"
                            title="Pay Expense"
                          >
                            <CurrencyDollarIcon className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          onClick={() => handleDelete(expense.id)}
                          className="text-red-600 hover:text-red-900 transition-colors duration-150"
                          title="Delete Expense"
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
          {filteredExpenses.length === 0 && (
            <div className="text-center py-12">
              <DocumentTextIcon className="mx-auto h-12 w-12 text-gray-400" />
              <h3 className="mt-2 text-sm font-medium text-gray-900">
                No expenses found
              </h3>
              <p className="mt-1 text-sm text-gray-500">
                {searchTerm || selectedCategory || selectedStatus
                  ? "Try adjusting your search or filter criteria."
                  : "Get started by adding your first expense."}
              </p>
              {!searchTerm && !selectedCategory && !selectedStatus && (
                <div className="mt-6">
                  <button
                    onClick={() => setShowForm(true)}
                    className="btn-primary"
                  >
                    <PlusIcon className="w-5 h-5 mr-2" />
                    Add Expense
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Payment Form Modal */}
        {showPaymentForm && selectedExpenseForPayment && (
          <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
            <div className="relative top-20 mx-auto p-5 border w-11/12 md:w-3/4 lg:w-1/2 shadow-lg rounded-md bg-white">
              <div className="mt-3">
                <h3 className="text-lg font-medium text-gray-900 mb-4">
                  Pay Expense - {selectedExpenseForPayment.title}
                </h3>

                <div className="mb-4 p-4 bg-gray-50 rounded-md">
                  <div className="text-sm text-gray-600">Expense Amount:</div>
                  <div className="text-lg font-medium text-red-600">
                    {formatCurrency(selectedExpenseForPayment.amount || 0)}
                  </div>
                  <div className="text-xs text-gray-500 mt-1">
                    Status:{" "}
                    {selectedExpenseForPayment.status
                      ? selectedExpenseForPayment.status
                          .charAt(0)
                          .toUpperCase() +
                        selectedExpenseForPayment.status.slice(1)
                      : "Pending"}
                  </div>
                </div>

                <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-md">
                  <div className="text-sm text-blue-800">
                    <strong>Business Logic:</strong>
                    <div>
                      <p className="mb-2">
                        💰 <strong>Expense Payment:</strong> Paying an expense
                        reduces your cash/bank balance
                      </p>
                      <p className="text-xs text-blue-700">
                        When you make a payment, the expense status will be
                        updated to "Paid" if fully paid, or "Partial" if
                        partially paid.
                      </p>
                    </div>
                  </div>
                </div>

                <form
                  key={`expenses-payment-${selectedExpenseForPayment?.id || "none"}`}
                  onSubmit={handlePayment}
                  className="space-y-4"
                >
                  <div>
                    <label className="block text-sm font-medium text-gray-700">
                      Amount *
                    </label>
                    <input
                      type="number"
                      step="1"
                      min="0"
                      required
                      max={parseFloat(selectedExpenseForPayment?.amount || 0)}
                      value={paymentData.amount}
                      disabled={submittingPayment}
                      onChange={(e) => {
                        const value = e.target.value;
                        if (value === "" || /^\d+$/.test(value)) {
                          setPaymentData((prevData) => ({
                            ...prevData,
                            amount: value,
                          }));
                        }
                      }}
                      placeholder="Enter amount"
                      className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    {selectedExpenseForPayment?.amount && (
                      <p className="mt-1 text-sm text-gray-500">
                        Expense amount:{" "}
                        {formatCurrency(selectedExpenseForPayment.amount)}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700">
                      Date *
                    </label>
                    <input
                      type="date"
                      required
                      value={paymentData.date}
                      disabled={submittingPayment}
                      onChange={(e) =>
                        setPaymentData({ ...paymentData, date: e.target.value })
                      }
                      className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700">
                      Payment Account *
                    </label>
                    <select
                      value={paymentData.paymentAccountId}
                      disabled={submittingPayment}
                      required
                      onChange={(e) => {
                        const accountId = e.target.value;
                        let paymentMethod = "cash";
                        if (accountId !== "cash") {
                          paymentMethod = "bank_transfer";
                        }
                        setPaymentData({
                          ...paymentData,
                          paymentAccountId: accountId,
                          paymentMethod: paymentMethod,
                        });
                      }}
                      className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="">Select Payment Account</option>
                      <option value="cash">
                        💵 Cash (Balance: {formatCurrency(cashBalance)})
                      </option>
                      {bankAccounts
                        .filter((acc) => {
                          // Exclude cash accounts since we have a dedicated Cash option above
                          const accountType =
                            acc.account_type || acc.accountType;
                          return accountType !== "cash";
                        })
                        .map((acc) => {
                          const accountName =
                            acc.accountName || acc.name || "Bank Account";
                          const bankName = acc.bankName || "";
                          const balance =
                            parseFloat(acc.current_balance) ||
                            parseFloat(acc.currentBalance) ||
                            0;
                          return (
                            <option key={acc.id} value={acc.id}>
                              🏦 {accountName}
                              {bankName ? " - " + bankName : ""} (Balance:{" "}
                              {formatCurrency(balance)})
                            </option>
                          );
                        })}
                    </select>
                    {!paymentData.paymentAccountId && (
                      <p className="mt-1 text-sm text-yellow-600">
                        ⚠️ Please select where you want to pay from
                      </p>
                    )}
                    {paymentData.paymentAccountId && (
                      <p className="mt-1 text-sm text-blue-600">
                        ✓ Paying from:{" "}
                        {paymentData.paymentAccountId === "cash"
                          ? "Cash"
                          : bankAccounts.find(
                              (acc) => acc.id == paymentData.paymentAccountId,
                            )?.accountName ||
                            bankAccounts.find(
                              (acc) => acc.id == paymentData.paymentAccountId,
                            )?.name ||
                            "Bank Account"}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700">
                      Payment Method
                    </label>
                    <select
                      value={paymentData.paymentMethod}
                      disabled={submittingPayment}
                      onChange={(e) =>
                        setPaymentData({
                          ...paymentData,
                          paymentMethod: e.target.value,
                        })
                      }
                      className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="cash">Cash</option>
                      <option value="bank_transfer">Bank Transfer</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700">
                      Notes
                    </label>
                    <textarea
                      value={paymentData.notes}
                      disabled={submittingPayment}
                      onChange={(e) =>
                        setPaymentData({
                          ...paymentData,
                          notes: e.target.value,
                        })
                      }
                      rows={3}
                      className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>

                  <div className="flex justify-end space-x-3 pt-4">
                    <button
                      type="button"
                      disabled={submittingPayment}
                      onClick={() => {
                        setShowPaymentForm(false);
                        setSelectedExpenseForPayment(null);
                        setSubmittingPayment(false);
                        setPaymentData({
                          amount: "",
                          date: new Date().toISOString().split("T")[0],
                          paymentMethod: "cash",
                          paymentAccountId: "",
                          notes: "",
                        });
                      }}
                      className={`px-4 py-2 border border-gray-300 rounded-md ${
                        submittingPayment
                          ? "text-gray-400 cursor-not-allowed"
                          : "text-gray-700 hover:bg-gray-50"
                      }`}
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={submittingPayment}
                      className={`px-4 py-2 text-white rounded-md ${
                        submittingPayment
                          ? "bg-gray-400 cursor-not-allowed"
                          : "bg-green-600 hover:bg-green-700"
                      }`}
                    >
                      {submittingPayment ? "Processing..." : "Pay Expense"}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        )}

        {/* Category Manager Modal */}
        {showCategoryManager && (
          <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
            <div className="relative top-20 mx-auto p-5 border w-11/12 md:w-3/4 lg:w-2/3 shadow-lg rounded-md bg-white">
              <div className="mt-3">
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-lg font-medium text-gray-900">
                    {editingCategory
                      ? "Edit Category"
                      : "Manage Expense Categories"}
                  </h3>
                  <button
                    onClick={() => {
                      setShowCategoryManager(false);
                      setEditingCategory(null);
                      setCategoryFormData({ name: "", description: "" });
                    }}
                    className="text-gray-400 hover:text-gray-600"
                  >
                    <span className="sr-only">Close</span>
                    <svg
                      className="h-6 w-6"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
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

                {/* Category Form */}
                <div className="mb-6 p-4 bg-gray-50 rounded-md">
                  <h4 className="text-sm font-medium text-gray-700 mb-3">
                    {editingCategory ? "Edit Category" : "Add New Category"}
                  </h4>
                  <div className="space-y-3">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Category Name *
                      </label>
                      <input
                        type="text"
                        value={categoryFormData.name}
                        onChange={(e) =>
                          setCategoryFormData({
                            ...categoryFormData,
                            name: e.target.value,
                          })
                        }
                        placeholder="e.g., Office Supplies"
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Description (Optional)
                      </label>
                      <textarea
                        value={categoryFormData.description}
                        onChange={(e) =>
                          setCategoryFormData({
                            ...categoryFormData,
                            description: e.target.value,
                          })
                        }
                        placeholder="Category description"
                        rows={2}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      />
                    </div>
                    <div className="flex space-x-2">
                      {editingCategory ? (
                        <>
                          <button
                            onClick={handleEditCategory}
                            className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
                          >
                            Update Category
                          </button>
                          <button
                            onClick={() => {
                              setEditingCategory(null);
                              setCategoryFormData({
                                name: "",
                                description: "",
                              });
                            }}
                            className="px-4 py-2 bg-gray-300 text-gray-700 rounded-md hover:bg-gray-400"
                          >
                            Cancel
                          </button>
                        </>
                      ) : (
                        <button
                          onClick={handleAddCategory}
                          className="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700"
                        >
                          Add Category
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Categories List */}
                <div>
                  <h4 className="text-sm font-medium text-gray-700 mb-3">
                    Existing Categories
                  </h4>
                  {categories.length === 0 ? (
                    <p className="text-sm text-gray-500 text-center py-4">
                      No categories found. Add your first category above.
                    </p>
                  ) : (
                    <div className="space-y-2 max-h-96 overflow-y-auto">
                      {categories.map((category) => (
                        <div
                          key={category.id}
                          className="flex items-center justify-between p-3 bg-white border border-gray-200 rounded-md hover:bg-gray-50"
                        >
                          <div className="flex-1">
                            <div className="font-medium text-gray-900">
                              {category.name}
                            </div>
                            {category.description && (
                              <div className="text-sm text-gray-500 mt-1">
                                {category.description}
                              </div>
                            )}
                          </div>
                          <div className="flex space-x-2">
                            <button
                              onClick={() => startEditCategory(category)}
                              className="text-blue-600 hover:text-blue-800"
                              title="Edit"
                            >
                              <PencilIcon className="w-5 h-5" />
                            </button>
                            <button
                              onClick={() => handleDeleteCategory(category)}
                              className="text-red-600 hover:text-red-800"
                              title="Delete"
                            >
                              <TrashIcon className="w-5 h-5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Expense Form Modal */}
      <div>
        {showForm && (
          <div
            className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4"
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                setShowForm(false);
                setEditingExpense(null);
                setFormData({
                  title: "",
                  description: "",
                  amount: "",
                  category: "",
                  date: "",
                  paymentMethod: "",
                  status: "pending",
                  vendor: "",
                  receiptNumber: "",
                  notes: "",
                });
                setErrors({});
              }
            }}
          >
            <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] overflow-y-auto">
              <div className="p-6">
                <div className="flex items-center justify-between mb-6">
                  <h3 className="text-lg font-medium text-gray-900">
                    {editingExpense ? "Edit Expense" : "Add New Expense"}
                  </h3>
                  <button
                    onClick={() => {
                      setShowForm(false);
                      setEditingExpense(null);
                      setFormData({
                        title: "",
                        description: "",
                        amount: "",
                        category: "",
                        date: "",
                        paymentMethod: "",
                        status: "pending",
                        vendor: "",
                        receiptNumber: "",
                        notes: "",
                      });
                      setErrors({});
                    }}
                    className="text-gray-400 hover:text-gray-600 transition-colors duration-200"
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
                <form onSubmit={handleSubmit} className="space-y-6">
                  {/* Basic Information */}
                  <div className="border-b border-gray-200 pb-6">
                    <h4 className="text-md font-medium text-gray-900 mb-4 flex items-center">
                      <DocumentTextIcon className="w-5 h-5 mr-2" />
                      Basic Information
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Title *
                        </label>
                        <input
                          type="text"
                          maxLength="100"
                          value={formData.title}
                          onChange={(e) =>
                            handleInputChange("title", e.target.value)
                          }
                          className={`w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all duration-200 ${
                            errors.title ? "border-red-500" : "border-gray-300"
                          }`}
                          placeholder="Enter expense title"
                        />
                        <p className="mt-1 text-xs text-gray-500">
                          {formData.title.length}/100 characters
                        </p>
                        {errors.title && (
                          <p className="mt-1 text-sm text-red-600">
                            {errors.title}
                          </p>
                        )}
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Amount *
                        </label>
                        <div className="relative">
                          <span className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-500">
                            <formatCurrency />
                          </span>
                          <input
                            type="number"
                            step="1"
                            min="0"
                            max="999999999"
                            value={formData.amount}
                            onChange={(e) => {
                              const value = e.target.value;
                              // Prevent negative values and enforce max limit
                              if (
                                parseFloat(value) >= 0 &&
                                parseFloat(value) <= 999999999
                              ) {
                                handleInputChange("amount", value);
                              }
                            }}
                            onKeyDown={(e) => {
                              // Prevent negative sign and multiple decimal points
                              if (
                                e.key === "-" ||
                                (e.key === "." && formData.amount.includes("."))
                              ) {
                                e.preventDefault();
                              }
                            }}
                            className={`w-full pl-8 pr-3 py-2 border rounded-md focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all duration-200 ${
                              errors.amount
                                ? "border-red-500"
                                : "border-gray-300"
                            }`}
                            placeholder="Enter amount"
                          />
                        </div>
                        {errors.amount && (
                          <p className="mt-1 text-sm text-red-600">
                            {errors.amount}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="mt-4">
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Description
                      </label>
                      <textarea
                        value={formData.description}
                        onChange={(e) =>
                          handleInputChange("description", e.target.value)
                        }
                        rows={3}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all duration-200"
                        placeholder="Enter expense description"
                      />
                    </div>
                  </div>

                  {/* Category and Payment */}
                  <div className="border-b border-gray-200 pb-6">
                    <h4 className="text-md font-medium text-gray-900 mb-4 flex items-center">
                      <TagIcon className="w-5 h-5 mr-2" />
                      Category and Payment
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <label className="block text-sm font-medium text-gray-700">
                            Category *
                          </label>
                          <button
                            type="button"
                            onClick={openCategoryManager}
                            className="text-xs text-blue-600 hover:text-blue-800 font-medium flex items-center"
                          >
                            <TagIcon className="w-4 h-4 mr-1" />
                            Manage Categories
                          </button>
                        </div>
                        <select
                          value={formData.category}
                          onChange={(e) =>
                            handleInputChange("category", e.target.value)
                          }
                          className={`w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all duration-200 ${
                            errors.category
                              ? "border-red-500"
                              : "border-gray-300"
                          }`}
                        >
                          <option value="">Select Category</option>
                          {categories.map((category) => (
                            <option key={category.id} value={category.name}>
                              {category.name}
                            </option>
                          ))}
                        </select>
                        {errors.category && (
                          <p className="mt-1 text-sm text-red-600">
                            {errors.category}
                          </p>
                        )}
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Payment Type *
                        </label>
                        <select
                          value={formData.paymentType}
                          onChange={(e) =>
                            handleInputChange("paymentType", e.target.value)
                          }
                          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all duration-200"
                        >
                          <option value="credit">Credit (Pay Later)</option>
                          <option value="paynow">Pay Now</option>
                        </select>
                      </div>
                    </div>

                    {/* Payment Account Selection - Only shown when Pay Now is selected */}
                    {formData.paymentType === "paynow" && (
                      <div className="mt-4">
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Payment Account *
                        </label>
                        <select
                          value={formData.paymentAccountId}
                          onChange={(e) => {
                            const accountId = e.target.value;
                            // Automatically set payment method based on account selection
                            let paymentMethod = "cash";
                            if (accountId !== "cash") {
                              paymentMethod = "bank_transfer";
                            }
                            handleInputChange("paymentAccountId", accountId);
                            handleInputChange("paymentMethod", paymentMethod);
                          }}
                          className={`w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all duration-200 ${
                            errors.paymentAccountId
                              ? "border-red-500"
                              : "border-gray-300"
                          }`}
                        >
                          <option value="">Select Payment Account</option>
                          <option value="cash">
                            💵 Cash (Balance: {formatCurrency(cashBalance)})
                          </option>
                          {bankAccounts
                            .filter((acc) => {
                              // Exclude cash accounts since we have a dedicated Cash option above
                              const accountType =
                                acc.account_type || acc.accountType;
                              return accountType !== "cash";
                            })
                            .map((acc) => {
                              const accountName =
                                acc.accountName || acc.name || "Bank Account";
                              const bankName = acc.bankName || "";
                              const balance =
                                parseFloat(acc.current_balance) ||
                                parseFloat(acc.currentBalance) ||
                                0;
                              return (
                                <option key={acc.id} value={acc.id}>
                                  🏦 {accountName}
                                  {bankName
                                    ? " - " + bankName
                                    : ""} (Balance: {formatCurrency(balance)})
                                </option>
                              );
                            })}
                        </select>
                        {errors.paymentAccountId && (
                          <p className="mt-1 text-sm text-red-600">
                            {errors.paymentAccountId}
                          </p>
                        )}
                        {formData.paymentAccountId && (
                          <p className="mt-1 text-sm text-blue-600">
                            ✓ Paying from:{" "}
                            {formData.paymentAccountId === "cash"
                              ? "Cash"
                              : bankAccounts.find(
                                  (acc) => acc.id == formData.paymentAccountId,
                                )?.accountName ||
                                bankAccounts.find(
                                  (acc) => acc.id == formData.paymentAccountId,
                                )?.name ||
                                "Bank Account"}
                          </p>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Date and Vendor */}
                  <div className="border-b border-gray-200 pb-6">
                    <h4 className="text-md font-medium text-gray-900 mb-4 flex items-center">
                      <CalendarIcon className="w-5 h-5 mr-2" />
                      Date and Vendor Information
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Date *
                        </label>
                        <input
                          type="date"
                          value={formData.date}
                          onChange={(e) =>
                            handleInputChange("date", e.target.value)
                          }
                          className={`w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all duration-200 ${
                            errors.date ? "border-red-500" : "border-gray-300"
                          }`}
                        />
                        {errors.date && (
                          <p className="mt-1 text-sm text-red-600">
                            {errors.date}
                          </p>
                        )}
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Vendor
                        </label>
                        <input
                          type="text"
                          value={formData.vendor}
                          onChange={(e) =>
                            handleInputChange("vendor", e.target.value)
                          }
                          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all duration-200"
                          placeholder="Vendor name"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Receipt Number
                        </label>
                        <input
                          type="text"
                          value={formData.receiptNumber}
                          onChange={(e) =>
                            handleInputChange("receiptNumber", e.target.value)
                          }
                          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all duration-200"
                          placeholder="Receipt number"
                        />
                      </div>
                    </div>
                    <div className="mt-4">
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Notes
                      </label>
                      <textarea
                        value={formData.notes}
                        onChange={(e) =>
                          handleInputChange("notes", e.target.value)
                        }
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
                        setEditingExpense(null);
                        setFormData({
                          title: "",
                          description: "",
                          amount: "",
                          category: "",
                          date: "",
                          paymentMethod: "",
                          paymentType: "credit",
                          paymentAccountId: "",
                          status: "pending",
                          vendor: "",
                          receiptNumber: "",
                          notes: "",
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
                      {editingExpense ? "Update Expense" : "Add Expense"}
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

export default withConfirmDialog(Expenses);
