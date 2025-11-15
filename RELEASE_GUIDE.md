# React Native App Release Guide

This guide explains how to build and release your React Native app for production.

## Table of Contents
1. [Android Release](#android-release)
2. [iOS Release](#ios-release)
3. [Version Management](#version-management)

---

## Android Release

### Prerequisites
- Android SDK installed and configured
- Java JDK 11 or later
- Gradle properly configured

### Step 1: Generate Release Keystore

**IMPORTANT:** You must generate a release keystore for production. The debug keystore should NOT be used for production releases.

#### Option A: Using PowerShell (Windows)

1. Open PowerShell in the `android/app` directory:
   ```powershell
   cd android/app
   ```

2. Run the keystore generation command:
   ```powershell
   keytool -genkeypair -v -storetype PKCS12 -keystore release.keystore -alias brgyreserv-key -keyalg RSA -keysize 2048 -validity 10000
   ```

3. You will be prompted to enter:
   - Keystore password (remember this!)
   - Key password (can be same as keystore password)
   - Your name, organizational unit, organization, city, state, country code

4. **BACKUP YOUR KEYSTORE:** The keystore file is critical. Store it securely and never lose it. If you lose it, you cannot update your app on Google Play Store.

#### Option B: Using Command Prompt (Windows)

```cmd
cd android\app
keytool -genkeypair -v -storetype PKCS12 -keystore release.keystore -alias brgyreserv-key -keyalg RSA -keysize 2048 -validity 10000
```

#### Option C: Using Git Bash or Terminal (Mac/Linux)

```bash
cd android/app
keytool -genkeypair -v -storetype PKCS12 -keystore release.keystore -alias brgyreserv-key -keyalg RSA -keysize 2048 -validity 10000
```

### Step 2: Configure Keystore Properties

1. Create or edit the `android/gradle.properties` file

2. Add the following properties (replace with your actual values):

```properties
MYAPP_RELEASE_STORE_FILE=release.keystore
MYAPP_RELEASE_KEY_ALIAS=brgyreserv-key
MYAPP_RELEASE_STORE_PASSWORD=your-keystore-password
MYAPP_RELEASE_KEY_PASSWORD=your-key-password
```

**SECURITY WARNING:** 
- Never commit `gradle.properties` with real passwords to version control!
- Add `gradle.properties` to `.gitignore` if it contains secrets
- Consider using environment variables or a secure secrets manager

### Step 3: Update App Version (if needed)

Edit `android/app/build.gradle`:

```gradle
defaultConfig {
    versionCode 2        // Increment for each release (must be integer)
    versionName "1.0.1"  // User-facing version (can be any string)
    // ... rest of config
}
```

### Step 4: Clean and Build

**IMPORTANT:** Release builds automatically bundle JavaScript into the APK/AAB. The app will NOT need Metro bundler at runtime.

#### For APK (Installable file):

```bash
# Navigate to project root
cd BrgyRESERVMobile

# Clean previous builds (IMPORTANT: removes old bundles)
cd android
./gradlew clean
cd ..

# Build release APK (this automatically bundles JavaScript)
npm run build:android:release
# OR
cd android && ./gradlew assembleRelease
```

The APK will be generated at:
```
android/app/build/outputs/apk/release/app-release.apk
```

**Verify JavaScript Bundle is Included:**
The React Native Gradle plugin automatically bundles JavaScript during the release build. You should see:
- JS bundle generation during build
- A `index.android.bundle` or Hermes bytecode file in the APK assets
- No Metro bundler connection attempts when running the installed APK

**If the app still tries to connect to Metro bundler:**
1. Ensure you built the **release** variant, not debug:
   ```bash
   ./gradlew assembleRelease  # Correct for release
   # NOT: ./gradlew assembleDebug
   ```

2. Verify you're installing the **release APK**, not a debug build:
   - Debug APK: `android/app/build/outputs/apk/debug/app-debug.apk` ❌
   - Release APK: `android/app/build/outputs/apk/release/app-release.apk` ✅

3. Check that the build actually bundled JavaScript:
   - During build, you should see "Bundling JavaScript..." messages
   - If bundling fails, fix the errors and rebuild

4. Uninstall any debug versions before installing release:
   ```bash
   adb uninstall com.brgyreservmobile
   adb install android/app/build/outputs/apk/release/app-release.apk
   ```

#### For AAB (Android App Bundle - required for Google Play Store):

```bash
# Navigate to project root
cd BrgyRESERVMobile

# Clean previous builds
cd android
./gradlew clean
cd ..

# Build release AAB
npm run build:android:bundle
# OR
cd android && ./gradlew bundleRelease
```

The AAB will be generated at:
```
android/app/build/outputs/bundle/release/app-release.aab
```

### Step 5: Test the Release Build

Before uploading to Google Play, test the release build on a real device:

```bash
npm run build:android:release
# Install on device manually or use adb
adb install android/app/build/outputs/apk/release/app-release.apk
```

### Step 6: Upload to Google Play Store

1. Go to [Google Play Console](https://play.google.com/console)
2. Create a new app or select existing app
3. Go to "Release" > "Production" (or "Testing")
4. Create a new release
5. Upload the `.aab` file (NOT the APK for Play Store)
6. Fill in release notes
7. Review and publish

---

## iOS Release

### Prerequisites
- macOS with Xcode installed
- Apple Developer Account ($99/year)
- App registered in Apple Developer Portal

### Step 1: Configure Code Signing

1. Open `ios/BrgyRESERVMobile.xcworkspace` in Xcode (use `.xcworkspace`, NOT `.xcodeproj`)
2. Select your project in the navigator
3. Select your app target
4. Go to "Signing & Capabilities" tab
5. Select your Team (Apple Developer Account)
6. Ensure "Automatically manage signing" is checked

### Step 2: Update Version and Build Number

In Xcode:
1. Select your app target
2. Go to "General" tab
3. Update:
   - **Version:** User-facing version (e.g., "1.0.1")
   - **Build:** Build number (e.g., "1" or "1.0.1")

Or edit `ios/BrgyRESERVMobile/Info.plist`:
```xml
<key>CFBundleShortVersionString</key>
<string>1.0.1</string>
<key>CFBundleVersion</key>
<string>1</string>
```

### Step 3: Configure App Store Connect

1. Go to [App Store Connect](https://appstoreconnect.apple.com)
2. Create a new app or select existing
3. Fill in app information, screenshots, description, etc.

### Step 4: Archive and Upload

#### Option A: Using Xcode

1. Open `ios/BrgyRESERVMobile.xcworkspace` in Xcode
2. Select "Any iOS Device" or "Generic iOS Device" as build target
3. Go to **Product** > **Archive**
4. Wait for archive to complete
5. In the Organizer window:
   - Click "Distribute App"
   - Choose "App Store Connect"
   - Follow the wizard to upload

#### Option B: Using Command Line

```bash
# Navigate to ios directory
cd ios

# Clean build
xcodebuild clean -workspace BrgyRESERVMobile.xcworkspace -scheme BrgyRESERVMobile

# Archive
xcodebuild archive \
  -workspace BrgyRESERVMobile.xcworkspace \
  -scheme BrgyRESERVMobile \
  -configuration Release \
  -archivePath ./build/BrgyRESERVMobile.xcarchive

# Export IPA (requires ExportOptions.plist)
xcodebuild -exportArchive \
  -archivePath ./build/BrgyRESERVMobile.xcarchive \
  -exportPath ./build \
  -exportOptionsPlist ExportOptions.plist
```

### Step 5: Submit for Review

1. Go to App Store Connect
2. Complete app information, screenshots, etc.
3. Submit for review

---

## Version Management

### Android Versioning

Edit `android/app/build.gradle`:

```gradle
defaultConfig {
    versionCode 2        // Integer, must increment for each release
    versionName "1.0.1"  // String, can be semantic versioning
}
```

### iOS Versioning

Edit `ios/BrgyRESERVMobile/Info.plist`:

```xml
<key>CFBundleShortVersionString</key>
<string>1.0.1</string>  <!-- User-facing version -->
<key>CFBundleVersion</key>
<string>1</string>      <!-- Build number -->
```

### Semantic Versioning

Recommended format: `MAJOR.MINOR.PATCH`
- **MAJOR:** Breaking changes
- **MINOR:** New features, backwards compatible
- **PATCH:** Bug fixes

---

## Troubleshooting

### Android Build Issues

1. **Gradle build fails:**
   ```bash
   cd android
   ./gradlew clean
   ./gradlew assembleRelease
   ```

2. **App still tries to connect to Metro bundler after release build:**
   
   **This should NOT happen with a proper release build.** If it does:
   
   - **Verify you built release variant:**
     ```bash
     ./gradlew assembleRelease  # Correct
     # NOT: ./gradlew assembleDebug
     ```
   
   - **Check you're installing the release APK:**
     ```bash
     # Debug APK (needs Metro): 
     android/app/build/outputs/apk/debug/app-debug.apk ❌
     
     # Release APK (bundled, no Metro needed):
     android/app/build/outputs/apk/release/app-release.apk ✅
     ```
   
   - **Uninstall old debug version first:**
     ```bash
     adb uninstall com.brgyreservmobile
     adb install android/app/build/outputs/apk/release/app-release.apk
     ```
   
   - **Verify JavaScript bundle was created:**
     During build, look for messages like:
     - "Bundling JavaScript..."
     - "Compiling JavaScript with Hermes..."
     
     If these don't appear, the bundle wasn't generated.

3. **Metro bundler cache issues (only affects development):**
   ```bash
   npm start -- --reset-cache
   ```

4. **Keystore not found:**
   - Ensure `release.keystore` is in `android/app/` directory
   - Check `gradle.properties` has correct path

5. **JavaScript bundle not included:**
   - The React Native Gradle plugin automatically bundles JS for release builds
   - If bundling fails, check for JavaScript errors in the build output
   - Ensure `index.js` exists in the project root
   - Clean and rebuild: `cd android && ./gradlew clean && cd .. && npm run build:android:release`

### iOS Build Issues

1. **CocoaPods issues:**
   ```bash
   cd ios
   pod deintegrate
   pod install
   ```

2. **Code signing errors:**
   - Verify Team is selected in Xcode
   - Ensure certificates are valid in Apple Developer Portal

---

## Quick Reference

### Build Commands

```bash
# Android Debug APK
npm run build:android:debug

# Android Release APK
npm run build:android:release

# Android Release AAB (for Play Store)
npm run build:android:bundle

# Android Release APK (with path output)
npm run build:android:apk

# iOS Release (requires Xcode)
npm run ios -- --configuration Release
```

### Output Locations

- **Android APK:** `android/app/build/outputs/apk/release/app-release.apk`
- **Android AAB:** `android/app/build/outputs/bundle/release/app-release.aab`
- **iOS Archive:** Use Xcode Organizer

---

## Security Checklist

- [ ] Release keystore generated and backed up securely
- [ ] Keystore passwords stored securely (not in git)
- [ ] `gradle.properties` not committed if it contains secrets
- [ ] Debug keystore NOT used for production
- [ ] App tested thoroughly on real devices
- [ ] Version numbers updated before release

---

## Additional Resources

- [React Native Release Documentation](https://reactnative.dev/docs/signed-apk-android)
- [Google Play Console](https://play.google.com/console)
- [App Store Connect](https://appstoreconnect.apple.com)
- [Android App Bundle Guide](https://developer.android.com/guide/app-bundle)

