# Blocked Date Notifications - Complete Setup Guide

This guide explains how the blocked date notification system works and how to test it.

## System Architecture

### 1. **Admin Panel (React Web App)**
When a barangay staff member blocks a date:
```
Admin UI → BarangayCalendar.tsx → barangayService.addBlockedDate() 
→ Firestore: gyms/{gymId}/blockedDates/{blockedDateId}
```

### 2. **Firebase Cloud Function**
Automatically triggered when a blocked date is created:
```
Firestore Trigger: onBlockedDateCreated
→ Reads gym data
→ Finds ALL personal users
→ Sends FCM notifications to all users with tokens
→ Creates Firestore notifications for all users (in-app)
```

### 3. **Mobile App (React Native)**
Receives and displays notifications in three states:

#### **App States:**
- **Foreground**: Alert dialog shown immediately
- **Background**: Android system notification tray
- **Closed**: Android system notification tray

#### **Notification Flow:**
```
FCM → MyFirebaseMessagingService.kt (Native Android)
      → System Tray Notification
      
FCM → NotificationService.ts (React Native, foreground only)
      → Alert Dialog
      
Firestore → Real-time listener
           → In-app notification list
```

## File Structure

### Mobile App Files
```
BrgyRESERVMobile/
├── android/app/src/main/java/com/brgyreservmobile/
│   └── MyFirebaseMessagingService.kt     # Handles background/closed notifications
├── functions/src/
│   ├── blockedDateNotifications.ts       # Notification logic
│   └── index.ts                          # Firebase function triggers
└── src/
    ├── services/
    │   ├── NotificationService.ts        # FCM & Firestore notifications
    │   ├── BlockedDateNotificationService.ts  # Blocked date specific logic
    │   └── FirebaseService.ts            # Firebase operations
    └── contexts/
        └── NotificationContext.tsx       # React context for notifications
```

## How It Works

### Step 1: Admin Blocks a Date
1. Admin goes to **Barangay Calendar** in the web app
2. Clicks on a date and selects **"Block Date"**
3. Enters reason and confirms
4. System saves to Firestore: `gyms/{gymId}/blockedDates/{id}`

### Step 2: Firebase Function Triggers
The `onBlockedDateCreated` function automatically:
1. Gets gym information (name, barangay)
2. Queries ALL users with `role === 'personal'`
3. For each user:
   - Creates Firestore notification (for in-app list)
   - Sends FCM push notification (if user has FCM token)
4. Logs all operations

### Step 3: Mobile App Receives Notification

#### **If App is in Foreground:**
1. `NotificationService.ts` receives FCM message
2. `handleForegroundMessage()` shows Alert dialog
3. User can tap "View Details" or "OK"

#### **If App is in Background/Closed:**
1. `MyFirebaseMessagingService.kt` receives FCM message
2. Creates Android notification in system tray
3. User taps notification → App opens → `handleNotificationOpened()` called

#### **In-App Notification List:**
1. Firestore listener in `NotificationScreen` updates real-time
2. Shows notification with 🚫 icon for blocked dates
3. User can tap to view details
4. Marks as read when tapped

## Testing the System

### Prerequisites
1. Ensure Firebase Functions are deployed:
   ```bash
   cd BrgyRESERVMobile/functions
   npm run build
   firebase deploy --only functions
   ```

2. Verify FCM token is saved for test user:
   - Open Firestore console
   - Go to `users/{userId}`
   - Check that `fcmToken` field exists

### Test Procedure

#### **Test 1: App in Foreground**
1. Open mobile app and log in as a personal user
2. Keep app in foreground (visible on screen)
3. From web app, block a date for any gymnasium
4. **Expected**: Alert dialog appears immediately on mobile
5. **Verify**: Check React Native logs for "📱 Foreground notification received"

#### **Test 2: App in Background**
1. Open mobile app and log in
2. Press home button (app goes to background)
3. From web app, block a date
4. **Expected**: Notification appears in Android notification tray
5. **Verify**: Pull down notification tray and see notification
6. Tap notification → App opens and shows details

#### **Test 3: App Closed**
1. Completely close the mobile app (swipe away from recent apps)
2. From web app, block a date
3. **Expected**: Notification appears in system tray
4. **Verify**: Notification shows even when app is closed
5. Tap notification → App launches and handles it

#### **Test 4: In-App Notification List**
1. Block a date from web app
2. Open mobile app → Go to Notifications screen
3. **Expected**: New notification appears in the list
4. **Verify**: 
   - Shows correct gym name, date, and reason
   - Has unread indicator (if not opened yet)
   - Tapping it marks as read and shows details

### Debugging

#### Check Firebase Function Logs
```bash
cd BrgyRESERVMobile/functions
firebase functions:log --only onBlockedDateCreated
```

