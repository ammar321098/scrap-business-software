// Currency formatting utility
export const formatCurrency = (amount) => {
  return new Intl.NumberFormat('en-PK', {
    style: 'currency',
    currency: 'PKR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  }).format(Math.round(amount || 0));
};

export const formatCurrencyWithDecimals = (amount) => {
  return new Intl.NumberFormat('en-PK', {
    style: 'currency',
    currency: 'PKR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  }).format(Math.round(amount || 0));
};

export const formatNumber = (amount) => {
  return new Intl.NumberFormat('en-PK').format(Math.round(amount));
};

export const formatNumberWithDecimals = (amount, decimals = 2) => {
  return new Intl.NumberFormat('en-PK', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals
  }).format(amount);
};

// Compact formatting for large numbers (K, M, B, T)
export const formatNumberCompact = (amount) => {
  const num = Math.abs(amount || 0);
  
  if (num >= 1000000000000) {
    // Trillions
    const value = num / 1000000000000;
    return `${value % 1 === 0 ? value : value.toFixed(1)}T`;
  } else if (num >= 1000000000) {
    // Billions
    const value = num / 1000000000;
    return `${value % 1 === 0 ? value : value.toFixed(1)}B`;
  } else if (num >= 1000000) {
    // Millions
    const value = num / 1000000;
    return `${value % 1 === 0 ? value : value.toFixed(1)}M`;
  } else if (num >= 1000) {
    // Thousands
    const value = num / 1000;
    return `${value % 1 === 0 ? value : value.toFixed(1)}K`;
  }
  
  return num.toString();
};

// Compact currency formatting for large amounts (K, M, B, T)
export const formatCurrencyCompact = (amount) => {
  const num = Math.abs(amount || 0);
  const sign = amount < 0 ? '-' : '';
  
  if (num >= 1000000000000) {
    // Trillions
    const value = num / 1000000000000;
    return `${sign}Rs. ${value % 1 === 0 ? value : value.toFixed(1)}T`;
  } else if (num >= 1000000000) {
    // Billions
    const value = num / 1000000000;
    return `${sign}Rs. ${value % 1 === 0 ? value : value.toFixed(1)}B`;
  } else if (num >= 1000000) {
    // Millions
    const value = num / 1000000;
    return `${sign}Rs. ${value % 1 === 0 ? value : value.toFixed(1)}M`;
  } else if (num >= 1000) {
    // Thousands
    const value = num / 1000;
    return `${sign}Rs. ${value % 1 === 0 ? value : value.toFixed(1)}K`;
  }
  
  // For amounts less than 1000, use regular formatting
  return formatCurrency(amount);
};