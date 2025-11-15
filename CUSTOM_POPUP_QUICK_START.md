# Custom Notification Popup - Quick Start

## ✅ Already Set Up!

The custom notification popup system is already integrated into your app. Here's what you need to know:

## 🎯 How to Use (2 Steps)

### Step 1: Add Hook to Your Screen

In any screen where you want popups to appear, add this hook:

```typescript
import { useCustomPopupNotifications } from '../../hooks/useCustomPopupNotifications';

const YourScreen = () => {
  // Add this line at the top of your component
  useCustomPopupNotifications();
  
  // ... rest of your component
};
```

**Already Added To:**
- ✅ `HomeScreen.tsx`

**Recommended to Add To:**
- `ExploreScreen.tsx`
- `MyBookingsScreen.tsx`
- `NotificationScreen.tsx`
- Any screen where users spend time

### Step 2: That's It!

Notifications will now automatically show as beautiful popups when:
- Admin blocks a date (you'll see: 🚫 Gymnasium Unavailable)
- Cancellation requests are approved/rejected
- Any other notification is received while app is in foreground

## 📱 What It Looks Like

```
┌────────────────────────────────────────────┐
│ 🚫  Gymnasium Unavailable                  │
│                                             │
│ Don Esteban Gymnasium will be              │
│ unavailable on December 25, 2024.          │
│ Emergency maintenance                       │
│                                             │
│                    [Details] [✕]            │
└────────────────────────────────────────────┘
```

- Slides down from top with smooth animation
- Auto-dismisses after 5-8 seconds
- Can tap "Details" to view more info
- Can tap "✕" to manually dismiss
- Different colors for different types (red=error, green=success, etc.)

## 🎨 Notification Types

The popup automatically shows correct style based on notification type:

| Type | Color | Icon | Use Case |
|------|-------|------|----------|
| Blocked Date | Red | 🚫 | When admin blocks a date |
| Success | Green | ✅ | Booking confirmed, payment successful |
| Error | Red | ❌ | Booking failed, payment failed |
| Warning | Orange | ⚠️ | Session expiring, important notice |
| Info | Blue | ℹ️ | General information |

## 🧪 Test It

### Test 1: Block a Date
1. Open mobile app (make sure you added the hook to HomeScreen)
2. Keep app in foreground
3. From web admin panel: Block a date for any gym
4. **Result**: Beautiful popup appears at top of screen!

### Test 2: Manual Test
Add this to any button in your app:

```typescript
import { useCustomNotification } from '../../contexts/CustomNotificationContext';

const TestButton = () => {
  const { showBlockedDateNotification } = useCustomNotification();
  
  return (
    <Button 
      title="Test Popup"
      onPress={() => {
        showBlockedDateNotification(
          'Test Gymnasium',
          'December 25, 2024',
          'Testing custom popup',
          () => console.log('User tapped Details!')
        );
      }}
    />
  );
};
```

## 💡 Usage Examples

### Show Success Message
```typescript
import { useCustomNotification } from '../../contexts/CustomNotificationContext';

const { showSuccess } = useCustomNotification();

// Somewhere in your code:
showSuccess('Booking Confirmed!', 'Your booking has been approved.');
```

### Show Error Message
```typescript
const { showError } = useCustomNotification();

showError('Booking Failed', 'Unable to create booking. Please try again.');
```

### Show Custom Notification with Action
```typescript
const { showNotification } = useCustomNotification();

showNotification({
  title: 'Payment Pending',
  message: 'Complete your payment within 24 hours.',
  type: 'warning',
  duration: 8000,
  actionText: 'Pay Now',
  onPress: () => {
    navigation.navigate('Payment');
  },
});
```

## 🔧 Customization

### Change Colors
Edit `src/components/CustomNotificationPopup.tsx`:

```typescript
case 'blocked_date':
  return {
    backgroundColor: '#EF4444',  // Change to your brand color
    icon: icon || '🚫',
    borderColor: '#DC2626',
  };
```

### Change Duration
```typescript
// Default is 5-8 seconds depending on type
// Change in CustomNotificationContext.tsx:

showBlockedDateNotification(gymName, date, reason, onViewDetails) {
  showNotification({
    // ...
    duration: 10000,  // 10 seconds instead
  });
}
```

### Disable Auto-Dismiss
```typescript
showNotification({
  title: 'Important',
  message: 'This will stay until manually dismissed',
  duration: 0,  // Won't auto-dismiss
});
```

## 🎛️ Advanced Features

### Add to More Screens
Just add the hook to any screen:

```typescript
// In ExploreScreen.tsx
import { useCustomPopupNotifications } from '../../hooks/useCustomPopupNotifications';

const ExploreScreen = () => {
  useCustomPopupNotifications();  // Add this line
  // ... rest of component
};
```

### Custom Actions
```typescript
showNotification({
  title: 'New Message',
  message: 'You have a new message from admin',
  type: 'info',
  actionText: 'Read',  // Custom button text
  onPress: () => {
    // Custom action when tapped
    navigation.navigate('Messages');
  },
});
```

### Manual Dismiss
```typescript
const { hideNotification } = useCustomNotification();

// Somewhere in your code:
hideNotification();  // Immediately dismisses current popup
```

## ❓ FAQs

**Q: Will this replace the Alert dialog?**  
A: Currently both show (popup + alert). You can disable the alert in `NotificationService.ts` if you want only the popup.

**Q: Does it work when app is in background?**  
A: No, custom popups only show when app is in foreground. Background notifications still go to Android system tray (which is correct behavior).

**Q: Can I queue multiple notifications?**  
A: Not by default, but you can implement a queue system. See the full guide for details.

**Q: Will it work on iOS?**  
A: Yes! The component uses cross-platform code and should work on iOS.

**Q: Do I need to add the hook to every screen?**  
A: Only add it to screens where users spend time. Main screens like Home, Explore, MyBookings are good choices.

## 📚 Full Documentation

For complete documentation, see:
- `CUSTOM_NOTIFICATION_POPUP_GUIDE.md` - Full API reference and examples
- `src/components/CustomNotificationPopup.tsx` - Component implementation
- `src/contexts/CustomNotificationContext.tsx` - Context API
- `src/hooks/useCustomPopupNotifications.ts` - Foreground notification handler

## 🎉 That's It!

Your custom notification popup is ready to use. Just add `useCustomPopupNotifications()` to your screens and enjoy beautiful notifications!

---

**Quick Reference:**

```typescript
// Import
import { useCustomPopupNotifications } from '../../hooks/useCustomPopupNotifications';
import { useCustomNotification } from '../../contexts/CustomNotificationContext';

// Use hook (automatic popups)
useCustomPopupNotifications();

// Manual popups
const { showSuccess, showError, showWarning, showInfo } = useCustomNotification();

// Show popup
showSuccess('Title', 'Message');
```











