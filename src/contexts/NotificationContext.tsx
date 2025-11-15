import React, { createContext, useContext, useState, useCallback, ReactNode } from 'react';
import { Alert } from 'react-native';
import { useNotifications } from '../hooks/useNotifications';
import NotificationBanner from '../components/NotificationBanner';
import { NotificationData } from '../services/NotificationService';

interface NotificationContextType {
  showNotification: (notification: NotificationData) => void;
  showSuccess: (title: string, message: string) => void;
  showError: (title: string, message: string) => void;
  showInfo: (title: string, message: string) => void;
  showWarning: (title: string, message: string) => void;
  hideNotification: () => void;
  isInitialized: boolean;
  fcmToken: string | null;
  areNotificationsEnabled: boolean;
  saveTokenToDatabase: (userId: string) => Promise<void>;
  subscribeToTopic: (topic: string) => Promise<void>;
  unsubscribeFromTopic: (topic: string) => Promise<void>;
}

interface BannerNotification {
  visible: boolean;
  title: string;
  message: string;
  type: 'success' | 'error' | 'info' | 'warning';
  onPress?: () => void;
}

const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

interface NotificationProviderProps {
  children: ReactNode;
}

export const NotificationProvider: React.FC<NotificationProviderProps> = ({ children }) => {
  const [bannerNotification, setBannerNotification] = useState<BannerNotification>({
    visible: false,
    title: '',
    message: '',
    type: 'info',
  });

  const {
    isInitialized,
    fcmToken,
    areNotificationsEnabled,
    saveTokenToDatabase,
    subscribeToTopic,
    unsubscribeFromTopic,
    createBookingNotification,
    createPaymentNotification,
    createAnnouncementNotification,
    createReminderNotification,
  } = useNotifications();

  const showNotification = useCallback((notification: NotificationData) => {
    setBannerNotification({
      visible: true,
      title: notification.title,
      message: notification.body,
      type: notification.type === 'booking' ? 'success' : 
            notification.type === 'payment' ? 'info' :
            notification.type === 'announcement' ? 'info' :
            notification.type === 'reminder' ? 'warning' : 'info',
      onPress: notification.data ? () => {
        // Handle notification press based on data
        console.log('Notification pressed:', notification.data);
      } : undefined,
    });
  }, []);

  const showSuccess = useCallback((title: string, message: string) => {
    setBannerNotification({
      visible: true,
      title,
      message,
      type: 'success',
    });
  }, []);

  const showError = useCallback((title: string, message: string) => {
    setBannerNotification({
      visible: true,
      title,
      message,
      type: 'error',
    });
  }, []);

  const showInfo = useCallback((title: string, message: string) => {
    setBannerNotification({
      visible: true,
      title,
      message,
      type: 'info',
    });
  }, []);

  const showWarning = useCallback((title: string, message: string) => {
    setBannerNotification({
      visible: true,
      title,
      message,
      type: 'warning',
    });
  }, []);

  const hideNotification = useCallback(() => {
    setBannerNotification(prev => ({
      ...prev,
      visible: false,
    }));
  }, []);

  const contextValue: NotificationContextType = {
    showNotification,
    showSuccess,
    showError,
    showInfo,
    showWarning,
    hideNotification,
    isInitialized,
    fcmToken,
    areNotificationsEnabled,
    saveTokenToDatabase,
    subscribeToTopic,
    unsubscribeFromTopic,
  };

  return (
    <NotificationContext.Provider value={contextValue}>
      {children}
      <NotificationBanner
        visible={bannerNotification.visible}
        title={bannerNotification.title}
        message={bannerNotification.message}
        type={bannerNotification.type}
        onPress={bannerNotification.onPress}
        onDismiss={hideNotification}
        duration={5000}
      />
    </NotificationContext.Provider>
  );
};

export const useNotificationContext = (): NotificationContextType => {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error('useNotificationContext must be used within a NotificationProvider');
  }
  return context;
};
