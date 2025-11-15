import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation } from '@react-navigation/native';
import { useAuth } from '../../context/AuthContext';
import { useApp } from '../../context/AppContext';
import { useNotificationContext } from '../../contexts/NotificationContext';
import NotificationService, { FirestoreNotification } from '../../services/NotificationService';
import { safeTimestampToDate } from '../../utils/timestampUtils';
import BookingCancellationNotification from '../../components/BookingCancellationNotification';

// Use the FirestoreNotification interface from NotificationService
type Notification = FirestoreNotification;

const NotificationScreen: React.FC = () => {
  const navigation = useNavigation();
  const { currentUser } = useAuth();
  const { darkMode } = useApp();
  const { showSuccess, showError } = useNotificationContext();
  
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  // Load notifications from Firestore
  const loadNotifications = useCallback(() => {
    if (!currentUser?.id) return undefined;

    try {
      const notificationService = NotificationService.getInstance();
      const unsubscribe = notificationService.subscribeToUserNotifications(
        currentUser.id,
        (notificationList) => {
          // Filter out hidden notifications
          const visibleNotifications = notificationList.filter(n => n.isVisible);
          setNotifications(visibleNotifications);
          const unread = visibleNotifications.filter(n => !n.isRead).length;
          setUnreadCount(unread);
          setLoading(false);
        }
      );

      return unsubscribe;
    } catch (error) {
      console.error('Error loading notifications:', error);
      showError('Error', 'Failed to load notifications');
      setLoading(false);
      return undefined;
    }
  }, [currentUser, showError]);

  useEffect(() => {
    const unsubscribe = loadNotifications();
    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, [loadNotifications]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    // The notifications will be refreshed automatically by the real-time listener
    setTimeout(() => setRefreshing(false), 1000);
  }, []);

  const markAsRead = async (notificationId: string) => {
    const notificationService = NotificationService.getInstance();
    await notificationService.markNotificationAsRead(notificationId);
  };

  const markAllAsRead = async () => {
    if (!currentUser?.id) return;
    
    const notificationService = NotificationService.getInstance();
    const success = await notificationService.markAllNotificationsAsRead(currentUser.id);
    
    if (success) {
      showSuccess('Success', 'All notifications marked as read');
    } else {
      showError('Error', 'Failed to mark all notifications as read');
    }
  };

  const deleteNotification = async (notificationId: string) => {
    const notificationService = NotificationService.getInstance();
    const success = await notificationService.deleteNotification(notificationId);
    
    if (success) {
      showSuccess('Success', 'Notification deleted');
    } else {
      showError('Error', 'Failed to delete notification');
    }
  };

  const handleNotificationPress = async (notification: Notification) => {
    // Mark as read if not already read
    if (!notification.isRead) {
      await markAsRead(notification.id);
    }

    // Handle navigation based on notification type and data
    if (notification.data) {
      const notificationType = notification.data.notificationType || notification.type;
      
      switch (notificationType) {
        case 'blocked_date_conflict':
          // Navigate to blocked date request screen for affected bookings
          if (notification.data.bookingId && notification.data.blockedDateId) {
            navigation.navigate('BlockedDateRequest', {
              bookingId: notification.data.bookingId,
              blockedDateId: notification.data.blockedDateId,
              blockedDate: notification.data.blockedDate || notification.data.date,
              blockedReason: notification.data.blockedReason || notification.data.reason,
            });
          }
          break;
        case 'booking':
          if (notification.data.bookingId) {
            // Navigate to booking details
            console.log('Navigate to booking:', notification.data.bookingId);
          }
          break;
        case 'payment':
          if (notification.data.paymentId) {
            // Navigate to payment details
            console.log('Navigate to payment:', notification.data.paymentId);
          }
          break;
        case 'reminder':
          if (notification.data.paymentReminder) {
            // Handle payment reminder notifications
            const bookingInfo = getBookingInfo(notification);
            const reservationDate = bookingInfo?.date ? formatDate(bookingInfo.date) : (notification.data.reservationDate || 'Unknown date');
            const reservationTime = bookingInfo?.time ? formatTimeDisplay(bookingInfo.time) : (notification.data.reservationTime || 'Unknown time');
            const reservationFee = bookingInfo?.amount || notification.data.reservationFee || 0;
            const deadline = notification.data.deadline;
            
            // Safely convert deadline timestamp to proper date format
            const deadlineDate = deadline ? safeTimestampToDate(deadline).toLocaleDateString('en-US', {
              weekday: 'long',
              month: 'long',
              day: 'numeric',
              year: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
              hour12: true
            }) : 'Unknown deadline';
            
            Alert.alert(
              '💳 Payment Reminder',
              `Reservation Details:\n• Date: ${reservationDate}\n• Time: ${reservationTime}\n• Fee: ${formatPrice(reservationFee)}\n• Deadline: ${deadlineDate}\n\nComplete payment to secure your reservation.`,
              [
                { text: 'Later', style: 'cancel' },
                { 
                  text: 'Pay Now', 
                  style: 'default',
                  onPress: () => {
                    // TODO: Navigate to payment screen
                    Alert.alert('Payment', 'Payment feature will be implemented soon.');
                  }
                }
              ]
            );
          } else {
            // Show regular reminder details
            Alert.alert(notification.title, cleanNotificationMessage(notification.message, notification));
          }
          break;
        case 'announcement':
          // Show announcement details
          Alert.alert(notification.title, cleanNotificationMessage(notification.message, notification));
          break;
        default:
          // Show notification details
          Alert.alert(notification.title, cleanNotificationMessage(notification.message, notification));
      }
    }
  };

  const getNotificationIcon = (type: string, priority: string, data?: any) => {
    const iconColor = priority === 'high' ? '#EF4444' : 
                     priority === 'medium' ? '#F59E0B' : '#6B7280';
    
    switch (type) {
      case 'booking':
        return <Icon name="event" size={24} color={iconColor} />;
      case 'payment':
        return <Icon name="payment" size={24} color={iconColor} />;
      case 'announcement':
        return <Icon name="campaign" size={24} color={iconColor} />;
      case 'reminder':
        // Special icon for payment reminders
        if (data?.paymentReminder) {
          return <Icon name="payment" size={24} color="#EF4444" />;
        }
        return <Icon name="schedule" size={24} color={iconColor} />;
      default:
        return <Icon name="notifications" size={24} color={iconColor} />;
    }
  };

  const getNotificationColor = (type: string) => {
    switch (type) {
      case 'booking':
        return '#10B981';
      case 'payment':
        return '#3B82F6';
      case 'announcement':
        return '#8B5CF6';
      case 'reminder':
        return '#F59E0B';
      default:
        return '#6B7280';
    }
  };

  const formatTime = (date: Date | any) => {
    // Safely convert Firestore timestamp to Date
    const safeDate = safeTimestampToDate(date);
    const now = new Date();
    const diffInMinutes = Math.floor((now.getTime() - safeDate.getTime()) / (1000 * 60));
    
    if (diffInMinutes < 1) return 'Just now';
    if (diffInMinutes < 60) return `${diffInMinutes}m ago`;
    if (diffInMinutes < 1440) return `${Math.floor(diffInMinutes / 60)}h ago`;
    return `${Math.floor(diffInMinutes / 1440)}d ago`;
  };

  // Format date for display
  const formatDate = (dateString: string | Date) => {
    try {
      const date = new Date(dateString);
      if (isNaN(date.getTime())) {
        return 'Date not available';
      }
      return date.toLocaleDateString('en-US', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      });
    } catch (error) {
      console.error('Error formatting date:', error);
      return 'Date not available';
    }
  };

  // Format time for display
  const formatTimeDisplay = (timeString: string) => {
    try {
      if (!timeString) return '';
      const [hours, minutes] = timeString.split(':');
      const hour = parseInt(hours);
      const ampm = hour >= 12 ? 'PM' : 'AM';
      const hour12 = hour === 0 ? 12 : hour > 12 ? hour - 12 : hour;
      return `${hour12}:${minutes} ${ampm}`;
    } catch (error) {
      console.error('Error formatting time:', error);
      return timeString;
    }
  };

  // Format price for display
  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('en-PH', {
      style: 'currency',
      currency: 'PHP',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(price);
  };

  // Extract and format booking information from notification data
  const getBookingInfo = (notification: Notification) => {
    if (!notification.data) return null;

    const data = notification.data;
    
    // Try to extract booking information from various possible data structures
    const bookingInfo = {
      gymName: data.gymName || data.gym || 'Unknown Gym',
      date: data.date || data.bookingDate || data.reservationDate || data.startDate,
      time: data.time || data.bookingTime || data.reservationTime || data.startTime,
      amount: data.amount || data.totalAmount || data.reservationFee || data.fee,
      bookingId: data.bookingId || data.reservationId,
      status: data.status || data.bookingStatus,
      paymentStatus: data.paymentStatus || data.payment?.status
    };

    return bookingInfo;
  };

  // Clean up notification message to replace "Invalid Date" with proper formatting
  const cleanNotificationMessage = (message: string, notification: Notification) => {
    if (!message) return message;
    
    // If the message contains "Invalid Date", try to replace it with actual booking data
    if (message.includes('Invalid Date')) {
      const bookingInfo = getBookingInfo(notification);
      
      if (bookingInfo) {
        const formattedDate = bookingInfo.date ? formatDate(bookingInfo.date) : 'Date not available';
        const formattedTime = bookingInfo.time ? formatTimeDisplay(bookingInfo.time) : 'Time not available';
        
        // Replace "Invalid Date" with actual formatted date
        let cleanedMessage = message.replace(/Invalid Date/g, formattedDate);
        
        // If there are multiple "Invalid Date" instances, replace the second one with time
        if (cleanedMessage.includes('Invalid Date')) {
          cleanedMessage = cleanedMessage.replace(/Invalid Date/g, formattedTime);
        }
        
        return cleanedMessage;
      }
    }
    
    // Fallback: replace "Invalid Date" with a more user-friendly message
    return message.replace(/Invalid Date/g, 'Date not available');
  };

  const renderNotificationItem = ({ item }: { item: Notification }) => {
    // Check if this is a booking cancellation or blocked date notification
    const isBookingCancellationNotification = item.type === 'warning' && 
      (item.data?.notificationType === 'booking_cancelled' || 
       item.data?.notificationType === 'date_blocked' ||
       item.title.toLowerCase().includes('cancelled') ||
       item.title.toLowerCase().includes('blocked'));

    if (isBookingCancellationNotification) {
      return (
        <BookingCancellationNotification
          notification={item}
          darkMode={darkMode}
          onDismiss={() => markAsRead(item.id)}
        />
      );
    }

    // Default notification rendering
    return (
      <TouchableOpacity
        style={[
          styles.notificationItem,
          darkMode && styles.notificationItemDark,
          !item.isRead && styles.unreadNotification,
        ]}
        onPress={() => handleNotificationPress(item)}
      >
        <View style={styles.notificationContent}>
          <View style={styles.notificationLeft}>
            <View style={[
              styles.iconContainer,
              { backgroundColor: getNotificationColor(item.type) + '20' }
            ]}>
              {getNotificationIcon(item.type, item.priority, item.data)}
            </View>
            <View style={styles.notificationText}>
              <Text style={[
                styles.notificationTitle,
                darkMode && styles.notificationTitleDark,
                !item.isRead && styles.unreadText
              ]}>
                {item.title}
              </Text>
              <Text style={[
                styles.notificationMessage,
                darkMode && styles.notificationMessageDark
              ]} numberOfLines={2}>
                {cleanNotificationMessage(item.message, item)}
              </Text>
              <Text style={[
                styles.notificationTime,
                darkMode && styles.notificationTimeDark
              ]}>
                {formatTime(item.createdAt)}
              </Text>
            </View>
          </View>
          <View style={styles.notificationRight}>
            {!item.isRead && <View style={styles.unreadDot} />}
            <TouchableOpacity
              style={styles.deleteButton}
              onPress={() => deleteNotification(item.id)}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Icon name="close" size={20} color="#9CA3AF" />
            </TouchableOpacity>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  const renderEmptyState = () => (
    <View style={styles.emptyState}>
      <Icon name="notifications-none" size={64} color="#9CA3AF" />
      <Text style={[styles.emptyTitle, darkMode && styles.emptyTitleDark]}>
        No Notifications
      </Text>
      <Text style={[styles.emptyMessage, darkMode && styles.emptyMessageDark]}>
        You're all caught up! New notifications will appear here.
      </Text>
    </View>
  );

  return (
    <SafeAreaView style={[styles.container, darkMode && styles.containerDark]}>
      {/* Header */}
      <View style={[styles.header, darkMode && styles.headerDark]}>
        <View style={styles.headerLeft}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <Icon name="arrow-back" size={24} color={darkMode ? '#FFFFFF' : '#1F2937'} />
          </TouchableOpacity>
          <View>
            <Text style={[styles.headerTitle, darkMode && styles.headerTitleDark]}>
              Notifications
            </Text>
            {unreadCount > 0 && (
              <Text style={styles.unreadCount}>
                {unreadCount} unread
              </Text>
            )}
          </View>
        </View>
        {unreadCount > 0 && (
          <TouchableOpacity
            style={styles.markAllButton}
            onPress={markAllAsRead}
          >
            <Text style={styles.markAllText}>Mark all read</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Notifications List */}
      <FlatList
        data={notifications}
        renderItem={renderNotificationItem}
        keyExtractor={(item) => item.id}
        contentContainerStyle={[
          styles.listContainer,
          notifications.length === 0 && styles.emptyListContainer
        ]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={darkMode ? '#FFFFFF' : '#3B82F6'}
          />
        }
        ListEmptyComponent={renderEmptyState}
        showsVerticalScrollIndicator={false}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  containerDark: {
    backgroundColor: '#1F2937',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  headerDark: {
    backgroundColor: '#374151',
    borderBottomColor: '#4B5563',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  backButton: {
    marginRight: 16,
    padding: 4,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1F2937',
  },
  headerTitleDark: {
    color: '#FFFFFF',
  },
  unreadCount: {
    fontSize: 14,
    color: '#6B7280',
    marginTop: 2,
  },
  markAllButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: '#3B82F6',
    borderRadius: 6,
  },
  markAllText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  listContainer: {
    flexGrow: 1,
  },
  emptyListContainer: {
    flex: 1,
    justifyContent: 'center',
  },
  notificationItem: {
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  notificationItemDark: {
    backgroundColor: '#374151',
    borderBottomColor: '#4B5563',
  },
  unreadNotification: {
    backgroundColor: '#F0F9FF',
  },
  notificationContent: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
  },
  notificationLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  iconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  notificationText: {
    flex: 1,
  },
  notificationTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 4,
  },
  notificationTitleDark: {
    color: '#FFFFFF',
  },
  unreadText: {
    fontWeight: 'bold',
  },
  notificationMessage: {
    fontSize: 14,
    color: '#6B7280',
    lineHeight: 20,
    marginBottom: 4,
  },
  notificationMessageDark: {
    color: '#D1D5DB',
  },
  notificationTime: {
    fontSize: 12,
    color: '#9CA3AF',
  },
  notificationTimeDark: {
    color: '#9CA3AF',
  },
  notificationRight: {
    alignItems: 'center',
    marginLeft: 12,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#3B82F6',
    marginBottom: 8,
  },
  deleteButton: {
    padding: 4,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 40,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#1F2937',
    marginTop: 16,
    marginBottom: 8,
  },
  emptyTitleDark: {
    color: '#FFFFFF',
  },
  emptyMessage: {
    fontSize: 16,
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 24,
  },
  emptyMessageDark: {
    color: '#9CA3AF',
  },
});

export default NotificationScreen;
