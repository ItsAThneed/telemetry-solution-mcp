import React from 'react';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  BarChart, Bar, PieChart, Pie, Cell, ResponsiveContainer,
  AreaChart, Area, ScatterChart, Scatter
} from 'recharts';
import clsx from 'clsx';
import Icon from './Icon';

const defaultColors = [
  '#0ea5e9', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6',
  '#06b6d4', '#84cc16', '#f97316', '#ec4899', '#6366f1'
];

const Chart = ({
  type = 'line',
  data = [],
  xKey = 'x',
  yKey = 'y',
  title,
  height = 300,
  colors = defaultColors,
  showLegend = true,
  showGrid = true,
  className = '',
  loading = false,
  error = null,
  config = {}
}) => {
  if (loading) {
    return (
      <div className={clsx('card', className)}>
        {title && <h3 className="card-header text-lg font-semibold">{title}</h3>}
        <div className="animate-pulse bg-gray-200 rounded" style={{ height: `${height}px` }} />
      </div>
    );
  }

  if (error) {
    return (
      <div className={clsx('card bg-red-50 border-red-200', className)}>
        {title && <h3 className="card-header text-lg font-semibold text-red-800">{title}</h3>}
        <div className="text-center py-8 text-red-600">
          <div className="flex justify-center mb-2">
            <Icon name="nodata" size={48} />
          </div>
          <p>Error loading chart data</p>
          <p className="text-sm text-red-500">{error.message}</p>
        </div>
      </div>
    );
  }

  if (!data || data.length === 0) {
    return (
      <div className={clsx('card', className)}>
        {title && <h3 className="card-header text-lg font-semibold">{title}</h3>}
        <div className="text-center py-8 text-gray-500">
          <div className="flex justify-center mb-2">
            <Icon name="trend" size={48} />
          </div>
          <p>No data available</p>
        </div>
      </div>
    );
  }

  const renderChart = () => {
    const commonProps = {
      data,
      margin: { top: 5, right: 30, left: 20, bottom: 5 },
      ...config
    };

    switch (type) {
      case 'line':
        return (
          <LineChart {...commonProps}>
            {showGrid && <CartesianGrid strokeDasharray="3 3" />}
            <XAxis 
              dataKey={xKey}
              type={xKey === 'hour' ? 'number' : 'category'}
              domain={xKey === 'hour' ? [0, 23] : undefined}
              ticks={xKey === 'hour' ? Array.from({length: 24}, (_, i) => i) : undefined}
              tickFormatter={config.xAxisTickFormatter}
              tick={{ fontSize: 11 }}
            />
            <YAxis 
              domain={[0, config.yMax || 'dataMax + 1']}
              allowDecimals={false}
              tick={{ fontSize: 11 }}
            />
            <Tooltip 
              formatter={(value, name) => [value, name]}
              labelFormatter={config.xAxisTickFormatter || ((label) => label)}
            />
            {showLegend && <Legend />}
            <Line
              type={config.lineType || "monotone"}
              dataKey={yKey}
              stroke={config.hideLines ? 'none' : colors[0]}
              strokeWidth={config.hideLines ? 0 : 2}
              dot={{ r: config.dotSize || 4, fill: colors[0] }}
              activeDot={{ r: (config.dotSize || 4) + 2 }}
            />
          </LineChart>
        );

      case 'area':
        return (
          <AreaChart {...commonProps}>
            {showGrid && <CartesianGrid strokeDasharray="3 3" />}
            <XAxis 
              dataKey={xKey} 
              tick={{ fontSize: 11 }}
              tickFormatter={config.xAxisTickFormatter}
            />
            <YAxis 
              domain={[0, config.yMax || 'dataMax + 1']}
              allowDecimals={config.allowYDecimals !== false}
              tick={{ fontSize: 11 }}
              tickFormatter={config.yAxisTickFormatter}
            />
            <Tooltip />
            {showLegend && <Legend />}
            <Area
              type="monotone"
              dataKey={yKey}
              stroke={colors[0]}
              fill={colors[0]}
              fillOpacity={0.3}
            />
          </AreaChart>
        );

      case 'bar':
        return (
          <BarChart {...commonProps}>
            {showGrid && <CartesianGrid strokeDasharray="3 3" />}
            <XAxis 
              dataKey={xKey} 
              tick={{ fontSize: 11 }}
              tickFormatter={config.xAxisTickFormatter}
            />
            <YAxis 
              domain={[0, config.yMax || 'dataMax + 1']}
              allowDecimals={config.allowYDecimals !== false}
              tick={{ fontSize: 11 }}
              tickFormatter={config.yAxisTickFormatter}
            />
            <Tooltip />
            {showLegend && <Legend />}
            <Bar dataKey={yKey} fill={colors[0]} />
          </BarChart>
        );

      case 'pie':
        const pieProps = {
          ...commonProps,
          margin: { top: 60, right: 80, left: 80, bottom: 60 }
        };
        return (
          <PieChart {...pieProps}>
            <Pie
              data={data}
              cx="50%"
              cy="50%"
              labelLine={true}
              label={({ name, value, percent }) => value > 0 ? `${name}: ${value.toLocaleString()}` : ''}
              outerRadius={70}
              fill="#8884d8"
              dataKey={yKey}
            >
              {data.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={colors[index % colors.length]} />
              ))}
            </Pie>
            <Tooltip formatter={(value, name) => [value.toLocaleString(), name]} />
          </PieChart>
        );

      case 'scatter':
        return (
          <ScatterChart {...commonProps}>
            {showGrid && <CartesianGrid strokeDasharray="3 3" />}
            <XAxis 
              dataKey={xKey}
              type="number"
              domain={[0, 23]}
              ticks={Array.from({length: 24}, (_, i) => i)}
              tickFormatter={config.xAxisTickFormatter}
            />
            <YAxis 
              type="number"
              domain={[0, 'dataMax + 1']}
            />
            <Tooltip 
              cursor={{ strokeDasharray: '3 3' }}
              formatter={(value, name) => [value, name]}
              labelFormatter={config.xAxisTickFormatter}
            />
            {showLegend && <Legend />}
            <Scatter
              name={config.scatterName || 'Sessions'}
              data={data}
              fill={colors[0]}
            />
          </ScatterChart>
        );

      default:
        return <div>Unsupported chart type: {type}</div>;
    }
  };

  return (
    <div className={clsx('card', className)}>
      {title && <h3 className="card-header text-lg font-semibold">{title}</h3>}
      <ResponsiveContainer width="100%" height={height}>
        {renderChart()}
      </ResponsiveContainer>
    </div>
  );
};

