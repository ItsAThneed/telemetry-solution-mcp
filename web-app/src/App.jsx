import React, { Suspense, useState, useEffect } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { authService } from './services/authService';
import ErrorBoundary from './components/ErrorBoundary';
import LoadingSpinner from './components/LoadingSpinner';
import Layout from './components/Layout';
import AuthPage from './pages/AuthPage';
import AuthCallback from './pages/AuthCallback';
import AuthDebug from './pages/AuthDebug';
import PendingApproval from './pages/PendingApproval';

// Lazy load pages for better performance
const Dashboard = React.lazy(() => import('./pages/Dashboard'));
const AppAnalytics = React.lazy(() => import('./pages/AppAnalytics'));
const AppDetail = React.lazy(() => import('./pages/AppDetail'));
const IdentityAnalytics = React.lazy(() => import('./pages/IdentityAnalytics'));
const IdentityDetail = React.lazy(() => import('./pages/IdentityDetail'));
const SessionDetail = React.lazy(() => import('./pages/SessionDetail'));
const ErrorsPage = React.lazy(() => import('./pages/ErrorsPage'));
const Settings = React.lazy(() => import('./pages/Settings'));

function App() {
  console.log('🚦 App: Component mounting/rendering');
  
  // Direct auth state management (no Context)
  const [authState, setAuthState] = useState({
    session: null,
    user: null,
    isAuthenticated: false,
    loading: true,
    error: null
  });

  useEffect(() => {
    console.log('🚦 App: Setting up auth service');
    
    // Listen to auth state changes from service
    const unsubscribe = authService.addListener((session, user, roleData, authError) => {
      console.log('🚦 App: Auth state changed from service', {
        hasSession: !!session,
        hasUser: !!user,
        userId: user?.id || 'none',
        email: user?.email || 'none',
        roleData: roleData || 'none',
        hasAuthError: !!authError
      });
      
      // BLOCK 2: Handle role data and error in auth state
      setAuthState({
        session,
        user,
        roleData,
        authError,
        isAuthenticated: !!(session && user),
        loading: false,
        error: null // Keep separate from authError for backward compatibility
      });
      
      // BLOCK 2: Log when role checking completes and we can proceed to dashboard
      if (roleData) {
        console.log('🎭 App: BLOCK 2 - Role check completed! User can proceed to dashboard');
        console.log('🎭 App: BLOCK 2 - Role data:', roleData);
      }
    });

    // Initialize auth service
    authService.init().catch(err => {
      console.error('🚦 App: Auth service init failed:', err);
      setAuthState(prev => ({
        ...prev,
        loading: false,
        error: err.message
      }));
    });

    // Cleanup listener on unmount
    return unsubscribe;
  }, []);

  console.log('🚦 App: Rendering with auth state', {
    isAuthenticated: authState.isAuthenticated,
    loading: authState.loading,
    hasError: !!authState.error
  });

  if (authState.loading) {
    console.log('🚦 App: Showing loading spinner');
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  if (authState.error) {
    console.log('🚦 App: Showing error state');
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <h1 className="text-xl font-bold text-red-600">Authentication Error</h1>
          <p className="text-gray-600">{authState.error}</p>
        </div>
      </div>
    );
  }

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-gray-50">
        {authState.isAuthenticated ? (
          <Routes>
            <Route path="/debug" element={<AuthDebug />} />
            <Route
              path="/*"
              element={
                <Layout>
                  <Suspense fallback={<LoadingSpinner />}>
                    <Routes>
                      {/* Dashboard - Overview */}
                      <Route path="/dashboard" element={<Dashboard />} />
                      
                      {/* Apps Analytics */}
                      <Route path="/apps" element={<AppAnalytics />} />
                      <Route path="/apps/:appId" element={<AppDetail />} />
                      
                      {/* Identity Analytics */}
                      <Route path="/identities" element={<IdentityAnalytics />} />
                      <Route path="/identities/:identityId" element={<IdentityDetail />} />
                      
                      {/* Session Details */}
                      <Route path="/sessions/:sessionId" element={<SessionDetail />} />
                      
                      {/* Errors and Feedback */}
                      <Route path="/errors" element={<ErrorsPage />} />
                      
                      {/* Settings */}
                      <Route path="/settings" element={<Settings />} />
                      
                      {/* Default redirect */}
                      <Route path="/" element={<Navigate to="/dashboard" replace />} />
                      <Route path="/auth" element={<Navigate to="/dashboard" replace />} />
                      <Route path="/auth/callback" element={<Navigate to="/dashboard" replace />} />
                      
                      {/* 404 fallback */}
                      <Route path="*" element={<Navigate to="/dashboard" replace />} />
                    </Routes>
                  </Suspense>
                </Layout>
              }
            />
          </Routes>
        ) : (
          <Routes>
            <Route path="/auth" element={<AuthPage />} />
            <Route path="/auth/callback" element={<AuthCallback />} />
            <Route path="/debug" element={<AuthDebug />} />
            <Route path="/pending-approval" element={<PendingApproval />} />
            <Route path="*" element={<Navigate to="/auth" replace />} />
          </Routes>
        )}
      </div>
    </ErrorBoundary>
  );
}

export default App;