import { Platform, Alert, Linking } from 'react-native';
import { request, PERMISSIONS, RESULTS, check, openSettings } from 'react-native-permissions';
import Geolocation from '@react-native-community/geolocation';

export interface Location {
  latitude: number;
  longitude: number;
}

export interface LocationWithDistance extends Location {
  distance: number; // in kilometers
}

// Check if location permission is already granted
export const checkLocationPermission = async (): Promise<boolean> => {
  try {
    let permission;
    if (Platform.OS === 'ios') {
      permission = PERMISSIONS.IOS.LOCATION_WHEN_IN_USE;
    } else {
      permission = PERMISSIONS.ANDROID.ACCESS_FINE_LOCATION;
    }

    const result = await check(permission);
    console.log('Location permission check result:', result);
    return result === RESULTS.GRANTED;
  } catch (err) {
    console.warn('Error checking location permission:', err);
    return false;
  }
};

// Check if location services are enabled on the device
export const checkLocationServicesEnabled = (): Promise<boolean> => {
  return new Promise((resolve) => {
    // Try to get location with a very short timeout to check if services are enabled
    Geolocation.getCurrentPosition(
      () => {
        console.log('Location services are enabled');
        resolve(true);
      },
      (error: any) => {
        console.log('Location services check error:', error);
        if (error.code === 1) { // PERMISSION_DENIED
          console.log('Location services disabled due to permission');
          resolve(false);
        } else if (error.code === 2) { // POSITION_UNAVAILABLE
          console.log('Location services unavailable');
          resolve(false);
        } else {
          // Other errors might still mean services are enabled
          console.log('Location services might be enabled but other error occurred');
          resolve(true);
        }
      },
      { 
        timeout: 3000, 
        maximumAge: 0,
        enableHighAccuracy: false // Use less accurate but faster check
      }
    );
  });
};

// Request location permission
export const requestLocationPermission = async (): Promise<boolean> => {
  try {
    // First check if permission is already granted
    const alreadyGranted = await checkLocationPermission();
    if (alreadyGranted) {
      console.log('Location permission already granted');
      return true;
    }

    // Check if location services are enabled first
    const servicesEnabled = await checkLocationServicesEnabled();
    if (!servicesEnabled) {
      Alert.alert(
        'Location Services Disabled',
        'Please enable location services in your device settings to use this feature.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Open Settings', onPress: () => openSettings() }
        ]
      );
      return false;
    }

    // Request permission with Android-specific handling
    let permission;
    if (Platform.OS === 'ios') {
      permission = PERMISSIONS.IOS.LOCATION_WHEN_IN_USE;
    } else {
      // For Android, request both fine and coarse location
      permission = PERMISSIONS.ANDROID.ACCESS_FINE_LOCATION;
    }

    console.log('Requesting location permission...');
    const result = await request(permission);
    console.log('Location permission request result:', result);

    if (result === RESULTS.GRANTED) {
      console.log('Location permission granted');
      return true;
    } else if (result === RESULTS.BLOCKED) {
      // Permission permanently denied, need to go to settings
      Alert.alert(
        'Location Permission Blocked',
        'Location access has been permanently denied. Please enable it in app settings to use this feature.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Open Settings', onPress: () => openSettings() }
        ]
      );
      return false;
    } else if (result === RESULTS.DENIED) {
      // Permission denied but can be requested again
      Alert.alert(
        'Location Permission Denied',
        'Location access is needed to show nearby gymnasiums. You can enable it later in app settings.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Open Settings', onPress: () => openSettings() }
        ]
      );
      return false;
    } else {
      console.log('Location permission request returned unexpected result:', result);
      return false;
    }
  } catch (err) {
    console.warn('Location permission error:', err);
    Alert.alert(
      'Permission Error',
      'Unable to request location permission. Please check your device settings.',
      [{ text: 'OK' }]
    );
    return false;
  }
};

// Get current user location with retry mechanism
export const getCurrentLocation = (retryCount: number = 0): Promise<Location> => {
  return new Promise((resolve, reject) => {
    const maxRetries = 2; // Reduced retries to avoid long waits
    const timeout = 60000; // 60 seconds timeout for all attempts
    
    console.log(`Getting current location (attempt ${retryCount + 1}/${maxRetries + 1})`);
    
    Geolocation.getCurrentPosition(
      (position: any) => {
        console.log('Location obtained successfully:', {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy,
          timestamp: position.timestamp
        });
        
        resolve({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        });
      },
      (error: any) => {
        console.error(`Location error (attempt ${retryCount + 1}):`, error);
        
        // Handle specific error codes
        if (error.code === 1) { // PERMISSION_DENIED
          reject(new Error('Location permission denied'));
        } else if (error.code === 2) { // POSITION_UNAVAILABLE
          if (retryCount < maxRetries) {
            console.log(`Retrying location request in ${(retryCount + 1) * 3000}ms...`);
            setTimeout(() => {
              getCurrentLocation(retryCount + 1)
                .then(resolve)
                .catch(reject);
            }, (retryCount + 1) * 3000); // 3s, 6s delays
          } else {
            reject(new Error('Location unavailable after multiple attempts'));
          }
        } else if (error.code === 3) { // TIMEOUT
          if (retryCount < maxRetries) {
            console.log(`Retrying location request after timeout in ${(retryCount + 1) * 3000}ms...`);
            setTimeout(() => {
              getCurrentLocation(retryCount + 1)
                .then(resolve)
                .catch(reject);
            }, (retryCount + 1) * 3000); // 3s, 6s delays
          } else {
            reject(new Error('Location request timeout after multiple attempts'));
          }
        } else {
          reject(new Error(`Unknown location error: ${error.message || 'Unknown error'}`));
        }
      },
      {
        enableHighAccuracy: retryCount === 0, // Use high accuracy only on first attempt
        timeout: timeout,
        maximumAge: retryCount === 0 ? 300000 : 0, // Use cache for 5 minutes on first attempt
      }
    );
  });
};

