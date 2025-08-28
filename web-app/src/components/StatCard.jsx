import clsx from 'clsx';
import { SkeletonStat } from './LoadingSpinner';
import Icon from './Icon';

const StatCard = ({
  title,
  value,
  subtitle,
  icon,
  trend,
  trendValue,
  loading = false,
  error = null,
  className = '',
  onClick,
  colorScheme = 'primary'
}) => {
  if (loading) {
    return <SkeletonStat />;
  }

  if (error) {
    return (
      <div className={clsx('card bg-red-50 border-red-200', className)}>
        <div className="text-center text-red-600">
          <div className="flex justify-center mb-2">
            <Icon name="error" size={32} />
          </div>
          <p className="text-sm">Error loading data</p>
        </div>
      </div>
    );
  }

  const colorClasses = {
    primary: 'text-primary-600 bg-primary-50',
    green: 'text-green-600 bg-green-50',
    blue: 'text-blue-600 bg-blue-50',
    purple: 'text-purple-600 bg-purple-50',
    orange: 'text-orange-600 bg-orange-50',
    red: 'text-red-600 bg-red-50',
  };

  const trendClasses = {
    up: 'text-green-600',
    down: 'text-red-600',
    neutral: 'text-gray-600',
  };

  const trendIcons = {
    up: 'trending_up',
    down: 'trending_down',  
    neutral: '→', // Keep as text for now
  };

  const cardContent = (
    <>
      <div className="flex items-center justify-between">
        <div className="flex-1">
          <p className="text-sm font-medium text-gray-600">{title}</p>
          <p className="mt-1 text-2xl font-semibold text-gray-900">
            {value?.toLocaleString?.() || value || '—'}
          </p>
          {subtitle && (
            <p className="text-sm text-gray-500">{subtitle}</p>
          )}
          {trend && trendValue && (
            <div className={clsx('flex items-center mt-2 text-sm', trendClasses[trend])}>
              {trend === 'neutral' ? (
                <span className="mr-1">→</span>
              ) : (
                <Icon name={trendIcons[trend]} size={16} className="mr-1" />
              )}
              {trendValue}
            </div>
          )}
        </div>
        {icon && (
          <div className={clsx('w-16 h-16 rounded-lg flex items-center justify-center', colorClasses[colorScheme])}>
            {typeof icon === 'string' ? (
              <Icon name={icon} size={40} />
            ) : (
              <span className="text-2xl">{icon}</span>
            )}
          </div>
        )}
      </div>
    </>
  );

  return (
    <div 
      className={clsx(
        'card transition-all duration-200',
        onClick && 'cursor-pointer hover:shadow-md hover:-translate-y-1',
        className
      )}
      onClick={onClick}
    >
      {cardContent}
    </div>
  );
};

export default StatCard;