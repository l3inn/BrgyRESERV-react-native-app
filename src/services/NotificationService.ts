import messaging from '@react-native-firebase/messaging';
import { Platform, PermissionsAndroid } from 'react-native';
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

export interface NotificationData {
  title: string;
  body: string;
  data?: { [key: string]: string };
  type?: 'booking' | 'payment' | 'announcement' | 'reminder';
}

export interface FCMToken {
  token: string;
  userId: string;
  platform: 'ios' | 'android';
  createdAt: Date;
  lastUsed: Date;
}

export interface FirestoreNotification {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: 'booking' | 'payment' | 'system' | 'warning' | 'info' | 'announcement' | 'reminder';
  isRead: boolean;
  isVisible: boolean;
  createdAt: Date;
  updatedAt: Date;
  data?: { [key: string]: any };
  priority: 'low' | 'medium' | 'high' | 'urgent';
  actionUrl?: string;
}

class NotificationService {
  private static instance: NotificationService;
  private fcmToken: string | null = null;
  private isInitialized = false;
  private currentUserId: string | null = null;
  private notificationCallbacks: ((notifications: FirestoreNotification[]) => void)[] = [];
  private unreadCountCallbacks: ((count: number) => void)[] = [];
  private navigationRef: any = null;
  private foregroundMessageCallbacks: ((
    message: {
      title: string;
      body: string;
      notificationType?: string;
      data?: { [key: string]: any };
    }
  ) => void)[] = [];

  private constructor() {}

  public static getInstance(): NotificationService {
    if (!NotificationService.instance) {
      NotificationService.instance = new NotificationService();
    }
    return NotificationService.instance;
  }

  /**
   * Initialize the notification service
   */
  public async initialize(): Promise<void> {
    if (this.isInitialized) return;

    try {
      // Request permissions
      await this.requestPermissions();

      // Get FCM token
      await this.getFCMToken();

      // Set up message handlers
      this.setupMessageHandlers();

      this.isInitialized = true;
      console.log('NotificationService initialized successfully');
    } catch (error) {
      console.error('Failed to initialize NotificationService:', error);
      throw error;
    }
  }

  /**
   * Request notification permissions
   */
  private async requestPermissions(): Promise<boolean> {
    try {
      if (Platform.OS === 'ios') {
        const authStatus = await messaging().requestPermission();
        const enabled =
          authStatus === messaging.AuthorizationStatus.AUTHORIZED ||
          authStatus === messaging.AuthorizationStatus.PROVISIONAL;

        if (enabled) {
          console.log('iOS notification permission granted');
          return true;
        } else {
          console.log('iOS notification permission denied');
          return false;
        }
      } else {
        // Android permissions
        const granted = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
          {
            title: 'Notification Permission',
            message: 'This app needs notification permission to send you booking updates.',
            buttonNeutral: 'Ask Me Later',
            buttonNegative: 'Cancel',
            buttonPositive: 'OK',
          }
        );

        if (granted === PermissionsAndroid.RESULTS.GRANTED) {
          console.log('Android notification permission granted');
          return true;
        } else {
          console.log('Android notification permission denied');
          return false;
        }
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
      console.log('FCM Token:', token);
      return token;
    } catch (error) {
      console.error('Error getting FCM token:', error);
      return null;
    }
  }

  /**
   * Set up message handlers for foreground, background, and quit state
   */
  private setupMessageHandlers(): void {
    // Handle foreground messages
    const unsubscribeForeground = messaging().onMessage(async remoteMessage => {
      console.log('Foreground message received:', remoteMessage);
      this.handleForegroundMessage(remoteMessage);
    });

    // Handle background messages
    messaging().setBackgroundMessageHandler(async remoteMessage => {
      console.log('Background message received:', remoteMessage);
      this.handleBackgroundMessage(remoteMessage);
    });

    // Handle notification opened app
    messaging().onNotificationOpenedApp(remoteMessage => {
      console.log('Notification opened app:', remoteMessage);
      this.handleNotificationOpened(remoteMessage);
    });

    // Handle notification when app was in quit state
    messaging()
      .getInitialNotification()
      .then(remoteMessage => {
        if (remoteMessage) {
          console.log('Notification opened app from quit state:', remoteMessage);
          this.handleNotificationOpened(remoteMessage);
        }
      });

    // Handle token refresh
    messaging().onTokenRefresh(token => {
      console.log('FCM token refreshed:', token);
      this.fcmToken = token;
      this.updateTokenInDatabase(token);
    });
  }

