import React from 'react';
import { useAuth } from './contexts/AuthSimple';

function TestAuth() {
  const { loading, session, error, isAuthenticated, userRole, isAdmin } = useAuth();

  console.log('=== TestAuth using AuthSimple context (with role-based auth) ===');
  console.log('Loading:', loading);
  console.log('Session:', !!session);
  console.log('Error:', error);
  console.log('Auth state:', { isAuthenticated, userRole: userRole?.role || 'none', isAdmin });

  if (loading) {
    return (
      <div style={{ padding: '20px', fontFamily: 'Arial' }}>
        <h1>Loading from AuthSimple (with roles)...</h1>
        <p>Waiting for AuthSimple context to finish loading...</p>
        <p style={{ color: 'orange' }}>If stuck here, role checking function has an issue</p>
      </div>
    );
  }

  return (
    <div style={{ padding: '20px', fontFamily: 'Arial' }}>
      <h1>AuthSimple Context Working (Role-based Auth)!</h1>
      
      {error && (
        <div style={{ background: '#ffebee', padding: '10px', marginBottom: '20px' }}>
          <strong>Error:</strong> {error}
        </div>
      )}
      
      <div style={{ background: '#e8f5e8', padding: '10px', marginBottom: '20px' }}>
        <h3>Auth Status from Context:</h3>
        <p><strong>Authenticated:</strong> {isAuthenticated ? 'Yes' : 'No'}</p>
        <p><strong>Role:</strong> {userRole?.role || 'none'}</p>
        <p><strong>Admin:</strong> {isAdmin ? 'Yes' : 'No'}</p>
        {session && (
          <>
            <p><strong>User ID:</strong> {session.user.id}</p>
            <p><strong>Email:</strong> {session.user.email}</p>
          </>
        )}
      </div>
    </div>
  );
}

export default TestAuth;