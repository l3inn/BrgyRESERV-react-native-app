import { Platform, Alert, Linking } from 'react-native';
import Geolocation from '@react-native-community/geolocation';
import { check, request, PERMISSIONS, RESULTS, openSettings } from 'react-native-permissions';

export interface Location {
  latitude: number;
  longitude: number;
}

export interface LocationError {
  code: number;
  message: string;
}

class LocationService {
  private static instance: LocationService;
  private isRequestingLocation = false;

  static getInstance(): LocationService {
    if (!LocationService.instance) {
      LocationService.instance = new LocationService();
    }
    return LocationService.instance;
  }

  /**
   * Check if location permission is granted
   */
  async checkLocationPermission(): Promise<boolean> {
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
    } catch (error) {
      console.warn('Error checking location permission:', error);
      return false;
    }
  }

  /**
   * Request location permission with Android-specific handling
   */
  async requestLocationPermission(): Promise<boolean> {
    try {
      // Check if already granted
      const alreadyGranted = await this.checkLocationPermission();
      if (alreadyGranted) {
        console.log('Location permission already granted');
        return true;
      }

      // Request permission
      let permission;
      if (Platform.OS === 'ios') {
        permission = PERMISSIONS.IOS.LOCATION_WHEN_IN_USE;
      } else {
        permission = PERMISSIONS.ANDROID.ACCESS_FINE_LOCATION;
      }

      console.log('Requesting location permission...');
      const result = await request(permission);
      console.log('Location permission request result:', result);

      if (result === RESULTS.GRANTED) {
        console.log('Location permission granted');
        return true;
      } else if (result === RESULTS.BLOCKED) {
        this.showPermissionBlockedAlert();
        return false;
      } else if (result === RESULTS.DENIED) {
        this.showPermissionDeniedAlert();
        return false;
      } else {
        console.log('Location permission request returned unexpected result:', result);
        return false;
      }
    } catch (error) {
      console.warn('Location permission error:', error);
      this.showPermissionErrorAlert();
      return false;
    }
  }

  /**
   * Get current location with comprehensive error handling
   */
  async getCurrentLocation(): Promise<Location | null> {
    if (this.isRequestingLocation) {
      console.log('Location request already in progress');
      return null;
    }

    this.isRequestingLocation = true;

    try {
      // Check permission first
      const hasPermission = await this.checkLocationPermission();
      if (!hasPermission) {
        const permissionGranted = await this.requestLocationPermission();
        if (!permissionGranted) {
          return null;
        }
      }

      // Try to get location with retry mechanism
      try {
        return await this.getLocationWithRetry();
      } catch (error) {
        console.log('High accuracy location failed, trying fallback...');
        // Fallback to low accuracy location
        return await this.getFallbackLocation();
      }
    } catch (error) {
      console.error('Error getting location:', error);
      this.showLocationErrorAlert(error);
      return null;
    } finally {
      this.isRequestingLocation = false;
    }
  }

  /**
   * Get location with retry mechanism
   */
  private async getLocationWithRetry(retryCount: number = 0): Promise<Location | null> {
    const maxRetries = 2; // Reduced retries to avoid long waits
    const timeout = 60000; // 60 seconds timeout for all attempts

    return new Promise((resolve) => {
      console.log(`Getting current location (attempt ${retryCount + 1}/${maxRetries + 1})`);

      Geolocation.getCurrentPosition(
        (position) => {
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
        (error) => {
          console.error(`Location error (attempt ${retryCount + 1}):`, error);

          if (error.code === 1) { // PERMISSION_DENIED
            this.showPermissionDeniedAlert();
            resolve(null);
          } else if (error.code === 2) { // POSITION_UNAVAILABLE
            if (retryCount < maxRetries) {
              console.log(`Retrying location request in ${(retryCount + 1) * 3000}ms...`);
              setTimeout(async () => {
                const result = await this.getLocationWithRetry(retryCount + 1);
                resolve(result);
              }, (retryCount + 1) * 3000); // 3s, 6s delays
            } else {
              this.showLocationUnavailableAlert();
              resolve(null);
            }
          } else if (error.code === 3) { // TIMEOUT
            if (retryCount < maxRetries) {
              console.log(`Retrying location request after timeout in ${(retryCount + 1) * 3000}ms...`);
              setTimeout(async () => {
                const result = await this.getLocationWithRetry(retryCount + 1);
                resolve(result);
              }, (retryCount + 1) * 3000); // 3s, 6s delays
            } else {
              this.showLocationTimeoutAlert();
              resolve(null);
            }
          } else {
            this.showLocationErrorAlert(error);
            resolve(null);
          }
        },
        {
          enableHighAccuracy: retryCount === 0, // Use high accuracy only on first attempt
          timeout: timeout,
          maximumAge: retryCount === 0 ? 300000 : 0, // Use cache for 5 minutes on first attempt
        }
      );
    });
  }

  /**
   * Show permission blocked alert
   */
  private showPermissionBlockedAlert(): void {
    Alert.alert(
      'Location Permission Blocked',
      'Location access has been permanently denied. Please enable it in app settings to use this feature.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Open Settings', onPress: () => openSettings() }
      ]
    );
  }

  /**
   * Show permission denied alert
   */
  private showPermissionDeniedAlert(): void {
    Alert.alert(
      'Location Permission Denied',
      'Location access is needed to show nearby gymnasiums. You can enable it later in app settings.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Open Settings', onPress: () => openSettings() }
      ]
    );
  }

  /**
   * Show permission error alert
   */
  private showPermissionErrorAlert(): void {
    Alert.alert(
      'Permission Error',
      'Unable to request location permission. Please check your device settings.',
      [{ text: 'OK' }]
    );
  }

  /**
   * Show location timeout alert
   */
  private showLocationTimeoutAlert(): void {
    Alert.alert(
      'Location Timeout',
      'Getting your location is taking longer than expected. Please make sure location services are enabled and try again.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Retry', onPress: () => this.getCurrentLocation() }
      ]
    );
  }

  /**
   * Show location unavailable alert
   */
  private showLocationUnavailableAlert(): void {
    Alert.alert(
      'Location Unavailable',
      'Unable to determine your current location. Please check that location services are enabled and try again.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Retry', onPress: () => this.getCurrentLocation() }
      ]
    );
  }

  /**
   * Show general location error alert
   */
  private showLocationErrorAlert(error: any): void {
    const errorMessage = error?.message || 'Unknown error';
    console.log('Location error message:', errorMessage);

    if (errorMessage.includes('permission denied')) {
      this.showPermissionDeniedAlert();
    } else if (errorMessage.includes('timeout')) {
      this.showLocationTimeoutAlert();
    } else if (errorMessage.includes('unavailable')) {
      this.showLocationUnavailableAlert();
    } else {
      Alert.alert(
        'Location Error',
        'Unable to get your current location. Please check your location settings and try again.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Retry', onPress: () => this.getCurrentLocation() }
        ]
      );
    }
  }

  /**
   * Fallback location method with lower accuracy requirements
   */
  private async getFallbackLocation(): Promise<Location | null> {
    return new Promise((resolve) => {
      console.log('Trying fallback location with lower accuracy...');
      
      Geolocation.getCurrentPosition(
        (position) => {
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
        (error) => {
          console.error('Fallback location failed:', error);
          this.showLocationErrorAlert(error);
          resolve(null);
        },
        {
          enableHighAccuracy: false, // Use network location instead of GPS
          timeout: 30000, // 30 seconds timeout
          maximumAge: 600000, // Use cache for 10 minutes
        }
      );
    });
  }
}

export default LocationService;
