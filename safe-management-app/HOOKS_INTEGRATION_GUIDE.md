# Notification Hooks Integration Guide

## Overview of the Hooks

We created two powerful hooks to enable real-time notifications in your Safe management app:

### 1. `useTaskNotifications` - Main SSE Connection Hook
### 2. `useTaskEventListener` - Specific Event Listener Hook

---

## 📖 Complete Hook Explanations

### **Hook #1: `useTaskNotifications`**

**Location**: `frontend/lib/useTaskNotifications.ts`

**Purpose**: Manages the Server-Sent Events (SSE) connection to your backend

**Usage**:
```typescript
const { isConnected, lastEvent } = useTaskNotifications(sessionId);
```

**Parameters**:
- `sessionId: string | null` - The session ID to listen for events

**Returns**:
- `isConnected: boolean` - Whether SSE is connected to the backend
- `lastEvent: TaskEvent | null` - The most recent event received

**What it does internally**:
1. Creates an `EventSource` connection to `http://localhost:5000/api/events/stream/${sessionId}`
2. Listens for messages from the server
3. Parses JSON events
4. **Automatically shows toast notifications** for:
   - `TASK_BATCH_COMPLETED` → "✅ Payment Batch Completed!"
   - `NEW_SIGNATURE` → "✍️ New Signature"
5. Updates state when new events arrive
6. Handles reconnection on errors
7. Cleans up connection on unmount

**Event Flow**:
```
Backend SSE Endpoint
        ↓
  EventSource API
        ↓
useTaskNotifications Hook
        ↓
   Toast Notification (automatic)
        ↓
   lastEvent State (for custom handling)
```

---

### **Hook #2: `useTaskEventListener`**

**Location**: `frontend/lib/useTaskNotifications.ts`

**Purpose**: Listen for specific event types and run custom code

**Usage**:
```typescript
useTaskEventListener(sessionId, 'TASK_BATCH_COMPLETED', (event) => {
  console.log('Payment completed!', event);
  refreshTaskList();
  playSuccessSound();
});
```

**Parameters**:
- `sessionId: string | null` - The session ID
- `eventType: string` - The specific event type to listen for
- `callback: (event: TaskEvent) => void` - Function to call when event occurs

**What it does**:
- Filters events by type
- Only calls your callback for matching events
- Useful for triggering specific actions

**Example Use Cases**:

```typescript
// 1. Refresh data when batch completes
useTaskEventListener(sessionId, 'TASK_BATCH_COMPLETED', async (event) => {
  await fetchTasks(); // Refresh task list
  router.refresh(); // Refresh page
});

// 2. Show custom UI when signature received
useTaskEventListener(sessionId, 'NEW_SIGNATURE', (event) => {
  setSignatureCount(prev => prev + 1);
  showConfetti();
});

// 3. Update specific transaction
useTaskEventListener(sessionId, 'TASK_BATCH_COMPLETED', (event) => {
  updateTransactionInList(event.batchId, { status: 'completed' });
});
```

---

## 🔌 Integration Patterns

### **Pattern 1: Use in Layout (Global Notifications)**

Add to your layout to enable notifications app-wide:

```tsx
// app/safe/layout.tsx
'use client';

import { TaskNotificationProvider } from '@/components/TaskNotificationProvider';
import { useSafeContext } from '../providers/SafeProvider';

export default function SafeLayout({ children }) {
  const { sessionId } = useSafeContext(); // Get session from context
  
  return (
    <TaskNotificationProvider sessionId={sessionId}>
      {/* Your existing layout */}
      <Sidebar />
      <NotificationPanel />
      <main>{children}</main>
    </TaskNotificationProvider>
  );
}
```

**What this does**:
- ✅ Automatic toast notifications for all events
- ✅ Auto-refresh page when batch completes
- ✅ Single SSE connection for entire app

---

### **Pattern 2: Use in NotificationPanel (Live Updates)**

Add real-time events to your notification list:

```tsx
// components/NotificationPanel.tsx
import { useTaskNotifications } from '@/lib/useTaskNotifications';

export function NotificationPanel({ sessionId }) {
  const [notifications, setNotifications] = useState([]);
  const { isConnected, lastEvent } = useTaskNotifications(sessionId);
  
  // Add new events to notification list
  useEffect(() => {
    if (lastEvent && lastEvent.type !== 'CONNECTED') {
      const notification = {
        id: Date.now(),
        title: lastEvent.type,
        description: `Event: ${JSON.stringify(lastEvent)}`,
        timestamp: 'just now',
        isUnread: true,
      };
      
      setNotifications(prev => [notification, ...prev]);
    }
  }, [lastEvent]);
  
  return (
    <div>
      {/* Show connection status */}
      <div className="status">
        {isConnected ? '🟢 Live' : '🔴 Offline'}
      </div>
      
      {/* Render notifications */}
      {notifications.map(n => (
        <NotificationItem key={n.id} {...n} />
      ))}
    </div>
  );
}
```

