import React, { useState } from 'react';
import { 
  PrinterIcon, 
  DocumentArrowDownIcon, 
  EyeIcon, 
  EllipsisVerticalIcon,
  CheckIcon,
  XMarkIcon
} from '@heroicons/react/24/outline';
import { printData, exportToCSV } from './ActionButtons';

const TableActions = ({ 
  selectedItems = [], 
  onBulkAction,
  onView,
  onPrint,
  onExport,
  availableActions = ['view', 'print', 'export'],
  showBulkActions = true,
  customActions = []
}) => {
  const [showActions, setShowActions] = useState(false);

  const handleBulkPrint = async () => {
    if (onPrint && typeof onPrint === 'function') {
      onPrint();
    } else if (selectedItems.length === 0) {
      alert('No items selected for printing');
      return;
    } else {
      try {
        const data = {
          title: 'Bulk Print Report',
          headers: Object.keys(selectedItems[0] || {}),
          rows: selectedItems,
          summary: {
            totalItems: selectedItems.length,
            totalAmount: selectedItems.reduce((sum, item) => sum + (parseFloat(item.amount || item.balance || 0)), 0)
          }
        };
        
        await printData(data);
      } catch (error) {
        console.error('Print error:', error);
        alert('Error printing data. Please try again.');
      }
    }
  };

  const handleBulkExport = () => {
    if (onExport && typeof onExport === 'function') {
      onExport();
    } else if (selectedItems.length === 0) {
      alert('No items selected for export');
      return;
    } else {
      try {
        const filename = `bulk_export_${new Date().toISOString().split('T')[0]}.csv`;
        exportToCSV(selectedItems, filename);
      } catch (error) {
        console.error('Export error:', error);
        alert('Error exporting data. Please try again.');
      }
    }
  };

  const handleBulkView = () => {
    if (selectedItems.length === 0) return;
    onView?.(selectedItems);
  };

  const defaultActions = [
    {
      id: 'view',
      label: 'View Details',
      icon: EyeIcon,
      action: handleBulkView,
      condition: availableActions.includes('view') && selectedItems.length > 0
    },
    {
      id: 'print',
      label: 'Print Selected',
      icon: PrinterIcon,
      action: handleBulkPrint,
      condition: availableActions.includes('print') && selectedItems.length > 0
    },
    {
      id: 'export',
      label: 'Export Selected',
      icon: DocumentArrowDownIcon,
      action: handleBulkExport,
      condition: availableActions.includes('export') && selectedItems.length > 0
    }
  ];

  const allActions = [...defaultActions, ...customActions].filter(action => action.condition);

  return (
    <div className="flex items-center justify-between bg-gray-50 px-4 py-3 border-b border-gray-200">
      <div className="flex items-center space-x-4">
        {showBulkActions && (
          <>
            <span className="text-sm text-gray-700">
              {selectedItems.length} item{selectedItems.length !== 1 ? 's' : ''} selected
            </span>
            
            {selectedItems.length > 0 && (
              <div className="flex items-center space-x-2">
                <button
                  onClick={() => setShowActions(!showActions)}
                  className="inline-flex items-center px-3 py-1.5 border border-gray-300 shadow-sm text-xs font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                >
                  <EllipsisVerticalIcon className="h-4 w-4 mr-1" />
                  Actions
                </button>

                {showActions && (
                  <div className="absolute z-10 mt-1 w-48 bg-white rounded-md shadow-lg border border-gray-200">
                    <div className="py-1">
                      {allActions.map((action) => (
                        <button
                          key={action.id}
                          onClick={() => {
                            action.action();
                            setShowActions(false);
                          }}
                          className="flex items-center w-full px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
                        >
                          <action.icon className="h-4 w-4 mr-3" />
                          {action.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>

      <div className="flex items-center space-x-2">
        {availableActions.includes('view') && (
          <button
            onClick={onView}
            className="inline-flex items-center px-3 py-1.5 border border-gray-300 shadow-sm text-xs font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
          >
            <EyeIcon className="h-4 w-4 mr-1" />
            View All
          </button>
        )}
        
        {availableActions.includes('print') && (
          <button
            onClick={onPrint}
            className="inline-flex items-center px-3 py-1.5 border border-gray-300 shadow-sm text-xs font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
          >
            <PrinterIcon className="h-4 w-4 mr-1" />
            Print All
          </button>
        )}
        
        {availableActions.includes('export') && (
          <button
            onClick={onExport}
            className="inline-flex items-center px-3 py-1.5 border border-gray-300 shadow-sm text-xs font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
          >
            <DocumentArrowDownIcon className="h-4 w-4 mr-1" />
            Export All
          </button>
        )}
      </div>
    </div>
  );
};

export default TableActions;
