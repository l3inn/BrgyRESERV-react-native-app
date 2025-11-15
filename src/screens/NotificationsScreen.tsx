import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation } from '@react-navigation/native';
import { useAppContext } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import NotificationService, { FirestoreNotification } from '../services/NotificationService';
import BookingCancellationNotification from '../components/BookingCancellationNotification';

const notificationService = NotificationService.getInstance();

interface Notification {
  id: string;
  type: string;
  title: string;
  message: string;
  reservationId: string;
  reservationDate: string;
  reservationTime: string;
  reservationFee: number;
  deadline: string;
  createdAt: string;
  isRead: boolean;
  priority: string;
  isScheduled?: boolean;
  scheduledFor?: string;
  data?: any;
}

const NotificationsScreen: React.FC = () => {
  const navigation = useNavigation();
  const { isDarkMode } = useAppContext();
  const { user } = useAuth();
  
  const [notifications, setNotifications] = useState<FirestoreNotification[]>([]);
  const [loading, setLoading] = useState(true);

  // Load notifications from Firestore
  useEffect(() => {
    if (!user?.uid) {
      console.log('⚠️ No user UID available for notifications');
      setLoading(false);
      return;
    }

    console.log('📱 Subscribing to notifications for user:', user.uid);
    console.log('📱 User object:', JSON.stringify(user, null, 2));
    
    // Subscribe to real-time notifications from Firestore
    const unsubscribe = notificationService.subscribeToUserNotifications(
      user.uid,
      (firestoreNotifications) => {
        console.log('📬 Received notifications update:', firestoreNotifications.length);
        console.log('📬 Notifications:', JSON.stringify(firestoreNotifications.map(n => ({
          id: n.id,
          title: n.title,
          type: n.type,
          createdAt: n.createdAt
        })), null, 2));
        
        // Sort notifications by createdAt descending (latest first)
        const sortedNotifications = [...firestoreNotifications].sort((a, b) => {
          const dateA = a.createdAt instanceof Date ? a.createdAt.getTime() : 0;
          const dateB = b.createdAt instanceof Date ? b.createdAt.getTime() : 0;
          return dateB - dateA; // Descending order (latest first)
        });
        
        console.log('📋 Sorted notifications (latest first):', sortedNotifications.map(n => ({
          id: n.id,
          title: n.title,
          createdAt: n.createdAt
        })));
        
        setNotifications(sortedNotifications);
        setLoading(false);
      }
    );

    // Cleanup subscription
    return () => {
      console.log('🔌 Unsubscribing from notifications');
      unsubscribe();
    };
  }, [user?.uid]);

  // Format date for display
  const formatDateDisplay = (dateString: string | Date) => {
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
  const formatPriceDisplay = (price: number) => {
    return new Intl.NumberFormat('en-PH', {
      style: 'currency',
      currency: 'PHP',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(price);
  };



  const markAsRead = async (notificationId: string) => {
    try {
      // Mark as read in Firestore
      await notificationService.markAsRead(notificationId);
      console.log('📱 Notification marked as read:', notificationId);
      
      // Update local state immediately for better UX
      setNotifications(prevNotifications =>
        prevNotifications.map(notification =>
          notification.id === notificationId
            ? { ...notification, isRead: true }
            : notification
        )
      );
    } catch (error) {
      console.error('Error marking notification as read:', error);
    }
  };

  const deleteNotification = async (notificationId: string) => {
    Alert.alert(
      'Delete Notification',
      'Are you sure you want to delete this notification?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              // Delete from Firestore
              await notificationService.deleteNotification(notificationId);
              console.log('📱 Notification deleted:', notificationId);
              
              // Update local state
              setNotifications(prevNotifications =>
                prevNotifications.filter(notification => notification.id !== notificationId)
              );
            } catch (error) {
              console.error('Error deleting notification:', error);
              Alert.alert('Error', 'Failed to delete notification. Please try again.');
            }
          }
        }
      ]
    );
  };

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('en-PH', {
      style: 'currency',
      currency: 'PHP',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(price);
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    });
  };

  const getNotificationIcon = (type: string, priority: string) => {
    if (type === 'payment_reminder') {
      return priority === 'high' ? 'payment' : 'schedule';
    }
    return 'notifications';
  };

  const getNotificationColor = (type: string, priority: string) => {
    if (type === 'payment_reminder') {
      return priority === 'high' ? '#EF4444' : '#F59E0B';
    }
    return '#3B82F6';
  };

  if (loading) {
    return (
      <View style={[styles.container, isDarkMode && styles.darkContainer]}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#3B82F6" />
          <Text style={[styles.loadingText, isDarkMode && styles.darkLoadingText]}>
            Loading notifications...
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, isDarkMode && styles.darkContainer]}>
      {/* Header */}
      <View style={[styles.header, isDarkMode && styles.darkHeader]}>
        <TouchableOpacity 
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <Icon name="arrow-back" size={24} color={isDarkMode ? '#F9FAFB' : '#1F2937'} />
        </TouchableOpacity>
        <View style={styles.headerTitleContainer}>
          <Text style={[styles.headerTitle, isDarkMode && styles.darkHeaderTitle]}>
            Notifications
          </Text>
          <Text style={[styles.headerSubtitle, isDarkMode && styles.darkHeaderSubtitle]}>
            {notifications.length} notification{notifications.length !== 1 ? 's' : ''}
          </Text>
        </View>
      </View>

      <ScrollView 
        style={styles.scrollView}
        showsVerticalScrollIndicator={false}
      >
        {notifications.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Icon name="notifications-none" size={64} color={isDarkMode ? '#6B7280' : '#9CA3AF'} />
            <Text style={[styles.emptyTitle, isDarkMode && styles.darkEmptyTitle]}>
              No Notifications
            </Text>
            <Text style={[styles.emptyText, isDarkMode && styles.darkEmptyText]}>
              You don't have any notifications yet. Payment reminders and other updates will appear here.
            </Text>
          </View>
        ) : (
          notifications.map((notification) => {
            // Use specialized component for blocked date and cancellation notifications
            if (notification.type === 'warning' && (
              notification.data?.notificationType === 'date_blocked' ||
              notification.data?.notificationType === 'booking_cancelled' ||
              notification.title.toLowerCase().includes('cancelled') ||
              notification.title.toLowerCase().includes('unavailable')
            )) {
              return (
                <BookingCancellationNotification
                  key={notification.id}
                  notification={notification}
                  onDismiss={() => markAsRead(notification.id)}
                  darkMode={isDarkMode}
                />
              );
            }

            // Default notification card for other types
            return (
              <TouchableOpacity
                key={notification.id}
                style={[
                  styles.notificationCard,
                  isDarkMode && styles.darkNotificationCard,
                  !notification.isRead && styles.unreadNotification,
                  notification.priority === 'high' && styles.highPriorityNotification
                ]}
                onPress={() => markAsRead(notification.id)}
              >
                <View style={styles.notificationContent}>
                  <View style={styles.notificationHeader}>
                    <View style={styles.notificationIconContainer}>
                      <Icon 
                        name={getNotificationIcon(notification.type, notification.priority)} 
                        size={24} 
                        color={getNotificationColor(notification.type, notification.priority)} 
                      />
                    </View>
                    <View style={styles.notificationTitleContainer}>
                      <Text style={[styles.notificationTitle, isDarkMode && styles.darkNotificationTitle]}>
                        {notification.title}
                      </Text>
                      <Text style={[styles.notificationTime, isDarkMode && styles.darkNotificationTime]}>
                        {notification.createdAt instanceof Date 
                          ? formatDate(notification.createdAt.toISOString())
                          : 'Just now'}
                      </Text>
                    </View>
                    <View style={styles.notificationActions}>
                      {!notification.isRead && (
                        <View style={styles.unreadIndicator} />
                      )}
                      <TouchableOpacity
                        style={styles.deleteButton}
                        onPress={(e) => {
                          e.stopPropagation();
                          deleteNotification(notification.id);
                        }}
                      >
                        <Icon name="close" size={20} color={isDarkMode ? '#9CA3AF' : '#6B7280'} />
                      </TouchableOpacity>
                    </View>
                  </View>
                  
                  <Text style={[styles.notificationMessage, isDarkMode && styles.darkNotificationMessage]}>
                    {notification.message}
                  </Text>
                  
                  {notification.data && (
                    <View style={[styles.reservationDetails, isDarkMode && styles.darkReservationDetails]}>
                      {notification.data.gymName && (
                        <View style={styles.reservationDetailRow}>
                          <Icon name="place" size={16} color={isDarkMode ? '#9CA3AF' : '#6B7280'} />
                          <Text style={[styles.reservationDetailText, isDarkMode && styles.darkReservationDetailText]}>
                            {notification.data.gymName}
                          </Text>
                        </View>
                      )}
                      {notification.data.date && (
                        <View style={styles.reservationDetailRow}>
                          <Icon name="event" size={16} color={isDarkMode ? '#9CA3AF' : '#6B7280'} />
                          <Text style={[styles.reservationDetailText, isDarkMode && styles.darkReservationDetailText]}>
                            {notification.data.formattedDate || notification.data.date}
                          </Text>
                        </View>
                      )}
                    </View>
                  )}
                </View>
              </TouchableOpacity>
            );
          })
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  darkContainer: {
    backgroundColor: '#1F2937',
  },
  
  // Header Styles
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 50,
    paddingBottom: 16,
    backgroundColor: 'white',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  darkHeader: {
    backgroundColor: '#374151',
    borderBottomColor: '#6B7280',
  },
  backButton: {
    padding: 8,
    marginRight: 12,
  },
  headerTitleContainer: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 2,
  },
  darkHeaderTitle: {
    color: '#F9FAFB',
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#6B7280',
  },
  darkHeaderSubtitle: {
    color: '#9CA3AF',
  },
  refreshButton: {
    padding: 8,
  },
  
  scrollView: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  
  // Loading States
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: '#6B7280',
  },
  darkLoadingText: {
    color: '#9CA3AF',
  },
  
  // Empty State
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#1F2937',
    marginTop: 16,
    marginBottom: 8,
  },
  darkEmptyTitle: {
    color: '#F9FAFB',
  },
  emptyText: {
    fontSize: 14,
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 20,
  },
  darkEmptyText: {
    color: '#9CA3AF',
  },
  
  // Notification Card Styles
  notificationCard: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 3.84,
    elevation: 5,
  },
  darkNotificationCard: {
    backgroundColor: '#374151',
    borderColor: '#6B7280',
  },
  unreadNotification: {
    borderLeftWidth: 4,
    borderLeftColor: '#3B82F6',
  },
  highPriorityNotification: {
    borderLeftWidth: 4,
    borderLeftColor: '#EF4444',
  },
  
  notificationContent: {
    flex: 1,
  },
  notificationHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  notificationIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#F3F4F6',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  notificationTitleContainer: {
    flex: 1,
  },
  notificationTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 4,
  },
  darkNotificationTitle: {
    color: '#F9FAFB',
  },
  notificationTime: {
    fontSize: 12,
    color: '#6B7280',
  },
  darkNotificationTime: {
    color: '#9CA3AF',
  },
  notificationActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  unreadIndicator: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#3B82F6',
    marginRight: 8,
  },
  deleteButton: {
    padding: 4,
  },
  
  notificationMessage: {
    fontSize: 14,
    color: '#6B7280',
    lineHeight: 20,
    marginBottom: 12,
  },
  darkNotificationMessage: {
    color: '#9CA3AF',
  },
  
  // Reservation Details
  reservationDetails: {
    backgroundColor: '#F9FAFB',
    borderRadius: 8,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  darkReservationDetails: {
    backgroundColor: '#4B5563',
    borderColor: '#6B7280',
  },
  reservationDetailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  reservationDetailText: {
    fontSize: 12,
    color: '#6B7280',
    marginLeft: 8,
  },
  darkReservationDetailText: {
    color: '#9CA3AF',
  },
  scheduledIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },
  scheduledText: {
    fontSize: 12,
    color: '#F59E0B',
    marginLeft: 4,
    fontWeight: '500',
  },
});

export default NotificationsScreen;
