'use client';

import { useState, useEffect } from 'react';
import { X, Search } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { cn } from '@/lib/utils';
import { useTaskNotifications, TaskEvent } from '@/lib/useTaskNotifications';

interface NotificationPanelProps {
  isOpen: boolean;
  onClose: () => void;
  sessionId: string | null; // Add sessionId prop
  onUnreadCountChange?: (count: number) => void;
}

interface Notification {
  id: string;
  user: string;
  timestamp: string;
  title: string;
  description: string;
  badges: Array<{
    label: string;
    variant: 'outline' | 'secondary';
  }>;
  isUnread: boolean;
  type?: string; // Add type for filtering
}

// No hardcoded notifications - only dynamic real-time events

/**
 * Convert TaskEvent to Notification format
 */
function taskEventToNotification(event: TaskEvent): Notification {
  const now = new Date();
  
  switch (event.type) {
    case 'TASK_BATCH_COMPLETED':
      return {
        id: `task-batch-${event.batchId}-${event.timestamp}`,
        user: 'System',
        timestamp: 'just now',
        title: '✅ Payment Batch Completed',
        description: `Successfully paid ${event.taskCount} vendor${event.taskCount !== 1 ? 's' : ''}. All tasks have been marked as paid.`,
        badges: [
          { label: 'Payment', variant: 'outline' },
          { label: 'Completed', variant: 'secondary' },
        ],
        isUnread: true,
        type: 'task_batch',
      };

    case 'NEW_SIGNATURE':
      return {
        id: `signature-${event.safeTxHash}-${event.owner}-${event.timestamp}`,
        user: event.owner?.slice(0, 10) + '...' || 'Signer',
        timestamp: 'just now',
        title: '✍️ New Signature',
        description: `Transaction ${event.safeTxHash?.slice(0, 10)}... has been signed.`,
        badges: [
          { label: 'Signature', variant: 'outline' },
          { label: 'Pending', variant: 'secondary' },
        ],
        isUnread: true,
        type: 'signature',
      };

    case 'TASK_CREATED':
      return {
        id: `task-created-${event.taskId}-${event.timestamp}`,
        user: event.creatorWallet?.slice(0, 10) + '...' || 'System',
        timestamp: 'just now',
        title: '📝 New Payment Task Created',
        description: `Task created for vendor ${event.vendorName || event.vendorAddress?.slice(0, 10) + '...'} - Amount: ${event.amount} ${event.token}${event.description ? ` - ${event.description}` : ''}`,
        badges: [
          { label: 'Task', variant: 'outline' },
          { label: event.status || 'Created', variant: 'secondary' },
        ],
        isUnread: true,
        type: 'task_created',
      };

    case 'CONNECTED':
      // Don't create notification for connection events
      return null as any;

    default:
      return {
        id: `event-${event.timestamp}`,
        user: 'System',
        timestamp: 'just now',
        title: event.type,
        description: JSON.stringify(event).slice(0, 100) + '...',
        badges: [{ label: 'Event', variant: 'outline' }],
        isUnread: true,
        type: 'other',
      };
  }
}