// Calculate distance between two points using Haversine formula
export const calculateDistance = (
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number => {
  const R = 6371; // Earth's radius in kilometers
  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(lon2 - lon1);
  
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const distance = R * c;
  
  return Math.round(distance * 100) / 100; // Round to 2 decimal places
};

// Convert degrees to radians
const toRadians = (degrees: number): number => {
  return degrees * (Math.PI / 180);
};

// Get user location with comprehensive permission and error handling
export const getUserLocation = async (): Promise<Location | null> => {
  try {
    console.log('Starting getUserLocation process...');
    
    // First check if permission is already granted
    const hasPermission = await checkLocationPermission();
    console.log('Has location permission:', hasPermission);
    
    if (!hasPermission) {
      console.log('Requesting location permission...');
      // Request permission
      const permissionGranted = await requestLocationPermission();
      
      if (!permissionGranted) {
        console.log('Location permission not granted');
        return null;
      }
    }

    // Check if location services are enabled
    console.log('Checking if location services are enabled...');
    const servicesEnabled = await checkLocationServicesEnabled();
    if (!servicesEnabled) {
      Alert.alert(
        'Location Services Disabled',
        'Please enable location services in your device settings to use this feature.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Open Settings', onPress: () => openSettings() }
        ]
      );
      return null;
    }

    // Try to get location with retry mechanism
    console.log('Getting current location...');
    try {
      const location = await getCurrentLocation();
      console.log('Location obtained:', location);
      return location;
    } catch (error) {
      console.log('High accuracy location failed, trying fallback...');
      // Fallback to low accuracy location
      return await getFallbackLocation();
    }
  } catch (error) {
    console.error('Error getting user location:', error);
    
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.log('Error message:', errorMessage);
    
    if (errorMessage.includes('permission denied')) {
      Alert.alert(
        'Location Permission Denied',
        'Please enable location permission in your device settings to use the nearby gymnasiums feature.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Open Settings', onPress: () => openSettings() }
        ]
      );
    } else if (errorMessage.includes('timeout')) {
      Alert.alert(
        'Location Timeout',
        'Getting your location is taking longer than expected. Please make sure location services are enabled and try again.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Retry', onPress: () => getUserLocation() }
        ]
      );
    } else if (errorMessage.includes('unavailable')) {
      Alert.alert(
        'Location Unavailable',
        'Unable to determine your current location. Please check that location services are enabled and try again.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Retry', onPress: () => getUserLocation() }
        ]
      );
    } else {
      Alert.alert(
        'Location Error',
        'Unable to get your current location. Please check your location settings and try again.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Retry', onPress: () => getUserLocation() }
        ]
      );
    }
    
    return null;
  }
};

// Fallback location method with lower accuracy requirements
const getFallbackLocation = (): Promise<Location> => {
  return new Promise((resolve, reject) => {
    console.log('Trying fallback location with lower accuracy...');
    
    Geolocation.getCurrentPosition(
      (position: any) => {
        console.log('Fallback location obtained:', {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy
        });
        
        resolve({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        });
      },
      (error: any) => {
        console.error('Fallback location failed:', error);
        reject(new Error('Fallback location failed'));
      },
      {
        enableHighAccuracy: false, // Use network location instead of GPS
        timeout: 30000, // 30 seconds timeout
        maximumAge: 600000, // Use cache for 10 minutes
      }
    );
  });
};

// Check if location services are enabled (legacy function - use checkLocationServicesEnabled instead)
export const isLocationServicesEnabled = (): Promise<boolean> => {
  return checkLocationServicesEnabled();
};

// Format distance for display
export const formatDistance = (distance: number): string => {
  if (distance < 1) {
    return `${Math.round(distance * 1000)}m`;
  }
  return `${distance}km`;
};

// Debug function to check all location-related settings
export const debugLocationSettings = async (): Promise<void> => {
  console.log('=== Location Debug Information ===');
  console.log('Platform:', Platform.OS);
  
  try {
    const hasPermission = await checkLocationPermission();
    console.log('Has location permission:', hasPermission);
    
    const servicesEnabled = await checkLocationServicesEnabled();
    console.log('Location services enabled:', servicesEnabled);
    
    if (hasPermission && servicesEnabled) {
      try {
        const location = await getCurrentLocation();
        console.log('Current location:', location);
      } catch (error) {
        console.log('Error getting location:', error);
      }
    }
  } catch (error) {
    console.log('Error in debug check:', error);
  }
  
  console.log('=== End Location Debug ===');
};
