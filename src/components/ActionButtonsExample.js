import React, { useState } from 'react';
import { 
  PrintButton, 
  ExportButton, 
  ReplaceButton, 
  ActionButtonGroup,
  exportToCSV,
  printData 
} from './ActionButtons';

const ActionButtonsExample = () => {
  const [sampleData] = useState([]);

  const handlePrint = (data) => {
    if (data) {
      // Print specific data
      printData('Sample Report', JSON.stringify(data, null, 2));
    } else {
      // Print current page
      window.print();
    }
  };

  const handleExport = (data) => {
    if (data) {
      exportToCSV(data, 'sample_data', ['ID', 'Name', 'Email', 'Amount']);
    } else {
      exportToCSV(sampleData, 'sample_data');
    }
  };

  const handleReplace = (data) => {
    console.log('Replace action triggered:', data);
    alert('Replace functionality would be implemented here');
  };

  return (
    <div className="p-6 space-y-8">
      <h1 className="text-2xl font-bold text-gray-900">Action Buttons Examples</h1>
      
      {/* Basic Usage */}
      <section>
        <h2 className="text-xl font-semibold text-gray-800 mb-4">Basic Usage</h2>
        <div className="flex space-x-4">
          <PrintButton onClick={handlePrint} />
          <ExportButton onClick={handleExport} />
          <ReplaceButton onClick={handleReplace} />
        </div>
      </section>

      {/* Different Variants */}
      <section>
        <h2 className="text-xl font-semibold text-gray-800 mb-4">Different Variants</h2>
        <div className="space-y-4">
          <div className="flex space-x-4">
            <PrintButton variant="primary" label="Primary Print" />
            <PrintButton variant="secondary" label="Secondary Print" />
            <PrintButton variant="outline" label="Outline Print" />
          </div>
          <div className="flex space-x-4">
            <ExportButton variant="primary" label="Primary Export" />
            <ExportButton variant="success" label="Success Export" />
            <ExportButton variant="outline" label="Outline Export" />
          </div>
          <div className="flex space-x-4">
            <ReplaceButton variant="primary" label="Primary Replace" />
            <ReplaceButton variant="warning" label="Warning Replace" />
            <ReplaceButton variant="outline" label="Outline Replace" />
          </div>
        </div>
      </section>

      {/* Different Sizes */}
      <section>
        <h2 className="text-xl font-semibold text-gray-800 mb-4">Different Sizes</h2>
        <div className="space-y-4">
          <div className="flex space-x-4 items-center">
            <PrintButton size="sm" label="Small" />
            <PrintButton size="md" label="Medium" />
            <PrintButton size="lg" label="Large" />
          </div>
        </div>
      </section>

      {/* Without Icons */}
      <section>
        <h2 className="text-xl font-semibold text-gray-800 mb-4">Without Icons</h2>
        <div className="flex space-x-4">
          <PrintButton showIcon={false} label="Print" />
          <ExportButton showIcon={false} label="Export" />
          <ReplaceButton showIcon={false} label="Replace" />
        </div>
      </section>

      {/* Disabled State */}
      <section>
        <h2 className="text-xl font-semibold text-gray-800 mb-4">Disabled State</h2>
        <div className="flex space-x-4">
          <PrintButton disabled={true} label="Disabled Print" />
          <ExportButton disabled={true} label="Disabled Export" />
          <ReplaceButton disabled={true} label="Disabled Replace" />
        </div>
      </section>

      {/* Action Button Group */}
      <section>
        <h2 className="text-xl font-semibold text-gray-800 mb-4">Action Button Group</h2>
        <ActionButtonGroup
          buttons={[
            {
              type: 'print',
              onClick: handlePrint,
              variant: 'secondary',
              label: 'Print All'
            },
            {
              type: 'export',
              onClick: handleExport,
              variant: 'success',
              label: 'Export CSV'
            },
            {
              type: 'replace',
              onClick: handleReplace,
              variant: 'warning',
              label: 'Replace Items'
            }
          ]}
        />
      </section>

      {/* With Data */}
      <section>
        <h2 className="text-xl font-semibold text-gray-800 mb-4">With Data</h2>
        <div className="flex space-x-4">
          <PrintButton 
            onClick={handlePrint} 
            data={sampleData}
            label="Print Data"
          />
          <ExportButton 
            onClick={handleExport} 
            data={sampleData}
            label="Export Data"
          />
          <ReplaceButton 
            onClick={handleReplace} 
            data={sampleData[0]}
            label="Replace First Item"
          />
        </div>
      </section>

      {/* Custom Export Formats */}
      <section>
        <h2 className="text-xl font-semibold text-gray-800 mb-4">Custom Export Formats</h2>
        <div className="flex space-x-4">
          <ExportButton 
            onClick={handleExport} 
            format="csv"
            label="Export CSV"
            variant="success"
          />
          <ExportButton 
            onClick={handleExport} 
            format="excel"
            label="Export Excel"
            variant="primary"
          />
          <ExportButton 
            onClick={handleExport} 
            format="pdf"
            label="Export PDF"
            variant="secondary"
          />
        </div>
      </section>

      {/* Sample Data Table */}
      <section>
        <h2 className="text-xl font-semibold text-gray-800 mb-4">Sample Data</h2>
        <div className="bg-white shadow rounded-lg overflow-hidden">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  ID
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Name
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Email
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Amount
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {sampleData.map((item) => (
                <tr key={item.id}>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    {item.id}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    {item.name}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    {item.email}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    ${item.amount}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                    <div className="flex space-x-2">
                      <PrintButton 
                        size="sm"
                        variant="outline"
                        label="Print"
                        data={item}
                        onClick={handlePrint}
                      />
                      <ExportButton 
                        size="sm"
                        variant="outline"
                        label="Export"
                        data={item}
                        onClick={handleExport}
                      />
                      <ReplaceButton 
                        size="sm"
                        variant="outline"
                        label="Replace"
                        data={item}
                        onClick={handleReplace}
                      />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};

export default ActionButtonsExample;

