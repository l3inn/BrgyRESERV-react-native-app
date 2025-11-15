# Testing Blocked Date Notifications - Step by Step

## Quick Test Guide

### Pre-Test Checklist
- [ ] Firebase Functions deployed: `cd functions && firebase deploy --only functions`
- [ ] Mobile app built and installed on Android device/emulator
- [ ] Test user logged in with role = 'personal'
- [ ] Web admin panel accessible and logged in as barangay staff
- [ ] Android device notifications enabled for the app

### Test 1: Verify FCM Token (Critical)

**On Mobile App:**
1. Open app and log in
2. Check React Native debugger console for:
   ```
   📱 Initializing NotificationService...
   FCM Token: [should see a long token]
   💾 Saving FCM token for user: [userId]
   ✅ FCM token saved successfully
   🔍 FCM Token in Firestore: EXISTS ✅
   ```

**In Firebase Console:**
1. Go to Firestore Database
2. Navigate to `users` collection
3. Find your test user document
4. Verify `fcmToken` field exists and has a value
5. Note the `fcmToken` value for later verification

**If FCM Token is Missing:**
```bash
# Force refresh the token (add this to your test)
const mainNotificationService = NotificationService.getInstance();
await mainNotificationService.forceRefreshToken(userId);
```

---

### Test 2: Block a Date from Admin Panel

**On Web Admin Panel:**
1. Navigate to **Barangay Calendar**
2. Click on any future date
3. Click **"Block Date"** button
4. Enter reason: "Testing blocked date notifications"
5. Click **"Confirm Block"**
6. Watch console logs for confirmation

**Expected Console Output:**
```
📅 Blocking date: { date: "2024-12-25", reason: "...", gymId: "...", ... }
✅ Date blocked successfully with ID: [blockedDateId]
📤 Cloud Function will notify all affected users automatically
```

---

### Test 3: Verify Firebase Function Execution

**Check Firebase Function Logs:**
```bash
cd BrgyRESERVMobile/functions
firebase functions:log --only onBlockedDateCreated --limit 50
```

**Look for these log messages:**
```
📅 New blocked date created: [blockedDateId] for gym: [gymId]
📅 Sending blocked date notifications for [Gym Name] on [Date]
Found [N] personal users to notify globally
📱 User [userId] - FCM Token: Present ✅
📤 Attempting to send FCM to user [userId]...
✅ FCM SUCCESS - User [userId], Message ID: [messageId]
✅ Firestore notification created for user: [userId]
📤 Sent [N] notifications for blocked date
✅ Blocked date notifications sent successfully
```

**If you see errors:**
- `❌ FCM ERROR` - Check FCM token validity
- `User not found` - Verify user exists in Firestore
- `messaging/registration-token-not-registered` - Token is invalid, will be removed

---

### Test 4: Mobile App Receives Notification (Foreground)

**Setup:**
1. Keep mobile app open and in foreground
2. Have React Native debugger console visible

**Execute Test:**
1. From admin panel, block a date
2. Wait 2-5 seconds

**Expected Result:**
- Alert dialog appears on screen with:
  - Title: "🚫 Gymnasium Unavailable"
  - Body: "[Gym Name] will be unavailable on [Date]. Reason: [Reason]"
  - Buttons: "View Details" and "OK"

**Console Output:**
```
📱 Foreground notification received:
   Title: 🚫 Gymnasium Unavailable
   Body: [Gym Name] will be unavailable...
   Type: date_blocked
   Full data: { gymId: ..., gymName: ..., date: ..., ... }
```

**User Actions:**
- Tap "View Details" → Shows detailed alert with gym name, date, reason
- Tap "OK" → Dismisses alert

---

### Test 5: Mobile App Receives Notification (Background)

**Setup:**
1. Open mobile app and log in
2. Press Home button (app goes to background)
3. Wait a moment for app to settle

**Execute Test:**
1. From admin panel, block a date
2. Wait 2-5 seconds
3. Pull down Android notification tray

**Expected Result:**
- Notification appears in system tray:
  - Icon: System notification icon
  - Title: "🚫 Gymnasium Unavailable"
  - Body: "[Gym Name] will be unavailable on [Date]. Reason: [Reason]"
  - Time: Just now

**Verify Android Logs:**
```bash
adb logcat | grep FCMService
```

Look for:
```
📬 FCM Message received!
📦 Data payload received:
   title: 🚫 Gymnasium Unavailable
   body: [message]
   type: date_blocked
🔔 Creating notification...
📤 Attempting to show notification with ID: [id]
✅ Notification.notify() called successfully!
```

**User Actions:**
- Tap notification → App comes to foreground → Detailed alert shows

---

### Test 6: Mobile App Receives Notification (App Closed)

**Setup:**
1. Completely close the mobile app
   - Swipe away from recent apps
   - Or force stop from Android settings
2. Verify app is not running: `adb shell pidof com.brgyreservmobile`
   - Should return nothing

**Execute Test:**
1. From admin panel, block a date
2. Wait 5-10 seconds (Firebase Functions may take longer)
3. Pull down Android notification tray

**Expected Result:**
- Notification appears in system tray (same as background test)
- App icon shows notification badge (if supported)

**User Actions:**
- Tap notification → App launches → Handles notification data

**Verify in Logcat:**
```bash
adb logcat | grep -E "(FCMService|BrgyRESRV)"
```

