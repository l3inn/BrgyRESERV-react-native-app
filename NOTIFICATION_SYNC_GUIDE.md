# Notification System Synchronization Guide

This guide explains how the React Native app's notification system is synchronized with the web app's notification system.

## 🎯 Synchronization Overview

The React Native notification system has been updated to be fully compatible with your web app's notification system. Both apps now share the same data structure, method names, and functionality.

## 📊 Data Structure Compatibility

### FirestoreNotification Interface
Both apps use the same notification data structure:

```typescript
interface FirestoreNotification {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: 'booking' | 'payment' | 'system' | 'warning' | 'info' | 'announcement' | 'reminder';
  isRead: boolean;
  isVisible: boolean;        // ✅ NEW: Matches web app
  createdAt: Date;
  updatedAt: Date;           // ✅ NEW: Matches web app
  data?: { [key: string]: any };
  priority: 'low' | 'medium' | 'high' | 'urgent';  // ✅ NEW: Added 'urgent'
  actionUrl?: string;        // ✅ NEW: Matches web app
}
```

## 🔄 Method Compatibility

### Core Methods (Both Apps)
| Method | Web App | React Native | Status |
|--------|---------|--------------|--------|
| `createNotification()` | ✅ | ✅ | ✅ Synced |
| `createBookingNotification()` | ✅ | ✅ | ✅ Synced |
| `createPaymentNotification()` | ✅ | ✅ | ✅ Synced |
| `createSystemNotification()` | ✅ | ✅ | ✅ Synced |
| `subscribeToNotifications()` | ✅ | ✅ | ✅ Synced |
| `subscribeToUnreadCount()` | ✅ | ✅ | ✅ Synced |
| `markAsRead()` | ✅ | ✅ | ✅ Synced |
| `markAllAsRead()` | ✅ | ✅ | ✅ Synced |
| `hideNotification()` | ✅ | ✅ | ✅ Synced |
| `updateUserData()` | ✅ | ✅ | ✅ Synced |
| `getNotificationSettings()` | ✅ | ✅ | ✅ Synced |
| `updateNotificationSettings()` | ✅ | ✅ | ✅ Synced |

### FCM Token Management
| Feature | Web App | React Native | Status |
|---------|---------|--------------|--------|
| Token Storage | User Document | User Document | ✅ Synced |
| Token Field | `fcmToken` | `fcmToken` | ✅ Synced |
| Platform Field | N/A | `platform` | ✅ Enhanced |
| Update Timestamp | `tokenUpdatedAt` | `tokenUpdatedAt` | ✅ Synced |

## 🚀 Usage Examples

### 1. Initialize Notifications
```typescript
// Both apps
const notificationService = NotificationService.getInstance();
await notificationService.initialize(userId);
notificationService.updateUserData(userId);
```

### 2. Create Booking Notification
```typescript
// Both apps - identical method signature
const notificationId = await notificationService.createBookingNotification(
  userId,
  'booking-123',
  'Ormoc City Gymnasium',
  'confirmed'  // 'created' | 'confirmed' | 'cancelled' | 'completed'
);
```

### 3. Create Payment Notification
```typescript
// Both apps - identical method signature
const notificationId = await notificationService.createPaymentNotification(
  userId,
  'payment-456',
  150,
  'paid'  // 'pending' | 'paid' | 'failed' | 'refunded'
);
```

### 4. Subscribe to Notifications
```typescript
// Both apps - identical method signature
const unsubscribe = notificationService.subscribeToNotifications(
  (notifications) => {
    // Handle real-time notification updates
    console.log('Notifications:', notifications);
  }
);
```

### 5. Mark as Read
```typescript
// Both apps - identical method signature
await notificationService.markAsRead(notificationId);
await notificationService.markAllAsRead();
```

## 🔧 Key Synchronization Features

### 1. Real-time Synchronization
- Both apps listen to the same Firestore collection
- Changes in one app immediately reflect in the other
- Unread counts sync across platforms

### 2. Data Consistency
- Same field names and types
- Same validation rules
- Same default values

### 3. Method Compatibility
- Identical method signatures
- Same return types
- Same error handling

### 4. FCM Integration
- Both apps store FCM tokens in user documents
- Same token management approach
- Cross-platform push notifications

## 📱 React Native Specific Features

### 1. Platform Detection
```typescript
// React Native only
await updateDoc(doc(db, COLLECTIONS.USERS, userId), {
  fcmToken: token,
  platform: Platform.OS,  // 'ios' | 'android'
  tokenUpdatedAt: serverTimestamp(),
});
```

### 2. Native Permissions
```typescript
// React Native only
const hasPermission = await messaging().requestPermission();
```

### 3. Background Message Handling
```typescript
// React Native only
messaging().setBackgroundMessageHandler(async remoteMessage => {
  // Handle background notifications
});
```

## 🌐 Web App Specific Features

### 1. Browser Notifications
```typescript
// Web app only
if (Notification.permission === 'granted') {
  new Notification(title, { body, icon });
}
```

### 2. VAPID Key
```typescript
// Web app only
const token = await getToken(messaging, {
  vapidKey: 'your-vapid-key'
});
```

## 🔄 Migration Guide

### For Existing React Native Code
If you have existing notification code in React Native, update it to use the new synchronized methods:

```typescript
// OLD (React Native specific)
const notification = notificationService.createBookingNotificationData(bookingData);
await notificationService.sendNotificationToUser(userId, notification);

// NEW (Web app compatible)
const notificationId = await notificationService.createBookingNotification(
  userId, bookingId, gymName, 'confirmed'
);
```

### For Web App Integration
The web app code remains unchanged. All existing methods continue to work.

## 🧪 Testing Synchronization

### 1. Create Test Notifications
```typescript
// Test in React Native
const notificationId = await notificationService.createSystemNotification(
  userId,
  'Test from Mobile',
  'This notification was created from the mobile app',
  'medium'
);
```

### 2. Verify in Web App
- Check that the notification appears in the web app
- Verify unread count updates
- Test mark as read functionality

### 3. Test Cross-Platform
- Create notification in web app
- Verify it appears in mobile app
- Test real-time updates

## 📋 Checklist for Full Synchronization

- [x] Data structure compatibility
- [x] Method signature compatibility
- [x] FCM token management
- [x] Real-time subscriptions
- [x] Notification types and priorities
- [x] Action URLs support
- [x] isVisible field support
- [x] updatedAt timestamp
- [x] Batch operations
- [x] Error handling consistency

## 🚨 Important Notes

1. **Backward Compatibility**: Legacy methods are still available but deprecated
2. **Performance**: Both apps use batch operations for better performance
3. **Error Handling**: Consistent error handling across platforms
4. **Testing**: Always test notifications on both platforms
5. **FCM Setup**: Ensure FCM is properly configured for both platforms

## 📞 Support

If you encounter any synchronization issues:

1. Check Firestore rules allow cross-platform access
2. Verify FCM configuration for both platforms
3. Ensure user authentication is consistent
4. Check network connectivity
5. Review console logs for errors

The notification system is now fully synchronized between your React Native app and web app! 🎉
