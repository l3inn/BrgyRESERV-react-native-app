@echo off
echo 🚀 Starting Payment Webhook Handler for Testing...
echo.

REM Check if Node.js is installed
node --version >nul 2>&1
if %errorlevel% neq 0 (
    echo ❌ Node.js is not installed. Please install Node.js first.
    pause
    exit /b 1
)

REM Install dependencies if needed
if not exist "node_modules" (
    echo 📦 Installing dependencies...
    npm install express cors
)

echo 🔧 Starting webhook handler on port 3001...
echo 📱 Success URL: http://localhost:3001/payment-success
echo ❌ Failure URL: http://localhost:3001/payment-failed
echo 🔔 Webhook URL: http://localhost:3001/webhook/xendit
echo 🏥 Health URL: http://localhost:3001/health
echo.

echo 🧪 To test the webhook, run in another terminal:
echo    node test-webhook.js
echo.

echo Press Ctrl+C to stop the webhook handler
echo.

node payment-webhook-handler.js

