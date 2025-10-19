# Task Payment Notifications - Complete Setup Guide

This guide shows you how to receive real-time notifications when payment tasks are executed.

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                         Safe Blockchain                          │
│  (Transaction executed on-chain)                                 │
└────────────────────────────┬────────────────────────────────────┘
                             │
                             ▼
┌─────────────────────────────────────────────────────────────────┐
│                  Safe Transaction Service                        │
│  (Indexes blockchain events)                                     │
└────────────────────────────┬────────────────────────────────────┘
                             │
                             ▼ (sends to RabbitMQ)
┌─────────────────────────────────────────────────────────────────┐
│                    safe-events-service                           │
│  (Receives events, filters, sends webhooks)                      │
└────────────────────────────┬────────────────────────────────────┘
                             │
                             ▼ (HTTP POST webhook)
┌─────────────────────────────────────────────────────────────────┐
│              safe-management-app Backend                         │
│  POST /api/webhooks/safe-events                                  │
│  - Updates TaskBatch status                                      │
│  - Updates Task status to "paid"                                 │
│  - Broadcasts via SSE                                            │
└────────────────────────────┬────────────────────────────────────┘
                             │
                             ▼ (Server-Sent Events)
┌─────────────────────────────────────────────────────────────────┐
│              safe-management-app Frontend                        │
│  - Receives real-time updates                                    │
│  - Shows toast notification                                      │
│  - Refreshes task list                                           │
└─────────────────────────────────────────────────────────────────┘
```

## Step-by-Step Setup

### Step 1: Configure Webhook in safe-events-service Admin Panel

1. **Open the admin panel**: http://localhost:3000/admin
2. **Login** with credentials:
   - Email: `admin@safe`
   - Password: `password`

3. **Create a new webhook** with these settings:

```
Description: Safe Management App - Task Notifications
URL: http://localhost:5000/api/webhooks/safe-events
isActive: true
Authorization: Bearer super-secret-token
Chains: [1]  (or your chain ID)
Addresses: ["0xe193348fDC666476b80e1427e3a2Eb9646224994"]  (your Safe address)
Events:
  ✅ SEND_MULTISIG_TXS (for transaction execution)
  ✅ SEND_CONFIRMATIONS (optional - for signature tracking)
```

4. **Save** the webhook

### Step 2: Start Your Backend

Make sure your backend is running and can receive webhooks:

```bash
cd safe-wallet-docs/safe-management-app/backend
npm start
```

You should see:
```
🚀 Backend running on http://localhost:5000
   - Webhooks: http://localhost:5000/api/webhooks/safe-events
   - Events: http://localhost:5000/api/events/stream/:sessionId
```

### Step 3: Add Notification Provider to Your Frontend

Update your main layout to include the notification provider:

```tsx
// app/layout.tsx or app/page.tsx
import { TaskNotificationProvider } from '@/components/TaskNotificationProvider';

export default function RootLayout({ children }) {
  const sessionId = 'your-session-id'; // Get from your session context
  
  return (
    <html lang="en">
      <body>
        <TaskNotificationProvider sessionId={sessionId}>
          {children}
        </TaskNotificationProvider>
      </body>
    </html>
  );
}
```

### Step 4: Test the Setup

#### Test 1: Check SSE Connection

Open browser console and you should see:
```
📡 Connecting to SSE for session: <your-session-id>
✅ SSE Connected
📨 Received event: { type: 'CONNECTED', sessionId: '...' }
```

#### Test 2: Manually Trigger Test Event

```bash
curl -X POST http://localhost:5000/api/events/test/your-session-id \
  -H "Content-Type: application/json" \
  -d '{
    "type": "TASK_BATCH_COMPLETED",
    "data": {
      "batchId": "test-123",
      "taskCount": 3
    }
  }'
```

You should see a toast notification: **"✅ Payment Batch Completed! 3 vendors paid successfully"**

#### Test 3: Execute Real Payment Batch

1. Create some payment tasks in your app
2. Batch them into a Safe transaction
3. Sign and execute the transaction
4. Wait for blockchain confirmation (~15 seconds)
5. You should receive a notification!

### Step 5: Monitor the Flow

Watch the logs to see the event flow:

**safe-events-service console:**
```
[Nest] DEBUG [WebhookDispatcherService] Sending webhook to: http://localhost:5000/api/webhooks/safe-events
```

**safe-management-app backend console:**
```
📨 Received Safe event: EXECUTED_MULTISIG_TRANSACTION { safeTxHash: '0x...', ... }
✅ Task batch test-123 executed successfully!
   - 3 tasks marked as paid
   - Safe: 0xe193348fDC666476b80e1427e3a2Eb9646224994
