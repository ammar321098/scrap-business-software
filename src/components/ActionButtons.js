import React, { useState } from 'react';
import { PrinterIcon, ArrowDownTrayIcon, ArrowPathIcon } from '@heroicons/react/24/outline';

// Print Button Component
export const PrintButton = ({ 
  onClick, 
  disabled = false, 
  variant = 'primary', 
  size = 'md',
  label = 'Print',
  showIcon = true,
  className = '',
  data = null,
  title = 'Print'
}) => {
  const handleClick = () => {
    if (onClick && typeof onClick === 'function') {
      onClick(data);
    } else {
      // Default print behavior
      window.print();
    }
  };

  const getVariantClasses = () => {
    switch (variant) {
      case 'primary':
        return 'bg-blue-600 text-white hover:bg-blue-700';
      case 'secondary':
        return 'bg-gray-600 text-white hover:bg-gray-700';
      case 'success':
        return 'bg-green-600 text-white hover:bg-green-700';
      case 'outline':
        return 'border border-gray-300 text-gray-700 hover:bg-gray-50';
      default:
        return 'bg-blue-600 text-white hover:bg-blue-700';
    }
  };

  const getSizeClasses = () => {
    switch (size) {
      case 'sm':
        return 'px-2 py-1 text-xs';
      case 'md':
        return 'px-3 py-2 text-sm';
      case 'lg':
        return 'px-4 py-3 text-base';
      default:
        return 'px-3 py-2 text-sm';
    }
  };

  return (
    <button
      onClick={handleClick}
      disabled={disabled}
      title={title}
      className={`
        ${getVariantClasses()}
        ${getSizeClasses()}
        rounded-md font-medium transition-colors duration-200
        flex items-center space-x-2
        disabled:opacity-50 disabled:cursor-not-allowed
        ${className}
      `}
    >
      {showIcon && <PrinterIcon className="w-4 h-4" />}
      <span>{label}</span>
    </button>
  );
};

// Export Button Component
export const ExportButton = ({ 
  onClick, 
  disabled = false, 
  variant = 'primary', 
  size = 'md',
  label = 'Export',
  showIcon = true,
  className = '',
  data = null,
  title = 'Export to CSV',
  format = 'csv' // csv, excel, pdf
}) => {
  const handleClick = () => {
    if (onClick && typeof onClick === 'function') {
      onClick(data);
    } else {
      // Default export behavior
      }
  };

  const getVariantClasses = () => {
    switch (variant) {
      case 'primary':
        return 'bg-green-600 text-white hover:bg-green-700';
      case 'secondary':
        return 'bg-gray-600 text-white hover:bg-gray-700';
      case 'success':
        return 'bg-green-600 text-white hover:bg-green-700';
      case 'outline':
        return 'border border-gray-300 text-gray-700 hover:bg-gray-50';
      default:
        return 'bg-green-600 text-white hover:bg-green-700';
    }
  };

  const getSizeClasses = () => {
    switch (size) {
      case 'sm':
        return 'px-2 py-1 text-xs';
      case 'md':
        return 'px-3 py-2 text-sm';
      case 'lg':
        return 'px-4 py-3 text-base';
      default:
        return 'px-3 py-2 text-sm';
    }
  };

  const getIcon = () => {
    switch (format) {
      case 'excel':
        return '📊';
      case 'pdf':
        return '📄';
      default:
        return <ArrowDownTrayIcon className="w-4 h-4" />;
    }
  };

  return (
    <button
      onClick={handleClick}
      disabled={disabled}
      title={title}
      className={`
        ${getVariantClasses()}
        ${getSizeClasses()}
        rounded-md font-medium transition-colors duration-200
        flex items-center space-x-2
        disabled:opacity-50 disabled:cursor-not-allowed
        ${className}
      `}
    >
      {showIcon && (typeof getIcon() === 'string' ? <span>{getIcon()}</span> : getIcon())}
      <span>{label}</span>
    </button>
  );
};

