# Creating Custom Events Guide

You can easily add new custom events to your notification system. Here's how:

---

## 📋 Quick Answer

**Yes!** You can create custom events in 3 simple steps:

1. **Backend**: Emit the event via SSE
2. **Frontend**: Add event type definition
3. **Frontend**: Handle the event in your hooks

---

## 🎯 Step-by-Step: Adding a New Custom Event

### Example: "Vendor Payment Failed" Event

Let's create a custom event that fires when a vendor payment fails.

---

### **Step 1: Emit Event from Backend**

Add to your backend webhook handler or any other service:

```javascript
// backend/src/routes/webhooks.routes.js

// Add a new handler function
async function handleFailedPayment(vendorId, amount, reason) {
  const event = {
    type: 'VENDOR_PAYMENT_FAILED',
    vendorId: vendorId,
    amount: amount,
    reason: reason,
    timestamp: new Date().toISOString(),
  };

  // Broadcast to all SSE clients
  broadcastEvent(event);
}

// Generic broadcast function (add this)
function broadcastEvent(event) {
  if (global.sseClients) {
    global.sseClients.forEach(client => {
      // Optionally filter by sessionId
      client.res.write(`data: ${JSON.stringify(event)}\n\n`);
    });
  }
}

// Use it in your webhook handler
async function handleExecutedTransaction(event) {
  // ... existing code ...
  
  if (taskBatch) {
    if (failed === 'true' || failed === true) {
      // Emit custom event
      handleFailedPayment(
        taskBatch.vendorId,
        taskBatch.amount,
        'Transaction failed on-chain'
      );
    }
  }
}
```

---

### **Step 2: Add Event Type to Frontend**

Update your TypeScript types:

```typescript
// frontend/lib/useTaskNotifications.ts

export interface TaskEvent {
  type: 
    | 'TASK_BATCH_COMPLETED'
    | 'NEW_SIGNATURE'
    | 'CONNECTED'
    | 'TEST_EVENT'
    | 'VENDOR_PAYMENT_FAILED'     // ✅ Add new type
    | 'INVOICE_UPLOADED'           // ✅ Add another one
    | 'TASK_REMINDER'              // ✅ And another
    | string;                       // Allow any string for flexibility
  
  // Event-specific fields
  batchId?: string;
  sessionId?: string;
  taskCount?: number;
  safeTxHash?: string;
  owner?: string;
  
  // New custom fields
  vendorId?: string;              // ✅ For vendor events
  amount?: string;                // ✅ For payment events
  reason?: string;                // ✅ For failure reasons
  invoiceUrl?: string;            // ✅ For invoice events
  
  timestamp?: string;
  [key: string]: any;             // Allow additional properties
}
```

---

### **Step 3: Handle Event in Hook**

Add handler in `useTaskNotifications`:

```typescript
// frontend/lib/useTaskNotifications.ts

export function useTaskNotifications(sessionId: string | null) {
  // ... existing code ...

  eventSource.onmessage = (event) => {
    try {
      const data: TaskEvent = JSON.parse(event.data);
      
      setLastEvent(data);

      // Handle different event types
      switch (data.type) {
        case 'CONNECTED':
          console.log('Connected to task notifications');
          break;

        case 'TASK_BATCH_COMPLETED':
          toast({
            title: '✅ Payment Batch Completed!',
            description: `${data.taskCount} vendors paid successfully`,
            duration: 5000,
          });
          break;

        case 'NEW_SIGNATURE':
          toast({
            title: '✍️ New Signature',
            description: `Transaction signed by ${data.owner?.slice(0, 10)}...`,
            duration: 3000,
          });
          break;

        // ✅ NEW: Handle custom event
        case 'VENDOR_PAYMENT_FAILED':
          toast({
            title: '❌ Payment Failed',
            description: `Payment to vendor ${data.vendorId?.slice(0, 10)}... failed: ${data.reason}`,
            variant: 'destructive',
            duration: 7000,
          });
          break;

        // ✅ NEW: Another custom event
        case 'INVOICE_UPLOADED':
          toast({
            title: '📄 Invoice Uploaded',
            description: 'New invoice has been uploaded and is ready for review',
            duration: 4000,
          });
          break;

        // ✅ NEW: Task reminder
        case 'TASK_REMINDER':
          toast({
            title: '⏰ Task Reminder',
            description: 'You have pending tasks that need attention',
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
}
```