**What this does**:
- ✅ Real-time notification list
- ✅ Shows connection status
- ✅ New notifications appear instantly

---

### **Pattern 3: Use in Task Page (Specific Actions)**

Trigger specific UI updates on events:

```tsx
// app/safe/tasks/page.tsx
import { useTaskEventListener } from '@/lib/useTaskNotifications';
import { useSafeContext } from '../providers/SafeProvider';

export default function TasksPage() {
  const { sessionId } = useSafeContext();
  const [tasks, setTasks] = useState([]);
  const [showCelebration, setShowCelebration] = useState(false);
  
  // Listen for batch completion
  useTaskEventListener(sessionId, 'TASK_BATCH_COMPLETED', (event) => {
    console.log('Batch completed!', event);
    
    // Show celebration animation
    setShowCelebration(true);
    setTimeout(() => setShowCelebration(false), 3000);
    
    // Refresh tasks
    fetchTasks();
    
    // Play sound
    new Audio('/sounds/success.mp3').play();
  });
  
  return (
    <div>
      {showCelebration && <ConfettiAnimation />}
      <TaskList tasks={tasks} />
    </div>
  );
}
```

**What this does**:
- ✅ Custom animations on completion
- ✅ Sound effects
- ✅ Refresh specific data

---

### **Pattern 4: Multiple Event Listeners**

Listen to different events for different actions:

```tsx
function Dashboard() {
  const { sessionId } = useSafeContext();
  const [stats, setStats] = useState({ paid: 0, pending: 0 });
  
  // Update stats when batch completes
  useTaskEventListener(sessionId, 'TASK_BATCH_COMPLETED', (event) => {
    setStats(prev => ({
      ...prev,
      paid: prev.paid + event.taskCount
    }));
  });
  
  // Show signature counter
  useTaskEventListener(sessionId, 'NEW_SIGNATURE', (event) => {
    showToast(`${event.owner} signed!`);
  });
  
  return (
    <div>
      <StatCard label="Paid" value={stats.paid} />
      <StatCard label="Pending" value={stats.pending} />
    </div>
  );
}
```

---

## 🎯 Integration Steps

### **Step 1: Update Your Layout**

```tsx
// app/safe/layout.tsx
'use client';

import { useState } from 'react';
import { SafeProviderWrapper } from '../providers/SafeProvider';
import { NotificationPanel } from './components/NotificationPanel';
import { TaskNotificationProvider } from '@/components/TaskNotificationProvider';
import { useSafeContext } from '../providers/SafeProvider';

function LayoutContent({ children }) {
  const { sessionId } = useSafeContext(); // Get session from your context
  const [notificationPanelOpen, setNotificationPanelOpen] = useState(false);
  
  return (
    <TaskNotificationProvider sessionId={sessionId}>
      <div className="flex h-screen">
        <Sidebar 
          onNotificationClick={() => setNotificationPanelOpen(!notificationPanelOpen)}
        />
        
        <NotificationPanel
          isOpen={notificationPanelOpen}
          onClose={() => setNotificationPanelOpen(false)}
          sessionId={sessionId} {/* Pass sessionId */}
        />
        
        <main>{children}</main>
      </div>
    </TaskNotificationProvider>
  );
}

export default function SafeLayout({ children }) {
  return (
    <SafeProviderWrapper>
      <LayoutContent>{children}</LayoutContent>
    </SafeProviderWrapper>
  );
}
```

### **Step 2: Update NotificationPanel**

Replace your current `NotificationPanel.tsx` with the enhanced version:

```bash
# Backup current version
cp frontend/app/safe/components/NotificationPanel.tsx \
   frontend/app/safe/components/NotificationPanel.backup.tsx

# Copy enhanced version
cp frontend/app/safe/components/NotificationPanel.enhanced.tsx \
   frontend/app/safe/components/NotificationPanel.tsx
```

Or manually integrate the changes from `NotificationPanel.enhanced.tsx`

### **Step 3: Test the Integration**

1. **Start your backend**:
   ```bash
   cd safe-wallet-docs/safe-management-app/backend
   npm start
   ```

2. **Start your frontend**:
   ```bash
   cd safe-wallet-docs/safe-management-app/frontend
   npm run dev
   ```

