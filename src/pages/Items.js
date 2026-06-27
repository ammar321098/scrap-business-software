import React, { useState, useEffect } from "react";
import {
  formatCurrency,
  formatCurrencyCompact,
  formatNumberCompact,
} from "../utils/currency";
import withConfirmDialog from "../components/withConfirmDialog";
import {
  CubeIcon,
  PlusIcon,
  PencilIcon,
  ArrowPathIcon,
  MagnifyingGlassIcon,
  ChartBarIcon,
  ShoppingCartIcon,
  CurrencyDollarIcon,
  ExclamationTriangleIcon,
} from "@heroicons/react/24/outline";

const Items = ({ confirmDialog }) => {
  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [purchases, setPurchases] = useState([]);
  const [sales, setSales] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [viewingItem, setViewingItem] = useState(null);
  const [formData, setFormData] = useState({
    name: "",
    description: "",
  });
  const [formErrors, setFormErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const [itemsData, categoriesData, purchasesData, salesData] =
        await Promise.all([
          window.electronAPI?.getItems?.() || [],
          window.electronAPI?.getCategories?.() || [],
          window.electronAPI?.getPurchases?.() || [],
          window.electronAPI?.getSales?.() || [],
        ]);
      setItems(Array.isArray(itemsData) ? itemsData : []);
      setCategories(Array.isArray(categoriesData) ? categoriesData : []);
      setPurchases(Array.isArray(purchasesData) ? purchasesData : []);
      setSales(Array.isArray(salesData) ? salesData : []);
    } catch (err) {
      console.error("Error loading items:", err);
      setItems([]);
    } finally {
      setLoading(false);
    }
  };

  const filteredItems = items.filter((item) => {
    const name = (item.name || item.itemName || "").toLowerCase();
    const term = (searchTerm || "").toLowerCase();
    return !term || name.includes(term);
  });

  const itemCount = items.length;
  const inStockCount = items.filter(
    (i) => (parseFloat(i.weight || i.currentStock) || 0) > 0,
  ).length;
  const outOfStockCount = itemCount - inStockCount;

  const validateForm = () => {
    const err = {};
    if (!(formData.name || "").trim()) err.name = "Item name is required";
    setFormErrors(err);
    return Object.keys(err).length === 0;
  };

  const resetForm = () => {
    setFormData({ name: "", description: "" });
    setFormErrors({});
    setEditingItem(null);
  };

  const handleAdd = () => {
    resetForm();
    setShowForm(true);
  };

  const handleEdit = (item) => {
    setEditingItem(item);
    setFormData({
      name: item.name || item.itemName || "",
      description: item.description || "",
    });
    setShowForm(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;
    setSubmitting(true);
    setSuccessMessage("");
    try {
      if (editingItem) {
        const id = editingItem.id;
        const updatePayload = {
          name: formData.name.trim(),
          description: (formData.description || "").trim() || null,
        };
        if (window.electronAPI?.updateItem) {
          await window.electronAPI.updateItem(id, updatePayload);
          setSuccessMessage("Item updated successfully.");
        }
      } else {
        const addPayload = {
          name: formData.name.trim(),
          category_id: null,
          unit: "kg",
          weight: 0,
          unit_price: 0,
          description: (formData.description || "").trim() || null,
        };
        if (window.electronAPI?.addItem) {
          await window.electronAPI.addItem(addPayload);
          setSuccessMessage("Item added successfully.");
        }
      }
      await loadData();
      setShowForm(false);
      resetForm();
    } catch (err) {
      setFormErrors({ submit: err.message || "Failed to save item" });
    } finally {
      setSubmitting(false);
    }
  };

  const getItemPurchases = (itemName) => {
    const n = (itemName || "").toLowerCase().trim();
    return purchases.filter(
      (p) => (p.itemName || p.item_name || "").toLowerCase().trim() === n,
    );
  };

  const getItemSales = (itemName) => {
    const n = (itemName || "").toLowerCase().trim();
    return sales.filter(
      (s) => (s.itemName || s.item_name || "").toLowerCase().trim() === n,
    );
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <ArrowPathIcon className="w-12 h-12 animate-spin text-blue-500" />
      </div>
    );
  }

  return (
    <>
      <div className="space-y-6">
        <div className="flex  items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Items</h1>
            <p className="text-gray-600 mt-1">
              Product catalog — define what you trade. Add item names, view full
              history, purchases & sales.
            </p>
          </div>
        </div>

        {successMessage && (
          <div className="bg-green-50 border border-green-200 rounded-lg p-4 text-green-800">
            {successMessage}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-white rounded-lg border border-gray-200 p-5 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-blue-50 rounded-lg">
                <CubeIcon className="w-6 h-6 text-blue-600" />
              </div>
              <div>
                <p className="text-sm font-medium text-gray-600">
                  Product Types
                </p>
                <p className="text-xl font-bold text-gray-900">
                  {formatNumberCompact(itemCount)}
                </p>
                <p className="text-xs text-gray-500">In catalog</p>
              </div>
            </div>
          </div>
          <div className="bg-white rounded-lg border border-gray-200 p-5 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-green-50 rounded-lg">
                <ChartBarIcon className="w-6 h-6 text-green-600" />
              </div>
              <div>
                <p className="text-sm font-medium text-gray-600">In Stock</p>
                <p className="text-xl font-bold text-gray-900">
                  {formatNumberCompact(inStockCount)}
                </p>
                <p className="text-xs text-gray-500">With quantity on hand</p>
              </div>
            </div>
          </div>
          <div className="bg-white rounded-lg border border-gray-200 p-5 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-amber-50 rounded-lg">
                <ExclamationTriangleIcon className="w-6 h-6 text-amber-600" />
              </div>
              <div>
                <p className="text-sm font-medium text-gray-600">
                  Out of Stock
                </p>
                <p className="text-xl font-bold text-gray-900">
                  {formatNumberCompact(outOfStockCount)}
                </p>
                <p className="text-xs text-gray-500">0 kg remaining</p>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-200">
            <h2 className="text-lg font-semibold text-gray-900">
              Item Catalog
            </h2>
            <p className="text-sm text-gray-500 mt-1">
              All product types — click View to see full details, purchases &
              sales
            </p>
          </div>
          <div className="flex items-center gap-3 justify-between px-6 py-4">
            <div className="relative">
              <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
              <input
                type="text"
                placeholder="Search items…"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10 pr-4 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={loadData}
                className="p-2 border border-gray-300 rounded-md hover:bg-gray-50"
                title="Refresh"
              >
                <ArrowPathIcon className="w-5 h-5 text-gray-600" />
              </button>
              <button
                onClick={handleAdd}
                className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
              >
                <PlusIcon className="w-5 h-5" />
                Add Item
              </button>
            </div>
          </div>
          {filteredItems.length === 0 ? (
            <div className="p-12 text-center">
              <CubeIcon className="w-16 h-16 text-gray-300 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">
                No items yet
              </h3>
              <p className="text-gray-500 mb-4">
                Add items manually or they will appear when you create
                purchases.
              </p>
              <button
                onClick={handleAdd}
                className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
              >
                Add Item
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                      Name
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                      Category
                    </th>
                    <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">
                      Stock (kg)
                    </th>
                    <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">
                      Unit Price
                    </th>
                    <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">
                      Value
                    </th>
                    <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {filteredItems.map((item) => {
                    const stock =
                      parseFloat(item.weight || item.currentStock) || 0;
                    const price =
                      parseFloat(
                        item.unit_price || item.unitPrice || item.purchasePrice,
                      ) || 0;
                    const value = parseFloat(item.value) || stock * price;
                    const cat = categories.find(
                      (c) =>
                        (c.id || c.category_id) ==
                        (item.category_id || item.categoryId),
                    );
                    return (
                      <tr
                        key={item.id || item.name}
                        className="hover:bg-gray-50"
                      >
                        <td className="px-6 py-4">
                          <div className="font-medium text-gray-900">
                            {item.name || item.itemName}
                          </div>
                          {item.description && (
                            <div className="text-xs text-gray-500 truncate max-w-xs">
                              {item.description}
                            </div>
                          )}
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-600">
                          {cat?.name || "–"}
                        </td>
                        <td className="px-6 py-4 text-sm text-right font-medium">
                          {formatNumberCompact(Math.round(stock))}
                        </td>
                        <td className="px-6 py-4 text-sm text-right">
                          {formatCurrency(price)}
                        </td>
                        <td className="px-6 py-4 text-sm text-right font-medium">
                          {formatCurrencyCompact(value)}
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-center justify-center gap-2">
                            <button
                              onClick={() => setViewingItem(item)}
                              className="p-2 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded"
                              title="View details"
                            >
                              <MagnifyingGlassIcon className="w-5 h-5" />
                            </button>
                            <button
                              onClick={() => handleEdit(item)}
                              className="p-2 text-gray-500 hover:text-amber-600 hover:bg-amber-50 rounded"
                              title="Edit"
                            >
                              <PencilIcon className="w-5 h-5" />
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

        {viewingItem && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-hidden flex flex-col">
              <div className="p-6 border-b flex justify-between items-center">
                <h3 className="text-lg font-semibold">
                  {viewingItem.name || viewingItem.itemName}
                </h3>
                <button
                  onClick={() => setViewingItem(null)}
                  className="text-gray-500 hover:text-gray-700"
                >
                  ✕
                </button>
              </div>
              <div className="p-6 overflow-y-auto flex-1 space-y-6">
                {viewingItem.description && (
                  <div>
                    <p className="text-sm font-medium text-gray-600 mb-1">
                      Description
                    </p>
                    <p className="text-sm text-gray-900">
                      {viewingItem.description}
                    </p>
                  </div>
                )}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <div className="bg-gray-50 rounded-lg p-4">
                    <p className="text-sm text-gray-600">Stock</p>
                    <p className="text-lg font-semibold">
                      {formatNumberCompact(
                        Math.round(
                          parseFloat(
                            viewingItem.weight || viewingItem.currentStock,
                          ) || 0,
                        ),
                      )}{" "}
                      kg
                    </p>
                  </div>
                  <div className="bg-gray-50 rounded-lg p-4">
                    <p className="text-sm text-gray-600">Unit</p>
                    <p className="text-lg font-semibold">
                      {viewingItem.unit || "kg"}
                    </p>
                  </div>
                  <div className="bg-gray-50 rounded-lg p-4">
                    <p className="text-sm text-gray-600">Unit Price</p>
                    <p className="text-lg font-semibold">
                      {formatCurrency(
                        parseFloat(
                          viewingItem.unit_price ||
                            viewingItem.unitPrice ||
                            viewingItem.purchasePrice,
                        ) || 0,
                      )}
                    </p>
                  </div>
                  <div className="bg-gray-50 rounded-lg p-4">
                    <p className="text-sm text-gray-600">Stock Value</p>
                    <p className="text-lg font-semibold">
                      {formatCurrencyCompact(
                        (parseFloat(
                          viewingItem.weight || viewingItem.currentStock,
                        ) || 0) *
                          (parseFloat(
                            viewingItem.unit_price ||
                              viewingItem.unitPrice ||
                              viewingItem.purchasePrice,
                          ) || 0),
                      )}
                    </p>
                  </div>
                </div>
                <div>
                  <p className="text-sm font-medium text-gray-600 mb-1">
                    Category
                  </p>
                  <p className="text-sm text-gray-900">
                    {categories.find(
                      (c) =>
                        (c.id || c.category_id) ==
                        (viewingItem.category_id || viewingItem.categoryId),
                    )?.name || "–"}
                  </p>
                </div>
                <h4 className="font-medium text-gray-900 mb-2 flex items-center gap-2">
                  <ShoppingCartIcon className="w-5 h-5" />
                  Purchases (
                  {
                    getItemPurchases(viewingItem.name || viewingItem.itemName)
                      .length
                  }
                  )
                </h4>
                {(() => {
                  const itemPurchases = getItemPurchases(
                    viewingItem.name || viewingItem.itemName,
                  );
                  if (itemPurchases.length === 0)
                    return (
                      <p className="text-sm text-gray-500">
                        No purchases recorded
                      </p>
                    );
                  return (
                    <div className="space-y-2 mb-2 border border-gray-200 rounded-lg overflow-hidden">
                      <div className="bg-gray-50 px-4 py-2 text-xs font-medium text-gray-500 uppercase grid grid-cols-5 gap-2">
                        <span>Date</span>
                        <span>Supplier</span>
                        <span>Weight</span>
                        <span>Price/kg</span>
                        <span>Amount</span>
                      </div>
                      {itemPurchases.slice(0, 10).map((p) => (
                        <div
                          key={p.id}
                          className="px-4 py-2 text-sm grid grid-cols-5 gap-2 border-t border-gray-100 hover:bg-gray-50"
                        >
                          <span>{p.date || p.purchase_date}</span>
                          <span
                            className="truncate"
                            title={p.supplierName || p.supplier_name}
                          >
                            {p.supplierName || p.supplier_name || "–"}
                          </span>
                          <span>
                            {formatNumberCompact(
                              Math.round(
                                parseFloat(p.weight || p.quantity) || 0,
                              ),
                            )}{" "}
                            kg
                          </span>
                          <span>
                            {formatCurrency(
                              parseFloat(p.unitPrice || p.unit_price) || 0,
                            )}
                          </span>
                          <span>
                            {formatCurrency(
                              p.totalAmount ||
                                p.total_amount ||
                                parseFloat(p.weight || p.quantity || 0) *
                                  parseFloat(p.unitPrice || p.unit_price || 0),
                            )}
                          </span>
                        </div>
                      ))}
                      {itemPurchases.length > 10 && (
                        <p className="px-4 py-2 text-xs text-gray-500 border-t">
                          +{itemPurchases.length - 10} more purchases
                        </p>
                      )}
                    </div>
                  );
                })()}
                <h4 className="font-medium text-gray-900 mb-2 flex items-center gap-2">
                  <CurrencyDollarIcon className="w-5 h-5" />
                  Sales (
                  {
                    getItemSales(viewingItem.name || viewingItem.itemName)
                      .length
                  }
                  )
                </h4>
                {(() => {
                  const itemSales = getItemSales(
                    viewingItem.name || viewingItem.itemName,
                  );
                  if (itemSales.length === 0)
                    return (
                      <p className="text-sm text-gray-500">No sales recorded</p>
                    );
                  return (
                    <div className="space-y-2 border border-gray-200 rounded-lg overflow-hidden">
                      <div className="bg-gray-50 px-4 py-2 text-xs font-medium text-gray-500 uppercase grid grid-cols-5 gap-2">
                        <span>Date</span>
                        <span>Customer</span>
                        <span>Weight</span>
                        <span>Price/kg</span>
                        <span>Amount</span>
                      </div>
                      {itemSales.slice(0, 10).map((s) => (
                        <div
                          key={s.id}
                          className="px-4 py-2 text-sm grid grid-cols-5 gap-2 border-t border-gray-100 hover:bg-gray-50"
                        >
                          <span>{s.date || s.sale_date}</span>
                          <span
                            className="truncate"
                            title={s.customerName || s.customer_name}
                          >
                            {s.customerName || s.customer_name || "–"}
                          </span>
                          <span>
                            {formatNumberCompact(
                              Math.round(
                                parseFloat(s.weight || s.quantity) || 0,
                              ),
                            )}{" "}
                            kg
                          </span>
                          <span>
                            {formatCurrency(
                              parseFloat(s.unitPrice || s.unit_price) || 0,
                            )}
                          </span>
                          <span>
                            {formatCurrency(
                              s.totalAmount ||
                                s.total_amount ||
                                parseFloat(s.weight || s.quantity || 0) *
                                  parseFloat(s.unitPrice || s.unit_price || 0),
                            )}
                          </span>
                        </div>
                      ))}
                      {itemSales.length > 10 && (
                        <p className="px-4 py-2 text-xs text-gray-500 border-t">
                          +{itemSales.length - 10} more sales
                        </p>
                      )}
                    </div>
                  );
                })()}
              </div>
            </div>
          </div>
        )}
      </div>

      <div>
        {showForm && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-lg shadow-xl max-w-md w-full p-6">
              <h3 className="text-lg font-semibold mb-4">
                {editingItem ? "Edit Item" : "Add Item"}
              </h3>
              <p className="text-sm text-gray-500 mb-4">
                You can add or edit only the item name and description. View
                details to see all related information.
              </p>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Name *
                  </label>
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) =>
                      setFormData({ ...formData, name: e.target.value })
                    }
                    className={`w-full px-3 py-2 border rounded-md ${formErrors.name ? "border-red-500" : "border-gray-300"}`}
                    placeholder="Item name"
                  />
                  {formErrors.name && (
                    <p className="text-xs text-red-500 mt-1">
                      {formErrors.name}
                    </p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Description
                  </label>
                  <textarea
                    value={formData.description}
                    onChange={(e) =>
                      setFormData({ ...formData, description: e.target.value })
                    }
                    rows={3}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md"
                    placeholder="Optional description"
                  />
                </div>
                {formErrors.submit && (
                  <p className="text-sm text-red-500">{formErrors.submit}</p>
                )}
                <div className="flex justify-end gap-2 pt-4">
                  <button
                    type="button"
                    onClick={() => {
                      setShowForm(false);
                      resetForm();
                    }}
                    className="px-4 py-2 border border-gray-300 rounded-md hover:bg-gray-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50"
                  >
                    {submitting ? "Saving…" : editingItem ? "Update" : "Add"}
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

export default withConfirmDialog(Items);