  /**
   * Handle foreground messages
   * When app is in foreground, the custom popup notification system will handle display
   * via the useCustomPopupNotifications hook instead of showing an Alert dialog
   */
  private handleForegroundMessage(remoteMessage: any): void {
    const { notification, data } = remoteMessage;
    
    if (notification) {
      console.log('📱 Foreground notification received:', notification);
      
      // Note: When using FCM's notification payload, the system automatically displays
      // the notification in the notification tray even when app is in foreground.
      // The custom popup notification system (useCustomPopupNotifications hook) will
      // handle displaying the in-app notification popup at the top of the screen.
      
      // REMOVED: Alert.alert() - Custom popup notifications are now used instead
      // The custom popup will appear at the top of the screen via CustomNotificationPopup component
    }

    const payload = {
      title: notification?.title || 'Notification',
      body: notification?.body || 'You have a new notification',
      notificationType: data?.type || data?.notificationType,
      data,
    };

    // Notify all registered callbacks (including the custom popup hook)
    this.foregroundMessageCallbacks.forEach((callback) => {
      try {
        callback(payload);
      } catch (error) {
        console.error('Error in foreground message callback:', error);
      }
    });
  }

  /**
   * Handle background messages
   */
  private handleBackgroundMessage(remoteMessage: any): void {
    // Background messages are handled automatically by the system
    // You can add custom logic here if needed
    console.log('Processing background message:', remoteMessage);
  }

  /**
   * Handle notification opened
   */
  private handleNotificationOpened(remoteMessage: any): void {
    const { data } = remoteMessage;
    if (data) {
      this.handleNotificationData(data);
    }
  }

  /**
   * Handle notification data and navigate accordingly
   */
  private handleNotificationData(data: { [key: string]: string }): void {
    // This will be implemented based on your navigation structure
    console.log('Handling notification data:', data);
    
    // Example navigation logic
    if (data.type === 'booking') {
      // Navigate to booking details
      console.log('Navigate to booking:', data.bookingId);
    } else if (data.type === 'payment') {
      // Navigate to payment details
      console.log('Navigate to payment:', data.paymentId);
    }
  }

  /**
   * Attach a navigation reference so notifications can trigger navigation actions
   */
  public setNavigationRef(navigationRef: any): void {
    if (!navigationRef) {
      console.warn('NotificationService: setNavigationRef called with invalid ref');
      return;
    }

    this.navigationRef = navigationRef;
    console.log('NotificationService navigation ref set');
  }

  /**
   * Subscribe to foreground FCM messages with a custom handler.
   */
  public onForegroundMessage(callback: (message: {
    title: string;
    body: string;
    notificationType?: string;
    data?: { [key: string]: any };
  }) => void): () => void {
    this.foregroundMessageCallbacks.push(callback);

    return () => {
      const index = this.foregroundMessageCallbacks.indexOf(callback);
      if (index !== -1) {
        this.foregroundMessageCallbacks.splice(index, 1);
      }
    };
  }

  /**
   * Save FCM token to user document (matches web app approach)
   */
  public async saveTokenToDatabase(userId: string): Promise<void> {
    if (!this.fcmToken) {
      console.warn('No FCM token available to save');
      return;
    }

    try {
      // Save to user document like web app
      await updateDoc(doc(db, COLLECTIONS.USERS, userId), {
        fcmToken: this.fcmToken,
        tokenUpdatedAt: serverTimestamp(),
        platform: Platform.OS as 'ios' | 'android',
      });
      
      console.log('FCM token saved to user document');
    } catch (error) {
      console.error('Error saving FCM token to user document:', error);
    }
  }

  /**
   * Force refresh FCM token and save to database
   */
  public async forceRefreshToken(userId: string): Promise<string | null> {
    try {
      console.log('🔄 Force refreshing FCM token...');
      
      // Delete the old token
      await messaging().deleteToken();
      console.log('🗑️ Old token deleted');
      
      // Get a new token
      const newToken = await messaging().getToken();
      this.fcmToken = newToken;
      console.log('🆕 New FCM token obtained:', newToken.substring(0, 50) + '...');
      
      // Save to Firestore
      await updateDoc(doc(db, COLLECTIONS.USERS, userId), {
        fcmToken: newToken,
        tokenUpdatedAt: serverTimestamp(),
        platform: Platform.OS as 'ios' | 'android',
      });
      
      console.log('✅ New FCM token saved to Firestore');
      return newToken;
    } catch (error) {
      console.error('❌ Error refreshing FCM token:', error);
      throw error;
    }
  }

  /**
   * Update user data (matches web app method)
   */
  public updateUserData(userId: string, barangayId: string | null = null): void {
    this.currentUserId = userId;
    console.log('User data updated:', { userId, barangayId });
  }

