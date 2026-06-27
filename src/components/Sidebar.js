import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { 
  HomeIcon, 
  UsersIcon, 
  CubeIcon, 
  TruckIcon,
  TagIcon,
  ShoppingCartIcon, 
  CurrencyDollarIcon, 
  DocumentTextIcon, 
  CogIcon,
  ChartBarIcon,
  BanknotesIcon,
  ArchiveBoxIcon
} from '@heroicons/react/24/outline';

const Sidebar = ({ open, setOpen }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const [companySettings, setCompanySettings] = useState({
    name: 'Scrap Manager',
    logo_path: null
  });

  useEffect(() => {
    loadCompanySettings();
    
    // Listen for company settings updates
    const handleCompanySettingsUpdate = () => {
      loadCompanySettings();
    };
    
    window.addEventListener('companySettingsUpdated', handleCompanySettingsUpdate);
    
    return () => {
      window.removeEventListener('companySettingsUpdated', handleCompanySettingsUpdate);
    };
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
      console.error('Error loading company settings:', error);
    }
  };
  
  const accountPaths = ['/accounts', '/accounts/banks', '/customers', '/suppliers', '/employees', '/bankAccounts'];

  const navigation = [
    { name: 'Dashboard', href: '/', icon: HomeIcon },
    { name: 'Accounts', href: '/accounts', icon: UsersIcon, activeWhen: accountPaths },
    { name: 'Purchases', href: '/purchases', icon: ShoppingCartIcon },
    { name: 'Stock', href: '/stock', icon: ArchiveBoxIcon },
    { name: 'Items', href: '/items', icon: TagIcon },
    { name: 'Sales', href: '/sales', icon: CurrencyDollarIcon },
    { name: 'Direct Trade', href: '/direct-trade', icon: CubeIcon },
    { name: 'Vehicle Tracking', href: '/vehicle-tracking', icon: TruckIcon },
    { name: 'Transactions', href: '/transactions', icon: CurrencyDollarIcon },
    { name: 'Expenses', href: '/expenses', icon: DocumentTextIcon },
    { name: 'Ledger', href: '/ledger', icon: BanknotesIcon },
    { name: 'Cashbook', href: '/cashbook', icon: BanknotesIcon },
    { name: 'Reports', href: '/reports', icon: ChartBarIcon },
    { name: 'Settings', href: '/settings', icon: CogIcon },
  ];

  const handleNavigation = (href) => {
    navigate(href);
    setOpen(false);
  };

  const isActive = (item) => {
    const href = typeof item === 'string' ? item : item.href;
    const activeWhen = typeof item === 'object' && item.activeWhen;
    if (activeWhen && Array.isArray(activeWhen)) {
      return activeWhen.includes(location.pathname);
    }
    return location.pathname === href;
  };

  return (
    <>
      {/* Mobile backdrop */}
      {open && (
        <div 
          className="fixed inset-0 z-40 lg:hidden bg-gray-600 bg-opacity-75"
          onClick={() => setOpen(false)}
        />
      )}

      {/* Sidebar */}
      <div className={`
        fixed inset-y-0 left-0 z-50 w-72 bg-gradient-to-b from-gray-900 via-gray-800 to-gray-900 shadow-2xl transform transition-all duration-300 ease-in-out lg:translate-x-0 lg:static lg:inset-0 overflow-hidden flex flex-col h-full
        ${open ? 'translate-x-0' : '-translate-x-full'}
      `}>
        {/* Background Pattern */}
        <div className="absolute inset-0 opacity-5">
          <div className="absolute inset-0" style={{
            backgroundImage: `radial-gradient(circle at 25% 25%, rgba(59, 130, 246, 0.3) 0%, transparent 50%),
                             radial-gradient(circle at 75% 75%, rgba(147, 51, 234, 0.3) 0%, transparent 50%)`
          }}></div>
        </div>
        <div className="flex items-center justify-between h-20 px-6 border-b border-gray-700 bg-gradient-to-r from-blue-600 to-purple-600 flex-shrink-0 relative z-10">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center shadow-lg overflow-hidden">
              {companySettings.logo_path ? (
                <img 
                  src={companySettings.logo_path} 
                  alt="Company Logo" 
                  className="w-full h-full object-cover"
                />
              ) : (
                <CubeIcon className="w-6 h-6 text-blue-600" />
              )}
            </div>
            <div>
              <h2 className="text-xl font-bold text-white">{companySettings.name}</h2>
              <p className="text-xs text-blue-100">Business Dashboard</p>
            </div>
          </div>
          <button
            onClick={() => setOpen(false)}
            className="lg:hidden p-2 rounded-lg text-white hover:bg-white/20 transition-colors duration-200"
          >
            <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <nav 
          className="mt-8 px-4 flex-1 overflow-y-auto pb-6 scrollbar-thin scrollbar-thumb-gray-600 scrollbar-track-gray-800 min-h-0 z-50" 
          style={{
            scrollbarWidth: 'thin',
            scrollbarColor: '#4B5563 #1F2937',
            WebkitOverflowScrolling: 'touch',
            overflowX: 'hidden',
            maxHeight: 'calc(100vh - 8rem)'
          }}
          onMouseDown={(e) => {
            // Ensure the scrollbar is draggable
            if (e.target.classList.contains('scrollbar-thin')) {
              e.preventDefault();
            }
          }}
        >
          <div className="space-y-2">
            {/* Main Navigation */}
            <div className="space-y-2">
              {navigation.slice(0, 1).map((item) => (
                <button
                  key={item.name}
                  onClick={() => handleNavigation(item.href)}
                  className={`
                    group flex items-center w-full px-4 py-3 text-sm font-medium rounded-xl transition-all duration-300 ease-in-out transform hover:scale-105
                    ${isActive(item) 
                      ? 'bg-gradient-to-r from-blue-500 to-purple-600 text-white shadow-xl shadow-blue-500/25 border border-blue-400/30' 
                      : 'text-gray-300 hover:bg-gray-800/50 hover:text-white border border-transparent hover:border-gray-600/50'
                    }
                  `}
                >
                  <div className={`
                    mr-3 p-2 rounded-lg transition-all duration-300
                    ${isActive(item) 
                      ? 'bg-white/20 text-white' 
                      : 'bg-gray-700/50 text-gray-400 group-hover:bg-gray-600/50 group-hover:text-white'
                    }
                  `}>
                    <item.icon className="h-5 w-5 flex-shrink-0" />
                  </div>
                  <span className="font-medium">{item.name}</span>
                  {isActive(item) && (
                    <div className="ml-auto w-2 h-2 bg-white rounded-full animate-pulse"></div>
                  )}
                </button>
              ))}
            </div>

            {/* Divider */}
            <div className="my-4 px-4">
              <div className="h-px bg-gradient-to-r from-transparent via-gray-600 to-transparent"></div>
            </div>

            {/* Accounts */}
            <div className="space-y-2">
              <div className="px-4 mb-2">
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Accounts</p>
              </div>
              {navigation.slice(1, 2).map((item) => (
                <button
                  key={item.name}
                  onClick={() => handleNavigation(item.href)}
                  className={`
                    group flex flex-col w-full px-4 py-3 text-sm font-medium rounded-xl transition-all duration-300 ease-in-out transform hover:scale-105
                    ${isActive(item) 
                      ? 'bg-gradient-to-r from-blue-500 to-purple-600 text-white shadow-xl shadow-blue-500/25 border border-blue-400/30' 
                      : 'text-gray-300 hover:bg-gray-800/50 hover:text-white border border-transparent hover:border-gray-600/50'
                    }
                  `}
                >
                  <div className="flex items-center">
                    <div className={`
                      mr-3 p-2 rounded-lg transition-all duration-300
                      ${isActive(item) 
                        ? 'bg-white/20 text-white' 
                        : 'bg-gray-700/50 text-gray-400 group-hover:bg-gray-600/50 group-hover:text-white'
                      }
                    `}>
                      <item.icon className="h-5 w-5 flex-shrink-0" />
                    </div>
                    <span className="font-medium">{item.name}</span>
                    {isActive(item) && (
                      <div className="ml-auto w-2 h-2 bg-white rounded-full animate-pulse"></div>
                    )}
                  </div>
                  {item.description && (
                    <div className="ml-11 text-xs opacity-75 mt-1">
                      {item.description}
                    </div>
                  )}
                </button>
              ))}
            </div>

            {/* Divider */}
            <div className="my-4 px-4">
              <div className="h-px bg-gradient-to-r from-transparent via-gray-600 to-transparent"></div>
            </div>

            {/* Trading */}
            <div className="space-y-2">
              <div className="px-4 mb-2">
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Trading</p>
              </div>
              {navigation.slice(2, 8).map((item) => (
                <button
                  key={item.name}
                  onClick={() => handleNavigation(item.href)}
                  className={`
                    group flex items-center w-full px-4 py-3 text-sm font-medium rounded-xl transition-all duration-300 ease-in-out transform hover:scale-105
                    ${isActive(item) 
                      ? 'bg-gradient-to-r from-blue-500 to-purple-600 text-white shadow-xl shadow-blue-500/25 border border-blue-400/30' 
                      : 'text-gray-300 hover:bg-gray-800/50 hover:text-white border border-transparent hover:border-gray-600/50'
                    }
                  `}
                >
                  <div className={`
                    mr-3 p-2 rounded-lg transition-all duration-300
                    ${isActive(item) 
                      ? 'bg-white/20 text-white' 
                      : 'bg-gray-700/50 text-gray-400 group-hover:bg-gray-600/50 group-hover:text-white'
                    }
                  `}>
                    <item.icon className="h-5 w-5 flex-shrink-0" />
                  </div>
                  <span className="font-medium">{item.name}</span>
                  {isActive(item) && (
                    <div className="ml-auto w-2 h-2 bg-white rounded-full animate-pulse"></div>
                  )}
                </button>
              ))}
            </div>

            {/* Divider */}
            <div className="my-4 px-4">
              <div className="h-px bg-gradient-to-r from-transparent via-gray-600 to-transparent"></div>
            </div>

            {/* Financial */}
            <div className="space-y-2">
              <div className="px-4 mb-2">
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Financial</p>
              </div>
              {navigation.slice(8, 12).map((item) => (
                <button
                  key={item.name}
                  onClick={() => handleNavigation(item.href)}
                  className={`
                    group flex items-center w-full px-4 py-3 text-sm font-medium rounded-xl transition-all duration-300 ease-in-out transform hover:scale-105
                    ${isActive(item) 
                      ? 'bg-gradient-to-r from-blue-500 to-purple-600 text-white shadow-xl shadow-blue-500/25 border border-blue-400/30' 
                      : 'text-gray-300 hover:bg-gray-800/50 hover:text-white border border-transparent hover:border-gray-600/50'
                    }
                  `}
                >
                  <div className={`
                    mr-3 p-2 rounded-lg transition-all duration-300
                    ${isActive(item) 
                      ? 'bg-white/20 text-white' 
                      : 'bg-gray-700/50 text-gray-400 group-hover:bg-gray-600/50 group-hover:text-white'
                    }
                  `}>
                    <item.icon className="h-5 w-5 flex-shrink-0" />
                  </div>
                  <span className="font-medium">{item.name}</span>
                  {isActive(item) && (
                    <div className="ml-auto w-2 h-2 bg-white rounded-full animate-pulse"></div>
                  )}
                </button>
              ))}
            </div>

            {/* Divider */}
            <div className="my-4 px-4">
              <div className="h-px bg-gradient-to-r from-transparent via-gray-600 to-transparent"></div>
            </div>

            {/* System */}
            <div className="space-y-2">
              <div className="px-4 mb-2">
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">System</p>
              </div>
              {navigation.slice(12).map((item) => (
                <button
                  key={item.name}
                  onClick={() => handleNavigation(item.href)}
                  className={`
                    group flex items-center w-full px-4 py-3 text-sm font-medium rounded-xl transition-all duration-300 ease-in-out transform hover:scale-105
                    ${isActive(item) 
                      ? 'bg-gradient-to-r from-blue-500 to-purple-600 text-white shadow-xl shadow-blue-500/25 border border-blue-400/30' 
                      : 'text-gray-300 hover:bg-gray-800/50 hover:text-white border border-transparent hover:border-gray-600/50'
                    }
                  `}
                >
                  <div className={`
                    mr-3 p-2 rounded-lg transition-all duration-300
                    ${isActive(item) 
                      ? 'bg-white/20 text-white' 
                      : 'bg-gray-700/50 text-gray-400 group-hover:bg-gray-600/50 group-hover:text-white'
                    }
                  `}>
                    <item.icon className="h-5 w-5 flex-shrink-0" />
                  </div>
                  <span className="font-medium">{item.name}</span>
                  {isActive(item) && (
                    <div className="ml-auto w-2 h-2 bg-white rounded-full animate-pulse"></div>
                  )}
                </button>
              ))}
            </div>
          </div>
        </nav>

        {/* Footer */}
        <div className="mt-auto p-6 border-t border-gray-700 bg-gray-800/50 backdrop-blur-sm flex items-center justify-center relative z-10">
          <div className="flex flex-row justify-center items-center gap-3">
            <div className="w-8 h-8 bg-gradient-to-r from-blue-500 to-purple-600 rounded-lg mx-auto mb-2 flex items-center justify-center">
              <span className="text-xs font-bold text-white">
                {companySettings.name.split(' ').map(word => word[0]).join('').toUpperCase().slice(0, 2)}
              </span>
            </div>
            <div>
              <p className="text-xs text-gray-400 font-medium">{companySettings.name}</p>
              <p className="text-xs text-gray-500">Version 1.0.0</p>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default Sidebar;
