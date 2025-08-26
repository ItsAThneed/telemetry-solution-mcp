import { render, screen } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { BrowserRouter } from 'react-router-dom';
import Dashboard from '../../src/pages/Dashboard';
import { AuthProvider } from '../../src/contexts/AuthContext';
import { ApiProvider } from '../../src/contexts/ApiContext';

// Mock the analytics hook
vi.mock('../../src/hooks/useAnalytics', () => ({
  useAnalytics: vi.fn(() => ({
    overview: {
      data: {
        data: {
          overview: {
            total_apps: 5,
            total_sessions: 150,
            total_identities: 45,
            error_rate: 2.3,
            total_actions: 1200,
            total_errors: 8,
            total_feedback: 12,
          },
          recent_activity: {
            latest_sessions: [
              {
                id: 'session-1',
                app_name: 'Test App',
                app_version: '1.0.0',
                started: new Date().toISOString(),
              }
            ]
          }
        }
      },
      loading: false,
      error: null,
      execute: vi.fn(),
    },
    apps: {
      data: {
        data: {
          apps: [
            {
              id: 'app-1',
              name: 'Test App',
              statistics: {
                version_distribution: { '1.0.0': 10, '1.1.0': 5 }
              }
            }
          ]
        }
      },
      loading: false,
      error: null,
      execute: vi.fn(),
    }
  }))
}));

// Mock Supabase
vi.mock('../../src/lib/supabase', () => ({
  supabase: {
    auth: {
      getSession: vi.fn().mockResolvedValue({ data: { session: null } }),
      onAuthStateChange: vi.fn().mockReturnValue({
        data: { subscription: { unsubscribe: vi.fn() } }
      }),
    }
  }
}));

const renderDashboard = () => {
  return render(
    <BrowserRouter>
      <AuthProvider>
        <ApiProvider>
          <Dashboard />
        </ApiProvider>
      </AuthProvider>
    </BrowserRouter>
  );
};

describe('Dashboard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders dashboard title', () => {
    renderDashboard();
    expect(screen.getByText('Dashboard')).toBeInTheDocument();
    expect(screen.getByText('Comprehensive overview of your telemetry analytics')).toBeInTheDocument();
  });

  it('displays key metrics cards', () => {
    renderDashboard();
    
    expect(screen.getByText('Total Apps')).toBeInTheDocument();
    expect(screen.getByText('Total Sessions')).toBeInTheDocument();
    expect(screen.getByText('Active Identities')).toBeInTheDocument();
    expect(screen.getByText('Error Rate')).toBeInTheDocument();
  });

  it('shows metric values', () => {
    renderDashboard();
    
    expect(screen.getByText('5')).toBeInTheDocument(); // total apps
    expect(screen.getByText('150')).toBeInTheDocument(); // total sessions
    expect(screen.getByText('45')).toBeInTheDocument(); // total identities
    expect(screen.getByText('2.3%')).toBeInTheDocument(); // error rate
  });

  it('displays quick links section', () => {
    renderDashboard();
    
    expect(screen.getByText('Quick Links')).toBeInTheDocument();
    expect(screen.getByText('App Analytics')).toBeInTheDocument();
    expect(screen.getByText('Identity Analytics')).toBeInTheDocument();
    expect(screen.getByText('Error Monitoring')).toBeInTheDocument();
  });

  it('shows recent sessions section', () => {
    renderDashboard();
    
    expect(screen.getByText('Recent Sessions')).toBeInTheDocument();
    expect(screen.getByText('Test App v1.0.0')).toBeInTheDocument();
  });
});