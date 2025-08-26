import { useAuth } from '../contexts/AuthContext';
import { useApi } from '../contexts/ApiContext';

/**
 * AuthStatus component for debugging and showing current authentication state
 * Only visible in development mode or when debug is enabled
 */
const AuthStatus = ({ showDebug = false }) => {
  const { user, session, isAuthenticated, loading } = useAuth();
  const { auth } = useApi();

  // Only show in development or when explicitly enabled
  const shouldShow = import.meta.env.DEV || import.meta.env.VITE_ENABLE_DEBUG_MODE === 'true' || showDebug;
  
  if (!shouldShow) return null;

  const sessionInfo = auth.getSessionInfo();
  const isExpiring = auth.isSessionExpiring();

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
        
        {sessionInfo.user && (
          <>
            <div>User: {sessionInfo.user.name}</div>
            <div>Email: {sessionInfo.user.email}</div>
            <div>Provider: {sessionInfo.user.provider}</div>
          </>
        )}
        
        {session && (
          <>
            <div>Token: {session.access_token ? '✓ Present' : '✗ Missing'}</div>
            <div className={isExpiring ? 'text-yellow-300' : ''}>
              Expires: {isExpiring ? '⚠️ Soon' : '✓ Valid'}
            </div>
          </>
        )}
        
        <div>API Ready: {auth.isReady() ? '✓' : '✗'}</div>
      </div>
    </div>
  );
};

export default AuthStatus;