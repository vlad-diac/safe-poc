#!/bin/bash

# Reset and Seed Database Script
# This script resets the database and runs the seed data

echo "🗄️  Resetting database and applying seed data..."
echo ""

# Colors for output
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

# Check if .env exists
if [ ! -f .env ]; then
    echo -e "${RED}❌ Error: .env file not found${NC}"
    echo "Please create a .env file with DATABASE_URL before running this script."
    exit 1
fi

# Confirm action
echo -e "${YELLOW}⚠️  WARNING: This will delete all data in your database!${NC}"
read -p "Are you sure you want to continue? (y/N): " -n 1 -r
echo ""

if [[ ! $REPLY =~ ^[Yy]$ ]]; then
    echo "Operation cancelled."
    exit 0
fi

echo ""
echo "📦 Step 1: Resetting database..."
npx prisma migrate reset --force --skip-seed

if [ $? -ne 0 ]; then
    echo -e "${RED}❌ Failed to reset database${NC}"
    exit 1
fi

echo ""
echo "🌱 Step 2: Running seed data..."
npm run prisma:seed

if [ $? -ne 0 ]; then
    echo -e "${RED}❌ Failed to seed database${NC}"
    exit 1
fi

echo ""
echo -e "${GREEN}✅ Database reset and seeded successfully!${NC}"
echo ""
echo "You can now start the application with: npm run dev"

