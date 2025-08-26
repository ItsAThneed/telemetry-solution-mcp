#!/usr/bin/env node

// Test the exact user_roles query that's failing with infinite recursion
const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = 'https://mrfvkwhvmvzirfrdmfdc.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1yZnZrd2h2bXZ6aXJmcmRtZmRjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTYxNzcwOTQsImV4cCI6MjA3MTc1MzA5NH0.3qJSsp4385RaOTBfVnIttMy_Fe4rzL3eo_nKErOMitE';

const supabase = createClient(supabaseUrl, supabaseKey);

const testUserId = 'c6825298-98c0-4a4f-89a9-ce64ebafd549';

async function testQueries() {
  console.log('🧪 TESTING SUPABASE USER_ROLES QUERIES WITH AUTH SESSION');
  console.log('========================================================');
  console.log(`Testing with user_id: ${testUserId}`);
  
  // Try to use the same session from browser
  const browserSession = 'eyJhbGciOiJIUzI1NiIsImtpZCI6ImFROXZnUmZsUVNvaEYveUsiLCJ0eXAiOiJKV1QifQ.eyJpc3MiOiJodHRwczovL21yZnZrd2h2bXZ6aXJmcmRtZmRjLnN1cGFiYXNlLmNvL2F1dGgvdjEiLCJzdWIiOiJjNjgyNTI5OC05OGMwLTRhNGYtODlhOS1jZTY0ZWJhZmQ1NDkiLCJhdWQiOiJhdXRoZW50aWNhdGVkIiwiZXhwIjoxNzU2MjQ1MTQ4LCJpYXQiOjE3NTYyNDE1NDgsImVtYWlsIjoiamdyb3ZlckBnbWFpbC5jb20iLCJwaG9uZSI6IiIsImFwcF9tZXRhZGF0YSI6eyJwcm92aWRlciI6Imdvb2dsZSIsInByb3ZpZGVycyI6WyJnb29nbGUiLCJnaXRodWIiXX0sInVzZXJfbWV0YWRhdGEiOnsiYXZhdGFyX3VybCI6Imh0dHBzOi8vbGgzLmdvb2dsZXVzZXJjb250ZW50LmNvbS9hL0FDZzhvY0pvcVRRZmN6bDg5LWE4cnhFVUN1WjdpVE5TY0NYbnkwRlg4UklMamVLNVhtdk1yUT1zOTYtYyIsImVtYWlsIjoiamdyb3ZlckBnbWFpbC5jb20iLCJlbWFpbF92ZXJpZmllZCI6dHJ1ZSwiZnVsbF9uYW1lIjoiSm9uYXRoYW4gR3JvdmVyIiwiaXNzIjoiaHR0cHM6Ly9hY2NvdW50cy5nb29nbGUuY29tIiwibmFtZSI6IkpvbmF0aGFuIEdyb3ZlciIsInBob25lX3ZlcmlmaWVkIjpmYWxzZSwicGljdHVyZSI6Imh0dHBzOi8vbGgzLmdvb2dsZXVzZXJjb250ZW50LmNvbS9hL0FDZzhvY0pvcVRRZmN6bDg5LWE4cnhFVUN1WjdpVE5TY0NYbnkwRlg4UklMamVLNVhtdk1yUT1zOTYtYyIsInByZWZlcnJlZF91c2VybmFtZSI6Ikl0c0FUaG5lZWQiLCJwcm92aWRlcl9pZCI6IjEwMDg1NjYzNzcxNDA2NzQ4NjY4MiIsInN1YiI6IjEwMDg1NjYzNzcxNDA2NzQ4NjY4MiIsInVzZXJfbmFtZSI6Ikl0c0FUaG5lZWQifSwicm9sZSI6ImF1dGhlbnRpY2F0ZWQiLCJhYWwiOiJhYWwxIiwiYW1yIjpbeyJtZXRob2QiOiJvYXV0aCIsInRpbWVzdGFtcCI6MTc1NjI0MTU0OH1dLCJzZXNzaW9uX2lkIjoiYzA1ZmM2ZDQtMWEyYy00NWYwLWEzNjUtMTFmYjM5YmZiYTM4IiwiaXNfYW5vbnltb3VzIjpmYWxzZX0.bLYMIxz9mCMoI4p83IC7J67ysuTeeE1Yp93WPW60pxA';
  
  await supabase.auth.setSession({
    access_token: browserSession,
    refresh_token: '6ovkokif73td'
  });
  
  console.log('Set browser session, checking auth...');
  const authCheck = await supabase.auth.getUser();
  console.log('Auth after setting session:', authCheck.data.user ? 'Authenticated' : 'Not authenticated');
  console.log('');

  // Test 1: Basic select all from user_roles (no WHERE clause)
  console.log('📋 TEST 1: SELECT * FROM user_roles (no filters)');
  try {
    const { data, error } = await supabase
      .from('user_roles')
      .select('*');
    
    console.log('✅ Success:', data ? `Found ${data.length} records` : 'No records');
    if (data && data.length > 0) {
      console.log('   Sample record:', JSON.stringify(data[0], null, 2));
    }
  } catch (err) {
    console.log('❌ Error:', err.message);
  }
  console.log('');

  // Test 2: The exact failing query
  console.log('📋 TEST 2: The exact failing query (with user_id filter)');
  try {
    const { data, error } = await supabase
      .from('user_roles')
      .select('role, approved_at, created_at')
      .eq('user_id', testUserId)
      .maybeSingle();
    
    console.log('✅ Success:', data || 'No record found');
    if (error) {
      console.log('❌ Error:', error);
    }
  } catch (err) {
    console.log('❌ Exception:', err.message);
  }
  console.log('');

  // Test 3: Try with different select fields
  console.log('📋 TEST 3: Select just role field');
  try {
    const { data, error } = await supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', testUserId);
    
    console.log('✅ Success:', data || 'No records');
    if (error) {
      console.log('❌ Error:', error);
    }
  } catch (err) {
    console.log('❌ Exception:', err.message);
  }
  console.log('');

  // Test 4: Check table schema/structure
  console.log('📋 TEST 4: Check if table exists and accessible');
  try {
    const { data, error, count } = await supabase
      .from('user_roles')
      .select('*', { count: 'exact', head: true });
    
    console.log('✅ Table accessible, total rows:', count);
    if (error) {
      console.log('❌ Error:', error);
    }
  } catch (err) {
    console.log('❌ Exception:', err.message);
  }
  console.log('');

  // Test 5: Get RLS policies for user_roles table
  console.log('📋 TEST 5: Query RLS policies for user_roles table');
  try {
    const { data, error } = await supabase.rpc('exec_sql', {
      query: `
        SELECT 
          schemaname,
          tablename,
          policyname,
          permissive,
          roles,
          cmd,
          qual,
          with_check
        FROM pg_policies 
        WHERE tablename = 'user_roles'
        ORDER BY policyname;
      `
    });
    
    console.log('✅ RLS Policies:', data);
    if (error) {
      console.log('❌ Error:', error);
    }
  } catch (err) {
    console.log('❌ Exception:', err.message);
  }
  console.log('');

  // Test 6: Alternative query to get policies using information_schema
  console.log('📋 TEST 6: Direct SQL to show RLS policies');
  const showPoliciesQuery = `
    SELECT 
      schemaname,
      tablename,
      policyname,
      permissive,
      roles,
      cmd,
      qual,
      with_check
    FROM pg_policies 
    WHERE schemaname = 'public' AND tablename = 'user_roles'
    ORDER BY policyname;
  `;
  
  console.log('🔍 Run this SQL query directly in Supabase SQL Editor:');
  console.log('=====================================');
  console.log(showPoliciesQuery);
  console.log('=====================================');

  console.log('');
  console.log('🔍 DIAGNOSIS COMPLETE');
}

testQueries().catch(console.error);