# Beep Sound Setup Instructions

To enable the barcode scanner beep sound, you need to add a beep sound file to your project.

## Quick Setup

### Option 1: Download a Simple Beep Sound

1. Download a simple beep sound file (recommended: [beep.wav](https://www.soundjay.com/misc/sounds/beep-07a.wav))
2. Rename it to `beep.wav` (iOS) or `beep.mp3` (Android)

### Option 2: Generate a Beep Sound

You can generate a simple beep sound using online tools:
- [Online Tone Generator](https://onlinetonegenerator.com/)
- Set frequency to 800Hz, duration to 0.1 seconds
- Export as WAV or MP3

## File Placement

### iOS Setup:
1. Open your project in Xcode
2. Right-click on your project folder
3. Select "Add Files to [YourAppName]"
4. Navigate to your `beep.wav` file
5. Make sure "Copy items if needed" is checked
6. Add to target: [YourAppName]

### Android Setup:
1. Create the directory if it doesn't exist: `android/app/src/main/res/raw/`
2. Copy your beep sound file to `android/app/src/main/res/raw/`
3. **IMPORTANT**: Rename the file to `beep` (WITHOUT extension) OR name it `beep_mp3` (no periods except for extension)
   - Option 1: `beep` (no extension - Android will handle it)
   - Option 2: `beep_mp3` (underscore instead of period)
4. In the code, it's called as: `SoundPlayer.playSoundFile('beep', 'mp3')`
5. Make sure the filename is lowercase with no spaces or periods (except for the extension if using Option 2)
6. Rebuild the app: `cd android && ./gradlew clean && cd ..`

**Note**: Android resource names cannot contain periods (.) except for file extensions. If you have issues, use `beep_mp3` format.

## Testing

After adding the sound file and rebuilding:
1. Scan a QR code
2. You should hear a beep sound along with vibration
3. Check console logs for confirmation: "✅ Scan beep sound played successfully"

## Troubleshooting

- **No sound but vibration works**: Check that the file is in the correct location and named correctly
- **"Beep sound file not found"**: Verify file path and rebuild the app
- **iOS**: Make sure the file is added to the Xcode project and included in the target
- **Android**: Ensure file is in `res/raw/` (lowercase) and app is rebuilt

