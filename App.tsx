/**
 * BrgyRESRV Mobile App
 * Gymnasium Booking System for Ormoc City
 *
 * @format
 */

import React, { useEffect, useState } from 'react';
import { StatusBar, useColorScheme, View, Text, StyleSheet, ActivityIndicator, AppState, AppStateStatus } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider } from './src/context/AuthContext';
import { AppProvider } from './src/context/AppContext';
import { NotificationProvider } from './src/contexts/NotificationContext';
import { CustomNotificationProvider } from './src/contexts/CustomNotificationContext';
import AppNavigator from './src/navigation/AppNavigator';
import { bookingCompletionService } from './src/services/BookingCompletionService';

function App() {
  const isDarkMode = useColorScheme() === 'dark';
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    // Initialize app with a small delay to ensure all modules are loaded
    const initializeApp = async () => {
      try {
        // Small delay to ensure Firebase and other services are ready
        await new Promise<void>(resolve => setTimeout(() => resolve(), 1000));
        
        // Start the booking completion service to automatically restore amenities when bookings end
        bookingCompletionService.start();
        
        setIsReady(true);
      } catch (error) {
        console.error('App initialization error:', error);
        setIsReady(true); // Still show the app even if there's an error
      }
    };

    initializeApp();

    // Handle app state changes to pause/resume the service
    const subscription = AppState.addEventListener('change', (nextAppState: AppStateStatus) => {
      if (nextAppState === 'active') {
        // App came to foreground - ensure service is running
        if (!bookingCompletionService.isRunning()) {
          bookingCompletionService.start();
        }
        // Also check immediately when app becomes active
        bookingCompletionService.checkAndCompleteExpiredBookings();
      } else if (nextAppState === 'background' || nextAppState === 'inactive') {
        // App went to background - service will continue running but check less frequently
        // We keep it running to handle bookings that end while app is in background
      }
    });

    // Cleanup: stop the service when app unmounts
    return () => {
      subscription.remove();
      bookingCompletionService.stop();
    };
  }, []);

  if (!isReady) {
    return (
      <SafeAreaProvider>
        <StatusBar 
          barStyle={isDarkMode ? 'light-content' : 'dark-content'} 
          backgroundColor={isDarkMode ? '#1F2937' : '#FFFFFF'}
        />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#3B82F6" />
          <Text style={styles.loadingText}>Initializing BrgyRESRV...</Text>
        </View>
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <StatusBar 
        barStyle={isDarkMode ? 'light-content' : 'dark-content'} 
        backgroundColor={isDarkMode ? '#1F2937' : '#FFFFFF'}
      />
      <AppProvider>
        <AuthProvider>
          <NotificationProvider>
            <CustomNotificationProvider>
              <AppNavigator />
            </CustomNotificationProvider>
          </NotificationProvider>
        </AuthProvider>
      </AppProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: '#6B7280',
    fontWeight: '500',
  },
});

export default App;
