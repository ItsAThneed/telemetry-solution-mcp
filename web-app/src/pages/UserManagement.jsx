import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthSimple';
import { supabase } from '../lib/supabase';

function UserManagement() {
  const { isAdmin } = useAuth();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (isAdmin) {
      fetchUsers();
    }
  }, [isAdmin]);

  const fetchUsers = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('user_roles')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setUsers(data || []);
    } catch (err) {
      console.error('Error fetching users:', err);
      setError('Failed to load users');
    } finally {
      setLoading(false);
    }
  };

  const updateUserRole = async (userId, newRole) => {
    try {
      const updates = {
        role: newRole,
        approved_at: newRole !== 'denied' ? new Date().toISOString() : null,
        approved_by: newRole !== 'denied' ? (await supabase.auth.getUser()).data.user?.id : null
      };

      const { error } = await supabase
        .from('user_roles')
        .update(updates)
        .eq('user_id', userId);

      if (error) throw error;

      // Refresh the users list
      fetchUsers();
    } catch (err) {
      console.error('Error updating user role:', err);
      setError('Failed to update user role');
    }
  };

  if (!isAdmin) {
    return (
      <div className="p-6">
        <div className="bg-red-50 border border-red-200 rounded-md p-4">
          <p className="text-red-800">Access denied. Admin privileges required.</p>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="p-6">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
        <p className="mt-2 text-gray-600">Loading users...</p>
      </div>
    );
  }

  return (
    <div className="p-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">User Management</h1>
        <p className="text-gray-600 mt-1">Manage user access and permissions</p>
      </div>

      {error && (
        <div className="mb-4 bg-red-50 border border-red-200 rounded-md p-4">
          <p className="text-red-800">{error}</p>
          <button 
            onClick={() => setError(null)}
            className="mt-2 text-sm text-red-600 underline"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="bg-white shadow overflow-hidden sm:rounded-md">
        <ul className="divide-y divide-gray-200">
          {users.map((user) => (
            <li key={user.id} className="px-6 py-4">
              <div className="flex items-center justify-between">
                <div className="flex-1">
                  <div className="flex items-center">
                    <p className="text-sm font-medium text-gray-900">
                      {user.email}
                    </p>
                    <span className={`ml-2 inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                      user.role === 'admin' 
                        ? 'bg-purple-100 text-purple-800'
                        : user.role === 'viewer'
                        ? 'bg-green-100 text-green-800'
                        : user.role === 'denied'
                        ? 'bg-red-100 text-red-800'
                        : 'bg-yellow-100 text-yellow-800'
                    }`}>
                      {user.role}
                    </span>
                  </div>
                  <div className="mt-1 text-sm text-gray-500">
                    <p>Joined: {new Date(user.created_at).toLocaleDateString()}</p>
                    {user.approved_at && (
                      <p>Approved: {new Date(user.approved_at).toLocaleDateString()}</p>
                    )}
                    {!user.approved_at && user.role !== 'denied' && (
                      <p className="text-yellow-600">Pending approval</p>
                    )}
                  </div>
                </div>
                
                <div className="flex space-x-2">
                  {user.role !== 'admin' && (
                    <button
                      onClick={() => updateUserRole(user.user_id, 'admin')}
                      className="px-3 py-1 bg-purple-600 text-white text-xs rounded hover:bg-purple-700"
                    >
                      Make Admin
                    </button>
                  )}
                  
                  {user.role !== 'viewer' && (
                    <button
                      onClick={() => updateUserRole(user.user_id, 'viewer')}
                      className="px-3 py-1 bg-green-600 text-white text-xs rounded hover:bg-green-700"
                    >
                      Approve
                    </button>
                  )}
                  
                  {user.role !== 'denied' && (
                    <button
                      onClick={() => updateUserRole(user.user_id, 'denied')}
                      className="px-3 py-1 bg-red-600 text-white text-xs rounded hover:bg-red-700"
                    >
                      Deny
                    </button>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
        
        {users.length === 0 && (
          <div className="px-6 py-4 text-center text-gray-500">
            No users found
          </div>
        )}
      </div>
    </div>
  );
}

export default UserManagement;