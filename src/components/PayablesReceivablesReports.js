import React, { useState, useEffect } from 'react';
import { formatCurrency } from '../utils/currency';
import {
  ChartBarIcon,
  DocumentTextIcon,
  PrinterIcon,
  CalendarIcon,
  CurrencyDollarIcon,
  ExclamationTriangleIcon,
  CheckCircleIcon,
  ClockIcon
} from '@heroicons/react/24/outline';

const PayablesReceivablesReports = () => {
  const [loading, setLoading] = useState(true);
  const [reportData, setReportData] = useState({
    agingAnalysis: [],
    overdueItems: [],
    summary: {
      payables: { total: 0, count: 0, overdue: 0 },
      receivables: { total: 0, count: 0, overdue: 0 },
      overdue: { total: 0, count: 0 }
    }
  });
  const [selectedReport, setSelectedReport] = useState('summary');
  const [dateRange, setDateRange] = useState({
    start: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    end: new Date().toISOString().split('T')[0]
  });

  const reports = [
    { id: 'summary', name: 'Summary Report', icon: ChartBarIcon, description: 'Overview of payables and receivables' },
    { id: 'aging', name: 'Aging Analysis', icon: CalendarIcon, description: 'Outstanding amounts by age' },
    { id: 'overdue', name: 'Overdue Report', icon: ExclamationTriangleIcon, description: 'Overdue items requiring attention' },
    { id: 'payments', name: 'Payment History', icon: CurrencyDollarIcon, description: 'Payment transactions history' }
  ];

  useEffect(() => {
    loadReportData();
  }, [selectedReport, dateRange]);

  const loadReportData = async () => {
    try {
      setLoading(true);
      
      const [agingAnalysis, dashboardSummary] = await Promise.all([
        window.electronAPI?.getAgingAnalysis?.(),
        window.electronAPI?.getDashboardPayablesReceivables?.()
      ]);
      
      setReportData({
        agingAnalysis: agingAnalysis || [],
        overdueItems: [], // Will be populated from aging analysis
        summary: dashboardSummary || reportData.summary
      });
      
    } catch (error) {
      console.error('Error loading report data:', error);
    } finally {
      setLoading(false);
    }
  };

  const generateReport = () => {
    const reportContent = generateReportContent();
    const printWindow = window.open('', '_blank');
    printWindow.document.write(`
      <html>
        <head>
          <title>Payables & Receivables Report</title>
          <style>
            body { font-family: Arial, sans-serif; margin: 20px; }
            .header { text-align: center; margin-bottom: 30px; }
            .summary { display: flex; justify-content: space-around; margin: 20px 0; }
            .summary-item { text-align: center; padding: 15px; border: 1px solid #ddd; border-radius: 5px; }
            table { width: 100%; border-collapse: collapse; margin: 20px 0; }
            th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
            th { background-color: #f2f2f2; }
            .total { font-weight: bold; }
            .overdue { color: red; }
            .paid { color: green; }
            .partial { color: orange; }
          </style>
        </head>
        <body>
          ${reportContent}
        </body>
      </html>
    `);
    printWindow.document.close();
    printWindow.print();
  };

  const generateReportContent = () => {
    const { summary, agingAnalysis } = reportData;
    
    return `
      <div class="header">
        <h1>Payables & Receivables Report</h1>
        <p>Generated on: ${new Date().toLocaleDateString()}</p>
        <p>Date Range: ${dateRange.start} to ${dateRange.end}</p>
      </div>
      
      <div class="summary">
        <div class="summary-item">
          <h3>Total Payables</h3>
          <p>${formatCurrency(summary.payables.total)}</p>
          <p>${summary.payables.count} items</p>
        </div>
        <div class="summary-item">
          <h3>Total Receivables</h3>
          <p>${formatCurrency(summary.receivables.total)}</p>
          <p>${summary.receivables.count} items</p>
        </div>
        <div class="summary-item">
          <h3>Overdue Amount</h3>
          <p class="overdue">${formatCurrency(summary.overdue.total)}</p>
          <p>${summary.overdue.count} items</p>
        </div>
      </div>
      
      ${selectedReport === 'aging' ? generateAgingTable() : ''}
      ${selectedReport === 'overdue' ? generateOverdueTable() : ''}
    `;
  };

  const generateAgingTable = () => {
    const { agingAnalysis } = reportData;
    
    return `
      <h2>Aging Analysis</h2>
      <table>
        <thead>
          <tr>
            <th>Account</th>
            <th>0-30 Days</th>
            <th>31-60 Days</th>
            <th>61-90 Days</th>
            <th>Over 90 Days</th>
            <th>Total Outstanding</th>
          </tr>
        </thead>
        <tbody>
          ${agingAnalysis.map(item => `
            <tr>
              <td>${item.account_name}</td>
              <td>${formatCurrency(item.current_0_30)}</td>
              <td>${formatCurrency(item.days_31_60)}</td>
              <td>${formatCurrency(item.days_61_90)}</td>
              <td class="overdue">${formatCurrency(item.days_over_90)}</td>
              <td class="total">${formatCurrency(item.total_outstanding)}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `;
  };

  const generateOverdueTable = () => {
    const { agingAnalysis } = reportData;
    const overdueItems = agingAnalysis.filter(item => item.days_over_90 > 0);
    
    return `
      <h2>Overdue Items (90+ Days)</h2>
      <table>
        <thead>
          <tr>
            <th>Account</th>
            <th>Overdue Amount</th>
            <th>Total Outstanding</th>
            <th>Priority</th>
          </tr>
        </thead>
        <tbody>
          ${overdueItems.map(item => `
            <tr>
              <td>${item.account_name}</td>
              <td class="overdue">${formatCurrency(item.days_over_90)}</td>
              <td>${formatCurrency(item.total_outstanding)}</td>
              <td>High</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `;
  };

  const exportToCSV = () => {
    const { agingAnalysis } = reportData;
    const csvContent = generateCSVContent(agingAnalysis);
    
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `payables-receivables-report-${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
    window.URL.revokeObjectURL(url);
  };

  const generateCSVContent = (data) => {
    const headers = ['Account Name', 'Account Type', '0-30 Days', '31-60 Days', '61-90 Days', 'Over 90 Days', 'Total Outstanding'];
    const rows = data.map(item => [
      item.account_name,
      item.account_type,
      item.current_0_30,
      item.days_31_60,
      item.days_61_90,
      item.days_over_90,
      item.total_outstanding
    ]);
    
    return [headers, ...rows].map(row => row.join(',')).join('\n');
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading report data...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Payables & Receivables Reports</h1>
          <p className="text-gray-600">Comprehensive reporting and analytics for your financial obligations</p>
        </div>
        <div className="flex space-x-3">
          <button
            onClick={exportToCSV}
            className="flex items-center px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700"
          >
            <DocumentTextIcon className="w-5 h-5 mr-2" />
            Export CSV
          </button>
          <button
            onClick={generateReport}
            className="flex items-center px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
          >
            <PrinterIcon className="w-5 h-5 mr-2" />
            Print Report
          </button>
        </div>
      </div>

      {/* Date Range Filter */}
      <div className="bg-white p-4 rounded-lg shadow">
        <div className="flex items-center space-x-4">
          <label className="text-sm font-medium text-gray-700">Date Range:</label>
          <input
            type="date"
            value={dateRange.start}
            onChange={(e) => setDateRange({...dateRange, start: e.target.value})}
            className="border border-gray-300 rounded-md px-3 py-2 focus:ring-2 focus:ring-blue-500"
          />
          <span className="text-gray-500">to</span>
          <input
            type="date"
            value={dateRange.end}
            onChange={(e) => setDateRange({...dateRange, end: e.target.value})}
            className="border border-gray-300 rounded-md px-3 py-2 focus:ring-2 focus:ring-blue-500"
          />
        </div>
      </div>

      {/* Report Tabs */}
      <div className="border-b border-gray-200">
        <nav className="-mb-px flex space-x-8">
          {reports.map((report) => (
            <button
              key={report.id}
              onClick={() => setSelectedReport(report.id)}
              className={`
                flex items-center space-x-2 py-2 px-1 border-b-2 font-medium text-sm
                ${selectedReport === report.id
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }
              `}
            >
              <report.icon className="w-5 h-5" />
              <span>{report.name}</span>
            </button>
          ))}
        </nav>
      </div>

      {/* Report Content */}
      <div className="bg-white rounded-lg shadow">
        {selectedReport === 'summary' && (
          <div className="p-6">
            <h2 className="text-lg font-medium text-gray-900 mb-4">Summary Report</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="bg-red-50 p-6 rounded-lg border-l-4 border-red-500">
                <div className="flex items-center">
                  <div className="flex-shrink-0">
                    <ExclamationTriangleIcon className="h-8 w-8 text-red-500" />
                  </div>
                  <div className="ml-5 w-0 flex-1">
                    <dl>
                      <dt className="text-sm font-medium text-gray-500 truncate">Total Payables</dt>
                      <dd className="text-lg font-medium text-gray-900">
                        {formatCurrency(reportData.summary.payables.total)}
                      </dd>
                      <dd className="text-sm text-red-600">
                        {reportData.summary.payables.overdue} overdue
                      </dd>
                    </dl>
                  </div>
                </div>
              </div>

              <div className="bg-green-50 p-6 rounded-lg border-l-4 border-green-500">
                <div className="flex items-center">
                  <div className="flex-shrink-0">
                    <CheckCircleIcon className="h-8 w-8 text-green-500" />
                  </div>
                  <div className="ml-5 w-0 flex-1">
                    <dl>
                      <dt className="text-sm font-medium text-gray-500 truncate">Total Receivables</dt>
                      <dd className="text-lg font-medium text-gray-900">
                        {formatCurrency(reportData.summary.receivables.total)}
                      </dd>
                      <dd className="text-sm text-red-600">
                        {reportData.summary.receivables.overdue} overdue
                      </dd>
                    </dl>
                  </div>
                </div>
              </div>

              <div className="bg-orange-50 p-6 rounded-lg border-l-4 border-orange-500">
                <div className="flex items-center">
                  <div className="flex-shrink-0">
                    <ClockIcon className="h-8 w-8 text-orange-500" />
                  </div>
                  <div className="ml-5 w-0 flex-1">
                    <dl>
                      <dt className="text-sm font-medium text-gray-500 truncate">Overdue Amount</dt>
                      <dd className="text-lg font-medium text-gray-900">
                        {formatCurrency(reportData.summary.overdue.total)}
                      </dd>
                      <dd className="text-sm text-orange-600">
                        {reportData.summary.overdue.count} items
                      </dd>
                    </dl>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {selectedReport === 'aging' && (
          <div className="p-6">
            <h2 className="text-lg font-medium text-gray-900 mb-4">Aging Analysis</h2>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Account</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">0-30 Days</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">31-60 Days</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">61-90 Days</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Over 90 Days</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Total Outstanding</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {reportData.agingAnalysis.map((item, index) => (
                    <tr key={index} className="hover:bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm font-medium text-gray-900">{item.account_name}</div>
                        <div className="text-sm text-gray-500">{item.account_type}</div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {formatCurrency(item.current_0_30)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {formatCurrency(item.days_31_60)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {formatCurrency(item.days_61_90)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-red-600 font-medium">
                        {formatCurrency(item.days_over_90)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                        {formatCurrency(item.total_outstanding)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {selectedReport === 'overdue' && (
          <div className="p-6">
            <h2 className="text-lg font-medium text-gray-900 mb-4">Overdue Items</h2>
            <div className="bg-red-50 border border-red-200 rounded-md p-4 mb-4">
              <div className="flex">
                <ExclamationTriangleIcon className="h-5 w-5 text-red-400" />
                <div className="ml-3">
                  <h3 className="text-sm font-medium text-red-800">Attention Required</h3>
                  <div className="mt-2 text-sm text-red-700">
                    <p>These items are overdue and require immediate attention.</p>
                  </div>
                </div>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Account</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Overdue Amount</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Total Outstanding</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Priority</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {reportData.agingAnalysis
                    .filter(item => item.days_over_90 > 0)
                    .map((item, index) => (
                    <tr key={index} className="hover:bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm font-medium text-gray-900">{item.account_name}</div>
                        <div className="text-sm text-gray-500">{item.account_type}</div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-red-600 font-medium">
                        {formatCurrency(item.days_over_90)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {formatCurrency(item.total_outstanding)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className="inline-flex px-2 py-1 text-xs font-semibold rounded-full bg-red-100 text-red-800">
                          High
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {selectedReport === 'payments' && (
          <div className="p-6">
            <h2 className="text-lg font-medium text-gray-900 mb-4">Payment History</h2>
            <div className="text-center py-12">
              <CurrencyDollarIcon className="mx-auto h-12 w-12 text-gray-400" />
              <h3 className="mt-2 text-sm font-medium text-gray-900">No payment data available</h3>
              <p className="mt-1 text-sm text-gray-500">
                Payment history will be displayed here once payments are recorded.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default PayablesReceivablesReports;
