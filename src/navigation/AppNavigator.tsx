import React, { useEffect, useRef } from 'react';
import { View, Text, ActivityIndicator, StyleSheet } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useAuth } from '../context/AuthContext';
import { deepLinkService } from '../services/DeepLinkService';
import { notificationService } from '../services/NotificationService';

// Import screens
import HomeScreen from '../screens/main/HomeScreen';
import ExploreScreen from '../screens/main/ExploreScreen';
import MyBookingsScreen from '../screens/booking/MyBookingsScreen';
import MyBookingsDetailsScreen from '../screens/booking/MyBookingsDetailsScreen';
import ProfileScreen from '../screens/profile/ProfileScreen';
import GymDetailsScreen from '../screens/booking/GymDetailsScreen';
import BookingFormScreen from '../screens/booking/BookingFormScreen';
import LoginScreen from '../screens/auth/LoginScreen';
import RegisterScreen from '../screens/auth/RegisterScreen';
import ForgotPasswordScreen from '../screens/auth/ForgotPasswordScreen';
import StaffRegisterScreen from '../screens/auth/StaffRegisterScreen';
import IDVerificationScreen from '../screens/auth/IDVerificationScreen';
import FavoritesScreen from '../screens/profile/FavoritesScreen';
import VouchersScreen from '../screens/profile/VouchersScreen';
import ChatScreen from '../screens/main/ChatScreen';
import ChatListScreen from '../screens/main/ChatListScreen';
import NotificationScreen from '../screens/notifications/NotificationScreen';
// Staff screens
import StaffDashboardScreen from '../screens/staff/StaffDashboardScreen';
import QRScannerScreen from '../screens/staff/QRScannerScreen';
import ScannedBookingDetailsScreen from '../screens/staff/ScannedBookingDetailsScreen';
import StaffProfileScreen from '../screens/staff/StaffProfileScreen';
import BookingHistoryReportsScreen from '../screens/staff/BookingHistoryReportsScreen';
import StaffChatScreen from '../screens/staff/StaffChatScreen';
// Booking screens
import BookingQRCodeScreen from '../screens/booking/BookingQRCodeScreen';
import BookingConfirmationScreen from '../screens/booking/BookingConfirmationScreen';
import BookingPendingScreen from '../screens/booking/BookingPendingScreen';
import EnhancedBookingConfirmationScreen from '../screens/booking/EnhancedBookingConfirmationScreen';
import PaymentSuccessScreen from '../screens/booking/PaymentSuccessScreen';
import ReservationScreen from '../screens/booking/ReservationScreen';
import RescheduleBookingScreen from '../screens/booking/RescheduleBookingScreen';
import CancellationScreen from '../screens/booking/CancellationScreen';
import CancellationReviewedScreen from '../screens/booking/CancellationReviewedScreen';
import NotificationsScreen from '../screens/NotificationsScreen';
import BlockedDateRequestScreen from '../screens/booking/BlockedDateRequestScreen';

const Stack = createStackNavigator();
const Tab = createBottomTabNavigator();

// Loading Screen Component
const LoadingScreen = () => (
  <View style={styles.loadingContainer}>
    <ActivityIndicator size="large" color="#3B82F6" />
    <Text style={styles.loadingText}>Loading...</Text>
  </View>
);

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
  },
});

// Main Tab Navigator for regular users
const MainTabNavigator = () => {
  const insets = useSafeAreaInsets();
  
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        tabBarIcon: ({ focused, color, size }) => {
          let iconName: string;

          if (route.name === 'Home') {
            iconName = 'home';
          } else if (route.name === 'Explore') {
            iconName = 'explore';
          } else if (route.name === 'Bookings') {
            iconName = 'event';
          } else if (route.name === 'Profile') {
            iconName = 'person';
          } else {
            iconName = 'help';
          }

          return <Icon name={iconName} size={size} color={color} />;
        },
        tabBarActiveTintColor: '#3B82F6',
        tabBarInactiveTintColor: 'gray',
        tabBarStyle: {
          backgroundColor: 'white',
          borderTopWidth: 1,
          borderTopColor: '#E5E7EB',
          paddingBottom: Math.max(insets.bottom, 5),
          paddingTop: 5,
          height: 60 + Math.max(insets.bottom - 5, 0),
        },
        headerShown: false,
      })}
    >
      <Tab.Screen 
        name="Home" 
        component={HomeScreen}
        options={{ title: 'Home' }}
      />
      <Tab.Screen 
        name="Explore" 
        component={ExploreScreen}
        options={{ title: 'Explore' }}
      />
      <Tab.Screen 
        name="Bookings" 
        component={MyBookingsScreen}
        options={{ title: 'My Bookings' }}
      />
      <Tab.Screen 
        name="Profile" 
        component={ProfileScreen}
        options={{ title: 'Profile' }}
      />
    </Tab.Navigator>
  );
};

