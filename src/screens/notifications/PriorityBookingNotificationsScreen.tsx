import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Alert,
  RefreshControl,
  ActivityIndicator,
  SafeAreaView,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { priorityBookingNotificationService, PriorityBookingNotification } from '../../services/PriorityBookingNotificationService';
import { useAuth } from '../../context/AuthContext';

interface NotificationItemProps {
  notification: PriorityBookingNotification;
  onPress: () => void;
  onMarkAsRead: () => void;
  onDelete: () => void;
}

const NotificationItem: React.FC<NotificationItemProps> = ({
  notification,
  onPress,
  onMarkAsRead,
  onDelete,
}) => {
  const getNotificationIcon = (type: string) => {
    switch (type) {
      case 'booking_cancelled':
        return <Icon name="cancel" size={20} color="#DC2626" />;
      case 'booking_rescheduled':
        return <Icon name="schedule" size={20} color="#EA580C" />;
      case 'emergency_event':
        return <Icon name="warning" size={20} color="#DC2626" />;
      case 'priority_override':
        return <Icon name="security" size={20} color="#7C3AED" />;
      default:
        return <Icon name="notifications" size={20} color="#2563EB" />;
    }
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'emergency':
        return { backgroundColor: '#FEE2E2', borderColor: '#FECACA' };
      case 'urgent':
        return { backgroundColor: '#FED7AA', borderColor: '#FDBA74' };
      case 'high':
        return { backgroundColor: '#FEF3C7', borderColor: '#FDE68A' };
      case 'medium':
        return { backgroundColor: '#DBEAFE', borderColor: '#BFDBFE' };
      case 'low':
        return { backgroundColor: '#F3F4F6', borderColor: '#D1D5DB' };
      default:
        return { backgroundColor: '#F3F4F6', borderColor: '#D1D5DB' };
    }
  };

  const getPriorityTextColor = (priority: string) => {
    switch (priority) {
      case 'emergency':
        return '#991B1B';
      case 'urgent':
        return '#9A3412';
      case 'high':
        return '#92400E';
      case 'medium':
        return '#1E40AF';
      case 'low':
        return '#374151';
      default:
        return '#374151';
    }
  };

  const formatDate = (timestamp: any) => {
    if (!timestamp) return '';
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    return date.toLocaleString();
  };

  return (
    <TouchableOpacity
      style={[
        styles.notificationItem,
        getPriorityColor(notification.priority),
        !notification.isRead && styles.unreadNotification,
      ]}
      onPress={onPress}
    >
      <View style={styles.notificationHeader}>
        <View style={styles.notificationIcon}>
          {getNotificationIcon(notification.type)}
        </View>
        <View style={styles.notificationContent}>
          <View style={styles.notificationTitleRow}>
            <Text style={styles.notificationTitle}>{notification.title}</Text>
            <View style={styles.notificationActions}>
              {!notification.isRead && (
                <TouchableOpacity
                  onPress={onMarkAsRead}
                  style={styles.actionButton}
                >
                  <Icon name="check-circle" size={16} color="#059669" />
                </TouchableOpacity>
              )}
              <TouchableOpacity
                onPress={onDelete}
                style={styles.actionButton}
              >
                <Icon name="close" size={16} color="#6B7280" />
              </TouchableOpacity>
            </View>
          </View>
          <Text style={styles.notificationMessage}>{notification.message}</Text>
          <View style={styles.notificationMeta}>
            <Text style={[styles.priorityBadge, { color: getPriorityTextColor(notification.priority) }]}>
              {notification.priority.toUpperCase()}
            </Text>
            <Text style={styles.notificationTime}>
              {formatDate(notification.createdAt)}
            </Text>
          </View>
        </View>
      </View>
    </TouchableOpacity>
  );
};

