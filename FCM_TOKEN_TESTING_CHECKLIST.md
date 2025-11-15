# FCM Token Testing Checklist

## Issue Fixed
The mobile app was not initializing the main `NotificationService`, which meant:
- FCM tokens were never requested
- FCM tokens were never saved to Firestore
- Cloud Functions couldn't find users to send push notifications to

## Changes Made
Updated `BrgyRESERVMobile/src/context/AuthContext.tsx` to:
1. Import main `NotificationService`
2. Initialize `NotificationService` on login and app start
3. Save FCM token to user's Firestore document

---

## Testing Steps

### Step 1: Rebuild the Mobile App
Since we modified TypeScript code, the app needs to be rebuilt:

```powershell
cd "C:\Users\Nathaniel Lapig\Documents\BrgyRESRV-Admin\BrgyRESERVMobile"
npx react-native run-android
```

**Expected Result:** App rebuilds and launches successfully

---

### Step 2: Monitor Logs During Login
Open a terminal to monitor Android logs:

```powershell
adb logcat | Select-String -Pattern "NotificationService|FCM|fcmToken"
```

**Expected Logs to See:**
```
✅ "Main NotificationService initialized and token saved"
✅ "FCM Token: [long token string]"
✅ "BookingCancellationNotificationService initialized"
✅ "FCM token saved to user document"
```

---

### Step 3: Login to Mobile App
1. Open the mobile app
2. Login with a **personal** role user account
3. Watch the terminal logs

**What to Check:**
- [ ] No errors in logs
- [ ] "FCM Token:" appears with actual token
- [ ] "token saved to user document" appears

---

### Step 4: Verify FCM Token in Firestore
1. Open Firebase Console: https://console.firebase.google.com
2. Go to **Firestore Database**
3. Navigate to **users** collection
4. Find the user document you just logged in with
5. Check for these fields:
   - [ ] `fcmToken` - Should contain a long string
   - [ ] `tokenUpdatedAt` - Should show current timestamp
   - [ ] `platform` - Should show "android" or "ios"

**Example:**
```
users/abc123xyz
{
  email: "user@example.com",
  fcmToken: "eY8xH...(long token)...xyz",
  tokenUpdatedAt: November 10, 2025 at 2:30:00 PM UTC+8,
  platform: "android"
}
```

---

### Step 5: Test Push Notifications
1. Keep the mobile app **OPEN** (foreground)
2. Go to admin web panel
3. Login as barangay staff
4. Block a date for a gymnasium

**What Should Happen:**
- [ ] Cloud Function triggers (check Firebase Functions logs)
- [ ] Notification appears in Firestore `notifications` collection
- [ ] **Push notification appears on mobile device** (NEW!)
- [ ] Notification shows in app's Notification screen

---

### Step 6: Test Background Notifications
1. **Close or minimize** the mobile app (put in background)
2. Block another date in admin panel

**What Should Happen:**
- [ ] Push notification appears in Android notification tray
- [ ] Tapping notification opens the app
- [ ] Notification appears in app's Notification screen

---

## Troubleshooting

### If FCM Token Doesn't Appear in Logs

**Check 1: Permissions**
```powershell
adb logcat | Select-String -Pattern "permission"
```
Look for notification permission requests/grants.

**Check 2: Firebase Config**
Verify `google-services.json` is in `android/app/` folder.

**Check 3: Firebase Setup**
```powershell
cd "C:\Users\Nathaniel Lapig\Documents\BrgyRESRV-Admin\BrgyRESERVMobile"
npx react-native run-android --reset-cache
```

---

### If Token Saved But No Push Notification

**Check 1: Cloud Function Logs**
```powershell
cd "C:\Users\Nathaniel Lapig\Documents\BrgyRESRV-Admin\BrgyRESERVMobile\functions"
firebase functions:log
```

Look for:
- "Sending notification to X users"
- Any error messages

**Check 2: User Role Matches**
The notification only goes to users with:
- `role: "personal"`
- `address` field contains the blocked date's barangay name

**Check 3: Favorites**
User must have favorited the gymnasium that's being blocked.

---

## Quick Verification Commands

### View All Logs
```powershell
adb logcat -v time | Select-String -Pattern "NotificationService|FCM|fcmToken|messaging"
```

### Check if App is Running
```powershell
adb shell dumpsys window | Select-String -Pattern "mCurrentFocus"
```

### View Firebase Functions Logs
```powershell
cd "C:\Users\Nathaniel Lapig\Documents\BrgyRESRV-Admin\BrgyRESERVMobile\functions"
firebase functions:log --limit 50
```

### Check Firestore Notifications
Go to: https://console.firebase.google.com
Navigate to: **Firestore Database > notifications** collection

---

## Success Criteria

✅ **COMPLETE** when ALL of these work:
1. FCM token appears in user document in Firestore
2. Push notification appears when app is in **foreground**
3. Push notification appears when app is in **background**
4. Notification data shows correctly in NotificationsScreen
5. No errors in logs

---

## Next Steps After Success

If all tests pass, the blocked date notification system is fully working with:
- ✅ Real-time Firestore notifications
- ✅ FCM push notifications
- ✅ Cloud Function triggers
- ✅ Proper token management

You can then:
1. Test with multiple users
2. Test with different gymnasiums
3. Test notification interactions (tapping, dismissing)
4. Deploy to production when satisfied
