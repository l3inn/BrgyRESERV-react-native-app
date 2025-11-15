# Quick Start: Release Your React Native App

## Android Release - Quick Steps

### 1. Generate Release Keystore (First Time Only)

**Windows:**
```powershell
cd android\app
.\..\generate-keystore.bat
```

**Mac/Linux:**
```bash
cd android/app
chmod +x ../generate-keystore.sh
../generate-keystore.sh
```

**Or manually:**
```bash
cd android/app
keytool -genkeypair -v -storetype PKCS12 -keystore release.keystore -alias brgyreserv-key -keyalg RSA -keysize 2048 -validity 10000
```

### 2. Configure Keystore (First Time Only)

Edit `android/gradle.properties` and add:
```properties
MYAPP_RELEASE_STORE_FILE=release.keystore
MYAPP_RELEASE_KEY_ALIAS=brgyreserv-key
MYAPP_RELEASE_STORE_PASSWORD=your-keystore-password
MYAPP_RELEASE_KEY_PASSWORD=your-key-password
```

⚠️ **WARNING:** Never commit `gradle.properties` with real passwords to git!

### 3. Update Version (Before Each Release)

Edit `android/app/build.gradle`:
```gradle
versionCode 2        // Increment this number
versionName "1.0.1"  // Update this version string
```

### 4. Build Release

**For APK (testing/installation):**
```bash
npm run build:android:release
```
Output: `android/app/build/outputs/apk/release/app-release.apk`

**For AAB (Google Play Store):**
```bash
npm run build:android:bundle
```
Output: `android/app/build/outputs/bundle/release/app-release.aab`

### 5. Test Release Build
```bash
# Install on connected device
adb install android/app/build/outputs/apk/release/app-release.apk
```

### 6. Upload to Google Play Store
1. Go to [Google Play Console](https://play.google.com/console)
2. Upload the `.aab` file (NOT the APK)
3. Complete store listing and submit

---

## iOS Release - Quick Steps

### 1. Open in Xcode
```bash
open ios/BrgyRESERVMobile.xcworkspace
```

### 2. Configure Signing
- Select project → Target → Signing & Capabilities
- Select your Team
- Enable "Automatically manage signing"

### 3. Update Version
- In Xcode: General tab → Version & Build
- Or edit `ios/BrgyRESERVMobile/Info.plist`

### 4. Archive & Upload
- In Xcode: Product → Archive
- Click "Distribute App" → "App Store Connect"

---

## Available Build Commands

```bash
# Android Debug APK
npm run build:android:debug

# Android Release APK
npm run build:android:release

# Android Release AAB (for Play Store)
npm run build:android:bundle

# Android Release APK (with path output)
npm run build:android:apk
```

---

## Troubleshooting

**Build fails?**
```bash
cd android
./gradlew clean
cd ..
npm run build:android:release
```

**Metro cache issues?**
```bash
npm start -- --reset-cache
```

---

For detailed instructions, see [RELEASE_GUIDE.md](./RELEASE_GUIDE.md)

