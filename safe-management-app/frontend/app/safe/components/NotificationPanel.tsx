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
  onUnreadCountChange?: (count: number) => void;
  sessionId: string | null;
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
  type: string;
  rawEvent?: TaskEvent;
}

// Helper to format timestamp
function formatTimestamp(isoString?: string): string {
  if (!isoString) return new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
  const date = new Date(isoString);
  return date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
}

// Convert TaskEvent to Notification
function taskEventToNotification(event: TaskEvent): Notification {
  const id = `${event.type}-${event.timestamp || Date.now()}`;
  const timestamp = formatTimestamp(event.timestamp);
  
  switch (event.type) {
    case 'TASK_BATCH_COMPLETED':
      return {
        id,
        user: 'System',
        timestamp,
        title: 'Payment Batch Completed',
        description: `${event.taskCount || 0} vendor${event.taskCount !== 1 ? 's' : ''} paid successfully`,
        badges: [
          { label: 'Batch Payment', variant: 'secondary' },
          { label: 'Executed', variant: 'outline' }
        ],
        isUnread: true,
        type: event.type,
        rawEvent: event
      };
    
    case 'NEW_SIGNATURE':
      return {
        id,
        user: event.owner ? `${event.owner.slice(0, 6)}...${event.owner.slice(-4)}` : 'Unknown',
        timestamp,
        title: 'New Signature',
        description: `Transaction signed by ${event.owner?.slice(0, 10)}...`,
        badges: [
          { label: 'Signature', variant: 'secondary' }
        ],
        isUnread: true,
        type: event.type,
        rawEvent: event
      };
    
    case 'TASK_CREATED':
      return {
        id,
        user: event.creatorWallet ? `${event.creatorWallet.slice(0, 6)}...${event.creatorWallet.slice(-4)}` : 'System',
        timestamp,
        title: 'New Task Created',
        description: `Payment task for ${event.vendorName || event.vendorAddress?.slice(0, 10) + '...'} - ${event.amount} ${event.token}`,
        badges: [
          { label: 'Task', variant: 'secondary' },
          { label: event.status || 'pending', variant: 'outline' }
        ],
        isUnread: true,
        type: event.type,
        rawEvent: event
      };
    
    case 'EXECUTED_MULTISIG_TRANSACTION':
      return {
        id,
        user: 'Blockchain',
        timestamp,
        title: 'Transaction Executed',
        description: `Transaction ${event.safeTxHash?.slice(0, 10)}... executed ${event.failed === 'true' ? 'with errors' : 'successfully'}`,
        badges: [
          { label: 'Executed', variant: 'secondary' },
          { label: event.failed === 'true' ? 'Failed' : 'Success', variant: 'outline' }
        ],
        isUnread: true,
        type: event.type,
        rawEvent: event
      };
    
    case 'PENDING_MULTISIG_TRANSACTION':
      return {
        id,
        user: 'Safe',
        timestamp,
        title: 'New Pending Transaction',
        description: `Transaction ${event.safeTxHash?.slice(0, 10)}... proposed`,
        badges: [
          { label: 'Pending', variant: 'secondary' }
        ],
        isUnread: true,
        type: event.type,
        rawEvent: event
      };
    
    case 'INCOMING_ETHER':
      return {
        id,
        user: 'Blockchain',
        timestamp,
        title: 'Incoming ETH',
        description: `Received ${event.value ? (parseFloat(event.value) / 1e18).toFixed(4) : '0'} ETH`,
        badges: [
          { label: 'Incoming', variant: 'secondary' },
          { label: 'ETH', variant: 'outline' }
        ],
        isUnread: true,
        type: event.type,
        rawEvent: event
      };
    
    case 'INCOMING_TOKEN':
      return {
        id,
        user: 'Blockchain',
        timestamp,
        title: 'Incoming Tokens',
        description: `Received tokens from ${event.tokenAddress?.slice(0, 10)}...`,
        badges: [
          { label: 'Incoming', variant: 'secondary' },
          { label: 'Token', variant: 'outline' }
        ],
        isUnread: true,
        type: event.type,
        rawEvent: event
      };
    
    case 'DELETED_MULTISIG_TRANSACTION':
      return {
        id,
        user: 'Safe',
        timestamp,
        title: 'Transaction Deleted',
        description: `Transaction ${event.safeTxHash?.slice(0, 10)}... was rejected`,
        badges: [
          { label: 'Deleted', variant: 'secondary' }
        ],
        isUnread: true,
        type: event.type,
        rawEvent: event
      };
    
    case 'CONNECTED':
      return {
        id,
        user: 'System',
        timestamp,
        title: 'Connected to Notifications',
        description: 'Real-time notifications are now active',
        badges: [
          { label: 'Connected', variant: 'secondary' }
        ],
        isUnread: true,
        type: event.type,
        rawEvent: event
      };
    
    default:
      return {
        id,
        user: 'System',
        timestamp,
        title: event.type,
        description: 'New event received',
        badges: [],
        isUnread: true,
        type: event.type,
        rawEvent: event
      };
  }
}

