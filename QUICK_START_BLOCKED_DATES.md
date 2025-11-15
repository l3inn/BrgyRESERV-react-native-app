# Quick Start: Testing Blocked Date Notifications

## 🚀 5-Minute Quick Test

### Step 1: Prepare (30 seconds)
```bash
# Terminal 1: Start mobile app
cd BrgyRESERVMobile
npx react-native run-android

# Terminal 2: Watch logs
cd BrgyRESERVMobile/functions
firebase functions:log --only onBlockedDateCreated --tail
```

### Step 2: Verify FCM Token (30 seconds)
- Open React Native debugger console
- Look for: `✅ FCM token saved successfully`
- If missing, log out and log back in

### Step 3: Block a Date (1 minute)
1. Open web admin panel (http://localhost:5173)
2. Login as barangay staff
3. Go to **Barangay Calendar**
4. Click any future date
5. Click **"Block Date"**
6. Enter reason: "Testing notifications"
7. Click **Confirm**

### Step 4: Verify Notification (2 minutes)

**On Mobile App (Foreground):**
- Alert should pop up immediately
- Shows: "🚫 Gymnasium Unavailable"
- Tap "View Details" to see full info

**On Mobile App (Background):**
1. Press Home button
2. Block another date from web
3. Pull down notification tray
4. See notification in system tray

**In Function Logs:**
```
✅ Blocked date notifications sent successfully
✅ FCM SUCCESS - User [userId]
```

### Step 5: Check In-App Notifications (1 minute)
1. Open mobile app
2. Tap **Notifications** tab
3. See new notification at top
4. Tap it → Shows details → Marked as read

---

## ✅ Success Criteria

You're done if you see:
- [x] Alert appears in foreground
- [x] Notification in Android tray (background)
- [x] Firebase Function logs show success
- [x] In-app notification list shows it
- [x] Tapping notification shows details

---

## ❌ Something Wrong?

### No notification at all?
```bash
# Check FCM token
# Firestore → users/{userId} → fcmToken field should exist

# If missing, force refresh:
# In mobile app console:
const service = NotificationService.getInstance();
await service.forceRefreshToken(currentUser.id);
```

### Notification not in tray?
- Check: Settings → Apps → BrgyRESRV → Notifications → Enabled?
- Check: Do Not Disturb mode off?

### Function not executing?
```bash
# Verify function is deployed:
firebase functions:list

# Should show: onBlockedDateCreated
```

---

## 🔧 Automated Test

Skip manual steps, run automated test:

```bash
cd BrgyRESERVMobile/functions
node test-blocked-date-notification.js
```

This will:
1. List available gyms
2. Prompt for confirmation
3. Create blocked date
4. Wait for notifications
5. Show results

---

## 📚 Need More Help?

- **Full Testing Guide**: `TEST_BLOCKED_DATE_NOTIFICATIONS.md`
- **Technical Details**: `BLOCKED_DATE_NOTIFICATIONS_SETUP.md`
- **What Was Fixed**: `NOTIFICATION_FIX_SUMMARY.md`

---

## 🎯 Quick Commands Reference

```bash
# Deploy Firebase Functions
cd functions && firebase deploy --only functions

# View function logs
firebase functions:log --only onBlockedDateCreated --limit 20

# Watch logs in real-time
firebase functions:log --only onBlockedDateCreated --tail

# Run automated test
node test-blocked-date-notification.js <gymId>

# Check Android logs
adb logcat | grep FCMService

# Start mobile app
npx react-native run-android

# Build mobile app
npx react-native run-android --variant=release
```

---

**That's it! The notification system should now be working.** 🎉

If you see notifications in all three states (foreground, background, closed), the system is working correctly!











