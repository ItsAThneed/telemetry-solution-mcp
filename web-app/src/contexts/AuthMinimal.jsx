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

    const initAuth = async () => {
      try {
        console.log('=== AuthMinimal: Starting initialization...');
        
        const { data: { session }, error } = await supabase.auth.getSession();
        console.log('=== AuthMinimal: Session result:', { session: !!session, error });
        
        if (error) {
          console.error('=== AuthMinimal: Session error:', error);
          setError(error.message);
        }

        if (mounted) {
          setSession(session);
          setUser(session?.user || null);
          console.log('=== AuthMinimal: State updated, setting loading to false');
        }
      } catch (err) {
        console.error('=== AuthMinimal: Init error:', err);
        if (mounted) setError(err.message);
      } finally {
        if (mounted) {
          console.log('=== AuthMinimal: Initialization complete, loading = false');
          setLoading(false);
        }
      }
    };

    initAuth();

    // Auth state listener
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        console.log('=== AuthMinimal: Auth state changed:', event);
        
        if (mounted) {
          setSession(session);
          setUser(session?.user || null);
          if (loading) setLoading(false);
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
          redirectTo: `${window.location.origin}/debug`,
        },
      });

      if (error) throw error;
      return data;
    } catch (err) {
      console.error(`${providerName} sign in error:`, err);
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const signOut = async () => {
    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
    } catch (err) {
      console.error('Sign out error:', err);
      setError('Failed to sign out');
    }
  };

  const clearError = () => setError(null);

  // Basic auth without roles
  const isAuthenticated = !!session && !!user;

  const value = {
    user,
    session,
    loading,
    error,
    isAuthenticated,
    isAuthorized: isAuthenticated, // Simple: authenticated = authorized
    isAdmin: false, // No role checking for now
    isPendingApproval: false,
    signInWithProvider,
    signOut,
    clearError
  };

  console.log('=== AuthMinimal: Current state:', { 
    loading, 
    isAuthenticated, 
    email: user?.email || 'none' 
  });

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};