---

### **Step 4: Add to Notification Panel**

Update notification converter:

```typescript
// frontend/components/NotificationPanel.tsx (or .enhanced.tsx)

function taskEventToNotification(event: TaskEvent): Notification {
  switch (event.type) {
    // ... existing cases ...

    // ✅ NEW: Custom event notification
    case 'VENDOR_PAYMENT_FAILED':
      return {
        id: `payment-failed-${event.vendorId}-${event.timestamp}`,
        user: 'Payment System',
        timestamp: 'just now',
        title: '❌ Payment Failed',
        description: `Payment to vendor ${event.vendorId?.slice(0, 10)}... failed. Reason: ${event.reason}`,
        badges: [
          { label: 'Failed', variant: 'outline' },
          { label: 'Action Required', variant: 'secondary' },
        ],
        isUnread: true,
        type: 'payment_failed',
      };

    case 'INVOICE_UPLOADED':
      return {
        id: `invoice-${event.timestamp}`,
        user: event.uploader || 'System',
        timestamp: 'just now',
        title: '📄 New Invoice',
        description: `Invoice uploaded for ${event.amount} USDS`,
        badges: [
          { label: 'Invoice', variant: 'outline' },
          { label: 'Pending Review', variant: 'secondary' },
        ],
        isUnread: true,
        type: 'invoice',
      };

    case 'TASK_REMINDER':
      return {
        id: `reminder-${event.timestamp}`,
        user: 'System',
        timestamp: 'just now',
        title: '⏰ Task Reminder',
        description: `You have ${event.taskCount} pending tasks`,
        badges: [
          { label: 'Reminder', variant: 'outline' },
        ],
        isUnread: true,
        type: 'reminder',
      };

    default:
      return {
        id: `event-${event.timestamp}`,
        user: 'System',
        timestamp: 'just now',
        title: event.type,
        description: JSON.stringify(event).slice(0, 100),
        badges: [{ label: 'Event', variant: 'outline' }],
        isUnread: true,
        type: 'other',
      };
  }
}
```

---

### **Step 5: Listen for Specific Custom Events**

Use the event listener hook:

```typescript
// In any component
import { useTaskEventListener } from '@/lib/useTaskNotifications';

function VendorPaymentsPage() {
  const { sessionId } = useSafeContext();
  const [failedPayments, setFailedPayments] = useState([]);

  // ✅ Listen for payment failures
  useTaskEventListener(sessionId, 'VENDOR_PAYMENT_FAILED', (event) => {
    console.log('Payment failed!', event);
    
    // Add to failed payments list
    setFailedPayments(prev => [...prev, event]);
    
    // Play error sound
    new Audio('/sounds/error.mp3').play();
    
    // Show alert
    alert(`Payment failed: ${event.reason}`);
  });

  return (
    <div>
      <h2>Failed Payments</h2>
      {failedPayments.map(payment => (
        <div key={payment.vendorId}>
          Vendor: {payment.vendorId}, Reason: {payment.reason}
        </div>
      ))}
    </div>
  );
}
```

---

## 🚀 Real-World Examples

### **Example 1: Invoice Upload Event**

**Backend** (OCR service or upload handler):
```javascript
// backend/src/routes/ocr.routes.js

router.post('/upload-invoice', async (req, res) => {
  // ... handle file upload ...
  
  // Emit custom event
  const event = {
    type: 'INVOICE_UPLOADED',
    invoiceUrl: uploadedFileUrl,
    vendorId: req.body.vendorId,
    amount: req.body.amount,
    sessionId: req.body.sessionId,
    timestamp: new Date().toISOString(),
  };
  
  broadcastEventToSession(event, req.body.sessionId);
  
  res.json({ success: true });
});

function broadcastEventToSession(event, sessionId) {
  global.sseClients
    .filter(client => client.sessionId === sessionId)
    .forEach(client => {
      client.res.write(`data: ${JSON.stringify(event)}\n\n`);
    });
}
```

