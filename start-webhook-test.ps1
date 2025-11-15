# PowerShell script to start the Payment Webhook Handler for testing

Write-Host "🚀 Starting Payment Webhook Handler for Testing..." -ForegroundColor Green
Write-Host ""

# Check if Node.js is installed
try {
    $nodeVersion = node --version
    Write-Host "✅ Node.js version: $nodeVersion" -ForegroundColor Green
} catch {
    Write-Host "❌ Node.js is not installed. Please install Node.js first." -ForegroundColor Red
    Read-Host "Press Enter to exit"
    exit 1
}

# Install dependencies if needed
if (-not (Test-Path "node_modules")) {
    Write-Host "📦 Installing dependencies..." -ForegroundColor Yellow
    npm install express cors
}

Write-Host "🔧 Starting webhook handler on port 3001..." -ForegroundColor Cyan
Write-Host "📱 Success URL: http://localhost:3001/payment-success" -ForegroundColor Blue
Write-Host "❌ Failure URL: http://localhost:3001/payment-failed" -ForegroundColor Blue
Write-Host "🔔 Webhook URL: http://localhost:3001/webhook/xendit" -ForegroundColor Blue
Write-Host "🏥 Health URL: http://localhost:3001/health" -ForegroundColor Blue
Write-Host ""

Write-Host "🧪 To test the webhook, run in another terminal:" -ForegroundColor Yellow
Write-Host "   node test-webhook.js" -ForegroundColor White
Write-Host ""

Write-Host "Press Ctrl+C to stop the webhook handler" -ForegroundColor Red
Write-Host ""

# Start the webhook handler
node payment-webhook-handler.js

