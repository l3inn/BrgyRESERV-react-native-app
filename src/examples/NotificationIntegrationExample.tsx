import React, { useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNotificationContext } from '../contexts/NotificationContext';
import { useAuth } from '../context/AuthContext';
import NotificationTest from '../components/NotificationTest';

/**
 * Example screen showing how to integrate the notification system
 * into your existing screens and components.
 */
const NotificationIntegrationExample: React.FC = () => {
  const { user } = useAuth();
  const {
    isInitialized,
    fcmToken,
    areNotificationsEnabled,
    saveTokenToDatabase,
    subscribeToTopic,
    showSuccess,
    showError,
    createBookingNotification,
  } = useNotificationContext();

  // Initialize notifications when user logs in
  useEffect(() => {
    if (user && fcmToken && isInitialized) {
      // Save FCM token to database
      saveTokenToDatabase(user.id);
      
      // Subscribe to user-specific topics
      subscribeToTopic(`user_${user.id}_bookings`);
      subscribeToTopic(`user_${user.id}_payments`);
      subscribeToTopic(`user_${user.id}_announcements`);
      
      showSuccess('Notifications Ready', 'You will now receive booking updates and notifications.');
    }
  }, [user, fcmToken, isInitialized, saveTokenToDatabase, subscribeToTopic, showSuccess]);

  const handleBookingSuccess = () => {
    // Example: Show success notification after booking
    const notification = createBookingNotification({
      bookingId: 'booking-123',
      gymName: 'Ormoc City Gymnasium',
      date: '2024-01-15',
      time: '10:00 AM',
    });
    
    showSuccess(notification.title, notification.body);
  };

  const handlePaymentSuccess = () => {
    // Example: Show payment notification
    showSuccess('Payment Successful', 'Your payment of ₱150 has been processed successfully.');
  };

  const handleBookingError = () => {
    // Example: Show error notification
    showError('Booking Failed', 'Unable to process your booking. Please try again.');
  };

  const handleSystemAnnouncement = () => {
    // Example: Show system announcement
    showSuccess(
      'System Maintenance',
      'The gymnasium will be closed for maintenance on January 20, 2024 from 8:00 AM to 12:00 PM.'
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={styles.title}>Notification Integration Example</Text>
          <Text style={styles.subtitle}>
            This screen demonstrates how to integrate notifications into your app
          </Text>
        </View>

        {/* Status Section */}
        <View style={styles.statusSection}>
          <Text style={styles.sectionTitle}>Notification Status</Text>
          <View style={styles.statusCard}>
            <View style={styles.statusRow}>
              <Icon
                name={isInitialized ? 'check-circle' : 'error'}
                size={20}
                color={isInitialized ? '#10B981' : '#EF4444'}
              />
              <Text style={styles.statusText}>
                Service: {isInitialized ? 'Initialized' : 'Not Initialized'}
              </Text>
            </View>
            <View style={styles.statusRow}>
              <Icon
                name={areNotificationsEnabled ? 'notifications' : 'notifications-off'}
                size={20}
                color={areNotificationsEnabled ? '#10B981' : '#EF4444'}
              />
              <Text style={styles.statusText}>
                Permissions: {areNotificationsEnabled ? 'Enabled' : 'Disabled'}
              </Text>
            </View>
            <View style={styles.statusRow}>
              <Icon
                name={fcmToken ? 'cloud-done' : 'cloud-off'}
                size={20}
                color={fcmToken ? '#10B981' : '#EF4444'}
              />
              <Text style={styles.statusText}>
                FCM Token: {fcmToken ? 'Available' : 'Not Available'}
              </Text>
            </View>
            <View style={styles.statusRow}>
              <Icon
                name={user ? 'person' : 'person-off'}
                size={20}
                color={user ? '#10B981' : '#EF4444'}
              />
              <Text style={styles.statusText}>
                User: {user ? 'Logged In' : 'Not Logged In'}
              </Text>
            </View>
          </View>
        </View>

        {/* Example Actions */}
        <View style={styles.actionsSection}>
          <Text style={styles.sectionTitle}>Example Actions</Text>
          
          <TouchableOpacity style={styles.actionButton} onPress={handleBookingSuccess}>
            <Icon name="event" size={20} color="#FFFFFF" />
            <Text style={styles.actionButtonText}>Simulate Booking Success</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.actionButton} onPress={handlePaymentSuccess}>
            <Icon name="payment" size={20} color="#FFFFFF" />
            <Text style={styles.actionButtonText}>Simulate Payment Success</Text>
          </TouchableOpacity>

          <TouchableOpacity style={[styles.actionButton, styles.errorButton]} onPress={handleBookingError}>
            <Icon name="error" size={20} color="#FFFFFF" />
            <Text style={styles.actionButtonText}>Simulate Booking Error</Text>
          </TouchableOpacity>

          <TouchableOpacity style={[styles.actionButton, styles.infoButton]} onPress={handleSystemAnnouncement}>
            <Icon name="campaign" size={20} color="#FFFFFF" />
            <Text style={styles.actionButtonText}>Simulate System Announcement</Text>
          </TouchableOpacity>
        </View>

        {/* Integration Code Examples */}
        <View style={styles.codeSection}>
          <Text style={styles.sectionTitle}>Integration Examples</Text>
          
          <View style={styles.codeBlock}>
            <Text style={styles.codeTitle}>1. Basic Usage in Component:</Text>
            <Text style={styles.codeText}>
{`import { useNotificationContext } from '../contexts/NotificationContext';

const MyComponent = () => {
  const { showSuccess, showError } = useNotificationContext();
  
  const handleSuccess = () => {
    showSuccess('Success!', 'Operation completed successfully.');
  };
  
  return (
    <TouchableOpacity onPress={handleSuccess}>
      <Text>Show Success</Text>
    </TouchableOpacity>
  );
};`}
            </Text>
          </View>

          <View style={styles.codeBlock}>
            <Text style={styles.codeTitle}>2. Advanced Usage with Hooks:</Text>
            <Text style={styles.codeText}>
{`import { useNotifications } from '../hooks/useNotifications';

const MyComponent = () => {
  const { createBookingNotification, saveTokenToDatabase } = useNotifications();
  
  useEffect(() => {
    if (user && fcmToken) {
      saveTokenToDatabase(user.id);
    }
  }, [user, fcmToken]);
  
  const sendBookingNotification = () => {
    const notification = createBookingNotification({
      bookingId: 'booking-123',
      gymName: 'Ormoc City Gymnasium',
      date: '2024-01-15',
      time: '10:00 AM',
    });
    // Send notification
  };
};`}
            </Text>
          </View>

          <View style={styles.codeBlock}>
            <Text style={styles.codeTitle}>3. Backend Integration:</Text>
            <Text style={styles.codeText}>
{`// Node.js backend example
const admin = require('firebase-admin');

const sendNotification = async (token, notification) => {
  const message = {
    notification: {
      title: notification.title,
      body: notification.body,
    },
    data: {
      type: notification.type,
      ...notification.data,
    },
    token: token,
  };
  
  try {
    const response = await admin.messaging().send(message);
    console.log('Successfully sent message:', response);
  } catch (error) {
    console.log('Error sending message:', error);
  }
};`}
            </Text>
          </View>
        </View>

        {/* Test Component */}
        <View style={styles.testSection}>
          <Text style={styles.sectionTitle}>Test Notifications</Text>
          <NotificationTest />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  scrollView: {
    flex: 1,
  },
  header: {
    padding: 20,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 16,
    color: '#6B7280',
  },
  statusSection: {
    margin: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 12,
  },
  statusCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  statusText: {
    fontSize: 14,
    color: '#374151',
    marginLeft: 8,
  },
  actionsSection: {
    margin: 16,
    marginTop: 0,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    backgroundColor: '#10B981',
    borderRadius: 12,
    marginBottom: 12,
    gap: 8,
  },
  actionButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  errorButton: {
    backgroundColor: '#EF4444',
  },
  infoButton: {
    backgroundColor: '#3B82F6',
  },
  codeSection: {
    margin: 16,
    marginTop: 0,
  },
  codeBlock: {
    backgroundColor: '#1F2937',
    borderRadius: 8,
    padding: 16,
    marginBottom: 16,
  },
  codeTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#F9FAFB',
    marginBottom: 8,
  },
  codeText: {
    fontSize: 12,
    color: '#D1D5DB',
    fontFamily: 'monospace',
    lineHeight: 18,
  },
  testSection: {
    margin: 16,
    marginTop: 0,
  },
});

export default NotificationIntegrationExample;
