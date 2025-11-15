# Custom Notification Popup - Usage Guide

## Overview

A beautiful, animated custom popup notification component that appears at the top of the screen when notifications are received while the app is in the foreground.

### Features
- ✅ Smooth slide-down animation
- ✅ Auto-dismiss after customizable duration
- ✅ Different styles for different notification types
- ✅ Action button support
- ✅ Manual dismiss button
- ✅ Tap to view details
- ✅ Safe area support (notch-friendly)

## Setup

### 1. Component Already Integrated

The custom popup is already integrated into your app! It's been added to `App.tsx` with the `CustomNotificationProvider`.

### 2. Automatic Popup for Foreground Notifications

Add this hook to your main screens to automatically show popups for FCM notifications:

```typescript
// In HomeScreen.tsx or any main screen
import { useCustomPopupNotifications } from '../hooks/useCustomPopupNotifications';

const HomeScreen = () => {
  // This hook will automatically show custom popups for foreground notifications
  useCustomPopupNotifications();
  
  // ... rest of your component
};
```

## Usage Examples

### Example 1: Automatic Blocked Date Notifications

When an admin blocks a date, users with the app open will automatically see:

```
┌─────────────────────────────────────────┐
│ 🚫  Gymnasium Unavailable               │
│                                          │
│ Don Esteban Gymnasium will be           │
│ unavailable on Dec 25, 2024.            │
│ Emergency maintenance                   │
│                                          │
│                    [Details] [✕]         │
└─────────────────────────────────────────┘
```

**No code needed!** Just use the hook in your screen.

### Example 2: Manual Notification Trigger

```typescript
import { useCustomNotification } from '../contexts/CustomNotificationContext';

const MyComponent = () => {
  const { showSuccess, showError, showWarning, showInfo } = useCustomNotification();
  
  const handleSuccess = () => {
    showSuccess('Success!', 'Your booking has been confirmed.');
  };
  
  const handleError = () => {
    showError('Error!', 'Failed to process your request.');
  };
  
  const handleWarning = () => {
    showWarning('Warning!', 'Your session is about to expire.');
  };
  
  return (
    <View>
      <Button title="Show Success" onPress={handleSuccess} />
      <Button title="Show Error" onPress={handleError} />
      <Button title="Show Warning" onPress={handleWarning} />
    </View>
  );
};
```

### Example 3: Custom Notification with Action

```typescript
import { useCustomNotification } from '../contexts/CustomNotificationContext';
import { useNavigation } from '@react-navigation/native';

const BookingScreen = () => {
  const { showNotification } = useCustomNotification();
  const navigation = useNavigation();
  
  const handleBookingCreated = () => {
    showNotification({
      title: 'Booking Created!',
      message: 'Your booking has been submitted for approval.',
      type: 'success',
      icon: '🎉',
      duration: 6000,
      actionText: 'View',
      onPress: () => {
        // Navigate to booking details
        navigation.navigate('MyBookings');
      },
    });
  };
  
  return (
    <Button title="Create Booking" onPress={handleBookingCreated} />
  );
};
```

### Example 4: Blocked Date Notification (Manual)

```typescript
import { useCustomNotification } from '../contexts/CustomNotificationContext';

const GymDetailsScreen = () => {
  const { showBlockedDateNotification } = useCustomNotification();
  
  const notifyBlockedDate = () => {
    showBlockedDateNotification(
      'Don Esteban Gymnasium',
      'December 25, 2024',
      'Christmas Day - Facility closed',
      () => {
        // Handle view details action
        console.log('User wants to see more details');
      }
    );
  };
  
  return (
    <Button title="Show Blocked Date" onPress={notifyBlockedDate} />
  );
};
```

## Notification Types

### 1. Success (Green)
```typescript
showSuccess('Payment Successful', 'Your payment has been processed.');
```

### 2. Error (Red)
```typescript
showError('Booking Failed', 'Unable to create booking. Please try again.');
```

