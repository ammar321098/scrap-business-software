import React, { useState } from 'react';
import { MagnifyingGlassIcon, FunnelIcon, XMarkIcon } from '@heroicons/react/24/outline';

const SearchFilters = ({ 
  searchTerm, 
  onSearchChange, 
  filters = [], 
  onFilterChange, 
  onClearFilters,
  placeholder = "Search...",
  showAdvancedFilters = false,
  onToggleAdvancedFilters
}) => {
  const [showFilters, setShowFilters] = useState(false);

  const handleClearAll = () => {
    onSearchChange('');
    onClearFilters();
  };

  // Range filters (numberRange, dateRange) have value as { min, max } or { from, to }; count as active only if at least one bound is set
  const isFilterActive = (filter) => {
    if (filter.type === 'numberRange') {
      const v = filter.value;
      return (v && (String(v.min ?? '').trim() !== '' || String(v.max ?? '').trim() !== ''));
    }
    if (filter.type === 'dateRange') {
      const v = filter.value;
      return (v && ((v.from ?? '').toString().trim() !== '' || (v.to ?? '').toString().trim() !== ''));
    }
    return filter.value !== '' && filter.value !== undefined && filter.value !== null;
  };

  const activeFilterCount = filters.filter(isFilterActive).length + (searchTerm ? 1 : 0);
  const hasActiveFilters = activeFilterCount > 0;

  return (
    <div className="bg-white p-4 border-b border-gray-200">
      {/* Main search and filter bar */}
      <div className="flex flex-col sm:flex-row gap-4">
        {/* Search input */}
        <div className="flex-1 relative">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
            <MagnifyingGlassIcon className="h-5 w-5 text-gray-400" />
          </div>
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={placeholder}
            className="block w-full pl-10 pr-3 py-2 border border-gray-300 rounded-md leading-5 bg-white placeholder-gray-500 focus:outline-none focus:placeholder-gray-400 focus:ring-1 focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
          />
        </div>

        {/* Filter and clear buttons */}
        <div className="flex items-center space-x-2">
          {showAdvancedFilters && (
            <button
              onClick={() => {
                setShowFilters(!showFilters);
                onToggleAdvancedFilters?.(!showFilters);
              }}
              className={`inline-flex items-center px-3 py-2 border border-gray-300 shadow-sm text-sm leading-4 font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 ${
                showFilters ? 'ring-2 ring-blue-500' : ''
              }`}
            >
              <FunnelIcon className="h-4 w-4 mr-2" />
              Filters
              {hasActiveFilters && (
                <span className="ml-2 inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                  {activeFilterCount}
                </span>
              )}
            </button>
          )}

          {hasActiveFilters && (
            <button
              onClick={handleClearAll}
              className="inline-flex items-center px-3 py-2 border border-gray-300 shadow-sm text-sm leading-4 font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
            >
              <XMarkIcon className="h-4 w-4 mr-2" />
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Advanced filters panel */}
      {showAdvancedFilters && showFilters && (
        <div className="mt-4 p-4 bg-gray-50 rounded-md border">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filters.map((filter, index) => (
              <div key={index}>
                <label htmlFor={filter.id} className="block text-sm font-medium text-gray-700 mb-1">
                  {filter.label}
                </label>
                {filter.type === 'select' ? (
                  <select
                    id={filter.id}
                    value={filter.value}
                    onChange={(e) => onFilterChange(filter.id, e.target.value)}
                    className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                  >
                    <option value="">All {filter.label}</option>
                    {filter.options.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                ) : filter.type === 'date' ? (
                  <input
                    type="date"
                    id={filter.id}
                    value={filter.value}
                    onChange={(e) => onFilterChange(filter.id, e.target.value)}
                    className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                  />
                ) : filter.type === 'dateRange' ? (
                  <div className="flex space-x-2">
                    <input
                      type="date"
                      placeholder="From"
                      value={filter.value?.from || ''}
                      onChange={(e) => onFilterChange(filter.id, { ...filter.value, from: e.target.value })}
                      className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                    />
                    <input
                      type="date"
                      placeholder="To"
                      value={filter.value?.to || ''}
                      onChange={(e) => onFilterChange(filter.id, { ...filter.value, to: e.target.value })}
                      className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                    />
                  </div>
                ) : filter.type === 'numberRange' ? (
                  <div className="flex space-x-2">
                    <input
                      type="number"
                      placeholder="Min"
                      value={filter.value?.min || ''}
                      onChange={(e) => onFilterChange(filter.id, { ...filter.value, min: e.target.value })}
                      className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                    />
                    <input
                      type="number"
                      placeholder="Max"
                      value={filter.value?.max || ''}
                      onChange={(e) => onFilterChange(filter.id, { ...filter.value, max: e.target.value })}
                      className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                    />
                  </div>
                ) : (
                  <input
                    type="text"
                    id={filter.id}
                    value={filter.value}
                    onChange={(e) => onFilterChange(filter.id, e.target.value)}
                    placeholder={filter.placeholder || `Filter by ${filter.label.toLowerCase()}`}
                    className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                  />
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default SearchFilters;