  /**
   * Update FCM token in database
   */
  private async updateTokenInDatabase(token: string): Promise<void> {
    // This would need the current user ID
    // Implementation depends on your auth system
    console.log('Updating FCM token in database:', token);
  }

  /**
   * Subscribe to a topic
   */
  public async subscribeToTopic(topic: string): Promise<void> {
    try {
      await messaging().subscribeToTopic(topic);
      console.log(`Subscribed to topic: ${topic}`);
    } catch (error) {
      console.error(`Error subscribing to topic ${topic}:`, error);
    }
  }

  /**
   * Unsubscribe from a topic
   */
  public async unsubscribeFromTopic(topic: string): Promise<void> {
    try {
      await messaging().unsubscribeFromTopic(topic);
      console.log(`Unsubscribed from topic: ${topic}`);
    } catch (error) {
      console.error(`Error unsubscribing from topic ${topic}:`, error);
    }
  }

  /**
   * Get current FCM token
   */
  public getCurrentToken(): string | null {
    return this.fcmToken;
  }

  /**
   * Check if notifications are enabled
   */
  public async areNotificationsEnabled(): Promise<boolean> {
    try {
      const authStatus = await messaging().hasPermission();
      return authStatus === messaging.AuthorizationStatus.AUTHORIZED;
    } catch (error) {
      console.error('Error checking notification permissions:', error);
      return false;
    }
  }

  /**
   * Send local notification (for testing)
   */
  public async sendLocalNotification(notification: NotificationData): Promise<void> {
    try {
      // This would use a local notification library
      // For now, we'll just log it
      console.log('Local notification:', notification);
    } catch (error) {
      console.error('Error sending local notification:', error);
    }
  }

  /**
   * Create notification for booking (legacy method for compatibility)
   */
  public createBookingNotificationData(bookingData: {
    bookingId: string;
    gymName: string;
    date: string;
    time: string;
  }): NotificationData {
    // Format the date properly
    const formatDate = (dateString: string) => {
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
    };

    // Format the time properly
    const formatTime = (timeString: string) => {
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
    };

    const formattedDate = formatDate(bookingData.date);
    const formattedTime = formatTime(bookingData.time);

    return {
      title: 'Booking Confirmed',
      body: `Your booking at ${bookingData.gymName} on ${formattedDate} at ${formattedTime} has been confirmed.`,
      data: {
        type: 'booking',
        bookingId: bookingData.bookingId,
      },
      type: 'booking',
    };
  }

  /**
   * Create notification for payment (legacy method for compatibility)
   */
  public createPaymentNotificationData(paymentData: {
    paymentId: string;
    amount: number;
    status: 'success' | 'failed';
  }): NotificationData {
    return {
      title: paymentData.status === 'success' ? 'Payment Successful' : 'Payment Failed',
      body: paymentData.status === 'success' 
        ? `Payment of ₱${paymentData.amount} has been processed successfully.`
        : `Payment of ₱${paymentData.amount} failed. Please try again.`,
      data: {
        type: 'payment',
        paymentId: paymentData.paymentId,
      },
      type: 'payment',
    };
  }

  /**
   * Create notification for announcement
   */
  public createAnnouncementNotification(announcement: {
    title: string;
    message: string;
    barangayId?: string;
  }): NotificationData {
    return {
      title: announcement.title,
      body: announcement.message,
      data: {
        type: 'announcement',
        barangayId: announcement.barangayId || '',
      },
      type: 'announcement',
    };
  }

  /**
   * Create notification for reminder
   */
  public createReminderNotification(reminderData: {
    bookingId: string;
    gymName: string;
    date: string;
    time: string;
  }): NotificationData {
    // Format the date properly
    const formatDate = (dateString: string) => {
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
    };

    // Format the time properly
    const formatTime = (timeString: string) => {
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
    };

    const formattedDate = formatDate(reminderData.date);
    const formattedTime = formatTime(reminderData.time);

    return {
      title: 'Booking Reminder',
      body: `Don't forget! You have a booking at ${reminderData.gymName} on ${formattedDate} at ${formattedTime}.`,
      data: {
        type: 'reminder',
        bookingId: reminderData.bookingId,
      },
      type: 'reminder',
    };
  }

  // ==================== FIRESTORE NOTIFICATION METHODS ====================

