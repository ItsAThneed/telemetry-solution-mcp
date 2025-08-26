import React from 'react';
import clsx from 'clsx';

const LoadingSpinner = ({ 
  size = 'md', 
  className = '', 
  message = '',
  fullScreen = false 
}) => {
  const sizeClasses = {
    sm: 'w-4 h-4',
    md: 'w-6 h-6',
    lg: 'w-8 h-8',
    xl: 'w-12 h-12',
  };

  const containerClasses = fullScreen
    ? 'fixed inset-0 bg-white bg-opacity-75 flex items-center justify-center z-50'
    : 'flex items-center justify-center';

  const spinnerContent = (
    <div className={clsx(containerClasses, className)}>
      <div className="text-center">
        <div
          className={clsx(
            'animate-spin rounded-full border-2 border-gray-200 border-t-primary-600',
            sizeClasses[size]
          )}
        />
        {message && (
          <p className="mt-2 text-sm text-gray-600 animate-pulse">
            {message}
          </p>
        )}
      </div>
    </div>
  );

  return spinnerContent;
};

// Skeleton loading components
export const SkeletonCard = ({ className = '' }) => (
  <div className={clsx('card animate-pulse', className)}>
    <div className="space-y-3">
      <div className="h-4 bg-gray-200 rounded w-3/4"></div>
      <div className="space-y-2">
        <div className="h-3 bg-gray-200 rounded"></div>
        <div className="h-3 bg-gray-200 rounded w-5/6"></div>
      </div>
    </div>
  </div>
);

export const SkeletonTable = ({ rows = 5, cols = 4 }) => (
  <div className="animate-pulse">
    <div className="bg-gray-50 p-4 rounded-t-lg">
      <div className="grid gap-4" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}>
        {Array.from({ length: cols }).map((_, i) => (
          <div key={i} className="h-4 bg-gray-300 rounded"></div>
        ))}
      </div>
    </div>
    <div className="bg-white border-x border-b rounded-b-lg">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="p-4 border-b last:border-b-0">
          <div className="grid gap-4" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}>
            {Array.from({ length: cols }).map((_, j) => (
              <div key={j} className="h-3 bg-gray-200 rounded"></div>
            ))}
          </div>
        </div>
      ))}
    </div>
  </div>
);

export const SkeletonChart = ({ height = 'h-64' }) => (
  <div className={clsx('animate-pulse bg-gray-200 rounded', height)}></div>
);

export const SkeletonStat = () => (
  <div className="card animate-pulse">
    <div className="space-y-2">
      <div className="h-8 bg-gray-200 rounded w-16"></div>
      <div className="h-4 bg-gray-200 rounded w-24"></div>
    </div>
  </div>
);

export default LoadingSpinner;