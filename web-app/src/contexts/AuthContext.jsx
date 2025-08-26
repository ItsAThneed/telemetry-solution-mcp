import React, { createContext, useContext, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

const AuthContext = createContext({});

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let mounted = true;

    // Get initial session
    const getInitialSession = async () => {
      try {
        const { data: { session }, error } = await supabase.auth.getSession();
        
        if (error) {
          console.error('Error getting session:', error);
          setError(error.message);
        }
        
        if (mounted) {
          setSession(session);
          setUser(session?.user || null);
        }
      } catch (err) {
        console.error('Session initialization error:', err);
        if (mounted) {
          setError('Failed to initialize authentication');
        }
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    };

    getInitialSession();

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        console.log('Auth state change:', event, session?.user?.email);
        
        if (mounted) {
          setSession(session);
          setUser(session?.user || null);
          setLoading(false);
          setError(null);
          
          // Handle specific auth events
          if (event === 'SIGNED_OUT') {
            // Clear any cached data
            localStorage.removeItem('telemetry_dashboard_preferences');
          }
        }
      }
    );

    return () => {
      mounted = false;
      subscription?.unsubscribe();
    };
  }, []);

  const signInWithProvider = async (providerName) => {
    try {
      setLoading(true);
      setError(null);

      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: providerName,
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
          queryParams: {
            access_type: 'offline',
            prompt: 'consent',
          },
        },
      });

      if (error) {
        throw error;
      }

      return data;
    } catch (err) {
      console.error(`${providerName} sign in error:`, err);
      setError(err.message || `Failed to sign in with ${providerName}`);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const signOut = async () => {
    try {
      setLoading(true);
      setError(null);

      const { error } = await supabase.auth.signOut();
      
      if (error) {
        throw error;
      }

      // Clear local state
      setUser(null);
      setSession(null);
      
      // Clear cached data
      localStorage.removeItem('telemetry_dashboard_preferences');
      
    } catch (err) {
      console.error('Sign out error:', err);
      setError(err.message || 'Failed to sign out');
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const clearError = () => {
    setError(null);
  };

  // Computed values
  const isAuthenticated = !!user;
  const userEmail = user?.email;
  const userName = user?.user_metadata?.full_name || user?.user_metadata?.name || userEmail;
  const userAvatar = user?.user_metadata?.avatar_url || user?.user_metadata?.picture;
  const authProvider = user?.app_metadata?.provider;

  const value = {
    // State
    user,
    session,
    loading,
    error,
    isAuthenticated,
    
    // User info
    userEmail,
    userName,
    userAvatar,
    authProvider,
    
    // Methods
    signInWithProvider,
    signOut,
    clearError,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};