  /**
   * Create a new notification (matches web app method)
   */
  public async createNotification(notification: {
    userId: string;
    title: string;
    message: string;
    type: 'booking' | 'payment' | 'system' | 'warning' | 'info' | 'announcement' | 'reminder';
    priority: 'low' | 'medium' | 'high' | 'urgent';
    actionUrl?: string;
    data?: any;
  }): Promise<string> {
    try {
      const notificationsRef = collection(db, COLLECTIONS.NOTIFICATIONS);
      const docRef = await addDoc(notificationsRef, {
        ...notification,
        isRead: false,
        isVisible: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
      
      console.log('Notification created:', docRef.id);
      return docRef.id;
    } catch (error) {
      console.error('Error creating notification:', error);
      throw error;
    }
  }

  /**
   * Save notification to Firestore (legacy method for compatibility)
   */
  public async saveNotificationToFirestore(notification: {
    userId: string;
    title: string;
    message: string;
    type: 'booking' | 'payment' | 'announcement' | 'reminder' | 'system';
    data?: { [key: string]: any };
    priority?: 'low' | 'medium' | 'high';
  }): Promise<string | null> {
    try {
      const notificationId = await this.createNotification({
        userId: notification.userId,
        title: notification.title,
        message: notification.message,
        type: notification.type as any,
        priority: notification.priority || 'medium',
        data: notification.data,
      });
      return notificationId;
    } catch (error) {
      console.error('Error saving notification to Firestore:', error);
      return null;
    }
  }

  /**
   * Get notifications for a user (matches web app method)
   */
  public subscribeToUserNotifications(
    userId: string,
    callback: (notifications: FirestoreNotification[]) => void
  ): () => void {
    if (!userId) {
      console.warn('subscribeToUserNotifications: userId is undefined or null');
      return () => {};
    }

    this.notificationCallbacks.push(callback);

    const notificationsRef = collection(db, COLLECTIONS.NOTIFICATIONS);
    const q = query(
      notificationsRef,
      where('userId', '==', userId),
      orderBy('createdAt', 'desc'),
      limit(50)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const notifications: FirestoreNotification[] = [];
      snapshot.forEach((doc) => {
        const data = doc.data();
        notifications.push({
          id: doc.id,
          userId: data.userId,
          title: data.title,
          message: data.message,
          type: data.type,
          isRead: data.isRead || false,
          isVisible: data.isVisible !== false, // Default to true if not set
          createdAt: safeTimestampToDate(data.createdAt),
          updatedAt: safeTimestampToDate(data.updatedAt),
          data: data.data || {},
          priority: data.priority || 'medium',
          actionUrl: data.actionUrl,
        });
      });
      
      // Notify all callbacks
      this.notificationCallbacks.forEach(cb => cb(notifications));
    }, (error) => {
      console.error('Error listening to notifications:', error);
    });

    return () => {
      unsubscribe();
      const index = this.notificationCallbacks.indexOf(callback);
      if (index > -1) {
        this.notificationCallbacks.splice(index, 1);
      }
    };
  }

  /**
   * Subscribe to notifications (matches web app method name)
   */
  public subscribeToNotifications(callback: (notifications: FirestoreNotification[]) => void): () => void {
    if (!this.currentUserId) {
      console.warn('No user ID available for notification subscription');
      return () => {};
    }
    return this.subscribeToUserNotifications(this.currentUserId, callback);
  }

  /**
   * Get unread notification count for a user (matches web app method)
   */
  public subscribeToUnreadCount(
    userId: string,
    callback: (count: number) => void
  ): () => void {
    if (!userId) {
      console.warn('subscribeToUnreadCount: userId is undefined or null');
      return () => {};
    }

    this.unreadCountCallbacks.push(callback);

    const notificationsRef = collection(db, COLLECTIONS.NOTIFICATIONS);
    const q = query(
      notificationsRef,
      where('userId', '==', userId),
      where('isRead', '==', false),
      where('isVisible', '==', true)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const unreadCount = snapshot.size;
      console.log(`📊 Unread notification count for user ${userId}: ${unreadCount}`);
      
      // Debug: Log all matching notifications
      if (snapshot.size > 0) {
        console.log('📋 Matching notifications:');
        snapshot.forEach((doc) => {
          const data = doc.data();
          console.log(`  - ID: ${doc.id}, isRead: ${data.isRead}, isVisible: ${data.isVisible}, title: ${data.title}`);
        });
      } else {
        console.log('🔍 No notifications found. Checking all notifications for this user...');
        // Let's also check all notifications for this user (without filters) to debug
        this.debugAllUserNotifications(userId);
      }
      
      // Notify all callbacks
      this.unreadCountCallbacks.forEach(cb => cb(unreadCount));
    }, (error) => {
      console.error('Error listening to unread count:', error);
    });

    return () => {
      unsubscribe();
      const index = this.unreadCountCallbacks.indexOf(callback);
      if (index > -1) {
        this.unreadCountCallbacks.splice(index, 1);
      }
    };
  }

