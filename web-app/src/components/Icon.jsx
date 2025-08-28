import React from 'react';

// Import SVG icons as URLs 
import analyticsIcon from '../assets/icons/analytics.svg';
import errorIcon from '../assets/icons/error.svg';
import appsIcon from '../assets/icons/apps.svg';
import identityIcon from '../assets/icons/identity.svg';
import actionsIcon from '../assets/icons/actions.svg';
import settingsIcon from '../assets/icons/settings.svg';
import bugIcon from '../assets/icons/bug.svg';
import feedbackIcon from '../assets/icons/feedback.svg';
import documentIcon from '../assets/icons/document.svg';
import refreshIcon from '../assets/icons/refresh.svg';
import listIcon from '../assets/icons/list.svg';
import searchIcon from '../assets/icons/search.svg';
import trendIcon from '../assets/icons/trend.svg';
import trendingUpIcon from '../assets/icons/trending_up.svg';
import trendingDownIcon from '../assets/icons/trending_down.svg';
import infoIcon from '../assets/icons/info.svg';
import logoutIcon from '../assets/icons/logout.svg';
import sessionIcon from '../assets/icons/session.svg';
import durationIcon from '../assets/icons/duration.svg';
import nodataIcon from '../assets/icons/nodata.svg';

const iconMap = {
  analytics: analyticsIcon,
  dashboard: analyticsIcon, // Alias for analytics
  chart: analyticsIcon, // Alias for analytics
  error: errorIcon,
  warning: errorIcon, // Alias for error
  apps: appsIcon,
  sdk: appsIcon, // Alias for apps
  identity: identityIcon,
  person: identityIcon, // Alias for identity
  actions: actionsIcon,
  variable: actionsIcon, // Alias for actions
  settings: settingsIcon,
  config: settingsIcon, // Alias for settings
  bug: bugIcon,
  pest: bugIcon, // Alias for bug
  feedback: feedbackIcon,
  comment: feedbackIcon, // Alias for feedback
  document: documentIcon,
  file: documentIcon, // Alias for document
  page: documentIcon, // Alias for document
  refresh: refreshIcon,
  reload: refreshIcon, // Alias for refresh
  sync: refreshIcon, // Alias for refresh
  list: listIcon,
  clipboard: listIcon, // Alias for list
  checklist: listIcon, // Alias for list
  search: searchIcon,
  debug: searchIcon, // Alias for search
  trend: trendIcon,
  growth: trendIcon, // Alias for trend
  trends: trendIcon, // Alias for trend
  up: trendingUpIcon,
  trending_up: trendingUpIcon, // Alias for up
  down: trendingDownIcon,
  trending_down: trendingDownIcon, // Alias for down
  info: infoIcon,
  information: infoIcon, // Alias for info
  logout: logoutIcon,
  signout: logoutIcon, // Alias for logout
  session: sessionIcon,
  duration: durationIcon,
  time: durationIcon, // Alias for duration
  nodata: nodataIcon,
  nodatabase: nodataIcon, // Alias for nodata
  empty: nodataIcon, // Alias for nodata
  target: sessionIcon, // Use session icon for target
  '🎯': sessionIcon, // Direct emoji mapping for target
};

const Icon = ({ 
  name, 
  size = 24, 
  className = '', 
  color = 'currentColor',
  ...props 
}) => {
  const iconSrc = iconMap[name];
  
  // If icon doesn't exist, show fallback
  if (!iconSrc) {
    return (
      <div 
        className={`inline-flex items-center justify-center ${className}`}
        style={{ 
          width: `${size}px`, 
          height: `${size}px`,
          backgroundColor: '#e5e7eb',
          borderRadius: '2px',
          fontSize: `${Math.max(10, size * 0.4)}px`,
          color: '#9ca3af'
        }}
        title={`Icon "${name}" not yet implemented`}
        {...props}
      >
        ?
      </div>
    );
  }
  
  return (
    <div 
      className={`inline-block ${className}`}
      style={{ 
        width: `${size}px`, 
        height: `${size}px`,
        backgroundImage: `url(${iconSrc})`,
        backgroundSize: 'contain',
        backgroundRepeat: 'no-repeat',
        backgroundPosition: 'center',
        filter: 'brightness(0) saturate(100%) invert(42%) sepia(0%) saturate(0%) hue-rotate(148deg) brightness(96%) contrast(89%)'
      }}
      {...props}
    />
  );
};

export default Icon;