import { useEffect, useState, useCallback } from 'react';
import { Alert } from 'react-native';
import NotificationService, { NotificationData } from '../services/NotificationService';

interface UseNotificationsReturn {
  isInitialized: boolean;
  fcmToken: string | null;
  areNotificationsEnabled: boolean;
  initializeNotifications: () => Promise<void>;
  saveTokenToDatabase: (userId: string) => Promise<void>;
  subscribeToTopic: (topic: string) => Promise<void>;
  unsubscribeFromTopic: (topic: string) => Promise<void>;
  sendLocalNotification: (notification: NotificationData) => Promise<void>;
  createBookingNotification: (bookingData: {
    bookingId: string;
    gymName: string;
    date: string;
    time: string;
  }) => NotificationData;
  createPaymentNotification: (paymentData: {
    paymentId: string;
    amount: number;
    status: 'success' | 'failed';
  }) => NotificationData;
  createAnnouncementNotification: (announcement: {
    title: string;
    message: string;
    barangayId?: string;
  }) => NotificationData;
  createReminderNotification: (reminderData: {
    bookingId: string;
    gymName: string;
    date: string;
    time: string;
  }) => NotificationData;
}

export const useNotifications = (): UseNotificationsReturn => {
  const [isInitialized, setIsInitialized] = useState(false);
  const [fcmToken, setFcmToken] = useState<string | null>(null);
  const [areNotificationsEnabled, setAreNotificationsEnabled] = useState(false);

  const notificationService = NotificationService.getInstance();

  const initializeNotifications = useCallback(async () => {
    try {
      await notificationService.initialize();
      setIsInitialized(true);
      
      const token = notificationService.getCurrentToken();
      setFcmToken(token);
      
      const enabled = await notificationService.areNotificationsEnabled();
      setAreNotificationsEnabled(enabled);
      
      console.log('Notifications initialized successfully');
    } catch (error) {
      console.error('Failed to initialize notifications:', error);
      Alert.alert(
        'Notification Error',
        'Failed to initialize notifications. Some features may not work properly.',
        [{ text: 'OK' }]
      );
    }
  }, [notificationService]);

  const saveTokenToDatabase = useCallback(async (userId: string) => {
    try {
      await notificationService.saveTokenToDatabase(userId);
    } catch (error) {
      console.error('Failed to save FCM token:', error);
    }
  }, [notificationService]);

  const subscribeToTopic = useCallback(async (topic: string) => {
    try {
      await notificationService.subscribeToTopic(topic);
    } catch (error) {
      console.error('Failed to subscribe to topic:', error);
    }
  }, [notificationService]);

  const unsubscribeFromTopic = useCallback(async (topic: string) => {
    try {
      await notificationService.unsubscribeFromTopic(topic);
    } catch (error) {
      console.error('Failed to unsubscribe from topic:', error);
    }
  }, [notificationService]);

  const sendLocalNotification = useCallback(async (notification: NotificationData) => {
    try {
      await notificationService.sendLocalNotification(notification);
    } catch (error) {
      console.error('Failed to send local notification:', error);
    }
  }, [notificationService]);

  const createBookingNotification = useCallback((bookingData: {
    bookingId: string;
    gymName: string;
    date: string;
    time: string;
  }) => {
    return notificationService.createBookingNotificationData(bookingData);
  }, [notificationService]);

  const createPaymentNotification = useCallback((paymentData: {
    paymentId: string;
    amount: number;
    status: 'success' | 'failed';
  }) => {
    return notificationService.createPaymentNotificationData(paymentData);
  }, [notificationService]);

  const createAnnouncementNotification = useCallback((announcement: {
    title: string;
    message: string;
    barangayId?: string;
  }) => {
    return notificationService.createAnnouncementNotification(announcement);
  }, [notificationService]);

  const createReminderNotification = useCallback((reminderData: {
    bookingId: string;
    gymName: string;
    date: string;
    time: string;
  }) => {
    return notificationService.createReminderNotification(reminderData);
  }, [notificationService]);

  // Initialize notifications on mount
  useEffect(() => {
    initializeNotifications();
  }, [initializeNotifications]);

  return {
    isInitialized,
    fcmToken,
    areNotificationsEnabled,
    initializeNotifications,
    saveTokenToDatabase,
    subscribeToTopic,
    unsubscribeFromTopic,
    sendLocalNotification,
    createBookingNotification,
    createPaymentNotification,
    createAnnouncementNotification,
    createReminderNotification,
  };
};
