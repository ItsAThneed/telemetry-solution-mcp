import React, { useState, useRef, useEffect } from 'react';
import { format } from 'date-fns';
import Icon from './Icon';

const TimelineViewer = ({ events, sessionDuration, sessionStart, loading, error }) => {
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [timelineWidth, setTimelineWidth] = useState(1000);
  const timelineRef = useRef(null);

  console.log('TimelineViewer props:', { 
    events: events?.length, 
    sessionDuration, 
    sessionStart, 
    loading, 
    error,
    firstEvent: events?.[0]
  });

  useEffect(() => {
    if (timelineRef.current) {
      const updateWidth = () => {
        setTimelineWidth(timelineRef.current.clientWidth);
      };
      updateWidth();
      window.addEventListener('resize', updateWidth);
      return () => window.removeEventListener('resize', updateWidth);
    }
  }, []);

  const formatDuration = (ms) => {
    if (!ms || ms < 1000) return '< 1s';
    if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
    if (ms < 3600000) return `${(ms / 60000).toFixed(1)}m`;
    return `${(ms / 3600000).toFixed(1)}h`;
  };

  const formatTime = (ms) => {
    if (ms < 1000) return `${ms}ms`;
    if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
    if (ms < 3600000) return `${(ms / 60000).toFixed(1)}m`;
    return `${(ms / 3600000).toFixed(1)}h`;
  };

  const generateColorScheme = (events) => {
    // Extract unique action categories, maintaining order of first appearance
    const actionCategories = [];
    const seen = new Set();
    
    events.forEach(event => {
      if (event.type === 'action' && event.category) {
        if (!seen.has(event.category)) {
          actionCategories.push(event.category);
          seen.add(event.category);
        }
      }
    });
    
    // Predefined color palette (excluding red which is reserved for errors)
    const colorPalette = [
      { bg: 'bg-blue-500', hover: 'hover:bg-blue-600', border: 'border-blue-300' },
      { bg: 'bg-green-500', hover: 'hover:bg-green-600', border: 'border-green-300' },
      { bg: 'bg-purple-500', hover: 'hover:bg-purple-600', border: 'border-purple-300' },
      { bg: 'bg-orange-500', hover: 'hover:bg-orange-600', border: 'border-orange-300' },
      { bg: 'bg-teal-500', hover: 'hover:bg-teal-600', border: 'border-teal-300' },
      { bg: 'bg-indigo-500', hover: 'hover:bg-indigo-600', border: 'border-indigo-300' },
      { bg: 'bg-pink-500', hover: 'hover:bg-pink-600', border: 'border-pink-300' },
      { bg: 'bg-yellow-500', hover: 'hover:bg-yellow-600', border: 'border-yellow-300' },
      { bg: 'bg-cyan-500', hover: 'hover:bg-cyan-600', border: 'border-cyan-300' },
      { bg: 'bg-emerald-500', hover: 'hover:bg-emerald-600', border: 'border-emerald-300' }
    ];
    
    // Assign colors to categories
    const categoryColors = {};
    actionCategories.forEach((category, index) => {
      categoryColors[category] = colorPalette[index % colorPalette.length];
    });
    
    return categoryColors;
  };

  const getEventTypeInfo = (event, categoryColors) => {
    switch (event.type) {
      case 'error':
        return {
          color: 'bg-red-500',
          hoverColor: 'hover:bg-red-600',
          icon: 'error',
          borderColor: 'border-red-300'
        };
      case 'feedback':
        return {
          color: 'bg-amber-500',
          hoverColor: 'hover:bg-amber-600',
          icon: 'feedback',
          borderColor: 'border-amber-300'
        };
      case 'action':
        if (event.category && categoryColors[event.category]) {
          const colors = categoryColors[event.category];
          // Use specific icon based on action category or subcategory
          let actionIcon = 'actions'; // default action icon
          
          if (event.category === 'Navigation') {
            actionIcon = 'search'; // use search as closest to navigation
          } else if (event.category === 'UI') {
            actionIcon = 'actions';
          } else if (event.category === 'Data') {
            actionIcon = 'analytics';
          }
          
          return {
            color: colors.bg,
            hoverColor: colors.hover,
            icon: actionIcon,
            borderColor: colors.border
          };
        }
        // Fallback for actions without category
        return {
          color: 'bg-gray-500',
          hoverColor: 'hover:bg-gray-600',
          icon: 'actions',
          borderColor: 'border-gray-300'
        };
      default:
        return {
          color: 'bg-gray-500',
          hoverColor: 'hover:bg-gray-600',
          icon: 'document',
          borderColor: 'border-gray-300'
        };
    }
  };

  const groupEventsByTimestamp = (events) => {
    if (!events || events.length === 0) return [];
    
    // Sort events by sequence number first
    const sortedEvents = [...events].sort((a, b) => {
      const seqA = a.sequence_number || 0;
      const seqB = b.sequence_number || 0;
      return seqA - seqB;
    });
    
    // Group events by exact timestamp (events with same timestamp go in same column)
    const timestampGroups = new Map();
    
    sortedEvents.forEach((event) => {
      const timestamp = event.time_since_start_ms || 0;
      
      if (!timestampGroups.has(timestamp)) {
        timestampGroups.set(timestamp, []);
      }
      
      timestampGroups.get(timestamp).push(event);
    });
    
    return Array.from(timestampGroups.entries()).map(([timestamp, eventsAtTime]) => ({
      timestamp,
      events: eventsAtTime
    }));
  };

  const processEventsForWaterfall = (events) => {
    const timestampGroups = groupEventsByTimestamp(events);
    const processedEvents = [];
    
    let globalEventIndex = 1; // For y positioning (continuous sequence)
    
    timestampGroups.forEach((group, columnIndex) => {
      const xPosition = columnIndex + 1; // x = column number (timestamp group)
      
      group.events.forEach((event) => {
        const yPosition = globalEventIndex; // y = global sequence position
        
        processedEvents.push({
          ...event,
          xPosition,
          yPosition,
          globalIndex: globalEventIndex,
          timestampGroup: columnIndex + 1
        });
        
        globalEventIndex++;
      });
    });
    
    return processedEvents;
  };

  if (loading) {
    return (
      <div className="animate-pulse space-y-4">
        <div className="h-20 bg-gray-200 rounded"></div>
        <div className="h-32 bg-gray-200 rounded"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-8 text-red-600">
        <div className="flex justify-center mb-2">
          <Icon name="error" size={48} />
        </div>
        <p>Error loading timeline</p>
        <p className="text-sm text-red-500">{error.message}</p>
      </div>
    );
  }

  if (!events?.length) {
    return (
      <div className="text-center py-8 text-gray-500">
        <div className="flex justify-center mb-2">
          <Icon name="analytics" size={48} />
        </div>
        <p>No events found for this session</p>
      </div>
    );
  }

  const waterfallEvents = processEventsForWaterfall(events);
  const timestampGroups = groupEventsByTimestamp(events);
  const categoryColors = generateColorScheme(events);
  
  // Calculate dimensions
  const columnWidth = 80; // Width per timestamp column
  const rowHeight = 30; // Height per event row
  const startX = 20; // Reduced left padding since we removed row numbers
  const startY = 40; // Top padding
  
  const totalWidth = Math.max(800, timestampGroups.length * columnWidth + startX * 2);
  const totalHeight = Math.max(300, waterfallEvents.length * rowHeight + startY * 2);

  return (
    <div className="space-y-6">

      {/* Waterfall Timeline Visualization */}
      <div className="border border-gray-200 rounded-lg overflow-hidden bg-white">
        {/* Waterfall Container */}
        <div className="relative bg-gray-50 p-4 overflow-auto" style={{ width: '100%', height: '500px' }}>
          <div 
            ref={timelineRef} 
            className="relative"
            style={{ 
              width: `${totalWidth}px`, 
              height: `${totalHeight}px`,
              minWidth: '800px'
            }}
          >
            {/* Events */}
            {waterfallEvents.map((event) => {
              const eventInfo = getEventTypeInfo(event, categoryColors);
              const leftPosition = startX + (event.xPosition - 1) * columnWidth + 10;
              const topPosition = startY + (event.yPosition - 1) * rowHeight;
              
              return (
                <div
                  key={event.id}
                  className="absolute cursor-pointer group"
                  style={{ 
                    left: `${leftPosition}px`, 
                    top: `${topPosition}px` 
                  }}
                  onClick={() => setSelectedEvent(selectedEvent?.id === event.id ? null : event)}
                >
                  {/* Event Shape - Bar for actions, Circle for errors */}
                  {event.type === 'error' ? (
                    /* Error Circle */
                    <div className={`w-6 h-6 bg-red-500 hover:bg-red-600 rounded-full flex items-center justify-center text-white text-xs shadow-lg transition-all duration-200 group-hover:scale-110 border border-red-400 ${selectedEvent?.id === event.id ? 'ring-2 ring-red-400 ring-offset-2' : ''}`}>
                      <span className="text-xs font-bold">E</span>
                    </div>
                  ) : (
                    /* Action Bar */
                    <div className={`w-12 h-6 ${eventInfo.color} ${eventInfo.hoverColor} rounded flex items-center justify-center text-white text-xs shadow-lg transition-all duration-200 group-hover:scale-105 border border-opacity-50 ${selectedEvent?.id === event.id ? 'ring-2 ring-blue-400 ring-offset-2' : ''}`}>
                      <span className="text-xs font-bold">{event.globalIndex}</span>
                    </div>
                  )}
                  
                  {/* Hover Tooltip */}
                  <div className="absolute top-8 left-1/2 transform -translate-x-1/2 bg-black text-white px-2 py-1 rounded text-xs whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity duration-200 z-10 max-w-xs">
                    <div className="font-semibold">{event.type}: {event.category}</div>
                    {event.subcategory && <div className="text-gray-300">/{event.subcategory}</div>}
                    {event.description && <div className="text-gray-300 truncate">{event.description.substring(0, 30)}</div>}
                    <div className="text-gray-300">Step {event.globalIndex} • {formatTime(event.time_since_start_ms || 0)}</div>
                  </div>
                </div>
              );
            })}
            
            {/* Grid Lines */}
            {timestampGroups.map((_, columnIndex) => (
              <div
                key={`vline-${columnIndex}`}
                className="absolute w-px bg-gray-200"
                style={{
                  left: `${startX + columnIndex * columnWidth + columnWidth/2}px`,
                  top: `${startY - 10}px`,
                  height: `${totalHeight - startY}px`
                }}
              />
            ))}
          </div>
        </div>

        {/* Selected Event Details */}
        {selectedEvent && (
          <div className={`border-t ${getEventTypeInfo(selectedEvent, categoryColors).borderColor} bg-white p-4`}>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center space-x-3">
                {selectedEvent.type === 'error' ? (
                  <div className="w-8 h-8 bg-red-500 rounded-full flex items-center justify-center text-white">
                    <span className="font-bold">E</span>
                  </div>
                ) : (
                  <div className={`w-10 h-6 ${getEventTypeInfo(selectedEvent, categoryColors).color} rounded flex items-center justify-center text-white`}>
                    <Icon name={getEventTypeInfo(selectedEvent, categoryColors).icon} size={16} />
                  </div>
                )}
                <div>
                  <h4 className="font-medium text-gray-900 capitalize">
                    {selectedEvent.type}
                    {selectedEvent.category && ` - ${selectedEvent.category}`}
                    {selectedEvent.subcategory && ` / ${selectedEvent.subcategory}`}
                  </h4>
                  <p className="text-sm text-gray-600">
                    Step {selectedEvent.sequence_number} • {formatTime(selectedEvent.time_since_start_ms || 0)} since start
                  </p>
                </div>
              </div>
              <button
                onClick={() => setSelectedEvent(null)}
                className="text-gray-400 hover:text-gray-600"
              >
                ✕
              </button>
            </div>
            
            {selectedEvent.description && (
              <p className="text-sm text-gray-700 mb-2">{selectedEvent.description}</p>
            )}
            
            {selectedEvent.data && (selectedEvent.data.type || selectedEvent.data.value) && (
              <div className="bg-gray-50 p-3 rounded text-sm">
                <strong>Data:</strong> {selectedEvent.data.type}: {selectedEvent.data.value}
              </div>
            )}
            
            {selectedEvent.has_details && (
              <div className="text-xs text-gray-500 mt-2">
                <Icon name="info" size={16} className="inline mr-1" /> Additional error details available
              </div>
            )}
          </div>
        )}
      </div>

      {/* Events List */}
      <div className="space-y-2 max-h-96 overflow-y-auto">
        <h4 className="font-medium text-gray-900 sticky top-0 bg-white py-2">Event Sequence</h4>
        {events.map((event, index) => {
          const eventInfo = getEventTypeInfo(event, categoryColors);
          const isSelected = selectedEvent?.id === event.id;
          
          return (
            <div
              key={event.id}
              className={`flex items-start space-x-4 p-3 rounded-lg cursor-pointer transition-colors ${
                isSelected ? 'bg-blue-50 border-blue-200 border' : 'hover:bg-gray-50'
              }`}
              onClick={() => setSelectedEvent(isSelected ? null : event)}
            >
              <div className="flex items-center space-x-2 flex-shrink-0">
                <span className="text-sm font-mono text-gray-500 w-6 text-right">
                  {index + 1}
                </span>
                {/* Use same shape as waterfall - bar for actions, circle for errors */}
                {event.type === 'error' ? (
                  <div className="w-6 h-6 bg-red-500 rounded-full flex items-center justify-center text-white text-xs">
                    <span className="font-bold">E</span>
                  </div>
                ) : (
                  <div className={`w-8 h-4 ${eventInfo.color} rounded flex items-center justify-center text-white text-xs`}>
                    <span className="font-bold text-xs">{index + 1}</span>
                  </div>
                )}
              </div>
              
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between">
                  <h5 className="font-medium text-gray-900 capitalize truncate">
                    {event.type}
                    {event.category && ` - ${event.category}`}
                    {event.subcategory && ` / ${event.subcategory}`}
                  </h5>
                  <span className="text-sm text-gray-500 flex-shrink-0">
                    {formatTime(event.time_since_start_ms || 0)}
                  </span>
                </div>
                
                {event.description && (
                  <p className="text-sm text-gray-600 mt-1 truncate">{event.description}</p>
                )}
                
                <div className="flex items-center justify-between mt-2 text-xs text-gray-500">
                  <span>
                    {event.time_since_previous_ms > 0 && (
                      `+${formatTime(event.time_since_previous_ms)} from previous`
                    )}
                  </span>
                  {event.timestamp && (
                    <span>{format(new Date(event.timestamp), 'HH:mm:ss.SSS')}</span>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default TimelineViewer;