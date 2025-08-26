import React, { Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './contexts/AuthContext';
import ErrorBoundary from './components/ErrorBoundary';
import LoadingSpinner from './components/LoadingSpinner';
import Layout from './components/Layout';
import AuthPage from './pages/AuthPage';
import AuthCallback from './pages/AuthCallback';

// Lazy load pages for better performance
const Dashboard = React.lazy(() => import('./pages/Dashboard'));
const AppAnalytics = React.lazy(() => import('./pages/AppAnalytics'));
const AppDetail = React.lazy(() => import('./pages/AppDetail'));
const IdentityAnalytics = React.lazy(() => import('./pages/IdentityAnalytics'));
const IdentityDetail = React.lazy(() => import('./pages/IdentityDetail'));
const SessionDetail = React.lazy(() => import('./pages/SessionDetail'));
const ErrorsPage = React.lazy(() => import('./pages/ErrorsPage'));
const Settings = React.lazy(() => import('./pages/Settings'));

// Protected Route wrapper
const ProtectedRoute = ({ children }) => {
  const { isAuthenticated, loading } = useAuth();
  
  if (loading) {
    return <LoadingSpinner />;
  }
  
  if (!isAuthenticated) {
    return <Navigate to="/auth" replace />;
  }
  
  return children;
};

// Public Route wrapper (redirects if authenticated)
const PublicRoute = ({ children }) => {
  const { isAuthenticated, loading } = useAuth();
  
  if (loading) {
    return <LoadingSpinner />;
  }
  
  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }
  
  return children;
};

function App() {
  const { loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-gray-50">
        <Routes>
          {/* Public routes */}
          <Route
            path="/auth"
            element={
              <PublicRoute>
                <AuthPage />
              </PublicRoute>
            }
          />
          <Route
            path="/auth/callback"
            element={
              <PublicRoute>
                <AuthCallback />
              </PublicRoute>
            }
          />

          {/* Protected routes with layout */}
          <Route
            path="/*"
            element={
              <ProtectedRoute>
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
                      
                      {/* 404 fallback */}
                      <Route path="*" element={<Navigate to="/dashboard" replace />} />
                    </Routes>
                  </Suspense>
                </Layout>
              </ProtectedRoute>
            }
          />
        </Routes>
      </div>
    </ErrorBoundary>
  );
}

export default App;