// Specialized chart components for common use cases
export const SessionTrendChart = ({ data, loading, error }) => (
  <Chart
    type="area"
    data={data}
    xKey="date"
    yKey="sessions"
    title="Session Trends"
    height={250}
    loading={loading}
    error={error}
    showLegend={false}
    config={{
      allowYDecimals: false
    }}
  />
);

export const AppVersionChart = ({ data, loading, error }) => (
  <Chart
    type="pie"
    data={data}
    xKey="version"
    yKey="count"
    title="App Version Distribution"
    height={300}
    loading={loading}
    error={error}
    showLegend={true}
  />
);

export const ActionCategoryChart = ({ data, loading, error }) => (
  <Chart
    type="bar"
    data={data}
    xKey="category"
    yKey="count"
    title="Action Categories"
    height={300}
    loading={loading}
    error={error}
  />
);

export const ErrorRateChart = ({ data, loading, error }) => {
  const maxErrorRate = data && data.length > 0 
    ? Math.max(...data.map(d => d.errorRate || 0))
    : 0;
  
  return (
    <Chart
      type="line"
      data={data}
      xKey="date"
      yKey="errorRate"
      title="Error Rate Trends"
      height={250}
      loading={loading}
      error={error}
      colors={['#ef4444']}
      showLegend={false}
      config={{
        yMax: Math.ceil(maxErrorRate) || 10,
        allowYDecimals: true,
        yAxisTickFormatter: (value) => `${value}%`
      }}
    />
  );
};

export default Chart;