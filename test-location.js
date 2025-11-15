/**
 * Test script for location functionality
 * Run this in Metro bundler console or add to a test screen
 */

import { 
  getUserLocation, 
  checkLocationPermission, 
  checkLocationServicesEnabled,
  debugLocationSettings 
} from './src/utils/locationUtils';

// Test location functionality
export const testLocationFunctionality = async () => {
  console.log('=== Starting Location Test ===');
  
  try {
    // Test 1: Check permissions
    console.log('1. Testing location permission...');
    const hasPermission = await checkLocationPermission();
    console.log('Has permission:', hasPermission);
    
    // Test 2: Check location services
    console.log('2. Testing location services...');
    const servicesEnabled = await checkLocationServicesEnabled();
    console.log('Services enabled:', servicesEnabled);
    
    // Test 3: Get location
    console.log('3. Testing location acquisition...');
    const location = await getUserLocation();
    console.log('Location result:', location);
    
    if (location) {
      console.log('✅ Location test PASSED');
      console.log('Coordinates:', location.latitude, location.longitude);
    } else {
      console.log('❌ Location test FAILED - no location returned');
    }
    
  } catch (error) {
    console.log('❌ Location test FAILED with error:', error);
  }
  
  console.log('=== Location Test Complete ===');
};

// Run debug settings
export const runLocationDebug = async () => {
  console.log('=== Running Location Debug ===');
  await debugLocationSettings();
  console.log('=== Debug Complete ===');
};

// Export for use in console
global.testLocation = testLocationFunctionality;
global.debugLocation = runLocationDebug;

console.log('Location test functions loaded. Use testLocation() or debugLocation() in console.');
