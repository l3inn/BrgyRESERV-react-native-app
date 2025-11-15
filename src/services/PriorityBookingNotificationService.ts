import messaging from '@react-native-firebase/messaging';
import { Platform, Alert, PermissionsAndroid } from 'react-native';
import { db, COLLECTIONS } from '../config/firebase';
import { 
  doc, 
  setDoc, 
  getDoc, 
  getDocs,
  updateDoc, 
  collection, 
  query, 
  where, 
  orderBy, 
  onSnapshot, 
  deleteDoc,
  addDoc,
  serverTimestamp,
  writeBatch,
  limit,
  Timestamp
} from 'firebase/firestore';
import { safeTimestampToDate } from '../utils/timestampUtils';

export interface PriorityBookingNotification {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: 'booking_cancelled' | 'booking_rescheduled' | 'emergency_event' | 'priority_override';
  priority: 'low' | 'medium' | 'high' | 'urgent' | 'emergency';
  data: {
    bookingId?: string;
    eventId?: string;
    originalDate?: string;
    newDate?: string;
    originalTime?: string;
    newTime?: string;
    reason?: string;
    compensation?: string;
    alternativeSlots?: string[];
    actionUrl?: string;
  };
  isRead: boolean;
  isVisible: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface EmergencyEventNotification {
  id: string;
  userId: string;
  title: string;
  message: string;
  eventType: 'natural_disaster' | 'public_emergency' | 'lgu_meeting' | 'maintenance_urgent' | 'security_incident';
  priority: 'high' | 'urgent' | 'emergency';
  data: {
    eventId: string;
    eventTitle: string;
    startDate: string;
    endDate: string;
    startTime: string;
    endTime: string;
    affectedGyms: string[];
    actionRequired: boolean;
    actionUrl?: string;
  };
  isRead: boolean;
  isVisible: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface BookingConflictNotification {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: 'conflict_detected' | 'auto_resolved' | 'manual_resolution_required';
  priority: 'medium' | 'high' | 'urgent';
  data: {
    bookingId: string;
    conflictingBookingId: string;
    conflictType: 'time_overlap' | 'capacity_exceeded' | 'maintenance' | 'operating_hours';
    resolution: 'auto_cancelled' | 'auto_rescheduled' | 'manual_review' | 'alternative_suggested';
    alternativeSlots?: string[];
    compensation?: string;
    actionUrl?: string;
  };
  isRead: boolean;
  isVisible: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

class PriorityBookingNotificationService {
  private static instance: PriorityBookingNotificationService;
  private fcmToken: string | null = null;

  public static getInstance(): PriorityBookingNotificationService {
    if (!PriorityBookingNotificationService.instance) {
      PriorityBookingNotificationService.instance = new PriorityBookingNotificationService();
    }
    return PriorityBookingNotificationService.instance;
  }

  /**
   * Initialize the notification service
   */
  async initialize(): Promise<void> {
    try {
      await this.requestPermissions();
      await this.getFCMToken();
      this.setupMessageHandlers();
      console.log('🔔 PriorityBookingNotificationService initialized');
    } catch (error) {
      console.error('Error initializing PriorityBookingNotificationService:', error);
    }
  }

  /**
   * Request notification permissions
   */
  private async requestPermissions(): Promise<boolean> {
    try {
      if (Platform.OS === 'android') {
        const granted = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
          {
            title: 'Notification Permission',
            message: 'This app needs notification permission to send you booking updates and emergency alerts.',
            buttonNeutral: 'Ask Me Later',
            buttonNegative: 'Cancel',
            buttonPositive: 'OK',
          }
        );
        return granted === PermissionsAndroid.RESULTS.GRANTED;
      } else {
        const authStatus = await messaging().requestPermission();
        const enabled =
          authStatus === messaging.AuthorizationStatus.AUTHORIZED ||
          authStatus === messaging.AuthorizationStatus.PROVISIONAL;
        return enabled;
      }
    } catch (error) {
      console.error('Error requesting notification permissions:', error);
      return false;
    }
  }

  /**
   * Get FCM token
   */
  private async getFCMToken(): Promise<string | null> {
    try {
      const token = await messaging().getToken();
      this.fcmToken = token;
      console.log('🔔 FCM Token:', token);
      return token;
    } catch (error) {
      console.error('Error getting FCM token:', error);
      return null;
    }
  }

  /**
   * Set up message handlers
   */
  private setupMessageHandlers(): void {
    // Handle foreground messages
    const unsubscribeForeground = messaging().onMessage(async remoteMessage => {
      console.log('🔔 Foreground message received:', remoteMessage);
      this.handleForegroundMessage(remoteMessage);
    });

    // Handle background messages
    messaging().setBackgroundMessageHandler(async remoteMessage => {
      console.log('🔔 Background message received:', remoteMessage);
      this.handleBackgroundMessage(remoteMessage);
    });

    // Handle notification opened app
    messaging().onNotificationOpenedApp(remoteMessage => {
      console.log('🔔 Notification opened app:', remoteMessage);
      this.handleNotificationOpened(remoteMessage);
    });

    // Handle notification when app was in quit state
    messaging()
      .getInitialNotification()
      .then(remoteMessage => {
        if (remoteMessage) {
          console.log('🔔 Notification opened app from quit state:', remoteMessage);
          this.handleNotificationOpened(remoteMessage);
        }
      });

    // Handle token refresh
    messaging().onTokenRefresh(token => {
      console.log('🔔 FCM token refreshed:', token);
      this.fcmToken = token;
      this.updateTokenInDatabase(token);
    });
  }

  /**
   * Handle foreground messages
   */
  private handleForegroundMessage(remoteMessage: any): void {
    const { notification, data } = remoteMessage;
    
    if (notification) {
      // Show in-app notification
      Alert.alert(
        notification.title || 'Booking Update',
        notification.body || 'You have a new booking notification',
        [
          {
            text: 'View',
            onPress: () => this.handleNotificationAction(data),
          },
          {
            text: 'Dismiss',
            style: 'cancel',
          },
        ]
      );
    }
  }

  /**
   * Handle background messages
   */
  private handleBackgroundMessage(remoteMessage: any): void {
    console.log('🔔 Background message handled:', remoteMessage);
    // Background messages are automatically displayed by the system
  }

  /**
   * Handle notification opened
   */
  private handleNotificationOpened(remoteMessage: any): void {
    const { data } = remoteMessage;
    this.handleNotificationAction(data);
  }

  /**
   * Handle notification action
   */
  private handleNotificationAction(data: any): void {
    if (!data) return;

    // Navigate based on notification type
    switch (data.type) {
      case 'booking_cancelled':
      case 'booking_rescheduled':
        // Navigate to bookings screen
        console.log('🔔 Navigating to bookings screen');
        break;
      case 'emergency_event':
        // Navigate to emergency events screen
        console.log('🔔 Navigating to emergency events screen');
        break;
      case 'priority_override':
        // Navigate to booking details
        console.log('🔔 Navigating to booking details');
        break;
      default:
        console.log('🔔 Unknown notification type:', data.type);
    }
  }

  /**
   * Update FCM token in database
   */
  private async updateTokenInDatabase(token: string): Promise<void> {
    try {
      // This would update the user's FCM token in the database
      console.log('🔔 Updating FCM token in database:', token);
    } catch (error) {
      console.error('Error updating FCM token in database:', error);
    }
  }

  /**
   * Send booking cancellation notification
   */
  async sendBookingCancellationNotification(
    userId: string,
    bookingData: {
      bookingId: string;
      originalDate: string;
      originalTime: string;
      reason: string;
      compensation?: string;
      alternativeSlots?: string[];
    }
  ): Promise<string> {
    try {
      const notification: Omit<PriorityBookingNotification, 'id' | 'createdAt' | 'updatedAt'> = {
        userId,
        title: 'Booking Cancelled',
        message: `Your booking on ${bookingData.originalDate} at ${bookingData.originalTime} has been cancelled. Reason: ${bookingData.reason}`,
        type: 'booking_cancelled',
        priority: 'high',
        data: {
          bookingId: bookingData.bookingId,
          originalDate: bookingData.originalDate,
          originalTime: bookingData.originalTime,
          reason: bookingData.reason,
          compensation: bookingData.compensation,
          alternativeSlots: bookingData.alternativeSlots,
          actionUrl: `/bookings/${bookingData.bookingId}`
        },
        isRead: false,
        isVisible: true
      };

      const docRef = await addDoc(collection(db, COLLECTIONS.NOTIFICATIONS), {
        ...notification,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });

      // Send push notification
      await this.sendPushNotification(userId, {
        title: notification.title,
        body: notification.message,
        data: notification.data
      });

      console.log('🔔 Booking cancellation notification sent:', docRef.id);
      return docRef.id;
    } catch (error) {
      console.error('Error sending booking cancellation notification:', error);
      throw error;
    }
  }

  /**
   * Send booking reschedule notification
   */
  async sendBookingRescheduleNotification(
    userId: string,
    bookingData: {
      bookingId: string;
      originalDate: string;
      newDate: string;
      originalTime: string;
      newTime: string;
      reason: string;
      compensation?: string;
    }
  ): Promise<string> {
    try {
      const notification: Omit<PriorityBookingNotification, 'id' | 'createdAt' | 'updatedAt'> = {
        userId,
        title: 'Booking Rescheduled',
        message: `Your booking has been rescheduled from ${this.formatDate(bookingData.originalDate)} at ${this.formatTime(bookingData.originalTime)} to ${this.formatDate(bookingData.newDate)} at ${this.formatTime(bookingData.newTime)}. Reason: ${bookingData.reason}`,
        type: 'booking_rescheduled',
        priority: 'high',
        data: {
          bookingId: bookingData.bookingId,
          originalDate: bookingData.originalDate,
          newDate: bookingData.newDate,
          originalTime: bookingData.originalTime,
          newTime: bookingData.newTime,
          reason: bookingData.reason,
          compensation: bookingData.compensation,
          actionUrl: `/bookings/${bookingData.bookingId}`
        },
        isRead: false,
        isVisible: true
      };

      const docRef = await addDoc(collection(db, COLLECTIONS.NOTIFICATIONS), {
        ...notification,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });

      // Send push notification
      await this.sendPushNotification(userId, {
        title: notification.title,
        body: notification.message,
        data: notification.data
      });

      console.log('🔔 Booking reschedule notification sent:', docRef.id);
      return docRef.id;
    } catch (error) {
      console.error('Error sending booking reschedule notification:', error);
      throw error;
    }
  }

  /**
   * Send emergency event notification
   */
  async sendEmergencyEventNotification(
    userId: string,
    eventData: {
      eventId: string;
      eventTitle: string;
      eventType: string;
      startDate: string;
      endDate: string;
      startTime: string;
      endTime: string;
      affectedGyms: string[];
      message: string;
      actionRequired: boolean;
    }
  ): Promise<string> {
    try {
      const notification: Omit<EmergencyEventNotification, 'id' | 'createdAt' | 'updatedAt'> = {
        userId,
        title: 'Emergency Event Alert',
        message: eventData.message,
        eventType: eventData.eventType as any,
        priority: 'emergency',
        data: {
          eventId: eventData.eventId,
          eventTitle: eventData.eventTitle,
          startDate: eventData.startDate,
          endDate: eventData.endDate,
          startTime: eventData.startTime,
          endTime: eventData.endTime,
          affectedGyms: eventData.affectedGyms,
          actionRequired: eventData.actionRequired,
          actionUrl: `/emergency-events/${eventData.eventId}`
        },
        isRead: false,
        isVisible: true
      };

      const docRef = await addDoc(collection(db, COLLECTIONS.NOTIFICATIONS), {
        ...notification,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });

      // Send push notification with high priority
      await this.sendPushNotification(userId, {
        title: notification.title,
        body: notification.message,
        data: notification.data,
        priority: 'high'
      });

      console.log('🔔 Emergency event notification sent:', docRef.id);
      return docRef.id;
    } catch (error) {
      console.error('Error sending emergency event notification:', error);
      throw error;
    }
  }

  /**
   * Send priority override notification
   */
  async sendPriorityOverrideNotification(
    userId: string,
    overrideData: {
      bookingId: string;
      originalDate: string;
      originalTime: string;
      reason: string;
      compensation?: string;
      alternativeSlots?: string[];
    }
  ): Promise<string> {
    try {
      const notification: Omit<PriorityBookingNotification, 'id' | 'createdAt' | 'updatedAt'> = {
        userId,
        title: 'Priority Booking Override',
        message: `Your booking on ${overrideData.originalDate} at ${overrideData.originalTime} has been overridden by a higher priority booking. Reason: ${overrideData.reason}`,
        type: 'priority_override',
        priority: 'urgent',
        data: {
          bookingId: overrideData.bookingId,
          originalDate: overrideData.originalDate,
          originalTime: overrideData.originalTime,
          reason: overrideData.reason,
          compensation: overrideData.compensation,
          alternativeSlots: overrideData.alternativeSlots,
          actionUrl: `/bookings/${overrideData.bookingId}`
        },
        isRead: false,
        isVisible: true
      };

      const docRef = await addDoc(collection(db, COLLECTIONS.NOTIFICATIONS), {
        ...notification,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });

      // Send push notification
      await this.sendPushNotification(userId, {
        title: notification.title,
        body: notification.message,
        data: notification.data
      });

      console.log('🔔 Priority override notification sent:', docRef.id);
      return docRef.id;
    } catch (error) {
      console.error('Error sending priority override notification:', error);
      throw error;
    }
  }

  /**
   * Send booking conflict notification
   */
  async sendBookingConflictNotification(
    userId: string,
    conflictData: {
      bookingId: string;
      conflictingBookingId: string;
      conflictType: string;
      resolution: string;
      alternativeSlots?: string[];
      compensation?: string;
    }
  ): Promise<string> {
    try {
      const notification: Omit<BookingConflictNotification, 'id' | 'createdAt' | 'updatedAt'> = {
        userId,
        title: 'Booking Conflict Detected',
        message: `A conflict has been detected with your booking. Resolution: ${conflictData.resolution}`,
        type: 'conflict_detected',
        priority: 'medium',
        data: {
          bookingId: conflictData.bookingId,
          conflictingBookingId: conflictData.conflictingBookingId,
          conflictType: conflictData.conflictType as any,
          resolution: conflictData.resolution as any,
          alternativeSlots: conflictData.alternativeSlots,
          compensation: conflictData.compensation,
          actionUrl: `/bookings/${conflictData.bookingId}`
        },
        isRead: false,
        isVisible: true
      };

      const docRef = await addDoc(collection(db, COLLECTIONS.NOTIFICATIONS), {
        ...notification,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });

      // Send push notification
      await this.sendPushNotification(userId, {
        title: notification.title,
        body: notification.message,
        data: notification.data
      });

      console.log('🔔 Booking conflict notification sent:', docRef.id);
      return docRef.id;
    } catch (error) {
      console.error('Error sending booking conflict notification:', error);
      throw error;
    }
  }

  /**
   * Format date for display
   */
  private formatDate(dateString: string): string {
    try {
      const date = new Date(dateString);
      if (isNaN(date.getTime())) {
        return dateString; // Return original if invalid
      }
      return date.toLocaleDateString('en-US', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      });
    } catch (error) {
      console.error('Error formatting date:', error);
      return dateString; // Return original if error
    }
  }

  /**
   * Format time for display
   */
  private formatTime(timeString: string): string {
    try {
      if (!timeString) return '';
      const [hours, minutes] = timeString.split(':');
      const hour = parseInt(hours);
      const ampm = hour >= 12 ? 'PM' : 'AM';
      const hour12 = hour === 0 ? 12 : hour > 12 ? hour - 12 : hour;
      return `${hour12}:${minutes} ${ampm}`;
    } catch (error) {
      console.error('Error formatting time:', error);
      return timeString; // Return original if error
    }
  }

  /**
   * Send push notification
   */
  private async sendPushNotification(
    userId: string,
    notification: {
      title: string;
      body: string;
      data: any;
      priority?: 'normal' | 'high';
    }
  ): Promise<void> {
    try {
      // This would integrate with your backend to send push notifications
      // For now, we'll just log it
      console.log('🔔 Sending push notification to user:', userId, notification);
      
      // In a real implementation, you would:
      // 1. Get the user's FCM token from the database
      // 2. Send the notification via Firebase Admin SDK or your backend
      // 3. Handle delivery status and errors
    } catch (error) {
      console.error('Error sending push notification:', error);
    }
  }

  /**
   * Get notifications for a user
   */
  async getUserNotifications(userId: string): Promise<PriorityBookingNotification[]> {
    try {
      const q = query(
        collection(db, COLLECTIONS.NOTIFICATIONS),
        where('userId', '==', userId),
        where('isVisible', '==', true),
        orderBy('createdAt', 'desc'),
        limit(50)
      );

      const querySnapshot = await getDocs(q);
      const notifications: PriorityBookingNotification[] = [];

      querySnapshot.forEach((doc) => {
        const data = doc.data();
        notifications.push({
          id: doc.id,
          ...data,
          createdAt: data.createdAt,
          updatedAt: data.updatedAt
        } as PriorityBookingNotification);
      });

      return notifications;
    } catch (error) {
      console.error('Error getting user notifications:', error);
      return [];
    }
  }

  /**
   * Mark notification as read
   */
  async markNotificationAsRead(notificationId: string): Promise<void> {
    try {
      await updateDoc(doc(db, COLLECTIONS.NOTIFICATIONS, notificationId), {
        isRead: true,
        updatedAt: serverTimestamp()
      });
      console.log('🔔 Notification marked as read:', notificationId);
    } catch (error) {
      console.error('Error marking notification as read:', error);
    }
  }

  /**
   * Mark all notifications as read for a user
   */
  async markAllNotificationsAsRead(userId: string): Promise<void> {
    try {
      const q = query(
        collection(db, COLLECTIONS.NOTIFICATIONS),
        where('userId', '==', userId),
        where('isRead', '==', false)
      );

      const querySnapshot = await getDocs(q);
      const batch = writeBatch(db);

      querySnapshot.forEach((doc) => {
        batch.update(doc.ref, {
          isRead: true,
          updatedAt: serverTimestamp()
        });
      });

      await batch.commit();
      console.log('🔔 All notifications marked as read for user:', userId);
    } catch (error) {
      console.error('Error marking all notifications as read:', error);
    }
  }

  /**
   * Delete notification
   */
  async deleteNotification(notificationId: string): Promise<void> {
    try {
      await updateDoc(doc(db, COLLECTIONS.NOTIFICATIONS, notificationId), {
        isVisible: false,
        updatedAt: serverTimestamp()
      });
      console.log('🔔 Notification deleted:', notificationId);
    } catch (error) {
      console.error('Error deleting notification:', error);
    }
  }

  /**
   * Subscribe to user notifications
   */
  subscribeToUserNotifications(
    userId: string,
    callback: (notifications: PriorityBookingNotification[]) => void
  ): () => void {
    const q = query(
      collection(db, COLLECTIONS.NOTIFICATIONS),
      where('userId', '==', userId),
      where('isVisible', '==', true),
      orderBy('createdAt', 'desc'),
      limit(50)
    );

    return onSnapshot(q, (querySnapshot) => {
      const notifications: PriorityBookingNotification[] = [];
      querySnapshot.forEach((doc) => {
        const data = doc.data();
        notifications.push({
          id: doc.id,
          ...data,
          createdAt: data.createdAt,
          updatedAt: data.updatedAt
        } as PriorityBookingNotification);
      });
      callback(notifications);
    });
  }
}

export const priorityBookingNotificationService = PriorityBookingNotificationService.getInstance();