// Staff Tab Navigator for barangay staff
const StaffTabNavigator = () => {
  const insets = useSafeAreaInsets();
  
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        tabBarIcon: ({ focused, color, size }) => {
          let iconName: string;

          if (route.name === 'StaffDashboard') {
            iconName = 'dashboard';
          } else if (route.name === 'QRScanner') {
            iconName = 'qr-code-scanner';
          } else if (route.name === 'Reports') {
            iconName = 'assessment';
          } else if (route.name === 'Profile') {
            iconName = 'person';
          } else {
            iconName = 'help';
          }

          return <Icon name={iconName} size={size} color={color} />;
        },
        tabBarActiveTintColor: '#3B82F6',
        tabBarInactiveTintColor: 'gray',
        tabBarStyle: {
          backgroundColor: 'white',
          borderTopWidth: 1,
          borderTopColor: '#E5E7EB',
          paddingBottom: Math.max(insets.bottom, 5),
          paddingTop: 5,
          height: 60 + Math.max(insets.bottom - 5, 0),
        },
        headerShown: false,
      })}
    >
      <Tab.Screen 
        name="StaffDashboard" 
        component={StaffDashboardScreen}
        options={{ title: 'Dashboard' }}
      />
      <Tab.Screen 
        name="QRScanner" 
        component={QRScannerScreen}
        options={{ title: 'QR Scanner' }}
      />
      <Tab.Screen 
        name="Reports" 
        component={BookingHistoryReportsScreen}
        options={{ title: 'Reports' }}
      />
      <Tab.Screen 
        name="Profile" 
        component={StaffProfileScreen}
        options={{ title: 'Profile' }}
      />
    </Tab.Navigator>
  );
};

// Auth Stack Navigator (for unauthenticated users)
const AuthStack = () => {
  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
      }}
    >
      <Stack.Screen name="Login" component={LoginScreen} />
      <Stack.Screen name="Register" component={RegisterScreen} />
      <Stack.Screen name="StaffRegister" component={StaffRegisterScreen} />
      <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
      <Stack.Screen name="IDVerification" component={IDVerificationScreen} />
    </Stack.Navigator>
  );
};