// Replace Button Component
export const ReplaceButton = ({ 
  onClick, 
  disabled = false, 
  variant = 'primary', 
  size = 'md',
  label = 'Replace',
  showIcon = true,
  className = '',
  data = null,
  title = 'Replace Item'
}) => {
  const handleClick = () => {
    if (onClick && typeof onClick === 'function') {
      onClick(data);
    } else {
      }
  };

  const getVariantClasses = () => {
    switch (variant) {
      case 'primary':
        return 'bg-orange-600 text-white hover:bg-orange-700';
      case 'secondary':
        return 'bg-gray-600 text-white hover:bg-gray-700';
      case 'warning':
        return 'bg-yellow-600 text-white hover:bg-yellow-700';
      case 'outline':
        return 'border border-gray-300 text-gray-700 hover:bg-gray-50';
      default:
        return 'bg-orange-600 text-white hover:bg-orange-700';
    }
  };

  const getSizeClasses = () => {
    switch (size) {
      case 'sm':
        return 'px-2 py-1 text-xs';
      case 'md':
        return 'px-3 py-2 text-sm';
      case 'lg':
        return 'px-4 py-3 text-base';
      default:
        return 'px-3 py-2 text-sm';
    }
  };

  return (
    <button
      onClick={handleClick}
      disabled={disabled}
      title={title}
      className={`
        ${getVariantClasses()}
        ${getSizeClasses()}
        rounded-md font-medium transition-colors duration-200
        flex items-center space-x-2
        disabled:opacity-50 disabled:cursor-not-allowed
        ${className}
      `}
    >
      {showIcon && <ArrowPathIcon className="w-4 h-4" />}
      <span>{label}</span>
    </button>
  );
};

// Combined Action Buttons Group Component
export const ActionButtonGroup = ({ 
  buttons = [],
  className = '',
  spacing = 'space-x-2'
}) => {
  return (
    <div className={`flex items-center ${spacing} ${className}`}>
      {buttons.map((button, index) => {
        const { type, ...props } = button;
        
        switch (type) {
          case 'print':
            return <PrintButton key={index} {...props} />;
          case 'export':
            return <ExportButton key={index} {...props} />;
          case 'replace':
            return <ReplaceButton key={index} {...props} />;
          default:
            return null;
        }
      })}
    </div>
  );
};

// Utility functions for common export operations
export const exportToCSV = (data, filename, headers = null) => {
  if (!data || data.length === 0) {
    alert('No data to export');
    return;
  }

  let csvContent = '';
  
  if (headers) {
    csvContent += headers.join(',') + '\n';
  } else if (data.length > 0) {
    // Use first object's keys as headers
    csvContent += Object.keys(data[0]).join(',') + '\n';
  }

  data.forEach(row => {
    const values = Object.values(row).map(value => {
      // Escape commas and quotes in values
      const stringValue = String(value || '');
      if (stringValue.includes(',') || stringValue.includes('"')) {
        return `"${stringValue.replace(/"/g, '""')}"`;
      }
      return stringValue;
    });
    csvContent += values.join(',') + '\n';
  });

  // Create and download file
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
  link.setAttribute('href', url);
  link.setAttribute('download', `${filename}.csv`);
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};

// Helper function to generate HTML table from data array
const generateTableHtml = (data) => {
  if (!Array.isArray(data) || data.length === 0) {
    return '<p>No data available</p>';
  }
  
  // Get headers from the first object's keys
  const headers = Object.keys(data[0]);
  
  let html = '<table>';
  
  // Generate table header
  html += '<thead><tr>';
  headers.forEach(header => {
    html += `<th>${header}</th>`;
  });
  html += '</tr></thead>';
  
  // Generate table body
  html += '<tbody>';
  data.forEach(row => {
    html += '<tr>';
    headers.forEach(header => {
      html += `<td>${row[header] || ''}</td>`;
    });
    html += '</tr>';
  });
  html += '</tbody>';
  
  html += '</table>';
  
  return html;
};

// Helper function to generate summary HTML
const generateSummaryHtml = (data) => {
  if (!Array.isArray(data) || data.length === 0) {
    return '';
  }
  
  let html = '<div style="margin-top: 30px; padding: 15px; background-color: #f8f9fa; border-radius: 5px;">';
  html += '<h3 style="margin-top: 0; color: #333;">Summary</h3>';
  html += `<p><strong>Total Records:</strong> ${data.length}</p>`;
  
  // Try to find and sum monetary fields
  const monetaryFields = ['Amount', 'Balance', 'Salary', 'Current Balance', 'Opening Balance', 'Vehicle Rent'];
  const foundMonetaryFields = [];
  
  monetaryFields.forEach(field => {
    const sampleValue = data[0][field];
    if (sampleValue && typeof sampleValue === 'string' && (sampleValue.includes('$') || sampleValue.includes('₹') || sampleValue.includes('€'))) {
      foundMonetaryFields.push(field);
    }
  });
  
  foundMonetaryFields.forEach(field => {
    let total = 0;
    data.forEach(row => {
      const value = row[field];
      if (value) {
        // Extract numeric value from currency string
        const numericValue = parseFloat(value.replace(/[^0-9.-]+/g, ''));
        if (!isNaN(numericValue)) {
          total += numericValue;
        }
      }
    });
    
    if (total !== 0) {
      const currencySymbol = data[0][field].match(/[$₹€]/)?.[0] || '';
      html += `<p><strong>Total ${field}:</strong> ${currencySymbol}${total.toLocaleString()}</p>`;
    }
  });
  
  html += '</div>';
  return html;
};

