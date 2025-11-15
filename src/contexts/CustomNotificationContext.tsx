import React, { createContext, useContext, useState, useCallback, ReactNode } from 'react';
import CustomNotificationPopup from '../components/CustomNotificationPopup';

interface NotificationData {
  title: string;
  message: string;
  type?: 'success' | 'error' | 'warning' | 'info' | 'blocked_date';
  icon?: string;
  duration?: number;
  onPress?: () => void;
  actionText?: string;
}

interface CustomNotificationContextType {
  showNotification: (data: NotificationData) => void;
  showBlockedDateNotification: (gymName: string, date: string, reason: string, onViewDetails?: () => void) => void;
  showCancellationNotification: (status: 'submitted' | 'approved' | 'rejected', gymName: string, onViewDetails?: () => void) => void;
  showSuccess: (title: string, message: string) => void;
  showError: (title: string, message: string) => void;
  showWarning: (title: string, message: string) => void;
  showInfo: (title: string, message: string) => void;
  hideNotification: () => void;
}

const CustomNotificationContext = createContext<CustomNotificationContextType | undefined>(undefined);

interface CustomNotificationProviderProps {
  children: ReactNode;
}

export const CustomNotificationProvider: React.FC<CustomNotificationProviderProps> = ({ children }) => {
  const [notification, setNotification] = useState<NotificationData & { visible: boolean }>({
    visible: false,
    title: '',
    message: '',
    type: 'info',
  });

  const showNotification = useCallback((data: NotificationData) => {
    setNotification({
      ...data,
      visible: true,
      duration: data.duration !== undefined ? data.duration : 5000,
    });
  }, []);

  const hideNotification = useCallback(() => {
    setNotification(prev => ({ ...prev, visible: false }));
  }, []);

  const showBlockedDateNotification = useCallback((
    gymName: string,
    date: string,
    reason: string,
    onViewDetails?: () => void
  ) => {
    showNotification({
      title: '🚫 Gymnasium Unavailable',
      message: `${gymName} will be unavailable on ${date}. ${reason}`,
      type: 'blocked_date',
      duration: 8000, // Longer duration for important notifications
      onPress: onViewDetails,
      actionText: 'Details',
    });
  }, [showNotification]);

  const showCancellationNotification = useCallback((
    status: 'submitted' | 'approved' | 'rejected',
    gymName: string,
    onViewDetails?: () => void
  ) => {
    const configs = {
      submitted: {
        title: 'Cancellation Request Submitted',
        message: `Your cancellation request for ${gymName} has been submitted.`,
        type: 'info' as const,
        icon: '📝',
      },
      approved: {
        title: 'Cancellation Approved ✅',
        message: `Your cancellation request for ${gymName} has been approved.`,
        type: 'success' as const,
        icon: '✅',
      },
      rejected: {
        title: 'Cancellation Rejected ❌',
        message: `Your cancellation request for ${gymName} has been rejected.`,
        type: 'error' as const,
        icon: '❌',
      },
    };

    const config = configs[status];

    showNotification({
      ...config,
      duration: 6000,
      onPress: onViewDetails,
      actionText: 'View',
    });
  }, [showNotification]);

  const showSuccess = useCallback((title: string, message: string) => {
    showNotification({
      title,
      message,
      type: 'success',
      duration: 4000,
    });
  }, [showNotification]);

  const showError = useCallback((title: string, message: string) => {
    showNotification({
      title,
      message,
      type: 'error',
      duration: 5000,
    });
  }, [showNotification]);

  const showWarning = useCallback((title: string, message: string) => {
    showNotification({
      title,
      message,
      type: 'warning',
      duration: 5000,
    });
  }, [showNotification]);

  const showInfo = useCallback((title: string, message: string) => {
    showNotification({
      title,
      message,
      type: 'info',
      duration: 4000,
    });
  }, [showNotification]);

  const contextValue: CustomNotificationContextType = {
    showNotification,
    showBlockedDateNotification,
    showCancellationNotification,
    showSuccess,
    showError,
    showWarning,
    showInfo,
    hideNotification,
  };

  return (
    <CustomNotificationContext.Provider value={contextValue}>
      {children}
      <CustomNotificationPopup
        visible={notification.visible}
        title={notification.title}
        message={notification.message}
        type={notification.type}
        icon={notification.icon}
        duration={notification.duration}
        onPress={notification.onPress}
        onDismiss={hideNotification}
        actionText={notification.actionText}
      />
    </CustomNotificationContext.Provider>
  );
};

export const useCustomNotification = (): CustomNotificationContextType => {
  const context = useContext(CustomNotificationContext);
  if (!context) {
    throw new Error('useCustomNotification must be used within a CustomNotificationProvider');
  }
  return context;
};











