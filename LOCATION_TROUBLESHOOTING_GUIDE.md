# Location Permission Troubleshooting Guide for Physical Android Devices

## Overview
This guide helps resolve location permission issues on physical Android devices for the BrgyRESRV Mobile app.

## Common Issues and Solutions

### 1. "Location unavailable" Error
This error typically occurs when:
- Location services are disabled on the device
- GPS is turned off
- The device is indoors with poor GPS signal
- Network location is disabled

**Solutions:**
1. Enable Location Services:
   - Go to Settings > Location
   - Turn on "Use location"
   - Set location mode to "High accuracy" (GPS + Network)

2. Check GPS Settings:
   - Ensure GPS is enabled
   - Try going outside for better GPS signal
   - Wait a few minutes for GPS to acquire satellites

3. Enable Network Location:
   - In Location settings, ensure "Wi-Fi scanning" and "Bluetooth scanning" are enabled
   - This helps with indoor location accuracy

### 2. Permission Denied Issues
**Solutions:**
1. Check App Permissions:
   - Go to Settings > Apps > BrgyRESRV Mobile > Permissions
   - Ensure "Location" permission is granted
   - If denied, tap and grant permission

2. Reset App Permissions:
   - If permission was previously denied, you may need to:
   - Go to Settings > Apps > BrgyRESRV Mobile > Permissions
   - Tap "Location" and select "Allow only while using the app"

### 3. Android Version-Specific Issues

#### Android 6.0+ (API 23+)
- Uses runtime permissions
- App will show permission dialog on first location request
- If denied, user must manually enable in settings

#### Android 10+ (API 29+)
- Background location requires additional permission
- Foreground location should work with ACCESS_FINE_LOCATION

#### Android 11+ (API 30+)
- Scoped storage changes may affect location access
- Ensure app targets correct API level

### 4. Device-Specific Issues

#### Samsung Devices
- May have additional location settings in "Samsung Location Services"
- Check Settings > Location > Improve accuracy
- Enable "Wi-Fi scanning" and "Bluetooth scanning"

#### Xiaomi/MIUI Devices
- May have aggressive battery optimization
- Go to Settings > Battery & performance > App battery saver
- Set BrgyRESRV Mobile to "No restrictions"

#### Huawei Devices
- May have "App launch" restrictions
- Go to Settings > Apps > BrgyRESRV Mobile > App launch
- Enable "Manual launch" and "Secondary launch"

### 5. Testing Steps

1. **Enable Debug Logging:**
   ```typescript
   import { debugLocationSettings } from './src/utils/locationUtils';
   
   // Call this function to debug location issues
   debugLocationSettings();
   ```

2. **Check Console Logs:**
   - Look for location-related logs in Metro bundler
   - Check for permission status messages
   - Monitor retry attempts

3. **Test Location Flow:**
   - Clear app data and reinstall
   - Test permission request flow
   - Test location acquisition with different settings

### 6. Manual Testing Checklist

- [ ] Location services enabled in device settings
- [ ] GPS enabled and working (test with Maps app)
- [ ] App has location permission granted
- [ ] Network location enabled (Wi-Fi/Bluetooth scanning)
- [ ] Battery optimization disabled for the app
- [ ] App is not in background when requesting location
- [ ] Device has good GPS signal (test outdoors)
- [ ] No VPN or proxy interfering with location

### 7. Code Implementation Notes

The updated `locationUtils.ts` includes:
- Automatic retry mechanism with exponential backoff
- Comprehensive error handling for different scenarios
- Location service availability checks
- Detailed logging for debugging
- User-friendly error messages with retry options

### 8. Common Error Messages and Solutions

| Error Message | Cause | Solution |
|---------------|-------|----------|
| "Location permission denied" | App doesn't have location permission | Grant permission in app settings |
| "Location unavailable" | GPS/location services disabled | Enable location services and GPS |
| "Location request timeout" | Poor GPS signal or network issues | Move to better location, check network |
| "Location services disabled" | Device location services turned off | Enable in device settings |

### 9. Advanced Troubleshooting

If issues persist:

1. **Check Device Logs:**
   ```bash
   adb logcat | grep -i location
   adb logcat | grep -i permission
   ```

2. **Test with Different Location Providers:**
   - Try with only GPS
   - Try with only network location
   - Try with high accuracy mode

3. **Reset Location Settings:**
   - Go to Settings > Location > Advanced
   - Reset location settings
   - Re-grant permissions to the app

### 10. Production Considerations

- Test on multiple Android versions (6.0+)
- Test on different device manufacturers
- Test in various environments (indoor/outdoor)
- Monitor location accuracy and battery usage
- Consider fallback to network-based location for indoor use

## Support

If issues persist after following this guide:
1. Check the console logs for detailed error information
2. Test the `debugLocationSettings()` function
3. Verify device-specific settings mentioned above
4. Test on a different Android device if available