export const printData = async (title, data, companyInfo = null) => {
  const printWindow = window.open('', '_blank');
  
  // Try to get company settings if not provided
  let companyDetails = companyInfo;
  if (!companyDetails && window.electronAPI && window.electronAPI.storageGetCompanySettings) {
    try {
      const settings = await window.electronAPI.storageGetCompanySettings();
      if (settings) {
        companyDetails = {
          name: settings.name || 'Company Name',
          address: settings.address || '',
          phone: settings.phone || '',
          email: settings.email || '',
          logo_path: settings.logo_path || null
        };
      }
    } catch (error) {
      console.error('Error loading company settings:', error);
    }
  }
  
  // Build company header HTML
  const companyHeaderHtml = companyDetails ? `
    <div class="company-header">
      ${companyDetails.logo_path ? `<img src="${companyDetails.logo_path}" alt="Company Logo" class="company-logo" />` : ''}
      <div class="company-details">
        <div class="company-name">${companyDetails.name}</div>
        ${companyDetails.address ? `<div class="company-address">${companyDetails.address}</div>` : ''}
        ${companyDetails.phone ? `<div class="company-contact">Phone: ${companyDetails.phone}</div>` : ''}
        ${companyDetails.email ? `<div class="company-contact">Email: ${companyDetails.email}</div>` : ''}
      </div>
    </div>
  ` : '';
  
  // Check if data is a complete HTML document (starts with <div or contains complete structure)
  const isCompleteHtml = typeof data === 'string' && (data.trim().startsWith('<div') || data.includes('<!DOCTYPE'));
  
  let html = `
    <!DOCTYPE html>
    <html>
    <head>
      <title>${title}</title>
      <style>
        body { font-family: Arial, sans-serif; margin: 0; padding: 0; }
        .header { text-align: center; margin-bottom: 30px; border-bottom: 2px solid #333; padding-bottom: 15px; }
        .company-header { display: flex; align-items: center; justify-content: center; margin-bottom: 20px; }
        .company-logo { max-height: 60px; max-width: 150px; margin-right: 20px; }
        .company-details { text-align: left; }
        .company-name { font-size: 20px; font-weight: bold; margin-bottom: 5px; }
        .company-address { font-size: 12px; color: #666; margin-bottom: 3px; }
        .company-contact { font-size: 12px; color: #666; margin-bottom: 3px; }
        .title { font-size: 24px; font-weight: bold; margin-bottom: 5px; }
        .subtitle { font-size: 16px; color: #666; }
        .date { font-size: 12px; color: #888; margin-top: 10px; }
        table { width: 100%; border-collapse: collapse; margin-top: 20px; }
        th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
        th { background-color: #f2f2f2; font-weight: bold; }
        .no-print { display: none; }
        @media print {
          body { margin: 0; padding: 0; }
          .no-print { display: none !important; }
          .company-header { page-break-inside: avoid; }
          @page { margin: 0.5cm; }
        }
      </style>
    </head>
    <body>
      ${isCompleteHtml ? '' : `
        <div class="header">
          ${companyHeaderHtml}
          <div class="title">${title}</div>
          <div class="subtitle">Generated Report</div>
          <div class="date">Date: ${new Date().toLocaleDateString()}</div>
        </div>
      `}
      
      <div class="content">
        ${typeof data === 'string' ? data : (Array.isArray(data) && data.length > 0 ? generateTableHtml(data) : 'No data available')}
        ${Array.isArray(data) && data.length > 0 ? generateSummaryHtml(data) : ''}
      </div>
      
      ${isCompleteHtml ? '' : `
        <div class="no-print" style="margin-top: 30px; text-align: center;">
          <button onclick="window.print()" style="padding: 10px 20px; font-size: 16px; background: #007bff; color: white; border: none; border-radius: 5px; cursor: pointer;">Print</button>
          <button onclick="window.close()" style="padding: 10px 20px; font-size: 16px; background: #6c757d; color: white; border: none; border-radius: 5px; cursor: pointer; margin-left: 10px;">Close</button>
        </div>
      `}
      
      <script>
        // Automatically trigger print dialog when page loads
        window.onload = function() {
          setTimeout(function() {
            window.print();
          }, 250);
        };
        
        // Close window after printing (if user doesn't cancel)
        window.onafterprint = function() {
          // Uncomment the line below if you want to auto-close after printing
          // window.close();
        };
      </script>
    </body>
    </html>
  `;
  
  printWindow.document.write(html);
  printWindow.document.close();
};

export default {
  PrintButton,
  ExportButton,
  ReplaceButton,
  ActionButtonGroup,
  exportToCSV,
  printData
};
