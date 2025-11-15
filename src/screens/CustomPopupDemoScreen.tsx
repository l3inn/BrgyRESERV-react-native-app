import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { useCustomNotification } from '../contexts/CustomNotificationContext';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/**
 * Demo screen to test all custom notification popup features
 * 
 * To use this screen:
 * 1. Add to navigation in AppNavigator.tsx
 * 2. Add a button to navigate here from Settings or Profile
 * 3. Test all notification types
 * 
 * Or you can just copy the test buttons to any existing screen!
 */
const CustomPopupDemoScreen: React.FC = () => {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const {
    showSuccess,
    showError,
    showWarning,
    showInfo,
    showBlockedDateNotification,
    showCancellationNotification,
    showNotification,
  } = useCustomNotification();

  const TestButton = ({ title, onPress, color }: any) => (
    <TouchableOpacity
      style={[styles.button, { backgroundColor: color }]}
      onPress={onPress}
    >
      <Text style={styles.buttonText}>{title}</Text>
    </TouchableOpacity>
  );

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <Text style={styles.backText}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Custom Popup Demo</Text>
      </View>

      <ScrollView style={styles.content} contentContainerStyle={styles.contentContainer}>
        <Text style={styles.sectionTitle}>Basic Notification Types</Text>
        
        <TestButton
          title="🎉 Show Success"
          color="#10B981"
          onPress={() => showSuccess('Success!', 'Your operation completed successfully.')}
        />
        
        <TestButton
          title="❌ Show Error"
          color="#EF4444"
          onPress={() => showError('Error!', 'Something went wrong. Please try again.')}
        />
        
        <TestButton
          title="⚠️ Show Warning"
          color="#F59E0B"
          onPress={() => showWarning('Warning!', 'Please review before continuing.')}
        />
        
        <TestButton
          title="ℹ️ Show Info"
          color="#3B82F6"
          onPress={() => showInfo('Information', 'Here is some useful information.')}
        />

        <View style={styles.divider} />
        
        <Text style={styles.sectionTitle}>Specialized Notifications</Text>
        
        <TestButton
          title="🚫 Blocked Date"
          color="#DC2626"
          onPress={() => {
            showBlockedDateNotification(
              'Don Esteban Gymnasium',
              'December 25, 2024',
              'Christmas Day - Facility closed for the holiday',
              () => {
                alert('User wants to view gym details!');
              }
            );
          }}
        />
        
        <TestButton
          title="✅ Cancellation Approved"
          color="#059669"
          onPress={() => {
            showCancellationNotification(
              'approved',
              'San Pablo Gymnasium',
              () => {
                alert('Navigate to booking details!');
              }
            );
          }}
        />
        
        <TestButton
          title="❌ Cancellation Rejected"
          color="#B91C1C"
          onPress={() => {
            showCancellationNotification(
              'rejected',
              'San Pablo Gymnasium',
              () => {
                alert('Navigate to booking details!');
              }
            );
          }}
        />
        
        <TestButton
          title="📝 Cancellation Submitted"
          color="#2563EB"
          onPress={() => {
            showCancellationNotification(
              'submitted',
              'San Pablo Gymnasium',
              () => {
                alert('Check cancellation status!');
              }
            );
          }}
        />

        <View style={styles.divider} />
        
        <Text style={styles.sectionTitle}>Advanced Examples</Text>
        
        <TestButton
          title="⏱️ Long Duration (10s)"
          color="#7C3AED"
          onPress={() => {
            showNotification({
              title: 'Long Duration',
              message: 'This notification will stay for 10 seconds.',
              type: 'info',
              duration: 10000,
            });
          }}
        />
        
        <TestButton
          title="🔒 No Auto-Dismiss"
          color="#9333EA"
          onPress={() => {
            showNotification({
              title: 'Manual Dismiss Only',
              message: 'This will stay until you tap the X button.',
              type: 'warning',
              duration: 0,  // No auto-dismiss
            });
          }}
        />
        
        <TestButton
          title="🎯 Custom Action"
          color="#06B6D4"
          onPress={() => {
            showNotification({
              title: 'New Message',
              message: 'You have a new message from the administrator.',
              type: 'info',
              icon: '💬',
              actionText: 'Read Now',
              onPress: () => {
                alert('This would navigate to the message!');
              },
            });
          }}
        />
        
        <TestButton
          title="🎨 Custom Icon"
          color="#EC4899"
          onPress={() => {
            showNotification({
              title: 'Special Event',
              message: 'Don\'t miss our special event this weekend!',
              type: 'info',
              icon: '🎊',
              duration: 6000,
            });
          }}
        />

        <View style={styles.divider} />
        
        <Text style={styles.sectionTitle}>Real-World Examples</Text>
        
        <TestButton
          title="📅 Booking Confirmed"
          color="#059669"
          onPress={() => {
            showNotification({
              title: 'Booking Confirmed!',
              message: 'Your booking at Don Esteban Gym on Dec 25 has been approved.',
              type: 'success',
              icon: '✅',
              actionText: 'View',
              onPress: () => {
                alert('Navigate to My Bookings!');
              },
            });
          }}
        />
        
        <TestButton
          title="💳 Payment Successful"
          color="#10B981"
          onPress={() => {
            showNotification({
              title: 'Payment Successful',
              message: 'Your payment of ₱500 has been processed successfully.',
              type: 'success',
              icon: '💳',
              duration: 6000,
            });
          }}
        />
        
        <TestButton
          title="⏰ Session Expiring"
          color="#F59E0B"
          onPress={() => {
            showNotification({
              title: 'Session Expiring Soon',
              message: 'Your session will expire in 5 minutes. Please save your work.',
              type: 'warning',
              icon: '⏰',
              duration: 8000,
            });
          }}
        />
        
        <TestButton
          title="🔄 Update Available"
          color="#3B82F6"
          onPress={() => {
            showNotification({
              title: 'Update Available',
              message: 'A new version of the app is available. Update now for the best experience.',
              type: 'info',
              icon: '🔄',
              actionText: 'Update',
              onPress: () => {
                alert('Open app store!');
              },
            });
          }}
        />

        <View style={styles.infoBox}>
          <Text style={styles.infoTitle}>💡 Testing Tips</Text>
          <Text style={styles.infoText}>
            • Notifications appear at the top of the screen{'\n'}
            • They auto-dismiss after a few seconds{'\n'}
            • Tap the X button to dismiss manually{'\n'}
            • Tap anywhere else to trigger the action{'\n'}
            • Try rapid-fire clicking to see behavior!
          </Text>
        </View>

        <View style={styles.spacing} />
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  backButton: {
    padding: 8,
  },
  backText: {
    fontSize: 16,
    color: '#3B82F6',
    fontWeight: '600',
  },
  headerTitle: {
    flex: 1,
    fontSize: 20,
    fontWeight: 'bold',
    color: '#111827',
    marginLeft: 8,
  },
  content: {
    flex: 1,
  },
  contentContainer: {
    padding: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#111827',
    marginBottom: 16,
    marginTop: 8,
  },
  button: {
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderRadius: 12,
    marginBottom: 12,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  divider: {
    height: 1,
    backgroundColor: '#E5E7EB',
    marginVertical: 24,
  },
  infoBox: {
    backgroundColor: '#EFF6FF',
    padding: 16,
    borderRadius: 12,
    borderLeftWidth: 4,
    borderLeftColor: '#3B82F6',
    marginTop: 24,
  },
  infoTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#1E40AF',
    marginBottom: 8,
  },
  infoText: {
    fontSize: 14,
    color: '#1E40AF',
    lineHeight: 22,
  },
  spacing: {
    height: 40,
  },
});

export default CustomPopupDemoScreen;