  /**
   * Mark notification as read (matches web app method)
   */
  public async markNotificationAsRead(notificationId: string): Promise<boolean> {
    try {
      const notificationRef = doc(db, COLLECTIONS.NOTIFICATIONS, notificationId);
      await updateDoc(notificationRef, {
        isRead: true,
        updatedAt: serverTimestamp()
      });
      console.log('Notification marked as read:', notificationId);
      return true;
    } catch (error) {
      console.error('Error marking notification as read:', error);
      return false;
    }
  }

  /**
   * Mark as read (matches web app method name)
   */
  public async markAsRead(notificationId: string): Promise<void> {
    await this.markNotificationAsRead(notificationId);
  }

  /**
   * Mark all notifications as read for a user (matches web app method)
   */
  public async markAllNotificationsAsRead(userId: string): Promise<boolean> {
    if (!userId) {
      console.warn('markAllNotificationsAsRead: userId is undefined or null');
      return false;
    }

    try {
      const notificationsRef = collection(db, COLLECTIONS.NOTIFICATIONS);
      const q = query(
        notificationsRef,
        where('userId', '==', userId),
        where('isRead', '==', false),
        where('isVisible', '==', true)
      );

      const snapshot = await getDocs(q);
      const batch = writeBatch(db);

      snapshot.docs.forEach((doc) => {
        batch.update(doc.ref, {
          isRead: true,
          updatedAt: serverTimestamp()
        });
      });

      await batch.commit();
      console.log(`📖 Marked ${snapshot.docs.length} notifications as read for user: ${userId}`);
      return true;
    } catch (error) {
      console.error('Error marking all notifications as read:', error);
      return false;
    }
  }

  /**
   * Mark all as read (matches web app method name)
   */
  public async markAllAsRead(): Promise<void> {
    if (!this.currentUserId) {
      console.warn('No user ID available for marking all as read');
      return;
    }
    await this.markAllNotificationsAsRead(this.currentUserId);
  }

  /**
   * Delete notification
   */
  public async deleteNotification(notificationId: string): Promise<boolean> {
    try {
      await deleteDoc(doc(db, COLLECTIONS.NOTIFICATIONS, notificationId));
      console.log('Notification deleted:', notificationId);
      return true;
    } catch (error) {
      console.error('Error deleting notification:', error);
      return false;
    }
  }

  /**
   * Hide notification (matches web app method)
   */
  public async hideNotification(notificationId: string): Promise<boolean> {
    try {
      const notificationRef = doc(db, COLLECTIONS.NOTIFICATIONS, notificationId);
      await updateDoc(notificationRef, {
        isVisible: false,
        updatedAt: serverTimestamp()
      });
      console.log('Notification hidden:', notificationId);
      return true;
    } catch (error) {
      console.error('Error hiding notification:', error);
      return false;
    }
  }

  /**
   * Send notification to user (saves to Firestore and sends FCM)
   */
  public async sendNotificationToUser(
    userId: string,
    notification: {
      title: string;
      message: string;
      type: 'booking' | 'payment' | 'announcement' | 'reminder' | 'system';
      data?: { [key: string]: any };
      priority?: 'low' | 'medium' | 'high';
    }
  ): Promise<boolean> {
    try {
      // Save to Firestore
      const notificationId = await this.saveNotificationToFirestore({
        userId,
        ...notification,
      });

      if (!notificationId) {
        console.error('Failed to save notification to Firestore');
        return false;
      }

      // Get user's FCM token
      const tokenDoc = await getDoc(doc(db, COLLECTIONS.NOTIFICATIONS, `fcm_tokens_${userId}`));
      if (!tokenDoc.exists()) {
        console.log('No FCM token found for user:', userId);
        return true; // Still return true since we saved to Firestore
      }

      const tokenData = tokenDoc.data();
      const fcmToken = tokenData.token;

      // Send FCM notification
      // Note: In a real app, you would send this from your backend
      // For now, we'll just log it
      console.log('Would send FCM notification:', {
        token: fcmToken,
        notification: {
          title: notification.title,
          body: notification.message,
        },
        data: {
          type: notification.type,
          notificationId,
          ...notification.data,
        },
      });

      return true;
    } catch (error) {
      console.error('Error sending notification to user:', error);
      return false;
    }
  }

  /**
   * Send booking notification (legacy method)
   */
  public async sendBookingNotification(
    userId: string,
    bookingData: {
      bookingId: string;
      gymName: string;
      date: string;
      time: string;
      status: 'confirmed' | 'cancelled' | 'updated';
    }
  ): Promise<boolean> {
    const notification = this.createBookingNotificationData(bookingData);
    return this.sendNotificationToUser(userId, {
      title: notification.title,
      message: notification.body,
      type: 'booking',
      data: notification.data,
      priority: 'high',
    });
  }

