/**
 * Supabase Authentication Middleware
 * 
 * Validates Supabase access tokens for dashboard routes.
 * Separate from API key authentication to avoid conflicts.
 */

const { createClient } = require('@supabase/supabase-js');

// Initialize Supabase client for token validation
const supabase = createClient(
  process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL,
  process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY
);

/**
 * Supabase Authentication Middleware for Dashboard Routes
 * 
 * Validates Supabase access tokens and extracts user information.
 * Used specifically for dashboard/viewer endpoints.
 * 
 * @param {Request} req - Express request object
 * @param {Response} res - Express response object
 * @param {Function} next - Express next function
 */
const supabaseAuthMiddleware = async (req, res, next) => {
  try {
    // Extract Authorization header
    const authHeader = req.headers.authorization;
    
    if (!authHeader) {
      return res.status(401).json({
        success: false,
        error: 'Authorization header required',
        code: 'SUPABASE_AUTH_MISSING_HEADER'
      });
    }

    // Validate Bearer token format
    const tokenMatch = authHeader.match(/^Bearer\s+(.+)$/);
    if (!tokenMatch) {
      return res.status(401).json({
        success: false,
        error: 'Invalid authorization format. Use: Bearer <access-token>',
        code: 'SUPABASE_AUTH_INVALID_FORMAT'
      });
    }

    const accessToken = tokenMatch[1];

    // Validate token with Supabase
    const { data: { user }, error } = await supabase.auth.getUser(accessToken);
    
    if (error || !user) {
      if (process.env.NODE_ENV === 'development') {
        console.warn(`🔒 Invalid Supabase token from IP: ${req.ip}, Error: ${error?.message || 'Unknown'}`);
      }
      
      return res.status(401).json({
        success: false,
        error: 'Invalid or expired access token',
        code: 'SUPABASE_AUTH_INVALID_TOKEN'
      });
    }

    // Add user info to request for role checking and logging
    req.user = user;
    req.accessToken = accessToken;

    // Log successful authentication in development
    if (process.env.NODE_ENV === 'development') {
      console.log(`🔐 Dashboard authenticated: ${user.email} (${user.id})`);
    }

    // Check user role in user_roles table (optional - for future role-based access)
    // For now, all authenticated users can access dashboard
    
    next();
  } catch (error) {
    console.error('❌ Supabase authentication error:', error);
    
    return res.status(500).json({
      success: false,
      error: 'Authentication processing failed',
      code: 'SUPABASE_AUTH_PROCESSING_ERROR'
    });
  }
};

/**
 * Optional role-based authorization middleware
 * Can be chained after supabaseAuthMiddleware for additional security
 */
const requireRole = (allowedRoles = []) => {
  return async (req, res, next) => {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: 'User not authenticated',
          code: 'SUPABASE_AUTH_NO_USER'
        });
      }

      // For now, allow all authenticated users
      // In the future, check user_roles table:
      /*
      const { data: roleData, error } = await supabase
        .from('user_roles')
        .select('role, approved_at')
        .eq('user_id', req.user.id)
        .single();
      
      if (error || !roleData || !roleData.approved_at) {
        return res.status(403).json({
          success: false,
          error: 'Access denied - no approved role',
          code: 'SUPABASE_AUTH_NO_ROLE'
        });
      }

      if (!allowedRoles.includes(roleData.role)) {
        return res.status(403).json({
          success: false,
          error: 'Access denied - insufficient permissions',
          code: 'SUPABASE_AUTH_INSUFFICIENT_ROLE'
        });
      }
      
      req.userRole = roleData.role;
      */
      
      next();
    } catch (error) {
      console.error('❌ Role check error:', error);
      
      return res.status(500).json({
        success: false,
        error: 'Role verification failed',
        code: 'SUPABASE_AUTH_ROLE_ERROR'
      });
    }
  };
};

module.exports = {
  supabaseAuthMiddleware,
  requireRole
};