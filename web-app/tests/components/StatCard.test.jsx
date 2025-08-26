import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import StatCard from '../../src/components/StatCard';

describe('StatCard', () => {
  it('renders basic stat card correctly', () => {
    render(
      <StatCard
        title="Test Metric"
        value={42}
        icon="📊"
        subtitle="test subtitle"
      />
    );

    expect(screen.getByText('Test Metric')).toBeInTheDocument();
    expect(screen.getByText('42')).toBeInTheDocument();
    expect(screen.getByText('test subtitle')).toBeInTheDocument();
    expect(screen.getByText('📊')).toBeInTheDocument();
  });

  it('shows loading skeleton when loading', () => {
    render(<StatCard title="Test" loading={true} />);
    
    // When loading, it shows SkeletonStat component, not the title
    const skeletonCard = document.querySelector('.card.animate-pulse');
    expect(skeletonCard).toBeInTheDocument();
    
    // Should not show the title when loading
    expect(screen.queryByText('Test')).not.toBeInTheDocument();
  });

  it('shows error state when error is provided', () => {
    render(<StatCard title="Test" error={new Error('Test error')} />);
    
    expect(screen.getByText('⚠️')).toBeInTheDocument();
    expect(screen.getByText('Error loading data')).toBeInTheDocument();
  });

  it('formats numbers correctly', () => {
    render(<StatCard title="Large Number" value={1234567} />);
    
    expect(screen.getByText('1,234,567')).toBeInTheDocument();
  });

  it('shows trend information when provided', () => {
    render(
      <StatCard
        title="Trending Metric"
        value={100}
        trend="up"
        trendValue="+15%"
      />
    );

    expect(screen.getByText('+15%')).toBeInTheDocument();
    expect(screen.getByText('↗️')).toBeInTheDocument();
  });
});