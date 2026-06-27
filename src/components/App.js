import React, { useState, useEffect } from "react";
import {
  Routes,
  Route,
  Navigate,
  useLocation,
  useNavigate,
} from "react-router-dom";
import Sidebar from "./Sidebar";
import Dashboard from "../pages/Dashboard";
import Purchases from "../pages/Purchases";
import Stock from "../pages/Stock";
import Sales from "../pages/Sales";
import DirectTrade from "../pages/DirectTrade";
import VehicleTracking from "../pages/VehicleTracking";
import Items from "../pages/Items";
import Expenses from "../pages/Expenses";
import Ledger from "../pages/Ledger";
import Cashbook from "../pages/Cashbook";
import Reports from "../pages/Reports";
import Settings from "../pages/Settings";
import { SettingsIcon } from "lucide-react";

// Unified comprehensive modules
import Accounts from "../pages/Accounts";
import TransactionCenter from "../pages/TransactionCenter";

const App = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [companySettings, setCompanySettings] = useState({
    name: "Scrap Manager",
  });
  const location = useLocation();
  const navigate = useNavigate();

  // Close sidebar on route change
  useEffect(() => {
    setSidebarOpen(false);
  }, [location]);

  // Load company settings
  useEffect(() => {
    loadCompanySettings();

    // Listen for company settings updates
    const handleCompanySettingsUpdate = () => {
      loadCompanySettings();
    };

    window.addEventListener(
      "companySettingsUpdated",
      handleCompanySettingsUpdate,
    );

    return () => {
      window.removeEventListener(
        "companySettingsUpdated",
        handleCompanySettingsUpdate,
      );
    };
  }, []);

  const loadCompanySettings = async () => {
    try {
      if (window.electronAPI) {
        const settings = await window.electronAPI.storageGetCompanySettings();
        if (settings) {
          setCompanySettings(settings);
          // Update document title
          document.title = settings.name || "Scrap Manager";
        }
      }
    } catch (error) {
      console.error("Error loading company settings:", error);
    }
  };

  return (
    <div className="flex h-screen bg-gray-50">
      {/* Sidebar */}
      <Sidebar open={sidebarOpen} setOpen={setSidebarOpen} />

      {/* Main content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Top bar */}
        <header className="bg-white shadow-sm border-b border-gray-200 px-4 py-3">
          <div className="flex items-center justify-between">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-md text-gray-600 hover:text-gray-900 hover:bg-gray-100"
            >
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
                  d="M4 6h16M4 12h16M4 18h16"
                />
              </svg>
            </button>

            <div className="flex items-center space-x-4">
              <h1 className="text-lg font-semibold text-gray-900">
                {companySettings.name}
              </h1>
            </div>

            <div className="flex items-center space-x-3">
              <button
                type="button"
                onClick={() => navigate("/settings")}
                className="p-2 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-md"
                title="Settings"
              >
                <SettingsIcon />
              </button>
            </div>
          </div>
        </header>

        {/* Page content - reduced top padding so forms and POS start at intended position */}
        <main className="flex-1 overflow-y-auto p-4 pt-4">
          <Routes>
            <Route path="/" element={<Dashboard />} />

            {/* Unified Accounts Module - contains Customers, Suppliers, Employees, Bank Accounts */}
            <Route path="/accounts" element={<Accounts />} />
            <Route path="/accounts/banks" element={<Accounts />} />
            <Route path="/customers" element={<Accounts />} />
            <Route path="/suppliers" element={<Accounts />} />
            <Route path="/employees" element={<Accounts />} />
            <Route path="/bankAccounts" element={<Accounts />} />
            {/* Redirect old vehicle URLs to Vehicle Tracking */}
            <Route
              path="/vehicles"
              element={<Navigate to="/vehicle-tracking" replace />}
            />
            <Route
              path="/accounts/vehicles"
              element={<Navigate to="/vehicle-tracking" replace />}
            />

            {/* Transaction Center - unified transactions module */}
            <Route path="/transactions" element={<TransactionCenter />} />
            <Route path="/transaction-center" element={<TransactionCenter />} />

            <Route path="/purchases" element={<Purchases />} />
            <Route path="/stock" element={<Stock />} />
            <Route path="/items" element={<Items />} />
            <Route path="/sales" element={<Sales />} />
            <Route path="/direct-trade" element={<DirectTrade />} />
            <Route path="/vehicle-tracking" element={<VehicleTracking />} />
            <Route path="/expenses" element={<Expenses />} />
            <Route path="/ledger" element={<Ledger />} />
            <Route path="/cashbook" element={<Cashbook />} />
            <Route path="/reports" element={<Reports />} />
            <Route path="/settings" element={<Settings />} />

            <Route
              path="*"
              element={
                <div className="text-red-500">
                  Route not found: {location.pathname}
                </div>
              }
            />
          </Routes>
        </main>
      </div>
    </div>
  );
};

export default App;