export function NotificationPanel({ isOpen, onClose, sessionId, onUnreadCountChange }: NotificationPanelProps) {
  const [activeTab, setActiveTab] = useState<'all' | 'unread'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [liveNotifications, setLiveNotifications] = useState<Notification[]>([]);
  
  // Connect to real-time events
  const { isConnected, lastEvent} = useTaskNotifications(sessionId);

  // Add new events to notifications list
  useEffect(() => {
    if (lastEvent && lastEvent.type !== 'CONNECTED') {
      const notification = taskEventToNotification(lastEvent);
      
      if (notification) {
        setLiveNotifications(prev => {
          // Avoid duplicates
          const exists = prev.some(n => n.id === notification.id);
          if (exists) return prev;
          
          // Add new notification at the beginning
          return [notification, ...prev];
        });
      }
    }
  }, [lastEvent]);

  // Only use live notifications (no hardcoded data)
  const allNotifications = [...liveNotifications];

  const filteredNotifications = allNotifications.filter((notification) => {
    const matchesTab = activeTab === 'all' || notification.isUnread;
    const matchesSearch =
      searchQuery === '' ||
      notification.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      notification.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      notification.user.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesTab && matchesSearch;
  });

  // Mark all as read handler
  const markAllAsRead = () => {
    setLiveNotifications(prev => 
      prev.map(n => ({ ...n, isUnread: false }))
    );
  };

  // Count unread
  const unreadCount = allNotifications.filter(n => n.isUnread).length;

  // Report unread count to parent
  useEffect(() => {
    if (onUnreadCountChange) {
      onUnreadCountChange(unreadCount);
    }
  }, [unreadCount, onUnreadCountChange]);

  return (
    <div
      className={cn(
        'bg-[#F5F5F4] flex-shrink-0 transition-all duration-300 ease-in-out overflow-hidden flex flex-col border-r border-[#E7E5E4]',
        isOpen ? 'w-[398px]' : 'w-0'
      )}
    >
      <div className="min-w-[398px] flex flex-col h-full">
        {/* Header */}
        <div className="flex items-center justify-between gap-[74px] px-4 py-2 border-b border-[#E7E5E4]">
          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="h-4 w-4 text-[#292524] hover:opacity-70 transition-opacity"
            >
              <X className="h-4 w-4" />
            </button>
            <h2 className="text-xl font-bold text-[#292524]">Updates</h2>
            
            {/* Connection status indicator */}
            {sessionId && (
              <div className={cn(
                "w-2 h-2 rounded-full",
                isConnected ? "bg-green-500" : "bg-gray-400"
              )} 
              title={isConnected ? "Connected to live updates" : "Disconnected"}
              />
            )}
          </div>

          {/* Tabs */}
          <Tabs value={activeTab} onValueChange={(value) => setActiveTab(value as 'all' | 'unread')} className="flex-1">
            <TabsList className="w-full bg-[#F5F5F4] p-[3px] h-9">
              <TabsTrigger
                value="all"
                className={cn(
                  'flex-1 text-sm font-medium rounded-lg',
                  activeTab === 'all' ? 'bg-[#E7E5E4]' : ''
                )}
              >
                All
              </TabsTrigger>
              <TabsTrigger
                value="unread"
                className={cn(
                  'flex-1 text-sm font-medium rounded-lg relative',
                  activeTab === 'unread' ? 'bg-[#E7E5E4]' : ''
                )}
              >
                Unread
                {unreadCount > 0 && (
                  <span className="ml-1 px-1.5 py-0.5 text-xs bg-red-500 text-white rounded-full">
                    {unreadCount}
                  </span>
                )}
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </div>

        {/* Search and Mark All Read */}
        <div className="px-4 py-4 space-y-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#78716C]" />
            <Input
              placeholder="Search by key word"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 bg-white border-[#D6D3D1] text-sm"
            />
          </div>
          
          {unreadCount > 0 && (
            <button
              onClick={markAllAsRead}
              className="text-xs text-[#0891B2] hover:underline"
            >
              Mark all as read
            </button>
          )}
        </div>

        {/* Notifications List */}
        <div className="flex-1 overflow-y-auto px-4 pb-4 space-y-2">
          {filteredNotifications.map((notification) => (
            <div
              key={notification.id}
              className={cn(
                'p-3 rounded-[10px] border border-[#E7E5E4] space-y-2 transition-all',
                notification.isUnread ? 'bg-white shadow-sm' : 'bg-white/60',
                notification.isUnread && 'animate-in slide-in-from-top-2 duration-300'
              )}
            >
              {/* Header */}
              <div className="flex items-center justify-between gap-5">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-[#292524]">
                    {notification.user}
                  </span>
                  {notification.isUnread && (
                    <div className="w-2 h-2 rounded-full bg-[#EF4444] animate-pulse" />
                  )}
                </div>
                <span className={cn(
                  "text-xs",
                  notification.isUnread ? "text-[#292524]" : "text-[#78716C]"
                )}>
                  {notification.timestamp}
                </span>
              </div>

              {/* Title */}
              <div className="text-xs font-medium text-[#292524]">
                {notification.title}
              </div>

              {/* Description */}
              <div className="text-xs text-[#78716C] line-clamp-3">
                {notification.description}
              </div>

              {/* Badges */}
              {notification.badges.length > 0 && (
                <div className="flex items-center gap-2 pt-1">
                  {notification.badges.map((badge, index) => (
                    <Badge
                      key={index}
                      variant={badge.variant}
                      className={cn(
                        'text-xs font-semibold px-2 py-0.5 h-auto',
                        badge.variant === 'outline' && 'bg-white border-[#E7E5E4] text-[#78716C]',
                        badge.variant === 'secondary' && 'bg-[#0891B2]/10 text-[#0891B2] border border-white/90'
                      )}
                    >
                      {badge.label}
                    </Badge>
                  ))}
                </div>
              )}
            </div>
          ))}

          {filteredNotifications.length === 0 && (
            <div className="flex items-center justify-center h-32 text-sm text-[#78716C]">
              {activeTab === 'unread' ? 'No unread notifications' : 'No notifications found'}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

