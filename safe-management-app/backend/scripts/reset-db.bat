@echo off
REM Reset and Seed Database Script (Windows)
REM This script resets the database and runs the seed data

echo.
echo ========================================
echo   Database Reset and Seed Script
echo ========================================
echo.

REM Check if .env exists
if not exist .env (
    echo [ERROR] .env file not found
    echo Please create a .env file with DATABASE_URL before running this script.
    pause
    exit /b 1
)

REM Confirm action
echo [WARNING] This will delete all data in your database!
echo.
set /p CONFIRM="Are you sure you want to continue? (y/N): "

if /i not "%CONFIRM%"=="y" (
    echo Operation cancelled.
    pause
    exit /b 0
)

echo.
echo [Step 1/2] Resetting database...
call npx prisma migrate reset --force --skip-seed

if errorlevel 1 (
    echo [ERROR] Failed to reset database
    pause
    exit /b 1
)

echo.
echo [Step 2/2] Running seed data...
call npm run prisma:seed

if errorlevel 1 (
    echo [ERROR] Failed to seed database
    pause
    exit /b 1
)

echo.
echo ========================================
echo   [SUCCESS] Database reset and seeded!
echo ========================================
echo.
echo You can now start the application with: npm run dev
echo.
pause