```

**Frontend browser console:**
```
📨 Received event: { type: 'TASK_BATCH_COMPLETED', batchId: '...', taskCount: 3 }
✅ Task batch completed, refreshing data...
```

**Frontend UI:**
```
Toast notification appears:
┌────────────────────────────────────┐
│ ✅ Payment Batch Completed!        │
│ 3 vendors paid successfully        │
└────────────────────────────────────┘
```

## What Happens When a Task is Paid

### Database Updates

When a payment batch executes successfully:

1. **Transaction** table:
   ```sql
   UPDATE Transaction 
   SET isExecuted = true,
       isSuccessful = true,
       transactionHash = '0x...',
       executionDate = NOW()
   WHERE safeTxHash = '0x...'
   ```

2. **TaskBatch** table:
   ```sql
   UPDATE TaskBatch
   SET status = 'executed',
       executedAt = NOW()
   WHERE safeTxHash = '0x...'
   ```

3. **Task** table:
   ```sql
   UPDATE Task
   SET status = 'paid'
   WHERE batchId = 'batch-id'
   ```

### Frontend Updates

1. ✅ **Toast notification** appears
2. ✅ **Task list** refreshes automatically
3. ✅ **Task status** changes from "proposed" to "paid"
4. ✅ **Badge colors** update to show completion

## Customizing Notifications

### Custom Notification Messages

Edit `frontend/lib/useTaskNotifications.ts`:

```typescript
case 'TASK_BATCH_COMPLETED':
  toast({
    title: '🎉 Vendors Paid!',
    description: `Successfully paid ${data.taskCount} vendors`,
    duration: 5000,
  });
  
  // Play success sound
  new Audio('/sounds/success.mp3').play();
  
  // Show confetti animation
  confetti();
  break;
```

### Listen to Specific Events

```typescript
import { useTaskEventListener } from '@/lib/useTaskNotifications';

function MyComponent() {
  useTaskEventListener(sessionId, 'TASK_BATCH_COMPLETED', (event) => {
    console.log('Batch completed:', event.batchId);
    // Custom handling
    showCelebration();
    updateAnalytics();
  });
}
```

### Show Notification Badge

```tsx
import { useTaskNotifications } from '@/lib/useTaskNotifications';

function TasksPage() {
  const { isConnected, lastEvent } = useTaskNotifications(sessionId);
  
  return (
    <div>
      <h1>
        Tasks
        {isConnected && <Badge variant="success">🟢 Live</Badge>}
      </h1>
      
      {lastEvent?.type === 'TASK_BATCH_COMPLETED' && (
        <Alert>New payments completed!</Alert>
      )}
    </div>
  );
}
```

## Troubleshooting

### No Notifications Appearing

**Check 1: Is backend receiving webhook?**
```bash
# Should show webhook POST in backend logs
tail -f backend.log | grep "Received Safe event"
```

**Check 2: Is SSE connected?**
```bash
# Check browser console for:
✅ SSE Connected
```

**Check 3: Is webhook configured correctly?**
- Visit http://localhost:3000/admin
- Check webhook is `isActive: true`
- Check URL is correct: `http://localhost:5000/api/webhooks/safe-events`
- Check chain ID matches your Safe
- Check Safe address is in the addresses filter

**Check 4: Are events being sent?**
```bash
# Check safe-events-service logs
[Nest] DEBUG [WebhookDispatcherService] Sending webhook...
```

### Notifications Delayed

- Normal delay: 15-60 seconds (blockchain confirmation + indexing)
- Check RabbitMQ has messages
- Check Safe Transaction Service is running

### SSE Disconnects

SSE auto-reconnects in most browsers. If it doesn't:
```typescript
// Force reconnect
window.location.reload();
```

### Multiple Notifications for Same Event

- Check you don't have multiple SSE connections
- Check webhook isn't configured twice in admin panel

## Advanced: Email Notifications

Want to send emails when tasks are paid? Add to webhook handler:

```javascript
// backend/src/routes/webhooks.routes.js

async function handleExecutedTransaction(event) {
  // ... existing code ...
  
  if (taskBatch) {
    // Send email to admin
    await sendEmail({
      to: 'admin@company.com',
      subject: `Payment Batch Executed: ${taskBatch.tasks.length} vendors paid`,
      body: `
        Task batch ${taskBatch.id} has been executed successfully.
        
        Tasks paid: ${taskBatch.tasks.length}
        Safe: ${taskBatch.session.safeAddress}
        Transaction: ${txHash}
      `
    });
  }
}
```

## Security Notes

⚠️ **Important**: The webhook endpoint is currently open. In production:

1. **Add authentication**:
   ```javascript
   router.post('/safe-events', authenticateWebhook, async (req, res) => {
     // Verify Authorization header matches expected value
   });
   ```

2. **Verify webhook source**:
   ```javascript
   const expectedToken = process.env.WEBHOOK_SECRET;
   if (req.headers.authorization !== `Bearer ${expectedToken}`) {
     return res.status(401).send();
   }
   ```

3. **Use HTTPS** in production
4. **Rate limit** the webhook endpoint

## Summary Checklist

- [ ] safe-events-service running on port 3000
- [ ] RabbitMQ running on port 5672
- [ ] Webhook configured in admin panel
- [ ] Backend running on port 5000
- [ ] Frontend running on port 3000
- [ ] SSE connection established
- [ ] Test notification works
- [ ] Database updates on event
- [ ] Toast notifications appear
- [ ] Task list refreshes automatically

---

**You're all set!** 🎉 Your app will now show real-time notifications when payment tasks are executed.

