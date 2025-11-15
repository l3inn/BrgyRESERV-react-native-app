import React, { useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useAuth } from '../context/AuthContext';
import NotificationService from '../services/NotificationService';

/**
 * Example showing how to use the synchronized notification system
 * This demonstrates compatibility with the web app's notification system
 */
const SynchronizedNotificationExample: React.FC = () => {
  const { currentUser } = useAuth();
  const notificationService = NotificationService.getInstance();

  useEffect(() => {
    if (currentUser) {
      // Initialize the notification service with user data
      notificationService.updateUserData(currentUser.id);
    }
  }, [currentUser]);

  const testWebAppCompatibleBookingNotification = async () => {
    if (!currentUser?.id) return;

    try {
      // This matches the web app's createBookingNotification method
      const notificationId = await notificationService.createBookingNotification(
        currentUser.id,
        'booking-123',
        'Ormoc City Gymnasium',
        'confirmed'
      );
      
      Alert.alert('Success', `Booking notification created: ${notificationId}`);
    } catch (error) {
      Alert.alert('Error', 'Failed to create booking notification');
    }
  };

  const testWebAppCompatiblePaymentNotification = async () => {
    if (!currentUser?.id) return;

    try {
      // This matches the web app's createPaymentNotification method
      const notificationId = await notificationService.createPaymentNotification(
        currentUser.id,
        'payment-456',
        150,
        'paid'
      );
      
      Alert.alert('Success', `Payment notification created: ${notificationId}`);
    } catch (error) {
      Alert.alert('Error', 'Failed to create payment notification');
    }
  };

  const testSystemNotification = async () => {
    if (!currentUser?.id) return;

    try {
      // This matches the web app's createSystemNotification method
      const notificationId = await notificationService.createSystemNotification(
        currentUser.id,
        'System Maintenance',
        'The system will be under maintenance from 2:00 AM to 4:00 AM.',
        'high'
      );
      
      Alert.alert('Success', `System notification created: ${notificationId}`);
    } catch (error) {
      Alert.alert('Error', 'Failed to create system notification');
    }
  };

  const testCustomNotification = async () => {
    if (!currentUser?.id) return;

    try {
      // This matches the web app's createNotification method
      const notificationId = await notificationService.createNotification({
        userId: currentUser.id,
        title: 'Custom Notification',
        message: 'This is a custom notification with action URL.',
        type: 'info',
        priority: 'medium',
        actionUrl: '/custom-page',
        data: {
          customField: 'customValue',
          timestamp: new Date().toISOString()
        }
      });
      
      Alert.alert('Success', `Custom notification created: ${notificationId}`);
    } catch (error) {
      Alert.alert('Error', 'Failed to create custom notification');
    }
  };

  const testHideNotification = async () => {
    if (!currentUser?.id) return;

    try {
      // Create a notification first
      const notificationId = await notificationService.createSystemNotification(
        currentUser.id,
        'Test Hide',
        'This notification will be hidden.',
        'low'
      );

      // Hide it after 2 seconds
      setTimeout(async () => {
        await notificationService.hideNotification(notificationId);
        Alert.alert('Success', 'Notification hidden');
      }, 2000);

      Alert.alert('Info', 'Notification created, will be hidden in 2 seconds');
    } catch (error) {
      Alert.alert('Error', 'Failed to test hide notification');
    }
  };

  const testMarkAllAsRead = async () => {
    if (!currentUser?.id) return;

    try {
      await notificationService.markAllAsRead();
      Alert.alert('Success', 'All notifications marked as read');
    } catch (error) {
      Alert.alert('Error', 'Failed to mark all notifications as read');
    }
  };

  const showNotificationSettings = async () => {
    try {
      const settings = await notificationService.getNotificationSettings();
      Alert.alert(
        'Notification Settings',
        `Push Notifications: ${settings.enablePushNotifications ? 'Enabled' : 'Disabled'}\n` +
        `Sound: ${settings.enableSound ? 'Enabled' : 'Disabled'}\n` +
        `Bookings: ${settings.notificationTypes.bookings ? 'Enabled' : 'Disabled'}\n` +
        `Payments: ${settings.notificationTypes.payments ? 'Enabled' : 'Disabled'}`
      );
    } catch (error) {
      Alert.alert('Error', 'Failed to get notification settings');
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={styles.title}>Synchronized Notification System</Text>
          <Text style={styles.subtitle}>
            Compatible with web app notification system
          </Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Web App Compatible Methods</Text>
          
          <TouchableOpacity style={styles.button} onPress={testWebAppCompatibleBookingNotification}>
            <Icon name="event" size={20} color="#FFFFFF" />
            <Text style={styles.buttonText}>Create Booking Notification</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.button} onPress={testWebAppCompatiblePaymentNotification}>
            <Icon name="payment" size={20} color="#FFFFFF" />
            <Text style={styles.buttonText}>Create Payment Notification</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.button} onPress={testSystemNotification}>
            <Icon name="system-update" size={20} color="#FFFFFF" />
            <Text style={styles.buttonText}>Create System Notification</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.button} onPress={testCustomNotification}>
            <Icon name="notifications" size={20} color="#FFFFFF" />
            <Text style={styles.buttonText}>Create Custom Notification</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Notification Management</Text>
          
          <TouchableOpacity style={[styles.button, styles.warningButton]} onPress={testHideNotification}>
            <Icon name="visibility-off" size={20} color="#FFFFFF" />
            <Text style={styles.buttonText}>Test Hide Notification</Text>
          </TouchableOpacity>

          <TouchableOpacity style={[styles.button, styles.infoButton]} onPress={testMarkAllAsRead}>
            <Icon name="done-all" size={20} color="#FFFFFF" />
            <Text style={styles.buttonText}>Mark All as Read</Text>
          </TouchableOpacity>

          <TouchableOpacity style={[styles.button, styles.infoButton]} onPress={showNotificationSettings}>
            <Icon name="settings" size={20} color="#FFFFFF" />
            <Text style={styles.buttonText}>Show Settings</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.infoSection}>
          <Text style={styles.infoTitle}>Synchronization Features</Text>
          <Text style={styles.infoText}>
            ✅ Same data structure as web app{'\n'}
            ✅ Compatible notification types{'\n'}
            ✅ Same priority levels (low, medium, high, urgent){'\n'}
            ✅ Action URLs for navigation{'\n'}
            ✅ isVisible field for hiding notifications{'\n'}
            ✅ updatedAt timestamp tracking{'\n'}
            ✅ Real-time synchronization{'\n'}
            ✅ Same method names and signatures{'\n'}
            ✅ FCM token stored in user document{'\n'}
            ✅ Batch operations for performance
          </Text>
        </View>

        <View style={styles.codeSection}>
          <Text style={styles.codeTitle}>Usage Examples:</Text>
          <Text style={styles.codeText}>
{`// Initialize with user data (matches web app)
notificationService.updateUserData(userId);

// Create booking notification (matches web app)
await notificationService.createBookingNotification(
  userId, 'booking-123', 'Gym Name', 'confirmed'
);

// Create payment notification (matches web app)
await notificationService.createPaymentNotification(
  userId, 'payment-456', 150, 'paid'
);

// Subscribe to notifications (matches web app)
const unsubscribe = notificationService.subscribeToNotifications(
  (notifications) => {
    // Handle notifications
  }
);

// Mark as read (matches web app)
await notificationService.markAsRead(notificationId);

// Hide notification (matches web app)
await notificationService.hideNotification(notificationId);`}
          </Text>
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
  section: {
    margin: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 12,
  },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    backgroundColor: '#3B82F6',
    borderRadius: 12,
    marginBottom: 12,
    gap: 8,
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  warningButton: {
    backgroundColor: '#F59E0B',
  },
  infoButton: {
    backgroundColor: '#10B981',
  },
  infoSection: {
    margin: 16,
    marginTop: 0,
    padding: 16,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  infoTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 8,
  },
  infoText: {
    fontSize: 14,
    color: '#6B7280',
    lineHeight: 20,
  },
  codeSection: {
    margin: 16,
    marginTop: 0,
    padding: 16,
    backgroundColor: '#1F2937',
    borderRadius: 12,
  },
  codeTitle: {
    fontSize: 16,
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
});

export default SynchronizedNotificationExample;