Look for:
- ✅ "Blocked date notifications sent successfully"
- ❌ Any error messages

#### Check FCM Token
In React Native debugger console:
```javascript
// Should see on app launch:
"📱 Initializing NotificationService..."
"FCM Token: [long token string]"
"💾 Saving FCM token for user: [userId]"
"✅ FCM token saved successfully"
```

#### Check Android Logs
```bash
# Filter for FCM service logs
adb logcat | grep FCMService
```

Look for:
- "📬 FCM Message received!"
- "📦 Data payload received:"
- "🔔 Creating notification..."
- "✅ Notification.notify() called successfully!"

#### Check Firestore
1. Open Firebase Console → Firestore
2. Go to `notifications` collection
3. Verify notifications are created with:
   - `userId`: correct user ID
   - `type`: "warning"
   - `data.notificationType`: "date_blocked"
   - `isRead`: false
   - `isVisible`: true

## Notification Payload

### Firebase Function Sends:
```javascript
{
  token: "[user's FCM token]",
  data: {
    title: "🚫 Gymnasium Unavailable",
    body: "[Gym Name] will be unavailable on [Date]. Reason: [Reason]",
    type: "date_blocked",
    notificationType: "date_blocked",
    gymId: "[gym ID]",
    gymName: "[gym name]",
    barangay: "[barangay name]",
    date: "2024-12-25",
    formattedDate: "Wednesday, December 25, 2024",
    reason: "[reason]",
    blockedBy: "[admin name]",
    action: "view_gym_details"
  },
  android: {
    priority: "high"
  }
}
```

### Android Receives:
The native `MyFirebaseMessagingService.kt`:
1. Extracts `title` and `body` from data payload
2. Creates notification channel (if needed)
3. Displays notification with system icon
4. Notification can be tapped to open app

### React Native Receives (Foreground):
The `NotificationService.ts`:
1. Receives message via `messaging().onMessage()`
2. Shows Alert dialog with title and body
3. Provides "View Details" and "OK" buttons

## Common Issues & Solutions

### Issue: Notifications not appearing
**Solutions:**
1. Check FCM token is saved: `users/{userId}/fcmToken`
2. Verify Firebase Functions are deployed
3. Check Android notification permissions are granted
4. Ensure notification channel is not blocked in Android settings

### Issue: Notifications appear but don't open app
**Solution:**
- Check `MyFirebaseMessagingService.kt` has correct intent configuration
- Verify MainActivity can handle notification data

### Issue: In-app notifications don't show
**Solutions:**
1. Check Firestore security rules allow user to read notifications
2. Verify `userId` field matches logged-in user
3. Check `isVisible` is set to `true`

### Issue: Duplicate notifications
**Cause:** Both Firebase Function and web app are creating notifications
**Solution:** This is intentional - Firebase Function is primary, web app is backup

## Security Rules

Ensure Firestore has proper security rules:

```javascript
// Allow users to read their own notifications
match /notifications/{notificationId} {
  allow read: if request.auth != null && 
              resource.data.userId == request.auth.uid;
  allow create: if request.auth != null;
}

// Allow reading blocked dates
match /gyms/{gymId}/blockedDates/{dateId} {
  allow read: if request.auth != null;
  allow create, update, delete: if request.auth != null && 
                                  get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role in ['barangay_admin', 'barangay_staff'];
}
```

## Monitoring

### Key Metrics to Monitor:
1. **FCM Token Coverage**: % of users with valid FCM tokens
2. **Notification Delivery Rate**: % of sent vs. received
3. **Notification Open Rate**: % of notifications tapped
4. **Firebase Function Success Rate**: Check function logs

### Dashboard Queries (Firestore):
```javascript
// Count unread notifications
db.collection('notifications')
  .where('isRead', '==', false)
  .where('type', '==', 'warning')
  .count()

// Recent blocked date notifications
db.collection('notifications')
  .where('data.notificationType', '==', 'date_blocked')
  .orderBy('createdAt', 'desc')
  .limit(10)
```

## Maintenance

### Regular Tasks:
1. **Weekly**: Check Firebase Function logs for errors
2. **Monthly**: Review notification delivery rates
3. **Quarterly**: Clean up old notifications (>90 days)

### Updates:
When updating notification logic:
1. Update Firebase Function
2. Deploy: `firebase deploy --only functions`
3. Test with different app states
4. Update mobile app if payload changes
5. Release new app version

## Support

If you encounter issues:
1. Check Firebase Console → Functions → Logs
2. Check React Native debugger console
3. Run `adb logcat` for Android native logs
4. Verify Firestore data integrity
5. Test with multiple devices/users

---

**Last Updated**: November 2024
**System Version**: 1.0
**Firebase Functions**: Deployed and active
**Compatibility**: Android API 26+, React Native 0.71+











