import { useEffect, useState, useCallback } from 'react';

export interface SafeEvent {
  address: string;
  type: string;
  chainId: string;
  [key: string]: any;
}

export function useSafeEvents(safeAddress: string | null) {
  const [events, setEvents] = useState<SafeEvent[]>([]);
  const [lastEvent, setLastEvent] = useState<SafeEvent | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!safeAddress) {
      return;
    }

    // SSE endpoint URL
    const eventSourceUrl = `http://localhost:3000/events/sse/${safeAddress}`;
    
    // Create EventSource with authentication
    const eventSource = new EventSource(eventSourceUrl, {
      withCredentials: false,
    });

    eventSource.onopen = () => {
      console.log('SSE Connected to Safe events');
      setIsConnected(true);
      setError(null);
    };

    eventSource.onmessage = (event) => {
      try {
        const safeEvent: SafeEvent = JSON.parse(event.data);
        console.log('Received Safe event:', safeEvent);
        
        setLastEvent(safeEvent);
        setEvents((prev) => [safeEvent, ...prev].slice(0, 100)); // Keep last 100 events
      } catch (err) {
        console.error('Failed to parse event:', err);
      }
    };

    eventSource.onerror = (err) => {
      console.error('SSE Error:', err);
      setIsConnected(false);
      setError('Connection lost. Attempting to reconnect...');
    };

    // Cleanup on unmount
    return () => {
      eventSource.close();
      setIsConnected(false);
    };
  }, [safeAddress]);

  const clearEvents = useCallback(() => {
    setEvents([]);
    setLastEvent(null);
  }, []);

  return {
    events,
    lastEvent,
    isConnected,
    error,
    clearEvents,
  };
}

// Hook for specific event types
export function useSafeEventListener(
  safeAddress: string | null,
  eventType: string,
  callback: (event: SafeEvent) => void
) {
  const { lastEvent } = useSafeEvents(safeAddress);

  useEffect(() => {
    if (lastEvent && lastEvent.type === eventType) {
      callback(lastEvent);
    }
  }, [lastEvent, eventType, callback]);
}

