# Troubleshooting: No Tasks Showing in UI

## Quick Checklist

### ✅ Step 1: Verify Seed Data is Loaded
Run this command to check if tasks exist in the database:
```bash
cd safe-management-app/backend
npx prisma studio
```

Look for:
- **SafeSession** table: Should have 2 sessions
- **Task** table: Should have 12 tasks

### ✅ Step 2: Check the Month
**IMPORTANT**: The seed data is for **October 2025**, not October 2024!

1. Open your app: `http://localhost:3000/safe/tasks`
2. Look at the month picker - is it showing "Oct 2025"?
3. If not, **click the date picker and select October 2025**

The seed data has:
- Month: **October 2025** (`2025-10-01`)
- All 12 tasks are grouped under this month

### ✅ Step 3: Check Browser Console
Open browser DevTools (F12) and check:

1. Are there any errors in the console?
2. Look for logs starting with `[TaskService]` or `[TasksPage]`
3. Check if the API call shows the correct month:
   ```
   [TaskService] Fetching tasks... { sessionId: "...", params: { month: "2025-10" } }
   ```

### ✅ Step 4: Test API Directly
Open this URL in your browser:
```
http://localhost:5000/api/tasks/550e8400-e29b-41d4-a716-446655440001?month=2025-10
```

You should see JSON data with 7 tasks for Sky Frontier Foundation.

### ✅ Step 5: Check Session ID
The frontend should be using one of these sessions:
- **Sky Frontier Foundation**: `550e8400-e29b-41d4-a716-446655440001` (default)
- **Sky Buffer Budget**: `550e8400-e29b-41d4-a716-446655440002`

Check in browser console:
```javascript
localStorage.getItem('safe_active_session_id')
```

### ✅ Step 6: Clear Cache and Reload
1. Clear browser cache (Ctrl+Shift+Del)
2. Clear localStorage:
   ```javascript
   localStorage.clear()
   ```
3. Hard reload: Ctrl+Shift+R

## Common Issues

### Issue: "All done" message showing
**Cause**: The frontend is looking at the wrong month (likely October 2024)

**Solution**: 
1. Click the month picker
2. Select **October 2025**
3. Tasks should appear

### Issue: No session found
**Cause**: No active session or wrong session ID

**Solution**:
1. Go to Settings page
2. Refresh sessions
3. Select "Sky Frontier Foundation" or "Sky Buffer Budget"

### Issue: CORS error
**Cause**: Backend and frontend URLs don't match

**Solution**: Check `.env` files:
```bash
# Backend .env
FRONTEND_URL=http://localhost:3000

# Frontend .env.local
NEXT_PUBLIC_API_URL=http://localhost:5000
```

## Expected Behavior

When viewing **October 2025**, you should see:

### Sky Frontier Foundation (default)
- 4 tasks needing invoices (Ephy, Nebula Spellcrafters, People4DAOs, Viridian)
- 3 tasks ready to post (Chainlink, Jetstream, Steakhouse)
- Total: 7 tasks, ~945K USDS

### Sky Buffer Budget
- 5 tasks ready to post (Amatsu, BA Labs, Ozone, Sidestream, Vamsi)
- Total: 5 tasks, ~1.14M USDS

## Re-seed Database

If you need to reset and re-seed:

### Windows:
```cmd
cd safe-management-app\backend
scripts\reset-db.bat
```

### Linux/Mac:
```bash
cd safe-management-app/backend
chmod +x scripts/reset-db.sh
./scripts/reset-db.sh
```

## Still Not Working?

1. Check both backend and frontend are running:
   - Backend: `http://localhost:5000/health` should return `{"status": "ok"}`
   - Frontend: `http://localhost:3000` should load

2. Check backend logs for errors

3. Check database connection in backend `.env`:
   ```
   DATABASE_URL="postgresql://user:pass@localhost:5432/dbname"
   ```

4. Verify Prisma migrations are applied:
   ```bash
   cd safe-management-app/backend
   npx prisma migrate status
   ```

