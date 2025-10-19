# Quick Setup: Task Payment Notifications

## 3-Minute Setup Guide

### 1️⃣ Configure Webhook (1 min)

Visit http://localhost:3000/admin (safe-events-service admin panel)

**Login**: `admin@safe` / `password`

**Create webhook**:
- URL: `http://localhost:5000/api/webhooks/safe-events`
- Authorization: `Bearer super-secret-token`
- Chains: `[1]`
- Addresses: `["0xe193348fDC666476b80e1427e3a2Eb9646224994"]`
- Events: Check `SEND_MULTISIG_TXS`
- isActive: `true`

### 2️⃣ Add Provider to Frontend (1 min)

```tsx
// app/layout.tsx
import { TaskNotificationProvider } from '@/components/TaskNotificationProvider';

export default function Layout({ children }) {
  const sessionId = 'your-session-id'; // Get from your session
  
  return (
    <TaskNotificationProvider sessionId={sessionId}>
      {children}
    </TaskNotificationProvider>
  );
}
```

### 3️⃣ Test It (1 min)

```bash
# Test notification
curl -X POST http://localhost:5000/api/events/test/your-session-id \
  -H "Content-Type: application/json" \
  -d '{"type":"TASK_BATCH_COMPLETED","data":{"taskCount":3}}'
```

**Expected**: Toast notification appears! ✅

---

## What You Get

✅ **Real-time notifications** when tasks are paid  
✅ **Automatic task status updates** (proposed → paid)  
✅ **Toast messages** with payment details  
✅ **Auto-refresh** of task list  
✅ **Signature notifications** when team members sign  

---

## Files Created

```
backend/
  src/routes/
    ✅ webhooks.routes.js  (receives events from safe-events-service)
    ✅ events.routes.js    (SSE endpoint for real-time updates)
  
frontend/
  lib/
    ✅ useTaskNotifications.ts     (React hook for SSE)
  components/
    ✅ TaskNotificationProvider.tsx (Provider component)
```

---

## How It Works

```
Payment Executed → Safe Transaction Service → RabbitMQ 
  → safe-events-service → Webhook → Your Backend 
  → Database Update → SSE → Frontend → Toast! 🎉
```

---

## Quick Test

1. Open browser console
2. Should see: `✅ SSE Connected`
3. Execute a payment batch
4. Wait ~15 seconds
5. See notification! 🎉

---

Need help? Check `TASK_NOTIFICATIONS_SETUP.md` for detailed guide.