  /**
   * Send payment notification (legacy method)
   */
  public async sendPaymentNotification(
    userId: string,
    paymentData: {
      paymentId: string;
      amount: number;
      status: 'success' | 'failed';
    }
  ): Promise<boolean> {
    const notification = this.createPaymentNotificationData(paymentData);
    return this.sendNotificationToUser(userId, {
      title: notification.title,
      message: notification.body,
      type: 'payment',
      data: notification.data,
      priority: 'high',
    });
  }

  /**
   * Send announcement notification
   */
  public async sendAnnouncementNotification(
    userId: string,
    announcement: {
      title: string;
      message: string;
      barangayId?: string;
    }
  ): Promise<boolean> {
    const notification = this.createAnnouncementNotification(announcement);
    return this.sendNotificationToUser(userId, {
      title: notification.title,
      message: notification.body,
      type: 'announcement',
      data: notification.data,
      priority: 'medium',
    });
  }

  /**
   * Send reminder notification
   */
  public async sendReminderNotification(
    userId: string,
    reminderData: {
      bookingId: string;
      gymName: string;
      date: string;
      time: string;
    }
  ): Promise<boolean> {
    const notification = this.createReminderNotification(reminderData);
    return this.sendNotificationToUser(userId, {
      title: notification.title,
      message: notification.body,
      type: 'reminder',
      data: notification.data,
      priority: 'medium',
    });
  }

  /**
   * Send welcome notification to new users
   */
  public async sendWelcomeNotification(
    userId: string,
    userName?: string
  ): Promise<boolean> {
    const name = userName ? `, ${userName}` : '';
    return this.sendNotificationToUser(userId, {
      title: 'Welcome to BrgyRESRV! 🎉',
      message: `Hello${name}! Welcome to our application. We're excited to have you here and look forward to serving you.`,
      type: 'system',
      priority: 'high',
      data: {
        welcomeNotification: true,
        isNewUser: true
      }
    });
  }

  // ==================== WEB APP COMPATIBLE METHODS ====================

  /**
   * Create notification for booking events (matches web app method)
   */
  public async createBookingNotification(
    userId: string,
    bookingId: string,
    gymName: string,
    action: 'created' | 'confirmed' | 'cancelled' | 'completed'
  ): Promise<string> {
    const messages = {
      created: `New booking request for ${gymName}`,
      confirmed: `Your booking for ${gymName} has been confirmed`,
      cancelled: `Your booking for ${gymName} has been cancelled`,
      completed: `Your booking for ${gymName} has been completed`
    };

    const priorities = {
      created: 'medium' as const,
      confirmed: 'high' as const,
      cancelled: 'high' as const,
      completed: 'medium' as const
    };

    return this.createNotification({
      userId,
      title: `Booking ${action.charAt(0).toUpperCase() + action.slice(1)}`,
      message: messages[action],
      type: 'booking',
      priority: priorities[action],
      actionUrl: `/barangay-panel/bookings`,
      data: { bookingId, gymName, action }
    });
  }

  /**
   * Create notification for payment events (matches web app method)
   */
  public async createPaymentNotification(
    userId: string,
    paymentId: string,
    amount: number,
    status: 'pending' | 'paid' | 'failed' | 'refunded'
  ): Promise<string> {
    const messages = {
      pending: `Payment of ₱${amount} is pending`,
      paid: `Payment of ₱${amount} has been received`,
      failed: `Payment of ₱${amount} has failed`,
      refunded: `Payment of ₱${amount} has been refunded`
    };

    const priorities = {
      pending: 'medium' as const,
      paid: 'high' as const,
      failed: 'urgent' as const,
      refunded: 'high' as const
    };

    return this.createNotification({
      userId,
      title: `Payment ${status.charAt(0).toUpperCase() + status.slice(1)}`,
      message: messages[status],
      type: 'payment',
      priority: priorities[status],
      actionUrl: `/barangay-panel/payments`,
      data: { paymentId, amount, status }
    });
  }

  /**
   * Create system notification (matches web app method)
   */
  public async createSystemNotification(
    userId: string,
    title: string,
    message: string,
    priority: 'low' | 'medium' | 'high' | 'urgent' = 'medium'
  ): Promise<string> {
    return this.createNotification({
      userId,
      title,
      message,
      type: 'system',
      priority,
      data: { systemNotification: true }
    });
  }