**Frontend**:
```typescript
// Listen for invoice uploads
useTaskEventListener(sessionId, 'INVOICE_UPLOADED', async (event) => {
  // Refresh task that got the invoice
  await refreshTask(event.taskId);
  
  // Show success message
  toast({
    title: '📄 Invoice Received',
    description: 'Invoice has been uploaded and processed',
  });
});
```

---

### **Example 2: Task Due Date Reminder**

**Backend** (cron job or scheduled task):
```javascript
// backend/src/services/reminderService.js

async function checkDueTasks() {
  const dueTasks = await prisma.task.findMany({
    where: {
      status: 'needs_invoice',
      month: {
        lte: new Date(),
      },
    },
    include: { session: true },
  });

  // Group by session
  const tasksBySession = {};
  dueTasks.forEach(task => {
    if (!tasksBySession[task.sessionId]) {
      tasksBySession[task.sessionId] = [];
    }
    tasksBySession[task.sessionId].push(task);
  });

  // Send reminder for each session
  Object.entries(tasksBySession).forEach(([sessionId, tasks]) => {
    const event = {
      type: 'TASK_REMINDER',
      taskCount: tasks.length,
      sessionId: sessionId,
      tasks: tasks.map(t => ({ id: t.id, vendorId: t.vendorId })),
      timestamp: new Date().toISOString(),
    };
    
    broadcastEventToSession(event, sessionId);
  });
}

// Run every hour
setInterval(checkDueTasks, 60 * 60 * 1000);
```

**Frontend**:
```typescript
// Show banner when tasks are overdue
useTaskEventListener(sessionId, 'TASK_REMINDER', (event) => {
  setShowReminderBanner(true);
  setOverdueCount(event.taskCount);
});
```

---

### **Example 3: Safe Balance Low Warning**

**Backend** (balance monitoring service):
```javascript
// backend/src/services/balanceMonitor.js

async function checkBalances() {
  const sessions = await prisma.safeSession.findMany();
  
  for (const session of sessions) {
    const balance = await getBalance(session.safeAddress);
    
    if (balance < MINIMUM_BALANCE) {
      const event = {
        type: 'BALANCE_LOW',
        safeAddress: session.safeAddress,
        currentBalance: balance,
        minimumBalance: MINIMUM_BALANCE,
        sessionId: session.id,
        timestamp: new Date().toISOString(),
      };
      
      broadcastEventToSession(event, session.id);
    }
  }
}
```

**Frontend**:
```typescript
useTaskEventListener(sessionId, 'BALANCE_LOW', (event) => {
  toast({
    title: '⚠️ Low Balance Warning',
    description: `Safe balance is ${event.currentBalance} ETH. Please top up.`,
    variant: 'destructive',
    duration: 10000,
  });
});
```

---

## 📊 Event Types You Can Create

Here are some ideas for custom events:

| Event Type | Use Case | Data Fields |
|------------|----------|-------------|
| `VENDOR_PAYMENT_FAILED` | Payment execution fails | `vendorId`, `amount`, `reason` |
| `INVOICE_UPLOADED` | New invoice added | `invoiceUrl`, `vendorId`, `amount` |
| `TASK_REMINDER` | Overdue tasks | `taskCount`, `tasks[]` |
| `BALANCE_LOW` | Safe balance warning | `currentBalance`, `minimumBalance` |
| `APPROVAL_REQUIRED` | Task needs approval | `taskId`, `vendorName` |
| `BATCH_PROPOSED` | New batch created | `batchId`, `taskCount` |
| `MONTH_END_CLOSING` | Monthly closing reminder | `month`, `pendingTasks` |
| `SIGNATURE_THRESHOLD_MET` | Enough signatures | `safeTxHash`, `signaturesCount` |
| `NEW_TASK_ASSIGNED` | Task assigned to you | `taskId`, `assignee` |
| `COMMENT_ADDED` | New comment on task | `taskId`, `commenter`, `comment` |

