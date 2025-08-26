import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Missing Supabase environment variables');
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true,
    flowType: 'pkce'
  },
});

// OAuth provider configurations
export const authProviders = {
  google: {
    provider: 'google',
    options: {
      redirectTo: `${window.location.origin}/auth/callback`,
    },
  },
  github: {
    provider: 'github',
    options: {
      redirectTo: `${window.location.origin}/auth/callback`,
    },
  },
};

// Auth helper functions
export const signInWithProvider = async (providerName) => {
  const config = authProviders[providerName];
  if (!config) {
    throw new Error(`Unsupported auth provider: ${providerName}`);
  }

  const { data, error } = await supabase.auth.signInWithOAuth(config);
  
  if (error) {
    throw error;
  }
  
  return data;
};

export const signOut = async () => {
  const { error } = await supabase.auth.signOut();
  if (error) {
    throw error;
  }
};

export const getCurrentUser = () => {
  return supabase.auth.getUser();
};

export const getSession = () => {
  return supabase.auth.getSession();
};