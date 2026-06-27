import React, { useState, useEffect } from "react";
import { formatCurrency, formatCurrencyCompact } from "../utils/currency";
import withConfirmDialog from "../components/withConfirmDialog";
import {
  TruckIcon,
  ArrowPathIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  ArrowRightIcon,
  CheckCircleIcon,
  ClockIcon,
  DocumentTextIcon,
} from "@heroicons/react/24/outline";

/**
 * Vehicle Tracking - Track vehicles: where they come from, when they're gone,
 * which rent is paid vs pending. Aggregates all existing records about each vehicle.
 */
const VehicleTracking = ({ confirmDialog }) => {
  const [vehicles, setVehicles] = useState([]);
  const [purchases, setPurchases] = useState([]);
  const [sales, setSales] = useState([]);
  const [payablesReceivables, setPayablesReceivables] = useState({
    payables: [],
    receivables: [],
  });
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [expandedVehicle, setExpandedVehicle] = useState(null);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const [vehiclesData, purchasesData, salesData, prData] =
        await Promise.all([
          window.electronAPI?.getVehicles?.() || [],
          window.electronAPI?.getPurchases?.() || [],
          window.electronAPI?.getSales?.() || [],
          window.electronAPI?.getPayablesReceivables?.() || {
            payables: [],
            receivables: [],
          },
        ]);

      setVehicles(Array.isArray(vehiclesData) ? vehiclesData : []);
      setPurchases(Array.isArray(purchasesData) ? purchasesData : []);
      setSales(Array.isArray(salesData) ? salesData : []);
      setPayablesReceivables(prData || { payables: [], receivables: [] });
    } catch (err) {
      console.error("Error loading vehicle tracking data:", err);
    } finally {
      setLoading(false);
    }
  };

  const rentPayerLabel = (r) => {
    if (!r) return "–";
    const map = {
      owner: "You",
      you: "You",
      customer: "Customer",
      supplier: "Supplier",
      pay_from_customer: "From customer account",
      pay_from_supplier: "From supplier account",
    };
    return map[r] || r;
  };

  const getRentPaymentStatus = (
    record,
    rentAmount,
    rentPayer,
    rentPaymentType,
  ) => {
    if (!rentAmount || rentAmount <= 0)
      return { status: "N/A", label: "No rent" };
    const rp = rentPayer || record?.rentPayer || record?.rent_payer;
    const rpt =
      rentPaymentType || record?.rentPaymentType || record?.rent_payment_type;

    if (rp === "customer" || rp === "supplier") {
      return { status: "on_bill", label: "On bill" };
    }
    if (rp === "pay_from_customer" || rp === "pay_from_supplier") {
      const allPRs = [
        ...(payablesReceivables.payables || []),
        ...(payablesReceivables.receivables || []),
      ];
      const refNo = record?.referenceNo || record?.reference_no || "";
      const prMatch = allPRs.find(
        (pr) =>
          (pr.invoice_number &&
            (pr.invoice_number.includes(refNo) ||
              refNo.includes(pr.invoice_number))) ||
          (pr.description || pr.notes || "").includes(refNo),
      );
      const balance = prMatch
        ? parseFloat(prMatch.balance_amount) || 0
        : rentAmount;
      const paid = balance <= 0;
      return {
        status: paid ? "paid" : "pending",
        label: paid ? "Paid" : "Pending",
      };
    }
    if (rp === "owner" || rp === "you" || !rp) {
      const paid = rpt === "immediate" || rpt === "cash";
      return {
        status: paid ? "paid" : "pending",
        label: paid ? "Paid" : "Pending",
      };
    }
    return { status: "unknown", label: "–" };
  };

  const buildVehicleRecords = () => {
    const vehicleMap = new Map();

    const addVehicle = (vehicleNumber) => {
      const vn = (vehicleNumber || "").trim();
      if (!vn) return null;
      const key = vn.toLowerCase();
      if (!vehicleMap.has(key)) {
        const v = vehicles.find(
          (x) =>
            (x.plate_number || x.plateNumber || x.name || "").toLowerCase() ===
            key,
        );
        vehicleMap.set(key, {
          vehicleNumber: vn,
          vehicle: v,
          arrivals: [],
          departures: [],
        });
      }
      return vehicleMap.get(key);
    };

    purchases.forEach((purchase) => {
      const trucks = purchase.trucks || [];
      const singleVn = purchase.vehicleNumber;
      if (trucks.length > 0) {
        trucks.forEach((t) => {
          const rec = addVehicle(t.vehicleNumber);
          if (rec) {
            rec.arrivals.push({
              type: "purchase",
              id: purchase.id,
              date: purchase.date || purchase.created_at,
              ref: purchase.referenceNo || purchase.reference_no,
              supplier: purchase.supplierName || purchase.supplier_name,
              fromAddress: purchase.fromAddress || purchase.from_address,
              item: purchase.itemName || purchase.item_name,
              weight: t.weight || 0,
              rent: parseFloat(t.vehicleRent ?? t.vehicle_rent ?? 0) || 0,
              rentPayer: purchase.rentPayer || purchase.rent_payer,
              rentPaymentType:
                purchase.rentPaymentType || purchase.rent_payment_type,
              totalAmount: purchase.totalAmount || purchase.total_amount,
            });
          }
        });
      } else if (singleVn) {
        const vns = singleVn
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);
        const totalRent =
          parseFloat(purchase.vehicleRent ?? purchase.vehicle_rent) || 0;
        const rentPerVehicle = vns.length > 0 ? totalRent / vns.length : 0;
        vns.forEach((vn) => {
          const rec = addVehicle(vn);
          if (rec) {
            rec.arrivals.push({
              type: "purchase",
              id: purchase.id,
              date: purchase.date || purchase.created_at,
              ref: purchase.referenceNo || purchase.reference_no,
              supplier: purchase.supplierName || purchase.supplier_name,
              fromAddress: purchase.fromAddress || purchase.from_address,
              item: purchase.itemName || purchase.item_name,
              weight: purchase.weight || purchase.quantity || 0,
              rent: rentPerVehicle,
              rentPayer: purchase.rentPayer || purchase.rent_payer,
              rentPaymentType:
                purchase.rentPaymentType || purchase.rent_payment_type,
              totalAmount: purchase.totalAmount || purchase.total_amount,
              referenceNo: purchase.referenceNo || purchase.reference_no,
              reference_no: purchase.reference_no,
            });
          }
        });
      }
    });

    sales.forEach((sale) => {
      const trucks = sale.trucks || [];
      const singleVn = sale.vehicleNumber || sale.vehicle_number;
      if (trucks.length > 0) {
        trucks.forEach((t) => {
          const rec = addVehicle(t.vehicleNumber);
          if (rec) {
            rec.departures.push({
              type: "sale",
              id: sale.id,
              date: sale.date || sale.created_at,
              ref: sale.referenceNo || sale.reference_no,
              customer: sale.customerName || sale.customer_name,
              toAddress: sale.shippingAddress || sale.shipping_address,
              item: sale.itemName || sale.item_name,
              weight: t.weight || 0,
              rent: parseFloat(t.vehicleRent ?? t.vehicle_rent ?? 0) || 0,
              rentPayer: sale.rentPayer || sale.rent_payer,
              rentPaymentType: sale.rentPaymentType || sale.rent_payment_type,
              totalAmount: sale.totalAmount || sale.total_amount,
              referenceNo: sale.referenceNo || sale.reference_no,
              reference_no: sale.reference_no,
            });
          }
        });
      } else if (singleVn) {
        const totalRent =
          parseFloat(sale.vehicleRent ?? sale.vehicle_rent) || 0;
        const rec = addVehicle(singleVn);
        if (rec) {
          rec.departures.push({
            type: "sale",
            id: sale.id,
            date: sale.date || sale.created_at,
            ref: sale.referenceNo || sale.reference_no,
            customer: sale.customerName || sale.customer_name,
            toAddress: sale.shippingAddress || sale.shipping_address,
            item: sale.itemName || sale.item_name,
            weight: sale.weight || sale.quantity || 0,
            rent: totalRent,
            rentPayer: sale.rentPayer || sale.rent_payer,
            rentPaymentType: sale.rentPaymentType || sale.rent_payment_type,
            totalAmount: sale.totalAmount || sale.total_amount,
            referenceNo: sale.referenceNo || sale.reference_no,
            reference_no: sale.reference_no,
          });
        }
      }
    });

    return Array.from(vehicleMap.values()).sort((a, b) => {
      const getLatestDate = (rec) => {
        const dates = [
          ...(rec.arrivals || []).map((x) => x.date),
          ...(rec.departures || []).map((x) => x.date),
        ].filter(Boolean);
        return dates.length
          ? new Date(Math.max(...dates.map((d) => new Date(d))))
          : 0;
      };
      return getLatestDate(b) - getLatestDate(a);
    });
  };

  const vehicleRecords = buildVehicleRecords();
  const searchTrimmed = (searchTerm || "").trim().toLowerCase();
  const filteredRecords = searchTrimmed
    ? vehicleRecords.filter((r) =>
        (r.vehicleNumber || "").toLowerCase().includes(searchTrimmed),
      )
    : vehicleRecords;

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-center h-64">
          <div className="text-center">
            <ArrowPathIcon className="w-12 h-12 animate-spin text-blue-500 mx-auto mb-4" />
            <p className="text-gray-600">Loading vehicle tracking…</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between ">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Vehicle Tracking</h1>
          <p className="text-gray-600 mt-1">
            Track vehicles: where they come from, when they leave, and rent
            payment status
          </p>
        </div>
        <div className="flex items-center gap-3">
          <input
            type="text"
            placeholder="Search by vehicle number…"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 w-48 sm:w-56"
          />
          <button
            onClick={loadData}
            className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
          >
            <ArrowPathIcon className="w-5 h-5" />
            Refresh
          </button>
        </div>
      </div>

      {filteredRecords.length === 0 ? (
        <div className="bg-white rounded-lg border border-gray-200 p-12 text-center">
          <TruckIcon className="w-16 h-16 text-gray-300 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-gray-900 mb-2">
            No vehicles found
          </h3>
          <p className="text-gray-500 max-w-md mx-auto">
            Vehicle records appear here when you add purchases or sales with
            vehicle information.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredRecords.map((record) => {
            const isExpanded = expandedVehicle === record.vehicleNumber;
            const totalArrivalRent = record.arrivals.reduce(
              (s, a) => s + (a.rent || 0),
              0,
            );
            const totalDepartureRent = record.departures.reduce(
              (s, d) => s + (d.rent || 0),
              0,
            );
            const totalRent = totalArrivalRent + totalDepartureRent;

            const paidCount = [...record.arrivals, ...record.departures].filter(
              (r) => {
                const { status } = getRentPaymentStatus(
                  r,
                  r.rent,
                  r.rentPayer,
                  r.rentPaymentType,
                );
                return status === "paid" || status === "on_bill";
              },
            ).length;
            const pendingCount = [
              ...record.arrivals,
              ...record.departures,
            ].filter((r) => {
              const { status } = getRentPaymentStatus(
                r,
                r.rent,
                r.rentPayer,
                r.rentPaymentType,
              );
              return status === "pending";
            }).length;
            const allRecords = [
              ...record.arrivals,
              ...record.departures,
            ].filter((r) => (r.rent || 0) > 0);

            return (
              <div
                key={record.vehicleNumber}
                className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden"
              >
                <button
                  onClick={() =>
                    setExpandedVehicle(isExpanded ? null : record.vehicleNumber)
                  }
                  className="w-full flex items-center justify-between p-5 hover:bg-gray-50 transition-colors text-left"
                >
                  <div className="flex items-center gap-4">
                    <div className="p-3 bg-indigo-50 rounded-lg">
                      <TruckIcon className="w-8 h-8 text-indigo-600" />
                    </div>
                    <div>
                      <h3 className="text-lg font-semibold text-gray-900">
                        {record.vehicleNumber}
                      </h3>
                      <div className="flex flex-wrap gap-4 mt-1 text-sm text-gray-500">
                        <span>{record.arrivals.length} arrival(s)</span>
                        <span>{record.departures.length} departure(s)</span>
                        <span>Rent: {formatCurrency(totalRent)}</span>
                        {allRecords.length > 0 && (
                          <span className="flex items-center gap-1">
                            <CheckCircleIcon className="w-4 h-4 text-green-500" />
                            {paidCount} paid
                            {pendingCount > 0 && (
                              <>
                                <ClockIcon className="w-4 h-4 text-amber-500 ml-2" />
                                {pendingCount} pending
                              </>
                            )}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  {isExpanded ? (
                    <ChevronUpIcon className="w-6 h-6 text-gray-400" />
                  ) : (
                    <ChevronDownIcon className="w-6 h-6 text-gray-400" />
                  )}
                </button>

                {isExpanded && (
                  <div className="border-t border-gray-200 bg-gray-50/50 p-5">
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                      <div>
                        <h4 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2">
                          <ArrowRightIcon className="w-4 h-4 text-green-600" />
                          Arrivals (came from)
                        </h4>
                        {record.arrivals.length === 0 ? (
                          <p className="text-sm text-gray-500">No arrivals</p>
                        ) : (
                          <div className="space-y-2">
                            {record.arrivals.map((a, i) => {
                              const { status, label } = getRentPaymentStatus(
                                a,
                                a.rent,
                                a.rentPayer,
                                a.rentPaymentType,
                              );
                              return (
                                <div
                                  key={`arr-${a.id}-${i}`}
                                  className="flex items-center justify-between p-3 bg-white rounded-lg border border-gray-200 text-sm"
                                >
                                  <div>
                                    <span className="font-medium">
                                      {a.date}
                                    </span>{" "}
                                    • {a.supplier || "Supplier"}
                                    {a.fromAddress && (
                                      <div className="text-gray-600 text-xs mt-0.5">
                                        📍 {a.fromAddress}
                                      </div>
                                    )}
                                    <div className="text-gray-500 text-xs mt-0.5">
                                      {a.item} • {a.weight} kg • Ref: {a.ref}
                                    </div>
                                  </div>
                                  <div className="text-right">
                                    <div className="font-medium">
                                      {formatCurrency(a.rent)} rent
                                    </div>
                                    <div className="text-xs text-gray-500">
                                      {rentPayerLabel(a.rentPayer)}
                                    </div>
                                    <span
                                      className={`inline-flex items-center gap-1 mt-1 text-xs px-2 py-0.5 rounded-full ${
                                        status === "paid" ||
                                        status === "on_bill"
                                          ? "bg-green-100 text-green-800"
                                          : status === "pending"
                                            ? "bg-amber-100 text-amber-800"
                                            : "bg-gray-100 text-gray-700"
                                      }`}
                                    >
                                      {status === "paid" && (
                                        <CheckCircleIcon className="w-3 h-3" />
                                      )}
                                      {status === "pending" && (
                                        <ClockIcon className="w-3 h-3" />
                                      )}
                                      {label}
                                    </span>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                      <div>
                        <h4 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2">
                          <DocumentTextIcon className="w-4 h-4 text-blue-600" />
                          Departures (gone to)
                        </h4>
                        {record.departures.length === 0 ? (
                          <p className="text-sm text-gray-500">No departures</p>
                        ) : (
                          <div className="space-y-2">
                            {record.departures.map((d, i) => {
                              const { status, label } = getRentPaymentStatus(
                                d,
                                d.rent,
                                d.rentPayer,
                                d.rentPaymentType,
                              );
                              return (
                                <div
                                  key={`dep-${d.id}-${i}`}
                                  className="flex items-center justify-between p-3 bg-white rounded-lg border border-gray-200 text-sm"
                                >
                                  <div>
                                    <span className="font-medium">
                                      {d.date}
                                    </span>{" "}
                                    • {d.customer || "Customer"}
                                    {d.toAddress && (
                                      <div className="text-gray-600 text-xs mt-0.5">
                                        📍 {d.toAddress}
                                      </div>
                                    )}
                                    <div className="text-gray-500 text-xs mt-0.5">
                                      {d.item} • {d.weight} kg • Ref: {d.ref}
                                    </div>
                                  </div>
                                  <div className="text-right">
                                    <div className="font-medium">
                                      {formatCurrency(d.rent)} rent
                                    </div>
                                    <div className="text-xs text-gray-500">
                                      {rentPayerLabel(d.rentPayer)}
                                    </div>
                                    <span
                                      className={`inline-flex items-center gap-1 mt-1 text-xs px-2 py-0.5 rounded-full ${
                                        status === "paid" ||
                                        status === "on_bill"
                                          ? "bg-green-100 text-green-800"
                                          : status === "pending"
                                            ? "bg-amber-100 text-amber-800"
                                            : "bg-gray-100 text-gray-700"
                                      }`}
                                    >
                                      {status === "paid" && (
                                        <CheckCircleIcon className="w-3 h-3" />
                                      )}
                                      {status === "pending" && (
                                        <ClockIcon className="w-3 h-3" />
                                      )}
                                      {label}
                                    </span>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default withConfirmDialog(VehicleTracking);
