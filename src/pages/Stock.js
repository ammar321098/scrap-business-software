import React, { useState, useEffect } from "react";
import {
  formatCurrency,
  formatCurrencyCompact,
  formatNumberCompact,
} from "../utils/currency";
import useConfirmDialog from "../hooks/useConfirmDialog";
import ConfirmDialog from "../components/ConfirmDialog";

const Stock = () => {
  const [items, setItems] = useState([]);
  const [purchases, setPurchases] = useState([]);
  const [sales, setSales] = useState([]);
  const [offloads, setOffloads] = useState([]);
  const [warehouseStockFromLots, setWarehouseStockFromLots] = useState(null);
  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [viewMode, setViewMode] = useState("warehouse"); // 'warehouse' or 'truck'
  const [showAddModal, setShowAddModal] = useState(false);
  const [suppliers, setSuppliers] = useState([]);
  const [formData, setFormData] = useState({
    name: "",
    weight: "",
    unitPrice: "",
    date: new Date().toISOString().split("T")[0],
    numberOfVehicles: "",
    vehicles: [], // Array of vehicle objects: [{ vehicleNumber, weight, rent }]
    warehouse: "",
    locationType: "vehicle",
    description: "",
    isNewItem: true, // Toggle between existing and new items (default: New Item)
    selectedItemId: "", // ID of selected existing item
    itemSearchTerm: "", // Search term for existing items
  });
  const [submitting, setSubmitting] = useState(false);
  const confirmDialog = useConfirmDialog();

  const loadData = async (isRefresh = false) => {
    try {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      // Load items from database
      let realItems = [];
      if (window.electronAPI && window.electronAPI.getItems) {
        try {
          realItems = await window.electronAPI.getItems();
        } catch (error) {
          console.error("Error loading items from database:", error);
          realItems = [];
        }
      }

      // Load purchases for vehicle view
      let purchasesData = [];
      if (window.electronAPI && window.electronAPI.getPurchases) {
        try {
          purchasesData = await window.electronAPI.getPurchases();
        } catch (error) {
          console.error("Error loading purchases:", error);
          purchasesData = [];
        }
      }

      // Load vehicles for vehicle details
      let vehiclesData = [];
      if (window.electronAPI && window.electronAPI.getVehicles) {
        try {
          vehiclesData = await window.electronAPI.getVehicles();
        } catch (error) {
          console.error("Error loading vehicles:", error);
          vehiclesData = [];
        }
      }

      // Load suppliers for manual stock entry
      let suppliersData = [];
      if (window.electronAPI && window.electronAPI.getSuppliers) {
        try {
          suppliersData = await window.electronAPI.getSuppliers();
        } catch (error) {
          console.error("Error loading suppliers:", error);
          suppliersData = [];
        }
      }

      // Load sales for truck-wise stock deduction (sold weight per vehicle)
      let salesData = [];
      if (window.electronAPI && window.electronAPI.getSales) {
        try {
          salesData = await window.electronAPI.getSales();
        } catch (err) {
          console.error("Error loading sales from database:", err);
        }
      }

      let offloadsData = [];
      if (window.electronAPI && window.electronAPI.getOffloads) {
        try {
          offloadsData = await window.electronAPI.getOffloads();
        } catch (err) {
          console.error("Error loading offloads:", err);
        }
      }

      let warehouseFromLots = null;
      if (window.electronAPI && window.electronAPI.getWarehouseStockFromLots) {
        try {
          warehouseFromLots =
            await window.electronAPI.getWarehouseStockFromLots("Main");
        } catch (err) {
          console.error("Error loading warehouse stock from lots:", err);
        }
      }

      setItems(realItems || []);
      setPurchases(purchasesData || []);
      setSales(salesData || []);
      setOffloads(offloadsData || []);
      setWarehouseStockFromLots(warehouseFromLots);
      setVehicles(vehiclesData || []);
      setSuppliers(suppliersData || []);
      setLoading(false);
      setRefreshing(false);
    } catch (error) {
      console.error("Error loading data:", error);
      setItems([]);
      setPurchases([]);
      setSales([]);
      setOffloads([]);
      setWarehouseStockFromLots(null);
      setVehicles([]);
      setLoading(false);
      setRefreshing(false);
    }
  };

  // Get warehouse stock for an item (ONLY items actually in warehouse - excludes truck stock)
  // Uses transactional calculation: purchases(dest=warehouse) + offloads - sales(source=warehouse)
  const getWarehouseStockForItem = (itemName) => {
    if (!itemName) return 0;
    const n = (itemName || "").toLowerCase().trim();
    let stock = 0;

    // Add purchases with destination='warehouse' (never truck)
    purchases.forEach((p) => {
      if ((p.itemName || p.item_name || "").toLowerCase().trim() !== n) return;
      if ((p.destination || p.dest || "vehicle") === "warehouse") {
        stock += parseFloat(p.weight || p.quantity || 0) || 0;
      }
    });

    // Add offloads (truck -> warehouse) - items moved from truck to warehouse
    (offloads || []).forEach((o) => {
      if ((o.itemName || o.item_name || "").toLowerCase().trim() === n) {
        stock += parseFloat(o.quantity || 0) || 0;
      }
    });

    // Subtract sales from warehouse
    sales.forEach((s) => {
      if ((s.itemName || s.item_name || "").toLowerCase().trim() !== n) return;
      if ((s.source || "vehicle") === "warehouse") {
        stock -= parseFloat(s.weight || s.quantity || 0) || 0;
      }
    });

    return Math.max(0, stock);
  };

  // Get truck stock for an item
  const getTruckStockForItem = (itemName) => {
    if (!itemName) return 0;
    let stock = 0;
    // Add purchases with destination='vehicle' (trucks)
    purchases.forEach((p) => {
      if (
        (p.itemName || p.item_name || "").toLowerCase().trim() !==
        (itemName || "").toLowerCase().trim()
      )
        return;
      const dest = p.destination || "vehicle";
      // CRITICAL FIX: Only count vehicle purchases, exclude warehouse and direct_sale
      if (
        dest === "vehicle" &&
        dest !== "warehouse" &&
        dest !== "direct_sale"
      ) {
        if (p.trucks && Array.isArray(p.trucks)) {
          p.trucks.forEach((truck) => {
            stock += parseFloat(truck.weight || 0);
          });
        } else {
          stock += parseFloat(p.weight || p.quantity || 0);
        }
      }
    });
    // Subtract sales from vehicles
    sales.forEach((s) => {
      if (
        (s.itemName || s.item_name || "").toLowerCase().trim() !==
        (itemName || "").toLowerCase().trim()
      )
        return;
      if ((s.source || "vehicle") === "vehicle") {
        if (s.trucks && Array.isArray(s.trucks)) {
          s.trucks.forEach((truck) => {
            stock -= parseFloat(truck.weight || 0);
          });
        } else {
          stock -= parseFloat(s.weight || s.quantity || 0);
        }
      }
    });
    // Subtract offloads (truck -> warehouse)
    (offloads || []).forEach((o) => {
      if (
        (o.itemName || o.item_name || "").toLowerCase().trim() ===
        (itemName || "").toLowerCase().trim()
      ) {
        stock -= parseFloat(o.quantity || 0);
      }
    });
    return Math.max(0, stock);
  };

  // Get unit price for an item from best available source (warehouse lots, items, or purchases)
  const getUnitPriceForItem = (itemName) => {
    if (!itemName) return 0;
    const n = (itemName || "").toLowerCase().trim();
    // 1. warehouseStockFromLots (from scrap_items join)
    if (warehouseStockFromLots?.items?.length) {
      const wh = warehouseStockFromLots.items.find(
        (it) => (it.itemName || "").toLowerCase().trim() === n,
      );
      if (wh && parseFloat(wh.unitPrice) > 0) return parseFloat(wh.unitPrice);
    }
    // 2. items (scrap_items / getItems)
    const item = items.find(
      (i) => (i.itemName || i.name || "").toLowerCase().trim() === n,
    );
    const fromItem = parseFloat(
      item?.unit_price ?? item?.unitPrice ?? item?.purchasePrice ?? 0,
    );
    if (fromItem > 0) return fromItem;
    // 3. Fallback: weighted average from purchases for this item
    const itemPurchases = purchases.filter(
      (p) => (p.itemName || p.item_name || "").toLowerCase().trim() === n,
    );
    if (itemPurchases.length === 0) return 0;
    let totalValue = 0;
    let totalWeight = 0;
    itemPurchases.forEach((p) => {
      const price = parseFloat(p.unit_price ?? p.unitPrice ?? 0);
      let w = 0;
      if (p.trucks?.length) {
        w = p.trucks.reduce((s, t) => s + (parseFloat(t.weight || 0) || 0), 0);
      } else {
        w = parseFloat(p.weight ?? p.quantity ?? 0) || 0;
      }
      if (w > 0) {
        if (price > 0) {
          totalValue += w * price;
        } else {
          const amt = parseFloat(p.total_amount ?? p.totalAmount ?? 0);
          if (amt > 0) totalValue += amt;
        }
        totalWeight += w;
      }
    });
    if (totalWeight > 0 && totalValue > 0) return totalValue / totalWeight;
    // 4. Last resort: most recent purchase unit_price
    const sorted = [...itemPurchases].sort((a, b) =>
      (b.date || "").localeCompare(a.date || ""),
    );
    for (const p of sorted) {
      const price = parseFloat(p.unit_price ?? p.unitPrice ?? 0);
      if (price > 0) return price;
    }
    return 0;
  };

  /** Find map key for vehicle (case-insensitive match) – vehicles only, not warehouse. */
  const findVehicleKey = (vehicleStockMap, vehicleNumber) => {
    if (!vehicleNumber || !vehicleNumber.toString().trim()) return null;
    const normalized = (vehicleNumber + "")
      .trim()
      .replace(/\s+/g, " ")
      .toLowerCase();
    for (const key of Object.keys(vehicleStockMap)) {
      const entry = vehicleStockMap[key];
      if (entry.isWarehouse || entry.warehouseName) continue;
      const keyNorm = (key + "").trim().replace(/\s+/g, " ").toLowerCase();
      if (keyNorm === normalized) return key;
    }
    return null;
  };

  /** Find map key for item (case-insensitive) within an entry's items. */
  const findItemKeyIn = (itemsObj, itemName) => {
    if (!itemName || !itemsObj) return null;
    const n = (itemName + "").toLowerCase().trim().replace(/\s+/g, " ");
    for (const k of Object.keys(itemsObj)) {
      if ((k || "").toLowerCase().trim().replace(/\s+/g, " ") === n) return k;
    }
    return null;
  };

  /** Normalize item name for deduplication (case-insensitive, collapse spaces). */
  const normalizeItemKey = (name) =>
    (name || "").toString().trim().replace(/\s+/g, " ").toLowerCase() ||
    "unknown";

  /** Normalize vehicle number for deduplication. */
  const normalizeVehicleKey = (vn) =>
    (vn || "").toString().trim().replace(/\s+/g, " ").toLowerCase() ||
    "unknown";

  useEffect(() => {
    loadData();

    // Fallback timeout to ensure loading state doesn't get stuck
    const timeout = setTimeout(() => {
      setLoading(false);
    }, 5000);

    // Refresh data when window gains focus (user navigates back to this tab)
    const handleFocus = () => {
      loadData(true);
    };

    // Also refresh when the component becomes visible
    const handleVisibilityChange = () => {
      if (!document.hidden) {
        loadData(true);
      }
    };

    window.addEventListener("focus", handleFocus);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      clearTimeout(timeout);
      window.removeEventListener("focus", handleFocus);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading stock data...</p>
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
            <h1 className="text-3xl font-bold text-gray-900">Stock</h1>
            <p className="text-gray-600">
              Inventory on hand — warehouse & truck. Only items with stock are
              shown.
            </p>
          </div>
          <div className="flex space-x-3">
            <button
              onClick={() => setShowAddModal(true)}
              className="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 flex items-center space-x-2"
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
                  d="M12 6v6m0 0v6m0-6h6m-6 0H6"
                />
              </svg>
              <span>Add Stock Manually</span>
            </button>
            <button
              onClick={() => loadData(true)}
              className="px-4 py-2 bg-gray-600 text-white rounded-md hover:bg-gray-700 flex items-center space-x-2"
              disabled={refreshing}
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
                  d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                />
              </svg>
              <span>{refreshing ? "Refreshing..." : "Refresh"}</span>
            </button>
          </div>
        </div>

        {/* Dashboard Stats - only items with stock > 0 */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {(() => {
            const processedNames = new Set();
            let totalItemsWithStock = 0;
            let totalStockKg = 0;
            let totalStockValue = 0;
            const allItemNames = new Set();
            items.forEach((item) =>
              allItemNames.add(
                (item.itemName || item.name || "Unknown Item").trim(),
              ),
            );
            (warehouseStockFromLots?.items || []).forEach((it) => {
              const name = (it.itemName || "Unknown").trim();
              if (name) allItemNames.add(name);
            });
            allItemNames.forEach((displayName) => {
              if (!displayName) return;
              const itemName = normalizeItemKey(displayName);
              if (processedNames.has(itemName)) return;
              processedNames.add(itemName);
              const whStock = getWarehouseStockForItem(displayName);
              const truckStock = getTruckStockForItem(displayName);
              const stock = whStock + truckStock;
              if (stock <= 0) return;
              totalItemsWithStock += 1;
              totalStockKg += stock;
              const price = getUnitPriceForItem(displayName);
              totalStockValue += stock * price;
            });
            return (
              <>
                <div className="bg-blue-50 p-4 rounded-lg border border-blue-200">
                  <div className="text-center">
                    <p className="text-sm font-medium text-blue-600">
                      Items in Stock
                    </p>
                    <p className="text-2xl font-bold text-blue-900">
                      {totalItemsWithStock}
                    </p>
                    <p className="text-xs text-blue-600">
                      With quantity on hand
                    </p>
                  </div>
                </div>
                <div className="bg-green-50 p-4 rounded-lg border border-green-200">
                  <div className="text-center">
                    <p className="text-sm font-medium text-green-600">
                      Total Stock
                    </p>
                    <p className="text-lg sm:text-xl lg:text-2xl font-bold text-green-900 break-words">
                      {formatNumberCompact(Math.round(totalStockKg))} kg
                    </p>
                    <p className="text-xs text-green-600">
                      Total weight in stock
                    </p>
                  </div>
                </div>
                <div className="bg-purple-50 p-4 rounded-lg border border-purple-200">
                  <div className="text-center">
                    <p className="text-sm font-medium text-purple-600">
                      Stock Value
                    </p>
                    <p className="text-lg sm:text-xl lg:text-2xl font-bold text-purple-900 break-words">
                      {formatCurrencyCompact(totalStockValue)}
                    </p>
                    <p className="text-xs text-purple-600">At purchase price</p>
                  </div>
                </div>
              </>
            );
          })()}
        </div>

        {/* Tabs */}
        <div className="border-b border-gray-200">
          <nav className="-mb-px flex space-x-8" aria-label="Tabs">
            <button
              onClick={() => setViewMode("warehouse")}
              className={`${
                viewMode === "warehouse"
                  ? "border-blue-500 text-blue-600"
                  : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
              } whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm`}
            >
              Warehouse item-weight
            </button>
            <button
              onClick={() => setViewMode("truck")}
              className={`${
                viewMode === "truck"
                  ? "border-blue-500 text-blue-600"
                  : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
              } whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm`}
            >
              On Truck
            </button>
          </nav>
        </div>

        {/* Stock Views */}
        {viewMode === "warehouse" ? (
          /* View 1: Warehouse item-weight */
          <div className="bg-white rounded-lg shadow border">
            <div className="px-6 py-4 border-b border-gray-200">
              <h3 className="text-lg font-medium text-gray-900">
                Warehouse Stock (Item Weight)
              </h3>
            </div>

            {items.length === 0 && !warehouseStockFromLots?.items?.length ? (
              <div className="text-center py-12">
                <div className="mx-auto w-24 h-24 bg-gray-100 rounded-full flex items-center justify-center mb-4">
                  <svg
                    className="w-12 h-12 text-gray-400"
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
                <h3 className="text-lg font-medium text-gray-900 mb-2">
                  No warehouse stock yet
                </h3>
                <p className="text-gray-500 mb-6">
                  Add items via purchases with destination Warehouse, or offload
                  from trucks.
                </p>
                <a
                  href="#/purchases"
                  className="px-6 py-3 bg-green-600 text-white rounded-md hover:bg-green-700 inline-flex items-center space-x-2"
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
                      d="M12 6v6m0 0v6m0-6h6m-6 0H6"
                    />
                  </svg>
                  <span>Make a Purchase</span>
                </a>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Item Details
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Location
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Total Weight
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Pricing
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Source
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {(() => {
                      // Warehouse view: only items with actual warehouse stock (purchases dest=warehouse + offloads - sales)
                      const aggregatedItems = {};
                      const processedItems = new Set();
                      const allItemNames = new Set();
                      // Get item names from purchases (warehouse) and offloads - the only sources of warehouse stock
                      purchases.forEach((p) => {
                        if (
                          (p.destination || p.dest || "vehicle") === "warehouse"
                        ) {
                          const name = (p.itemName || p.item_name || "").trim();
                          if (name) allItemNames.add(name);
                        }
                      });
                      (offloads || []).forEach((o) => {
                        const name = (o.itemName || o.item_name || "").trim();
                        if (name) allItemNames.add(name);
                      });
                      // Include any item that has warehouse stock > 0 (covers edge cases)
                      items.forEach((item) => {
                        const name = (
                          item.itemName ||
                          item.name ||
                          "Unknown Item"
                        ).trim();
                        if (name && getWarehouseStockForItem(name) > 0)
                          allItemNames.add(name);
                      });
                      allItemNames.forEach((displayName) => {
                        const itemName = normalizeItemKey(displayName);
                        if (!displayName || processedItems.has(itemName))
                          return;
                        processedItems.add(itemName);

                        // Warehouse view: only warehouse stock (exclude truck-only items)
                        const stock = getWarehouseStockForItem(displayName);
                        if (stock <= 0) return; // Skip items with no warehouse stock

                        const unitPrice = getUnitPriceForItem(displayName);
                        const value = stock * unitPrice;
                        const item = items.find(
                          (i) =>
                            normalizeItemKey(i.itemName || i.name) === itemName,
                        );

                        aggregatedItems[itemName] = {
                          name: displayName,
                          totalWeight: stock,
                          totalValue: value,
                          unitPrice: unitPrice,
                          descriptions: item?.description
                            ? [item.description]
                            : [],
                          sources: item?.lastTransaction?.type
                            ? [item.lastTransaction.type]
                            : item?.description &&
                                item.description.includes("purchase")
                              ? ["purchase"]
                              : ["manual"],
                          lastUpdated:
                            item?.lastUpdated || item?.created_at || null,
                        };
                      });

                      return Object.values(aggregatedItems).map(
                        (item, index) => {
                          // Calculate per/kg rate: if unitPrice is 0 or not available, calculate from totalValue / totalWeight
                          const perKgRate =
                            item.unitPrice > 0
                              ? item.unitPrice
                              : item.totalWeight > 0
                                ? item.totalValue / item.totalWeight
                                : 0;

                          return (
                            <tr
                              key={`warehouse-item-${item.name}-${index}-${item.totalWeight}`}
                              className="hover:bg-gray-50"
                            >
                              <td className="px-6 py-4 whitespace-nowrap">
                                <div>
                                  <div className="text-sm font-medium text-gray-900">
                                    {item.name}
                                  </div>
                                  {item.descriptions.length > 0 && (
                                    <div className="text-xs text-gray-500">
                                      {item.descriptions[0]}
                                    </div>
                                  )}
                                </div>
                              </td>
                              <td className="px-6 py-4 whitespace-nowrap">
                                <span className="inline-flex px-2 py-1 text-xs font-semibold rounded-full bg-purple-100 text-purple-800">
                                  Warehouse
                                </span>
                              </td>
                              <td className="px-6 py-4 whitespace-nowrap">
                                <div>
                                  <div className="text-lg font-bold text-gray-900">
                                    {Math.round(item.totalWeight)} kg
                                  </div>
                                  <div
                                    className={`text-xs font-medium ${item.totalWeight < 10 ? "text-red-600" : "text-green-600"}`}
                                  >
                                    {item.totalWeight < 10
                                      ? "⚠️ Low Stock"
                                      : "✅ In Stock"}
                                  </div>
                                </div>
                              </td>
                              <td className="px-6 py-4 whitespace-nowrap">
                                <div>
                                  <div className="text-sm text-gray-900">
                                    Price: {formatCurrency(perKgRate)}/kg
                                  </div>
                                  <div className="text-xs text-gray-500">
                                    Value: {formatCurrency(item.totalValue)}
                                  </div>
                                </div>
                              </td>
                              <td className="px-6 py-4 whitespace-nowrap">
                                <div>
                                  <div className="text-sm text-gray-900">
                                    {item.sources.includes("purchase")
                                      ? "From Purchase"
                                      : item.sources.includes("sale")
                                        ? "From Sale"
                                        : "Manual Entry"}
                                  </div>
                                  {item.lastUpdated && (
                                    <div className="text-xs text-gray-500">
                                      {new Date(
                                        item.lastUpdated,
                                      ).toLocaleDateString()}
                                    </div>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        },
                      );
                    })()}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ) : (
          /* View 2: On Truck */
          <div className="bg-white rounded-lg shadow border">
            <div className="px-6 py-4 border-b border-gray-200">
              <h3 className="text-lg font-medium text-gray-900">
                Stock on Trucks
              </h3>
            </div>

            {(() => {
              // Group purchases by vehicle (truck view only - no warehouse)
              const vehicleStockMap = {};

              purchases.forEach((purchase) => {
                const dest = purchase.destination || "vehicle";
                if (dest === "direct_sale" || dest === "warehouse") return; // Only process vehicle purchases in truck view
                // Parse trucks data from purchase
                let trucks = [];
                if (purchase.trucks && Array.isArray(purchase.trucks)) {
                  trucks = purchase.trucks;
                } else if (purchase.notes) {
                  try {
                    const notesMatch = purchase.notes.match(
                      /Additional Data: ({.*})/s,
                    );
                    if (notesMatch) {
                      const additionalData = JSON.parse(notesMatch[1]);
                      if (
                        additionalData.trucks &&
                        Array.isArray(additionalData.trucks)
                      ) {
                        trucks = additionalData.trucks;
                      }
                    }
                  } catch (e) {
                    console.warn("Error parsing purchase notes:", e);
                  }
                }
                // Fallback: single vehicle purchase (vehicleNumber + weight at purchase level)
                if (
                  trucks.length === 0 &&
                  (purchase.vehicleNumber || purchase.vehicle_number)
                ) {
                  const w =
                    parseFloat(purchase.weight ?? purchase.quantity ?? 0) || 0;
                  if (w > 0) {
                    trucks = [
                      {
                        vehicleNumber:
                          purchase.vehicleNumber || purchase.vehicle_number,
                        weight: w,
                      },
                    ];
                  }
                }

                // Process each truck/vehicle in the purchase
                trucks.forEach((truck) => {
                  const displayVn = (
                    truck.vehicleNumber ||
                    purchase.vehicleNumber ||
                    "Unknown Vehicle"
                  ).trim();
                  const vKey = normalizeVehicleKey(displayVn);
                  const itemWeight = parseFloat(truck.weight) || 0;
                  const rawItemName =
                    purchase.itemName || purchase.item_name || "Unknown Item";
                  const itemKey = normalizeItemKey(rawItemName);
                  const itemDisplayName = rawItemName.trim();

                  if (!vehicleStockMap[vKey]) {
                    vehicleStockMap[vKey] = {
                      vehicleNumber: displayVn,
                      vehicleDetails: null,
                      items: {},
                      totalWeight: 0,
                      isWarehouse: false,
                    };

                    const vehicle = vehicles.find(
                      (v) =>
                        normalizeVehicleKey(v.plate_number || v.plateNumber) ===
                        vKey,
                    );
                    if (vehicle) vehicleStockMap[vKey].vehicleDetails = vehicle;
                  }

                  const entry = vehicleStockMap[vKey];
                  const existingKey = findItemKeyIn(entry.items, rawItemName);
                  const keyToUse = existingKey || itemDisplayName;
                  if (!entry.items[keyToUse]) {
                    entry.items[keyToUse] = {
                      name: itemDisplayName,
                      weight: 0,
                      unitPrice: purchase.unitPrice || purchase.unit_price || 0,
                    };
                  }
                  entry.items[keyToUse].weight += itemWeight;
                  entry.totalWeight += itemWeight;
                });
              });

              // Also process manually added items with vehicle info from description (skip warehouse in truck view)
              items.forEach((item) => {
                if (item.description) {
                  // Skip warehouse entries in truck view
                  const warehouseMatch =
                    item.description.match(/Warehouse:\s*([^|]+)/i);
                  if (warehouseMatch) return; // Skip warehouse items in truck view

                  // Check for vehicles in description (new format: "Vehicles: Vehicle 1: ABC-123 (...); Vehicle 2: ...")
                  // Match "Vehicles:" followed by content until "|" or end of string
                  const vehiclesMatch = item.description.match(
                    /Vehicles:\s*(.+?)(?:\s*\||$)/i,
                  );
                  if (vehiclesMatch) {
                    const vehiclesText = vehiclesMatch[1].trim();
                    // Parse each vehicle entry: "Vehicle 1: ABC-123 (100 kg, Rent: Rs 500)"
                    const vehicleEntries = vehiclesText
                      .split(";")
                      .map((v) => v.trim())
                      .filter((v) => v.length > 0);

                    vehicleEntries.forEach((vehicleEntry) => {
                      // Extract vehicle number from patterns like:
                      // "Vehicle 1: ABC-123" or "ABC-123" or "Vehicle 1: ABC 123"
                      const vehicleNumberMatch = vehicleEntry.match(
                        /(?:Vehicle\s+\d+:\s*)?([A-Z0-9\s\-]+?)(?:\s*\(|\s*$)/i,
                      );
                      if (vehicleNumberMatch) {
                        const vehicleNumber = vehicleNumberMatch[1].trim();

                        // Extract weight for this specific vehicle from "(100 kg, ...)"
                        const weightMatch =
                          vehicleEntry.match(/\(([\d.,]+)\s*kg/i);
                        const vehicleWeight = weightMatch
                          ? parseFloat(weightMatch[1].replace(/,/g, ""))
                          : 0;

                        // If we have a specific weight for this vehicle, use it; otherwise split the total weight equally
                        const itemWeight =
                          vehicleWeight > 0
                            ? vehicleWeight
                            : vehicleEntries.length > 0
                              ? (item.weight || item.currentStock || 0) /
                                vehicleEntries.length
                              : 0;

                        if (vehicleNumber && itemWeight > 0) {
                          const vKey = normalizeVehicleKey(vehicleNumber);
                          const rawItemName =
                            item.itemName || item.name || "Unknown Item";
                          if (!vehicleStockMap[vKey]) {
                            vehicleStockMap[vKey] = {
                              vehicleNumber: vehicleNumber.trim(),
                              warehouseName: null,
                              vehicleDetails: null,
                              items: {},
                              totalWeight: 0,
                              isWarehouse: false,
                            };
                            const vehicle = vehicles.find(
                              (v) =>
                                normalizeVehicleKey(
                                  v.plate_number || v.plateNumber,
                                ) === vKey,
                            );
                            if (vehicle)
                              vehicleStockMap[vKey].vehicleDetails = vehicle;
                          }
                          const entry = vehicleStockMap[vKey];
                          const itemKey =
                            findItemKeyIn(entry.items, rawItemName) ||
                            rawItemName.trim();
                          if (!entry.items[itemKey]) {
                            entry.items[itemKey] = {
                              name: rawItemName.trim(),
                              weight: 0,
                              unitPrice: item.unitPrice || item.unit_price || 0,
                            };
                          }
                          entry.items[itemKey].weight += itemWeight;
                          entry.totalWeight += itemWeight;
                        }
                      }
                    });
                  } else {
                    // Fallback: Check for old format "Vehicle: ABC-123"
                    const vehicleMatch =
                      item.description.match(/Vehicle:\s*([^|]+)/i);
                    if (vehicleMatch) {
                      const vehicleNumber = vehicleMatch[1].trim();
                      const vKey = normalizeVehicleKey(vehicleNumber);
                      const rawItemName =
                        item.itemName || item.name || "Unknown Item";
                      const itemWeightForOldFormat =
                        parseFloat(item.weight || item.currentStock || 0) || 0;
                      if (!vehicleStockMap[vKey]) {
                        vehicleStockMap[vKey] = {
                          vehicleNumber,
                          warehouseName: null,
                          vehicleDetails: null,
                          items: {},
                          totalWeight: 0,
                          isWarehouse: false,
                        };
                        const vehicle = vehicles.find(
                          (v) =>
                            normalizeVehicleKey(
                              v.plate_number || v.plateNumber,
                            ) === vKey,
                        );
                        if (vehicle)
                          vehicleStockMap[vKey].vehicleDetails = vehicle;
                      }
                      const entry = vehicleStockMap[vKey];
                      const itemKey =
                        findItemKeyIn(entry.items, rawItemName) ||
                        rawItemName.trim();
                      if (!entry.items[itemKey]) {
                        entry.items[itemKey] = {
                          name: rawItemName.trim(),
                          weight: 0,
                          unitPrice: item.unitPrice || item.unit_price || 0,
                        };
                      }
                      entry.items[itemKey].weight += itemWeightForOldFormat;
                      entry.totalWeight += itemWeightForOldFormat;
                    }
                  }
                }
              });

              // Subtract truck-wise sales (only source=vehicle) so vehicle stock reflects sold weight
              (sales || []).forEach((sale) => {
                if ((sale.source || "vehicle") !== "vehicle") return;
                const itemName = (
                  sale.itemName ||
                  sale.item_name ||
                  "Unknown Item"
                ).trim();
                if (!itemName || itemName === "Unknown Item") return;
                const findItemKey = (items) => findItemKeyIn(items, itemName);
                if (
                  sale.trucks &&
                  Array.isArray(sale.trucks) &&
                  sale.trucks.length > 0
                ) {
                  sale.trucks.forEach((truck) => {
                    const vNum = (truck.vehicleNumber || "").toString().trim();
                    const w = parseFloat(truck.weight) || 0;
                    if (!vNum || w <= 0) return;
                    const key = findVehicleKey(vehicleStockMap, vNum);
                    if (!key) return;
                    const itemKey = findItemKey(vehicleStockMap[key].items);
                    if (!itemKey) return;
                    const entry = vehicleStockMap[key].items[itemKey];
                    const delta = Math.min(entry.weight, w);
                    entry.weight = Math.max(0, entry.weight - w);
                    vehicleStockMap[key].totalWeight = Math.max(
                      0,
                      (vehicleStockMap[key].totalWeight || 0) - delta,
                    );
                  });
                } else {
                  const vNum = (sale.vehicleNumber || "").toString().trim();
                  const w = parseFloat(sale.weight || sale.quantity) || 0;
                  if (!vNum || w <= 0) return;
                  const key = findVehicleKey(vehicleStockMap, vNum);
                  if (!key) return;
                  const itemKey = findItemKey(vehicleStockMap[key].items);
                  if (!itemKey) return;
                  const entry = vehicleStockMap[key].items[itemKey];
                  const delta = Math.min(entry.weight, w);
                  entry.weight = Math.max(0, entry.weight - w);
                  vehicleStockMap[key].totalWeight = Math.max(
                    0,
                    (vehicleStockMap[key].totalWeight || 0) - delta,
                  );
                }
              });

              // Subtract offloads (truck -> warehouse); offloaded qty no longer on vehicle
              (offloads || []).forEach((o) => {
                const vNum = (o.vehicleNumber || o.vehicle_number || "")
                  .toString()
                  .trim();
                const itemName = (o.itemName || o.item_name || "").trim();
                const w = parseFloat(o.quantity) || 0;
                if (!vNum || !itemName || w <= 0) return;
                const key = findVehicleKey(vehicleStockMap, vNum);
                if (!key) return;
                const itemKey = findItemKeyIn(
                  vehicleStockMap[key].items,
                  itemName,
                );
                if (!itemKey) return;
                const entry = vehicleStockMap[key].items[itemKey];
                const delta = Math.min(entry.weight, w);
                entry.weight = Math.max(0, entry.weight - w);
                vehicleStockMap[key].totalWeight = Math.max(
                  0,
                  (vehicleStockMap[key].totalWeight || 0) - delta,
                );
              });

              // Truck view: show only vehicles (no warehouse — that's in the Warehouse tab)
              const vehicleStockList = Object.values(vehicleStockMap)
                .filter((v) => (v.totalWeight || 0) > 0)
                .sort((a, b) => (b.totalWeight || 0) - (a.totalWeight || 0));

              if (vehicleStockList.length === 0) {
                return (
                  <div className="text-center py-12">
                    <div className="mx-auto w-24 h-24 bg-gray-100 rounded-full flex items-center justify-center mb-4">
                      <svg
                        className="w-12 h-12 text-gray-400"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4"
                        />
                      </svg>
                    </div>
                    <h3 className="text-lg font-medium text-gray-900 mb-2">
                      {viewMode === "truck"
                        ? "No truck stock data"
                        : "No warehouse stock data"}
                    </h3>
                    <p className="text-gray-500 mb-6">
                      {viewMode === "truck"
                        ? "Truck stock data will appear here when you make purchases with vehicle information."
                        : "Warehouse stock data will appear here when you add items manually or offload trucks to warehouse."}
                    </p>
                  </div>
                );
              }

              return (
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Vehicle (On Truck)
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Items, Weights & Prices
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Total Weight
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Total Value
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Actions
                        </th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {vehicleStockList.map((vehicleStock, idx) => {
                        // Generate unique key for each vehicle/warehouse entry
                        const uniqueKey = vehicleStock.isWarehouse
                          ? `warehouse-${vehicleStock.warehouseName || "main"}-${idx}`
                          : `vehicle-${vehicleStock.vehicleNumber || "unknown"}-${idx}-${vehicleStock.totalWeight || 0}`;
                        const vehicle = vehicleStock.vehicleDetails;
                        const itemsList = Object.values(vehicleStock.items);
                        const totalValue = itemsList.reduce((sum, item) => {
                          return sum + item.weight * (item.unitPrice || 0);
                        }, 0);
                        const isWarehouse = vehicleStock.isWarehouse || false;
                        const canOffload =
                          !isWarehouse &&
                          (vehicleStock.totalWeight || 0) > 0 &&
                          itemsList.length > 0;

                        return (
                          <tr key={uniqueKey} className="hover:bg-gray-50">
                            <td className="px-6 py-4">
                              <div>
                                <div className="flex items-center space-x-2">
                                  <span
                                    className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                                      isWarehouse
                                        ? "bg-purple-100 text-purple-800"
                                        : "bg-amber-100 text-amber-800"
                                    }`}
                                  >
                                    {isWarehouse ? "Warehouse" : "On Truck"}
                                  </span>
                                  <div className="text-sm font-medium text-gray-900">
                                    {vehicleStock.vehicleNumber ||
                                      vehicleStock.warehouseName ||
                                      "Unknown"}
                                  </div>
                                </div>
                                {vehicle && !isWarehouse && (
                                  <div className="text-xs text-gray-500 mt-1">
                                    {vehicle.make && vehicle.model && (
                                      <div>
                                        {vehicle.make} {vehicle.model}{" "}
                                        {vehicle.year && `(${vehicle.year})`}
                                      </div>
                                    )}
                                    {vehicle.driver_name && (
                                      <div>Driver: {vehicle.driver_name}</div>
                                    )}
                                    {vehicle.driver_phone && (
                                      <div>Phone: {vehicle.driver_phone}</div>
                                    )}
                                  </div>
                                )}
                                {isWarehouse && vehicleStock.warehouseName && (
                                  <div className="text-xs text-gray-500 mt-1">
                                    Warehouse Location
                                  </div>
                                )}
                              </div>
                            </td>
                            <td className="px-6 py-4">
                              <div className="space-y-3">
                                {itemsList.map((item, itemIdx) => {
                                  return (
                                    <div
                                      key={`${uniqueKey}-item-${item.name}-${itemIdx}-${item.weight}`}
                                      className="border-b border-gray-100 pb-2 last:border-0 last:pb-0"
                                    >
                                      <div className="flex items-center justify-between mb-1">
                                        <span className="text-sm font-medium text-gray-900">
                                          {item.name}
                                        </span>
                                      </div>
                                      <div className="text-xs text-gray-500">
                                        <span>
                                          Price:{" "}
                                          {formatCurrency(item.unitPrice || 0)}
                                          /kg
                                        </span>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap">
                              <div className="text-lg font-bold text-gray-900">
                                {Math.round(vehicleStock.totalWeight)} kg
                              </div>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap">
                              <div className="text-lg font-bold text-green-600">
                                {formatCurrency(totalValue)}
                              </div>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap">
                              {canOffload ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    const vNum =
                                      vehicleStock.vehicleNumber || "";
                                    const payload = {
                                      vehicleNumber: vNum,
                                      warehouseName: "Main",
                                      offloadDate: new Date()
                                        .toISOString()
                                        .split("T")[0],
                                      items: itemsList.map((i) => {
                                        const scrapItem = items.find(
                                          (it) =>
                                            normalizeItemKey(
                                              it.name || it.itemName,
                                            ) === normalizeItemKey(i.name),
                                        );
                                        return {
                                          itemName: i.name,
                                          quantity: i.weight,
                                          itemId:
                                            scrapItem?.id || scrapItem?.item_id,
                                        };
                                      }),
                                    };
                                    confirmDialog.confirmAction({
                                      title: "Offload truck to warehouse",
                                      message: `Move all stock from ${vNum} to warehouse (Main)?\n\n${itemsList.length} item(s), ${Math.round(vehicleStock.totalWeight || 0)} kg total.\n\nThis truck will no longer appear in vehicle-wise stock.`,
                                      type: "warning",
                                      confirmText: "Offload",
                                      cancelText: "Cancel",
                                      onConfirm: async () => {
                                        try {
                                          if (window.electronAPI?.addOffload) {
                                            await window.electronAPI.addOffload(
                                              payload,
                                            );
                                            await loadData(true);
                                          }
                                        } catch (e) {
                                          console.error("Offload failed:", e);
                                          confirmDialog.confirmAction({
                                            title: "Error",
                                            message:
                                              e?.message || "Offload failed.",
                                            type: "danger",
                                            confirmText: "OK",
                                            onConfirm: () => {},
                                          });
                                        }
                                      },
                                    });
                                  }}
                                  className="px-3 py-1.5 text-sm font-medium rounded-lg bg-amber-100 text-amber-800 hover:bg-amber-200"
                                >
                                  Offload to warehouse
                                </button>
                              ) : (
                                <span className="text-gray-400 text-sm">—</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              );
            })()}
          </div>
        )}

        {/* Confirmation Dialog */}
        <ConfirmDialog
          isOpen={confirmDialog.dialogState.isOpen}
          onClose={confirmDialog.hideConfirmDialog}
          onConfirm={confirmDialog.handleConfirm}
          title={confirmDialog.dialogState.title}
          message={confirmDialog.dialogState.message}
          type={confirmDialog.dialogState.type}
          confirmText={confirmDialog.dialogState.confirmText}
          cancelText={confirmDialog.dialogState.cancelText}
          isLoading={confirmDialog.dialogState.isLoading}
        />
      </div>

      <div>
        {/* Add Stock Manually Modal */}
        {showAddModal && (
          <div
            className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50"
            onClick={() => setShowAddModal(false)}
          >
            <div
              className="relative top-10 mx-auto p-5 border w-full max-w-2xl shadow-lg rounded-md bg-white max-h-[90vh] overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mt-3">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-medium text-gray-900">
                    Add Stock Manually
                  </h3>
                  <button
                    onClick={() => {
                      setShowAddModal(false);
                      setFormData({
                        name: "",
                        weight: "",
                        unitPrice: "",
                        date: new Date().toISOString().split("T")[0],
                        numberOfVehicles: "",
                        vehicles: [],
                        warehouse: "",
                        locationType: "vehicle",
                        description: "",
                        isNewItem: true,
                        selectedItemId: "",
                        itemSearchTerm: "",
                      });
                    }}
                    className="text-gray-400 hover:text-gray-600"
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

                <form
                  onSubmit={async (e) => {
                    e.preventDefault();

                    // Validate item selection
                    if (!formData.isNewItem && !formData.selectedItemId) {
                      alert(
                        "Please select an existing item or choose to create a new item",
                      );
                      return;
                    }
                    if (formData.isNewItem && !formData.name) {
                      alert("Please enter item name for new item");
                      return;
                    }

                    if (!formData.unitPrice || !formData.date) {
                      alert(
                        "Please fill in all required fields (Unit Price, Date)",
                      );
                      return;
                    }

                    // Validate vehicle/warehouse fields
                    if (formData.locationType === "vehicle") {
                      if (
                        !formData.numberOfVehicles ||
                        parseInt(formData.numberOfVehicles) < 1
                      ) {
                        alert("Please enter number of vehicles");
                        return;
                      }
                      // Validate each vehicle
                      for (let i = 0; i < formData.vehicles.length; i++) {
                        const vehicle = formData.vehicles[i];
                        if (
                          !vehicle.vehicleNumber ||
                          !vehicle.weight ||
                          !vehicle.rent
                        ) {
                          alert(
                            `Please fill in all fields for Vehicle ${i + 1} (Vehicle Number, Weight, Rent)`,
                          );
                          return;
                        }
                      }
                    } else if (formData.locationType === "warehouse") {
                      if (
                        !formData.weight ||
                        parseFloat(formData.weight) <= 0
                      ) {
                        alert("Please enter weight for warehouse stock");
                        return;
                      }
                    }

                    // Calculate total weight from vehicles if location type is vehicle
                    const totalWeight =
                      formData.locationType === "vehicle"
                        ? (formData.vehicles || []).reduce(
                            (sum, v) => sum + (parseFloat(v.weight) || 0),
                            0,
                          )
                        : parseFloat(formData.weight) || 0;

                    if (totalWeight <= 0) {
                      alert("Total weight must be greater than 0");
                      return;
                    }

                    // Calculate values for confirmation
                    const unitPrice = parseFloat(formData.unitPrice) || 0;
                    const totalWeightCalc =
                      formData.locationType === "vehicle"
                        ? (formData.vehicles || []).reduce(
                            (sum, v) => sum + (parseFloat(v.weight) || 0),
                            0,
                          )
                        : parseFloat(formData.weight) || 0;
                    const totalRent =
                      formData.locationType === "vehicle"
                        ? (formData.vehicles || []).reduce(
                            (sum, v) => sum + (parseFloat(v.rent) || 0),
                            0,
                          )
                        : 0;
                    const totalValue = totalWeightCalc * unitPrice + totalRent;

                    // Build confirmation message
                    let confirmMessage = `Please confirm the following details:\n\n`;

                    // Item information
                    if (formData.isNewItem) {
                      confirmMessage += `📦 Item: ${formData.name.trim()}\n`;
                      confirmMessage += `   Type: New Item\n`;
                    } else {
                      const selectedItem = items.find(
                        (item) =>
                          item.id === parseInt(formData.selectedItemId) ||
                          item.id == formData.selectedItemId ||
                          String(item.id) === String(formData.selectedItemId),
                      );
                      if (selectedItem) {
                        const currentWeight = parseFloat(
                          selectedItem.weight || selectedItem.currentStock || 0,
                        );
                        confirmMessage += `📦 Item: ${selectedItem.name}\n`;
                        confirmMessage += `   Type: Update Existing Item\n`;
                        confirmMessage += `   Current Stock: ${currentWeight} kg\n`;
                        confirmMessage += `   Adding: ${totalWeightCalc} kg\n`;
                        confirmMessage += `   New Total: ${currentWeight + totalWeightCalc} kg\n`;
                      }
                    }

                    confirmMessage += `\n📊 Stock Details:\n`;
                    confirmMessage += `   Date: ${formData.date}\n`;
                    confirmMessage += `   Location Type: ${formData.locationType === "vehicle" ? "Vehicle" : "Warehouse"}\n`;

                    if (
                      formData.locationType === "vehicle" &&
                      formData.vehicles &&
                      formData.vehicles.length > 0
                    ) {
                      confirmMessage += `   Number of Vehicles: ${formData.vehicles.length}\n`;
                      formData.vehicles.forEach((v, idx) => {
                        confirmMessage += `   Vehicle ${idx + 1}: ${v.vehicleNumber} - ${v.weight} kg (Rent: ${formatCurrency(parseFloat(v.rent || 0))})\n`;
                      });
                    } else if (formData.locationType === "warehouse") {
                      confirmMessage += `   Warehouse: ${formData.warehouse}\n`;
                      confirmMessage += `   Weight: ${totalWeightCalc} kg\n`;
                    }

                    confirmMessage += `\n💰 Financial Details:\n`;
                    confirmMessage += `   Unit Price: ${formatCurrency(unitPrice)}/kg\n`;
                    confirmMessage += `   Total Weight: ${totalWeightCalc} kg\n`;
                    if (totalRent > 0) {
                      confirmMessage += `   Total Rent: ${formatCurrency(totalRent)}\n`;
                    }
                    confirmMessage += `   Total Value: ${formatCurrency(totalValue)}\n`;

                    if (formData.description) {
                      confirmMessage += `\n📝 Description: ${formData.description}\n`;
                    }

                    // Show confirmation dialog
                    confirmDialog.confirmAction({
                      title: formData.isNewItem
                        ? "Confirm Add New Stock Item"
                        : "Confirm Update Stock Item",
                      message: confirmMessage,
                      type: "info",
                      confirmText: formData.isNewItem
                        ? "Add Stock"
                        : "Update Stock",
                      onConfirm: async () => {
                        setSubmitting(true);
                        try {
                          let description = formData.description.trim() || "";
                          if (formData.date) {
                            description = description
                              ? `${description} | Date: ${formData.date}`
                              : `Date: ${formData.date}`;
                          }

                          // Handle vehicle/warehouse information
                          if (
                            formData.locationType === "vehicle" &&
                            formData.vehicles &&
                            formData.vehicles.length > 0
                          ) {
                            const vehicleDetails = formData.vehicles
                              .map(
                                (v, idx) =>
                                  `Vehicle ${idx + 1}: ${v.vehicleNumber} (${v.weight} kg, Rent: ${formatCurrency(parseFloat(v.rent || 0))})`,
                              )
                              .join("; ");
                            description = description
                              ? `${description} | Vehicles: ${vehicleDetails}`
                              : `Vehicles: ${vehicleDetails}`;

                            // Create vehicles in database if they don't exist
                            for (const vehicle of formData.vehicles) {
                              if (vehicle.vehicleNumber) {
                                try {
                                  // Check if vehicle exists
                                  const existingVehicle = vehicles.find(
                                    (v) =>
                                      (v.plate_number &&
                                        v.plate_number.toLowerCase() ===
                                          vehicle.vehicleNumber.toLowerCase()) ||
                                      (v.plateNumber &&
                                        v.plateNumber.toLowerCase() ===
                                          vehicle.vehicleNumber.toLowerCase()),
                                  );

                                  if (
                                    !existingVehicle &&
                                    window.electronAPI &&
                                    window.electronAPI.addVehicle
                                  ) {
                                    await window.electronAPI.addVehicle({
                                      plate_number: vehicle.vehicleNumber,
                                      make: null,
                                      model: null,
                                      year: null,
                                      driver_name: null,
                                      driver_phone: null,
                                    });
                                    console.log(
                                      "✅ Created new vehicle:",
                                      vehicle.vehicleNumber,
                                    );
                                  }
                                } catch (error) {
                                  console.warn(
                                    "Could not create vehicle (will continue without it):",
                                    error,
                                  );
                                }
                              }
                            }
                          } else if (
                            formData.locationType === "warehouse" &&
                            formData.warehouse
                          ) {
                            description = description
                              ? `${description} | Warehouse: ${formData.warehouse}`
                              : `Warehouse: ${formData.warehouse}`;
                          }

                          try {
                            if (formData.isNewItem) {
                              // Create new item
                              if (!window.electronAPI?.addItem) {
                                throw new Error(
                                  "addItem API not available. Please restart the application to enable this feature.",
                                );
                              }
                              const newItemId =
                                await window.electronAPI.addItem({
                                  name: formData.name.trim(),
                                  weight: totalWeightCalc,
                                  unit: "kg",
                                  unit_price: unitPrice,
                                  description: description || null,
                                });
                              console.log(
                                "✅ Created new item with ID:",
                                newItemId,
                              );
                            } else {
                              // Update existing item - add to existing weight
                              if (!formData.selectedItemId) {
                                throw new Error(
                                  "Please select an existing item to update",
                                );
                              }
                              const existingItem = items.find(
                                (item) =>
                                  item.id ===
                                    parseInt(formData.selectedItemId) ||
                                  item.id == formData.selectedItemId ||
                                  String(item.id) ===
                                    String(formData.selectedItemId),
                              );
                              if (!existingItem) {
                                throw new Error(
                                  "Selected item not found. Please refresh and try again.",
                                );
                              }
                              if (!window.electronAPI?.updateItem) {
                                throw new Error(
                                  "updateItem API not available. Please restart the application to enable this feature.",
                                );
                              }
                              const currentWeight = parseFloat(
                                existingItem.weight ||
                                  existingItem.currentStock ||
                                  0,
                              );
                              const newWeight = currentWeight + totalWeightCalc;
                              await window.electronAPI.updateItem(
                                parseInt(formData.selectedItemId),
                                {
                                  weight: newWeight,
                                  unit_price: unitPrice, // Update price if changed
                                  value: newWeight * unitPrice,
                                },
                              );
                              console.log(
                                `✅ Updated item ${formData.selectedItemId}: ${currentWeight} kg → ${newWeight} kg`,
                              );
                            }
                          } catch (apiError) {
                            console.error("API Error:", apiError);
                            // Check if it's the handler registration error
                            if (
                              apiError.message &&
                              apiError.message.includes("No handler registered")
                            ) {
                              throw new Error(
                                "Please restart the application to enable stock management features. The required handlers need to be registered.",
                              );
                            }
                            throw apiError;
                          }

                          // Reset form and close modal
                          setFormData({
                            name: "",
                            weight: "",
                            unitPrice: "",
                            date: new Date().toISOString().split("T")[0],
                            numberOfVehicles: "",
                            vehicles: [],
                            warehouse: "",
                            locationType: "vehicle",
                            description: "",
                            isNewItem: true,
                            selectedItemId: "",
                            itemSearchTerm: "",
                          });

                          // Reload vehicles in case new ones were created
                          if (
                            window.electronAPI &&
                            window.electronAPI.getVehicles
                          ) {
                            try {
                              const updatedVehicles =
                                await window.electronAPI.getVehicles();
                              setVehicles(updatedVehicles || []);
                            } catch (error) {
                              console.warn("Could not reload vehicles:", error);
                            }
                          }
                          setShowAddModal(false);

                          // Reload data
                          await loadData(true);

                          alert("Stock item added successfully!");
                        } catch (error) {
                          console.error("Error adding stock item:", error);
                          alert(
                            "Error adding stock item: " +
                              (error.message || "Unknown error"),
                          );
                        } finally {
                          setSubmitting(false);
                        }
                      },
                    });
                  }}
                  className="space-y-4"
                >
                  {/* Item Selection Toggle */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Item Type <span className="text-red-500">*</span>
                    </label>
                    <div className="flex space-x-4">
                      <label className="flex items-center">
                        <input
                          type="radio"
                          name="itemType"
                          value="new"
                          checked={formData.isNewItem}
                          onChange={() =>
                            setFormData({
                              ...formData,
                              isNewItem: true,
                              selectedItemId: "",
                              name: "",
                              itemSearchTerm: "",
                            })
                          }
                          className="mr-2"
                        />
                        <span className="text-sm font-medium text-gray-700">
                          New Item
                        </span>
                      </label>
                      <label className="flex items-center">
                        <input
                          type="radio"
                          name="itemType"
                          value="existing"
                          checked={!formData.isNewItem}
                          onChange={() =>
                            setFormData({
                              ...formData,
                              isNewItem: false,
                              selectedItemId: "",
                              name: "",
                              itemSearchTerm: "",
                            })
                          }
                          className="mr-2"
                        />
                        <span className="text-sm text-gray-700">
                          Update Existing Item
                        </span>
                      </label>
                    </div>
                  </div>

                  {!formData.isNewItem ? (
                    /* Existing Item Selection */
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Select Existing Item{" "}
                        <span className="text-red-500">*</span>
                      </label>
                      <div className="relative">
                        <input
                          type="text"
                          value={formData.itemSearchTerm}
                          onChange={(e) => {
                            const value = e.target.value;
                            setFormData({
                              ...formData,
                              itemSearchTerm: value,
                              selectedItemId: "",
                              name: "",
                            });
                          }}
                          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                          placeholder="Type to search existing items..."
                        />
                        {formData.itemSearchTerm &&
                          !formData.selectedItemId && (
                            <div className="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-md shadow-lg max-h-60 overflow-auto">
                              {items
                                .filter((item) => {
                                  const searchTerm =
                                    formData.itemSearchTerm.toLowerCase();
                                  return (
                                    (item.name &&
                                      item.name
                                        .toLowerCase()
                                        .includes(searchTerm)) ||
                                    (item.itemName &&
                                      item.itemName
                                        .toLowerCase()
                                        .includes(searchTerm))
                                  );
                                })
                                .slice(0, 10)
                                .map((item) => (
                                  <div
                                    key={item.id}
                                    onClick={() => {
                                      setFormData({
                                        ...formData,
                                        selectedItemId: item.id,
                                        name: item.name || item.itemName || "",
                                        unitPrice:
                                          item.unitPrice ||
                                          item.purchasePrice ||
                                          item.unit_price ||
                                          "",
                                        itemSearchTerm:
                                          item.name || item.itemName || "",
                                      });
                                    }}
                                    className="px-4 py-3 hover:bg-blue-50 cursor-pointer border-b border-gray-100 last:border-b-0"
                                  >
                                    <div className="font-medium text-gray-900">
                                      {item.name || item.itemName}
                                    </div>
                                    <div className="text-sm text-gray-500">
                                      Current Stock:{" "}
                                      {Math.round(
                                        item.weight || item.currentStock || 0,
                                      )}{" "}
                                      kg
                                      {item.unitPrice || item.purchasePrice
                                        ? ` | Price: ${formatCurrency(item.unitPrice || item.purchasePrice)}/kg`
                                        : ""}
                                    </div>
                                  </div>
                                ))}
                            </div>
                          )}
                        {formData.selectedItemId && (
                          <div className="mt-2 p-2 bg-blue-50 border border-blue-200 rounded-md">
                            <div className="flex items-center justify-between">
                              <div>
                                <div className="text-sm font-medium text-blue-900">
                                  {formData.name}
                                </div>
                                <div className="text-xs text-blue-700">
                                  Selected item - will update stock
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  setFormData({
                                    ...formData,
                                    selectedItemId: "",
                                    name: "",
                                    itemSearchTerm: "",
                                  })
                                }
                                className="text-xs text-blue-600 underline"
                              >
                                Change
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  ) : (
                    /* New Item Input */
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        New Item Name <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={formData.name}
                        onChange={(e) =>
                          setFormData({ ...formData, name: e.target.value })
                        }
                        className="w-full px-3 py-2 border border-blue-300 bg-blue-50 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                        placeholder="Enter new item name"
                        required
                      />
                      <div className="mt-1 text-xs text-gray-500">
                        This item will be added to your stock inventory
                      </div>
                    </div>
                  )}

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Date <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="date"
                      value={formData.date}
                      onChange={(e) =>
                        setFormData({ ...formData, date: e.target.value })
                      }
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Location Type
                    </label>
                    <select
                      value={formData.locationType}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          locationType: e.target.value,
                          numberOfVehicles: "",
                          vehicles: [],
                          warehouse: "",
                        })
                      }
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="vehicle">Vehicle</option>
                      <option value="warehouse">Warehouse</option>
                    </select>
                  </div>

                  {formData.locationType === "vehicle" ? (
                    <div className="space-y-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          Number of Vehicles{" "}
                          <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="number"
                          min="1"
                          step="1"
                          value={formData.numberOfVehicles}
                          onChange={(e) => {
                            const value = e.target.value;
                            let cleanValue = value;
                            if (value.includes(".")) {
                              cleanValue = value.split(".")[0];
                            }
                            if (
                              parseFloat(cleanValue) >= 1 ||
                              cleanValue === ""
                            ) {
                              const numberOfVehicles =
                                parseInt(cleanValue) || 0;
                              const newVehicles = Array.from(
                                { length: numberOfVehicles },
                                (_, i) =>
                                  formData.vehicles?.[i] || {
                                    vehicleNumber: "",
                                    weight: "",
                                    rent: "",
                                  },
                              );
                              setFormData({
                                ...formData,
                                numberOfVehicles: cleanValue,
                                vehicles: newVehicles,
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
                          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                          placeholder="Enter number of vehicles"
                          required
                        />
                      </div>

                      {formData.numberOfVehicles &&
                        parseInt(formData.numberOfVehicles) > 0 && (
                          <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                              Details for Each Vehicle{" "}
                              <span className="text-red-500">*</span>
                            </label>
                            <div className="space-y-4">
                              {Array.from(
                                {
                                  length:
                                    parseInt(formData.numberOfVehicles) || 0,
                                },
                                (_, index) => {
                                  const vehicle = formData.vehicles?.[
                                    index
                                  ] || {
                                    vehicleNumber: "",
                                    weight: "",
                                    rent: "",
                                  };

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
                                          Vehicle {index + 1}
                                        </h4>
                                      </div>
                                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                                        <div>
                                          <label className="block text-xs font-medium text-gray-700 mb-1">
                                            Vehicle Number{" "}
                                            <span className="text-red-500">
                                              *
                                            </span>
                                          </label>
                                          <input
                                            type="text"
                                            required
                                            value={vehicle.vehicleNumber || ""}
                                            onChange={(e) => {
                                              const value = e.target.value;
                                              const newVehicles = [
                                                ...(formData.vehicles || []),
                                              ];
                                              while (
                                                newVehicles.length <= index
                                              ) {
                                                newVehicles.push({
                                                  vehicleNumber: "",
                                                  weight: "",
                                                  rent: "",
                                                });
                                              }
                                              newVehicles[index] = {
                                                ...newVehicles[index],
                                                vehicleNumber: value,
                                              };
                                              setFormData({
                                                ...formData,
                                                vehicles: newVehicles,
                                              });
                                            }}
                                            placeholder="e.g., ABC-123"
                                            className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                          />
                                        </div>

                                        <div>
                                          <label className="block text-xs font-medium text-gray-700 mb-1">
                                            Weight (kg){" "}
                                            <span className="text-red-500">
                                              *
                                            </span>
                                          </label>
                                          <input
                                            type="number"
                                            required
                                            min="0"
                                            step="0.01"
                                            value={vehicle.weight || ""}
                                            onChange={(e) => {
                                              const value = e.target.value;
                                              const newVehicles = [
                                                ...(formData.vehicles || []),
                                              ];
                                              while (
                                                newVehicles.length <= index
                                              ) {
                                                newVehicles.push({
                                                  vehicleNumber: "",
                                                  weight: "",
                                                  rent: "",
                                                });
                                              }
                                              newVehicles[index] = {
                                                ...newVehicles[index],
                                                weight: value,
                                              };
                                              setFormData({
                                                ...formData,
                                                vehicles: newVehicles,
                                              });
                                            }}
                                            placeholder="Weight in kg"
                                            className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                          />
                                        </div>

                                        <div>
                                          <label className="block text-xs font-medium text-gray-700 mb-1">
                                            Rent (PKR){" "}
                                            <span className="text-red-500">
                                              *
                                            </span>
                                          </label>
                                          <input
                                            type="number"
                                            required
                                            min="0"
                                            step="1"
                                            value={vehicle.rent || ""}
                                            onChange={(e) => {
                                              const value = e.target.value;
                                              let cleanValue = value;
                                              if (value.includes(".")) {
                                                cleanValue =
                                                  value.split(".")[0];
                                              }
                                              const newVehicles = [
                                                ...(formData.vehicles || []),
                                              ];
                                              while (
                                                newVehicles.length <= index
                                              ) {
                                                newVehicles.push({
                                                  vehicleNumber: "",
                                                  weight: "",
                                                  rent: "",
                                                });
                                              }
                                              newVehicles[index] = {
                                                ...newVehicles[index],
                                                rent: cleanValue,
                                              };
                                              setFormData({
                                                ...formData,
                                                vehicles: newVehicles,
                                              });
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
                                      {vehicle.weight &&
                                        vehicle.vehicleNumber &&
                                        vehicle.rent && (
                                          <div className="mt-2 text-xs text-gray-600">
                                            Total: {vehicle.weight} kg ×{" "}
                                            {formatCurrency(
                                              parseFloat(
                                                formData.unitPrice || 0,
                                              ),
                                            )}
                                            /kg +{" "}
                                            {formatCurrency(
                                              parseFloat(vehicle.rent || 0),
                                            )}{" "}
                                            rent ={" "}
                                            {formatCurrency(
                                              parseFloat(
                                                formData.unitPrice || 0,
                                              ) *
                                                parseFloat(
                                                  vehicle.weight || 0,
                                                ) +
                                                parseFloat(vehicle.rent || 0),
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
                              {(formData.vehicles || []).reduce(
                                (sum, v) => sum + (parseFloat(v.weight) || 0),
                                0,
                              )}{" "}
                              kg | Total rent:{" "}
                              {formatCurrency(
                                (formData.vehicles || []).reduce(
                                  (sum, v) => sum + (parseFloat(v.rent) || 0),
                                  0,
                                ),
                              )}
                            </p>
                          </div>
                        )}
                    </div>
                  ) : (
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Warehouse Name (Optional)
                      </label>
                      <input
                        type="text"
                        value={formData.warehouse}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            warehouse: e.target.value,
                          })
                        }
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                        placeholder="Enter warehouse name"
                      />
                    </div>
                  )}

                  {formData.locationType === "warehouse" && (
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Weight (kg) <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={formData.weight}
                        onChange={(e) =>
                          setFormData({ ...formData, weight: e.target.value })
                        }
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                        placeholder="Enter weight in kg"
                        required
                      />
                    </div>
                  )}

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Unit Price (per kg){" "}
                      <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={formData.unitPrice}
                      onChange={(e) =>
                        setFormData({ ...formData, unitPrice: e.target.value })
                      }
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="Enter price per kg"
                      required
                    />
                  </div>

                  {/* Calculated Total Value Display */}
                  {(() => {
                    const totalWeight =
                      formData.locationType === "vehicle"
                        ? (formData.vehicles || []).reduce(
                            (sum, v) => sum + (parseFloat(v.weight) || 0),
                            0,
                          )
                        : parseFloat(formData.weight) || 0;
                    const totalRent =
                      formData.locationType === "vehicle"
                        ? (formData.vehicles || []).reduce(
                            (sum, v) => sum + (parseFloat(v.rent) || 0),
                            0,
                          )
                        : 0;
                    const totalValue =
                      totalWeight * (parseFloat(formData.unitPrice) || 0) +
                      totalRent;

                    if (totalWeight > 0 && formData.unitPrice) {
                      return (
                        <div className="bg-blue-50 border border-blue-200 rounded-md p-3">
                          <div className="flex justify-between items-center">
                            <span className="text-sm font-medium text-blue-900">
                              Total Value:
                            </span>
                            <span className="text-lg font-bold text-blue-900">
                              {formatCurrency(totalValue)}
                            </span>
                          </div>
                          <div className="text-xs text-blue-700 mt-1">
                            {totalWeight} kg ×{" "}
                            {formatCurrency(formData.unitPrice)}/kg
                            {totalRent > 0 &&
                              ` + ${formatCurrency(totalRent)} rent`}
                          </div>
                        </div>
                      );
                    }
                    return null;
                  })()}

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Description
                    </label>
                    <textarea
                      value={formData.description}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          description: e.target.value,
                        })
                      }
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="Optional description"
                      rows="3"
                    />
                  </div>

                  <div className="flex space-x-3 pt-4">
                    <button
                      type="button"
                      onClick={() => {
                        setShowAddModal(false);
                        setFormData({
                          name: "",
                          weight: "",
                          unitPrice: "",
                          date: new Date().toISOString().split("T")[0],
                          numberOfVehicles: "",
                          vehicles: [],
                          warehouse: "",
                          locationType: "vehicle",
                          description: "",
                          isNewItem: true,
                          selectedItemId: "",
                          itemSearchTerm: "",
                        });
                      }}
                      className="flex-1 px-4 py-2 bg-gray-200 text-gray-800 rounded-md hover:bg-gray-300 transition-colors"
                      disabled={submitting}
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="flex-1 px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed"
                      disabled={submitting}
                    >
                      {submitting ? "Adding..." : "Add Stock"}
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

export default Stock;
