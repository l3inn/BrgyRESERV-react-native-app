import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useAuth } from '../context/AuthContext';
import NotificationService from '../services/NotificationService';

/**
 * Demo component showing how to send different types of notifications
 * This can be used for testing the notification system
 */
const NotificationDemo: React.FC = () => {
  const { currentUser } = useAuth();
  const notificationService = NotificationService.getInstance();

  const sendTestBookingNotification = async () => {
    if (!currentUser?.id) return;

    const success = await notificationService.sendBookingNotification(
      currentUser.id,
      {
        bookingId: 'demo-booking-123',
        gymName: 'Ormoc City Gymnasium',
        date: '2024-01-15',
        time: '10:00 AM',
        status: 'confirmed',
      }
    );

    console.log('Booking notification sent:', success);
  };

  const sendTestPaymentNotification = async () => {
    if (!currentUser?.id) return;

    const success = await notificationService.sendPaymentNotification(
      currentUser.id,
      {
        paymentId: 'demo-payment-456',
        amount: 150,
        status: 'success',
      }
    );

    console.log('Payment notification sent:', success);
  };

  const sendTestAnnouncementNotification = async () => {
    if (!currentUser?.id) return;

    const success = await notificationService.sendAnnouncementNotification(
      currentUser.id,
      {
        title: 'System Maintenance',
        message: 'The gymnasium will be closed for maintenance on January 20, 2024 from 8:00 AM to 12:00 PM.',
        barangayId: 'demo-barangay',
      }
    );

    console.log('Announcement notification sent:', success);
  };

  const sendTestReminderNotification = async () => {
    if (!currentUser?.id) return;

    const success = await notificationService.sendReminderNotification(
      currentUser.id,
      {
        bookingId: 'demo-booking-789',
        gymName: 'Ormoc City Gymnasium',
        date: '2024-01-15',
        time: '10:00 AM',
      }
    );

    console.log('Reminder notification sent:', success);
  };

  const sendCustomNotification = async () => {
    if (!currentUser?.id) return;

    const success = await notificationService.sendNotificationToUser(
      currentUser.id,
      {
        title: 'Custom Notification',
        message: 'This is a custom notification sent from the demo component.',
        type: 'system',
        data: {
          customData: 'demo-value',
        },
        priority: 'medium',
      }
    );

    console.log('Custom notification sent:', success);
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={styles.title}>Notification Demo</Text>
          <Text style={styles.subtitle}>
            Test different types of notifications
          </Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Send Test Notifications</Text>
          
          <TouchableOpacity style={styles.button} onPress={sendTestBookingNotification}>
            <Icon name="event" size={20} color="#FFFFFF" />
            <Text style={styles.buttonText}>Send Booking Notification</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.button} onPress={sendTestPaymentNotification}>
            <Icon name="payment" size={20} color="#FFFFFF" />
            <Text style={styles.buttonText}>Send Payment Notification</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.button} onPress={sendTestAnnouncementNotification}>
            <Icon name="campaign" size={20} color="#FFFFFF" />
            <Text style={styles.buttonText}>Send Announcement Notification</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.button} onPress={sendTestReminderNotification}>
            <Icon name="schedule" size={20} color="#FFFFFF" />
            <Text style={styles.buttonText}>Send Reminder Notification</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.button} onPress={sendCustomNotification}>
            <Icon name="notifications" size={20} color="#FFFFFF" />
            <Text style={styles.buttonText}>Send Custom Notification</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.infoSection}>
          <Text style={styles.infoTitle}>How to Use</Text>
          <Text style={styles.infoText}>
            1. Tap any button above to send a test notification{'\n'}
            2. Check the notification screen to see the notification{'\n'}
            3. The notification bell will show a badge with the unread count{'\n'}
            4. Notifications are saved to Firestore and can be managed{'\n'}
            5. Use the NotificationService methods in your app logic
          </Text>
        </View>

        <View style={styles.codeSection}>
          <Text style={styles.codeTitle}>Example Usage in Your Code:</Text>
          <Text style={styles.codeText}>
{`// Send booking notification
const notificationService = NotificationService.getInstance();
await notificationService.sendBookingNotification(userId, {
  bookingId: 'booking-123',
  gymName: 'Ormoc City Gymnasium',
  date: '2024-01-15',
  time: '10:00 AM',
  status: 'confirmed'
});

// Send custom notification
await notificationService.sendNotificationToUser(userId, {
  title: 'Custom Title',
  message: 'Custom message',
  type: 'system',
  priority: 'high'
});`}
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
    marginBottom: 16,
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

export default NotificationDemo;