### 3. Warning (Orange)
```typescript
showWarning('Session Expiring', 'Your session will expire in 5 minutes.');
```

### 4. Info (Blue)
```typescript
showInfo('New Update', 'A new version of the app is available.');
```

### 5. Blocked Date (Red with 🚫)
```typescript
showBlockedDateNotification(
  'Gym Name',
  'Date',
  'Reason',
  () => { /* onPress callback */ }
);
```

## API Reference

### CustomNotificationContext

#### Methods:

**`showNotification(data: NotificationData)`**
Show a custom notification with full control.

```typescript
interface NotificationData {
  title: string;
  message: string;
  type?: 'success' | 'error' | 'warning' | 'info' | 'blocked_date';
  icon?: string;  // Emoji or icon
  duration?: number;  // Milliseconds (0 = no auto-dismiss)
  onPress?: () => void;  // Called when notification is tapped
  actionText?: string;  // Text for action button (default: 'View')
}
```

**`showBlockedDateNotification(gymName, date, reason, onViewDetails?)`**
Specialized method for blocked date notifications.

**`showCancellationNotification(status, gymName, onViewDetails?)`**
Specialized method for cancellation status notifications.
- `status`: 'submitted' | 'approved' | 'rejected'

**`showSuccess(title, message)`**
Quick method to show success notification.

**`showError(title, message)`**
Quick method to show error notification.

**`showWarning(title, message)`**
Quick method to show warning notification.

**`showInfo(title, message)`**
Quick method to show info notification.

**`hideNotification()`**
Manually dismiss the current notification.

### CustomNotificationPopup Component

Props:

```typescript
interface CustomNotificationPopupProps {
  visible: boolean;
  title: string;
  message: string;
  type?: 'success' | 'error' | 'warning' | 'info' | 'blocked_date';
  icon?: string;
  duration?: number;  // Auto-dismiss duration in ms
  onPress?: () => void;  // Tap handler
  onDismiss: () => void;  // Dismiss handler
  actionText?: string;  // Action button text
}
```

## Integration with Existing Notification System

### Flow Diagram:

```
Firebase Function sends FCM
         ↓
MyFirebaseMessagingService.kt (Android native)
         ↓
         ├─→ App in Background: System Tray Notification
         │
         └─→ App in Foreground:
                 ↓
         NotificationService.ts (React Native)
                 ↓
         onForegroundMessage callback
                 ↓
         useCustomPopupNotifications hook
                 ↓
         CustomNotificationContext
                 ↓
         CustomNotificationPopup component
                 ↓
         Beautiful animated popup! 🎉
```

### Disable Default Alert (Optional)

If you want ONLY the custom popup and not the Alert dialog, edit `NotificationService.ts`:

```typescript
// In handleForegroundMessage() method
// Comment out or remove the Alert.alert() calls

private handleForegroundMessage(remoteMessage: any): void {
  // ... existing code ...
  
  // Notify foreground message callbacks (for custom popup notifications)
  this.notifyForegroundMessageCallbacks({
    title,
    body,
    notificationType,
    data,
  });
  
  // REMOVED: Alert.alert() calls
  // Now only custom popup will show!
}
```

## Customization

### Change Colors

Edit `CustomNotificationPopup.tsx`:

```typescript
const getTypeConfig = () => {
  switch (type) {
    case 'success':
      return {
        backgroundColor: '#10B981',  // Change to your brand color
        icon: icon || '✅',
        borderColor: '#059669',
      };
    // ... other cases
  }
};
```

### Change Animation

```typescript
// Adjust spring animation parameters
Animated.spring(translateY, {
  toValue: 0,
  useNativeDriver: true,
  tension: 50,  // Higher = faster/bouncier
  friction: 8,  // Higher = less bouncy
})
```

### Change Duration

```typescript
// Default duration for all notifications
showNotification({
  title: 'Title',
  message: 'Message',
  duration: 8000,  // 8 seconds
});

// No auto-dismiss
showNotification({
  title: 'Important',
  message: 'Tap to dismiss',
  duration: 0,  // Won't auto-dismiss
});
```

