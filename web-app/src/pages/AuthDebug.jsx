import React, { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

const AuthDebug = () => {
  const [sessionData, setSessionData] = useState(null);
  const [userRoleQuery, setUserRoleQuery] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const debugAuth = async () => {
      try {
        // Get current session
        const { data: { session }, error: sessionError } = await supabase.auth.getSession();
        
        console.log('=== SUPABASE SESSION DEBUG ===');
        console.log('Session:', session);
        console.log('Session Error:', sessionError);
        
        setSessionData({
          session,
          sessionError,
          user: session?.user || null,
          accessToken: session?.access_token || null,
          refreshToken: session?.refresh_token || null
        });

        // If we have a user, try to query their role
        if (session?.user?.id) {
          console.log('=== ATTEMPTING ROLE QUERY ===');
          console.log('User ID:', session.user.id);
          
          try {
            const { data: roleData, error: roleError } = await supabase
              .from('user_roles')
              .select('*')
              .eq('user_id', session.user.id);
            
            console.log('Role Query Result:', { roleData, roleError });
            
            setUserRoleQuery({
              roleData,
              roleError,
              queryAttempted: true
            });
          } catch (roleException) {
            console.log('Role Query Exception:', roleException);
            setUserRoleQuery({
              roleData: null,
              roleError: roleException.message,
              queryAttempted: true
            });
          }
        }
      } catch (error) {
        console.error('Debug error:', error);
      } finally {
        setLoading(false);
      }
    };

    debugAuth();
  }, []);

  if (loading) {
    return (
      <div style={{ padding: '20px', fontFamily: 'Arial' }}>
        <h1>🔍 Supabase Auth Debug</h1>
        <p>Loading authentication data...</p>
      </div>
    );
  }

  return (
    <div style={{ padding: '20px', fontFamily: 'Arial', lineHeight: '1.6' }}>
      <h1>🔍 Supabase Auth Debug</h1>
      
      {/* Session Information */}
      <div style={{ background: '#f0f8ff', padding: '15px', margin: '20px 0', border: '1px solid #ccc' }}>
        <h2>📋 Session Data</h2>
        <div><strong>Has Session:</strong> {sessionData?.session ? 'Yes' : 'No'}</div>
        <div><strong>Session Error:</strong> {sessionData?.sessionError ? sessionData.sessionError.message : 'None'}</div>
        
        {sessionData?.user && (
          <>
            <h3>👤 User Info</h3>
            <div><strong>User ID:</strong> {sessionData.user.id}</div>
            <div><strong>Email:</strong> {sessionData.user.email}</div>
            <div><strong>Provider:</strong> {sessionData.user.app_metadata?.provider}</div>
            <div><strong>Email Verified:</strong> {sessionData.user.email_confirmed_at ? 'Yes' : 'No'}</div>
            <div><strong>Created:</strong> {sessionData.user.created_at}</div>
          </>
        )}
        
        {sessionData?.accessToken && (
          <>
            <h3>🔑 Token Info</h3>
            <div><strong>Access Token:</strong> {sessionData.accessToken.substring(0, 20)}...</div>
            <div><strong>Has Refresh Token:</strong> {sessionData.refreshToken ? 'Yes' : 'No'}</div>
          </>
        )}
      </div>

      {/* Role Query Results */}
      <div style={{ background: '#fff5f5', padding: '15px', margin: '20px 0', border: '1px solid #ccc' }}>
        <h2>🎭 Role Query Debug</h2>
        
        {userRoleQuery?.queryAttempted ? (
          <>
            <div><strong>Query Attempted:</strong> Yes</div>
            <div><strong>Role Error:</strong> {userRoleQuery.roleError || 'None'}</div>
            <div><strong>Role Data:</strong> {userRoleQuery.roleData ? JSON.stringify(userRoleQuery.roleData, null, 2) : 'null'}</div>
            
            {userRoleQuery.roleError && (
              <div style={{ background: '#ffebee', padding: '10px', marginTop: '10px' }}>
                <strong>⚠️ Role Query Failed:</strong><br/>
                {userRoleQuery.roleError}
              </div>
            )}
          </>
        ) : (
          <div>No user found to query roles for</div>
        )}
      </div>

      {/* Raw Data Dump */}
      <div style={{ background: '#f9f9f9', padding: '15px', margin: '20px 0', border: '1px solid #ccc' }}>
        <h2>📊 Raw Data Dump</h2>
        <pre style={{ fontSize: '12px', overflow: 'auto' }}>
          {JSON.stringify({ sessionData, userRoleQuery }, null, 2)}
        </pre>
      </div>

      {/* Actions */}
      <div style={{ marginTop: '30px' }}>
        <button 
          onClick={() => window.location.href = '/auth'}
          style={{ padding: '10px 20px', marginRight: '10px', background: '#007bff', color: 'white', border: 'none', borderRadius: '4px' }}
        >
          🔙 Back to Auth
        </button>
        <button 
          onClick={() => window.location.reload()}
          style={{ padding: '10px 20px', background: '#28a745', color: 'white', border: 'none', borderRadius: '4px' }}
        >
          🔄 Reload Debug
        </button>
      </div>
    </div>
  );
};

export default AuthDebug;