import { useEffect, useState, useCallback } from 'react';
import { useToast } from '@/hooks/use-toast';

export interface TaskEvent {
  type: 
    | 'TASK_BATCH_COMPLETED' 
    | 'NEW_SIGNATURE' 
    | 'CONNECTED' 
    | 'TEST_EVENT'
    | 'TASK_CREATED'
    | 'EXECUTED_MULTISIG_TRANSACTION'
    | 'PENDING_MULTISIG_TRANSACTION'
    | 'INCOMING_ETHER'
    | 'INCOMING_TOKEN'
    | 'DELETED_MULTISIG_TRANSACTION';
  
  // Common fields
  batchId?: string;
  sessionId?: string;
  taskCount?: number;
  safeTxHash?: string;
  owner?: string;
  timestamp?: string;
  
  // TASK_CREATED specific fields
  taskId?: string;
  creatorWallet?: string;
  vendorAddress?: string;
  vendorName?: string;
  amount?: string;
  token?: string;
  description?: string;
  month?: string;
  status?: string;
  
  // Transaction specific fields
  txHash?: string;
  failed?: string;
  chainId?: string;
  to?: string;
  value?: string;
  data?: string;
  
  // Token specific fields
  tokenAddress?: string;
  
  [key: string]: any;
}

export function useTaskNotifications(sessionId: string | null) {
  const [isConnected, setIsConnected] = useState(false);
  const [lastEvent, setLastEvent] = useState<TaskEvent | null>(null);
  const { toast } = useToast();

  useEffect(() => {
    if (!sessionId) {
      return;
    }

    console.log('📡 Connecting to SSE for session:', sessionId);

    // Connect to SSE endpoint
    const eventSource = new EventSource(
      `http://localhost:5000/api/events/stream/${sessionId}`
    );

    eventSource.onopen = () => {
      console.log('✅ SSE Connected');
      setIsConnected(true);
    };

    eventSource.onmessage = (event) => {
      try {
        const data: TaskEvent = JSON.parse(event.data);
        console.log('📨 Received event:', data);

        setLastEvent(data);

        // Handle different event types
        switch (data.type) {
          case 'CONNECTED':
            console.log('Connected to task notifications');
            break;

          case 'TASK_BATCH_COMPLETED':
            // Show success notification
            toast({
              title: '✅ Payment Batch Completed!',
              description: `${data.taskCount} vendor${data.taskCount !== 1 ? 's' : ''} paid successfully`,
              duration: 5000,
            });
            break;

        case 'NEW_SIGNATURE':
          // Show signature notification
          toast({
            title: '✍️ New Signature',
            description: `Transaction signed by ${data.owner?.slice(0, 10)}...`,
            duration: 3000,
          });
          break;

        case 'TASK_CREATED':
          // Show task created notification
          toast({
            title: '📝 New Task Created',
            description: `Payment task for ${data.vendorName || data.vendorAddress?.slice(0, 10) + '...'} - ${data.amount} ${data.token}`,
            duration: 5000,
          });
          break;

        default:
          console.log('Unhandled event type:', data.type);
      }
      } catch (error) {
        console.error('Failed to parse SSE event:', error);
      }
    };

    eventSource.onerror = (error) => {
      console.error('❌ SSE Error:', error);
      setIsConnected(false);
    };

    // Cleanup on unmount
    return () => {
      console.log('📡 Disconnecting SSE');
      eventSource.close();
      setIsConnected(false);
    };
  }, [sessionId, toast]);

  return {
    isConnected,
    lastEvent,
  };
}

/**
 * Hook to listen for specific event types
 */
export function useTaskEventListener(
  sessionId: string | null,
  eventType: string,
  callback: (event: TaskEvent) => void
) {
  const { lastEvent } = useTaskNotifications(sessionId);

  useEffect(() => {
    if (lastEvent && lastEvent.type === eventType) {
      callback(lastEvent);
    }
  }, [lastEvent, eventType, callback]);
}

