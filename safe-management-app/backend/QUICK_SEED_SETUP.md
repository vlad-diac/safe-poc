# Quick Seed Setup Guide

## Step 1: Run the Seed Script

From the `safe-management-app/backend` directory:

```bash
# Windows
npm run prisma:seed

# Or use the helper scripts:
# Windows
scripts\reset-db.bat

# Linux/Mac
chmod +x scripts/reset-db.sh 
./scripts/reset-db.sh
```

## Step 2: Verify the Data

You should see output like:
```
Starting seed...
Cleaning up existing data...
Creating Safe Sessions...
Creating Tasks for Sky Frontier Foundation...
Creating Tasks for Sky Buffer Budget...
Seed completed successfully!

=== Seed Summary ===
Safe Sessions created: 2
Total Tasks created: 12
  - Needs Invoice: 4
  - Ready to Post: 8
===================
```

## Step 3: Check the API

Test the API endpoint:
```bash
# Get tasks for Sky Frontier Foundation
curl http://localhost:5000/api/tasks/550e8400-e29b-41d4-a716-446655440001

# Get tasks for Sky Buffer Budget
curl http://localhost:5000/api/tasks/550e8400-e29b-41d4-a716-446655440002
```

## Step 4: Set Default Session in Frontend

Make sure your frontend is using one of these session IDs:
- Sky Frontier Foundation: `550e8400-e29b-41d4-a716-446655440001`
- Sky Buffer Budget: `550e8400-e29b-41d4-a716-446655440002`

## Troubleshooting

### No tasks showing in UI?

1. Check backend is running: `http://localhost:5000/health`
2. Check session ID matches one from seed data
3. Check browser console for errors
4. Check backend logs for API calls
5. Verify database has data:
   ```bash
   npx prisma studio
   ```

### Database issues?

Reset and re-seed:
```bash
npx prisma migrate reset
npm run prisma:seed
```