### Add Custom Icons

```typescript
showNotification({
  title: 'New Message',
  message: 'You have a new message',
  type: 'info',
  icon: '💬',  // Use any emoji or icon
});
```

## Advanced Usage

### Sequential Notifications

Show multiple notifications one after another:

```typescript
const showSequentialNotifications = async () => {
  showSuccess('Step 1', 'First step completed');
  
  await new Promise(resolve => setTimeout(resolve, 5000));
  
  showSuccess('Step 2', 'Second step completed');
  
  await new Promise(resolve => setTimeout(resolve, 5000));
  
  showSuccess('Done!', 'All steps completed');
};
```

### Notification Queue (Custom Implementation)

If you need queuing, you can implement it:

```typescript
// Create a notification queue service
class NotificationQueue {
  private queue: NotificationData[] = [];
  private isShowing = false;
  
  add(notification: NotificationData) {
    this.queue.push(notification);
    if (!this.isShowing) {
      this.showNext();
    }
  }
  
  private showNext() {
    if (this.queue.length === 0) {
      this.isShowing = false;
      return;
    }
    
    this.isShowing = true;
    const notification = this.queue.shift()!;
    
    showNotification({
      ...notification,
      onDismiss: () => {
        setTimeout(() => this.showNext(), 500);
      },
    });
  }
}
```

## Testing

### Test All Notification Types

```typescript
const TestNotificationsScreen = () => {
  const {
    showSuccess,
    showError,
    showWarning,
    showInfo,
    showBlockedDateNotification,
  } = useCustomNotification();
  
  return (
    <ScrollView style={{ padding: 20 }}>
      <Button 
        title="Test Success" 
        onPress={() => showSuccess('Success!', 'Operation completed successfully.')}
      />
      
      <Button 
        title="Test Error" 
        onPress={() => showError('Error!', 'Something went wrong.')}
      />
      
      <Button 
        title="Test Warning" 
        onPress={() => showWarning('Warning!', 'Please review before continuing.')}
      />
      
      <Button 
        title="Test Info" 
        onPress={() => showInfo('Info', 'Here is some information.')}
      />
      
      <Button 
        title="Test Blocked Date" 
        onPress={() => showBlockedDateNotification(
          'Test Gymnasium',
          'December 25, 2024',
          'Testing blocked date notification'
        )}
      />
    </ScrollView>
  );
};
```

## Troubleshooting

### Popup Not Showing

**Check:**
1. Is `CustomNotificationProvider` in App.tsx?
2. Is `useCustomPopupNotifications()` called in your screen?
3. Check console for errors
4. Verify notification service is initialized

### Popup Shows Under Other Elements

The popup has `zIndex: 9999` and `elevation: 999`. If it's still hidden:

```typescript
// In CustomNotificationPopup.tsx
<Animated.View
  style={[
    styles.container,
    {
      zIndex: 99999,  // Increase this
      elevation: 9999,  // And this
    },
  ]}
>
```

### Animation Choppy

```typescript
// Enable native driver (already enabled)
// Make sure all animated properties support native driver:
// - transform
// - opacity
// DON'T use with:
// - width, height (not supported on native driver)
```

## Best Practices

1. **Use appropriate notification types** - Match the type to the message severity
2. **Keep messages concise** - Max 2 lines of text
3. **Provide actions when relevant** - Add "View" or "Undo" buttons
4. **Don't spam** - Avoid showing too many notifications at once
5. **Test on different devices** - Check safe area handling on notched devices
6. **Consider user attention** - Critical notifications should have longer duration

## Summary

✅ **Custom popup notifications are now integrated!**

- Automatic popups for foreground FCM notifications
- Beautiful animated UI
- Multiple notification types
- Easy to use context API
- Safe area support
- Fully customizable

Just add `useCustomPopupNotifications()` to your screens and you're done!

---

**Last Updated**: November 2024  
**Version**: 1.0  
**Compatibility**: React Native 0.71+, Android API 26+











