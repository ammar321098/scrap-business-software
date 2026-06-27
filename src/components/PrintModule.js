import React from 'react';

const PrintModule = ({ 
  title, 
  subtitle, 
  children, 
  companyInfo = null,
  showDate = true,
  showPageNumbers = true,
  orientation = 'portrait', // 'portrait' or 'landscape'
  customStyles = {}
}) => {
  const [companySettings, setCompanySettings] = React.useState(null);

  // Load company settings on mount
  React.useEffect(() => {
    const loadCompanySettings = async () => {
      if (window.electronAPI && window.electronAPI.storageGetCompanySettings) {
        try {
          const settings = await window.electronAPI.storageGetCompanySettings();
          setCompanySettings(settings);
        } catch (error) {
          console.error('Error loading company settings:', error);
        }
      }
    };
    loadCompanySettings();
  }, []);
  // Add print styles when component mounts
  React.useEffect(() => {
    const style = document.createElement('style');
    style.textContent = `
      @media print {
        body * {
          visibility: hidden;
        }
        .print-content, .print-content * {
          visibility: visible;
        }
        .print-content {
          position: absolute;
          left: 0;
          top: 0;
          width: 100%;
          height: 100%;
          background: white;
          padding: 0;
          margin: 0;
          font-size: 12px;
          line-height: 1.4;
        }
        .print-header {
          text-align: center;
          margin-bottom: 20px;
          padding-bottom: 15px;
          border-bottom: 2px solid #333;
        }
        .print-title {
          font-size: 24px;
          font-weight: bold;
          margin-bottom: 5px;
          color: #000;
        }
        .print-subtitle {
          font-size: 16px;
          color: #666;
          margin-bottom: 10px;
        }
        .print-company-info {
          font-size: 12px;
          color: #555;
          margin-bottom: 15px;
        }
        .print-date {
          font-size: 11px;
          color: #777;
          text-align: right;
          margin-bottom: 20px;
        }
        .print-content {
          page-break-inside: avoid;
        }
        .print-table {
          width: 100%;
          border-collapse: collapse;
          margin-bottom: 20px;
        }
        .print-table th,
        .print-table td {
          border: 1px solid #ddd;
          padding: 8px;
          text-align: left;
          font-size: 11px;
        }
        .print-table th {
          background-color: #f8f9fa;
          font-weight: bold;
        }
        .print-footer {
          margin-top: 30px;
          padding-top: 15px;
          border-top: 1px solid #ddd;
          font-size: 10px;
          color: #666;
          text-align: center;
        }
        .no-print {
          display: none !important;
        }
        @page {
          size: A4 ${orientation};
          margin: 15mm;
        }
      }
    `;
    document.head.appendChild(style);
    
    return () => {
      document.head.removeChild(style);
    };
  }, [orientation]);

  const handlePrint = () => {
    // Hide all non-print elements
    const allElements = document.querySelectorAll('body > *:not(.print-content)');
    allElements.forEach(el => {
      if (!el.classList.contains('print-content')) {
        el.style.visibility = 'hidden';
      }
    });

    // Print the page
    window.print();

    // Restore visibility after printing
    setTimeout(() => {
      allElements.forEach(el => {
        el.style.visibility = 'visible';
      });
    }, 100);
  };

  const defaultCompanyInfo = {
    name: 'Scrap Management System',
    address: 'Your Company Address',
    phone: '+92 300 1234567',
    email: 'info@company.com'
  };

  // Use companySettings if available, otherwise fall back to companyInfo prop or default
  const company = companySettings || companyInfo || defaultCompanyInfo;

  return (
    <div className="print-module">
      {/* Print Button */}
      <div className="no-print mb-4">
        <button
          onClick={handlePrint}
          className="inline-flex items-center px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
        >
          <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
          </svg>
          Print {title}
        </button>
      </div>

      {/* Print Content */}
      <div className="print-content bg-white p-8 shadow-lg border rounded-lg" style={customStyles}>
        {/* Header */}
        <div className="print-header">
          <div className="print-title">{title}</div>
          {subtitle && <div className="print-subtitle">{subtitle}</div>}
          
          <div className="print-company-info">
            {company.logo_path && (
              <img 
                src={company.logo_path} 
                alt="Company Logo" 
                className="print-company-logo mb-3"
                style={{ maxHeight: '60px', maxWidth: '150px' }}
              />
            )}
            <div className="font-semibold text-lg">{company.name}</div>
            {company.address && <div>{company.address}</div>}
            {company.phone && <div>Phone: {company.phone}</div>}
            {company.email && <div>Email: {company.email}</div>}
          </div>
          
          {showDate && (
            <div className="print-date">
              Generated on: {new Date().toLocaleDateString('en-US', {
                year: 'numeric',
                month: 'long',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
              })}
            </div>
          )}
        </div>

        {/* Main Content */}
        <div className="print-body">
          {children}
        </div>

        {/* Footer */}
        {showPageNumbers && (
          <div className="print-footer">
            <div>Page 1 of 1</div>
            <div>This document was generated automatically by {company.name}</div>
          </div>
        )}
      </div>
    </div>
  );
};

// Helper component for tables
export const PrintTable = ({ headers, data, className = '' }) => {
  return (
    <table className={`print-table ${className}`}>
      <thead>
        <tr>
          {headers.map((header, index) => (
            <th key={index} className="font-semibold">
              {header}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {data.map((row, rowIndex) => (
          <tr key={rowIndex}>
            {row.map((cell, cellIndex) => (
              <td key={cellIndex}>
                {cell}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
};

// Helper component for summary information
export const PrintSummary = ({ items, className = '' }) => {
  return (
    <div className={`print-summary ${className}`}>
      {items.map((item, index) => (
        <div key={index} className="flex justify-between mb-2">
          <span className="font-medium">{item.label}:</span>
          <span>{item.value}</span>
        </div>
      ))}
    </div>
  );
};

// Helper component for section headers
export const PrintSection = ({ title, children, className = '' }) => {
  return (
    <div className={`print-section ${className}`}>
      <h3 className="text-lg font-semibold mb-3 border-b border-gray-300 pb-2">
        {title}
      </h3>
      {children}
    </div>
  );
};

export default PrintModule;
