"use client";

import { useTaskNotifications, useTaskEventListener } from '@/lib/useTaskNotifications';
import { useCallback } from 'react';
import { useRouter } from 'next/navigation';

interface TaskNotificationProviderProps {
  sessionId: string | null;
  children: React.ReactNode;
}

/**
 * Provider component that enables real-time task notifications
 * Add this to your layout to enable notifications throughout the app
 */
export function TaskNotificationProvider({
  sessionId,
  children,
}: TaskNotificationProviderProps) {
  const { isConnected } = useTaskNotifications(sessionId);
  const router = useRouter();

  // Listen for task batch completion and refresh the page
  useTaskEventListener(
    sessionId,
    'TASK_BATCH_COMPLETED',
    useCallback((event) => {
      console.log('✅ Task batch completed, refreshing data...', event);
      
      // Refresh the current page to show updated task statuses
      router.refresh();
      
      // Could also trigger a re-fetch of tasks here
      // e.g., mutate('/api/tasks') if using SWR
    }, [router])
  );

  // Listen for new signatures
  useTaskEventListener(
    sessionId,
    'NEW_SIGNATURE',
    useCallback((event) => {
      console.log('✍️ New signature received', event);
      // Could refresh transaction details here
    }, [])
  );

  // Optional: Show connection status indicator
  if (sessionId && !isConnected) {
    // You could show a small indicator that notifications are disconnected
    // For now, just log it
    console.warn('Task notifications disconnected');
  }

  return <>{children}</>;
}

