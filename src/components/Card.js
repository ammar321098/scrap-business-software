import React from 'react';

const Card = ({ 
  children, 
  className = '', 
  variant = 'default',
  padding = 'p-6',
  shadow = 'shadow-sm',
  border = 'border border-gray-200',
  hover = false,
  onClick,
  ...props 
}) => {
  const baseClasses = 'rounded-xl transition-all duration-200';
  
  const variantClasses = {
    default: 'bg-white',
    gradient: 'bg-gradient-to-br from-gray-50 to-white',
    elevated: 'bg-white shadow-lg',
    glass: 'bg-white/80 backdrop-blur-sm border border-white/20',
    dark: 'bg-gray-800 text-white border-gray-700',
    success: 'bg-gradient-to-br from-green-50 to-green-100 border-green-200',
    info: 'bg-gradient-to-br from-blue-50 to-blue-100 border-blue-200',
    warning: 'bg-gradient-to-br from-yellow-50 to-yellow-100 border-yellow-200',
    danger: 'bg-gradient-to-br from-red-50 to-red-100 border-red-200',
    primary: 'bg-gradient-to-br from-indigo-50 to-indigo-100 border-indigo-200',
    secondary: 'bg-gradient-to-br from-purple-50 to-purple-100 border-purple-200'
  };

  const hoverClasses = hover ? 'hover:shadow-lg hover:-translate-y-1 cursor-pointer' : '';
  const clickClasses = onClick ? 'cursor-pointer' : '';

  const classes = [
    baseClasses,
    variantClasses[variant] || variantClasses.default,
    padding,
    shadow,
    border,
    hoverClasses,
    clickClasses,
    className
  ].filter(Boolean).join(' ');

  return (
    <div 
      className={classes}
      onClick={onClick}
      {...props}
    >
      {children}
    </div>
  );
};

// Specialized card components
export const StatCard = ({ 
  title, 
  value, 
  icon: Icon, 
  trend, 
  trendValue, 
  color = 'blue',
  className = '' 
}) => {
  const colorClasses = {
    blue: 'text-blue-600 text-blue-700 text-blue-500',
    green: 'text-green-600 text-green-700 text-green-500',
    purple: 'text-purple-600 text-purple-700 text-purple-500',
    orange: 'text-orange-600 text-orange-700 text-orange-500',
    red: 'text-red-600 text-red-700 text-red-500',
    indigo: 'text-indigo-600 text-indigo-700 text-indigo-500',
    emerald: 'text-emerald-600 text-emerald-700 text-emerald-500',
    yellow: 'text-yellow-600 text-yellow-700 text-yellow-500'
  };

  const [titleColor, valueColor, iconColor] = colorClasses[color].split(' ');

  return (
    <Card variant="gradient" className={className}>
      <div className="flex items-center justify-between gap-3">
        <div className="flex-1 min-w-0">
          <p className={`text-sm font-medium ${titleColor}`}>{title}</p>
          <p className={`text-xl sm:text-2xl lg:text-3xl font-bold ${valueColor} truncate`}>
            {typeof value === 'number' ? value.toLocaleString() : value}
          </p>
          {trend && (
            <div className="flex items-center mt-2 flex-wrap">
              <span className={`text-sm font-medium ${titleColor}`}>
                {trendValue || trend}
              </span>
            </div>
          )}
        </div>
        {Icon && (
          <div className={`p-3 rounded-lg bg-white/50 ${iconColor} flex-shrink-0`}>
            <Icon className="w-6 h-6 sm:w-7 sm:h-7 lg:w-8 lg:h-8" />
          </div>
        )}
      </div>
    </Card>
  );
};

export const DataCard = ({ 
  title, 
  children, 
  headerAction,
  className = '' 
}) => {
  return (
    <Card className={className}>
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold text-gray-900">{title}</h3>
        {headerAction && (
          <div className="flex items-center space-x-2">
            {headerAction}
          </div>
        )}
      </div>
      <div className="space-y-4">
        {children}
      </div>
    </Card>
  );
};

export const ActionCard = ({ 
  title, 
  description, 
  icon: Icon, 
  action,
  variant = 'default',
  className = '' 
}) => {
  return (
    <Card 
      variant={variant} 
      hover={true} 
      onClick={action?.onClick}
      className={className}
    >
      <div className="flex items-start space-x-4">
        {Icon && (
          <div className="flex-shrink-0">
            <Icon className="w-8 h-8 text-gray-600" />
          </div>
        )}
        <div className="flex-1 min-w-0">
          <h3 className="text-lg font-semibold text-gray-900 mb-1">{title}</h3>
          <p className="text-sm text-gray-600 mb-3">{description}</p>
          {action && (
            <button 
              onClick={action.onClick}
              className="inline-flex items-center px-3 py-2 border border-transparent text-sm leading-4 font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 transition-colors duration-200"
            >
              {action.label}
            </button>
          )}
        </div>
      </div>
    </Card>
  );
};

export default Card;