---

## 🔧 Helper Functions

### **Backend: Broadcast to All Clients**

```javascript
// backend/src/utils/sseHelper.js

function broadcastToAll(event) {
  if (!global.sseClients) return;
  
  global.sseClients.forEach(client => {
    try {
      client.res.write(`data: ${JSON.stringify(event)}\n\n`);
    } catch (error) {
      console.error('Failed to send SSE:', error);
    }
  });
}

function broadcastToSession(event, sessionId) {
  if (!global.sseClients) return;
  
  global.sseClients
    .filter(client => client.sessionId === sessionId)
    .forEach(client => {
      try {
        client.res.write(`data: ${JSON.stringify(event)}\n\n`);
      } catch (error) {
        console.error('Failed to send SSE:', error);
      }
    });
}

module.exports = { broadcastToAll, broadcastToSession };
```

### **Frontend: Custom Hook for Specific Events**

```typescript
// frontend/lib/useCustomEvent.ts

export function useCustomEvent<T = any>(
  sessionId: string | null,
  eventType: string,
  onEvent: (data: T) => void
) {
  const { lastEvent } = useTaskNotifications(sessionId);
  
  useEffect(() => {
    if (lastEvent && lastEvent.type === eventType) {
      onEvent(lastEvent as T);
    }
  }, [lastEvent, eventType, onEvent]);
}

// Usage:
useCustomEvent<{ vendorId: string; amount: string }>(
  sessionId,
  'VENDOR_PAYMENT_FAILED',
  (data) => {
    console.log('Failed payment:', data.vendorId, data.amount);
  }
);
```

---

## 🎨 Advanced: Event Priority System

Add priority levels to events:

```typescript
interface TaskEvent {
  type: string;
  priority?: 'low' | 'medium' | 'high' | 'critical';
  // ... other fields
}

// In notification panel
function taskEventToNotification(event: TaskEvent): Notification {
  const priorityColors = {
    low: 'text-blue-500',
    medium: 'text-yellow-500',
    high: 'text-orange-500',
    critical: 'text-red-500',
  };
  
  return {
    // ... other fields
    className: priorityColors[event.priority || 'low'],
    badges: [
      { label: event.priority?.toUpperCase() || 'INFO', variant: 'outline' },
    ],
  };
}
```

---

## ✅ Best Practices

1. **Use descriptive event names**: `VENDOR_PAYMENT_FAILED` not `FAIL`
2. **Include timestamp**: Always add `timestamp: new Date().toISOString()`
3. **Add sessionId**: Filter events per session for privacy
4. **Type your events**: Define TypeScript interfaces for each event
5. **Handle gracefully**: Use default cases for unknown events
6. **Test events**: Use the test endpoint to verify

---

## 🧪 Testing Custom Events

Test your new event:

```bash
curl -X POST http://localhost:5000/api/events/test/your-session-id \
  -H "Content-Type: application/json" \
  -d '{
    "type": "VENDOR_PAYMENT_FAILED",
    "data": {
      "vendorId": "vendor-123",
      "amount": "1000 USDS",
      "reason": "Insufficient balance"
    }
  }'
```

---

## 📝 Summary Checklist

To add a new custom event:

- [ ] Define event type in TypeScript
- [ ] Emit event from backend (webhook, service, cron job, etc.)
- [ ] Add handler in `useTaskNotifications` hook
- [ ] Add notification converter in `NotificationPanel`
- [ ] Add specific listener using `useTaskEventListener` (optional)
- [ ] Test with manual trigger
- [ ] Document the event

---

**You can create any custom event you need!** Just follow this pattern and you'll have real-time notifications for any action in your app. 🚀

