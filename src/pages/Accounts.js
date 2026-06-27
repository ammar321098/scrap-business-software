import React, { useState, useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { BuildingOfficeIcon, UserGroupIcon } from "@heroicons/react/24/outline";

// Import the individual account components
import Customers from "./Accounts/Customers";
import Suppliers from "./Accounts/Suppliers";
import Employees from "./Accounts/Employees";
import Banks from "./Accounts/Banks";

const pathByTab = {
  customers: "/customers",
  suppliers: "/suppliers",
  employees: "/employees",
  bankAccounts: "/bankAccounts",
};

const Accounts = () => {
  const location = useLocation();
  const navigate = useNavigate();

  // Set active tab based on current URL
  const getTabFromPath = (pathname) => {
    switch (pathname) {
      case "/customers":
        return "customers";
      case "/suppliers":
        return "suppliers";
      case "/employees":
        return "employees";
      case "/bankAccounts":
      case "/accounts/banks":
        return "bankAccounts";
      case "/accounts":
      default:
        return "customers";
    }
  };

  const [activeTab, setActiveTab] = useState(getTabFromPath(location.pathname));

  const tabs = [
    { id: "customers", name: "Customers", icon: UserGroupIcon, color: "blue" },
    {
      id: "suppliers",
      name: "Suppliers",
      icon: BuildingOfficeIcon,
      color: "green",
    },
    {
      id: "employees",
      name: "Employees",
      icon: UserGroupIcon,
      color: "purple",
    },
    {
      id: "bankAccounts",
      name: "Bank Accounts",
      icon: BuildingOfficeIcon,
      color: "indigo",
    },
  ];

  // Update active tab when URL changes
  useEffect(() => {
    setActiveTab(getTabFromPath(location.pathname));
  }, [location.pathname]);

  // Render the appropriate component based on active tab
  const renderActiveComponent = () => {
    switch (activeTab) {
      case "customers":
        return <Customers />;
      case "suppliers":
        return <Suppliers />;
      case "employees":
        return <Employees />;
      case "bankAccounts":
        return <Banks />;
      default:
        return <Customers />;
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">
            Account Management
          </h1>
          <p className="text-gray-600">
            Manage all your business accounts in one place
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="border-b border-gray-200">
        <nav className="-mb-px flex space-x-8">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => {
                setActiveTab(tab.id);
                if (pathByTab[tab.id]) navigate(pathByTab[tab.id]);
              }}
              className={`
                flex items-center space-x-2 py-2 px-1 border-b-2 font-medium text-sm
                ${
                  activeTab === tab.id
                    ? `border-${tab.color}-500 text-${tab.color}-600`
                    : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
                }
              `}
            >
              <tab.icon className="w-5 h-5" />
              <span>{tab.name}</span>
            </button>
          ))}
        </nav>
      </div>

      {/* Render the active component */}
      {renderActiveComponent()}
    </div>
  );
};

export default Accounts;
