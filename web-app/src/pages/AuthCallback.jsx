import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { authService } from '../services/authService';
import LoadingSpinner from '../components/LoadingSpinner';

const AuthCallback = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [authState, setAuthState] = useState(authService.getState());

  useEffect(() => {
    // Listen to auth state changes
    const unsubscribe = authService.addListener((session, user, roleData, error) => {
      setAuthState({
        session,
        user,
        roleData,
        error,
        isAuthenticated: !!(session && user),
        isInitialized: true
      });
    });

    return unsubscribe;
  }, []);

  useEffect(() => {
    // Check for auth errors in URL params
    const error = searchParams.get('error');
    const errorDescription = searchParams.get('error_description');

    if (error) {
      console.error('Auth callback error:', error, errorDescription);
      
      // Set the error in authService so it can be displayed on auth page
      let userFriendlyError = 'Authentication failed';
      if (error === 'server_error' && errorDescription?.includes('Database error saving new user')) {
        userFriendlyError = 'Access denied. You are not authorized to access this system.';
      } else if (errorDescription) {
        userFriendlyError = errorDescription;
      }
      
      authService.setAuthError(error, userFriendlyError);
      navigate('/auth');
      return;
    }

    // If authenticated, redirect to dashboard
    if (authState.isAuthenticated) {
      navigate('/dashboard');
      return;
    }

    // If initialized and not authenticated, redirect to auth page
    if (authState.isInitialized && !authState.isAuthenticated) {
      navigate('/auth');
    }
  }, [authState.isAuthenticated, authState.isInitialized, navigate, searchParams]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="text-center">
        <LoadingSpinner size="lg" message="Completing authentication..." />
        <p className="mt-4 text-sm text-gray-600">
          Please wait while we complete your sign-in process.
        </p>
      </div>
    </div>
  );
};

export default AuthCallback;