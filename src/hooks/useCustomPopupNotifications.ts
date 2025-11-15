import { useEffect, useRef } from 'react';
import { useCustomNotification } from '../contexts/CustomNotificationContext';
import NotificationService from '../services/NotificationService';
import { useAuth } from '../context/AuthContext';

/**
 * Hook to automatically show custom popup notifications for foreground FCM messages and Firestore notifications
 * 
 * This hook listens to:
 * 1. Foreground FCM messages (push notifications)
 * 2. Firestore notifications (created by services like BookingCancellationNotificationService)
 * 
 * And displays them using the custom popup instead of Alert dialogs.
 * 
 * Usage:
 * 1. Import in your root component or any screen where you want popups
 * 2. Call the hook: useCustomPopupNotifications()
 * 3. Notifications will automatically appear when received in foreground
 */
export const useCustomPopupNotifications = () => {
  const {
    showBlockedDateNotification,
    showCancellationNotification,
    showNotification,
  } = useCustomNotification();
  const { currentUser } = useAuth();
  const processedNotificationIds = useRef<Set<string>>(new Set());

  // Helper function to handle notification display
  const handleNotification = (notificationType: string | undefined, data: any, title?: string, message?: string) => {
    console.log('🔔 Custom popup showing for:', notificationType);

    // Handle different notification types with custom popups
    switch (notificationType) {
      case 'date_blocked':
        // Show custom popup for blocked dates
        const gymName = data?.gymName || 'Gymnasium';
        const formattedDate = data?.formattedDate || data?.blockedDate || data?.date || 'a date';
        const reason = data?.reason || 'No reason provided';

        showBlockedDateNotification(
          gymName,
          formattedDate,
          reason,
          () => {
            // Handle "View Details" action
            console.log('📍 User tapped blocked date notification');
            // You can navigate to gym details or show more info here
          }
        );
        break;

      case 'booking_cancelled':
        // Handle booking cancelled due to blocked date
        const cancelledGymName = data?.gymName || 'Gymnasium';
        const cancelledDate = data?.blockedDate || data?.date || 'a date';
        const cancelledReason = data?.reason || 'No reason provided';

        showBlockedDateNotification(
          cancelledGymName,
          cancelledDate,
          cancelledReason,
          () => {
            console.log('📍 User tapped booking cancellation notification');
          }
        );
        break;

      case 'cancellation_request_approved':
        showCancellationNotification(
          'approved',
          data?.gymName || 'Gymnasium',
          () => {
            console.log('📍 User tapped cancellation approved notification');
            // Navigate to booking details
          }
        );
        break;

      case 'cancellation_request_rejected':
        showCancellationNotification(
          'rejected',
          data?.gymName || 'Gymnasium',
          () => {
            console.log('📍 User tapped cancellation rejected notification');
            // Navigate to booking details
          }
        );
        break;

      case 'cancellation_request_submitted':
        showCancellationNotification(
          'submitted',
          data?.gymName || 'Gymnasium',
          () => {
            console.log('📍 User tapped cancellation submitted notification');
            // Navigate to cancellation status
          }
        );
        break;

      default:
        // Show generic notification for other types
        if (title && message) {
          showNotification({
            title,
            message,
            type: 'info',
            duration: 5000,
          });
        }
        break;
    }
  };

  useEffect(() => {
    const notificationService = NotificationService.getInstance();

    // Subscribe to foreground FCM messages
    const unsubscribeFCM = notificationService.onForegroundMessage((message) => {
      const { title, body, notificationType, data } = message;
      handleNotification(notificationType, data, title, body);
    });

    // Subscribe to Firestore notifications (for notifications created by services)
    let unsubscribeFirestore: (() => void) | null = null;
    if (currentUser?.uid) {
      unsubscribeFirestore = notificationService.subscribeToNotifications((notifications) => {
        // Process only new, unread notifications
        notifications.forEach((notification) => {
          // Skip if already processed
          if (processedNotificationIds.current.has(notification.id)) {
            return;
          }

          // Only show popup for unread, visible notifications
          if (!notification.isRead && notification.isVisible) {
            // Check if notification has notificationType in data
            const notificationType = notification.data?.notificationType;
            
            // Only process notifications with specific types that need popups
            if (notificationType === 'date_blocked' || notificationType === 'booking_cancelled') {
              processedNotificationIds.current.add(notification.id);
              
              // Format the date if it's a blocked date notification
              let formattedDate = notification.data?.blockedDate || notification.data?.date;
              if (formattedDate) {
                try {
                  const date = new Date(formattedDate);
                  formattedDate = date.toLocaleDateString('en-US', {
                    weekday: 'long',
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric'
                  });
                } catch (e) {
                  // Keep original format if parsing fails
                }
              }

              handleNotification(
                notificationType,
                {
                  ...notification.data,
                  formattedDate: formattedDate || notification.data?.formattedDate,
                },
                notification.title,
                notification.message
              );
            }
          }
        });
      });
    }

    // Cleanup on unmount
    return () => {
      unsubscribeFCM();
      if (unsubscribeFirestore) {
        unsubscribeFirestore();
      }
      // Clear processed IDs when component unmounts
      processedNotificationIds.current.clear();
    };
  }, [showBlockedDateNotification, showCancellationNotification, showNotification, currentUser?.uid]);
};











