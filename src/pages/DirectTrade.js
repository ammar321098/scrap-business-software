import React, { useState, useEffect, useRef } from "react";
import { formatCurrency } from "../utils/currency";
import {
  PlusIcon,
  XMarkIcon,
  TrashIcon,
  EyeIcon,
  BanknotesIcon,
  PencilSquareIcon,
} from "@heroicons/react/24/outline";
import withConfirmDialog from "../components/withConfirmDialog";
import BalanceHelper from "../utils/balanceHelper";
import DirectTradeRecordsView from "./DirectTrade/DirectTradeRecords";

// Reusable amount input with quick-fill and clear UX
const AmountInput = ({
  label,
  value,
  onChange,
  maxAmount,
  hint = "Leave empty for full amount",
  required = false,
  placeholder,
}) => {
  const max = Math.round(maxAmount || 0);
  const hasValue = value !== "" && value !== undefined && value !== null;
  return (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-1">
        {label}
      </label>
      <div className="flex gap-2">
        <div className="relative flex-1">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm">
            Rs.
          </span>
          <input
            type="number"
            inputMode="numeric"
            min="0"
            step="1"
            required={required}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder || (max > 0 ? String(max) : "0")}
            className="w-full pl-10 pr-3 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-gray-900 placeholder-gray-400"
          />
        </div>
        {max > 0 && (
          <div className="flex gap-1">
            <button
              type="button"
              onClick={() => onChange(String(max))}
              className="px-3 py-2.5 text-sm font-medium text-purple-700 bg-purple-50 border border-purple-200 rounded-lg hover:bg-purple-100 transition-colors whitespace-nowrap"
            >
              Pay Full
            </button>
            {hasValue && (
              <button
                type="button"
                onClick={() => onChange("")}
                className="px-3 py-2.5 text-sm font-medium text-gray-600 bg-gray-100 border border-gray-200 rounded-lg hover:bg-gray-200 transition-colors"
                title="Clear"
              >
                Clear
              </button>
            )}
          </div>
        )}
      </div>
      {max > 0 && (
        <p className="text-xs text-gray-500 mt-1.5 flex items-center gap-1">
          <BanknotesIcon className="w-3.5 h-3.5" />
          {hint} — Max:{" "}
          <span className="font-medium text-gray-700">
            {formatCurrency(max)}
          </span>
        </p>
      )}
    </div>
  );
};

