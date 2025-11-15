/**
 * Test script to verify backend setup
 */

const http = require('http');

console.log('🧪 Testing BrgyRESRV Backend Setup...\n');

// Test main API health endpoint
const testMainAPI = () => {
  return new Promise((resolve) => {
    const options = {
      hostname: 'localhost',
      port: 3003,
      path: '/api/health',
      method: 'GET'
    };

    const req = http.request(options, (res) => {
      console.log(`✅ Main API server is running on port 3003`);
      console.log(`📊 Status Code: ${res.statusCode}`);
      
      let data = '';
      res.on('data', (chunk) => {
        data += chunk;
      });
      
      res.on('end', () => {
        try {
          const response = JSON.parse(data);
          console.log(`📋 Main API Response:`, response);
          resolve(true);
        } catch (error) {
          console.log('⚠️  Main API Response received but not JSON:', data);
          resolve(false);
        }
      });
    });

    req.on('error', (error) => {
      console.log('❌ Main API server is not running or not accessible');
      console.log('🔧 Please start the main API server:');
      console.log('   node server.js');
      resolve(false);
    });

    req.end();
  });
};

// Test mobile API health endpoint
const testMobileAPI = () => {
  return new Promise((resolve) => {
    const options = {
      hostname: 'localhost',
      port: 3004,
      path: '/api/mobile/health',
      method: 'GET'
    };

    const req = http.request(options, (res) => {
      console.log(`✅ Mobile API server is running on port 3004`);
      console.log(`📊 Status Code: ${res.statusCode}`);
      
      let data = '';
      res.on('data', (chunk) => {
        data += chunk;
      });
      
      res.on('end', () => {
        try {
          const response = JSON.parse(data);
          console.log(`📋 Mobile API Response:`, response);
          resolve(true);
        } catch (error) {
          console.log('⚠️  Mobile API Response received but not JSON:', data);
          resolve(false);
        }
      });
    });

    req.on('error', (error) => {
      console.log('❌ Mobile API server is not running or not accessible');
      console.log('🔧 Please start the mobile API server:');
      console.log('   node mobile-api.js');
      resolve(false);
    });

    req.end();
  });
};

// Run tests
async function runTests() {
  console.log('Testing Main API...');
  const mainAPIWorking = await testMainAPI();
  
  console.log('\nTesting Mobile API...');
  const mobileAPIWorking = await testMobileAPI();
  
  console.log('\n📝 Summary:');
  if (mainAPIWorking && mobileAPIWorking) {
    console.log('🎉 Both servers are working correctly!');
    console.log('\n📝 Next steps:');
    console.log('1. Your React Native app can now use the mobile API');
    console.log('2. Test ID upload in the IDVerificationScreen');
    console.log('3. Check Firebase for stored verification data');
  } else {
    console.log('⚠️  Some servers are not running');
    console.log('\n🔧 To start servers:');
    console.log('   Windows: double-click start-servers.bat');
    console.log('   Linux/Mac: ./start-servers.sh');
    console.log('   Manual: node server.js (in one terminal)');
    console.log('           node mobile-api.js (in another terminal)');
  }
}

runTests();
