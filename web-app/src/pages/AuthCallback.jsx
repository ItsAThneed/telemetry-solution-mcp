import React, { useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import LoadingSpinner from '../components/LoadingSpinner';

const AuthCallback = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { isAuthenticated, loading } = useAuth();

  useEffect(() => {
    // Check for auth errors
    const error = searchParams.get('error');
    const errorDescription = searchParams.get('error_description');

    if (error) {
      console.error('Auth callback error:', error, errorDescription);
      navigate('/auth', { 
        state: { 
          error: errorDescription || error 
        } 
      });
      return;
    }

    // If authenticated, redirect to dashboard
    if (isAuthenticated) {
      navigate('/dashboard');
      return;
    }

    // If still loading, wait for auth state to resolve
    if (!loading) {
      // If not loading and not authenticated, redirect to auth page
      navigate('/auth');
    }
  }, [isAuthenticated, loading, navigate, searchParams]);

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