const DirectTrade = ({ confirmDialog }) => {
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingTrade, setEditingTrade] = useState(null);
  const [recordsRefreshTrigger, setRecordsRefreshTrigger] = useState(0);
  const [suppliers, setSuppliers] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [items, setItems] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [bankAccounts, setBankAccounts] = useState([]);
  const [cashBalance, setCashBalance] = useState(0);
  const [loading, setLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showSummaryModal, setShowSummaryModal] = useState(false);
  const confirmationInProgressRef = useRef(false);

  // Form state
  const [formData, setFormData] = useState({
    date: new Date().toISOString().split("T")[0],

    // Supplier/Purchase Section
    supplierId: "",
    supplierName: "",
    fromAddress: "",
    itemName: "",
    selectedItemId: "",
    isNewItem: false,
    purchaseRatePerKg: "",
    numberOfTrucks: 1,
    trucks: [{ vehicleNumber: "", weight: "", rent: "" }],

    // Customer/Sale Section
    customerId: "",
    customerName: "",
    toAddress: "",
    saleRatePerKg: "",

    // Transaction Information - scenario-based
    transactionScenario: "receive_and_pay", // receive_and_pay | receive_and_credit_supplier | credit_customer_and_pay | credit_both | customer_pay_supplier
    customerPaymentType: "receive_now", // receive_now | credit (when we receive from customer)
    customerPaymentAccountId: "",
    customerPaymentAmount: "",
    itemPaymentType: "credit", // pay_now | credit (when we pay supplier)
    itemPaymentAccountId: "",
    itemPaymentAmount: "",
    customerPayToSupplierAmount: "", // case 5 only

    rentPayer: "you", // you | customer | supplier | pay_from_customer | pay_from_supplier
    rentPaymentType: "credit", // pay_now or credit (only if business pays)
    rentPaymentAccountId: "",
    rentPaymentAmount: "",

    notes: "",
  });

  const [itemSearchTerm, setItemSearchTerm] = useState("");
  const [showItemSuggestions, setShowItemSuggestions] = useState(false);
  const [supplierSearchTerm, setSupplierSearchTerm] = useState("");
  const [showSupplierSuggestions, setShowSupplierSuggestions] = useState(false);
  const [customerSearchTerm, setCustomerSearchTerm] = useState("");
  const [showCustomerSuggestions, setShowCustomerSuggestions] = useState(false);

  const resetForm = () => {
    setFormData({
      date: new Date().toISOString().split("T")[0],
      supplierId: "",
      supplierName: "",
      fromAddress: "",
      itemName: "",
      selectedItemId: "",
      isNewItem: false,
      purchaseRatePerKg: "",
      numberOfTrucks: 1,
      trucks: [{ vehicleNumber: "", weight: "", rent: "" }],
      customerId: "",
      customerName: "",
      toAddress: "",
      saleRatePerKg: "",
      transactionScenario: "receive_and_pay",
      customerPaymentType: "receive_now",
      customerPaymentAccountId: "",
      customerPaymentAmount: "",
      itemPaymentType: "credit",
      itemPaymentAccountId: "",
      itemPaymentAmount: "",
      customerPayToSupplierAmount: "",
      rentPayer: "you",
      rentPaymentType: "credit",
      rentPaymentAccountId: "",
      rentPaymentAmount: "",
      notes: "",
    });
    setShowSummaryModal(false);
    setEditingTrade(null);
  };

  const loadTradeForEdit = async (trade) => {
    const fullTrade =
      trade.purchase && trade.sale
        ? trade
        : (await window.electronAPI?.getTrade?.(trade.id)) || trade;
    const p = fullTrade.purchase || {};
    const s = fullTrade.sale || {};
    let trucks = (p.trucks || s.trucks || []).map((t) => ({
      vehicleNumber: t.vehicleNumber || t.vehicle_number || "",
      weight: String(t.weight ?? ""),
      rent: String(t.vehicleRent ?? t.vehicle_rent ?? ""),
    }));
    if (
      trucks.length === 0 &&
      (p.weight || p.quantity || s.weight || s.quantity)
    ) {
      const w = p.weight || p.quantity || s.weight || s.quantity;
      const r =
        p.vehicleRent ??
        p.vehicle_rent ??
        s.vehicleRent ??
        s.vehicle_rent ??
        "";
      trucks = [
        {
          vehicleNumber:
            p.vehicleNumber ||
            p.vehicle_number ||
            s.vehicleNumber ||
            s.vehicle_number ||
            "",
          weight: String(w),
          rent: String(r),
        },
      ];
    }
    if (trucks.length === 0)
      trucks = [{ vehicleNumber: "", weight: "", rent: "" }];

    const payType = (v) =>
      v === "immediate" || v === "pay_now" ? "immediate" : "credit";
    const pPay = payType(p.paymentType || p.payment_type);
    const sPay = payType(s.paymentType || s.payment_type);
    const customerPayDirect =
      p.paymentAccountId === "customer_pay_direct" || p.customerPayToSupplier;

    let scenario = "receive_and_pay";
    let customerPaymentType = "receive_now";
    let itemPaymentType = "credit";
    if (customerPayDirect) {
      scenario = "customer_pay_supplier";
      customerPaymentType = "receive_now";
      itemPaymentType = "credit";
    } else if (sPay === "immediate" && pPay === "immediate") {
      scenario = "receive_and_pay";
      customerPaymentType = "receive_now";
      itemPaymentType = "pay_now";
    } else if (sPay === "immediate" && pPay === "credit") {
      scenario = "receive_and_credit_supplier";
      customerPaymentType = "receive_now";
      itemPaymentType = "credit";
    } else if (sPay === "credit" && pPay === "immediate") {
      scenario = "credit_customer_and_pay";
      customerPaymentType = "credit";
      itemPaymentType = "pay_now";
    } else {
      scenario = "credit_both";
      customerPaymentType = "credit";
      itemPaymentType = "credit";
    }

    const rentPayer =
      (p.rentPayer || p.rent_payer || "owner") === "owner"
        ? "you"
        : p.rentPayer || p.rent_payer || "you";
    const rentPayType =
      (p.rentPaymentType || p.rent_payment_type) === "immediate"
        ? "pay_now"
        : "credit";

    setFormData({
      date: fullTrade.date || new Date().toISOString().split("T")[0],
      supplierId: p.supplierId ?? p.supplier_id ?? "",
      supplierName: p.supplierName ?? p.supplier_name ?? "",
      fromAddress: p.fromAddress || p.from_address || "",
      itemName: p.itemName ?? p.item_name ?? "",
      selectedItemId: p.itemId ?? p.item_id ?? "",
      isNewItem: false,
      purchaseRatePerKg: String(p.unitPrice ?? p.unit_price ?? ""),
      numberOfTrucks: trucks.length,
      trucks,
      customerId: s.customerId ?? s.customer_id ?? "",
      customerName: s.customerName ?? s.customer_name ?? "",
      toAddress: s.shippingAddress ?? s.shipping_address ?? "",
      saleRatePerKg: String(s.unitPrice ?? s.unit_price ?? ""),
      transactionScenario: scenario,
      customerPaymentType,
      customerPaymentAccountId: (() => {
        const v = s.paymentAccountId ?? s.payment_account_id;
        return v == null || v === "" ? "" : String(v);
      })(),
      customerPaymentAmount: String(s.paymentAmount ?? s.payment_amount ?? ""),
      itemPaymentType,
      itemPaymentAccountId: (() => {
        const v = p.paymentAccountId ?? p.payment_account_id;
        return v == null || v === "" ? "" : String(v);
      })(),
      itemPaymentAmount: String(p.paymentAmount ?? p.payment_amount ?? ""),
      customerPayToSupplierAmount: customerPayDirect
        ? String(p.paymentAmount ?? p.payment_amount ?? "")
        : "",
      rentPayer,
      rentPaymentType: rentPayType,
      rentPaymentAccountId: (() => {
        const src =
          (p.rentPayer || p.rent_payer) === "pay_from_customer" ? s : p;
        const v = src.rentPaymentAccountId ?? src.rent_payment_account_id;
        return v == null || v === "" ? "" : String(v);
      })(),
      rentPaymentAmount: (() => {
        const src =
          (p.rentPayer || p.rent_payer) === "pay_from_customer" ? s : p;
        return String(src.rentPaymentAmount ?? src.rent_payment_amount ?? "");
      })(),
      notes: fullTrade.notes || "",
    });
    setSupplierSearchTerm(p.supplierName ?? p.supplier_name ?? "");
    setCustomerSearchTerm(s.customerName ?? s.customer_name ?? "");
    setItemSearchTerm(p.itemName ?? p.item_name ?? "");
    setEditingTrade(fullTrade);
    setShowCreateForm(true);
  };

  const handleDeleteTrade = async (trade) => {
    const ref =
      trade.trade_reference_no || trade.tradeReferenceNo || `T-${trade.id}`;
    confirmDialog.confirmAction({
      title: "Delete Direct Trade",
      message: `Are you sure you want to delete trade ${ref}? This will reverse all related changes: customer balance, supplier balance, bank/cash payments, transactions, and payables/receivables.`,
      type: "danger",
      confirmText: "Delete",
      cancelText: "Cancel",
      onConfirm: async () => {
        try {
          if (window.electronAPI?.deleteTrade) {
            await window.electronAPI.deleteTrade(trade.id);
          } else {
            const saleId = trade.sale_id ?? trade.sale?.id;
            const purchaseId = trade.purchase_id ?? trade.purchase?.id;
            if (saleId && window.electronAPI?.deleteSale)
              await window.electronAPI.deleteSale(saleId);
            if (purchaseId && window.electronAPI?.deletePurchase)
              await window.electronAPI.deletePurchase(purchaseId);
            if (window.electronAPI?.storageDelete)
              await window.electronAPI.storageDelete("trades", trade.id);
          }
          setRecordsRefreshTrigger((n) => n + 1);
          confirmDialog.confirmAction({
            title: "Success",
            message:
              "Direct trade deleted successfully. All related changes have been reversed.",
            type: "success",
            confirmText: "OK",
            onConfirm: () => {},
          });
        } catch (err) {
          console.error("Error deleting trade:", err);
          confirmDialog.confirmAction({
            title: "Error",
            message: `Failed to delete trade: ${err.message || "Unknown error"}`,
            type: "danger",
            confirmText: "OK",
            onConfirm: () => {},
          });
        }
      },
    });
  };

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);

      const [
        suppliersData,
        customersData,
        itemsData,
        vehiclesData,
        bankAccountsData,
      ] = await Promise.all([
        window.electronAPI?.getSuppliers?.() || [],
        window.electronAPI?.getCustomers?.() || [],
        window.electronAPI?.getItems?.() || [],
        window.electronAPI?.getVehicles?.() || [],
        window.electronAPI?.getBankAccounts?.() || [],
      ]);

      setSuppliers(suppliersData);
      setCustomers(customersData);
      setItems(itemsData);
      setVehicles(vehiclesData);
      setBankAccounts(bankAccountsData);

      // Calculate cash balance from cash accounts
      const cashAccounts = (bankAccountsData || []).filter((acc) => {
        const accountType = acc.account_type || acc.accountType;
        return accountType === "cash";
      });
      const totalCashBalance = cashAccounts.reduce((sum, acc) => {
        return sum + parseFloat(acc.current_balance || acc.currentBalance || 0);
      }, 0);
      setCashBalance(totalCashBalance);
    } catch (error) {
      console.error("Error loading data:", error);
    } finally {
      setLoading(false);
    }
  };

  // Calculate totals
  const calculatePurchaseTotal = () => {
    const totalWeight = formData.trucks.reduce(
      (sum, truck) => sum + (parseFloat(truck.weight) || 0),
      0,
    );
    const itemsTotal =
      totalWeight * (parseFloat(formData.purchaseRatePerKg) || 0);
    const totalRent = formData.trucks.reduce(
      (sum, truck) => sum + (parseFloat(truck.rent) || 0),
      0,
    );
    return {
      totalWeight: Math.round(totalWeight),
      itemsTotal: Math.round(itemsTotal),
      totalRent: Math.round(totalRent),
      total: Math.round(itemsTotal + totalRent),
    };
  };

  const calculateSaleTotal = () => {
    const purchaseTotals = calculatePurchaseTotal();
    const itemsTotal =
      purchaseTotals.totalWeight * (parseFloat(formData.saleRatePerKg) || 0);
    return {
      totalWeight: purchaseTotals.totalWeight,
      itemsTotal: Math.round(itemsTotal),
      total: Math.round(itemsTotal),
    };
  };

  const calculateProfit = () => {
    const purchase = calculatePurchaseTotal();
    const sale = calculateSaleTotal();
    return {
      profit: sale.itemsTotal - purchase.itemsTotal - purchase.totalRent,
      profitMargin:
        purchase.itemsTotal > 0
          ? (
              ((sale.itemsTotal - purchase.itemsTotal - purchase.totalRent) /
                purchase.itemsTotal) *
              100
            ).toFixed(2)
          : 0,
    };
  };

  // Handle item selection
  const handleItemSelect = (item) => {
    setFormData((prev) => ({
      ...prev,
      selectedItemId: item.id,
      itemName: item.name || item.itemName || "",
      purchaseRatePerKg: item.purchasePrice || item.unitPrice || "",
      itemSearchTerm: "",
      isNewItem: false,
    }));
    setItemSearchTerm("");
    setShowItemSuggestions(false);
  };

  // Handle supplier selection
  const handleSupplierSelect = (supplier) => {
    setFormData((prev) => ({
      ...prev,
      supplierId: supplier.id,
      supplierName: supplier.name || "",
      supplierSearchTerm: "",
    }));
    setSupplierSearchTerm("");
    setShowSupplierSuggestions(false);
  };

  // Handle supplier clear
  const handleSupplierClear = (e) => {
    e.stopPropagation();
    setFormData((prev) => ({
      ...prev,
      supplierId: "",
      supplierName: "",
      supplierSearchTerm: "",
    }));
    setSupplierSearchTerm("");
    setShowSupplierSuggestions(false);
  };

  // Handle customer selection
  const handleCustomerSelect = (customer) => {
    setFormData((prev) => ({
      ...prev,
      customerId: customer.id,
      customerName: customer.name || "",
      customerSearchTerm: "",
    }));
    setCustomerSearchTerm("");
    setShowCustomerSuggestions(false);
  };

  // Handle customer clear
  const handleCustomerClear = (e) => {
    e.stopPropagation();
    setFormData((prev) => ({
      ...prev,
      customerId: "",
      customerName: "",
      customerSearchTerm: "",
    }));
    setCustomerSearchTerm("");
    setShowCustomerSuggestions(false);
  };

  // Truck management
  const handleNumberOfTrucksChange = (num) => {
    const n = Math.max(1, Math.min(20, parseInt(num) || 1));
    const currentTrucks = formData.trucks || [];
    const newTrucks = [];

    for (let i = 0; i < n; i++) {
      if (i < currentTrucks.length) {
        newTrucks.push(currentTrucks[i]);
      } else {
        newTrucks.push({ vehicleNumber: "", weight: "", rent: "" });
      }
    }

    setFormData((prev) => ({
      ...prev,
      numberOfTrucks: n,
      trucks: newTrucks,
    }));
  };

  const handleTruckChange = (index, field, value) => {
    const newTrucks = [...formData.trucks];
    newTrucks[index] = { ...newTrucks[index], [field]: value };
    setFormData((prev) => ({ ...prev, trucks: newTrucks }));
  };

  const removeTruck = (index) => {
    if (formData.trucks.length > 1) {
      const newTrucks = formData.trucks.filter((_, i) => i !== index);
      setFormData((prev) => ({
        ...prev,
        numberOfTrucks: newTrucks.length,
        trucks: newTrucks,
      }));
    }
  };

  // Validation
  const validateForm = () => {
    if (!formData.supplierId) {
      confirmDialog.confirmAction({
        title: "Validation Error",
        message: "Please select a supplier",
        type: "warning",
        confirmText: "OK",
        onConfirm: () => {},
      });
      return false;
    }

    if (!formData.itemName || !formData.purchaseRatePerKg) {
      confirmDialog.confirmAction({
        title: "Validation Error",
        message: "Please enter item name and purchase rate per kg",
        type: "warning",
        confirmText: "OK",
        onConfirm: () => {},
      });
      return false;
    }

    if (!formData.customerId) {
      confirmDialog.confirmAction({
        title: "Validation Error",
        message: "Please select a customer",
        type: "warning",
        confirmText: "OK",
        onConfirm: () => {},
      });
      return false;
    }

    if (!formData.saleRatePerKg) {
      confirmDialog.confirmAction({
        title: "Validation Error",
        message: "Please enter sale rate per kg",
        type: "warning",
        confirmText: "OK",
        onConfirm: () => {},
      });
      return false;
    }

    // Validate trucks
    const totalWeight = formData.trucks.reduce(
      (sum, truck) => sum + (parseFloat(truck.weight) || 0),
      0,
    );
    if (totalWeight <= 0) {
      confirmDialog.confirmAction({
        title: "Validation Error",
        message: "Please enter weight for at least one truck",
        type: "warning",
        confirmText: "OK",
        onConfirm: () => {},
      });
      return false;
    }

    // Validate payment options (scenario-aware)
    const scenario = formData.transactionScenario;
    const needReceive =
      scenario === "receive_and_pay" ||
      scenario === "receive_and_credit_supplier";
    const needPay =
      scenario === "receive_and_pay" || scenario === "credit_customer_and_pay";

    if (
      needReceive &&
      formData.customerPaymentType === "receive_now" &&
      !formData.customerPaymentAccountId
    ) {
      confirmDialog.confirmAction({
        title: "Validation Error",
        message: "Please select a receiving account for customer payment",
        type: "warning",
        confirmText: "OK",
        onConfirm: () => {},
      });
      return false;
    }

    if (
      needPay &&
      formData.itemPaymentType === "pay_now" &&
      !formData.itemPaymentAccountId
    ) {
      confirmDialog.confirmAction({
        title: "Validation Error",
        message: "Please select a payment account for supplier payment",
        type: "warning",
        confirmText: "OK",
        onConfirm: () => {},
      });
      return false;
    }

    if (scenario === "customer_pay_supplier") {
      const amt = parseFloat(formData.customerPayToSupplierAmount);
      if (!formData.customerPayToSupplierAmount || isNaN(amt) || amt <= 0) {
        confirmDialog.confirmAction({
          title: "Validation Error",
          message: "Please enter the amount for customer pay to supplier",
          type: "warning",
          confirmText: "OK",
          onConfirm: () => {},
        });
        return false;
      }
    }

    if (
      formData.rentPayer === "you" &&
      formData.rentPaymentType === "pay_now" &&
      !formData.rentPaymentAccountId
    ) {
      confirmDialog.confirmAction({
        title: "Validation Error",
        message: "Please select a payment account for rent payment",
        type: "warning",
        confirmText: "OK",
        onConfirm: () => {},
      });
      return false;
    }
    if (
      (formData.rentPayer === "pay_from_customer" ||
        formData.rentPayer === "pay_from_supplier") &&
      (!formData.rentPaymentAccountId ||
        !(parseFloat(formData.rentPaymentAmount) > 0))
    ) {
      confirmDialog.confirmAction({
        title: "Validation Error",
        message:
          "For 'Pay from customer account' or 'Pay from supplier account', select your bank/cash account and enter the amount to pay from business (partial allowed).",
        type: "warning",
        confirmText: "OK",
        onConfirm: () => {},
      });
      return false;
    }

    return true;
  };

  // Generate summary data
  const generateSummary = () => {
    const purchase = calculatePurchaseTotal();
    const sale = calculateSaleTotal();
    const profit = calculateProfit();

    const supplier = suppliers.find((s) => s.id == formData.supplierId);
    const customer = customers.find((c) => c.id == formData.customerId);

    const supplierCurrentBalance =
      supplier?.current_balance || supplier?.currentBalance || 0;
    const customerCurrentBalance =
      customer?.current_balance || customer?.currentBalance || 0;

    const scenario = formData.transactionScenario;
    const customerPaysSupplier = scenario === "customer_pay_supplier";
    const needPay =
      scenario === "receive_and_pay" || scenario === "credit_customer_and_pay";
    const needReceive =
      scenario === "receive_and_pay" ||
      scenario === "receive_and_credit_supplier";
    const receiveNow =
      needReceive && formData.customerPaymentType === "receive_now";
    const payNow = needPay && formData.itemPaymentType === "pay_now";

    // Calculate supplier balance impact
    let supplierItemsCredit = 0;
    if (!customerPaysSupplier) {
      supplierItemsCredit =
        purchase.itemsTotal -
        (payNow ? parseFloat(formData.itemPaymentAmount) || 0 : 0);
    }
    const supplierRentDeduct =
      formData.rentPayer === "pay_from_supplier"
        ? parseFloat(formData.rentPaymentAmount) || 0
        : 0;
    const supplierNewBalance = BalanceHelper.addPurchase(
      supplierCurrentBalance,
      supplierItemsCredit - supplierRentDeduct,
    );

    // Calculate customer balance impact
    let customerItemsCredit = 0;
    if (!customerPaysSupplier) {
      customerItemsCredit =
        sale.itemsTotal -
        (receiveNow
          ? parseFloat(formData.customerPaymentAmount) || sale.itemsTotal
          : 0);
    }
    const customerRentAdd =
      formData.rentPayer === "pay_from_customer"
        ? parseFloat(formData.rentPaymentAmount) || 0
        : 0;
    const customerNewBalance = BalanceHelper.addSale(
      customerCurrentBalance,
      customerItemsCredit + customerRentAdd,
    );

    return {
      purchase,
      sale,
      profit,
      supplier: {
        name: supplier?.name || "",
        currentBalance: supplierCurrentBalance,
        newBalance: supplierNewBalance,
        balanceType: BalanceHelper.getBalanceType(
          "supplier",
          supplierCurrentBalance,
        ),
        newBalanceType: BalanceHelper.getBalanceType(
          "supplier",
          supplierNewBalance,
        ),
      },
      customer: {
        name: customer?.name || "",
        currentBalance: customerCurrentBalance,
        newBalance: customerNewBalance,
        balanceType: BalanceHelper.getBalanceType(
          "customer",
          customerCurrentBalance,
        ),
        newBalanceType: BalanceHelper.getBalanceType(
          "customer",
          customerNewBalance,
        ),
      },
      trucks: formData.trucks,
      paymentInfo: {
        scenario,
        customerPaysSupplier,
        itemPayment: {
          type: payNow ? "pay_now" : "credit",
          accountId: formData.itemPaymentAccountId,
          amount: payNow
            ? parseFloat(formData.itemPaymentAmount) || purchase.itemsTotal
            : 0,
        },
        rentPayment: {
          payer: formData.rentPayer,
          type: formData.rentPaymentType,
          accountId: formData.rentPaymentAccountId,
          amount:
            (formData.rentPayer === "you" &&
              formData.rentPaymentType === "pay_now") ||
            formData.rentPayer === "pay_from_customer" ||
            formData.rentPayer === "pay_from_supplier"
              ? parseFloat(formData.rentPaymentAmount) ||
                (formData.rentPayer === "you" ? purchase.totalRent : 0)
              : 0,
        },
        customerPayment: {
          type: customerPaysSupplier
            ? "customer_pay_supplier"
            : receiveNow
              ? "receive_now"
              : "credit",
          accountId: formData.customerPaymentAccountId,
          amount: customerPaysSupplier
            ? parseFloat(formData.customerPayToSupplierAmount) || 0
            : receiveNow
              ? parseFloat(formData.customerPaymentAmount) || sale.itemsTotal
              : 0,
        },
      },
    };
  };

  const handleShowSummary = () => {
    if (!validateForm()) return;
    setShowSummaryModal(true);
  };

  const handleSubmit = async () => {
    if (isSubmitting || confirmationInProgressRef.current) {
      console.warn("⚠️ Trade submission already in progress");
      return;
    }

    confirmationInProgressRef.current = true;
    setIsSubmitting(true);

    try {
      const purchase = calculatePurchaseTotal();
      const sale = calculateSaleTotal();

      const scenario = formData.transactionScenario;
      const customerPayToSupplier = scenario === "customer_pay_supplier";
      const needPay =
        scenario === "receive_and_pay" ||
        scenario === "credit_customer_and_pay";
      const needReceive =
        scenario === "receive_and_pay" ||
        scenario === "receive_and_credit_supplier";
      const receiveNow =
        needReceive && formData.customerPaymentType === "receive_now";
      const payNow = needPay && formData.itemPaymentType === "pay_now";

      const customerPayAmount = customerPayToSupplier
        ? parseFloat(formData.customerPayToSupplierAmount) || 0
        : 0;

      const rentPayNow =
        formData.rentPayer === "you" && formData.rentPaymentType === "pay_now";
      const payFromCustomer = formData.rentPayer === "pay_from_customer";
      const payFromSupplier = formData.rentPayer === "pay_from_supplier";
      const rentPaymentTypeForApi =
        formData.rentPayer === "you"
          ? rentPayNow
            ? "immediate"
            : "credit"
          : undefined;
      const rentPayerForApi =
        formData.rentPayer === "you" ? "owner" : formData.rentPayer;
      const rentAmt = parseFloat(formData.rentPaymentAmount) || 0;
      const rentAccount = formData.rentPaymentAccountId || null;

      // Prepare purchase data
      const purchaseData = {
        supplierId: formData.supplierId,
        supplierName: formData.supplierName,
        date: formData.date,
        fromAddress: formData.fromAddress,
        itemName: formData.itemName,
        selectedItemId: formData.selectedItemId || undefined,
        itemId: formData.selectedItemId || undefined,
        weight: purchase.totalWeight,
        unit: "truck",
        unitPrice: parseFloat(formData.purchaseRatePerKg) || 0,
        trucks: formData.trucks.map((truck) => ({
          vehicleNumber: truck.vehicleNumber || "",
          weight: parseFloat(truck.weight) || 0,
          vehicleRent: parseFloat(truck.rent) || 0,
        })),
        numberOfTrucks: formData.numberOfTrucks,
        itemsTotal: purchase.itemsTotal,
        vehicleRentTotal: purchase.totalRent,
        totalAmount: purchase.total,
        destination: "direct_sale",
        paymentType: customerPayToSupplier
          ? "immediate"
          : payNow
            ? "immediate"
            : "credit",
        paymentAccountId: customerPayToSupplier
          ? null
          : payNow
            ? formData.itemPaymentAccountId || null
            : null,
        paymentAmount: customerPayToSupplier
          ? customerPayAmount
          : payNow
            ? parseFloat(formData.itemPaymentAmount) || purchase.itemsTotal
            : 0,
        rentPayer: rentPayerForApi,
        rentPaymentType: rentPaymentTypeForApi,
        rentPaymentAccountId:
          rentPayNow || payFromCustomer || payFromSupplier
            ? rentAccount
            : undefined,
        rentPaymentAmount:
          rentPayNow || payFromSupplier ? rentAmt || purchase.totalRent : 0,
        notes: formData.notes || "",
        ...(customerPayToSupplier && { customerPayToSupplier: true }),
      };

      if (customerPayToSupplier) {
        purchaseData.paymentAccountId = "customer_pay_direct";
      }

      // Prepare sale data (rent passed when pay_from_customer or "you" pay now)
      const saleRentTotal =
        payFromCustomer || rentPayNow ? purchase.totalRent : 0;
      const saleData = {
        customerId: formData.customerId,
        customerName: formData.customerName,
        date: formData.date,
        shippingAddress: formData.toAddress,
        itemName: formData.itemName,
        selectedItemId: formData.selectedItemId || undefined,
        itemId: formData.selectedItemId || undefined,
        weight: sale.totalWeight,
        unit: "truck",
        unitPrice: parseFloat(formData.saleRatePerKg) || 0,
        trucks: formData.trucks.map((truck) => ({
          vehicleNumber: truck.vehicleNumber || "",
          weight: parseFloat(truck.weight) || 0,
          vehicleRent:
            payFromCustomer || rentPayNow ? parseFloat(truck.rent) || 0 : 0,
        })),
        itemsTotal: sale.itemsTotal,
        vehicleRentTotal: saleRentTotal,
        totalAmount: sale.total,
        source: "vehicle",
        paymentType: customerPayToSupplier
          ? "credit"
          : receiveNow
            ? "immediate"
            : "credit",
        paymentAccountId: customerPayToSupplier
          ? null
          : receiveNow
            ? formData.customerPaymentAccountId
            : null,
        paymentAmount: customerPayToSupplier
          ? 0
          : receiveNow
            ? parseFloat(formData.customerPaymentAmount) || sale.itemsTotal
            : 0,
        rentPayer: payFromCustomer || rentPayNow ? rentPayerForApi : null,
        rentPaymentType:
          payFromCustomer || rentPayNow
            ? rentPayNow
              ? "immediate"
              : undefined
            : null,
        rentPaymentAccountId: payFromCustomer
          ? rentAccount
          : rentPayNow
            ? rentAccount
            : null,
        rentPaymentAmount:
          payFromCustomer || rentPayNow ? rentAmt || purchase.totalRent : null,
        notes: formData.notes || "",
        customerPayToSupplier: customerPayToSupplier,
      };

      // If editing, delete the old trade first (reverses balances, transactions, etc.)
      if (editingTrade) {
        try {
          if (window.electronAPI?.deleteTrade) {
            await window.electronAPI.deleteTrade(editingTrade.id);
          } else {
            throw new Error("deleteTrade not available");
          }
        } catch (err) {
          // Fallback when delete-trade handler not registered (e.g. dev hot-reload)
          if (
            err?.message?.includes("No handler registered") ||
            err?.message?.includes("deleteTrade not available")
          ) {
            const saleId = editingTrade.sale_id ?? editingTrade.sale?.id;
            const purchaseId =
              editingTrade.purchase_id ?? editingTrade.purchase?.id;
            if (saleId && window.electronAPI?.deleteSale)
              await window.electronAPI.deleteSale(saleId);
            if (purchaseId && window.electronAPI?.deletePurchase)
              await window.electronAPI.deletePurchase(purchaseId);
            if (window.electronAPI?.storageDelete)
              await window.electronAPI.storageDelete("trades", editingTrade.id);
          } else {
            throw err;
          }
        }
      }

      // Create trade
      if (window.electronAPI && window.electronAPI.addTrade) {
        const profitValue = calculateProfit().profit;
        const trade = await window.electronAPI.addTrade({
          purchaseData,
          saleData,
          tradeNotes: formData.notes,
        });

        console.log("✅ Trade created successfully:", trade);

        resetForm();
        setShowCreateForm(false);
        setEditingTrade(null);
        setRecordsRefreshTrigger((n) => n + 1);

        confirmDialog.confirmAction({
          title: "Success",
          message: `${editingTrade ? "Direct trade updated" : "Direct trade created"} successfully!\nProfit: ${formatCurrency(profitValue)}`,
          type: "success",
          confirmText: "OK",
          onConfirm: () => {},
        });
      } else {
        throw new Error("Trade API not available");
      }
    } catch (error) {
      console.error("Error creating trade:", error);
      confirmDialog.confirmAction({
        title: "Error",
        message: `Failed to create trade: ${error.message || "Unknown error"}`,
        type: "danger",
        confirmText: "OK",
        onConfirm: () => {},
      });
    } finally {
      confirmationInProgressRef.current = false;
      setIsSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  const purchase = calculatePurchaseTotal();
  const sale = calculateSaleTotal();
  const profit = calculateProfit();

  // Filtered suggestions
  const filteredItems = itemSearchTerm
    ? items.filter(
        (item) =>
          item.name?.toLowerCase().includes(itemSearchTerm.toLowerCase()) ||
          item.itemName?.toLowerCase().includes(itemSearchTerm.toLowerCase()),
      )
    : items;

  const filteredSuppliers = supplierSearchTerm
    ? suppliers.filter((supplier) =>
        supplier.name?.toLowerCase().includes(supplierSearchTerm.toLowerCase()),
      )
    : suppliers;

  const filteredCustomers = customerSearchTerm
    ? customers.filter((customer) =>
        customer.name?.toLowerCase().includes(customerSearchTerm.toLowerCase()),
      )
    : customers;

  return (
    <>
    <div className="space-y-6">
      {/* Header Card - matches Purchases style */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Direct Trade</h1>
          <p className="text-gray-600 mt-1">
            Purchase from supplier and sell to customer on the same truck — no
            warehouse stock
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            resetForm();
            setShowCreateForm(true);
          }}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium shadow-sm transition-colors"
        >
          <PlusIcon className="w-5 h-5" />
          New Trade
        </button>
      </div>

      <DirectTradeRecordsView
        confirmDialog={confirmDialog}
        onSwitchToNewTrade={() => {
          resetForm();
          setShowCreateForm(true);
        }}
        onEditTrade={loadTradeForEdit}
        onDeleteTrade={handleDeleteTrade}
        refreshTrigger={recordsRefreshTrigger}
      />

      
    </div>

    <div>
      {showCreateForm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-6xl max-h-[90vh] flex flex-col">
            <div className="bg-gradient-to-r from-blue-500 to-blue-600 text-white p-6 rounded-t-xl flex-shrink-0">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <div className="w-12 h-12 bg-white bg-opacity-20 rounded-full flex items-center justify-center">
                    <PlusIcon className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-xl font-bold">
                      {editingTrade ? "Edit Direct Trade" : "New Direct Trade"}
                    </h3>
                    <p className="text-blue-100">
                      {editingTrade
                        ? "Update the trade details and save"
                        : "Fill in the details below to create a direct trade"}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    resetForm();
                    setShowCreateForm(false);
                    setEditingTrade(null);
                  }}
                  className="text-white hover:text-blue-200 transition-colors"
                  title="Close"
                >
                  <XMarkIcon className="w-6 h-6" />
                </button>
              </div>
            </div>
            <div className="p-6 overflow-y-auto flex-1">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleShowSummary();
                }}
                className="space-y-6"
              >
                {/* Date */}
                <div className="bg-white border border-gray-200 rounded-lg p-4">
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={formData.date}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, date: e.target.value }))
                    }
                    max={new Date().toISOString().split("T")[0]}
                    className="w-full md:w-64 px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                {/* Supplier Section */}
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-6">
                  <h2 className="text-lg font-semibold text-blue-900 mb-4">
                    Supplier & Purchase Details
                  </h2>

                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Supplier *
                      </label>
                      <div className="relative">
                        <input
                          type="text"
                          required
                          value={
                            supplierSearchTerm || formData.supplierName || ""
                          }
                          onChange={(e) => {
                            const value = e.target.value;
                            setSupplierSearchTerm(value);
                            setShowSupplierSuggestions(true);
                            // Clear selection when user starts typing
                            if (value && formData.supplierId) {
                              setFormData((prev) => ({
                                ...prev,
                                supplierId: "",
                                supplierName: "",
                              }));
                            } else if (!value) {
                              setFormData((prev) => ({
                                ...prev,
                                supplierId: "",
                                supplierName: "",
                              }));
                            }
                          }}
                          onFocus={() => setShowSupplierSuggestions(true)}
                          onBlur={(e) => {
                            // Delay to allow click on table row to register
                            setTimeout(() => {
                              // Only close if we didn't click on the dropdown
                              if (
                                !e.currentTarget.contains(
                                  document.activeElement,
                                )
                              ) {
                                setShowSupplierSuggestions(false);
                              }
                            }, 200);
                          }}
                          placeholder="Search or select supplier from list"
                          className="w-full px-3 py-2 pr-10 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 bg-white"
                        />
                        {formData.supplierName ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleSupplierClear(e);
                            }}
                            className="absolute inset-y-0 right-0 flex items-center pr-3 text-gray-400 hover:text-red-500"
                            title="Clear selection"
                          >
                            <svg
                              className="h-5 w-5"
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
                        ) : (
                          <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none">
                            <svg
                              className="h-5 w-5 text-gray-400"
                              fill="none"
                              stroke="currentColor"
                              viewBox="0 0 24 24"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                              />
                            </svg>
                          </div>
                        )}
                        {/* Dropdown with search results */}
                        {showSupplierSuggestions && (
                          <div
                            className="absolute z-20 w-full mt-1 bg-white border border-gray-300 rounded-md shadow-xl"
                            onMouseDown={(e) => e.preventDefault()}
                          >
                            <div className="max-h-96 overflow-auto">
                              {filteredSuppliers.length > 0 ? (
                                <table className="min-w-full divide-y divide-gray-200">
                                  <thead className="bg-gray-50 sticky top-0">
                                    <tr>
                                      <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Name
                                      </th>
                                      <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Phone
                                      </th>
                                      <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Address
                                      </th>
                                      <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Balance
                                      </th>
                                    </tr>
                                  </thead>
                                  <tbody className="bg-white divide-y divide-gray-200">
                                    {filteredSuppliers.map((supplier) => (
                                      <tr
                                        key={supplier.id}
                                        onClick={() =>
                                          handleSupplierSelect(supplier)
                                        }
                                        className="hover:bg-blue-50 cursor-pointer transition-colors"
                                      >
                                        <td className="px-4 py-3 whitespace-nowrap">
                                          <div className="text-sm font-medium text-gray-900">
                                            {supplier.name || "N/A"}
                                          </div>
                                        </td>
                                        <td className="px-4 py-3 whitespace-nowrap">
                                          <div className="text-sm text-gray-600">
                                            {supplier.phone || "N/A"}
                                          </div>
                                        </td>
                                        <td className="px-4 py-3">
                                          <div className="text-sm text-gray-600">
                                            {supplier.address || "N/A"}
                                          </div>
                                        </td>
                                        <td className="px-4 py-3 whitespace-nowrap">
                                          <div
                                            className={`text-sm font-medium ${
                                              parseFloat(
                                                supplier.current_balance ||
                                                  supplier.currentBalance ||
                                                  0,
                                              ) >= 0
                                                ? "text-red-600"
                                                : "text-green-600"
                                            }`}
                                          >
                                            {formatCurrency(
                                              parseFloat(
                                                supplier.current_balance ||
                                                  supplier.currentBalance ||
                                                  0,
                                              ),
                                            )}
                                          </div>
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              ) : (
                                <div className="px-4 py-8 text-center text-gray-500 text-sm">
                                  {supplierSearchTerm
                                    ? "No suppliers found matching your search."
                                    : "No suppliers found. Please add suppliers from the Accounts section."}
                                </div>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                      {!formData.supplierName && (
                        <p className="mt-1 text-xs text-gray-500">
                          ⚠️ You must select a supplier from the list. New
                          suppliers cannot be created here.
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        From Address (Optional)
                      </label>
                      <input
                        type="text"
                        value={formData.fromAddress}
                        onChange={(e) =>
                          setFormData((prev) => ({
                            ...prev,
                            fromAddress: e.target.value,
                          }))
                        }
                        placeholder="Enter source address"
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500"
                      />
                    </div>

                    {/* Item Details */}
                    <div className="border-t pt-4">
                      <h3 className="text-md font-semibold text-gray-900 mb-3">
                        Item Details
                      </h3>

                      <div className="space-y-4">
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Item *
                          </label>
                          <div className="relative">
                            <input
                              type="text"
                              required
                              value={itemSearchTerm || formData.itemName}
                              onChange={(e) => {
                                setItemSearchTerm(e.target.value);
                                setShowItemSuggestions(true);
                                setFormData((prev) => ({
                                  ...prev,
                                  itemName: e.target.value,
                                  itemSearchTerm: e.target.value,
                                  isNewItem: !prev.selectedItemId,
                                }));
                                if (!e.target.value) {
                                  setFormData((prev) => ({
                                    ...prev,
                                    selectedItemId: "",
                                    isNewItem: false,
                                  }));
                                }
                              }}
                              onFocus={() => setShowItemSuggestions(true)}
                              onBlur={(e) => {
                                // Delay to allow click on table row to register
                                setTimeout(
                                  () => setShowItemSuggestions(false),
                                  200,
                                );
                              }}
                              placeholder="Search or enter new item name"
                              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500"
                            />
                            {showItemSuggestions && (
                              <div
                                className="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-md shadow-xl max-h-96 overflow-auto"
                                onMouseDown={(e) => e.preventDefault()}
                              >
                                {filteredItems.length > 0 ? (
                                  <table className="min-w-full divide-y divide-gray-200">
                                    <thead className="bg-gray-50 sticky top-0">
                                      <tr>
                                        <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                          Item Name
                                        </th>
                                        <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                          Stock (kg)
                                        </th>
                                        <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                          Unit Price
                                        </th>
                                        <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                          Total Value
                                        </th>
                                      </tr>
                                    </thead>
                                    <tbody className="bg-white divide-y divide-gray-200">
                                      {filteredItems.map((item) => {
                                        const stock = parseFloat(
                                          item.weight ||
                                            item.currentStock ||
                                            item.stock_quantity ||
                                            0,
                                        );
                                        const unitPrice = parseFloat(
                                          item.unitPrice ||
                                            item.unit_price ||
                                            item.purchasePrice ||
                                            0,
                                        );
                                        const totalValue = stock * unitPrice;
                                        return (
                                          <tr
                                            key={item.id}
                                            onClick={() =>
                                              handleItemSelect(item)
                                            }
                                            className="hover:bg-blue-50 cursor-pointer transition-colors"
                                          >
                                            <td className="px-4 py-3 whitespace-nowrap">
                                              <div className="text-sm font-medium text-gray-900">
                                                {item.name ||
                                                  item.itemName ||
                                                  "N/A"}
                                              </div>
                                            </td>
                                            <td className="px-4 py-3 whitespace-nowrap">
                                              <div className="text-sm text-gray-600">
                                                {Math.round(stock)} kg
                                              </div>
                                            </td>
                                            <td className="px-4 py-3 whitespace-nowrap">
                                              <div className="text-sm text-gray-600">
                                                {formatCurrency(unitPrice)}/kg
                                              </div>
                                            </td>
                                            <td className="px-4 py-3 whitespace-nowrap">
                                              <div className="text-sm font-medium text-gray-900">
                                                {formatCurrency(totalValue)}
                                              </div>
                                            </td>
                                          </tr>
                                        );
                                      })}
                                    </tbody>
                                  </table>
                                ) : (
                                  <div className="px-4 py-8 text-center text-gray-500 text-sm">
                                    No items found. Type to create a new item.
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                          {formData.isNewItem && (
                            <p className="mt-1 text-xs text-blue-600">
                              New item will be created
                            </p>
                          )}
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Purchase Rate per kg (PKR) *
                          </label>
                          <input
                            type="number"
                            required
                            min="0"
                            step="1"
                            value={formData.purchaseRatePerKg}
                            onChange={(e) =>
                              setFormData((prev) => ({
                                ...prev,
                                purchaseRatePerKg: e.target.value,
                              }))
                            }
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500"
                            placeholder="Enter purchase rate"
                          />
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Number of Trucks *
                          </label>
                          <input
                            type="number"
                            required
                            min="1"
                            max="20"
                            value={formData.numberOfTrucks}
                            onChange={(e) =>
                              handleNumberOfTrucksChange(e.target.value)
                            }
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500"
                          />
                        </div>

                        {/* Trucks Details */}
                        <div className="space-y-3">
                          <label className="block text-sm font-medium text-gray-700">
                            Truck Details *
                          </label>
                          {formData.trucks.map((truck, index) => (
                            <div
                              key={index}
                              className="bg-white p-4 border border-gray-200 rounded-md"
                            >
                              <div className="flex items-center justify-between mb-3">
                                <h4 className="font-medium text-gray-900">
                                  Truck {index + 1}
                                </h4>
                                {formData.trucks.length > 1 && (
                                  <button
                                    type="button"
                                    onClick={() => removeTruck(index)}
                                    className="text-red-600 hover:text-red-800"
                                  >
                                    <TrashIcon className="w-5 h-5" />
                                  </button>
                                )}
                              </div>
                              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                <div>
                                  <label className="block text-xs font-medium text-gray-700 mb-1">
                                    Vehicle Number
                                  </label>
                                  <input
                                    type="text"
                                    value={truck.vehicleNumber}
                                    onChange={(e) =>
                                      handleTruckChange(
                                        index,
                                        "vehicleNumber",
                                        e.target.value,
                                      )
                                    }
                                    placeholder="Vehicle number"
                                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500"
                                  />
                                </div>
                                <div>
                                  <label className="block text-xs font-medium text-gray-700 mb-1">
                                    Weight (kg) *
                                  </label>
                                  <input
                                    type="number"
                                    required
                                    min="0"
                                    step="1"
                                    value={truck.weight}
                                    onChange={(e) =>
                                      handleTruckChange(
                                        index,
                                        "weight",
                                        e.target.value,
                                      )
                                    }
                                    placeholder="Weight in kg"
                                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500"
                                  />
                                </div>
                                <div>
                                  <label className="block text-xs font-medium text-gray-700 mb-1">
                                    Rent (PKR)
                                  </label>
                                  <input
                                    type="number"
                                    min="0"
                                    step="1"
                                    value={truck.rent}
                                    onChange={(e) =>
                                      handleTruckChange(
                                        index,
                                        "rent",
                                        e.target.value,
                                      )
                                    }
                                    placeholder="Rent amount"
                                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500"
                                  />
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>

                        <div className="bg-blue-100 p-3 rounded">
                          <div className="text-sm">
                            <div className="font-medium text-blue-900">
                              Purchase Summary:
                            </div>
                            <div className="mt-1 space-y-1 text-xs text-blue-800">
                              <div>Total Weight: {purchase.totalWeight} kg</div>
                              <div>
                                Items Total:{" "}
                                {formatCurrency(purchase.itemsTotal)}
                              </div>
                              <div>
                                Total Rent: {formatCurrency(purchase.totalRent)}
                              </div>
                              <div className="font-bold">
                                Purchase Total: {formatCurrency(purchase.total)}
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Customer & Sale Section */}
                <div className="bg-green-50 border border-green-200 rounded-lg p-6">
                  <h2 className="text-lg font-semibold text-green-900 mb-4">
                    Customer & Sale Details
                  </h2>

                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Customer *
                      </label>
                      <div className="relative">
                        <input
                          type="text"
                          required
                          value={
                            customerSearchTerm || formData.customerName || ""
                          }
                          onChange={(e) => {
                            const value = e.target.value;
                            setCustomerSearchTerm(value);
                            setShowCustomerSuggestions(true);
                            // Clear selection when user starts typing
                            if (value && formData.customerId) {
                              setFormData((prev) => ({
                                ...prev,
                                customerId: "",
                                customerName: "",
                              }));
                            } else if (!value) {
                              setFormData((prev) => ({
                                ...prev,
                                customerId: "",
                                customerName: "",
                              }));
                            }
                          }}
                          onFocus={() => setShowCustomerSuggestions(true)}
                          onBlur={(e) => {
                            // Delay to allow click on table row to register
                            setTimeout(() => {
                              // Only close if we didn't click on the dropdown
                              if (
                                !e.currentTarget.contains(
                                  document.activeElement,
                                )
                              ) {
                                setShowCustomerSuggestions(false);
                              }
                            }, 200);
                          }}
                          placeholder="Search or select customer from list"
                          className="w-full px-3 py-2 pr-10 border border-gray-300 rounded-md focus:ring-2 focus:ring-green-500 bg-white"
                        />
                        {formData.customerName ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleCustomerClear(e);
                            }}
                            className="absolute inset-y-0 right-0 flex items-center pr-3 text-gray-400 hover:text-red-500"
                            title="Clear selection"
                          >
                            <svg
                              className="h-5 w-5"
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
                        ) : (
                          <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none">
                            <svg
                              className="h-5 w-5 text-gray-400"
                              fill="none"
                              stroke="currentColor"
                              viewBox="0 0 24 24"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                              />
                            </svg>
                          </div>
                        )}
                        {/* Dropdown with search results */}
                        {showCustomerSuggestions && (
                          <div
                            className="absolute z-20 w-full mt-1 bg-white border border-gray-300 rounded-md shadow-xl"
                            onMouseDown={(e) => e.preventDefault()}
                          >
                            <div className="max-h-96 overflow-auto">
                              {filteredCustomers.length > 0 ? (
                                <table className="min-w-full divide-y divide-gray-200">
                                  <thead className="bg-gray-50 sticky top-0">
                                    <tr>
                                      <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Name
                                      </th>
                                      <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Phone
                                      </th>
                                      <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Address
                                      </th>
                                      <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Balance
                                      </th>
                                    </tr>
                                  </thead>
                                  <tbody className="bg-white divide-y divide-gray-200">
                                    {filteredCustomers.map((customer) => (
                                      <tr
                                        key={customer.id}
                                        onClick={() =>
                                          handleCustomerSelect(customer)
                                        }
                                        className="hover:bg-green-50 cursor-pointer transition-colors"
                                      >
                                        <td className="px-4 py-3 whitespace-nowrap">
                                          <div className="text-sm font-medium text-gray-900">
                                            {customer.name || "N/A"}
                                          </div>
                                        </td>
                                        <td className="px-4 py-3 whitespace-nowrap">
                                          <div className="text-sm text-gray-600">
                                            {customer.phone || "N/A"}
                                          </div>
                                        </td>
                                        <td className="px-4 py-3">
                                          <div className="text-sm text-gray-600">
                                            {customer.address || "N/A"}
                                          </div>
                                        </td>
                                        <td className="px-4 py-3 whitespace-nowrap">
                                          <div
                                            className={`text-sm font-medium ${
                                              parseFloat(
                                                customer.current_balance ||
                                                  customer.currentBalance ||
                                                  0,
                                              ) >= 0
                                                ? "text-green-600"
                                                : "text-red-600"
                                            }`}
                                          >
                                            {formatCurrency(
                                              parseFloat(
                                                customer.current_balance ||
                                                  customer.currentBalance ||
                                                  0,
                                              ),
                                            )}
                                          </div>
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              ) : (
                                <div className="px-4 py-8 text-center text-gray-500 text-sm">
                                  {customerSearchTerm
                                    ? "No customers found matching your search."
                                    : "No customers found. Please add customers from the Accounts section."}
                                </div>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                      {!formData.customerName && (
                        <p className="mt-1 text-xs text-gray-500">
                          ⚠️ You must select a customer from the list. New
                          customers cannot be created here.
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        To Address (Optional)
                      </label>
                      <input
                        type="text"
                        value={formData.toAddress}
                        onChange={(e) =>
                          setFormData((prev) => ({
                            ...prev,
                            toAddress: e.target.value,
                          }))
                        }
                        placeholder="Enter destination address"
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-green-500"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Sale Rate per kg (PKR) *
                      </label>
                      <input
                        type="number"
                        required
                        min="0"
                        step="1"
                        value={formData.saleRatePerKg}
                        onChange={(e) =>
                          setFormData((prev) => ({
                            ...prev,
                            saleRatePerKg: e.target.value,
                          }))
                        }
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-green-500"
                        placeholder="Enter sale rate"
                      />
                    </div>

                    <div className="bg-green-100 p-3 rounded">
                      <div className="text-sm">
                        <div className="font-medium text-green-900">
                          Sale Summary:
                        </div>
                        <div className="mt-1 space-y-1 text-xs text-green-800">
                          <div>Total Weight: {sale.totalWeight} kg</div>
                          <div className="font-bold">
                            Sale Total: {formatCurrency(sale.total)}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Transaction Information */}
                <div className="bg-purple-50 border border-purple-200 rounded-lg p-6">
                  <h2 className="text-lg font-semibold text-purple-900 mb-4">
                    Transaction Information
                  </h2>

                  <div className="space-y-6">
                    {/* 1. Transaction Scenario */}
                    <div className="border-b pb-4">
                      <h3 className="text-md font-semibold text-gray-900 mb-3">
                        Transaction Type *
                      </h3>
                      <select
                        required
                        value={formData.transactionScenario}
                        onChange={(e) => {
                          const v = e.target.value;
                          setFormData((prev) => ({
                            ...prev,
                            transactionScenario: v,
                            customerPaymentType:
                              v === "receive_and_pay" ||
                              v === "receive_and_credit_supplier"
                                ? prev.customerPaymentType
                                : "credit",
                            customerPaymentAccountId: "",
                            customerPaymentAmount: "",
                            itemPaymentType:
                              v === "receive_and_pay" ||
                              v === "credit_customer_and_pay"
                                ? prev.itemPaymentType
                                : "credit",
                            itemPaymentAccountId: "",
                            itemPaymentAmount: "",
                            customerPayToSupplierAmount: "",
                          }));
                        }}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-purple-500"
                      >
                        <option value="receive_and_pay">
                          1. Receive from customer & pay to supplier
                        </option>
                        <option value="receive_and_credit_supplier">
                          2. Receive from customer & credit with supplier
                        </option>
                        <option value="credit_customer_and_pay">
                          3. Credit with customer & pay to supplier
                        </option>
                        <option value="credit_both">
                          4. Credit with customer & supplier
                        </option>
                        <option value="customer_pay_supplier">
                          5. Customer pay to supplier directly
                        </option>
                      </select>
                    </div>

                    {/* 2. Conditional questions per scenario */}
                    {(formData.transactionScenario === "receive_and_pay" ||
                      formData.transactionScenario ===
                        "receive_and_credit_supplier") && (
                      <div className="border-b pb-4">
                        <h3 className="text-md font-semibold text-gray-900 mb-3">
                          Receive from Customer
                        </h3>
                        <div className="space-y-3">
                          <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">
                              Receive now or credit? *
                            </label>
                            <select
                              required
                              value={formData.customerPaymentType}
                              onChange={(e) =>
                                setFormData((prev) => ({
                                  ...prev,
                                  customerPaymentType: e.target.value,
                                  customerPaymentAccountId: "",
                                  customerPaymentAmount: "",
                                }))
                              }
                              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-purple-500"
                            >
                              <option value="receive_now">Receive Now</option>
                              <option value="credit">Credit</option>
                            </select>
                          </div>
                          {formData.customerPaymentType === "receive_now" && (
                            <>
                              <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                  Receiving Account *
                                </label>
                                <select
                                  required
                                  value={formData.customerPaymentAccountId}
                                  onChange={(e) =>
                                    setFormData((prev) => ({
                                      ...prev,
                                      customerPaymentAccountId: e.target.value,
                                    }))
                                  }
                                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-purple-500"
                                >
                                  <option value="">Select Account</option>
                                  <option value="cash">
                                    💵 Cash (Balance:{" "}
                                    {formatCurrency(cashBalance)})
                                  </option>
                                  {bankAccounts
                                    .filter(
                                      (acc) =>
                                        (acc.account_type ||
                                          acc.accountType) !== "cash",
                                    )
                                    .map((acc) => (
                                      <option key={acc.id} value={acc.id}>
                                        🏦{" "}
                                        {acc.accountName || acc.name || "Bank"}
                                        {acc.bankName
                                          ? " - " + acc.bankName
                                          : ""}{" "}
                                        (Balance:{" "}
                                        {formatCurrency(
                                          parseFloat(
                                            acc.current_balance ||
                                              acc.currentBalance ||
                                              0,
                                          ),
                                        )}
                                        )
                                      </option>
                                    ))}
                                </select>
                              </div>
                              <AmountInput
                                label="Amount to Receive"
                                value={formData.customerPaymentAmount}
                                onChange={(v) =>
                                  setFormData((prev) => ({
                                    ...prev,
                                    customerPaymentAmount: v,
                                  }))
                                }
                                maxAmount={sale.total}
                                hint="Defaults to sale total"
                              />
                            </>
                          )}
                        </div>
                      </div>
                    )}

                    {(formData.transactionScenario === "receive_and_pay" ||
                      formData.transactionScenario ===
                        "credit_customer_and_pay") && (
                      <div className="border-b pb-4">
                        <h3 className="text-md font-semibold text-gray-900 mb-3">
                          Pay to Supplier
                        </h3>
                        <div className="space-y-3">
                          <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">
                              Pay now or credit? *
                            </label>
                            <select
                              required
                              value={formData.itemPaymentType}
                              onChange={(e) =>
                                setFormData((prev) => ({
                                  ...prev,
                                  itemPaymentType: e.target.value,
                                  itemPaymentAccountId: "",
                                  itemPaymentAmount: "",
                                }))
                              }
                              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-purple-500"
                            >
                              <option value="pay_now">Pay Now</option>
                              <option value="credit">Credit</option>
                            </select>
                          </div>
                          {formData.itemPaymentType === "pay_now" && (
                            <>
                              <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                  Payment Account *
                                </label>
                                <select
                                  required
                                  value={formData.itemPaymentAccountId}
                                  onChange={(e) =>
                                    setFormData((prev) => ({
                                      ...prev,
                                      itemPaymentAccountId: e.target.value,
                                    }))
                                  }
                                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-purple-500"
                                >
                                  <option value="">Select Account</option>
                                  <option value="cash">
                                    💵 Cash (Balance:{" "}
                                    {formatCurrency(cashBalance)})
                                  </option>
                                  {bankAccounts
                                    .filter(
                                      (acc) =>
                                        (acc.account_type ||
                                          acc.accountType) !== "cash",
                                    )
                                    .map((acc) => (
                                      <option key={acc.id} value={acc.id}>
                                        🏦{" "}
                                        {acc.accountName || acc.name || "Bank"}
                                        {acc.bankName
                                          ? " - " + acc.bankName
                                          : ""}{" "}
                                        (Balance:{" "}
                                        {formatCurrency(
                                          parseFloat(
                                            acc.current_balance ||
                                              acc.currentBalance ||
                                              0,
                                          ),
                                        )}
                                        )
                                      </option>
                                    ))}
                                </select>
                              </div>
                              <AmountInput
                                label="Amount to Pay"
                                value={formData.itemPaymentAmount}
                                onChange={(v) =>
                                  setFormData((prev) => ({
                                    ...prev,
                                    itemPaymentAmount: v,
                                  }))
                                }
                                maxAmount={purchase.itemsTotal}
                                hint="Defaults to items total"
                              />
                            </>
                          )}
                        </div>
                      </div>
                    )}

                    {formData.transactionScenario === "credit_both" && (
                      <div className="border-b pb-4">
                        <div className="bg-blue-50 p-3 rounded border border-blue-200">
                          <p className="text-sm text-blue-800">
                            <strong>Credit with both:</strong> Customer will pay
                            later; supplier will be paid later. No receive/pay
                            questions.
                          </p>
                        </div>
                      </div>
                    )}

                    {formData.transactionScenario ===
                      "customer_pay_supplier" && (
                      <div className="border-b pb-4">
                        <h3 className="text-md font-semibold text-gray-900 mb-3">
                          Customer Pay to Supplier
                        </h3>
                        <div className="space-y-3">
                          <div className="bg-yellow-50 p-3 rounded border border-yellow-200">
                            <p className="text-sm text-yellow-800 mb-3">
                              <strong>Note:</strong> Customer pays supplier
                              directly. No balance changes for items. Flow:{" "}
                              <strong>Customer → Supplier</strong>
                            </p>
                          </div>
                          <AmountInput
                            label="Amount *"
                            value={formData.customerPayToSupplierAmount}
                            onChange={(v) =>
                              setFormData((prev) => ({
                                ...prev,
                                customerPayToSupplierAmount: v,
                              }))
                            }
                            maxAmount={purchase.itemsTotal}
                            hint="Amount customer pays directly to supplier"
                            required
                          />
                        </div>
                      </div>
                    )}

                    {/* 3. Rent Payment - always shown */}
                    <div>
                      <h3 className="text-md font-semibold text-gray-900 mb-3">
                        Rent Payment
                      </h3>
                      <div className="space-y-3">
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Who Will Pay Rent? *
                          </label>
                          <select
                            required
                            value={formData.rentPayer}
                            onChange={(e) =>
                              setFormData((prev) => ({
                                ...prev,
                                rentPayer: e.target.value,
                                rentPaymentType: "credit",
                                rentPaymentAccountId: "",
                                rentPaymentAmount: "",
                              }))
                            }
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-purple-500"
                          >
                            <option value="you">1. You</option>
                            <option value="customer">2. Customer</option>
                            <option value="supplier">3. Supplier</option>
                            <option value="pay_from_customer">
                              4. Pay from customer account
                            </option>
                            <option value="pay_from_supplier">
                              5. Pay from supplier account
                            </option>
                          </select>
                        </div>
                        {formData.rentPayer === "you" && (
                          <>
                            <div>
                              <label className="block text-sm font-medium text-gray-700 mb-1">
                                Rent Payment Type *
                              </label>
                              <select
                                required
                                value={formData.rentPaymentType}
                                onChange={(e) =>
                                  setFormData((prev) => ({
                                    ...prev,
                                    rentPaymentType: e.target.value,
                                    rentPaymentAccountId: "",
                                    rentPaymentAmount: "",
                                  }))
                                }
                                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-purple-500"
                              >
                                <option value="credit">
                                  Credit (Pay later)
                                </option>
                                <option value="pay_now">Pay Now</option>
                              </select>
                            </div>
                            {formData.rentPaymentType === "pay_now" && (
                              <>
                                <div className="grid grid-cols-2 gap-3">
                                  <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">
                                      From (Payment Account) *
                                    </label>
                                    <select
                                      required
                                      value={formData.rentPaymentAccountId}
                                      onChange={(e) =>
                                        setFormData((prev) => ({
                                          ...prev,
                                          rentPaymentAccountId: e.target.value,
                                        }))
                                      }
                                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-purple-500"
                                    >
                                      <option value="">Select Account</option>
                                      <option value="cash">
                                        💵 Cash (Balance:{" "}
                                        {formatCurrency(cashBalance)})
                                      </option>
                                      {bankAccounts
                                        .filter((acc) => {
                                          const accountType =
                                            acc.account_type || acc.accountType;
                                          return accountType !== "cash";
                                        })
                                        .map((account) => {
                                          const accountName =
                                            account.accountName ||
                                            account.name ||
                                            "Bank Account";
                                          const bankName =
                                            account.bankName || "";
                                          const balance = parseFloat(
                                            account.current_balance ||
                                              account.currentBalance ||
                                              0,
                                          );
                                          return (
                                            <option
                                              key={account.id}
                                              value={account.id}
                                            >
                                              🏦 {accountName}
                                              {bankName
                                                ? " - " + bankName
                                                : ""}{" "}
                                              (Balance:{" "}
                                              {formatCurrency(balance)})
                                            </option>
                                          );
                                        })}
                                    </select>
                                  </div>
                                  <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">
                                      To (Vehicle/Truck Number)
                                    </label>
                                    <input
                                      type="text"
                                      value={
                                        formData.trucks
                                          .filter((t) => t.vehicleNumber)
                                          .map((t) => t.vehicleNumber)
                                          .join(", ") || "No vehicle selected"
                                      }
                                      disabled
                                      className="w-full px-3 py-2 border border-gray-300 rounded-md bg-gray-100 text-gray-600 cursor-not-allowed"
                                    />
                                  </div>
                                </div>
                                <AmountInput
                                  label="Rent Payment Amount"
                                  value={formData.rentPaymentAmount}
                                  onChange={(v) =>
                                    setFormData((prev) => ({
                                      ...prev,
                                      rentPaymentAmount: v,
                                    }))
                                  }
                                  maxAmount={purchase.totalRent}
                                  hint="Defaults to total rent"
                                />
                              </>
                            )}
                            <p className="text-xs text-gray-500">
                              Rent will be written on bill. You pay from
                              business bank/cash.
                            </p>
                          </>
                        )}
                        {formData.rentPayer === "customer" && (
                          <div className="bg-blue-50 p-3 rounded border border-blue-200">
                            <p className="text-sm text-blue-800">
                              <strong>Note:</strong> Rent will be written on
                              bill only. No balance changes.
                            </p>
                          </div>
                        )}
                        {formData.rentPayer === "supplier" && (
                          <div className="bg-blue-50 p-3 rounded border border-blue-200">
                            <p className="text-sm text-blue-800">
                              <strong>Note:</strong> Rent will be written on
                              bill only. No balance changes.
                            </p>
                          </div>
                        )}
                        {(formData.rentPayer === "pay_from_customer" ||
                          formData.rentPayer === "pay_from_supplier") && (
                          <>
                            <div className="bg-amber-50 p-3 rounded border border-amber-200 mb-3">
                              <p className="text-sm text-amber-800">
                                <strong>Pay from business account:</strong>{" "}
                                Business pays rent from own bank/cash. Rent was
                                payable by{" "}
                                {formData.rentPayer === "pay_from_customer"
                                  ? "customer"
                                  : "supplier"}{" "}
                                → we{" "}
                                {formData.rentPayer === "pay_from_customer"
                                  ? "add to customer balance (they owe us)"
                                  : "deduct from supplier balance"}
                                . Partial payment allowed.
                              </p>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                  From (Your Account) *
                                </label>
                                <select
                                  required
                                  value={formData.rentPaymentAccountId}
                                  onChange={(e) =>
                                    setFormData((prev) => ({
                                      ...prev,
                                      rentPaymentAccountId: e.target.value,
                                    }))
                                  }
                                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-purple-500"
                                >
                                  <option value="">Select Account</option>
                                  <option value="cash">
                                    💵 Cash (Balance:{" "}
                                    {formatCurrency(cashBalance)})
                                  </option>
                                  {bankAccounts
                                    .filter(
                                      (acc) =>
                                        (acc.account_type ||
                                          acc.accountType) !== "cash",
                                    )
                                    .map((acc) => (
                                      <option key={acc.id} value={acc.id}>
                                        🏦{" "}
                                        {acc.accountName || acc.name || "Bank"}
                                        {acc.bankName
                                          ? ` - ${acc.bankName}`
                                          : ""}{" "}
                                        (
                                        {formatCurrency(
                                          acc.current_balance ||
                                            acc.currentBalance ||
                                            0,
                                        )}
                                        )
                                      </option>
                                    ))}
                                </select>
                              </div>
                              <AmountInput
                                label="Amount (from business) *"
                                value={formData.rentPaymentAmount}
                                onChange={(v) =>
                                  setFormData((prev) => ({
                                    ...prev,
                                    rentPaymentAmount: v,
                                  }))
                                }
                                maxAmount={purchase?.totalRent ?? 0}
                                hint="Partial payment allowed"
                                required
                              />
                            </div>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Notes */}
                <div className="bg-white border border-gray-200 rounded-lg p-4">
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Notes (Optional)
                  </label>
                  <textarea
                    value={formData.notes}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        notes: e.target.value,
                      }))
                    }
                    rows={3}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500"
                    placeholder="Additional notes for this trade"
                  />
                </div>

                {/* Profit Summary */}
                <div className="bg-gradient-to-r from-purple-50 to-indigo-50 border-2 border-purple-300 rounded-lg p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-lg font-semibold text-gray-900">
                        Trade Summary
                      </h3>
                      <div className="mt-2 space-y-1 text-sm text-gray-600">
                        <div>Purchase: {formatCurrency(purchase.total)}</div>
                        <div>Sale: {formatCurrency(sale.total)}</div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-sm text-gray-600">Profit</div>
                      <div
                        className={`text-3xl font-bold ${profit.profit >= 0 ? "text-green-600" : "text-red-600"}`}
                      >
                        {formatCurrency(profit.profit)}
                      </div>
                      <div className="text-sm text-gray-500">
                        Margin: {profit.profitMargin}%
                      </div>
                    </div>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex justify-end space-x-3">
                  <button
                    type="button"
                    onClick={handleShowSummary}
                    className="px-6 py-3 bg-blue-600 text-white font-semibold rounded-lg hover:bg-blue-700 flex items-center space-x-2"
                  >
                    <EyeIcon className="w-5 h-5" />
                    <span>View Summary</span>
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="px-6 py-3 bg-gradient-to-r from-blue-600 to-purple-600 text-white font-semibold rounded-lg hover:from-blue-700 hover:to-purple-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center space-x-2"
                  >
                    {isSubmitting ? (
                      <>
                        <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
                        <span>
                          {editingTrade
                            ? "Updating Trade..."
                            : "Creating Trade..."}
                        </span>
                      </>
                    ) : (
                      <>
                        {editingTrade ? (
                          <PencilSquareIcon className="w-5 h-5" />
                        ) : (
                          <PlusIcon className="w-5 h-5" />
                        )}
                        <span>
                          {editingTrade
                            ? "Update Direct Trade"
                            : "Create Direct Trade"}
                        </span>
                      </>
                    )}
                  </button>
                </div>
              </form>

              {/* Summary Modal */}
              {showSummaryModal && (
                <div
                  className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[60] p-4"
                  onClick={(e) => {
                    if (e.target === e.currentTarget) {
                      setShowSummaryModal(false);
                    }
                  }}
                >
                  <div
                    className="bg-white rounded-lg max-w-4xl w-full max-h-[90vh] overflow-y-auto"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="p-6">
                      <div className="flex items-center justify-between mb-6">
                        <h2 className="text-2xl font-bold text-gray-900">
                          Trade Summary
                        </h2>
                        <button
                          onClick={() => setShowSummaryModal(false)}
                          className="text-gray-400 hover:text-gray-600"
                        >
                          <XMarkIcon className="w-6 h-6" />
                        </button>
                      </div>

                      {(() => {
                        const summary = generateSummary();
                        return (
                          <div className="space-y-6">
                            {/* Stock Information */}
                            <div className="bg-gray-50 p-4 rounded-lg">
                              <h3 className="font-semibold text-gray-900 mb-3">
                                Stock Information
                              </h3>
                              <div className="space-y-2 text-sm">
                                <div className="flex justify-between">
                                  <span className="text-gray-600">Item:</span>
                                  <span className="font-medium">
                                    {formData.itemName}
                                  </span>
                                </div>
                                <div className="flex justify-between">
                                  <span className="text-gray-600">
                                    Total Weight:
                                  </span>
                                  <span className="font-medium">
                                    {summary.purchase.totalWeight} kg
                                  </span>
                                </div>
                                <div className="flex justify-between">
                                  <span className="text-gray-600">
                                    Purchase Rate:
                                  </span>
                                  <span className="font-medium">
                                    {formatCurrency(
                                      parseFloat(formData.purchaseRatePerKg) ||
                                        0,
                                    )}
                                    /kg
                                  </span>
                                </div>
                                <div className="flex justify-between">
                                  <span className="text-gray-600">
                                    Sale Rate:
                                  </span>
                                  <span className="font-medium">
                                    {formatCurrency(
                                      parseFloat(formData.saleRatePerKg) || 0,
                                    )}
                                    /kg
                                  </span>
                                </div>
                                <div className="flex justify-between">
                                  <span className="text-gray-600">Note:</span>
                                  <span className="font-medium text-blue-600">
                                    Direct Trade - No warehouse stock
                                  </span>
                                </div>
                              </div>
                            </div>

                            {/* Vehicle Information */}
                            <div className="bg-blue-50 p-4 rounded-lg">
                              <h3 className="font-semibold text-gray-900 mb-3">
                                Vehicle Information
                              </h3>
                              <div className="space-y-2">
                                {summary.trucks.map((truck, index) => (
                                  <div
                                    key={index}
                                    className="bg-white p-3 rounded border border-blue-200"
                                  >
                                    <div className="text-sm space-y-1">
                                      <div className="flex justify-between">
                                        <span className="text-gray-600">
                                          Truck {index + 1}:
                                        </span>
                                        <span className="font-medium">
                                          {truck.vehicleNumber || "N/A"}
                                        </span>
                                      </div>
                                      <div className="flex justify-between">
                                        <span className="text-gray-600">
                                          Weight:
                                        </span>
                                        <span className="font-medium">
                                          {parseFloat(truck.weight) || 0} kg
                                        </span>
                                      </div>
                                      <div className="flex justify-between">
                                        <span className="text-gray-600">
                                          Rent:
                                        </span>
                                        <span className="font-medium">
                                          {formatCurrency(
                                            parseFloat(truck.rent) || 0,
                                          )}
                                        </span>
                                      </div>
                                    </div>
                                  </div>
                                ))}
                                <div className="mt-2 pt-2 border-t border-blue-200">
                                  <div className="flex justify-between text-sm font-semibold">
                                    <span>Total Rent:</span>
                                    <span>
                                      {formatCurrency(
                                        summary.purchase.totalRent,
                                      )}
                                    </span>
                                  </div>
                                </div>
                              </div>
                            </div>

                            {/* Supplier Account Information */}
                            <div className="bg-yellow-50 p-4 rounded-lg">
                              <h3 className="font-semibold text-gray-900 mb-3">
                                Supplier Account Information
                              </h3>
                              <div className="space-y-2 text-sm">
                                <div className="flex justify-between">
                                  <span className="text-gray-600">
                                    Supplier:
                                  </span>
                                  <span className="font-medium">
                                    {summary.supplier.name}
                                  </span>
                                </div>
                                <div className="flex justify-between">
                                  <span className="text-gray-600">
                                    Current Balance:
                                  </span>
                                  <span className="font-medium">
                                    {formatCurrency(
                                      Math.abs(summary.supplier.currentBalance),
                                    )}{" "}
                                    ({summary.supplier.balanceType})
                                  </span>
                                </div>
                                <div className="flex justify-between">
                                  <span className="text-gray-600">
                                    Items Amount:
                                  </span>
                                  <span className="font-medium text-blue-600">
                                    +
                                    {formatCurrency(
                                      summary.purchase.itemsTotal,
                                    )}
                                  </span>
                                </div>
                                {summary.paymentInfo.rentPayment.payer ===
                                  "pay_from_supplier" && (
                                  <div className="flex justify-between">
                                    <span className="text-gray-600">
                                      Rent (business paid, deduct from
                                      supplier):
                                    </span>
                                    <span className="font-medium text-green-600">
                                      -
                                      {formatCurrency(
                                        summary.paymentInfo.rentPayment.amount,
                                      )}
                                    </span>
                                  </div>
                                )}
                                {summary.paymentInfo.itemPayment.type ===
                                  "pay_now" && (
                                  <div className="flex justify-between">
                                    <span className="text-gray-600">
                                      Payment Received:
                                    </span>
                                    <span className="font-medium text-green-600">
                                      -
                                      {formatCurrency(
                                        summary.paymentInfo.itemPayment.amount,
                                      )}
                                    </span>
                                  </div>
                                )}
                                <div className="pt-2 border-t border-yellow-200">
                                  <div className="flex justify-between font-semibold">
                                    <span>New Balance:</span>
                                    <span>
                                      {formatCurrency(
                                        Math.abs(summary.supplier.newBalance),
                                      )}{" "}
                                      ({summary.supplier.newBalanceType})
                                    </span>
                                  </div>
                                </div>
                              </div>
                            </div>

                            {/* Customer Account Information */}
                            <div className="bg-green-50 p-4 rounded-lg">
                              <h3 className="font-semibold text-gray-900 mb-3">
                                Customer Account Information
                              </h3>
                              <div className="space-y-2 text-sm">
                                <div className="flex justify-between">
                                  <span className="text-gray-600">
                                    Customer:
                                  </span>
                                  <span className="font-medium">
                                    {summary.customer.name}
                                  </span>
                                </div>
                                <div className="flex justify-between">
                                  <span className="text-gray-600">
                                    Current Balance:
                                  </span>
                                  <span className="font-medium">
                                    {formatCurrency(
                                      Math.abs(summary.customer.currentBalance),
                                    )}{" "}
                                    ({summary.customer.balanceType})
                                  </span>
                                </div>
                                <div className="flex justify-between">
                                  <span className="text-gray-600">
                                    Items Amount:
                                  </span>
                                  <span className="font-medium text-red-600">
                                    +{formatCurrency(summary.sale.itemsTotal)}
                                  </span>
                                </div>
                                {summary.paymentInfo.rentPayment.payer ===
                                  "pay_from_customer" && (
                                  <div className="flex justify-between">
                                    <span className="text-gray-600">
                                      Rent (business paid on customer's behalf,
                                      add to balance):
                                    </span>
                                    <span className="font-medium text-red-600">
                                      +
                                      {formatCurrency(
                                        summary.paymentInfo.rentPayment.amount,
                                      )}
                                    </span>
                                  </div>
                                )}
                                {summary.paymentInfo.customerPayment.type ===
                                  "receive_now" && (
                                  <div className="flex justify-between">
                                    <span className="text-gray-600">
                                      Payment Received:
                                    </span>
                                    <span className="font-medium text-green-600">
                                      -
                                      {formatCurrency(
                                        summary.paymentInfo.customerPayment
                                          .amount,
                                      )}
                                    </span>
                                  </div>
                                )}
                                {summary.paymentInfo.customerPayment.type ===
                                  "customer_pay_supplier" && (
                                  <div className="flex justify-between">
                                    <span className="text-gray-600">
                                      Payment Type:
                                    </span>
                                    <span className="font-medium text-blue-600">
                                      Customer pays supplier directly
                                    </span>
                                  </div>
                                )}
                                <div className="pt-2 border-t border-green-200">
                                  <div className="flex justify-between font-semibold">
                                    <span>New Balance:</span>
                                    <span>
                                      {formatCurrency(
                                        Math.abs(summary.customer.newBalance),
                                      )}{" "}
                                      ({summary.customer.newBalanceType})
                                    </span>
                                  </div>
                                </div>
                              </div>
                            </div>

                            {/* Payment Summary */}
                            <div className="bg-purple-50 p-4 rounded-lg">
                              <h3 className="font-semibold text-gray-900 mb-3">
                                Payment Summary
                              </h3>
                              <div className="space-y-2 text-sm">
                                <div className="flex justify-between">
                                  <span className="text-gray-600">
                                    Items Payment:
                                  </span>
                                  <span className="font-medium">
                                    {summary.paymentInfo.customerPaysSupplier
                                      ? `Customer pays supplier: ${formatCurrency(summary.paymentInfo.customerPayment.amount)}`
                                      : summary.paymentInfo.itemPayment.type ===
                                          "pay_now"
                                        ? `Paid: ${formatCurrency(summary.paymentInfo.itemPayment.amount)}`
                                        : "Credit"}
                                  </span>
                                </div>
                                <div className="flex justify-between">
                                  <span className="text-gray-600">
                                    Rent Payment:
                                  </span>
                                  <span className="font-medium">
                                    {summary.paymentInfo.rentPayment.payer ===
                                    "you"
                                      ? summary.paymentInfo.rentPayment.type ===
                                        "pay_now"
                                        ? `You paid: ${formatCurrency(summary.paymentInfo.rentPayment.amount)}`
                                        : "You (credit)"
                                      : summary.paymentInfo.rentPayment
                                            .payer === "customer" ||
                                          summary.paymentInfo.rentPayment
                                            .payer === "supplier"
                                        ? "Written on bill only"
                                        : summary.paymentInfo.rentPayment
                                              .payer === "pay_from_customer"
                                          ? `From customer account: business paid ${formatCurrency(summary.paymentInfo.rentPayment.amount)}, +to customer`
                                          : summary.paymentInfo.rentPayment
                                                .payer === "pay_from_supplier"
                                            ? `From supplier account: business paid ${formatCurrency(summary.paymentInfo.rentPayment.amount)}, -from supplier`
                                            : `Paid by ${summary.paymentInfo.rentPayment.payer}`}
                                  </span>
                                </div>
                                <div className="flex justify-between">
                                  <span className="text-gray-600">
                                    Customer Payment:
                                  </span>
                                  <span className="font-medium">
                                    {summary.paymentInfo.customerPayment
                                      .type === "receive_now"
                                      ? `Received: ${formatCurrency(summary.paymentInfo.customerPayment.amount)}`
                                      : summary.paymentInfo.customerPayment
                                            .type === "customer_pay_supplier"
                                        ? "Customer pays supplier directly"
                                        : "Credit"}
                                  </span>
                                </div>
                              </div>
                            </div>

                            {/* Profit Margin */}
                            <div className="bg-gradient-to-r from-green-50 to-blue-50 p-4 rounded-lg border-2 border-green-300">
                              <h3 className="font-semibold text-gray-900 mb-3">
                                Profit Analysis
                              </h3>
                              <div className="space-y-2 text-sm">
                                <div className="flex justify-between">
                                  <span className="text-gray-600">
                                    Purchase Total:
                                  </span>
                                  <span className="font-medium">
                                    {formatCurrency(summary.purchase.total)}
                                  </span>
                                </div>
                                <div className="flex justify-between">
                                  <span className="text-gray-600">
                                    Sale Total:
                                  </span>
                                  <span className="font-medium">
                                    {formatCurrency(summary.sale.total)}
                                  </span>
                                </div>
                                <div className="pt-2 border-t border-green-200">
                                  <div className="flex justify-between font-bold text-lg">
                                    <span>Profit:</span>
                                    <span
                                      className={
                                        summary.profit.profit >= 0
                                          ? "text-green-600"
                                          : "text-red-600"
                                      }
                                    >
                                      {formatCurrency(summary.profit.profit)}
                                    </span>
                                  </div>
                                  <div className="flex justify-between text-sm mt-1">
                                    <span className="text-gray-600">
                                      Profit Margin:
                                    </span>
                                    <span className="font-semibold">
                                      {summary.profit.profitMargin}%
                                    </span>
                                  </div>
                                </div>
                              </div>
                            </div>

                            {/* Action Buttons */}
                            <div className="flex justify-end space-x-3 pt-4 border-t">
                              <button
                                onClick={() => setShowSummaryModal(false)}
                                className="px-6 py-2 bg-gray-500 text-white rounded-lg hover:bg-gray-600"
                              >
                                Cancel
                              </button>
                              <button
                                onClick={handleSubmit}
                                disabled={isSubmitting}
                                className="px-6 py-2 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-lg hover:from-blue-700 hover:to-purple-700 disabled:opacity-50"
                              >
                                {isSubmitting
                                  ? editingTrade
                                    ? "Updating..."
                                    : "Creating..."
                                  : editingTrade
                                    ? "Confirm & Update Trade"
                                    : "Confirm & Create Trade"}
                              </button>
                            </div>
                          </div>
                        );
                      })()}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
    </>
  );
};

export default withConfirmDialog(DirectTrade);