// Main Stack Navigator
const AppNavigator = () => {
  const { isAuthenticated, loading, currentUser } = useAuth();
  const navigationRef = useRef<any>(null);

  // Initialize deep link service immediately
  useEffect(() => {
    console.log('🔗 Initializing deep link service...');
    const cleanup = deepLinkService.initialize();
    return cleanup;
  }, []);

  // Set navigation reference when it becomes available
  useEffect(() => {
    if (navigationRef.current) {
      console.log('🔗 Setting navigation reference for deep links');
      deepLinkService.setNavigationRef(navigationRef.current);
      console.log('📱 Setting navigation reference for notifications');
      notificationService.setNavigationRef(navigationRef.current);
    }
  }, [isAuthenticated, loading]);

  // Show loading screen while checking authentication status
  if (loading) {
    return (
      <NavigationContainer ref={navigationRef}>
        <Stack.Navigator screenOptions={{ headerShown: false }}>
          <Stack.Screen name="Loading" component={LoadingScreen} />
        </Stack.Navigator>
      </NavigationContainer>
    );
  }

  // Determine which navigator to show based on user role
  const getMainNavigator = () => {
    if (currentUser?.role === 'barangay_staff' || currentUser?.role === 'barangay staff') {
      return StaffTabNavigator;
    }
    return MainTabNavigator;
  };

  return (
    <NavigationContainer ref={navigationRef}>
      <Stack.Navigator
        screenOptions={{
          headerShown: false,
        }}
      >
        {isAuthenticated ? (
          // Authenticated user - show main app
          <>
            <Stack.Screen name="Main" component={getMainNavigator()} />
            <Stack.Screen 
              name="GymDetails" 
              component={GymDetailsScreen}
              options={{
                headerShown: true,
                title: 'Gym Details',
                headerBackTitle: 'Back',
              }}
            />
            <Stack.Screen 
              name="BookingForm" 
              component={BookingFormScreen}
              options={{
                headerShown: true,
                title: 'Book Gym',
                headerBackTitle: 'Back',
              }}
            />
            <Stack.Screen 
              name="MyBookingsDetails" 
              component={MyBookingsDetailsScreen}
              options={{
                headerShown: false,
              }}
            />
            <Stack.Screen 
              name="ReservationScreen" 
              component={ReservationScreen}
              options={{
                headerShown: false,
              }}
            />
            <Stack.Screen 
              name="Favorites" 
              component={FavoritesScreen}
              options={{
                headerShown: false,
              }}
            />
            <Stack.Screen 
              name="Vouchers" 
              component={VouchersScreen}
              options={{
                headerShown: false,
              }}
            />
            <Stack.Screen 
              name="ChatList" 
              component={ChatListScreen}
              options={{
                headerShown: false,
              }}
            />
            <Stack.Screen 
              name="Chat" 
              component={ChatScreen}
              options={{
                headerShown: true,
                title: 'Support Chat',
                headerBackTitle: 'Back',
              }}
            />
            <Stack.Screen 
              name="Notifications" 
              component={NotificationScreen}
              options={{
                headerShown: false,
              }}
            />
            <Stack.Screen 
              name="PaymentNotifications" 
              component={NotificationsScreen}
              options={{
                headerShown: false,
              }}
            />
            <Stack.Screen 
              name="BookingQRCode" 
              component={BookingQRCodeScreen}
              options={{
                headerShown: true,
                title: 'Booking QR Code',
                headerBackTitle: 'Back',
              }}
            />
            <Stack.Screen 
              name="BookingConfirmation" 
              component={BookingConfirmationScreen}
              options={{
                headerShown: false,
              }}
            />
            <Stack.Screen 
              name="BookingPending" 
              component={BookingPendingScreen}
              options={{
                headerShown: false,
              }}
            />
        <Stack.Screen 
          name="EnhancedBookingConfirmation" 
          component={EnhancedBookingConfirmationScreen}
          options={{
            headerShown: false,
          }}
        />
        <Stack.Screen 
          name="PaymentSuccess" 
          component={PaymentSuccessScreen}
          options={{
            headerShown: false,
          }}
        />
        <Stack.Screen 
          name="RescheduleBooking" 
          component={RescheduleBookingScreen}
          options={{
            headerShown: true,
            title: 'Reschedule Booking',
            headerBackTitle: 'Back',
          }}
        />
        <Stack.Screen 
          name="CancellationScreen" 
          component={CancellationScreen}
          options={{
            headerShown: false,
          }}
        />
        <Stack.Screen 
          name="CancellationReviewed" 
          component={CancellationReviewedScreen}
          options={{
            headerShown: false,
          }}
        />
        <Stack.Screen 
          name="BlockedDateRequest" 
          component={BlockedDateRequestScreen}
          options={{
            headerShown: true,
            title: 'Handle Blocked Booking',
            headerBackTitle: 'Back',
          }}
        />
            <Stack.Screen 
              name="IDVerification" 
              component={IDVerificationScreen}
              options={{
                headerShown: true,
                title: 'ID Verification',
                headerBackTitle: 'Back',
              }}
            />
            <Stack.Screen 
              name="ScannedBookingDetails" 
              component={ScannedBookingDetailsScreen}
              options={{
                headerShown: false,
              }}
            />
            <Stack.Screen 
              name="StaffProfile" 
              component={StaffProfileScreen}
              options={{
                headerShown: false,
              }}
            />
            <Stack.Screen 
              name="BookingHistoryReports" 
              component={BookingHistoryReportsScreen}
              options={{
                headerShown: false,
              }}
            />
            <Stack.Screen 
              name="StaffChat" 
              component={StaffChatScreen}
              options={{
                headerShown: false,
              }}
            />
          </>
        ) : (
          // Unauthenticated user - show auth screens
          <Stack.Screen name="Auth" component={AuthStack} />
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
};

export default AppNavigator;

