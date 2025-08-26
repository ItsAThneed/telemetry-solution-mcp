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
  const [userRole, setUserRole] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [roleError, setRoleError] = useState(null);

  // Simple role check with timeout and better error handling
  const checkUserRole = async (userId) => {
    if (!userId) {
      console.warn('No userId provided to checkUserRole');
      return null;
    }

    console.log('=== Starting role check for user:', userId);
    
    try {
      // Set a timeout to prevent hanging
      const timeoutPromise = new Promise((_, reject) => 
        setTimeout(() => reject(new Error('Role check timeout')), 10000)
      );

      const queryPromise = supabase
        .from('user_roles')
        .select('role, approved_at, approved_by, created_at')
        .eq('user_id', userId)
        .single();

      console.log('Executing Supabase query...');
      
      const { data, error } = await Promise.race([queryPromise, timeoutPromise]);
      
      console.log('=== Query completed');
      console.log('Data:', data);
      console.log('Error:', error);
      
      if (error) {
        if (error.code === 'PGRST116') {
          console.log('No role found - user needs to be added to user_roles table');
          return null;
        }
        
        console.error('Supabase role query error:', error);
        setRoleError(`Role check failed: ${error.message}`);
        return null;
      }
      
      console.log('=== Role check successful:', data);
      setRoleError(null);
      return data;
    } catch (err) {
      console.error('=== Role check failed with error:', err);
      setRoleError(`Role check error: ${err.message}`);
      return null;
    }
  };

  useEffect(() => {
    let mounted = true;
    let timeoutId;

    const getInitialSession = async () => {
      try {
        console.log('=== Getting initial session');
        
        // Set a fallback timeout to prevent infinite loading
        timeoutId = setTimeout(() => {
          if (mounted && loading) {
            console.error('=== Session initialization timeout - forcing loading to false');
            setLoading(false);
            setError('Session initialization timed out');
          }
        }, 15000);

        const { data: { session }, error } = await supabase.auth.getSession();
        
        if (error) {
          console.error('Error getting session:', error);
          setError(error.message);
          if (mounted) setLoading(false);
          return;
        }
        
        console.log('=== Session result:', session ? 'Session found' : 'No session');
        
        if (mounted) {
          setSession(session);
          setUser(session?.user || null);
          
          if (session?.user) {
            console.log('=== User found, checking role...');
            try {
              const roleData = await checkUserRole(session.user.id);
              if (mounted) {
                console.log('=== Setting role data:', roleData);
                setUserRole(roleData);
              }
            } catch (roleErr) {
              console.error('=== Role check failed:', roleErr);
              if (mounted) {
                setUserRole(null);
                setRoleError(`Role check failed: ${roleErr.message}`);
              }
            }
          } else {
            setUserRole(null);
          }
        }
      } catch (err) {
        console.error('=== Session initialization error:', err);
        if (mounted) {
          setError('Failed to initialize authentication');
        }
      } finally {
        if (timeoutId) clearTimeout(timeoutId);
        if (mounted) {
          console.log('=== Setting loading to false');
          setLoading(false);
        }
      }
    };

    getInitialSession();

    // Auth state change listener
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        console.log('=== Auth state change:', event);
        
        if (mounted) {
          setSession(session);
          setUser(session?.user || null);
          
          if (session?.user) {
            try {
              const roleData = await checkUserRole(session.user.id);
              setUserRole(roleData);
            } catch (roleErr) {
              console.error('Auth state change role error:', roleErr);
              setUserRole(null);
            }
          } else {
            setUserRole(null);
            setRoleError(null);
          }
          
          if (loading) {
            setLoading(false);
          }
        }
      }
    );

    return () => {
      mounted = false;
      if (timeoutId) clearTimeout(timeoutId);
      subscription?.unsubscribe();
    };
  }, []);

  const signInWithProvider = async (providerName) => {
    try {
      setLoading(true);
      setError(null);
      setRoleError(null);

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
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      
      setUser(null);
      setSession(null);
      setUserRole(null);
      setError(null);
      setRoleError(null);
    } catch (err) {
      console.error('Sign out error:', err);
      setError('Failed to sign out');
    } finally {
      setLoading(false);
    }
  };

  const clearError = () => {
    setError(null);
    setRoleError(null);
  };

  // Authorization helpers
  const isAuthenticated = !!session && !!user;
  const hasRoleData = userRole !== null;
  const isAuthorized = isAuthenticated && hasRoleData && userRole.role !== 'denied';
  const isAdmin = isAuthorized && userRole?.role === 'admin';
  const isPendingApproval = isAuthenticated && (!hasRoleData || !userRole?.approved_at);

  // Debug state
  const debugState = {
    loading,
    isAuthenticated,
    hasRoleData,
    userRole: userRole?.role || 'none',
    isPendingApproval,
    isAuthorized,
    isAdmin,
    userId: user?.id || 'none',
    email: user?.email || 'none',
    error,
    roleError
  };

  console.log('=== Auth Debug State:', debugState);

  const value = {
    user,
    session,
    userRole,
    loading,
    error,
    roleError,
    isAuthenticated,
    isAuthorized,
    isAdmin,
    isPendingApproval,
    signInWithProvider,
    signOut,
    clearError,
    checkUserRole,
    debugState
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};