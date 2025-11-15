# Notification System Implementation

This document provides a comprehensive guide to the notification system implemented in the BrgyRESRV Mobile App using Firebase Cloud Messaging (FCM).

## Overview

The notification system provides:
- Push notifications for booking updates, payments, announcements, and reminders
- In-app notification banners
- User-configurable notification preferences
- FCM token management
- Topic-based subscriptions

## Architecture

### Core Components

1. **NotificationService** (`src/services/NotificationService.ts`)
   - Singleton service managing FCM integration
   - Handles token generation and management
   - Processes foreground, background, and quit state messages
   - Provides notification creation methods

2. **useNotifications Hook** (`src/hooks/useNotifications.ts`)
   - React hook for easy notification management
   - Provides initialization and utility functions
   - Manages notification state

3. **NotificationContext** (`src/contexts/NotificationContext.tsx`)
   - Global notification state management
   - Provides notification display methods
   - Manages notification banners

4. **NotificationBanner** (`src/components/NotificationBanner.tsx`)
   - Animated notification display component
   - Supports different notification types
   - Auto-dismiss functionality

5. **NotificationSettingsScreen** (`src/screens/settings/NotificationSettingsScreen.tsx`)
   - User interface for notification preferences
   - Topic subscription management
   - Device settings integration

## Setup Instructions

### 1. Dependencies

The following packages are required and have been installed:

```bash
npm install @react-native-firebase/app @react-native-firebase/messaging @react-native-firebase/analytics react-native-push-notification
```

### 2. Android Configuration

#### AndroidManifest.xml
- Added notification permissions
- Configured FCM services
- Added wake lock and vibrate permissions

#### google-services.json
- Firebase configuration file is already present
- Contains FCM configuration

### 3. iOS Configuration

#### GoogleService-Info.plist
- Created with Firebase project configuration
- Contains iOS-specific FCM settings

#### Info.plist
- Added notification usage description
- Configured notification permissions

#### Podfile
- Added Firebase dependencies
- Configured native modules

### 4. App Integration

The notification system is integrated into the main App.tsx:

```tsx
<NotificationProvider>
  <AppNavigator />
</NotificationProvider>
```

## Usage

### Basic Usage

```tsx
import { useNotificationContext } from '../contexts/NotificationContext';

const MyComponent = () => {
  const { showSuccess, showError, showInfo, showWarning } = useNotificationContext();

  const handleSuccess = () => {
    showSuccess('Success!', 'Your booking has been confirmed.');
  };

  const handleError = () => {
    showError('Error', 'Something went wrong. Please try again.');
  };

  return (
    // Your component JSX
  );
};
```

### Advanced Usage

```tsx
import { useNotifications } from '../hooks/useNotifications';

const MyComponent = () => {
  const {
    isInitialized,
    fcmToken,
    saveTokenToDatabase,
    subscribeToTopic,
    createBookingNotification,
  } = useNotifications();

  useEffect(() => {
    if (user && fcmToken) {
      saveTokenToDatabase(user.uid);
      subscribeToTopic(`user_${user.uid}_bookings`);
    }
  }, [user, fcmToken]);

  const sendBookingNotification = () => {
    const notification = createBookingNotification({
      bookingId: 'booking-123',
      gymName: 'Ormoc City Gymnasium',
      date: '2024-01-15',
      time: '10:00 AM',
    });
    // Send via your backend or display locally
  };
};
```

## Notification Types

### 1. Booking Notifications
- Booking confirmations
- Booking cancellations
- Booking updates
- Booking reminders

### 2. Payment Notifications
- Payment success
- Payment failures
- Payment processing updates

### 3. Announcement Notifications
- Barangay announcements
- System updates
- Important notices

### 4. Reminder Notifications
- Upcoming booking reminders
- Event reminders
- Maintenance notifications

## FCM Token Management

### Token Generation
- Automatically generated on app initialization
- Refreshed when needed
- Stored in Firebase Firestore

### Token Storage
```typescript
interface FCMToken {
  token: string;
  userId: string;
  platform: 'ios' | 'android';
  createdAt: Date;
  lastUsed: Date;
}
```

