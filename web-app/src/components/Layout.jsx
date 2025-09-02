import React, { useState, useEffect } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { authService } from '../services/authService';
import clsx from 'clsx';
import Icon from './Icon';
import logoImg from '../assets/favico/favicon-32x32.png';

const Layout = ({ children }) => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [authState, setAuthState] = useState(authService.getState());
  const location = useLocation();

  // Listen to auth state changes
  useEffect(() => {
    const unsubscribe = authService.addListener((session, user, roleData, authError) => {
      setAuthState({
        session,
        user,
        roleData,
        authError,
        isAuthenticated: !!(session && user),
        isInitialized: true
      });
    });

    return unsubscribe;
  }, []);

  // Extract user info from auth state
  const userName = authState.user?.user_metadata?.name || 
                   authState.user?.user_metadata?.full_name || 
                   authState.user?.email || 
                   'User';
  const userAvatar = authState.user?.user_metadata?.avatar_url || 
                     authState.user?.user_metadata?.picture;

  const navigation = [
    {
      name: 'Dashboard',
      href: '/dashboard',
      icon: 'analytics',
      description: 'Overview and key metrics'
    },
    {
      name: 'Apps',
      href: '/apps',
      icon: 'apps',
      description: 'Application analytics'
    },
    {
      name: 'Identities',
      href: '/identities',
      icon: 'identity',
      description: 'Device and user analytics'
    },
    {
      name: 'Errors',
      href: '/errors',
      icon: 'error',
      description: 'Error logs and feedback'
    },
    {
      name: 'Settings',
      href: '/settings',
      icon: 'settings',
      description: 'Dashboard settings'
    }
  ];

  const handleSignOut = async () => {
    try {
      await authService.signOut();
    } catch (error) {
      console.error('Sign out failed:', error);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Mobile sidebar overlay */}
      {sidebarOpen && (
        <div 
          className="fixed inset-0 z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        >
          <div className="fixed inset-0 bg-gray-600 bg-opacity-75" />
        </div>
      )}

      {/* Sidebar */}
      <div className={clsx(
        'fixed inset-y-0 left-0 z-50 w-64 bg-white shadow-lg transform transition-transform duration-200 ease-in-out lg:translate-x-0',
        sidebarOpen ? 'translate-x-0' : '-translate-x-full'
      )}>
        <div className="flex flex-col h-full">
          {/* Logo/Header */}
          <div className="flex items-center justify-between h-16 px-6 border-b border-gray-200">
            <div className="flex items-center">
              <img 
                src={logoImg} 
                alt="It's A Thneed Logo" 
                className="w-8 h-8 mr-3"
              />
              <h1 className="text-lg font-semibold text-gray-900">
                It's A Thneed: Analytics Engine
              </h1>
            </div>
            <button
              className="lg:hidden p-1 rounded-md hover:bg-gray-100"
              onClick={() => setSidebarOpen(false)}
            >
              <span className="text-xl">✕</span>
            </button>
          </div>

          {/* Navigation */}
          <nav className="flex-1 px-4 py-6 space-y-2">
            {navigation.map((item) => (
              <NavLink
                key={item.name}
                to={item.href}
                className={({ isActive }) =>
                  clsx(
                    'group flex items-center px-3 py-2 text-sm font-medium rounded-md transition-colors',
                    isActive
                      ? 'bg-primary-50 text-primary-700 border-r-2 border-primary-500'
                      : 'text-gray-700 hover:bg-gray-50 hover:text-gray-900'
                  )
                }
              >
                <span className="mr-3"><Icon name={item.icon} size={24} /></span>
                <div className="flex-1">
                  <div className="text-xl">{item.name}</div>
                  <div className="text-base text-gray-500 group-hover:text-gray-700">
                    {item.description}
                  </div>
                </div>
              </NavLink>
            ))}
          </nav>

          {/* User menu */}
          <div className="px-4 py-4 border-t border-gray-200">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                {userAvatar ? (
                  <img
                    className="w-8 h-8 rounded-full"
                    src={userAvatar}
                    alt={userName}
                    onError={(e) => {
                      e.target.style.display = 'none';
                      e.target.nextSibling.style.display = 'flex';
                    }}
                  />
                ) : null}
                <div 
                  className="w-8 h-8 bg-primary-500 rounded-full flex items-center justify-center text-white text-sm font-medium"
                  style={{ display: userAvatar ? 'none' : 'flex' }}
                >
                  {userName?.charAt(0)?.toUpperCase()}
                </div>
              </div>
              <div className="ml-3 flex-1">
                <p className="text-sm font-medium text-gray-900 truncate">
                  {userName}
                </p>
                <button
                  onClick={handleSignOut}
                  className="text-xs text-gray-500 hover:text-gray-700"
                >
                  Sign out
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main content */}
      <div className="lg:pl-64">
        {/* Top bar */}
        <div className="sticky top-0 z-40 flex h-16 bg-white border-b border-gray-200 lg:hidden">
          <button
            className="px-4 text-gray-500 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-primary-500 lg:hidden"
            onClick={() => setSidebarOpen(true)}
          >
            <span className="text-xl">☰</span>
          </button>
          <div className="flex-1 flex items-center justify-between px-4">
            <h1 className="text-lg font-medium text-gray-900">
              {navigation.find(item => item.href === location.pathname)?.name || 'Dashboard'}
            </h1>
          </div>
        </div>

        {/* Page content */}
        <main className="flex-1">
          <div className="py-6 px-4 sm:px-6 lg:px-8">
            {children}
          </div>
        </main>
      </div>

    </div>
  );
};

export default Layout;