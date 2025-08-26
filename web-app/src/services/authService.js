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
    console.log('🎯 AuthService: Adding auth state listener');
    this.listeners.add(listener);
    
    // If already initialized, immediately call listener with current state
    if (this.isInitialized) {
      listener(this.currentSession, this.currentUser);
    }
    
    return () => {
      console.log('🎯 AuthService: Removing auth state listener');
      this.listeners.delete(listener);
    };
  }

  /**
   * Notify all listeners of auth state change
   */
  notifyListeners(source, authData = null) {
    console.log(`🎯 AuthService: Notifying ${this.listeners.size} listeners from ${source}`);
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
        console.error('🎯 AuthService: Listener error:', err);
      }
    });
  }

  /**
   * Set an authentication error
   */
  setAuthError(error, errorDescription = null) {
    console.log('🚨 AuthService: Setting auth error:', error, errorDescription);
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
      console.log('🧹 AuthService: Clearing auth error');
      this.currentError = null;
      this.notifyListeners('error-cleared');
    }
  }

  /**
   * Initialize auth service and set up Supabase listeners
   */
  async init() {
    if (this.isInitialized) {
      console.log('🎯 AuthService: Already initialized, skipping');
      return;
    }

    console.log('🎯 AuthService: Initializing...');

    try {
      // Get initial session
      console.log('🎯 AuthService: Getting initial session');
      const { data: { session }, error } = await supabase.auth.getSession();
      
      if (error) {
        console.error('🎯 AuthService: Initial session error:', error);
        throw error;
      }

      console.log('🎯 AuthService: Initial session retrieved', {
        hasSession: !!session,
        userId: session?.user?.id || 'none',
        email: session?.user?.email || 'none'
      });

      this.currentSession = session;
      this.currentUser = session?.user || null;
      this.isInitialized = true;

      // Set up Supabase auth state listener
      console.log('🎯 AuthService: Setting up Supabase listener');
      supabase.auth.onAuthStateChange((event, session) => {
        console.log('🎯 AuthService: Supabase auth state changed', {
          event,
          hasSession: !!session,
          userId: session?.user?.id || 'none',
          email: session?.user?.email || 'none'
        });

        this.currentSession = session;
        this.currentUser = session?.user || null;
        
        // BLOCK 2: Check if this is an authenticated session that needs role checking
        if ((event === 'SIGNED_IN' || event === 'INITIAL_SESSION') && session && session.user) {
          console.log(`🎭 AuthService: BLOCK 2 - ${event} detected, triggering role check...`);
          
          // Trigger role checking asynchronously
          this.processAuthWithRole(session, session.user, `supabase-${event}`);
        } else {
          // For other events (sign out, etc.), notify normally
          console.log('🎯 AuthService: Normal event, notifying without role check');
          this.notifyListeners(`supabase-${event}`);
        }
      });

      // Notify initial listeners
      this.notifyListeners('init');

      console.log('🎯 AuthService: Initialization complete');
    } catch (err) {
      console.error('🎯 AuthService: Initialization failed:', err);
      throw err;
    }
  }

  /**
   * Sign in with OAuth provider
   */
  async signInWithProvider(providerName) {
    console.log(`🎯 AuthService: Starting ${providerName} sign-in`);
    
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
      
      console.log(`🎯 AuthService: ${providerName} OAuth initiated successfully`);
      return data;
    } catch (err) {
      console.error(`🎯 AuthService: ${providerName} sign-in error:`, err);
      throw err;
    }
  }

  /**
   * Sign out current user
   */
  async signOut() {
    console.log('🎯 AuthService: Starting sign out');
    
    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      
      console.log('🎯 AuthService: Sign out successful');
      // State will be updated via Supabase listener
    } catch (err) {
      console.error('🎯 AuthService: Sign out error:', err);
      throw err;
    }
  }

  /**
   * BLOCK 2: Real Supabase role checking function
   * Queries the user_roles table for the authenticated user
   */
  async checkUserRole(userId) {
    console.log(`🎭 AuthService: BLOCK 2 - Starting REAL role check for user: ${userId}`);
    
    try {
      console.log('🎭 AuthService: BLOCK 2 - Querying user_roles table...');
      
      const { data, error } = await supabase
        .from('user_roles')
        .select('*')
        .eq('user_id', userId);
      
      if (error) {
        console.error('🎭 AuthService: BLOCK 2 - Supabase role query error:', error);
        return null;
      }
      
      if (data && data.length > 0) {
        console.log('🎭 AuthService: BLOCK 2 - Role found in database:', data[0]);
        return data[0];
      } else {
        console.log('🎭 AuthService: BLOCK 2 - No role record found for user');
        return null;
      }
    } catch (err) {
      console.error('🎭 AuthService: BLOCK 2 - Role check exception:', err);
      return null;
    }
  }

  /**
   * BLOCK 2: Enhanced auth processing with role checking
   */
  async processAuthWithRole(session, user, source) {
    console.log(`🎭 AuthService: BLOCK 2 - Processing auth with role from ${source}`);
    
    if (session && user) {
      console.log('🎭 AuthService: BLOCK 2 - User authenticated, checking role...');
      
      try {
        const roleData = await this.checkUserRole(user.id);
        console.log('🎭 AuthService: BLOCK 2 - Role check completed:', roleData);
        
        // Notify listeners with role data
        console.log('🎭 AuthService: BLOCK 2 - Notifying listeners with role data');
        this.notifyListeners(source, { session, user, roleData });
        
        return roleData;
      } catch (err) {
        console.error('🎭 AuthService: BLOCK 2 - Role check failed:', err);
        
        // Notify listeners without role data
        console.log('🎭 AuthService: BLOCK 2 - Notifying listeners without role data');
        this.notifyListeners(source, { session, user, roleData: null });
        
        return null;
      }
    } else {
      console.log('🎭 AuthService: BLOCK 2 - No user session, skipping role check');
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