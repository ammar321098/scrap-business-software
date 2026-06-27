import React from 'react';
import { formatCurrency } from '../utils/currency';
import { BanknotesIcon } from '@heroicons/react/24/outline';

/**
 * Reusable amount input with quick-fill, clear, and currency formatting.
 * @param {string} label - Input label
 * @param {string} value - Current value
 * @param {function} onChange - (value: string) => void
 * @param {number} maxAmount - Max allowed (enables Pay Full button)
 * @param {string} hint - Helper text below input
 * @param {boolean} required - HTML required
 * @param {string} placeholder - Input placeholder
 * @param {boolean} disabled - Disable input
 * @param {string} accentColor - 'purple' | 'red' | 'blue' - For Pay Full button
 */
const AmountInput = ({
  label,
  value,
  onChange,
  maxAmount,
  hint = 'Leave empty for full amount',
  required = false,
  placeholder,
  disabled = false,
  accentColor = 'purple'
}) => {
  const max = parseFloat(maxAmount) || 0;
  const hasValue = value !== '' && value !== undefined && value !== null;

  const accentClasses = {
    purple: 'text-purple-700 bg-purple-50 border-purple-200 hover:bg-purple-100',
    red: 'text-red-700 bg-red-50 border-red-200 hover:bg-red-100',
    blue: 'text-blue-700 bg-blue-50 border-blue-200 hover:bg-blue-100',
    orange: 'text-orange-700 bg-orange-50 border-orange-200 hover:bg-orange-100'
  };
  const accent = accentClasses[accentColor] || accentClasses.purple;

  return (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
      <div className="flex gap-2">
        <div className="relative flex-1">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm">Rs.</span>
          <input
            type="number"
            inputMode="decimal"
            min="0"
            step="0.01"
            required={required}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder || (max > 0 ? String(max) : '0')}
            disabled={disabled}
            className="w-full pl-10 pr-3 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-gray-900 placeholder-gray-400 disabled:bg-gray-50 disabled:cursor-not-allowed"
          />
        </div>
        {max > 0 && (
          <div className="flex gap-1 flex-shrink-0">
            <button
              type="button"
              onClick={() => onChange(String(max))}
              disabled={disabled}
              className={`px-3 py-2.5 text-sm font-medium border rounded-lg transition-colors whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed ${accent}`}
            >
              Pay Full
            </button>
            {hasValue && (
              <button
                type="button"
                onClick={() => onChange('')}
                disabled={disabled}
                className="px-3 py-2.5 text-sm font-medium text-gray-600 bg-gray-100 border border-gray-200 rounded-lg hover:bg-gray-200 transition-colors"
                title="Clear"
              >
                Clear
              </button>
            )}
          </div>
        )}
      </div>
      {max > 0 && (
        <p className="text-xs text-gray-500 mt-1.5 flex items-center gap-1">
          <BanknotesIcon className="w-3.5 h-3.5 flex-shrink-0" />
          {hint} — Max: <span className="font-medium text-gray-700">{formatCurrency(max)}</span>
        </p>
      )}
    </div>
  );
};

export default AmountInput;