### Topic Subscriptions
- User-specific topics: `user_{userId}_{type}`
- Barangay-specific topics: `barangay_{barangayId}_{type}`
- Global topics: `global_{type}`

## Testing

### Test Component
Use the `NotificationTest` component to test different notification types:

```tsx
import NotificationTest from '../components/NotificationTest';

// Add to your test screen
<NotificationTest />
```

### Manual Testing
1. Use the notification settings screen to test preferences
2. Send test notifications using the test component
3. Verify FCM token generation
4. Test topic subscriptions

## Backend Integration

### Sending Notifications
To send notifications from your backend, use the FCM Admin SDK:

```javascript
// Node.js example
const admin = require('firebase-admin');

const message = {
  notification: {
    title: 'Booking Confirmed',
    body: 'Your booking has been confirmed.',
  },
  data: {
    type: 'booking',
    bookingId: 'booking-123',
  },
  token: 'user-fcm-token',
  // or use topic: 'user_123_bookings'
};

admin.messaging().send(message);
```

### Notification Payload Structure
```json
{
  "notification": {
    "title": "Notification Title",
    "body": "Notification message"
  },
  "data": {
    "type": "booking|payment|announcement|reminder",
    "bookingId": "optional-booking-id",
    "paymentId": "optional-payment-id",
    "barangayId": "optional-barangay-id"
  }
}
```

## Troubleshooting

### Common Issues

1. **Notifications not received**
   - Check device notification permissions
   - Verify FCM token is generated
   - Ensure stable internet connection
   - Check Firebase project configuration

2. **FCM token not generated**
   - Verify google-services.json is correct
   - Check Firebase project settings
   - Ensure proper initialization

3. **iOS notifications not working**
   - Verify GoogleService-Info.plist
   - Check iOS notification permissions
   - Ensure proper provisioning profile

4. **Android notifications not working**
   - Check AndroidManifest.xml configuration
   - Verify google-services.json
   - Check device notification settings

### Debug Information

Enable debug mode to see FCM token and initialization status:

```tsx
// In development mode, FCM token is displayed in notification settings
console.log('FCM Token:', fcmToken);
console.log('Notifications Enabled:', areNotificationsEnabled);
```

## Security Considerations

1. **Token Security**
   - FCM tokens are stored securely in Firestore
   - Tokens are associated with authenticated users
   - Regular token refresh is handled automatically

2. **Topic Security**
   - User-specific topics prevent cross-user notifications
   - Barangay-specific topics ensure proper access control
   - Admin-only topics for system notifications

3. **Data Privacy**
   - Notification data is minimal and necessary
   - No sensitive information in notification payloads
   - User consent for notification types

## Performance Optimization

1. **Lazy Loading**
   - Notification service initializes only when needed
   - Components load notification features on demand

2. **Efficient Updates**
   - Batch notification updates
   - Debounced topic subscriptions
   - Optimized re-renders

3. **Memory Management**
   - Proper cleanup of event listeners
   - Efficient state management
   - Minimal memory footprint

## Future Enhancements

1. **Rich Notifications**
   - Image attachments
   - Action buttons
   - Custom notification layouts

2. **Scheduled Notifications**
   - Local scheduled notifications
   - Server-side scheduling
   - Timezone-aware scheduling

3. **Analytics Integration**
   - Notification open rates
   - User engagement metrics
   - A/B testing for notifications

4. **Advanced Features**
   - Notification history
   - Notification search
   - Bulk notification management

## Support

For issues or questions regarding the notification system:

1. Check the troubleshooting section
2. Review Firebase documentation
3. Check React Native Firebase documentation
4. Contact the development team

## Dependencies

- @react-native-firebase/app: ^18.x.x
- @react-native-firebase/messaging: ^18.x.x
- @react-native-firebase/analytics: ^18.x.x
- react-native-push-notification: ^8.x.x
- react-native-vector-icons: ^10.x.x

## License

This notification system is part of the BrgyRESRV Mobile App and follows the same licensing terms.
