import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation } from '@react-navigation/native';
import { FirestoreNotification } from '../services/NotificationService';

interface BookingCancellationNotificationProps {
  notification: FirestoreNotification;
  onDismiss?: () => void;
  darkMode?: boolean;
}

const BookingCancellationNotification: React.FC<BookingCancellationNotificationProps> = ({
  notification,
  onDismiss,
  darkMode = false,
}) => {
  const navigation = useNavigation();

  const handleViewBooking = () => {
    if (notification.data?.bookingId) {
      (navigation as any).navigate('MyBookingsDetails', { 
        bookingId: notification.data.bookingId 
      });
    }
    onDismiss?.();
  };

  const handleContactSupport = () => {
    (navigation as any).navigate('ChatList');
    onDismiss?.();
  };

  const handleRefundInfo = () => {
    Alert.alert(
      'Refund Information',
      'Your refund will be processed within 3-5 business days. If you have any questions, please contact our support team.',
      [
        {
          text: 'Contact Support',
          onPress: handleContactSupport,
        },
        {
          text: 'OK',
          style: 'default',
        },
      ]
    );
  };

  const handleRequestRefundReschedule = () => {
    if (notification.data?.bookingId && notification.data?.blockedDateId) {
      (navigation as any).navigate('BlockedDateRequest', {
        bookingId: notification.data.bookingId,
        blockedDateId: notification.data.blockedDateId,
        blockedDate: notification.data.blockedDate || notification.data.date,
        blockedReason: notification.data.blockedReason || notification.data.reason,
      });
    }
    onDismiss?.();
  };

  const isCancellationNotification = notification.type === 'warning' && 
    (notification.data?.notificationType === 'booking_cancelled' || 
     notification.title.toLowerCase().includes('cancelled'));

  const isBlockedDateNotification = notification.type === 'warning' && 
    notification.data?.notificationType === 'date_blocked';

  const isBlockedDateConflictNotification = notification.type === 'warning' && 
    notification.data?.notificationType === 'blocked_date_conflict';

  const getNotificationIcon = () => {
    if (isCancellationNotification) {
      return 'cancel';
    } else if (isBlockedDateConflictNotification) {
      return 'block';
    } else if (isBlockedDateNotification) {
      return 'block';
    }
    return 'warning';
  };

  const getNotificationColor = () => {
    if (isCancellationNotification) {
      return '#EF4444'; // Red
    } else if (isBlockedDateConflictNotification) {
      return '#F59E0B'; // Amber
    } else if (isBlockedDateNotification) {
      return '#F59E0B'; // Amber
    }
    return '#6B7280'; // Gray
  };

  const styles = StyleSheet.create({
    container: {
      backgroundColor: darkMode ? '#1F2937' : '#FFFFFF',
      borderRadius: 12,
      padding: 16,
      marginVertical: 8,
      marginHorizontal: 16,
      shadowColor: '#000',
      shadowOffset: {
        width: 0,
        height: 2,
      },
      shadowOpacity: 0.1,
      shadowRadius: 3.84,
      elevation: 5,
      borderLeftWidth: 4,
      borderLeftColor: getNotificationColor(),
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 8,
    },
    iconContainer: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: `${getNotificationColor()}20`,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 12,
    },
    title: {
      fontSize: 16,
      fontWeight: '600',
      color: darkMode ? '#F9FAFB' : '#111827',
      flex: 1,
    },
    message: {
      fontSize: 14,
      color: darkMode ? '#D1D5DB' : '#6B7280',
      lineHeight: 20,
      marginBottom: 12,
    },
    detailsContainer: {
      backgroundColor: darkMode ? '#374151' : '#F9FAFB',
      borderRadius: 8,
      padding: 12,
      marginBottom: 12,
    },
    detailRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 4,
    },
    detailLabel: {
      fontSize: 12,
      fontWeight: '500',
      color: darkMode ? '#9CA3AF' : '#6B7280',
      width: 80,
    },
    detailValue: {
      fontSize: 12,
      color: darkMode ? '#D1D5DB' : '#374151',
      flex: 1,
    },
    actionsContainer: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    actionButton: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 8,
      paddingHorizontal: 12,
      borderRadius: 6,
      backgroundColor: darkMode ? '#374151' : '#F3F4F6',
    },
    actionButtonText: {
      fontSize: 12,
      fontWeight: '500',
      color: darkMode ? '#D1D5DB' : '#374151',
      marginLeft: 4,
    },
    primaryButton: {
      backgroundColor: getNotificationColor(),
    },
    primaryButtonText: {
      color: '#FFFFFF',
    },
    dismissButton: {
      padding: 4,
    },
  });

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.iconContainer}>
          <Icon 
            name={getNotificationIcon()} 
            size={18} 
            color={getNotificationColor()} 
          />
        </View>
        <Text style={styles.title}>{notification.title}</Text>
        {onDismiss && (
          <TouchableOpacity 
            style={styles.dismissButton}
            onPress={onDismiss}
          >
            <Icon 
              name="close" 
              size={20} 
              color={darkMode ? '#9CA3AF' : '#6B7280'} 
            />
          </TouchableOpacity>
        )}
      </View>

      <Text style={styles.message}>{notification.message}</Text>

      {notification.data && (
        <View style={styles.detailsContainer}>
          {notification.data.gymName && (
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Gym:</Text>
              <Text style={styles.detailValue}>{notification.data.gymName}</Text>
            </View>
          )}
          {notification.data.barangay && (
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Location:</Text>
              <Text style={styles.detailValue}>{notification.data.barangay}</Text>
            </View>
          )}
          {notification.data.blockedDate && (
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Date:</Text>
              <Text style={styles.detailValue}>
                {new Date(notification.data.blockedDate).toLocaleDateString('en-US', {
                  weekday: 'long',
                  year: 'numeric',
                  month: 'long',
                  day: 'numeric'
                })}
              </Text>
            </View>
          )}
          {notification.data.reason && (
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Reason:</Text>
              <Text style={styles.detailValue}>{notification.data.reason}</Text>
            </View>
          )}
        </View>
      )}

      <View style={styles.actionsContainer}>
        <View style={{ flexDirection: 'row', flex: 1 }}>
          {isBlockedDateConflictNotification && notification.data?.bookingId && notification.data?.blockedDateId ? (
            <TouchableOpacity 
              style={[styles.actionButton, styles.primaryButton]}
              onPress={handleRequestRefundReschedule}
            >
              <Icon name="payment" size={16} color="#FFFFFF" />
              <Text style={[styles.actionButtonText, styles.primaryButtonText]}>
                Request Refund
              </Text>
            </TouchableOpacity>
          ) : notification.data?.bookingId && (
            <TouchableOpacity 
              style={[styles.actionButton, styles.primaryButton]}
              onPress={handleViewBooking}
            >
              <Icon name="visibility" size={16} color="#FFFFFF" />
              <Text style={[styles.actionButtonText, styles.primaryButtonText]}>
                View Booking
              </Text>
            </TouchableOpacity>
          )}
          
          {isCancellationNotification && (
            <TouchableOpacity 
              style={styles.actionButton}
              onPress={handleRefundInfo}
            >
              <Icon 
                name="info" 
                size={16} 
                color={darkMode ? '#D1D5DB' : '#374151'} 
              />
              <Text style={styles.actionButtonText}>Refund Info</Text>
            </TouchableOpacity>
          )}
        </View>

        <TouchableOpacity 
          style={styles.actionButton}
          onPress={handleContactSupport}
        >
          <Icon 
            name="support-agent" 
            size={16} 
            color={darkMode ? '#D1D5DB' : '#374151'} 
          />
          <Text style={styles.actionButtonText}>Support</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

export default BookingCancellationNotification;
