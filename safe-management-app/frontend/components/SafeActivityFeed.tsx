"use client";

import { useState, useCallback, useEffect } from 'react';
import { useSafeEvents, useSafeEventListener } from '@/lib/useSafeEvents';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Bell, CheckCircle, Clock, AlertCircle, ArrowDownCircle, ArrowUpCircle } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

interface SafeActivityFeedProps {
  safeAddress: string;
}

export function SafeActivityFeed({ safeAddress }: SafeActivityFeedProps) {
  const { events, isConnected, error } = useSafeEvents(safeAddress);
  const { toast } = useToast();
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);

  // Listen for specific events and show notifications
  useSafeEventListener(safeAddress, 'EXECUTED_MULTISIG_TRANSACTION', 
    useCallback((event) => {
      if (notificationsEnabled) {
        toast({
          title: event.failed ? 'Transaction Failed' : 'Transaction Executed',
          description: `Transaction ${event.safeTxHash.slice(0, 10)}... has been ${event.failed ? 'failed' : 'executed successfully'}`,
          variant: event.failed ? 'destructive' : 'default',
        });
      }
    }, [notificationsEnabled, toast])
  );

  useSafeEventListener(safeAddress, 'NEW_CONFIRMATION',
    useCallback((event) => {
      if (notificationsEnabled) {
        toast({
          title: 'New Signature',
          description: `Owner ${event.owner.slice(0, 10)}... signed transaction`,
        });
      }
    }, [notificationsEnabled, toast])
  );

  useSafeEventListener(safeAddress, 'INCOMING_ETHER',
    useCallback((event) => {
      if (notificationsEnabled) {
        toast({
          title: 'Payment Received',
          description: `Received ${event.value} wei`,
        });
      }
    }, [notificationsEnabled, toast])
  );

  useSafeEventListener(safeAddress, 'INCOMING_TOKEN',
    useCallback((event) => {
      if (notificationsEnabled) {
        toast({
          title: 'Token Received',
          description: `Received tokens from ${event.tokenAddress.slice(0, 10)}...`,
        });
      }
    }, [notificationsEnabled, toast])
  );

  const getEventIcon = (eventType: string) => {
    switch (eventType) {
      case 'EXECUTED_MULTISIG_TRANSACTION':
        return <CheckCircle className="h-4 w-4 text-green-500" />;
      case 'PENDING_MULTISIG_TRANSACTION':
        return <Clock className="h-4 w-4 text-yellow-500" />;
      case 'NEW_CONFIRMATION':
        return <CheckCircle className="h-4 w-4 text-blue-500" />;
      case 'INCOMING_ETHER':
      case 'INCOMING_TOKEN':
        return <ArrowDownCircle className="h-4 w-4 text-green-500" />;
      case 'OUTGOING_ETHER':
      case 'OUTGOING_TOKEN':
        return <ArrowUpCircle className="h-4 w-4 text-red-500" />;
      case 'DELETED_MULTISIG_TRANSACTION':
        return <AlertCircle className="h-4 w-4 text-red-500" />;
      default:
        return <Bell className="h-4 w-4 text-gray-500" />;
    }
  };

  const getEventLabel = (eventType: string) => {
    const labels: Record<string, string> = {
      'EXECUTED_MULTISIG_TRANSACTION': 'Executed',
      'PENDING_MULTISIG_TRANSACTION': 'Proposed',
      'NEW_CONFIRMATION': 'Signed',
      'DELETED_MULTISIG_TRANSACTION': 'Deleted',
      'INCOMING_ETHER': 'ETH Received',
      'OUTGOING_ETHER': 'ETH Sent',
      'INCOMING_TOKEN': 'Tokens Received',
      'OUTGOING_TOKEN': 'Tokens Sent',
      'MESSAGE_CREATED': 'Message Created',
      'MESSAGE_CONFIRMATION': 'Message Signed',
      'REORG_DETECTED': 'Chain Reorg',
    };
    return labels[eventType] || eventType;
  };

  const formatEventDetails = (event: any) => {
    switch (event.type) {
      case 'EXECUTED_MULTISIG_TRANSACTION':
        return `Tx: ${event.safeTxHash.slice(0, 10)}... ${event.failed ? '(Failed)' : ''}`;
      case 'PENDING_MULTISIG_TRANSACTION':
        return `Tx: ${event.safeTxHash.slice(0, 10)}... → ${event.to.slice(0, 10)}...`;
      case 'NEW_CONFIRMATION':
        return `By: ${event.owner.slice(0, 10)}... for ${event.safeTxHash.slice(0, 10)}...`;
      case 'INCOMING_ETHER':
      case 'OUTGOING_ETHER':
        return `${event.value} wei`;
      case 'INCOMING_TOKEN':
      case 'OUTGOING_TOKEN':
        return `Token: ${event.tokenAddress.slice(0, 10)}...`;
      default:
        return JSON.stringify(event).slice(0, 50) + '...';
    }
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>Live Activity Feed</CardTitle>
            <CardDescription>
              Real-time events for your Safe
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant={isConnected ? 'default' : 'secondary'}>
              {isConnected ? '🟢 Connected' : '🔴 Disconnected'}
            </Badge>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {error && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-md text-red-800 text-sm">
            {error}
          </div>
        )}

        {events.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <Bell className="h-8 w-8 mx-auto mb-2 opacity-50" />
            <p>No events yet. Waiting for Safe activity...</p>
          </div>
        ) : (
          <div className="space-y-2">
            {events.map((event, index) => (
              <div
                key={index}
                className="flex items-start gap-3 p-3 rounded-md border bg-card hover:bg-accent/50 transition-colors"
              >
                <div className="mt-0.5">
                  {getEventIcon(event.type)}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-medium text-sm">
                      {getEventLabel(event.type)}
                    </span>
                    <Badge variant="outline" className="text-xs">
                      Chain {event.chainId}
                    </Badge>
                  </div>
                  <p className="text-sm text-muted-foreground truncate">
                    {formatEventDetails(event)}
                  </p>
                </div>
                <div className="text-xs text-muted-foreground whitespace-nowrap">
                  {new Date().toLocaleTimeString()}
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

