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

  // Check user role in Supabase
  const checkUserRole = async (userId) => {
    try {
      const { data, error } = await supabase
        .from('user_roles')
        .select('role, approved_at')
        .eq('user_id', userId)
        .single();
      
      if (error) {
        console.error('Error checking user role:', error);
        return null;
      }
      
      return data;
    } catch (err) {
      console.error('Role check error:', err);
      return null;
    }
  };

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
        
        if (mounted && session) {
          setSession(session);
          setUser(session.user);
          
          // Check user role
          const roleData = await checkUserRole(session.user.id);
          setUserRole(roleData);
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
        if (mounted) {
          setSession(session);
          setUser(session?.user || null);
          
          if (session?.user) {
            const roleData = await checkUserRole(session.user.id);
            setUserRole(roleData);
          } else {
            setUserRole(null);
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
    } catch (err) {
      console.error('Sign out error:', err);
      setError('Failed to sign out');
    } finally {
      setLoading(false);
    }
  };

  // Authorization helpers
  const isAuthenticated = !!session && !!user;
  const isAuthorized = isAuthenticated && userRole && userRole.role !== 'denied';
  const isAdmin = isAuthorized && userRole?.role === 'admin';
  const isPendingApproval = isAuthenticated && (!userRole || !userRole.approved_at);

  const value = {
    user,
    session,
    userRole,
    loading,
    error,
    isAuthenticated,
    isAuthorized,
    isAdmin,
    isPendingApproval,
    signInWithProvider,
    signOut,
    checkUserRole
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};