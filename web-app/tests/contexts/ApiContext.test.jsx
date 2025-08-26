import { render, screen, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ApiProvider, useApi } from '../../src/contexts/ApiContext';

// Mock Supabase
vi.mock('../../src/lib/supabase', () => ({
  supabase: {
    auth: {
      getSession: vi.fn().mockResolvedValue({ data: { session: null } }),
      onAuthStateChange: vi.fn().mockReturnValue({
        data: { subscription: { unsubscribe: vi.fn() } }
      }),
      signInWithOAuth: vi.fn(),
      signOut: vi.fn(),
    }
  }
}));

// Mock auth context
const mockAuthContext = {
  user: null,
  session: null,
  isAuthenticated: false,
  loading: false,
};

vi.mock('../../src/contexts/AuthContext', () => ({
  useAuth: vi.fn(() => mockAuthContext),
  AuthProvider: ({ children }) => children,
}));

// Mock fetch
const mockFetch = vi.fn();
global.fetch = mockFetch;

// Test component to use the API context
const TestComponent = () => {
  const { auth, analytics } = useApi();
  
  const handleApiCall = async () => {
    try {
      await analytics.getOverview();
    } catch (error) {
      console.log('API call failed:', error.message);
    }
  };

  return (
    <div>
      <div data-testid="api-ready">
        {auth.isReady() ? 'API Ready' : 'API Not Ready'}
      </div>
      <div data-testid="session-info">
        {JSON.stringify(auth.getSessionInfo())}
      </div>
      <button onClick={handleApiCall} data-testid="api-call-btn">
        Make API Call
      </button>
    </div>
  );
};

describe('ApiContext with Session-Based Auth', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFetch.mockClear();
    // Reset auth context to default
    const { useAuth } = require('../../src/contexts/AuthContext');
    useAuth.mockReturnValue(mockAuthContext);
  });

  it('shows API not ready when user is not authenticated', () => {
    render(
      <ApiProvider>
        <TestComponent />
      </ApiProvider>
    );

    expect(screen.getByTestId('api-ready')).toHaveTextContent('API Not Ready');
  });

  it('shows API ready when user is authenticated', () => {
    const { useAuth } = require('../../src/contexts/AuthContext');
    const mockUser = {
      id: '123',
      email: 'test@example.com',
      user_metadata: { name: 'Test User' },
      app_metadata: { provider: 'google' }
    };

    const mockSession = {
      access_token: 'mock-access-token',
      expires_at: Math.floor(Date.now() / 1000) + 3600,
      user: mockUser
    };

    useAuth.mockReturnValue({
      user: mockUser,
      session: mockSession,
      isAuthenticated: true,
      loading: false,
    });

    render(
      <ApiProvider>
        <TestComponent />
      </ApiProvider>
    );

    expect(screen.getByTestId('api-ready')).toHaveTextContent('API Ready');
  });

  it('makes authenticated API calls with session token', async () => {
    const { useAuth } = require('../../src/contexts/AuthContext');
    const mockUser = {
      id: '123',
      email: 'test@example.com',
      user_metadata: { name: 'Test User' }
    };

    const mockSession = {
      access_token: 'mock-access-token',
      expires_at: Math.floor(Date.now() / 1000) + 3600,
      user: mockUser
    };

    useAuth.mockReturnValue({
      user: mockUser,
      session: mockSession,
      isAuthenticated: true,
      loading: false,
    });

    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ success: true, data: {} })
    });

    render(
      <ApiProvider>
        <TestComponent />
      </ApiProvider>
    );

    const apiCallBtn = screen.getByTestId('api-call-btn');
    apiCallBtn.click();
    
    await waitFor(() => {
      expect(mockFetch).toHaveBeenCalledWith(
        'http://localhost:3001/api/v1/analytics/overview',
        expect.objectContaining({
          headers: expect.objectContaining({
            'Authorization': 'Bearer mock-access-token',
            'Content-Type': 'application/json',
            'X-User-Email': 'test@example.com',
            'X-User-ID': '123',
          })
        })
      );
    });
  });

  it('throws error when trying to make API call without authentication', async () => {
    const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    
    render(
      <ApiProvider>
        <TestComponent />
      </ApiProvider>
    );

    const apiCallBtn = screen.getByTestId('api-call-btn');
    apiCallBtn.click();
    
    await waitFor(() => {
      expect(consoleSpy).toHaveBeenCalledWith(
        'API call failed:', 
        'Authentication required'
      );
    });

    consoleSpy.mockRestore();
  });

  it('provides session information correctly', () => {
    const { useAuth } = require('../../src/contexts/AuthContext');
    const mockUser = {
      id: '123',
      email: 'test@example.com',
      user_metadata: { name: 'Test User' },
      app_metadata: { provider: 'google' }
    };

    const mockSession = {
      access_token: 'mock-access-token',
      expires_at: Math.floor(Date.now() / 1000) + 3600,
      user: mockUser
    };

    useAuth.mockReturnValue({
      user: mockUser,
      session: mockSession,
      isAuthenticated: true,
      loading: false,
    });

    render(
      <ApiProvider>
        <TestComponent />
      </ApiProvider>
    );

    const sessionInfo = JSON.parse(screen.getByTestId('session-info').textContent);
    expect(sessionInfo.isAuthenticated).toBe(true);
    expect(sessionInfo.user.email).toBe('test@example.com');
    expect(sessionInfo.user.id).toBe('123');
  });
});