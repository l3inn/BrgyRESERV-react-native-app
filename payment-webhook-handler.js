/**
 * Payment Webhook Handler for React Native App
 * This handles Xendit payment webhooks and redirects to the mobile app
 */

const express = require('express');
const app = express();

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// CORS middleware for web requests
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization');
  
  if (req.method === 'OPTIONS') {
    res.sendStatus(200);
  } else {
    next();
  }
});

/**
 * Payment Success Redirect Handler
 * This endpoint handles successful payments and redirects to the mobile app
 */
app.get('/payment-success', (req, res) => {
  const { booking_id, platform, redirect } = req.query;
  
  console.log('🎉 Payment Success Webhook:', {
    booking_id,
    platform,
    redirect,
    timestamp: new Date().toISOString()
  });

  // If it's a mobile platform and has a redirect URL
  if (platform === 'mobile' && redirect) {
    // Show a success message and then redirect to the app
    const html = `
    <!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Payment Successful</title>
        <style>
            body {
                font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
                margin: 0;
                padding: 20px;
                background: linear-gradient(135deg, #10b981 0%, #059669 100%);
                min-height: 100vh;
                display: flex;
                align-items: center;
                justify-content: center;
                color: white;
            }
            .container {
                text-align: center;
                max-width: 400px;
                padding: 40px 20px;
                background: rgba(255, 255, 255, 0.1);
                border-radius: 20px;
                backdrop-filter: blur(10px);
                box-shadow: 0 20px 40px rgba(0, 0, 0, 0.1);
            }
            .success-icon {
                font-size: 80px;
                margin-bottom: 20px;
                animation: bounce 2s infinite;
            }
            @keyframes bounce {
                0%, 20%, 50%, 80%, 100% { transform: translateY(0); }
                40% { transform: translateY(-10px); }
                60% { transform: translateY(-5px); }
            }
            h1 {
                font-size: 28px;
                margin-bottom: 10px;
                font-weight: 700;
            }
            p {
                font-size: 16px;
                margin-bottom: 30px;
                opacity: 0.9;
                line-height: 1.5;
            }
            .redirect-info {
                background: rgba(255, 255, 255, 0.2);
                padding: 15px;
                border-radius: 10px;
                margin-bottom: 20px;
                font-size: 14px;
            }
            .countdown {
                font-size: 18px;
                font-weight: 600;
                margin-bottom: 20px;
            }
            .manual-link {
                display: inline-block;
                padding: 12px 24px;
                background: rgba(255, 255, 255, 0.2);
                color: white;
                text-decoration: none;
                border-radius: 8px;
                font-weight: 500;
                transition: background 0.3s;
            }
            .manual-link:hover {
                background: rgba(255, 255, 255, 0.3);
            }
        </style>
    </head>
    <body>
        <div class="container">
            <div class="success-icon">✅</div>
            <h1>Payment Successful!</h1>
            <p>Your payment has been processed successfully. You will be redirected back to the app automatically.</p>
            
            <div class="redirect-info">
                <strong>Booking ID:</strong> ${booking_id || 'N/A'}<br>
                <strong>Status:</strong> Payment Completed
            </div>
            
            <div class="countdown" id="countdown">Redirecting in <span id="timer">5</span> seconds...</div>
            
            <a href="${redirect}" class="manual-link" id="redirectLink">Open App Now</a>
        </div>

        <script>
            let timeLeft = 5;
            const timer = document.getElementById('timer');
            const redirectLink = document.getElementById('redirectLink');
            
            const countdown = setInterval(() => {
                timeLeft--;
                timer.textContent = timeLeft;
                
                if (timeLeft <= 0) {
                    clearInterval(countdown);
                    // Try to redirect to the app
                    window.location.href = '${redirect}';
                }
            }, 1000);
            
            // Also try to redirect immediately when the page loads
            setTimeout(() => {
                window.location.href = '${redirect}';
            }, 1000);
        </script>
    </body>
    </html>
    `;
    
    res.send(html);
  } else {
    // For web platform or no redirect URL
    res.json({
      success: true,
      message: 'Payment successful',
      booking_id: booking_id,
      timestamp: new Date().toISOString()
    });
  }
});

/**
 * Payment Failed Redirect Handler
 */
