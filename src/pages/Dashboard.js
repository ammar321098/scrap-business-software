import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  formatCurrency,
  formatCurrencyCompact,
  formatNumberCompact,
} from "../utils/currency";
import {
  ArrowTrendingUpIcon,
  ArrowTrendingDownIcon,
  BanknotesIcon,
  ShoppingCartIcon,
  CubeIcon,
  BuildingOfficeIcon,
  DocumentTextIcon,
  PlusIcon,
  UserPlusIcon,
  BuildingOffice2Icon,
  TruckIcon as TruckIconSolid,
  ChartBarSquareIcon,
} from "@heroicons/react/24/outline";
import PremiumLineChart from "../components/PremiumLineChart";

const Dashboard = () => {
  const navigate = useNavigate();
  const [companySettings, setCompanySettings] = useState({
    name: "Scrap Manager",
  });
  const [dashboardData, setDashboardData] = useState({
    totalSales: 0,
    totalPurchases: 0,
    totalPayable: 0,
    totalReceivable: 0,
    stockValue: 0,
    cashInHand: 0,
    cashInBank: 0,
    monthlyPerformance: [],
    topPerformers: [],
    recentTransactions: [],
    recentVehicles: [],
    salesTrend: "+0%",
    purchasesTrend: "+0%",
    stockTrend: "+0%",
  });

  const [chartType, setChartType] = useState("pie");
  const [loading, setLoading] = useState(true);
  const [payables, setPayables] = useState([]);
  const [receivables, setReceivables] = useState([]);

  // Enhanced filter states for comprehensive analytics
  const [filters, setFilters] = useState({
    timeFilter: "thisMonth",
    customerFilter: "all",
    supplierFilter: "all",
    categoryFilter: "all",
    minAmount: "",
    maxAmount: "",
    transactionType: "all", // 'all', 'sales', 'purchases'
  });

  // Available filter options
  const [filterOptions, setFilterOptions] = useState({
    customers: [],
    suppliers: [],
    categories: [],
  });

  useEffect(() => {
    loadDashboardData();
  }, [filters]);

  useEffect(() => {
    loadCompanySettings();
    loadFilterOptions();
  }, []);

  const loadCompanySettings = async () => {
    try {
      if (window.electronAPI) {
        const settings = await window.electronAPI.storageGetCompanySettings();
        if (settings) {
          setCompanySettings(settings);
        }
      }
    } catch (error) {
      console.error("Error loading company settings:", error);
    }
  };

  const loadFilterOptions = async () => {
    try {
      if (window.electronAPI) {
        const [customers, suppliers, categories] = await Promise.all([
          window.electronAPI.getCustomers().catch(() => []),
          window.electronAPI.getSuppliers().catch(() => []),
          window.electronAPI.getCategories().catch(() => []),
        ]);

        setFilterOptions({
          customers: customers.map((c) => ({
            id: c.id,
            name: c.name || c.customerName,
          })),
          suppliers: suppliers.map((s) => ({
            id: s.id,
            name: s.name || s.supplierName,
          })),
          categories: categories.map((cat) => ({ id: cat.id, name: cat.name })),
        });
      }
    } catch (error) {
      console.error("Error loading filter options:", error);
    }
  };

  // Format date as local YYYY-MM-DD for consistent date-only comparison (avoids timezone excluding records)
  const toLocalDateString = (date) => {
    if (!date) return "";
    const d =
      typeof date === "string"
        ? new Date(date + (date.length <= 10 ? "T12:00:00" : ""))
        : new Date(date);
    if (isNaN(d.getTime())) return "";
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  };

  // Comprehensive filtering function
  const applyFilters = (data, dataType) => {
    let filtered = [...data];

    // Time filter: compare date-only (local) so DB dates (YYYY-MM-DD) match the selected period correctly
    const { startDate, endDate } = getDateRange(filters.timeFilter);
    const startStr = toLocalDateString(startDate);
    const endStr = toLocalDateString(endDate);
    filtered = filtered.filter((item) => {
      const raw = (item.date || item.created_at || "").toString().trim();
      const itemDateStr = raw ? raw.slice(0, 10) : "";
      if (!itemDateStr) return false;
      return itemDateStr >= startStr && itemDateStr <= endStr;
    });

    // Customer filter (for sales)
    if (filters.customerFilter !== "all" && dataType === "sales") {
      filtered = filtered.filter((item) => {
        const customerName = item.customerName || item.customer_name;
        return customerName === filters.customerFilter;
      });
    }

    // Supplier filter (for purchases)
    if (filters.supplierFilter !== "all" && dataType === "purchases") {
      filtered = filtered.filter((item) => {
        const supplierName = item.supplierName || item.supplier_name;
        return supplierName === filters.supplierFilter;
      });
    }

    // Amount range filter (support both camelCase and snake_case from API)
    if (filters.minAmount) {
      filtered = filtered.filter((item) => {
        const amount = parseFloat(item.totalAmount ?? item.total_amount) || 0;
        return amount >= parseFloat(filters.minAmount);
      });
    }

    if (filters.maxAmount) {
      filtered = filtered.filter((item) => {
        const amount = parseFloat(item.totalAmount ?? item.total_amount) || 0;
        return amount <= parseFloat(filters.maxAmount);
      });
    }

    // Transaction type filter
    if (filters.transactionType !== "all") {
      if (filters.transactionType === "sales") {
        filtered = filtered.filter((item) => dataType === "sales");
      } else if (filters.transactionType === "purchases") {
        filtered = filtered.filter((item) => dataType === "purchases");
      }
    }

    return filtered;
  };

  const getDateRange = (filter, previous = false) => {
    const now = new Date();
    const startDate = new Date();
    const endDate = new Date();

    switch (filter) {
      case "today":
        startDate.setHours(0, 0, 0, 0);
        endDate.setHours(23, 59, 59, 999);
        break;
      case "thisWeek":
        const dayOfWeek = now.getDay();
        startDate.setDate(now.getDate() - dayOfWeek);
        startDate.setHours(0, 0, 0, 0);
        endDate.setDate(startDate.getDate() + 6);
        endDate.setHours(23, 59, 59, 999);
        break;
      case "thisMonth":
        startDate.setDate(1);
        startDate.setHours(0, 0, 0, 0);
        endDate.setMonth(endDate.getMonth() + 1, 0);
        endDate.setHours(23, 59, 59, 999);
        break;
      case "lastMonth":
        startDate.setMonth(now.getMonth() - 1, 1);
        startDate.setHours(0, 0, 0, 0);
        endDate.setMonth(now.getMonth(), 0);
        endDate.setHours(23, 59, 59, 999);
        break;
      case "3months":
        startDate.setMonth(now.getMonth() - 3);
        startDate.setDate(1);
        startDate.setHours(0, 0, 0, 0);
        endDate.setHours(23, 59, 59, 999);
        break;
      case "6months":
        startDate.setMonth(now.getMonth() - 6);
        startDate.setDate(1);
        startDate.setHours(0, 0, 0, 0);
        endDate.setHours(23, 59, 59, 999);
        break;
      default:
        startDate.setMonth(now.getMonth() - 6);
        startDate.setDate(1);
        startDate.setHours(0, 0, 0, 0);
        endDate.setHours(23, 59, 59, 999);
    }

    if (previous) {
      const periodLength = endDate.getTime() - startDate.getTime();
      const prevEndDate = new Date(startDate.getTime() - 1);
      const prevStartDate = new Date(prevEndDate.getTime() - periodLength);
      return { startDate: prevStartDate, endDate: prevEndDate };
    }

    return { startDate, endDate };
  };

  const loadDashboardData = async () => {
    try {
      setLoading(true);

      if (window.electronAPI) {
        // Load real data from database
        const [
          sales,
          purchases,
          items,
          customers,
          suppliers,
          payablesReceivables,
          transactions,
          cashMovements,
        ] = await Promise.all([
          window.electronAPI.getSales().catch(() => []),
          window.electronAPI.getPurchases().catch(() => []),
          window.electronAPI.getItems().catch(() => []),
          window.electronAPI.getCustomers().catch(() => []),
          window.electronAPI.getSuppliers().catch(() => []),
          window.electronAPI
            .getPayablesReceivables()
            .catch(() => ({ payables: [], receivables: [] })),
          window.electronAPI.getTransactions().catch(() => []),
          window.electronAPI.storageGetAll?.("cash_movements").catch(() => []),
        ]);

        const filteredPayables = (payablesReceivables.payables || []).filter(
          (item) => item.account_type !== "employee",
        );
        const filteredReceivables = (
          payablesReceivables.receivables || []
        ).filter((item) => item.account_type !== "employee");

        setPayables(filteredPayables);
        setReceivables(filteredReceivables);

        // Apply comprehensive filters to sales and purchases
        const filteredSales = applyFilters(sales, "sales");
        const filteredPurchases = applyFilters(purchases, "purchases");

        // Calculate main metrics (support both totalAmount and total_amount from API)
        const totalSales = filteredSales.reduce(
          (sum, sale) =>
            sum + (parseFloat(sale.totalAmount ?? sale.total_amount) || 0),
          0,
        );
        const totalPurchases = filteredPurchases.reduce(
          (sum, purchase) =>
            sum +
            (parseFloat(purchase.totalAmount ?? purchase.total_amount) || 0),
          0,
        );
        // Calculate current stock value from scrap items
        if (items.length === 0) {
        }

        const stockValue = items.reduce((sum, item) => {
          // Align with getItems: value = weight * unit_price when value missing; support both camelCase and snake_case
          const weight = parseFloat(item.weight) || 0;
          const unitPrice =
            parseFloat(item.unitPrice) ?? parseFloat(item.unit_price) ?? 0;
          const value = parseFloat(item.value);
          const itemValue =
            (Number.isFinite(value) && value >= 0
              ? value
              : weight * unitPrice) || 0;
          return sum + itemValue;
        }, 0);

        // If no items found, show 0 instead of NaN
        const finalStockValue = isNaN(stockValue) ? 0 : stockValue;
        // Calculate stock movement trend based on filtered purchases
        const stockPurchasedInPeriod = filteredPurchases.reduce(
          (sum, purchase) => {
            return (
              sum +
              (parseFloat(purchase.totalAmount ?? purchase.total_amount) || 0)
            );
          },
          0,
        );

        // Load employees and vehicles for complete payables/receivables calculation
        const [employees, vehicles] = await Promise.all([
          window.electronAPI.getEmployees().catch(() => []),
          window.electronAPI.getVehicles().catch(() => []),
        ]);

        // Recent vehicles: apply time filter — only vehicles updated/created in the selected period
        const { startDate: vStart, endDate: vEnd } = getDateRange(
          filters.timeFilter,
        );
        const vStartStr = toLocalDateString(vStart);
        const vEndStr = toLocalDateString(vEnd);
        const recentVehicles = (vehicles || [])
          .filter((v) => {
            const raw = (
              v.updated_at ||
              v.updatedAt ||
              v.created_at ||
              v.createdAt ||
              ""
            )
              .toString()
              .trim();
            const dateStr = raw ? raw.slice(0, 10) : "";
            if (!dateStr) return false;
            return dateStr >= vStartStr && dateStr <= vEndStr;
          })
          .sort((a, b) => {
            const dateA = new Date(
              a.updated_at || a.updatedAt || a.created_at || a.createdAt || 0,
            );
            const dateB = new Date(
              b.updated_at || b.updatedAt || b.created_at || b.createdAt || 0,
            );
            return dateB - dateA;
          })
          .slice(0, 5);

        // Payable/Receivable: apply dashboard filter — use outstanding balances from filtered sales/purchases only
        const totalReceivable = filteredSales.reduce((sum, sale) => {
          const bal =
            parseFloat(sale.balanceAmount ?? sale.balance_amount) || 0;
          return sum + (bal > 0 ? bal : 0);
        }, 0);
        const totalPayable = filteredPurchases.reduce((sum, purchase) => {
          const bal =
            parseFloat(purchase.balanceAmount ?? purchase.balance_amount) || 0;
          return sum + (bal > 0 ? bal : 0);
        }, 0);

        // Get bank accounts for accurate cash calculations
        const bankAccounts =
          (await window.electronAPI?.getBankAccounts?.()) || [];

        // Calculate cash in hand (sum of all cash accounts)
        let cashInHand = 0;
        let cashInBank = 0;

        bankAccounts.forEach((account) => {
          const accountType = account.account_type || account.accountType;
          const balance =
            parseFloat(account.current_balance || account.currentBalance) || 0;

          // Cash accounts go to Cash in Hand
          if (accountType === "cash") {
            cashInHand += balance;
          }
          // All non-cash bank accounts are owner bank accounts by default
          // Only exclude if isOwner/is_owner is explicitly set to false
          else {
            // If isOwner is not set or is true, include it in owner bank accounts
            if (account.isOwner !== false && account.is_owner !== false) {
              cashInBank += balance;
            }
          }
        });

        // Calculate performance based on selected time filter with comprehensive filtering
        const performanceData = [];

        if (filters.timeFilter === "today") {
          // Show hourly data for today
          for (let i = 0; i < 24; i++) {
            const hourStart = new Date();
            hourStart.setHours(i, 0, 0, 0);
            const hourEnd = new Date();
            hourEnd.setHours(i, 59, 59, 999);

            // Apply filters to hourly data
            const hourlySales = applyFilters(sales, "sales").filter((sale) => {
              const saleDate = new Date(sale.date || sale.created_at);
              return saleDate >= hourStart && saleDate <= hourEnd;
            });

            const hourlyPurchases = applyFilters(purchases, "purchases").filter(
              (purchase) => {
                const purchaseDate = new Date(
                  purchase.date || purchase.created_at,
                );
                return purchaseDate >= hourStart && purchaseDate <= hourEnd;
              },
            );

            const hourSales = hourlySales.reduce(
              (sum, sale) =>
                sum + (parseFloat(sale.totalAmount ?? sale.total_amount) || 0),
              0,
            );
            const hourPurchases = hourlyPurchases.reduce(
              (sum, purchase) =>
                sum +
                (parseFloat(purchase.totalAmount ?? purchase.total_amount) ||
                  0),
              0,
            );

            performanceData.push({
              period: `${i.toString().padStart(2, "0")}:00`,
              sales: hourSales,
              purchases: hourPurchases,
              profit: hourSales - hourPurchases,
            });
          }
        } else if (filters.timeFilter === "thisWeek") {
          // Show daily data for the last 7 days (including today)
          for (let i = 6; i >= 0; i--) {
            const dayDate = new Date();
            dayDate.setDate(dayDate.getDate() - i);
            const dayStart = new Date(dayDate);
            dayStart.setHours(0, 0, 0, 0);
            const dayEnd = new Date(dayDate);
            dayEnd.setHours(23, 59, 59, 999);

            // Apply filters to daily data
            const dailySales = applyFilters(sales, "sales").filter((sale) => {
              const saleDate = new Date(sale.date || sale.created_at);
              return saleDate >= dayStart && saleDate <= dayEnd;
            });

            const dailyPurchases = applyFilters(purchases, "purchases").filter(
              (purchase) => {
                const purchaseDate = new Date(
                  purchase.date || purchase.created_at,
                );
                return purchaseDate >= dayStart && purchaseDate <= dayEnd;
              },
            );

            const daySales = dailySales.reduce(
              (sum, sale) =>
                sum + (parseFloat(sale.totalAmount ?? sale.total_amount) || 0),
              0,
            );
            const dayPurchases = dailyPurchases.reduce(
              (sum, purchase) =>
                sum +
                (parseFloat(purchase.totalAmount ?? purchase.total_amount) ||
                  0),
              0,
            );

            performanceData.push({
              period: dayDate.toLocaleDateString("en-US", {
                weekday: "short",
                day: "numeric",
              }),
              sales: daySales,
              purchases: dayPurchases,
              profit: daySales - dayPurchases,
            });
          }
        } else if (filters.timeFilter === "thisMonth") {
          // Show daily data for this month (from 1st to today)
          const currentDate = new Date();
          const firstDay = new Date(
            currentDate.getFullYear(),
            currentDate.getMonth(),
            1,
          );
          const today = new Date();

          for (
            let day = new Date(firstDay);
            day <= today;
            day.setDate(day.getDate() + 1)
          ) {
            const dayStart = new Date(day);
            dayStart.setHours(0, 0, 0, 0);
            const dayEnd = new Date(day);
            dayEnd.setHours(23, 59, 59, 999);

            // Apply filters to daily data
            const dailySales = applyFilters(sales, "sales").filter((sale) => {
              const saleDate = new Date(sale.date || sale.created_at);
              return saleDate >= dayStart && saleDate <= dayEnd;
            });

            const dailyPurchases = applyFilters(purchases, "purchases").filter(
              (purchase) => {
                const purchaseDate = new Date(
                  purchase.date || purchase.created_at,
                );
                return purchaseDate >= dayStart && purchaseDate <= dayEnd;
              },
            );

            const daySales = dailySales.reduce(
              (sum, sale) =>
                sum + (parseFloat(sale.totalAmount ?? sale.total_amount) || 0),
              0,
            );
            const dayPurchases = dailyPurchases.reduce(
              (sum, purchase) =>
                sum +
                (parseFloat(purchase.totalAmount ?? purchase.total_amount) ||
                  0),
              0,
            );

            performanceData.push({
              period: day.toLocaleDateString("en-US", { day: "numeric" }),
              sales: daySales,
              purchases: dayPurchases,
              profit: daySales - dayPurchases,
            });
          }
        } else if (filters.timeFilter === "lastMonth") {
          const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1);
          const monthStart = new Date(
            lastMonth.getFullYear(),
            lastMonth.getMonth(),
            1,
          );
          const monthEnd = new Date(
            lastMonth.getFullYear(),
            lastMonth.getMonth() + 1,
            0,
          );
          for (
            let day = new Date(monthStart);
            day <= monthEnd;
            day.setDate(day.getDate() + 1)
          ) {
            const dayStart = new Date(day);
            dayStart.setHours(0, 0, 0, 0);
            const dayEnd = new Date(day);
            dayEnd.setHours(23, 59, 59, 999);
            const dailySales = applyFilters(sales, "sales").filter((sale) => {
              const saleDate = new Date(sale.date || sale.created_at);
              return saleDate >= dayStart && saleDate <= dayEnd;
            });
            const dailyPurchases = applyFilters(purchases, "purchases").filter(
              (purchase) => {
                const purchaseDate = new Date(
                  purchase.date || purchase.created_at,
                );
                return purchaseDate >= dayStart && purchaseDate <= dayEnd;
              },
            );
            const daySales = dailySales.reduce(
              (sum, sale) =>
                sum + (parseFloat(sale.totalAmount ?? sale.total_amount) || 0),
              0,
            );
            const dayPurchases = dailyPurchases.reduce(
              (sum, purchase) =>
                sum +
                (parseFloat(purchase.totalAmount ?? purchase.total_amount) ||
                  0),
              0,
            );
            performanceData.push({
              period: day.toLocaleDateString("en-US", {
                day: "numeric",
                month: "short",
              }),
              sales: daySales,
              purchases: dayPurchases,
              profit: daySales - dayPurchases,
            });
          }
        } else if (filters.timeFilter === "3months") {
          for (let i = 2; i >= 0; i--) {
            const monthDate = new Date();
            monthDate.setMonth(monthDate.getMonth() - i);
            const monthStart = new Date(
              monthDate.getFullYear(),
              monthDate.getMonth(),
              1,
            );
            const monthEnd = new Date(
              monthDate.getFullYear(),
              monthDate.getMonth() + 1,
              0,
            );
            const monthlySales = applyFilters(sales, "sales").filter((sale) => {
              const saleDate = new Date(sale.date || sale.created_at);
              return saleDate >= monthStart && saleDate <= monthEnd;
            });
            const monthlyPurchases = applyFilters(
              purchases,
              "purchases",
            ).filter((purchase) => {
              const purchaseDate = new Date(
                purchase.date || purchase.created_at,
              );
              return purchaseDate >= monthStart && purchaseDate <= monthEnd;
            });
            const monthSales = monthlySales.reduce(
              (sum, sale) =>
                sum + (parseFloat(sale.totalAmount ?? sale.total_amount) || 0),
              0,
            );
            const monthPurchases = monthlyPurchases.reduce(
              (sum, purchase) =>
                sum +
                (parseFloat(purchase.totalAmount ?? purchase.total_amount) ||
                  0),
              0,
            );
            performanceData.push({
              period: monthDate.toLocaleDateString("en-US", {
                month: "short",
                year: "numeric",
              }),
              sales: monthSales,
              purchases: monthPurchases,
              profit: monthSales - monthPurchases,
            });
          }
        } else if (filters.timeFilter === "6months") {
          // Show monthly data for last 6 months
          for (let i = 5; i >= 0; i--) {
            const monthDate = new Date();
            monthDate.setMonth(monthDate.getMonth() - i);
            const monthStart = new Date(
              monthDate.getFullYear(),
              monthDate.getMonth(),
              1,
            );
            const monthEnd = new Date(
              monthDate.getFullYear(),
              monthDate.getMonth() + 1,
              0,
            );

            // Apply filters to monthly data
            const monthlySales = applyFilters(sales, "sales").filter((sale) => {
              const saleDate = new Date(sale.date || sale.created_at);
              return saleDate >= monthStart && saleDate <= monthEnd;
            });

            const monthlyPurchases = applyFilters(
              purchases,
              "purchases",
            ).filter((purchase) => {
              const purchaseDate = new Date(
                purchase.date || purchase.created_at,
              );
              return purchaseDate >= monthStart && purchaseDate <= monthEnd;
            });

            const monthSales = monthlySales.reduce(
              (sum, sale) =>
                sum + (parseFloat(sale.totalAmount ?? sale.total_amount) || 0),
              0,
            );
            const monthPurchases = monthlyPurchases.reduce(
              (sum, purchase) =>
                sum +
                (parseFloat(purchase.totalAmount ?? purchase.total_amount) ||
                  0),
              0,
            );

            performanceData.push({
              period: monthDate.toLocaleDateString("en-US", {
                month: "short",
                year: "numeric",
              }),
              sales: monthSales,
              purchases: monthPurchases,
              profit: monthSales - monthPurchases,
            });
          }
        }

        // Get top performers (customers and suppliers combined)
        const performerData = {};

        // Add customers
        filteredSales.forEach((sale) => {
          const customerName = sale.customerName || sale.customer_name;
          if (customerName) {
            if (!performerData[customerName]) {
              performerData[customerName] = {
                name: customerName,
                sales: 0,
                purchases: 0,
                type: "Customer",
              };
            }
            performerData[customerName].sales +=
              parseFloat(sale.totalAmount ?? sale.total_amount) || 0;
          }
        });

        // Add suppliers
        filteredPurchases.forEach((purchase) => {
          const supplierName = purchase.supplierName || purchase.supplier_name;
          if (supplierName) {
            if (!performerData[supplierName]) {
              performerData[supplierName] = {
                name: supplierName,
                sales: 0,
                purchases: 0,
                type: "Supplier",
              };
            }
            performerData[supplierName].purchases +=
              parseFloat(purchase.totalAmount ?? purchase.total_amount) || 0;
          }
        });

        const topPerformers = Object.values(performerData)
          .map((performer) => ({
            ...performer,
            totalValue: performer.sales + performer.purchases,
          }))
          .sort((a, b) => b.totalValue - a.totalValue)
          .slice(0, 5);

        // Get recent transactions within the filtered time period (last 10)
        // Only include purchases that have payment (not pure credit purchases)
        // Credit purchases without any payment should not show as transactions
        const paidPurchases = filteredPurchases.filter((purchase) => {
          const totalAmount = parseFloat(
            purchase.totalAmount || purchase.total_amount || 0,
          );
          const paidAmount = parseFloat(
            purchase.paidAmount || purchase.paid_amount || 0,
          );
          const balanceAmount = parseFloat(
            purchase.balanceAmount || purchase.balance_amount || totalAmount,
          );

          // Show purchases that have ANY payment made:
          // 1. paidAmount > 0 (any payment was made, including immediate payment at purchase time)
          // 2. balanceAmount < totalAmount (some amount was paid, balance is less than total)
          // 3. Or if there's an actual transaction created for this purchase
          const hasPayment =
            totalAmount > 0 && (paidAmount > 0 || balanceAmount < totalAmount);

          // Also check if there's a transaction record for this purchase (immediate payment might create transaction)
          const purchaseRef =
            purchase.referenceNo || purchase.reference_no || "";
          const hasTransaction = transactions.some((txn) => {
            if (!txn.from_account_type) return false;
            const txnNotes = txn.notes || "";
            const txnDesc = txn.description || "";
            return (
              txnNotes.includes(`purchase ${purchase.id}`) ||
              txnNotes.includes(purchaseRef) ||
              txnDesc.includes(`purchase ${purchase.id}`) ||
              txnDesc.includes(purchaseRef) ||
              (txn.reference_no && txn.reference_no.includes(purchaseRef))
            );
          });

          return hasPayment || hasTransaction;
        });

        const periodData = getDateRange(filters.timeFilter, false);
        const purchaseRefs = new Set(
          paidPurchases
            .map((p) => (p.referenceNo || p.reference_no || "").trim())
            .filter(Boolean),
        );
        const txCenterItems = (transactions || [])
          .map((txn) => ({
            ...txn,
            type:
              txn.type === "receipt" || txn.type === "receivable"
                ? "Receipt"
                : txn.type === "payable" || txn.type === "payment"
                  ? "Payment"
                  : txn.type === "expense"
                    ? "Expense"
                    : txn.type || "Transaction",
            amount: parseFloat(txn.amount || txn.total_amount || 0),
            date: txn.date || txn.created_at,
            customerName:
              txn.from_account_type === "customer" ? null : undefined,
            _fromTxCenter: true,
          }))
          .filter((t) => t.amount > 0 && t.date)
          .filter((t) => {
            if (t.type !== "Expense") return true;
            const notes = t.notes || "";
            const match = notes.match(
              /Purchase items payment \(purchase ([^)]+)\)/,
            );
            if (!match) return true;
            const txnPurchaseRef = match[1];
            if (purchaseRefs.has(txnPurchaseRef)) return false;
            return true;
          });

        const cashbookItems = (cashMovements || [])
          .map((m) => ({
            id: "cb-" + m.id,
            type:
              m.type === "Income" || m.type === "Transfer In"
                ? "Cashbook (In)"
                : m.type === "Expense" || m.type === "Transfer Out"
                  ? "Cashbook (Out)"
                  : "Cashbook",
            amount: parseFloat(m.amount) || 0,
            date: m.date || m.created_at,
            description: m.description || `${m.type}: ${m.category || ""}`,
            _fromCashbook: true,
          }))
          .filter((t) => t.amount > 0 && t.date);

        const allTransactions = [
          ...filteredSales.map((s) => ({
            ...s,
            type: "Sale",
            amount: parseFloat(s.totalAmount ?? s.total_amount) || 0,
            date: s.date || s.created_at,
          })),
          ...paidPurchases.map((p) => ({
            ...p,
            type: "Purchase",
            amount: parseFloat(p.totalAmount ?? p.total_amount) || 0,
            date: p.date || p.created_at,
          })),
          ...txCenterItems.filter(
            (t) =>
              new Date(t.date) >= periodData.startDate &&
              new Date(t.date) <= periodData.endDate,
          ),
          ...cashbookItems.filter(
            (t) =>
              new Date(t.date) >= periodData.startDate &&
              new Date(t.date) <= periodData.endDate,
          ),
        ]
          .sort(
            (a, b) =>
              new Date(b.date || b.created_at) -
              new Date(a.date || a.created_at),
          )
          .slice(0, 10);

        // Calculate trends (compare with previous period) — filter by previous period dates only (date-string comparison)
        const prevPeriodData = getDateRange(filters.timeFilter, true);
        const prevStartStr = toLocalDateString(prevPeriodData.startDate);
        const prevEndStr = toLocalDateString(prevPeriodData.endDate);
        const prevSalesData = sales.filter((sale) => {
          const raw = (sale.date || sale.created_at || "").toString().trim();
          const itemDateStr = raw ? raw.slice(0, 10) : "";
          if (!itemDateStr) return false;
          return itemDateStr >= prevStartStr && itemDateStr <= prevEndStr;
        });
        const prevSales = prevSalesData.reduce(
          (sum, sale) =>
            sum + (parseFloat(sale.totalAmount ?? sale.total_amount) || 0),
          0,
        );

        const prevPurchasesData = purchases.filter((purchase) => {
          const raw = (purchase.date || purchase.created_at || "")
            .toString()
            .trim();
          const itemDateStr = raw ? raw.slice(0, 10) : "";
          if (!itemDateStr) return false;
          return itemDateStr >= prevStartStr && itemDateStr <= prevEndStr;
        });
        const prevPurchases = prevPurchasesData.reduce(
          (sum, purchase) =>
            sum +
            (parseFloat(purchase.totalAmount ?? purchase.total_amount) || 0),
          0,
        );

        const salesTrend =
          prevSales > 0
            ? Math.round(((totalSales - prevSales) / prevSales) * 100)
            : 0;
        const purchasesTrend =
          prevPurchases > 0
            ? Math.round(
                ((totalPurchases - prevPurchases) / prevPurchases) * 100,
              )
            : 0;

        // Calculate stock trend based on purchases in current vs previous period
        const prevStockPurchases = prevPurchasesData.reduce(
          (sum, purchase) =>
            sum +
            (parseFloat(purchase.totalAmount ?? purchase.total_amount) || 0),
          0,
        );
        const stockTrend =
          prevStockPurchases > 0
            ? Math.round(
                ((stockPurchasedInPeriod - prevStockPurchases) /
                  prevStockPurchases) *
                  100,
              )
            : 0;

        setDashboardData({
          totalSales,
          totalPurchases,
          totalPayable,
          totalReceivable,
          stockValue: finalStockValue,
          cashInHand,
          cashInBank,
          monthlyPerformance: performanceData,
          topPerformers,
          recentTransactions: allTransactions,
          recentVehicles: recentVehicles,
          salesTrend: `${salesTrend >= 0 ? "+" : ""}${salesTrend}%`,
          purchasesTrend: `${purchasesTrend >= 0 ? "+" : ""}${purchasesTrend}%`,
          stockTrend: `${stockTrend >= 0 ? "+" : ""}${stockTrend}%`,
        });
      } else {
        console.error(
          "Electron API not available - cannot load dashboard data",
        );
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
    } catch (error) {
      console.error("Error loading dashboard data:", error);
    } finally {
      setLoading(false);
    }
  };

  const getTrendIcon = (trend) => {
    return trend.startsWith("+") ? (
      <ArrowTrendingUpIcon className="w-4 h-4 text-green-500" />
    ) : (
      <ArrowTrendingDownIcon className="w-4 h-4 text-red-500" />
    );
  };

  const getTrendColor = (trend) => {
    return trend.startsWith("+") ? "text-green-600" : "text-red-600";
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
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
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">
            Business Dashboard
          </h1>
          <p className="text-gray-600">
            Real-time business analytics and insights
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {/* Time Filter */}
          <select
            value={filters.timeFilter}
            onChange={(e) =>
              setFilters((prev) => ({ ...prev, timeFilter: e.target.value }))
            }
            className="border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
          >
            <option value="today">Today</option>
            <option value="thisWeek">This Week</option>
            <option value="thisMonth">This Month</option>
            <option value="lastMonth">Last Month</option>
            <option value="3months">Last 3 Months</option>
            <option value="6months">Last 6 Months</option>
          </select>
        </div>
      </div>

      {/* Active Filters Summary */}
      {(filters.customerFilter !== "all" ||
        filters.supplierFilter !== "all" ||
        filters.transactionType !== "all" ||
        filters.minAmount ||
        filters.maxAmount) && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <span className="text-sm font-medium text-blue-800">
                Active Filters:
              </span>
              <div className="flex flex-wrap gap-2">
                {filters.customerFilter !== "all" && (
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                    Customer: {filters.customerFilter}
                  </span>
                )}
                {filters.supplierFilter !== "all" && (
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                    Supplier: {filters.supplierFilter}
                  </span>
                )}
                {filters.transactionType !== "all" && (
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-purple-100 text-purple-800">
                    Type: {filters.transactionType}
                  </span>
                )}
                {(filters.minAmount || filters.maxAmount) && (
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800">
                    Amount: {filters.minAmount || "0"} -{" "}
                    {filters.maxAmount || "∞"}
                  </span>
                )}
              </div>
            </div>
            <span className="text-xs text-blue-600">
              Showing filtered results for{" "}
              {filters.timeFilter === "lastMonth"
                ? "Last Month"
                : filters.timeFilter === "3months"
                  ? "Last 3 Months"
                  : filters.timeFilter
                      .replace(/([A-Z])/g, " $1")
                      .replace(/^./, (str) => str.toUpperCase())}
            </span>
          </div>
        </div>
      )}

      {/* Key Statistics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {/* Total Sales Card – period filtered */}
        <div
          onClick={() => navigate("/sales")}
          className="bg-gradient-to-br from-green-50 to-green-100 p-6 rounded-xl shadow-sm border border-green-200 cursor-pointer hover:shadow-md transition-all duration-200"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-green-600">Total Sales</p>
              <p className="text-xl sm:text-2xl lg:text-3xl font-bold text-green-700 truncate">
                {formatCurrencyCompact(dashboardData.totalSales)}
              </p>
              <div className="flex items-center mt-2 flex-wrap gap-x-2">
                {getTrendIcon(dashboardData.salesTrend)}
                <span
                  className={`text-sm font-medium ${getTrendColor(dashboardData.salesTrend)}`}
                >
                  {dashboardData.salesTrend} vs last period
                </span>
              </div>
            </div>
            <ArrowTrendingUpIcon className="w-8 h-8 sm:w-10 sm:h-10 lg:w-12 lg:h-12 text-green-500 flex-shrink-0" />
          </div>
        </div>

        {/* Total Purchases Card */}
        <div
          onClick={() => navigate("/purchases")}
          className="bg-gradient-to-br from-blue-50 to-blue-100 p-6 rounded-xl shadow-sm border border-blue-200 cursor-pointer hover:shadow-md transition-all duration-200"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-blue-600">
                Total Purchases
              </p>
              <p className="text-xl sm:text-2xl lg:text-3xl font-bold text-blue-700 truncate">
                {formatCurrencyCompact(dashboardData.totalPurchases)}
              </p>
              <div className="flex items-center mt-2 flex-wrap">
                {getTrendIcon(dashboardData.purchasesTrend)}
                <span
                  className={`text-sm font-medium ml-1 ${getTrendColor(dashboardData.purchasesTrend)}`}
                >
                  {dashboardData.purchasesTrend} vs last period
                </span>
              </div>
            </div>
            <ShoppingCartIcon className="w-8 h-8 sm:w-10 sm:h-10 lg:w-12 lg:h-12 text-blue-500 flex-shrink-0" />
          </div>
        </div>

        {/* Total Receivable Card – period filtered (outstanding from filtered sales) */}
        <div
          onClick={() => navigate("/transactions")}
          className="bg-gradient-to-br from-emerald-50 to-emerald-100 p-6 rounded-xl shadow-sm border border-emerald-200 cursor-pointer hover:shadow-md transition-all duration-200"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-emerald-600">
                Total Receivable
              </p>
              <p className="text-xl sm:text-2xl lg:text-3xl font-bold text-emerald-700 truncate">
                {formatNumberCompact(
                  receivables.reduce(
                    (sum, item) =>
                      sum +
                      (item.balance_amount !== undefined
                        ? item.balance_amount
                        : item.balance || 0),
                    0,
                  ),
                )}{" "}
              </p>
              <div className="flex items-center mt-2 flex-wrap gap-x-2">
                <ArrowTrendingDownIcon className="w-4 h-4 text-emerald-500" />
                <span className="text-sm font-medium text-emerald-600">
                  They owe us (in period)
                </span>
              </div>
            </div>
            <ArrowTrendingDownIcon className="w-8 h-8 sm:w-10 sm:h-10 lg:w-12 lg:h-12 text-emerald-500 flex-shrink-0" />
          </div>
        </div>

        {/* Total Payable Card – period filtered (outstanding from filtered purchases) */}
        <div
          onClick={() => navigate("/transactions")}
          className="bg-gradient-to-br from-red-50 to-red-100 p-6 rounded-xl shadow-sm border border-red-200 cursor-pointer hover:shadow-md transition-all duration-200"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-red-600">Total Payable</p>
              <p className="text-xl sm:text-2xl lg:text-3xl font-bold text-red-700 truncate">
                {formatNumberCompact(
                  payables.reduce(
                    (sum, item) =>
                      sum +
                      (item.balance_amount !== undefined
                        ? item.balance_amount
                        : item.balance || 0),
                    0,
                  ),
                )}{" "}
              </p>
              <div className="flex items-center mt-2 flex-wrap gap-x-2">
                <ArrowTrendingUpIcon className="w-4 h-4 text-red-500" />
                <span className="text-sm font-medium text-red-600">
                  We owe them (in period)
                </span>
              </div>
            </div>
            <ArrowTrendingUpIcon className="w-8 h-8 sm:w-10 sm:h-10 lg:w-12 lg:h-12 text-red-500 flex-shrink-0" />
          </div>
        </div>

        {/* Stock Value Card – current snapshot; trend uses period */}
        <div
          onClick={() => navigate("/stock")}
          className="bg-gradient-to-br from-orange-50 to-orange-100 p-6 rounded-xl shadow-sm border border-orange-200 cursor-pointer hover:shadow-md transition-all duration-200"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-orange-600">Stock Value</p>
              <p className="text-xl sm:text-2xl lg:text-3xl font-bold text-orange-700 truncate">
                {formatCurrencyCompact(dashboardData.stockValue)}
              </p>
              <div className="flex items-center mt-2 flex-wrap gap-x-2">
                {getTrendIcon(dashboardData.stockTrend)}
                <span
                  className={`text-sm font-medium ${getTrendColor(dashboardData.stockTrend)}`}
                >
                  {dashboardData.stockTrend} vs last period
                </span>
                <span className="text-xs text-orange-600/80">· Current</span>
              </div>
            </div>
            <CubeIcon className="w-8 h-8 sm:w-10 sm:h-10 lg:w-12 lg:h-12 text-orange-500 flex-shrink-0" />
          </div>
        </div>

        {/* Cash in Hand Card – current balance */}
        <div
          onClick={() => navigate("/bankAccounts")}
          className="bg-gradient-to-br from-emerald-50 to-emerald-100 p-6 rounded-xl shadow-sm border border-emerald-200 cursor-pointer hover:shadow-md transition-all duration-200"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-emerald-600">
                Cash in Hand
              </p>
              <p className="text-xl sm:text-2xl lg:text-3xl font-bold text-emerald-700 truncate">
                {formatCurrencyCompact(dashboardData.cashInHand || 0)}
              </p>
              <div className="flex items-center mt-2 flex-wrap gap-x-2">
                <BanknotesIcon className="w-4 h-4 text-emerald-500" />
                <span className="text-sm font-medium text-emerald-600">
                  Physical cash · Current
                </span>
              </div>
            </div>
            <BanknotesIcon className="w-8 h-8 sm:w-10 sm:h-10 lg:w-12 lg:h-12 text-emerald-500 flex-shrink-0" />
          </div>
        </div>

        {/* Cash in Bank Card – current balance */}
        <div
          onClick={() => navigate("/bankAccounts")}
          className="bg-gradient-to-br from-blue-50 to-blue-100 p-6 rounded-xl shadow-sm border border-blue-200 cursor-pointer hover:shadow-md transition-all duration-200"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-blue-600">Cash in Bank</p>
              <p className="text-xl sm:text-2xl lg:text-3xl font-bold text-blue-700 truncate">
                {formatCurrencyCompact(dashboardData.cashInBank || 0)}
              </p>
              <div className="flex items-center mt-2 flex-wrap gap-x-2">
                <BuildingOfficeIcon className="w-4 h-4 text-blue-500" />
                <span className="text-sm font-medium text-blue-600">
                  Owner bank accounts · Current
                </span>
              </div>
            </div>
            <BuildingOfficeIcon className="w-8 h-8 sm:w-10 sm:h-10 lg:w-12 lg:h-12 text-blue-500 flex-shrink-0" />
          </div>
        </div>
      </div>

      {/* Modern Performance Dashboard */}
      <div className="bg-gradient-to-br from-slate-50 to-white p-8 rounded-3xl shadow-xl border border-gray-100">
        {/* Modern Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h2 className="text-3xl font-bold bg-gradient-to-r from-gray-900 to-gray-600 bg-clip-text text-transparent">
              Performance Dashboard
            </h2>
            <p className="text-gray-500 mt-1">
              {filters.timeFilter === "today"
                ? "Today's Analytics"
                : filters.timeFilter === "thisWeek"
                  ? "Weekly Performance"
                  : filters.timeFilter === "thisMonth"
                    ? "This Month"
                    : filters.timeFilter === "lastMonth"
                      ? "Last Month"
                      : filters.timeFilter === "3months"
                        ? "Last 3 Months"
                        : "Last 6 Months"}
            </p>
          </div>
        </div>
        {/* Performance Line Chart */}
        <div onClick={() => navigate("/reports")}>
          <h3 className="text-xl font-bold text-gray-900 mb-4">
            Performance Trend
          </h3>
          <PremiumLineChart data={dashboardData.monthlyPerformance} />
        </div>
      </div>
      {/* Payables & Receivables Chart with Recent Vehicles */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Payables & Receivables Chart */}
        <div
          onClick={() => navigate("/transactions")}
          className="bg-white rounded-2xl p-6 shadow-lg border border-gray-100 cursor-pointer hover:shadow-xl transition-all duration-200"
        >
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-xl font-bold text-gray-900">
              Payables & Receivables
            </h3>
            <div className="flex space-x-2">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setChartType("pie");
                }}
                className={`px-3 py-1 rounded-lg text-sm font-medium transition-colors ${
                  chartType === "pie"
                    ? "bg-blue-100 text-blue-700"
                    : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                }`}
              >
                Pie
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setChartType("bar");
                }}
                className={`px-3 py-1 rounded-lg text-sm font-medium transition-colors ${
                  chartType === "bar"
                    ? "bg-blue-100 text-blue-700"
                    : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                }`}
              >
                Bar
              </button>
            </div>
          </div>

          {chartType === "pie" ? (
            /* Pie Chart */
            <div className="flex items-center justify-center">
              <div className="relative w-64 h-64">
                {/* Pie Chart SVG */}
                <svg
                  className="w-full h-full transform -rotate-90"
                  viewBox="0 0 100 100"
                >
                  {/* Receivables (Green) */}
                  <circle
                    cx="50"
                    cy="50"
                    r="40"
                    fill="none"
                    stroke="#10b981"
                    strokeWidth="8"
                    strokeDasharray={`${dashboardData.totalReceivable > 0 || dashboardData.totalPayable > 0 ? (dashboardData.totalReceivable / (dashboardData.totalReceivable + dashboardData.totalPayable)) * 251.2 : 0} 251.2`}
                    className="transition-all duration-1000 ease-in-out"
                  />
                  {/* Payables (Red) */}
                  <circle
                    cx="50"
                    cy="50"
                    r="40"
                    fill="none"
                    stroke="#ef4444"
                    strokeWidth="8"
                    strokeDasharray={`${dashboardData.totalReceivable > 0 || dashboardData.totalPayable > 0 ? (dashboardData.totalPayable / (dashboardData.totalReceivable + dashboardData.totalPayable)) * 251.2 : 0} 251.2`}
                    strokeDashoffset={`-${dashboardData.totalReceivable > 0 || dashboardData.totalPayable > 0 ? (dashboardData.totalReceivable / (dashboardData.totalReceivable + dashboardData.totalPayable)) * 251.2 : 0}`}
                    className="transition-all duration-1000 ease-in-out"
                  />
                </svg>

                {/* Center Text */}
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="text-center">
                    <div className="text-2xl font-bold text-gray-900">
                      {formatCurrency(
                        dashboardData.totalReceivable +
                          dashboardData.totalPayable,
                      )}
                    </div>
                    <div className="text-sm text-gray-500">Total</div>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            /* Bar Chart */
            <div className="space-y-6">
              {/* Receivables Bar */}
              <div>
                <div className="flex justify-between items-center mb-2">
                  <span className="text-sm font-medium text-gray-700">
                    Receivables (They owe us)
                  </span>
                  <span className="text-sm font-bold text-green-700">
                    {formatCurrency(dashboardData.totalReceivable)}
                  </span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-6">
                  <div
                    className="bg-green-500 h-6 rounded-full transition-all duration-1000 ease-in-out flex items-center justify-end pr-2"
                    style={{
                      width: `${
                        dashboardData.totalReceivable > 0 ||
                        dashboardData.totalPayable > 0
                          ? Math.min(
                              100,
                              (dashboardData.totalReceivable /
                                Math.max(
                                  dashboardData.totalReceivable,
                                  dashboardData.totalPayable,
                                  1,
                                )) *
                                100,
                            )
                          : 0
                      }%`,
                    }}
                  >
                    <span className="text-xs font-medium text-white">
                      {dashboardData.totalReceivable > 0 ||
                      dashboardData.totalPayable > 0
                        ? `${Math.round((dashboardData.totalReceivable / (dashboardData.totalReceivable + dashboardData.totalPayable)) * 100)}%`
                        : "0%"}
                    </span>
                  </div>
                </div>
              </div>

              {/* Payables Bar */}
              <div>
                <div className="flex justify-between items-center mb-2">
                  <span className="text-sm font-medium text-gray-700">
                    Payables (We owe them)
                  </span>
                  <span className="text-sm font-bold text-red-700">
                    {formatCurrency(dashboardData.totalPayable)}
                  </span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-6">
                  <div
                    className="bg-red-500 h-6 rounded-full transition-all duration-1000 ease-in-out flex items-center justify-end pr-2"
                    style={{
                      width: `${
                        dashboardData.totalReceivable > 0 ||
                        dashboardData.totalPayable > 0
                          ? Math.min(
                              100,
                              (dashboardData.totalPayable /
                                Math.max(
                                  dashboardData.totalReceivable,
                                  dashboardData.totalPayable,
                                  1,
                                )) *
                                100,
                            )
                          : 0
                      }%`,
                    }}
                  >
                    <span className="text-xs font-medium text-white">
                      {dashboardData.totalReceivable > 0 ||
                      dashboardData.totalPayable > 0
                        ? `${Math.round((dashboardData.totalPayable / (dashboardData.totalReceivable + dashboardData.totalPayable)) * 100)}%`
                        : "0%"}
                    </span>
                  </div>
                </div>
              </div>

              {/* Total Bar */}
              <div className="pt-4 border-t border-gray-200">
                <div className="flex justify-between items-center mb-2">
                  <span className="text-sm font-bold text-gray-900">
                    Total Outstanding
                  </span>
                  <span className="text-sm font-bold text-gray-900">
                    {formatCurrency(
                      dashboardData.totalReceivable +
                        dashboardData.totalPayable,
                    )}
                  </span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-8">
                  <div
                    className="bg-gradient-to-r from-green-500 to-red-500 h-8 rounded-full transition-all duration-1000 ease-in-out flex items-center justify-center"
                    style={{
                      width: `${
                        dashboardData.totalReceivable > 0 ||
                        dashboardData.totalPayable > 0
                          ? Math.min(
                              100,
                              ((dashboardData.totalReceivable +
                                dashboardData.totalPayable) /
                                Math.max(
                                  dashboardData.totalReceivable,
                                  dashboardData.totalPayable,
                                  1,
                                )) *
                                100,
                            )
                          : 0
                      }%`,
                    }}
                  >
                    <span className="text-sm font-bold text-white">
                      {formatCurrency(
                        dashboardData.totalReceivable +
                          dashboardData.totalPayable,
                      )}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Legend */}
          <div className="flex justify-center space-x-6 mt-6">
            <div
              onClick={(e) => {
                e.stopPropagation();
                navigate("/transactions");
              }}
              className="flex items-center space-x-2 cursor-pointer hover:opacity-80 transition-opacity"
            >
              <div className="w-4 h-4 bg-green-700 rounded-full"></div>
              <span className="text-sm font-medium text-gray-700">
                Receivables
                <br />
                (They owe us)
              </span>
              <span className="text-sm text-gray-500">
                ({formatCurrency(dashboardData.totalReceivable)})
              </span>
            </div>
            <div
              onClick={(e) => {
                e.stopPropagation();
                navigate("/transactions");
              }}
              className="flex items-center space-x-2 cursor-pointer hover:opacity-80 transition-opacity"
            >
              <div className="w-4 h-4 bg-red-500 rounded-full"></div>
              <span className="text-sm font-medium text-gray-700">
                Payables
                <br />
                (We owe them)
              </span>
              <span className="text-sm text-gray-500">
                ({formatCurrency(dashboardData.totalPayable)})
              </span>
            </div>
          </div>
        </div>

        {/* Recent Vehicles */}
        <div
          onClick={() => navigate("/vehicle-tracking")}
          className="bg-white rounded-2xl p-6 shadow-lg border border-gray-100 cursor-pointer hover:shadow-xl transition-all duration-200"
        >
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-xl font-bold text-gray-900">Recent Vehicles</h3>
            <TruckIconSolid className="w-6 h-6 text-blue-600" />
          </div>

          {dashboardData.recentVehicles &&
          dashboardData.recentVehicles.length > 0 ? (
            <div className="space-y-3">
              {dashboardData.recentVehicles.map((vehicle, index) => (
                <div
                  key={vehicle.id || index}
                  className="border border-gray-200 rounded-lg p-4 hover:bg-gray-50 transition-colors"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center space-x-2 mb-2">
                        <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                          <TruckIconSolid className="w-6 h-6 text-blue-600" />
                        </div>
                        <div>
                          <div className="font-semibold text-gray-900">
                            {vehicle.plate_number ||
                              vehicle.plateNumber ||
                              "No Plate Number"}
                          </div>
                          {(vehicle.make || vehicle.model) && (
                            <div className="text-xs text-gray-500">
                              {vehicle.make || ""} {vehicle.model || ""}{" "}
                              {vehicle.year ? `(${vehicle.year})` : ""}
                            </div>
                          )}
                        </div>
                      </div>
                      {vehicle.driver_name && (
                        <div className="text-sm text-gray-600 mt-1">
                          <span className="font-medium">Driver:</span>{" "}
                          {vehicle.driver_name}
                          {vehicle.driver_phone && (
                            <span className="ml-2 text-gray-500">
                              • {vehicle.driver_phone}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                    {(vehicle.vehicleStatus || vehicle.status) && (
                      <span
                        className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                          (vehicle.vehicleStatus || vehicle.status) ===
                          "purchased"
                            ? "bg-blue-100 text-blue-800"
                            : (vehicle.vehicleStatus || vehicle.status) ===
                                "on_the_way"
                              ? "bg-yellow-100 text-yellow-800"
                              : (vehicle.vehicleStatus || vehicle.status) ===
                                  "on_measure_scale"
                                ? "bg-purple-100 text-purple-800"
                                : (vehicle.vehicleStatus || vehicle.status) ===
                                    "sold"
                                  ? "bg-green-100 text-green-800"
                                  : "bg-gray-100 text-gray-800"
                        }`}
                      >
                        {(vehicle.vehicleStatus || vehicle.status || "active")
                          .replace("_", " ")
                          .toUpperCase()}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8">
              <TruckIconSolid className="w-12 h-12 text-gray-400 mx-auto mb-3" />
              <p className="text-gray-500 text-sm">No vehicles found</p>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  navigate("/vehicle-tracking");
                }}
                className="mt-3 text-sm text-blue-600 hover:text-blue-800 font-medium"
              >
                Add Vehicle
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Modern Top Performers & Recent Transactions Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Top 5 Performers */}
        <div className="bg-gradient-to-br from-white to-gray-50 p-6 rounded-2xl shadow-lg border border-gray-100">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-2xl font-bold text-gray-900">Top Performers</h2>
            <button
              onClick={() => navigate("/customers")}
              className="text-sm text-blue-600 hover:text-blue-800 font-medium"
            >
              View All
            </button>
          </div>
          <div className="space-y-4">
            {dashboardData.topPerformers.length > 0 ? (
              dashboardData.topPerformers
                .slice(0, 5)
                .map((performer, index) => (
                  <div
                    key={`performer-${performer.name || index}-${performer.type || "unknown"}`}
                    onClick={() =>
                      navigate(
                        performer.type === "Customer"
                          ? "/customers"
                          : "/suppliers",
                      )
                    }
                    className="flex items-center justify-between p-4 bg-white/80 backdrop-blur-sm rounded-xl border border-gray-100 hover:shadow-md transition-all duration-200 cursor-pointer"
                  >
                    <div className="flex items-center space-x-4">
                      <div
                        className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm ${
                          index === 0
                            ? "bg-gradient-to-r from-yellow-400 to-yellow-500 text-white"
                            : index === 1
                              ? "bg-gradient-to-r from-gray-300 to-gray-400 text-white"
                              : index === 2
                                ? "bg-gradient-to-r from-orange-400 to-orange-500 text-white"
                                : "bg-gradient-to-r from-blue-100 to-blue-200 text-blue-600"
                        }`}
                      >
                        {index + 1}
                      </div>
                      <div>
                        <div className="font-semibold text-gray-900">
                          {performer.name}
                        </div>
                        <div
                          className={`text-xs px-2 py-1 rounded-full inline-block ${
                            performer.type === "Customer"
                              ? "bg-green-100 text-green-700"
                              : "bg-blue-100 text-blue-700"
                          }`}
                        >
                          {performer.type}
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-lg font-bold text-gray-900">
                        {formatCurrency(performer.totalValue)}
                      </div>
                      <div className="text-xs text-gray-500">
                        {performer.type === "Customer"
                          ? `Sales: ${formatCurrency(performer.sales)}`
                          : `Purchases: ${formatCurrency(performer.purchases)}`}
                      </div>
                    </div>
                  </div>
                ))
            ) : (
              <div className="text-center py-8 text-gray-500">
                <p>No performers data available</p>
              </div>
            )}
          </div>
        </div>

        {/* Recent 5 Transactions */}
        <div className="bg-gradient-to-br from-white to-gray-50 p-6 rounded-2xl shadow-lg border border-gray-100">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-2xl font-bold text-gray-900">
              Recent Transactions
            </h2>
            <button
              onClick={() => navigate("/transactions")}
              className="text-sm text-blue-600 hover:text-blue-800 font-medium"
            >
              View All
            </button>
          </div>
          <div className="space-y-4">
            {dashboardData.recentTransactions.length > 0 ? (
              dashboardData.recentTransactions
                .slice(0, 5)
                .map((transaction, index) => {
                  const isSale = transaction.type === "Sale";
                  const isPurchase = transaction.type === "Purchase";
                  const isCashbook =
                    transaction._fromCashbook ||
                    (transaction.type || "").startsWith("Cashbook");
                  const navPath = isSale
                    ? "/sales"
                    : isPurchase
                      ? "/purchases"
                      : isCashbook
                        ? "/cashbook"
                        : "/transactions";
                  const displayName =
                    transaction.customerName ||
                    transaction.supplierName ||
                    transaction.customer_name ||
                    transaction.supplier_name ||
                    (transaction.description || "").slice(0, 50) ||
                    "Transaction";
                  const badgeColor = isSale
                    ? "bg-green-100 text-green-700"
                    : isPurchase
                      ? "bg-blue-100 text-blue-700"
                      : isCashbook
                        ? "bg-amber-100 text-amber-700"
                        : transaction.type === "Receipt"
                          ? "bg-emerald-100 text-emerald-700"
                          : transaction.type === "Payment"
                            ? "bg-amber-100 text-amber-700"
                            : "bg-purple-100 text-purple-700";
                  const iconBg = isSale
                    ? "bg-gradient-to-r from-green-400 to-green-500"
                    : isPurchase
                      ? "bg-gradient-to-r from-blue-400 to-blue-500"
                      : isCashbook
                        ? "bg-gradient-to-r from-amber-400 to-amber-500"
                        : transaction.type === "Receipt"
                          ? "bg-gradient-to-r from-emerald-400 to-emerald-500"
                          : "bg-gradient-to-r from-purple-400 to-purple-500";
                  const iconLetter = isSale
                    ? "S"
                    : isPurchase
                      ? "P"
                      : isCashbook
                        ? "C"
                        : (transaction.type || "T").charAt(0);
                  return (
                    <div
                      key={`transaction-${transaction.id || transaction.date || index}-${transaction.type || "unknown"}`}
                      onClick={() => navigate(navPath)}
                      className="flex items-center justify-between p-4 bg-white/80 backdrop-blur-sm rounded-xl border border-gray-100 hover:shadow-md transition-all duration-200 cursor-pointer"
                    >
                      <div className="flex items-center space-x-4">
                        <div
                          className={`w-10 h-10 rounded-full flex items-center justify-center ${iconBg}`}
                        >
                          <span className="text-white font-bold text-sm">
                            {iconLetter}
                          </span>
                        </div>
                        <div>
                          <div className="font-semibold text-gray-900">
                            {displayName}
                          </div>
                          <div className="text-xs text-gray-500">
                            {formatDate(transaction.date)}
                          </div>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-lg font-bold text-gray-900">
                          {formatCurrency(transaction.amount)}
                        </div>
                        <div
                          className={`text-xs px-2 py-1 rounded-full inline-block ${badgeColor}`}
                        >
                          {transaction.type}
                        </div>
                      </div>
                    </div>
                  );
                })
            ) : (
              <div className="text-center py-8 text-gray-500">
                <p>No recent transactions</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Modern Quick Actions */}
      <div className="bg-gradient-to-br from-white to-gray-50 p-8 rounded-2xl shadow-lg border border-gray-100">
        <h2 className="text-2xl font-bold text-gray-900 mb-8">Quick Actions</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {/* New Sale */}
          <button
            onClick={() => navigate("/sales")}
            className="group flex flex-col items-center justify-center p-6 bg-gradient-to-br from-green-50 to-green-100 hover:from-green-100 hover:to-green-200 rounded-2xl border border-green-200 transition-all duration-300 hover:shadow-lg hover:scale-105"
          >
            <div className="w-12 h-12 bg-gradient-to-r from-green-500 to-green-600 rounded-full flex items-center justify-center mb-3 group-hover:scale-110 transition-transform duration-300">
              <PlusIcon className="w-6 h-6 text-white" />
            </div>
            <span className="text-green-700 font-semibold">New Sale</span>
            <span className="text-xs text-green-600 mt-1">
              Create a sale transaction
            </span>
          </button>

          {/* New Purchase */}
          <button
            onClick={() => navigate("/purchases")}
            className="group flex flex-col items-center justify-center p-6 bg-gradient-to-br from-blue-50 to-blue-100 hover:from-blue-100 hover:to-blue-200 rounded-2xl border border-blue-200 transition-all duration-300 hover:shadow-lg hover:scale-105"
          >
            <div className="w-12 h-12 bg-gradient-to-r from-blue-500 to-blue-600 rounded-full flex items-center justify-center mb-3 group-hover:scale-110 transition-transform duration-300">
              <ShoppingCartIcon className="w-6 h-6 text-white" />
            </div>
            <span className="text-blue-700 font-semibold">New Purchase</span>
            <span className="text-xs text-blue-600 mt-1">
              Record a purchase
            </span>
          </button>

          {/* Add Customer */}
          <button
            onClick={() => navigate("/customers")}
            className="group flex flex-col items-center justify-center p-6 bg-gradient-to-br from-purple-50 to-purple-100 hover:from-purple-100 hover:to-purple-200 rounded-2xl border border-purple-200 transition-all duration-300 hover:shadow-lg hover:scale-105"
          >
            <div className="w-12 h-12 bg-gradient-to-r from-purple-500 to-purple-600 rounded-full flex items-center justify-center mb-3 group-hover:scale-110 transition-transform duration-300">
              <UserPlusIcon className="w-6 h-6 text-white" />
            </div>
            <span className="text-purple-700 font-semibold">Add Customer</span>
            <span className="text-xs text-purple-600 mt-1">
              Manage customers
            </span>
          </button>

          {/* Add Supplier */}
          <button
            onClick={() => navigate("/suppliers")}
            className="group flex flex-col items-center justify-center p-6 bg-gradient-to-br from-orange-50 to-orange-100 hover:from-orange-100 hover:to-orange-200 rounded-2xl border border-orange-200 transition-all duration-300 hover:shadow-lg hover:scale-105"
          >
            <div className="w-12 h-12 bg-gradient-to-r from-orange-500 to-orange-600 rounded-full flex items-center justify-center mb-3 group-hover:scale-110 transition-transform duration-300">
              <BuildingOffice2Icon className="w-6 h-6 text-white" />
            </div>
            <span className="text-orange-700 font-semibold">Add Supplier</span>
            <span className="text-xs text-orange-600 mt-1">
              Manage suppliers
            </span>
          </button>

          {/* View Stock */}
          <button
            onClick={() => navigate("/stock")}
            className="group flex flex-col items-center justify-center p-6 bg-gradient-to-br from-indigo-50 to-indigo-100 hover:from-indigo-100 hover:to-indigo-200 rounded-2xl border border-indigo-200 transition-all duration-300 hover:shadow-lg hover:scale-105"
          >
            <div className="w-12 h-12 bg-gradient-to-r from-indigo-500 to-indigo-600 rounded-full flex items-center justify-center mb-3 group-hover:scale-110 transition-transform duration-300">
              <CubeIcon className="w-6 h-6 text-white" />
            </div>
            <span className="text-indigo-700 font-semibold">View Stock</span>
            <span className="text-xs text-indigo-600 mt-1">
              Check inventory
            </span>
          </button>

          {/* Vehicle Management */}
          <button
            onClick={() => navigate("/vehicle-tracking")}
            className="group flex flex-col items-center justify-center p-6 bg-gradient-to-br from-teal-50 to-teal-100 hover:from-teal-100 hover:to-teal-200 rounded-2xl border border-teal-200 transition-all duration-300 hover:shadow-lg hover:scale-105"
          >
            <div className="w-12 h-12 bg-gradient-to-r from-teal-500 to-teal-600 rounded-full flex items-center justify-center mb-3 group-hover:scale-110 transition-transform duration-300">
              <TruckIconSolid className="w-6 h-6 text-white" />
            </div>
            <span className="text-teal-700 font-semibold">Vehicles</span>
            <span className="text-xs text-teal-600 mt-1">Manage fleet</span>
          </button>

          {/* Transactions */}
          <button
            onClick={() => navigate("/transactions")}
            className="group flex flex-col items-center justify-center p-6 bg-gradient-to-br from-red-50 to-red-100 hover:from-red-100 hover:to-red-200 rounded-2xl border border-red-200 transition-all duration-300 hover:shadow-lg hover:scale-105"
          >
            <div className="w-12 h-12 bg-gradient-to-r from-red-500 to-red-600 rounded-full flex items-center justify-center mb-3 group-hover:scale-110 transition-transform duration-300">
              <DocumentTextIcon className="w-6 h-6 text-white" />
            </div>
            <span className="text-red-700 font-semibold">Transactions</span>
            <span className="text-xs text-red-600 mt-1">
              View all transactions
            </span>
          </button>

          {/* Reports */}
          <button
            onClick={() => navigate("/reports")}
            className="group flex flex-col items-center justify-center p-6 bg-gradient-to-br from-pink-50 to-pink-100 hover:from-pink-100 hover:to-pink-200 rounded-2xl border border-pink-200 transition-all duration-300 hover:shadow-lg hover:scale-105"
          >
            <div className="w-12 h-12 bg-gradient-to-r from-pink-500 to-pink-600 rounded-full flex items-center justify-center mb-3 group-hover:scale-110 transition-transform duration-300">
              <ChartBarSquareIcon className="w-6 h-6 text-white" />
            </div>
            <span className="text-pink-700 font-semibold">Reports</span>
            <span className="text-xs text-pink-600 mt-1">View analytics</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
