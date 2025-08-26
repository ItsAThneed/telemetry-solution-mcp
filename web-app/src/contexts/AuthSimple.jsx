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
  console.log('🏗️ AuthProvider: Component mounting');
  
  const [user, setUser] = useState(null);
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  console.log('🏗️ AuthProvider: State initialized', { loading, hasUser: !!user, hasSession: !!session });

  useEffect(() => {
    console.log('🏗️ AuthProvider: useEffect starting');
    let mounted = true;
    let isProcessingAuth = false;

    // Unified auth processing with race condition protection
    const processAuthState = async (session, source) => {
      if (isProcessingAuth) {
        console.log(`⏭️ RACE PROTECTION: Auth processing in progress, skipping ${source}`);
        return;
      }

      isProcessingAuth = true;
      console.log(`📡 PROCESSING: Starting auth processing from ${source}`);

      try {
        if (!mounted) {
          console.log(`📡 PROCESSING: Component unmounted, aborting ${source}`);
          return;
        }

        console.log(`📡 PROCESSING: Setting auth state from ${source}`, {
          hasSession: !!session,
          userId: session?.user?.id || 'none',
          email: session?.user?.email || 'none'
        });

        setSession(session);
        setUser(session?.user || null);
        setLoading(false);

        console.log(`✅ PROCESSING: Completed auth processing from ${source}`);
      } catch (err) {
        console.error(`❌ PROCESSING: Error in ${source}:`, err);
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
        console.log('📡 BLOCK 1: Getting initial session...');
        const { data: { session }, error } = await supabase.auth.getSession();
        
        if (error) {
          console.error('📡 BLOCK 1: Session error:', error);
          if (mounted) {
            setError(error.message);
            setLoading(false);
          }
          return;
        }

        await processAuthState(session, 'init');
      } catch (err) {
        console.error('📡 BLOCK 1: Init error:', err);
        if (mounted) {
          setError(err.message);
          setLoading(false);
        }
      }
    };

    // Listen for auth state changes (OAuth callback will trigger this)
    console.log('📡 BLOCK 1: Setting up auth state listener');
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      console.log('📡 BLOCK 1: Auth state changed!', { 
        event, 
        hasSession: !!session,
        userId: session?.user?.id || 'none',
        email: session?.user?.email || 'none'
      });
      
      await processAuthState(session, `event-${event}`);
    });

    initAuthAndListen();

    return () => {
      console.log('📡 BLOCK 1: Cleaning up');
      mounted = false;
      subscription?.unsubscribe();
    };
  }, []);

  const signInWithProvider = async (providerName) => {
    console.log(`🔐 signInWithProvider: Starting ${providerName} sign-in`);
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
      console.log(`🔐 signInWithProvider: ${providerName} OAuth initiated successfully`);
      return data;
    } catch (err) {
      console.error(`🔐 signInWithProvider: ${providerName} error:`, err);
      setError(err.message || `Failed to sign in with ${providerName}`);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const signOut = async () => {
    console.log('🔐 signOut: Starting sign out');
    try {
      setLoading(true);
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      
      console.log('🔐 signOut: Clearing state');
      setUser(null);
      setSession(null);
      setError(null);
    } catch (err) {
      console.error('🔐 signOut: Error:', err);
      setError('Failed to sign out');
    } finally {
      setLoading(false);
    }
  };

  const clearError = () => setError(null);

  // Basic auth state
  const isAuthenticated = !!session && !!user;

  console.log('🏗️ AuthProvider: Current state', {
    loading,
    isAuthenticated,
    userId: user?.id || 'none',
    email: user?.email || 'none',
    hasError: !!error
  });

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