  /**
   * Get notification settings (matches web app method)
   */
  public async getNotificationSettings(): Promise<any> {
    // Mock implementation - return default settings
    return {
      enablePushNotifications: true,
      enableEmailNotifications: false,
      enableSound: true,
      enableDesktopNotifications: true,
      notificationTypes: {
        bookings: true,
        payments: true,
        system: true,
        maintenance: true
      },
      quietHours: {
        enabled: false,
        start: '22:00',
        end: '08:00'
      }
    };
  }

  /**
   * Update notification settings (matches web app method)
   */
  public async updateNotificationSettings(settings: any): Promise<void> {
    console.log('Updating notification settings:', settings);
  }

  /**
   * Request notification permission (matches web app method)
   */
  public async requestNotificationPermission(): Promise<boolean> {
    return this.requestPermissions();
  }

  /**
   * Debug method to check all notifications for a user
   */
  private async debugAllUserNotifications(userId: string): Promise<void> {
    try {
      const notificationsRef = collection(db, COLLECTIONS.NOTIFICATIONS);
      const q = query(
        notificationsRef,
        where('userId', '==', userId)
      );

      const snapshot = await getDocs(q);
      console.log(`🔍 Debug: Found ${snapshot.size} total notifications for user ${userId}:`);
      
      snapshot.forEach((doc) => {
        const data = doc.data();
        console.log(`  - ID: ${doc.id}`);
        console.log(`    isRead: ${data.isRead} (type: ${typeof data.isRead})`);
        console.log(`    isVisible: ${data.isVisible} (type: ${typeof data.isVisible})`);
        console.log(`    title: ${data.title}`);
        console.log(`    userId: ${data.userId} (type: ${typeof data.userId})`);
        console.log(`    createdAt: ${data.createdAt}`);
        console.log('    ---');
      });
    } catch (error) {
      console.error('Error debugging user notifications:', error);
    }
  }

  /**
   * Public method to manually test notification count (for debugging)
   */
  public async testNotificationCount(userId: string): Promise<void> {
    console.log('🧪 Testing notification count for user:', userId);
    
    try {
      // Test 1: All notifications for user
      const allNotificationsRef = collection(db, COLLECTIONS.NOTIFICATIONS);
      const allQuery = query(allNotificationsRef, where('userId', '==', userId));
      const allSnapshot = await getDocs(allQuery);
      console.log(`🧪 Test 1 - All notifications: ${allSnapshot.size}`);

      // Test 2: Unread notifications only
      const unreadQuery = query(
        allNotificationsRef,
        where('userId', '==', userId),
        where('isRead', '==', false)
      );
      const unreadSnapshot = await getDocs(unreadQuery);
      console.log(`🧪 Test 2 - Unread notifications: ${unreadSnapshot.size}`);

      // Test 3: Visible notifications only
      const visibleQuery = query(
        allNotificationsRef,
        where('userId', '==', userId),
        where('isVisible', '==', true)
      );
      const visibleSnapshot = await getDocs(visibleQuery);
      console.log(`🧪 Test 3 - Visible notifications: ${visibleSnapshot.size}`);

      // Test 4: Unread AND visible notifications (our current query)
      const unreadVisibleQuery = query(
        allNotificationsRef,
        where('userId', '==', userId),
        where('isRead', '==', false),
        where('isVisible', '==', true)
      );
      const unreadVisibleSnapshot = await getDocs(unreadVisibleQuery);
      console.log(`🧪 Test 4 - Unread AND visible notifications: ${unreadVisibleSnapshot.size}`);

      // Log sample data from each test
      if (allSnapshot.size > 0) {
        console.log('🧪 Sample notification data:');
        const sampleDoc = allSnapshot.docs[0];
        const sampleData = sampleDoc.data();
        console.log('  Sample notification:', {
          id: sampleDoc.id,
          userId: sampleData.userId,
          isRead: sampleData.isRead,
          isVisible: sampleData.isVisible,
          title: sampleData.title
        });
      }

    } catch (error) {
      console.error('Error testing notification count:', error);
    }
  }

  // ==================== CANCELLATION NOTIFICATION METHODS ====================

  /**
   * Create cancellation request submitted notification
   */
  public async createCancellationRequestNotification(
    userId: string,
    bookingId: string,
    gymName: string,
    bookingDate: string,
    bookingTime: string
  ): Promise<string> {
    return this.createNotification({
      userId,
      title: 'Cancellation Request Submitted',
      message: `Your cancellation request for ${gymName} on ${bookingDate} at ${bookingTime} has been submitted and is pending staff review.`,
      type: 'booking',
      priority: 'high',
      data: { 
        type: 'cancellation_request_submitted',
        bookingId, 
        gymName, 
        bookingDate, 
        bookingTime 
      }
    });
  }

