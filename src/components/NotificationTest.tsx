import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNotificationContext } from '../contexts/NotificationContext';

const NotificationTest: React.FC = () => {
  const {
    showSuccess,
    showError,
    showInfo,
    showWarning,
    createBookingNotification,
    createPaymentNotification,
    createAnnouncementNotification,
    createReminderNotification,
    fcmToken,
    areNotificationsEnabled,
  } = useNotificationContext();

  const handleTestBookingNotification = () => {
    const notification = createBookingNotification({
      bookingId: 'test-booking-123',
      gymName: 'Ormoc City Gymnasium',
      date: '2024-01-15',
      time: '10:00 AM',
    });
    showSuccess(notification.title, notification.body);
  };

  const handleTestPaymentNotification = () => {
    const notification = createPaymentNotification({
      paymentId: 'test-payment-456',
      amount: 150,
      status: 'success',
    });
    showInfo(notification.title, notification.body);
  };

  const handleTestAnnouncementNotification = () => {
    const notification = createAnnouncementNotification({
      title: 'Important Announcement',
      message: 'The gymnasium will be closed for maintenance on January 20, 2024.',
      barangayId: 'test-barangay',
    });
    showInfo(notification.title, notification.body);
  };

  const handleTestReminderNotification = () => {
    const notification = createReminderNotification({
      bookingId: 'test-booking-789',
      gymName: 'Ormoc City Gymnasium',
      date: '2024-01-15',
      time: '10:00 AM',
    });
    showWarning(notification.title, notification.body);
  };

  const handleTestError = () => {
    showError('Error', 'This is a test error notification');
  };

  const handleShowFCMInfo = () => {
    Alert.alert(
      'FCM Information',
      `Notifications Enabled: ${areNotificationsEnabled ? 'Yes' : 'No'}\n\nFCM Token: ${fcmToken ? fcmToken.substring(0, 50) + '...' : 'Not available'}`,
      [{ text: 'OK' }]
    );
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Notification Test</Text>
      <Text style={styles.subtitle}>Test different types of notifications</Text>

      <View style={styles.buttonContainer}>
        <TouchableOpacity style={[styles.button, styles.successButton]} onPress={handleTestBookingNotification}>
          <Icon name="event" size={20} color="#FFFFFF" />
          <Text style={styles.buttonText}>Test Booking</Text>
        </TouchableOpacity>

        <TouchableOpacity style={[styles.button, styles.infoButton]} onPress={handleTestPaymentNotification}>
          <Icon name="payment" size={20} color="#FFFFFF" />
          <Text style={styles.buttonText}>Test Payment</Text>
        </TouchableOpacity>

        <TouchableOpacity style={[styles.button, styles.infoButton]} onPress={handleTestAnnouncementNotification}>
          <Icon name="campaign" size={20} color="#FFFFFF" />
          <Text style={styles.buttonText}>Test Announcement</Text>
        </TouchableOpacity>

        <TouchableOpacity style={[styles.button, styles.warningButton]} onPress={handleTestReminderNotification}>
          <Icon name="schedule" size={20} color="#FFFFFF" />
          <Text style={styles.buttonText}>Test Reminder</Text>
        </TouchableOpacity>

        <TouchableOpacity style={[styles.button, styles.errorButton]} onPress={handleTestError}>
          <Icon name="error" size={20} color="#FFFFFF" />
          <Text style={styles.buttonText}>Test Error</Text>
        </TouchableOpacity>

        <TouchableOpacity style={[styles.button, styles.infoButton]} onPress={handleShowFCMInfo}>
          <Icon name="info" size={20} color="#FFFFFF" />
          <Text style={styles.buttonText}>FCM Info</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.statusContainer}>
        <View style={styles.statusItem}>
          <Icon
            name={areNotificationsEnabled ? 'notifications' : 'notifications-off'}
            size={16}
            color={areNotificationsEnabled ? '#10B981' : '#EF4444'}
          />
          <Text style={styles.statusText}>
            {areNotificationsEnabled ? 'Enabled' : 'Disabled'}
          </Text>
        </View>
        <View style={styles.statusItem}>
          <Icon
            name={fcmToken ? 'cloud-done' : 'cloud-off'}
            size={16}
            color={fcmToken ? '#10B981' : '#EF4444'}
          />
          <Text style={styles.statusText}>
            {fcmToken ? 'FCM Ready' : 'FCM Not Ready'}
          </Text>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: 20,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    margin: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 14,
    color: '#6B7280',
    marginBottom: 20,
  },
  buttonContainer: {
    gap: 12,
  },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
    borderRadius: 8,
    gap: 8,
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  successButton: {
    backgroundColor: '#10B981',
  },
  infoButton: {
    backgroundColor: '#3B82F6',
  },
  warningButton: {
    backgroundColor: '#F59E0B',
  },
  errorButton: {
    backgroundColor: '#EF4444',
  },
  statusContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginTop: 20,
    paddingTop: 20,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },
  statusItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  statusText: {
    fontSize: 12,
    color: '#6B7280',
    fontWeight: '500',
  },
});

export default NotificationTest;
