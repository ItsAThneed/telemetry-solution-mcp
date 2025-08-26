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

  // Check user role in Supabase with robust error handling
  const checkUserRole = async (userId) => {
    if (!userId) {
      console.warn('No userId provided to checkUserRole');
      return null;
    }

    try {
      console.log('Checking role for user:', userId);
      
      const { data, error } = await supabase
        .from('user_roles')
        .select('role, approved_at, approved_by, created_at')
        .eq('user_id', userId)
        .single();
      
      if (error) {
        console.error('Supabase role query error:', error);
        
        // If no role found, that's not necessarily an error - could be a new user
        if (error.code === 'PGRST116') {
          console.log('No role found for user - might be a new user');
          return null;
        }
        
        setRoleError(`Role check failed: ${error.message}`);
        return null;
      }
      
      console.log('Role data retrieved:', data);
      setRoleError(null); // Clear any previous role errors
      return data;
    } catch (err) {
      console.error('Unexpected error checking user role:', err);
      setRoleError(`Unexpected role check error: ${err.message}`);
      return null;
    }
  };

  useEffect(() => {
    let mounted = true;

    // Get initial session
    const getInitialSession = async () => {
      try {
        console.log('Getting initial session...');
        const { data: { session }, error } = await supabase.auth.getSession();
        
        if (error) {
          console.error('Error getting session:', error);
          setError(error.message);
          if (mounted) {
            setLoading(false);
          }
          return;
        }
        
        if (mounted) {
          console.log('Session retrieved:', session ? 'Found' : 'None');
          setSession(session);
          setUser(session?.user || null);
          
          // Check user role if we have a session
          if (session?.user) {
            console.log('User found, checking role...');
            const roleData = await checkUserRole(session.user.id);
            if (mounted) {
              setUserRole(roleData);
              console.log('Role set:', roleData);
            }
          } else {
            setUserRole(null);
          }
        }
      } catch (err) {
        console.error('Session initialization error:', err);
        if (mounted) {
          setError('Failed to initialize authentication');
        }
      } finally {
        if (mounted) {
          console.log('Initial session check complete');
          setLoading(false);
        }
      }
    };

    getInitialSession();

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        console.log('Auth state change:', event, session ? 'Session exists' : 'No session');
        
        if (mounted) {
          setSession(session);
          setUser(session?.user || null);
          
          if (session?.user) {
            console.log('Auth change: Checking role for user...');
            const roleData = await checkUserRole(session.user.id);
            setUserRole(roleData);
          } else {
            console.log('Auth change: No user, clearing role');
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
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      
      // Clear state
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

  // Authorization helpers with fallbacks
  const isAuthenticated = !!session && !!user;
  const hasRoleData = userRole !== null;
  const isAuthorized = isAuthenticated && hasRoleData && userRole.role !== 'denied';
  const isAdmin = isAuthorized && userRole?.role === 'admin';
  const isPendingApproval = isAuthenticated && (!hasRoleData || !userRole?.approved_at);

  // Debug info
  const debugInfo = {
    isAuthenticated,
    hasRoleData,
    userRole: userRole?.role || 'none',
    isPendingApproval,
    isAuthorized,
    isAdmin,
    userId: user?.id || 'none',
    email: user?.email || 'none'
  };

  console.log('Auth state:', debugInfo);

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
    debugInfo // Remove this in production
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};