app.get('/payment-failed', (req, res) => {
  const { booking_id, platform, redirect } = req.query;
  
  console.log('❌ Payment Failed Webhook:', {
    booking_id,
    platform,
    redirect,
    timestamp: new Date().toISOString()
  });

  if (platform === 'mobile' && redirect) {
    const html = `
    <!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Payment Failed</title>
        <style>
            body {
                font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
                margin: 0;
                padding: 20px;
                background: linear-gradient(135deg, #ef4444 0%, #dc2626 100%);
                min-height: 100vh;
                display: flex;
                align-items: center;
                justify-content: center;
                color: white;
            }
            .container {
                text-align: center;
                max-width: 400px;
                padding: 40px 20px;
                background: rgba(255, 255, 255, 0.1);
                border-radius: 20px;
                backdrop-filter: blur(10px);
                box-shadow: 0 20px 40px rgba(0, 0, 0, 0.1);
            }
            .error-icon {
                font-size: 80px;
                margin-bottom: 20px;
            }
            h1 {
                font-size: 28px;
                margin-bottom: 10px;
                font-weight: 700;
            }
            p {
                font-size: 16px;
                margin-bottom: 30px;
                opacity: 0.9;
                line-height: 1.5;
            }
            .redirect-info {
                background: rgba(255, 255, 255, 0.2);
                padding: 15px;
                border-radius: 10px;
                margin-bottom: 20px;
                font-size: 14px;
            }
            .countdown {
                font-size: 18px;
                font-weight: 600;
                margin-bottom: 20px;
            }
            .manual-link {
                display: inline-block;
                padding: 12px 24px;
                background: rgba(255, 255, 255, 0.2);
                color: white;
                text-decoration: none;
                border-radius: 8px;
                font-weight: 500;
                transition: background 0.3s;
            }
            .manual-link:hover {
                background: rgba(255, 255, 255, 0.3);
            }
        </style>
    </head>
    <body>
        <div class="container">
            <div class="error-icon">❌</div>
            <h1>Payment Failed</h1>
            <p>Your payment could not be processed. Please try again or contact support.</p>
            
            <div class="redirect-info">
                <strong>Booking ID:</strong> ${booking_id || 'N/A'}<br>
                <strong>Status:</strong> Payment Failed
            </div>
            
            <div class="countdown" id="countdown">Redirecting in <span id="timer">5</span> seconds...</div>
            
            <a href="${redirect}" class="manual-link" id="redirectLink">Return to App</a>
        </div>

        <script>
            let timeLeft = 5;
            const timer = document.getElementById('timer');
            
            const countdown = setInterval(() => {
                timeLeft--;
                timer.textContent = timeLeft;
                
                if (timeLeft <= 0) {
                    clearInterval(countdown);
                    window.location.href = '${redirect}';
                }
            }, 1000);
            
            setTimeout(() => {
                window.location.href = '${redirect}';
            }, 1000);
        </script>
    </body>
    </html>
    `;
    
    res.send(html);
  } else {
    res.json({
      success: false,
      message: 'Payment failed',
      booking_id: booking_id,
      timestamp: new Date().toISOString()
    });
  }
});

/**
 * Xendit Webhook Handler
 * This endpoint receives webhooks from Xendit when payment status changes
 */
app.post('/webhook/xendit', (req, res) => {
  const webhookData = req.body;
  
  console.log('🔔 Xendit Webhook Received:', {
    event: webhookData.event,
    external_id: webhookData.external_id,
    status: webhookData.status,
    timestamp: new Date().toISOString()
  });

  // Validate webhook (you should implement proper signature validation)
  // const signature = req.headers['x-xendit-signature'];
  // if (!validateWebhookSignature(JSON.stringify(webhookData), signature)) {
  //   return res.status(400).send('Invalid signature');
  // }

  // Handle different webhook events
  switch (webhookData.event) {
    case 'invoice.paid':
      console.log('✅ Invoice Paid:', webhookData.external_id);
      // Here you would typically update your database
      // and send notifications to the user
      break;
      
    case 'invoice.expired':
      console.log('⏰ Invoice Expired:', webhookData.external_id);
      // Handle expired payment
      break;
      
    case 'invoice.failed':
      console.log('❌ Invoice Failed:', webhookData.external_id);
      // Handle failed payment
      break;
      
    default:
      console.log('📝 Unknown webhook event:', webhookData.event);
  }

  res.status(200).send('Webhook received');
});

/**
 * Health Check Endpoint
 */
app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    service: 'payment-webhook-handler'
  });
});

// Start the server
const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`🚀 Payment Webhook Handler running on port ${PORT}`);
  console.log(`📱 Success URL: http://localhost:${PORT}/payment-success`);
  console.log(`❌ Failure URL: http://localhost:${PORT}/payment-failed`);
  console.log(`🔔 Webhook URL: http://localhost:${PORT}/webhook/xendit`);
});

module.exports = app;