  /**
   * Create cancellation request approved notification
   */
  public async createCancellationApprovedNotification(
    userId: string,
    bookingId: string,
    gymName: string,
    bookingDate: string,
    bookingTime: string,
    refundAmount?: number,
    staffNotes?: string
  ): Promise<string> {
    let message = `Your cancellation request for ${gymName} on ${bookingDate} at ${bookingTime} has been approved.`;
    
    if (refundAmount && refundAmount > 0) {
      message += ` Refund amount: ₱${refundAmount.toFixed(2)}`;
    }
    
    if (staffNotes) {
      message += ` Staff note: ${staffNotes}`;
    }

    return this.createNotification({
      userId,
      title: 'Cancellation Request Approved ✅',
      message,
      type: 'booking',
      priority: 'high',
      data: { 
        type: 'cancellation_request_approved',
        bookingId, 
        gymName, 
        bookingDate, 
        bookingTime,
        refundAmount: refundAmount?.toString(),
        staffNotes
      }
    });
  }

  /**
   * Create cancellation request rejected notification
   */
  public async createCancellationRejectedNotification(
    userId: string,
    bookingId: string,
    gymName: string,
    bookingDate: string,
    bookingTime: string,
    staffNotes?: string
  ): Promise<string> {
    let message = `Your cancellation request for ${gymName} on ${bookingDate} at ${bookingTime} has been rejected.`;
    
    if (staffNotes) {
      message += ` Reason: ${staffNotes}`;
    }

    return this.createNotification({
      userId,
      title: 'Cancellation Request Rejected ❌',
      message,
      type: 'booking',
      priority: 'high',
      data: { 
        type: 'cancellation_request_rejected',
        bookingId, 
        gymName, 
        bookingDate, 
        bookingTime,
        staffNotes
      }
    });
  }

  /**
   * Create auto-cancelled booking notification
   */
  public async createAutoCancelledNotification(
    userId: string,
    bookingId: string,
    gymName: string,
    bookingDate: string,
    bookingTime: string,
    reason: string
  ): Promise<string> {
    return this.createNotification({
      userId,
      title: 'Booking Cancelled',
      message: `Your booking for ${gymName} on ${bookingDate} at ${bookingTime} has been cancelled. No payment was processed. Reason: ${reason}`,
      type: 'booking',
      priority: 'medium',
      data: { 
        type: 'booking_auto_cancelled',
        bookingId, 
        gymName, 
        bookingDate, 
        bookingTime,
        reason
      }
    });
  }

  /**
   * Helper method to create a complete cancellation notification object
   */
  public createCancellationNotificationData(data: {
    bookingId: string;
    gymName: string;
    bookingDate: string;
    bookingTime: string;
    status: 'submitted' | 'approved' | 'rejected' | 'auto_cancelled';
    refundAmount?: number;
    staffNotes?: string;
    reason?: string;
  }): NotificationData {
    const { bookingId, gymName, bookingDate, bookingTime, status, refundAmount, staffNotes, reason } = data;

    const titles = {
      submitted: 'Cancellation Request Submitted',
      approved: 'Cancellation Request Approved ✅',
      rejected: 'Cancellation Request Rejected ❌',
      auto_cancelled: 'Booking Cancelled'
    };

    let body = '';
    switch (status) {
      case 'submitted':
        body = `Your cancellation request for ${gymName} on ${bookingDate} at ${bookingTime} has been submitted and is pending staff review.`;
        break;
      case 'approved':
        body = `Your cancellation request for ${gymName} on ${bookingDate} at ${bookingTime} has been approved.`;
        if (refundAmount && refundAmount > 0) {
          body += ` Refund amount: ₱${refundAmount.toFixed(2)}`;
        }
        if (staffNotes) {
          body += ` Staff note: ${staffNotes}`;
        }
        break;
      case 'rejected':
        body = `Your cancellation request for ${gymName} on ${bookingDate} at ${bookingTime} has been rejected.`;
        if (staffNotes) {
          body += ` Reason: ${staffNotes}`;
        }
        break;
      case 'auto_cancelled':
        body = `Your booking for ${gymName} on ${bookingDate} at ${bookingTime} has been cancelled. No payment was processed.`;
        if (reason) {
          body += ` Reason: ${reason}`;
        }
        break;
    }

    return {
      title: titles[status],
      body,
      type: 'booking',
      data: {
        type: `cancellation_${status}`,
        bookingId,
        gymName,
        bookingDate,
        bookingTime,
        status,
        refundAmount: refundAmount?.toString() || '',
        staffNotes: staffNotes || '',
        reason: reason || ''
      }
    };
  }
}

export default NotificationService;
export const notificationService = NotificationService.getInstance();
