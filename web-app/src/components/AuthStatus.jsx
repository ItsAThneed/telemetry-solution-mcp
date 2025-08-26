import { useAuth } from '../contexts/AuthSimple';

/**
 * AuthStatus component for debugging and showing current authentication state
 * Only visible in development mode or when debug is enabled
 */
const AuthStatus = ({ showDebug = false }) => {
  const { user, session, isAuthenticated, loading, userRole, isAdmin } = useAuth();

  // Only show in development or when explicitly enabled
  const shouldShow = import.meta.env.DEV || import.meta.env.VITE_ENABLE_DEBUG_MODE === 'true' || showDebug;
  
  if (!shouldShow) return null;

  return (
    <div className="fixed bottom-4 right-4 bg-gray-900 text-white p-3 rounded-lg text-xs max-w-sm z-50 opacity-80">
      <div className="font-bold mb-2">Auth Status (Debug)</div>
      
      <div className="space-y-1">
        <div>Status: 
          <span className={`ml-1 px-2 py-0.5 rounded text-xs ${
            isAuthenticated ? 'bg-green-600' : 'bg-red-600'
          }`}>
            {loading ? 'Loading...' : isAuthenticated ? 'Authenticated' : 'Not Authenticated'}
          </span>
        </div>
        
        {user && (
          <>
            <div>Email: {user.email}</div>
            <div>Provider: {user.app_metadata?.provider}</div>
            <div>Role: {userRole?.role || 'none'}</div>
            <div>Admin: {isAdmin ? '✓' : '✗'}</div>
          </>
        )}
        
        {session && (
          <div>Token: {session.access_token ? '✓ Present' : '✗ Missing'}</div>
        )}
      </div>
    </div>
  );
};

export default AuthStatus;