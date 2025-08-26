import { supabase } from '../lib/supabase';

/**
 * Simple auth service - plain JavaScript module (no React components)
 * Handles all authentication logic without React Context complexity
 */

class AuthService {
  constructor() {
    this.listeners = new Set();
    this.currentSession = null;
    this.currentUser = null;
    this.currentError = null;
    this.isInitialized = false;
  }

  /**
   * Add a listener for auth state changes
   * @param {Function} listener - Function to call when auth state changes
   */
  addListener(listener) {
    this.listeners.add(listener);
    
    // If already initialized, immediately call listener with current state
    if (this.isInitialized) {
      listener(this.currentSession, this.currentUser);
    }
    
    return () => {
      this.listeners.delete(listener);
    };
  }

  /**
   * Notify all listeners of auth state change
   */
  notifyListeners(source, authData = null) {
    this.listeners.forEach(listener => {
      try {
        if (authData) {
          // BLOCK 2: Pass enhanced data with role info and error
          listener(authData.session, authData.user, authData.roleData, authData.error || this.currentError);
        } else {
          // Original behavior for backward compatibility - include current error
          listener(this.currentSession, this.currentUser, null, this.currentError);
        }
      } catch (err) {
        console.error('AuthService: Listener error:', err);
      }
    });
  }

  /**
   * Set an authentication error
   */
  setAuthError(error, errorDescription = null) {
    this.currentError = {
      type: error,
      description: errorDescription,
      timestamp: new Date().toISOString()
    };
    this.notifyListeners('error');
  }

  /**
   * Clear the current authentication error
   */
  clearAuthError() {
    if (this.currentError) {
      this.currentError = null;
      this.notifyListeners('error-cleared');
    }
  }

  /**
   * Initialize auth service and set up Supabase listeners
   */
  async init() {
    if (this.isInitialized) {
      return;
    }


    try {
      // Get initial session
      const { data: { session }, error } = await supabase.auth.getSession();
      
      if (error) {
        console.error('AuthService: Initial session error:', error);
        throw error;
      }

      this.currentSession = session;
      this.currentUser = session?.user || null;
      this.isInitialized = true;

      // Set up Supabase auth state listener
      supabase.auth.onAuthStateChange((event, session) => {
        this.currentSession = session;
        this.currentUser = session?.user || null;
        
        // Check if this is an authenticated session that needs role checking
        if ((event === 'SIGNED_IN' || event === 'INITIAL_SESSION') && session && session.user) {
          this.processAuthWithRole(session, session.user, `supabase-${event}`);
        } else {
          this.notifyListeners(`supabase-${event}`);
        }
      });

      // Notify initial listeners
      this.notifyListeners('init');

    } catch (err) {
      console.error('AuthService: Initialization failed:', err);
      throw err;
    }
  }

  /**
   * Sign in with OAuth provider
   */
  async signInWithProvider(providerName) {
    
    try {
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
      console.error(`AuthService: ${providerName} sign-in error:`, err);
      throw err;
    }
  }

  /**
   * Sign out current user
   */
  async signOut() {
    
    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      
      // State will be updated via Supabase listener
    } catch (err) {
      console.error('AuthService: Sign out error:', err);
      throw err;
    }
  }

  /**
   * BLOCK 2: Real Supabase role checking function
   * Queries the user_roles table for the authenticated user
   */
  async checkUserRole(userId) {
    try {
      const { data, error } = await supabase
        .from('user_roles')
        .select('*')
        .eq('user_id', userId);
      
      if (error) {
        console.error('AuthService: Supabase role query error:', error);
        return null;
      }
      
      if (data && data.length > 0) {
        return data[0];
      } else {
        return null;
      }
    } catch (err) {
      console.error('AuthService: Role check exception:', err);
      return null;
    }
  }

  /**
   * BLOCK 2: Enhanced auth processing with role checking
   */
  async processAuthWithRole(session, user, source) {
    if (session && user) {
      try {
        const roleData = await this.checkUserRole(user.id);
        this.notifyListeners(source, { session, user, roleData });
        return roleData;
      } catch (err) {
        console.error('AuthService: Role check failed:', err);
        this.notifyListeners(source, { session, user, roleData: null });
        return null;
      }
    } else {
      this.notifyListeners(source, { session, user, roleData: null });
      return null;
    }
  }

  /**
   * Get current auth state
   */
  getState() {
    return {
      session: this.currentSession,
      user: this.currentUser,
      error: this.currentError,
      isAuthenticated: !!(this.currentSession && this.currentUser),
      isInitialized: this.isInitialized
    };
  }
}

// Export singleton instance
export const authService = new AuthService();