3. **Check browser console**:
   ```
   Should see:
   📡 Connecting to SSE for session: <your-session-id>
   ✅ SSE Connected
   ```

4. **Test with manual event**:
   ```bash
   curl -X POST http://localhost:5000/api/events/test/your-session-id \
     -H "Content-Type: application/json" \
     -d '{
       "type": "TASK_BATCH_COMPLETED",
       "data": {
         "batchId": "test-123",
         "taskCount": 5
       }
     }'
   ```

5. **Expected results**:
   - ✅ Toast notification appears
   - ✅ New notification in panel
   - ✅ Red dot on notification
   - ✅ Unread count updates

---

## 🎨 Customization Examples

### **Custom Toast Styling**

```typescript
// lib/useTaskNotifications.ts
case 'TASK_BATCH_COMPLETED':
  toast({
    title: '🎉 Payment Success!',
    description: `${data.taskCount} vendors paid`,
    duration: 5000,
    className: 'bg-green-50 border-green-200',
  });
  break;
```

### **Custom Event Handling**

```typescript
// Add to NotificationPanel
function taskEventToNotification(event: TaskEvent): Notification {
  switch (event.type) {
    case 'TASK_BATCH_COMPLETED':
      return {
        id: `batch-${event.batchId}`,
        user: '💰 Payment System',
        timestamp: 'just now',
        title: 'Vendors Paid Successfully',
        description: `${event.taskCount} payment tasks completed`,
        badges: [
          { label: '✅ Success', variant: 'secondary' },
        ],
        isUnread: true,
      };
    // Add more cases...
  }
}
```

### **Add Sound Effects**

```typescript
useTaskEventListener(sessionId, 'TASK_BATCH_COMPLETED', () => {
  const audio = new Audio('/sounds/payment-success.mp3');
  audio.play();
});
```

### **Browser Notifications**

```typescript
useTaskEventListener(sessionId, 'TASK_BATCH_COMPLETED', (event) => {
  if ('Notification' in window && Notification.permission === 'granted') {
    new Notification('Payment Completed!', {
      body: `${event.taskCount} vendors paid`,
      icon: '/logo.png',
    });
  }
});
```

---

## 🐛 Troubleshooting

### **No events received**

**Check 1**: Is SSE connected?
```typescript
const { isConnected } = useTaskNotifications(sessionId);
console.log('Connected:', isConnected);
```

**Check 2**: Is sessionId valid?
```typescript
console.log('Session ID:', sessionId);
// Should not be null or undefined
```

**Check 3**: Is backend running?
```bash
curl http://localhost:5000/api/events/clients
# Should show connected clients
```

### **Multiple toast notifications**

This happens if you use `useTaskNotifications` in multiple components.

**Solution**: Use `TaskNotificationProvider` once in layout, and `useTaskEventListener` in other components.

### **Events not showing in panel**

**Check**: Are you converting events to notifications?
```typescript
useEffect(() => {
  if (lastEvent) {
    const notification = taskEventToNotification(lastEvent);
    setNotifications(prev => [notification, ...prev]);
  }
}, [lastEvent]);
```

---

## 📊 Event Types Reference

| Event Type | When It Fires | Data Included |
|------------|---------------|---------------|
| `CONNECTED` | Initial connection | `sessionId` |
| `TASK_BATCH_COMPLETED` | Payment batch executed | `batchId`, `taskCount`, `sessionId` |
| `NEW_SIGNATURE` | Transaction signed | `safeTxHash`, `owner` |
| `TEST_EVENT` | Manual test trigger | Custom data |

---

## 🎯 Best Practices

### ✅ Do's

- ✅ Use `TaskNotificationProvider` once in layout
- ✅ Use `useTaskEventListener` for specific actions
- ✅ Check `isConnected` before relying on events
- ✅ Handle `null` sessionId gracefully
- ✅ Clean up side effects in listeners

### ❌ Don'ts

- ❌ Don't use `useTaskNotifications` in multiple components (causes multiple connections)
- ❌ Don't forget to pass `sessionId` to components
- ❌ Don't perform heavy operations in event listeners
- ❌ Don't rely solely on events (backend could be down)

---

## 📚 Complete Example

See the enhanced `NotificationPanel.enhanced.tsx` for a complete working example that:
- ✅ Shows connection status
- ✅ Displays real-time notifications
- ✅ Combines live events with hardcoded ones
- ✅ Shows unread count
- ✅ Has mark-all-read functionality
- ✅ Animates new notifications

---

**You're all set!** Your notification system is now integrated with real-time blockchain events. 🎉

