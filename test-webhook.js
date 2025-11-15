/**
 * Test Script for Payment Webhook Handler
 * This script tests the webhook endpoints locally
 */

const http = require('http');
const https = require('https');

// Configuration
const WEBHOOK_URL = 'http://localhost:3001'; // Change to your deployed URL
const TEST_BOOKING_ID = 'test-booking-123';

// Test functions
function makeRequest(url, method = 'GET', data = null) {
  return new Promise((resolve, reject) => {
    const urlObj = new URL(url);
    const isHttps = urlObj.protocol === 'https:';
    const client = isHttps ? https : http;
    
    const options = {
      hostname: urlObj.hostname,
      port: urlObj.port || (isHttps ? 443 : 80),
      path: urlObj.pathname + urlObj.search,
      method: method,
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'Webhook-Test-Script/1.0'
      }
    };

    if (data) {
      const jsonData = JSON.stringify(data);
      options.headers['Content-Length'] = Buffer.byteLength(jsonData);
    }

    const req = client.request(options, (res) => {
      let responseData = '';
      
      res.on('data', (chunk) => {
        responseData += chunk;
      });
      
      res.on('end', () => {
        resolve({
          statusCode: res.statusCode,
          headers: res.headers,
          data: responseData
        });
      });
    });

    req.on('error', (error) => {
      reject(error);
    });

    if (data) {
      req.write(JSON.stringify(data));
    }
    
    req.end();
  });
}

async function testHealthEndpoint() {
  console.log('🏥 Testing Health Endpoint...');
  
  try {
    const response = await makeRequest(`${WEBHOOK_URL}/health`);
    
    if (response.statusCode === 200) {
      console.log('✅ Health endpoint working');
      console.log('📊 Response:', response.data);
    } else {
      console.log('❌ Health endpoint failed:', response.statusCode);
    }
  } catch (error) {
    console.log('❌ Health endpoint error:', error.message);
  }
}

async function testPaymentSuccess() {
  console.log('\n🎉 Testing Payment Success Endpoint...');
  
  const successUrl = `${WEBHOOK_URL}/payment-success?booking_id=${TEST_BOOKING_ID}&platform=mobile&redirect=brgyresrv://payment-success?booking_id=${TEST_BOOKING_ID}`;
  
  try {
    const response = await makeRequest(successUrl);
    
    if (response.statusCode === 200) {
      console.log('✅ Payment success endpoint working');
      console.log('📊 Response length:', response.data.length, 'characters');
      
      // Check if response contains expected elements
      if (response.data.includes('Payment Successful!')) {
        console.log('✅ Success message found');
      }
      if (response.data.includes(TEST_BOOKING_ID)) {
        console.log('✅ Booking ID found in response');
      }
      if (response.data.includes('brgyresrv://payment-success')) {
        console.log('✅ Deep link found in response');
      }
    } else {
      console.log('❌ Payment success endpoint failed:', response.statusCode);
    }
  } catch (error) {
    console.log('❌ Payment success endpoint error:', error.message);
  }
}

async function testPaymentFailed() {
  console.log('\n❌ Testing Payment Failed Endpoint...');
  
  const failureUrl = `${WEBHOOK_URL}/payment-failed?booking_id=${TEST_BOOKING_ID}&platform=mobile&redirect=brgyresrv://payment-failed?booking_id=${TEST_BOOKING_ID}`;
  
  try {
    const response = await makeRequest(failureUrl);
    
    if (response.statusCode === 200) {
      console.log('✅ Payment failed endpoint working');
      console.log('📊 Response length:', response.data.length, 'characters');
      
      // Check if response contains expected elements
      if (response.data.includes('Payment Failed')) {
        console.log('✅ Failure message found');
      }
      if (response.data.includes(TEST_BOOKING_ID)) {
        console.log('✅ Booking ID found in response');
      }
      if (response.data.includes('brgyresrv://payment-failed')) {
        console.log('✅ Deep link found in response');
      }
    } else {
      console.log('❌ Payment failed endpoint failed:', response.statusCode);
    }
  } catch (error) {
    console.log('❌ Payment failed endpoint error:', error.message);
  }
}

async function testXenditWebhook() {
  console.log('\n🔔 Testing Xendit Webhook Endpoint...');
  
  const webhookData = {
    event: 'invoice.paid',
    external_id: `booking_${TEST_BOOKING_ID}`,
    status: 'PAID',
    id: 'test-invoice-123',
    amount: 1000,
    currency: 'PHP',
    created: new Date().toISOString(),
    updated: new Date().toISOString()
  };
  
  try {
    const response = await makeRequest(`${WEBHOOK_URL}/webhook/xendit`, 'POST', webhookData);
    
    if (response.statusCode === 200) {
      console.log('✅ Xendit webhook endpoint working');
      console.log('📊 Response:', response.data);
    } else {
      console.log('❌ Xendit webhook endpoint failed:', response.statusCode);
    }
  } catch (error) {
    console.log('❌ Xendit webhook endpoint error:', error.message);
  }
}

async function testInvalidEndpoints() {
  console.log('\n🚫 Testing Invalid Endpoints...');
  
  try {
    const response = await makeRequest(`${WEBHOOK_URL}/invalid-endpoint`);
    
    if (response.statusCode === 404) {
      console.log('✅ 404 handling working correctly');
    } else {
      console.log('⚠️ Unexpected response for invalid endpoint:', response.statusCode);
    }
  } catch (error) {
    console.log('❌ Invalid endpoint test error:', error.message);
  }
}

async function runAllTests() {
  console.log('🧪 Starting Webhook Handler Tests...');
  console.log('🔗 Testing URL:', WEBHOOK_URL);
  console.log('📋 Test Booking ID:', TEST_BOOKING_ID);
  console.log('=' .repeat(50));
  
  await testHealthEndpoint();
  await testPaymentSuccess();
  await testPaymentFailed();
  await testXenditWebhook();
  await testInvalidEndpoints();
  
  console.log('\n' + '=' .repeat(50));
  console.log('🎉 All tests completed!');
  console.log('\n📝 Next steps:');
  console.log('1. Deploy the webhook handler to your server');
  console.log('2. Update XenditService.ts with the deployed URL');
  console.log('3. Configure Xendit webhook settings');
  console.log('4. Test the complete payment flow');
}

// Run tests
if (require.main === module) {
  runAllTests().catch(console.error);
}

module.exports = {
  testHealthEndpoint,
  testPaymentSuccess,
  testPaymentFailed,
  testXenditWebhook,
  testInvalidEndpoints,
  runAllTests
};

