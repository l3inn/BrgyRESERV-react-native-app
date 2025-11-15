# Android Build Fix for react-native-sound-player

## Issue Fixed
The `react-native-sound-player` library was using `compileSdkVersion 28` which is too old for modern React Native builds. It requires `compileSdkVersion 30+`.

## Solution Applied

1. **Updated `react-native-sound-player` build.gradle** - Modified to use the root project's compileSdkVersion (35)
2. **Added Java 11 compatibility** - Ensures proper Java version support
3. **Updated app/build.gradle** - Added compileOptions for Java 11

## Important Note

The fix directly modifies `node_modules/react-native-sound-player/android/build.gradle`. If you run `npm install` or delete `node_modules`, you'll need to reapply this fix.

### To Persist the Fix (Recommended):

Install `patch-package` to automatically apply the fix:

```bash
npm install --save-dev patch-package postinstall-postinstall
```

Then add to `package.json` scripts:
```json
"scripts": {
  "postinstall": "patch-package"
}
```

Create the patch:
```bash
npx patch-package react-native-sound-player
```

This will create a `patches/` directory that automatically applies the fix after `npm install`.

### Manual Fix (If not using patch-package):

After each `npm install`, manually update:
`node_modules/react-native-sound-player/android/build.gradle`

Change:
```gradle
compileSdkVersion 28
```

To:
```gradle
compileSdkVersion getExtOrDefault('compileSdkVersion', 35)
```

And add at the top:
```gradle
def getExtOrDefault(name, defaultValue) {
    return rootProject.ext.has(name) ? rootProject.ext.get(name) : defaultValue
}
```

## Build Now

The build should now work. Try:
```bash
cd android
./gradlew clean
cd ..
npm run android
```

