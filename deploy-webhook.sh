#!/bin/bash

# Deploy Payment Webhook Handler
# This script deploys the webhook handler to Vercel

echo "🚀 Deploying Payment Webhook Handler..."

# Check if Vercel CLI is installed
if ! command -v vercel &> /dev/null; then
    echo "❌ Vercel CLI not found. Installing..."
    npm install -g vercel
fi

# Create a temporary directory for deployment
TEMP_DIR="webhook-deploy"
mkdir -p $TEMP_DIR

# Copy necessary files
cp payment-webhook-handler.js $TEMP_DIR/
cp webhook-package.json $TEMP_DIR/package.json

# Create vercel.json configuration
cat > $TEMP_DIR/vercel.json << EOF
{
  "version": 2,
  "builds": [
    {
      "src": "payment-webhook-handler.js",
      "use": "@vercel/node"
    }
  ],
  "routes": [
    {
      "src": "/payment-success",
      "dest": "/payment-webhook-handler.js"
    },
    {
      "src": "/payment-failed", 
      "dest": "/payment-webhook-handler.js"
    },
    {
      "src": "/webhook/xendit",
      "dest": "/payment-webhook-handler.js"
    },
    {
      "src": "/health",
      "dest": "/payment-webhook-handler.js"
    }
  ]
}
EOF

# Navigate to temp directory and deploy
cd $TEMP_DIR

echo "📦 Installing dependencies..."
npm install

echo "🚀 Deploying to Vercel..."
vercel --prod

# Get the deployment URL
DEPLOYMENT_URL=$(vercel ls | grep -o 'https://[^[:space:]]*' | head -1)

echo "✅ Deployment complete!"
echo "🔗 Webhook URL: $DEPLOYMENT_URL"
echo "📱 Success URL: $DEPLOYMENT_URL/payment-success"
echo "❌ Failure URL: $DEPLOYMENT_URL/payment-failed"
echo "🔔 Webhook URL: $DEPLOYMENT_URL/webhook/xendit"

# Clean up
cd ..
rm -rf $TEMP_DIR

echo "🎉 Webhook handler deployed successfully!"
echo ""
echo "Next steps:"
echo "1. Update XenditService.ts with the new webhook URL"
echo "2. Configure Xendit webhook settings to point to: $DEPLOYMENT_URL/webhook/xendit"
echo "3. Test the payment flow"