const PriorityBookingNotificationsScreen: React.FC = () => {
  const { currentUser } = useAuth();
  const [notifications, setNotifications] = useState<PriorityBookingNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    if (currentUser?.id) {
      loadNotifications();
      setupNotificationListener();
    }
  }, [currentUser]);

  const loadNotifications = async () => {
    if (!currentUser?.id) return;

    try {
      setLoading(true);
      const userNotifications = await priorityBookingNotificationService.getUserNotifications(currentUser.id);
      setNotifications(userNotifications);
      setUnreadCount(userNotifications.filter(n => !n.isRead).length);
    } catch (error) {
      console.error('Error loading notifications:', error);
      Alert.alert('Error', 'Failed to load notifications');
    } finally {
      setLoading(false);
    }
  };

  const setupNotificationListener = () => {
    if (!currentUser?.id) return;

    return priorityBookingNotificationService.subscribeToUserNotifications(
      currentUser.id,
      (userNotifications) => {
        setNotifications(userNotifications);
        setUnreadCount(userNotifications.filter(n => !n.isRead).length);
      }
    );
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadNotifications();
    setRefreshing(false);
  };

  const handleNotificationPress = (notification: PriorityBookingNotification) => {
    // Navigate based on notification type
    switch (notification.type) {
      case 'booking_cancelled':
      case 'booking_rescheduled':
      case 'priority_override':
        // Navigate to booking details
        console.log('Navigate to booking:', notification.data.bookingId);
        break;
      case 'emergency_event':
        // Navigate to emergency event details
        console.log('Navigate to emergency event:', notification.data.eventId);
        break;
      default:
        console.log('Unknown notification type:', notification.type);
    }
  };

  const handleMarkAsRead = async (notificationId: string) => {
    try {
      await priorityBookingNotificationService.markNotificationAsRead(notificationId);
      // The listener will automatically update the UI
    } catch (error) {
      console.error('Error marking notification as read:', error);
      Alert.alert('Error', 'Failed to mark notification as read');
    }
  };

  const handleDeleteNotification = async (notificationId: string) => {
    try {
      await priorityBookingNotificationService.deleteNotification(notificationId);
      // The listener will automatically update the UI
    } catch (error) {
      console.error('Error deleting notification:', error);
      Alert.alert('Error', 'Failed to delete notification');
    }
  };

  const handleMarkAllAsRead = async () => {
    if (!currentUser?.id) return;

    try {
      await priorityBookingNotificationService.markAllNotificationsAsRead(currentUser.id);
      // The listener will automatically update the UI
    } catch (error) {
      console.error('Error marking all notifications as read:', error);
      Alert.alert('Error', 'Failed to mark all notifications as read');
    }
  };

  const renderNotificationItem = ({ item }: { item: PriorityBookingNotification }) => (
    <NotificationItem
      notification={item}
      onPress={() => handleNotificationPress(item)}
      onMarkAsRead={() => handleMarkAsRead(item.id)}
      onDelete={() => handleDeleteNotification(item.id)}
    />
  );

  const renderEmptyState = () => (
    <View style={styles.emptyState}>
      <Icon name="notifications-none" size={64} color="#9CA3AF" />
      <Text style={styles.emptyStateTitle}>No Notifications</Text>
      <Text style={styles.emptyStateMessage}>
        You don't have any priority booking notifications yet.
      </Text>
    </View>
  );

  const renderHeader = () => (
    <View style={styles.header}>
      <View style={styles.headerContent}>
        <View style={styles.headerIcon}>
          <Icon name="security" size={24} color="#7C3AED" />
        </View>
        <View>
          <Text style={styles.headerTitle}>Priority Booking Notifications</Text>
          <Text style={styles.headerSubtitle}>
            {unreadCount > 0 ? `${unreadCount} unread notifications` : 'All caught up!'}
          </Text>
        </View>
      </View>
      {unreadCount > 0 && (
        <TouchableOpacity
          onPress={handleMarkAllAsRead}
          style={styles.markAllButton}
        >
          <Text style={styles.markAllButtonText}>Mark All Read</Text>
        </TouchableOpacity>
      )}
    </View>
  );

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#8B5CF6" />
          <Text style={styles.loadingText}>Loading notifications...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {renderHeader()}
      <FlatList
        data={notifications}
        renderItem={renderNotificationItem}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContainer}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            colors={['#8B5CF6']}
            tintColor="#8B5CF6"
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
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: '#6B7280',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    backgroundColor: 'white',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  headerIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#F3F4F6',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#111827',
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#6B7280',
    marginTop: 2,
  },
  markAllButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: '#8B5CF6',
    borderRadius: 6,
  },
  markAllButtonText: {
    color: 'white',
    fontSize: 12,
    fontWeight: '600',
  },
  listContainer: {
    padding: 16,
  },
  notificationItem: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  unreadNotification: {
    borderLeftWidth: 4,
    borderLeftColor: '#8B5CF6',
  },
  notificationHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  notificationIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F3F4F6',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  notificationContent: {
    flex: 1,
  },
  notificationTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 4,
  },
  notificationTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#111827',
    flex: 1,
  },
  notificationActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  actionButton: {
    padding: 4,
    marginLeft: 8,
  },
  notificationMessage: {
    fontSize: 14,
    color: '#6B7280',
    lineHeight: 20,
    marginBottom: 8,
  },
  notificationMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  priorityBadge: {
    fontSize: 10,
    fontWeight: '700',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    textTransform: 'uppercase',
  },
  notificationTime: {
    fontSize: 12,
    color: '#9CA3AF',
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 64,
  },
  emptyStateTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#111827',
    marginBottom: 8,
  },
  emptyStateMessage: {
    fontSize: 14,
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 20,
  },
});

export default PriorityBookingNotificationsScreen;
