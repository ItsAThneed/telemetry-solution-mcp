import { createContext, useContext, useEffect, useState } from 'react';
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
    let isProcessingAuth = false;

    // Unified auth processing with race condition protection
    const processAuthState = async (session) => {
      if (isProcessingAuth) {
        return;
      }

      isProcessingAuth = true;

      try {
        if (!mounted) {
          return;
        }

        setSession(session);
        setUser(session?.user || null);
        setLoading(false);

      } catch (err) {
        if (mounted) {
          setError(err.message);
          setLoading(false);
        }
      } finally {
        isProcessingAuth = false;
      }
    };

    // BLOCK 1: Initialize auth
    const initAuthAndListen = async () => {
      try {
        const { data: { session }, error } = await supabase.auth.getSession();
        
        if (error) {
          if (mounted) {
            setError(error.message);
            setLoading(false);
          }
          return;
        }

        await processAuthState(session);
      } catch (err) {
        if (mounted) {
          setError(err.message);
          setLoading(false);
        }
      }
    };

    // Listen for auth state changes (OAuth callback will trigger this)
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (_, session) => {
      
      await processAuthState(session);
    });

    initAuthAndListen();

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

      if (error) throw error;
      return data;
    } catch (err) {
      setError(err.message || `Failed to sign in with ${providerName}`);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const signOut = async () => {
    try {
      setLoading(true);
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      setUser(null);
      setSession(null);
      setError(null);
    } catch (err) {
      setError('Failed to sign out');
    } finally {
      setLoading(false);
    }
  };

  const clearError = () => setError(null);

  // Basic auth state
  const isAuthenticated = !!session && !!user;

  const value = {
    user,
    session,
    loading,
    error,
    isAuthenticated,
    signInWithProvider,
    signOut,
    clearError
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};