export function NotificationPanel({ isOpen, onClose, onUnreadCountChange, sessionId }: NotificationPanelProps) {
  const [activeTab, setActiveTab] = useState<'all' | 'unread'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [notifications, setNotifications] = useState<Notification[]>([]);
  
  // Connect to real-time events from backend
  const { lastEvent, isConnected } = useTaskNotifications(sessionId);
  
  // Add new notifications from SSE events
  useEffect(() => {
    if (lastEvent) {
      const newNotification = taskEventToNotification(lastEvent);
      
      // Avoid duplicates
      setNotifications(prev => {
        const exists = prev.some(n => n.id === newNotification.id);
        if (exists) return prev;
        
        // Add to beginning of list (newest first)
        return [newNotification, ...prev];
      });
    }
  }, [lastEvent]);

  // Mark notification as read
  const markAsRead = (id: string) => {
    setNotifications(prev =>
      prev.map(n => n.id === id ? { ...n, isUnread: false } : n)
    );
  };

  // Remove notification
  const removeNotification = (id: string) => {
    setNotifications(prev => prev.filter(n => n.id !== id));
  };

  // Calculate and report unread count
  const unreadCount = notifications.filter(n => n.isUnread).length;
  
  useEffect(() => {
    if (onUnreadCountChange) {
      onUnreadCountChange(unreadCount);
    }
  }, [unreadCount, onUnreadCountChange]);

  const filteredNotifications = notifications.filter((notification) => {
    const matchesTab = activeTab === 'all' || notification.isUnread;
    const matchesSearch =
      searchQuery === '' ||
      notification.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      notification.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      notification.user.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesTab && matchesSearch;
  });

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
                  'flex-1 text-sm font-medium rounded-lg',
                  activeTab === 'unread' ? 'bg-[#E7E5E4]' : ''
                )}
              >
                Unread
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </div>

        {/* Search */}
        <div className="px-4 py-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#78716C]" />
            <Input
              placeholder="Search by key word"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 bg-white border-[#D6D3D1] text-sm"
            />
          </div>
        </div>

        {/* Notifications List */}
        <div className="flex-1 overflow-y-auto px-4 pb-4 space-y-2">
          {filteredNotifications.map((notification) => (
            <div
              key={notification.id}
              className={cn(
                'p-3 rounded-[10px] border border-[#E7E5E4] space-y-2 relative',
                notification.isUnread ? 'bg-white' : 'bg-white/60'
              )}
              onClick={() => notification.isUnread && markAsRead(notification.id)}
            >
              {/* Dismiss Button */}
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  removeNotification(notification.id);
                }}
                className="absolute top-2 right-2 h-4 w-4 text-[#78716C] hover:text-[#292524] transition-colors"
                aria-label="Dismiss notification"
              >
                <X className="h-4 w-4" />
              </button>

              {/* Header */}
              <div className="flex items-center justify-between gap-5 pr-6">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-[#292524]">
                    {notification.user}
                  </span>
                  {notification.isUnread && (
                    <div className="w-2 h-2 rounded-full bg-[#EF4444]" />
                  )}
                </div>
                <span className={cn(
                  "text-xs font-mono",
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
            <div className="flex flex-col items-center justify-center h-32 text-sm text-[#78716C] space-y-2">
              <div>
                {isConnected ? (
                  <>No notifications yet</>
                ) : (
                  <>Connecting to notifications...</>
                )}
              </div>
              {isConnected && (
                <div className="text-xs text-[#0891B2]">✓ Connected</div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