---

### Test 7: In-App Notification List

**Setup:**
1. Open mobile app (after receiving notification)
2. Navigate to **Notifications** screen

**Expected Result:**
- New notification appears at top of list:
  - Icon: 🚫 (warning icon)
  - Title: "Gymnasium Unavailable"
  - Message: "[Gym Name] will be unavailable on [Date]..."
  - Badge: "NEW" or unread indicator
  - Timestamp: "Just now" or "X minutes ago"

**User Actions:**
1. Tap notification → Detailed view opens
2. Notification marked as read
3. Badge disappears

**Verify in Firestore:**
```
notifications/[notificationId]
  - userId: [testUserId]
  - type: "warning"
  - isRead: true (after tapping)
  - isVisible: true
  - data.notificationType: "date_blocked"
```

---

### Test 8: Multiple Users

**Setup:**
1. Have 2-3 test users with role = 'personal'
2. All logged in on different devices/emulators
3. Verify all have FCM tokens saved

**Execute Test:**
1. From admin panel, block a date
2. Wait for notifications

**Expected Result:**
- ALL personal users receive notification simultaneously
- Each device shows notification in appropriate state (foreground/background)
- Firestore has notification for each user

**Verify:**
```bash
# Check Firestore notifications count
# Should have one notification per personal user
```

---

## Troubleshooting

### Problem: No notification received at all

**Check:**
1. **FCM Token exists?**
   - Firestore → users/{userId} → fcmToken field
   - If missing, refresh token from mobile app

2. **Firebase Function executed?**
   ```bash
   firebase functions:log --only onBlockedDateCreated
   ```
   - Should see logs for the trigger

3. **User has correct role?**
   - Firestore → users/{userId} → role === 'personal'

4. **Android permissions granted?**
   - Settings → Apps → BrgyRESRV → Notifications → Enabled

5. **Notification channel not blocked?**
   - Settings → Apps → BrgyRESRV → Notifications → High Priority → Enabled

---

### Problem: Notification received but doesn't show in tray

**Check:**
1. **Do Not Disturb mode?**
   - Turn off DND temporarily

2. **Battery optimization?**
   - Settings → Apps → BrgyRESRV → Battery → Unrestricted

3. **Notification channel importance?**
   ```kotlin
   // Should be IMPORTANCE_HIGH in MyFirebaseMessagingService.kt
   ```

4. **Android version issues?**
   - API 26+ required for notification channels
   - Check `minSdkVersion` in `build.gradle`

---

### Problem: Notification shows but tapping doesn't work

**Check:**
1. **PendingIntent configured?**
   - Verify `MyFirebaseMessagingService.kt` has correct intent

2. **MainActivity handles data?**
   - Check `MainActivity.kt` can receive notification data

3. **React Native navigation ready?**
   - App may need time to initialize before handling deep links

---

### Problem: Duplicate notifications

**Expected:**
- One Firestore notification (in-app)
- One FCM notification (push)
- This is correct behavior

**If truly duplicated:**
- Check Firebase Function isn't deployed multiple times
- Verify no duplicate message handlers in React Native code

---

## Performance Benchmarks

### Expected Timings:
- **Firestore write**: < 500ms
- **Firebase Function trigger**: 1-3 seconds
- **FCM delivery**: 2-5 seconds
- **Total (block → receive)**: 3-8 seconds

### Monitoring:
```bash
# Watch in real-time
firebase functions:log --only onBlockedDateCreated --tail

# Count notifications sent
firebase firestore:data:count notifications \
  --where "data.notificationType==date_blocked"
```

---

## Advanced Testing

### Test FCM Token Refresh
```javascript
// In mobile app console:
const service = NotificationService.getInstance();
const newToken = await service.forceRefreshToken(currentUser.id);
console.log('New token:', newToken);
```

### Test with Invalid Token
1. Manually corrupt FCM token in Firestore
2. Block a date
3. Verify Firebase Function removes invalid token
4. Check logs for "🗑️ Removing invalid FCM token"

### Test Notification Data Handling
```javascript
// Simulate notification data
const mockData = {
  notificationType: 'date_blocked',
  gymId: 'test-gym',
  gymName: 'Test Gymnasium',
  date: '2024-12-25',
  formattedDate: 'Wednesday, December 25, 2024',
  reason: 'Testing',
  blockedBy: 'Admin'
};

// Call handler directly
NotificationService.getInstance().handleNotificationData(mockData);
```

---

## Success Criteria

✅ **Notification System is Working if:**
1. FCM token saved for all users
2. Firebase Function executes without errors
3. Notifications appear in all app states (foreground, background, closed)
4. In-app notification list shows new notifications
5. Tapping notifications shows correct details
6. All personal users receive notifications globally
7. Response time < 8 seconds from block to receive

---

## Next Steps After Testing

### If Everything Works:
1. ✅ Mark system as production-ready
2. 📊 Set up monitoring/alerting
3. 📝 Document for end users
4. 🎓 Train barangay staff

### If Issues Found:
1. 🔍 Review logs from all components
2. 🐛 Fix issues one at a time
3. ✅ Re-test after each fix
4. 📝 Update troubleshooting guide

---

**Last Updated**: November 2024
**Test Version**: 1.0
**Platform**: Android (API 26+)











