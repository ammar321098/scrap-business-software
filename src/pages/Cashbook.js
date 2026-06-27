import React, { useState, useEffect } from "react";
import { formatCurrency, formatCurrencyCompact } from "../utils/currency";
import {
  PlusIcon,
  PencilIcon,
  TrashIcon,
  MagnifyingGlassIcon,
  BanknotesIcon,
  ArrowTrendingUpIcon,
  ArrowTrendingDownIcon,
  ChartBarIcon,
  Cog6ToothIcon,
  XMarkIcon,
  InformationCircleIcon,
} from "@heroicons/react/24/outline";

const MOVEMENT_TYPES = [
  "Income",
  "Expense",
  "Transfer In",
  "Transfer Out",
  "Adjustment",
];
const CASHBOOK_MANAGED_TYPES = [
  "Income",
  "Transfer In",
  "Transfer Out",
  "Adjustment",
]; // Expense uses expense_categories (managed in Expenses)

const Cashbook = () => {
  const [cashMovements, setCashMovements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingMovement, setEditingMovement] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedType, setSelectedType] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [dateRange, setDateRange] = useState({ start: "", end: "" });
  const [errors, setErrors] = useState({});
  const [viewMode, setViewMode] = useState("list"); // 'list' or 'summary'
  const [showCategoryManager, setShowCategoryManager] = useState(false);
  const [editingCategoryId, setEditingCategoryId] = useState(null);
  const [editingCategoryName, setEditingCategoryName] = useState("");
  const [newCategoryNames, setNewCategoryNames] = useState({
    Income: "",
    "Transfer In": "",
    "Transfer Out": "",
    Adjustment: "",
  });
  const [showUsageGuide, setShowUsageGuide] = useState(false);
  const [defaultOpeningBalanceInput, setDefaultOpeningBalanceInput] =
    useState("");
  const [savingDefaultOpening, setSavingDefaultOpening] = useState(false);

  // Dynamic from DB: bank accounts, expense categories (Expense type), cashbook categories (other types), company settings
  const [bankAccounts, setBankAccounts] = useState([]);
  const [expenseCategories, setExpenseCategories] = useState([]);
  const [cashbookCategories, setCashbookCategories] = useState([]);
  const [companySettings, setCompanySettings] = useState({});

  const [formData, setFormData] = useState({
    type: "",
    category: "",
    amount: "",
    description: "",
    date: "",
    reference: "",
    accountId: "",
    notes: "",
  });

  // Build categories by type: Expense from expense_categories, others from cashbook_categories
  const categories = React.useMemo(() => {
    const expenseNames = (expenseCategories || [])
      .map((c) => c.name || c.category)
      .filter(Boolean);
    const byType = {
      Income: [],
      Expense: expenseNames.length ? expenseNames : ["Other Expenses"],
      "Transfer In": [],
      "Transfer Out": [],
      Adjustment: [],
    };
    (cashbookCategories || []).forEach((c) => {
      const t = c.type;
      const name = c.name || c.category;
      if (name && byType[t]) byType[t].push(name);
    });
    return byType;
  }, [expenseCategories, cashbookCategories]);

  useEffect(() => {
    loadAll();
  }, []);

  const loadAll = async () => {
    setLoading(true);
    try {
      if (window.electronAPI) {
        const [movements, accounts, expCats, cbCats, settings] =
          await Promise.all([
            window.electronAPI.storageGetAll("cash_movements").catch(() => []),
            window.electronAPI.getBankAccounts?.().catch(() => []),
            window.electronAPI
              .storageGetAll("expense_categories")
              .catch(() => []),
            window.electronAPI.getCashbookCategories?.().catch(() => []),
            window.electronAPI.storageGetCompanySettings?.().catch(() => ({})),
          ]);
        setCashMovements(movements || []);
        setBankAccounts(accounts || []);
        setExpenseCategories(expCats || []);
        setCashbookCategories(cbCats || []);
        setCompanySettings(settings || {});
        const cb = settings?.cashbook_opening_balance;
        setDefaultOpeningBalanceInput(
          cb != null && cb !== "" ? String(cb) : "",
        );
      } else {
        setCashMovements([]);
        setBankAccounts([]);
        setExpenseCategories([]);
        setCashbookCategories([]);
        setCompanySettings({});
      }
    } catch (error) {
      console.error("Error loading cashbook data:", error);
    } finally {
      setLoading(false);
    }
  };

  const loadCashMovements = () => loadAll();

  const handleAddCashbookCategory = async (movementType, name) => {
    const trimmed = (name || "").trim();
    if (!trimmed) return;
    try {
      if (window.electronAPI) {
        const maxOrder = Math.max(
          0,
          ...(cashbookCategories || [])
            .filter((c) => c.type === movementType)
            .map((c) => c.sort_order ?? 0),
        );
        await window.electronAPI.storageCreate("cashbook_categories", {
          type: movementType,
          name: trimmed,
          sort_order: maxOrder + 1,
        });
        setNewCategoryNames((prev) => ({ ...prev, [movementType]: "" }));
        await loadAll();
      }
    } catch (e) {
      console.error("Error adding category:", e);
    }
  };

  const handleUpdateCashbookCategory = async (id) => {
    const name = (editingCategoryName || "").trim();
    if (!name) return;
    try {
      if (window.electronAPI) {
        await window.electronAPI.storageUpdate("cashbook_categories", id, {
          name,
        });
        setEditingCategoryId(null);
        setEditingCategoryName("");
        await loadAll();
      }
    } catch (e) {
      console.error("Error updating category:", e);
    }
  };

  const handleDeleteCashbookCategory = async (id) => {
    if (
      !window.confirm(
        "Delete this category? Movements using it will keep the category name as text.",
      )
    )
      return;
    try {
      if (window.electronAPI) {
        await window.electronAPI.storageDelete("cashbook_categories", id);
        setEditingCategoryId(null);
        setEditingCategoryName("");
        await loadAll();
      }
    } catch (e) {
      console.error("Error deleting category:", e);
    }
  };

  const validateForm = () => {
    const newErrors = {};

    // Required field validation
    if (!formData.type) newErrors.type = "Movement type is required";
    if (!formData.category) newErrors.category = "Category is required";
    if (!formData.amount) newErrors.amount = "Amount is required";
    if (!formData.description.trim())
      newErrors.description = "Description is required";
    if (!formData.date) newErrors.date = "Date is required";

    // Amount validation
    if (
      formData.amount &&
      (isNaN(formData.amount) || parseFloat(formData.amount) <= 0)
    ) {
      newErrors.amount = "Please enter a valid amount greater than 0";
    }

    // Date validation
    if (formData.date && new Date(formData.date) > new Date()) {
      newErrors.date = "Date cannot be in the future";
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
      if (editingMovement) {
        // Update existing movement
        if (window.electronAPI) {
          const updatePayload = {
            type: formData.type,
            category: formData.category,
            amount: parseFloat(formData.amount) || 0,
            description: formData.description,
            date: formData.date,
            reference: formData.reference || "",
            notes: formData.notes || "",
            account_id: formData.accountId ? Number(formData.accountId) : null,
          };
          const updatedMovement = await window.electronAPI.storageUpdate(
            "cash_movements",
            editingMovement.id,
            updatePayload,
          );
          const updatedMovements = cashMovements.map((movement) =>
            movement.id === editingMovement.id ? updatedMovement : movement,
          );
          setCashMovements(updatedMovements);
        } else {
          // Fallback for development
          const updatedMovements = cashMovements.map((movement) =>
            movement.id === editingMovement.id
              ? {
                  ...movement,
                  ...formData,
                  updated_at: new Date().toISOString(),
                }
              : movement,
          );
          setCashMovements(updatedMovements);
        }
      } else {
        // Add new movement – include account_id for link to bank/cash account
        const newMovementData = {
          type: formData.type,
          category: formData.category,
          amount: parseFloat(formData.amount) || 0,
          description: formData.description,
          date: formData.date,
          reference: formData.reference || "",
          notes: formData.notes || "",
          account_id: formData.accountId ? Number(formData.accountId) : null,
        };

        if (window.electronAPI) {
          const newMovement = await window.electronAPI.storageCreate(
            "cash_movements",
            newMovementData,
          );
          setCashMovements([...cashMovements, newMovement]);
        } else {
          const newMovement = {
            id: Date.now(),
            ...newMovementData,
            created_at: new Date().toISOString(),
          };
          setCashMovements([...cashMovements, newMovement]);
        }
      }

      setShowForm(false);
      setEditingMovement(null);
      setFormData({
        type: "",
        category: "",
        amount: "",
        description: "",
        date: "",
        reference: "",
        accountId: "",
        notes: "",
      });
      setErrors({});
    } catch (error) {
      console.error("Error saving cash movement:", error);
    }
  };

  const handleEdit = (movement) => {
    setEditingMovement(movement);
    setFormData({
      type: movement.type,
      category: movement.category,
      amount: movement.amount != null ? String(movement.amount) : "",
      description: movement.description || "",
      date: movement.date || "",
      reference: movement.reference || "",
      accountId:
        movement.account_id != null
          ? String(movement.account_id)
          : movement.accountId != null
            ? String(movement.accountId)
            : "",
      notes: movement.notes || "",
    });
    setErrors({});
    setShowForm(true);
  };

  const handleDelete = async (movementId) => {
    if (window.confirm("Are you sure you want to delete this cash movement?")) {
      try {
        if (window.electronAPI) {
          await window.electronAPI.storageDelete("cash_movements", movementId);
        }
        setCashMovements(
          cashMovements.filter((movement) => movement.id !== movementId),
        );
      } catch (error) {
        console.error("Error deleting cash movement:", error);
      }
    }
  };

  const handleInputChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));

    // Clear error when user starts typing
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: "" }));
    }

    // Reset category when type changes
    if (field === "type") {
      setFormData((prev) => ({ ...prev, [field]: value, category: "" }));
    }
  };

  const filteredMovements = cashMovements.filter((movement) => {
    const matchesSearch =
      movement.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
      movement.reference.toLowerCase().includes(searchTerm.toLowerCase()) ||
      movement.notes.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesType = !selectedType || movement.type === selectedType;
    const matchesCategory =
      !selectedCategory || movement.category === selectedCategory;
    const matchesDateRange =
      !dateRange.start ||
      !dateRange.end ||
      (new Date(movement.date) >= new Date(dateRange.start) &&
        new Date(movement.date) <= new Date(dateRange.end));
    return matchesSearch && matchesType && matchesCategory && matchesDateRange;
  });

  // Calculate financial summary
  const totalIncome = filteredMovements
    .filter((m) => m.type === "Income")
    .reduce((sum, m) => sum + m.amount, 0);

  const totalExpenses = filteredMovements
    .filter((m) => m.type === "Expense")
    .reduce((sum, m) => sum + m.amount, 0);

  const totalTransfersIn = filteredMovements
    .filter((m) => m.type === "Transfer In")
    .reduce((sum, m) => sum + m.amount, 0);

  const totalTransfersOut = filteredMovements
    .filter((m) => m.type === "Transfer Out")
    .reduce((sum, m) => sum + m.amount, 0);

  const netCashFlow =
    totalIncome + totalTransfersIn - totalExpenses - totalTransfersOut;

  // Opening balance: from latest "Opening Balance" adjustment in DB, or from Settings (Cashbook default), or 0
  const openingBalance = React.useMemo(() => {
    const openingEntries = cashMovements.filter(
      (m) =>
        m.type === "Adjustment" &&
        (m.category === "Opening Balance" || m.category === "Opening balance"),
    );
    if (openingEntries.length > 0) {
      const latest = openingEntries.sort(
        (a, b) => new Date(b.date || 0) - new Date(a.date || 0),
      )[0];
      return parseFloat(latest.amount) || 0;
    }
    const fromSettings = companySettings.cashbook_opening_balance;
    if (fromSettings != null && fromSettings !== "")
      return parseFloat(fromSettings) || 0;
    return 0;
  }, [cashMovements, companySettings]);

  // Current balance (Cash in Hand): from system bank_accounts (cash type) – matches Dashboard/rest of app
  const cashInHandFromSystem = React.useMemo(() => {
    const cashAccounts = (bankAccounts || []).filter(
      (acc) => (acc.account_type || acc.accountType) === "cash",
    );
    return cashAccounts.reduce(
      (sum, acc) =>
        sum + (parseFloat(acc.current_balance ?? acc.currentBalance) || 0),
      0,
    );
  }, [bankAccounts]);

  const currentBalance = cashInHandFromSystem;
  const periodBalance = openingBalance + netCashFlow;

  // Category breakdown
  const categoryBreakdown = {};
  filteredMovements.forEach((movement) => {
    if (!categoryBreakdown[movement.category]) {
      categoryBreakdown[movement.category] = 0;
    }
    if (movement.type === "Income" || movement.type === "Transfer In") {
      categoryBreakdown[movement.category] += movement.amount;
    } else {
      categoryBreakdown[movement.category] -= movement.amount;
    }
  });

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  return (
    <>
      <div className="space-y-8">
        {/* Header: title left, actions right */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Cashbook</h1>
            <p className="mt-0.5 text-sm text-gray-500">
              Track and manage your cash flow
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowUsageGuide(!showUsageGuide)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-amber-700 bg-amber-50 border border-amber-200 rounded-lg hover:bg-amber-100 transition-colors"
            >
              <InformationCircleIcon className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">When to use</span>
            </button>
            <button
              onClick={() =>
                setViewMode(viewMode === "list" ? "summary" : "list")
              }
              className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-gray-600 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
            >
              {viewMode === "list" ? "Summary" : "List"}
            </button>
            <button
              onClick={() => setShowCategoryManager(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-gray-600 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
            >
              <Cog6ToothIcon className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">Categories</span>
            </button>
            <button
              onClick={() => setShowForm(true)}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 shadow-sm transition-colors"
            >
              <PlusIcon className="w-4 h-4 shrink-0" />
              Add Movement
            </button>
          </div>
        </div>

        {/* Avoid double-counting guide */}
        {showUsageGuide && (
          <div className="rounded-xl border border-amber-200 bg-amber-50/90 p-5 text-sm text-amber-900">
            <h3 className="font-semibold mb-2 flex items-center gap-2">
              <InformationCircleIcon className="w-5 h-5 text-amber-600" />
              Avoid double-counting in reports & ledger
            </h3>
            <p className="mb-3">
              Record each real-world event in <strong>one place only</strong>.
              Using both for the same event will double-count in Cash Flow,
              Ledger, and Dashboard.
            </p>
            <ul className="space-y-2 list-disc list-inside">
              <li>
                <strong>Transfer In vs Add balance:</strong> Use{" "}
                <em>Transactions → Manual → Add Balance</em> when you are
                updating the actual cash/bank account balance. Use Cashbook{" "}
                <em>Transfer In</em> only for inflows you are{" "}
                <strong>not</strong> recording as Add balance (e.g. loan
                received, noted in diary only). Do not record the same deposit
                in both.
              </li>
              <li>
                <strong>Transfer Out vs Expenses:</strong> Use Cashbook{" "}
                <em>Transfer Out</em> for money moving out that is{" "}
                <strong>not</strong> a business expense (e.g. withdrawal, loan
                repayment). For actual expenses (rent, salary, supplies), use
                the <em>Expenses</em> module (or Transaction Center). Do not
                record the same payment as both Transfer Out and an Expense.
              </li>
              <li>
                <strong>Cashbook Expense vs Expenses module:</strong> Use{" "}
                <strong>one or the other</strong> for the same spend. If you
                record &quot;Rent 10,000&quot; in Expenses, do not also add
                &quot;Expense: Rent 10,000&quot; in Cashbook — that would
                double-count in reports.
              </li>
              <li>
                <strong>Income vs Sales:</strong> Record sales in <em>Sales</em>
                . Use Cashbook <em>Income</em> only for{" "}
                <strong>non-sale</strong> income (e.g. commission, interest,
                refund, other income). Do not duplicate a sale as Cashbook
                Income.
              </li>
            </ul>
            <button
              type="button"
              onClick={() => setShowUsageGuide(false)}
              className="mt-2 text-amber-700 underline hover:no-underline"
            >
              Close
            </button>
          </div>
        )}

        {/* Manage categories modal */}
        {showCategoryManager && (
          <div className="fixed inset-0 z-50 overflow-y-auto">
            <div className="flex min-h-full items-center justify-center p-4">
              <div
                className="fixed inset-0 bg-black/50"
                onClick={() => setShowCategoryManager(false)}
              />
              <div className="relative bg-white rounded-xl shadow-xl max-w-2xl w-full max-h-[90vh] overflow-hidden flex flex-col">
                <div className="flex items-center justify-between p-4 border-b border-gray-200">
                  <h2 className="text-lg font-semibold text-gray-900">
                    Movement types & categories
                  </h2>
                  <button
                    onClick={() => setShowCategoryManager(false)}
                    className="p-1 rounded hover:bg-gray-100"
                  >
                    <XMarkIcon className="w-6 h-6 text-gray-500" />
                  </button>
                </div>
                <div className="p-4 overflow-y-auto flex-1 space-y-6">
                  <p className="text-sm text-gray-600">
                    <strong>Expense</strong> categories are managed in the
                    Expenses module. Below you can add, edit, or remove
                    categories for Income, Transfer In, Transfer Out, and
                    Adjustment.
                  </p>
                  {CASHBOOK_MANAGED_TYPES.map((movementType) => {
                    const typeCategories = (cashbookCategories || [])
                      .filter((c) => c.type === movementType)
                      .sort(
                        (a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0),
                      );
                    return (
                      <div
                        key={movementType}
                        className="border border-gray-200 rounded-lg p-4"
                      >
                        <h3 className="text-sm font-medium text-gray-900 mb-3">
                          {movementType}
                        </h3>
                        <div className="flex flex-wrap gap-2 mb-3">
                          {typeCategories.map((cat) => (
                            <div
                              key={cat.id}
                              className="inline-flex items-center gap-1 bg-gray-100 rounded-md px-2 py-1 text-sm"
                            >
                              {editingCategoryId === cat.id ? (
                                <>
                                  <input
                                    type="text"
                                    value={editingCategoryName}
                                    onChange={(e) =>
                                      setEditingCategoryName(e.target.value)
                                    }
                                    className="w-32 border border-gray-300 rounded px-2 py-0.5 text-sm"
                                    autoFocus
                                  />
                                  <button
                                    onClick={() =>
                                      handleUpdateCashbookCategory(cat.id)
                                    }
                                    className="text-green-600 hover:underline text-xs"
                                  >
                                    Save
                                  </button>
                                  <button
                                    onClick={() => {
                                      setEditingCategoryId(null);
                                      setEditingCategoryName("");
                                    }}
                                    className="text-gray-500 hover:underline text-xs"
                                  >
                                    Cancel
                                  </button>
                                </>
                              ) : (
                                <>
                                  <span>{cat.name || cat.category}</span>
                                  <button
                                    onClick={() => {
                                      setEditingCategoryId(cat.id);
                                      setEditingCategoryName(
                                        cat.name || cat.category || "",
                                      );
                                    }}
                                    className="text-blue-600 hover:underline"
                                    title="Edit"
                                  >
                                    <PencilIcon className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    onClick={() =>
                                      handleDeleteCashbookCategory(cat.id)
                                    }
                                    className="text-red-600 hover:underline"
                                    title="Delete"
                                  >
                                    <TrashIcon className="w-3.5 h-3.5" />
                                  </button>
                                </>
                              )}
                            </div>
                          ))}
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            type="text"
                            placeholder="New category name"
                            value={newCategoryNames[movementType] ?? ""}
                            onChange={(e) =>
                              setNewCategoryNames((prev) => ({
                                ...prev,
                                [movementType]: e.target.value,
                              }))
                            }
                            className="border border-gray-300 rounded px-2 py-1 text-sm w-40"
                          />
                          <button
                            onClick={() =>
                              handleAddCashbookCategory(
                                movementType,
                                newCategoryNames[movementType],
                              )
                            }
                            disabled={
                              !(newCategoryNames[movementType] || "").trim()
                            }
                            className="px-2 py-1 bg-blue-600 text-white rounded text-sm hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            Add
                          </button>
                        </div>
                      </div>
                    );
                  })}
                  <p className="text-xs text-gray-500">
                    Changes apply immediately. Expense categories are in
                    Settings / Expenses.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Summary cards – unified height and spacing */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm hover:shadow transition-shadow">
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-lg bg-amber-100 shrink-0">
                <ChartBarIcon className="w-5 h-5 text-amber-600" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">
                  Opening balance
                </p>
                <p
                  className={`mt-0.5 text-lg font-semibold ${openingBalance >= 0 ? "text-gray-900" : "text-red-600"}`}
                >
                  {formatCurrencyCompact(openingBalance)}
                </p>
                <p className="mt-0.5 text-xs text-gray-400">
                  From adjustment or default
                </p>
              </div>
            </div>
          </div>
          <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm hover:shadow transition-shadow">
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-lg bg-green-100 shrink-0">
                <ArrowTrendingUpIcon className="w-5 h-5 text-green-600" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">
                  Total Income
                </p>
                <p className="mt-0.5 text-lg font-semibold text-green-600">
                  {formatCurrencyCompact(totalIncome)}
                </p>
              </div>
            </div>
          </div>
          <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm hover:shadow transition-shadow">
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-lg bg-red-100 shrink-0">
                <ArrowTrendingDownIcon className="w-5 h-5 text-red-600" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">
                  Total Expenses
                </p>
                <p className="mt-0.5 text-lg font-semibold text-red-600">
                  {formatCurrencyCompact(totalExpenses)}
                </p>
              </div>
            </div>
          </div>
          <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm hover:shadow transition-shadow">
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-lg bg-blue-100 shrink-0">
                <BanknotesIcon className="w-5 h-5 text-blue-600" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">
                  Cash in Hand
                </p>
                <p
                  className={`mt-0.5 text-lg font-semibold ${currentBalance >= 0 ? "text-green-600" : "text-red-600"}`}
                >
                  {formatCurrencyCompact(currentBalance)}
                </p>
                <p className="mt-0.5 text-xs text-gray-400">
                  From bank/cash accounts
                </p>
              </div>
            </div>
          </div>
          <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm hover:shadow transition-shadow">
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-lg bg-purple-100 shrink-0">
                <ChartBarIcon className="w-5 h-5 text-purple-600" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">
                  Net Cash Flow
                </p>
                <p
                  className={`mt-0.5 text-lg font-semibold ${netCashFlow >= 0 ? "text-green-600" : "text-red-600"}`}
                >
                  {formatCurrencyCompact(netCashFlow)}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Default opening balance – compact row */}
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-gray-200 bg-gray-50/80 px-4 py-3">
          <span className="text-sm text-gray-600">Default opening balance</span>
          <input
            type="number"
            step="0.01"
            min="0"
            value={defaultOpeningBalanceInput}
            onChange={(e) => setDefaultOpeningBalanceInput(e.target.value)}
            className="w-28 px-3 py-1.5 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white"
            placeholder="0"
          />
          <button
            type="button"
            disabled={savingDefaultOpening}
            onClick={async () => {
              if (!window.electronAPI?.storageUpdateCompanySettings) return;
              setSavingDefaultOpening(true);
              try {
                const val = defaultOpeningBalanceInput.trim();
                await window.electronAPI.storageUpdateCompanySettings({
                  cashbook_opening_balance: val === "" ? null : parseFloat(val),
                });
                setCompanySettings((prev) => ({
                  ...prev,
                  cashbook_opening_balance: val === "" ? null : parseFloat(val),
                }));
              } catch (e) {
                console.error("Failed to save default opening balance:", e);
              } finally {
                setSavingDefaultOpening(false);
              }
            }}
            className="px-3 py-1.5 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50"
          >
            {savingDefaultOpening ? "Saving…" : "Save"}
          </button>
          <span className="text-xs text-gray-500">
            Used when no &quot;Opening Balance&quot; adjustment is recorded.
          </span>
        </div>

        {/* Cash movements: section title + filters */}
        <div>
          <div className="flex flex-col gap-4 mb-4">
            <h2 className="text-base font-semibold text-gray-900">
              Cash movements
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <div className="relative">
                <MagnifyingGlassIcon className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input
                  type="text"
                  placeholder="Search..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full px-2 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
              <select
                value={selectedType}
                onChange={(e) => setSelectedType(e.target.value)}
                className="px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              >
                <option value="">All Types</option>
                {MOVEMENT_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              >
                <option value="">All Categories</option>
                {[...new Set(Object.values(categories).flat())]
                  .filter(Boolean)
                  .map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
              </select>
              <input
                type="date"
                value={dateRange.start}
                onChange={(e) =>
                  setDateRange({ ...dateRange, start: e.target.value })
                }
                className="px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
              <input
                type="date"
                value={dateRange.end}
                onChange={(e) =>
                  setDateRange({ ...dateRange, end: e.target.value })
                }
                className="px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>
          </div>

          {/* Summary View */}
          {viewMode === "summary" && (
            <div className="bg-white rounded-lg shadow-lg border border-gray-200 p-6">
              <h3 className="text-lg font-medium text-gray-900 mb-6">
                Financial Summary
              </h3>

              {/* Category Breakdown */}
              <div className="mb-8">
                <h4 className="text-md font-medium text-gray-900 mb-4">
                  Category Breakdown
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {Object.entries(categoryBreakdown).map(
                    ([category, amount]) => (
                      <div key={category} className="bg-gray-50 p-4 rounded-lg">
                        <div className="flex justify-between items-center">
                          <span className="text-sm font-medium text-gray-700">
                            {category}
                          </span>
                          <span
                            className={`text-sm font-bold ${amount >= 0 ? "text-green-600" : "text-red-600"}`}
                          >
                            {formatCurrency(Math.abs(amount))}
                          </span>
                        </div>
                        <div className="mt-2">
                          <div className="w-full bg-gray-200 rounded-full h-2">
                            <div
                              className={`h-2 rounded-full ${amount >= 0 ? "bg-green-500" : "bg-red-500"}`}
                              style={{
                                width: `${Math.min((Math.abs(amount) / Math.max(...Object.values(categoryBreakdown).map(Math.abs))) * 100, 100)}%`,
                              }}
                            ></div>
                          </div>
                        </div>
                      </div>
                    ),
                  )}
                </div>
              </div>

              {/* Monthly Trend */}
              <div>
                <h4 className="text-md font-medium text-gray-900 mb-4">
                  Monthly Cash Flow Trend
                </h4>
                <div className="bg-gray-50 p-4 rounded-lg">
                  <p className="text-sm text-gray-600">
                    Chart visualization would go here
                  </p>
                  <p className="text-xs text-gray-500 mt-2">
                    Showing cash flow trends over the selected period
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Cash Movements Table */}
          <div className="bg-white rounded-xl border border-gray-200 overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Movement
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Type
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Amount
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
                  {filteredMovements.map((movement) => (
                    <tr
                      key={movement.id}
                      className="hover:bg-gray-50 transition-colors duration-150"
                    >
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center">
                          <div className="flex-shrink-0 h-10 w-10">
                            <div
                              className={`h-10 w-10 rounded-full flex items-center justify-center ${
                                movement.type === "Income" ||
                                movement.type === "Transfer In"
                                  ? "bg-green-100"
                                  : "bg-red-100"
                              }`}
                            >
                              <BanknotesIcon
                                className={`w-5 h-5 ${
                                  movement.type === "Income" ||
                                  movement.type === "Transfer In"
                                    ? "text-green-600"
                                    : "text-red-600"
                                }`}
                              />
                            </div>
                          </div>
                          <div className="ml-4">
                            <div className="text-sm font-medium text-gray-900">
                              {movement.description}
                            </div>
                            <div className="text-sm text-gray-500">
                              {movement.reference}
                            </div>
                            <div className="text-sm text-gray-500">
                              {movement.notes}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="space-y-1">
                          <span
                            className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                              movement.type === "Income"
                                ? "bg-green-100 text-green-800"
                                : movement.type === "Expense"
                                  ? "bg-red-100 text-red-800"
                                  : movement.type === "Transfer In"
                                    ? "bg-blue-100 text-blue-800"
                                    : movement.type === "Transfer Out"
                                      ? "bg-purple-100 text-purple-800"
                                      : "bg-gray-100 text-gray-800"
                            }`}
                          >
                            {movement.type}
                          </span>
                          <div className="text-xs text-gray-500">
                            {movement.category}
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        <div
                          className={`font-medium ${
                            movement.type === "Income" ||
                            movement.type === "Transfer In"
                              ? "text-green-600"
                              : "text-red-600"
                          }`}
                        >
                          {formatCurrency(movement.amount)}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {new Date(movement.date).toLocaleDateString()}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                        <div className="flex space-x-2">
                          <button
                            onClick={() => handleEdit(movement)}
                            className="text-indigo-600 hover:text-indigo-900 transition-colors duration-150"
                            title="Edit Movement"
                          >
                            <PencilIcon className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDelete(movement.id)}
                            className="text-red-600 hover:text-red-900 transition-colors duration-150"
                            title="Delete Movement"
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
            {filteredMovements.length === 0 && (
              <div className="flex flex-col items-center justify-center py-16 px-4">
                <div className="w-14 h-14 rounded-full bg-gray-100 flex items-center justify-center mb-4">
                  <ChartBarIcon className="w-7 h-7 text-gray-400" />
                </div>
                <h3 className="text-sm font-semibold text-gray-900">
                  No cash movements yet
                </h3>
                <p className="mt-1 text-sm text-gray-500 text-center max-w-sm">
                  {searchTerm || selectedType || selectedCategory
                    ? "No results match your filters. Try different criteria."
                    : "Record income, expenses, and transfers here. Add your first entry to get started."}
                </p>
                {!searchTerm && !selectedType && !selectedCategory && (
                  <button
                    onClick={() => setShowForm(true)}
                    className="mt-5 inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors"
                  >
                    <PlusIcon className="w-4 h-4" />
                    Add first movement
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Cash Movement Form */}
      <div>
        {showForm && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white p-6 rounded-lg shadow-lg border border-gray-200">
              <h3 className="text-lg font-medium text-gray-900 mb-6">
                {editingMovement
                  ? "Edit Cash Movement"
                  : "Add New Cash Movement"}
              </h3>
              <form onSubmit={handleSubmit} className="space-y-6">
                {/* Basic Information */}
                <div className="border-b border-gray-200 pb-6">
                  <h4 className="text-md font-medium text-gray-900 mb-4 flex items-center">
                    <BanknotesIcon className="w-5 h-5 mr-2" />
                    Basic Information
                  </h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Movement Type *
                      </label>
                      <select
                        value={formData.type}
                        onChange={(e) =>
                          handleInputChange("type", e.target.value)
                        }
                        className={`w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all duration-200 ${
                          errors.type ? "border-red-500" : "border-gray-300"
                        }`}
                      >
                        <option value="">Select Type</option>
                        {MOVEMENT_TYPES.map((type) => (
                          <option key={type} value={type}>
                            {type}
                          </option>
                        ))}
                      </select>
                      {errors.type && (
                        <p className="mt-1 text-sm text-red-600">
                          {errors.type}
                        </p>
                      )}
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Category *
                      </label>
                      <select
                        value={formData.category}
                        onChange={(e) =>
                          handleInputChange("category", e.target.value)
                        }
                        disabled={!formData.type}
                        className={`w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all duration-200 ${
                          errors.category ? "border-red-500" : "border-gray-300"
                        } ${!formData.type ? "bg-gray-100 cursor-not-allowed" : ""}`}
                      >
                        <option value="">Select Category</option>
                        {formData.type &&
                          categories[formData.type]?.map((category) => (
                            <option key={category} value={category}>
                              {category}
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
                        Amount *
                      </label>
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-500">
                          Rs
                        </span>
                        <input
                          type="number"
                          step="1"
                          value={formData.amount}
                          onChange={(e) =>
                            handleInputChange("amount", e.target.value)
                          }
                          className={`w-full pl-8 pr-3 py-2 border rounded-md focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all duration-200 ${
                            errors.amount ? "border-red-500" : "border-gray-300"
                          }`}
                          placeholder="0.00"
                        />
                      </div>
                      {errors.amount && (
                        <p className="mt-1 text-sm text-red-600">
                          {errors.amount}
                        </p>
                      )}
                    </div>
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
                  </div>
                </div>

                {/* Description and Reference */}
                <div className="border-b border-gray-200 pb-6">
                  <h4 className="text-md font-medium text-gray-900 mb-4">
                    Transaction Details
                  </h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Description *
                      </label>
                      <input
                        type="text"
                        value={formData.description}
                        onChange={(e) =>
                          handleInputChange("description", e.target.value)
                        }
                        className={`w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all duration-200 ${
                          errors.description
                            ? "border-red-500"
                            : "border-gray-300"
                        }`}
                        placeholder="Enter description"
                      />
                      {errors.description && (
                        <p className="mt-1 text-sm text-red-600">
                          {errors.description}
                        </p>
                      )}
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Reference
                      </label>
                      <input
                        type="text"
                        value={formData.reference}
                        onChange={(e) =>
                          handleInputChange("reference", e.target.value)
                        }
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all duration-200"
                        placeholder="Invoice/PO number"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Account (optional)
                      </label>
                      <select
                        value={formData.accountId}
                        onChange={(e) =>
                          handleInputChange("accountId", e.target.value)
                        }
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all duration-200"
                      >
                        <option value="">
                          No specific account (diary only, balance unchanged)
                        </option>
                        {(bankAccounts || []).map((acc) => (
                          <option key={acc.id} value={acc.id}>
                            {(acc.account_type || acc.accountType) === "cash"
                              ? "Cash"
                              : acc.bank_name || acc.bankName || "Bank"}{" "}
                            – {acc.name || acc.account_name || acc.id}
                          </option>
                        ))}
                      </select>
                      <p className="mt-1 text-xs text-gray-500">
                        Select an account to update its balance: cash in
                        increases it, cash out decreases it.
                      </p>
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
                      setEditingMovement(null);
                      setFormData({
                        type: "",
                        category: "",
                        amount: "",
                        description: "",
                        date: "",
                        reference: "",
                        accountId: "",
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
                    {editingMovement ? "Update Movement" : "Add Movement"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </>
  );
};

export default Cashbook;
