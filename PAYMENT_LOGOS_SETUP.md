# Payment Method Logos Setup Guide

## Overview
The payment method selection in `BookingFormScreen.tsx` now displays logos for GCash, Maya, and QRPh instead of generic icons.

## Required Logo Files
You need to replace the placeholder files with actual logo images:

### File Locations:
1. **GCash Logo**: `src/assets/images/gcash-logo.png`
2. **Maya Logo**: `src/assets/images/maya-logo.png`
3. **QRPh Logo**: `src/assets/images/qrph-logo.png`

### Recommended Specifications:
- **Format**: PNG with transparent background
- **Size**: 120x40 pixels (3:1 aspect ratio)
- **Resolution**: @2x or @3x for better quality on high-DPI screens
- **File size**: Keep under 50KB each for optimal performance

## Where to Get Logos

### GCash Logo
- Official brand assets: https://www.gcash.com
- Search for "GCash logo PNG transparent" 
- Ensure you comply with their brand guidelines

### Maya Logo
- Official brand assets: https://www.maya.ph
- Search for "Maya (PayMaya) logo PNG transparent"
- Ensure you comply with their brand guidelines

### QRPh Logo
- Official brand assets: https://www.qrph.ph
- Search for "QRPh logo PNG transparent"
- Ensure you comply with their brand guidelines

## How to Add the Logos

1. **Download** the official logo images from the respective brand websites
2. **Resize** them to approximately 120x40 pixels (or maintain 3:1 aspect ratio)
3. **Save** them as PNG files with transparent backgrounds
4. **Replace** the placeholder files in `src/assets/images/` with your downloaded logos:
   - Replace `gcash-logo.png`
   - Replace `maya-logo.png`
   - Replace `qrph-logo.png`

## Code Changes Made

### Updated Components:
The following changes were made to `BookingFormScreen.tsx`:

1. **GCash Payment Option**: 
   - Replaced `Icon name="smartphone"` with `Image source={require('../../assets/images/gcash-logo.png')}`

2. **Maya Payment Option**:
   - Replaced `Icon name="account-balance-wallet"` with `Image source={require('../../assets/images/maya-logo.png')}`

3. **QRPh Payment Option**:
   - Replaced `Icon name="qr-code"` with `Image source={require('../../assets/images/qrph-logo.png')}`
   - Changed display name from "QR Code Payment" to "QRPh"

### New Style Added:
```typescript
paymentLogo: {
  width: 60,
  height: 30,
},
```

## Testing

After adding the logo files:

1. **Rebuild the app** to ensure the new images are bundled:
   ```bash
   npm run android
   # or
   npm run ios
   ```

2. **Navigate** to the booking form and verify:
   - All three logos appear correctly
   - Logos are properly sized
   - Logos look good in both light and dark modes
   - Logos maintain good quality on different screen sizes

3. **Check file sizes**: Make sure the total size of all logos doesn't significantly impact app size

## Troubleshooting

### Image Not Showing
- Verify the file names match exactly (case-sensitive)
- Ensure the images are in PNG format
- Rebuild the app after adding new assets

### Image Quality Issues
- Use @2x or @3x resolution images
- Ensure transparent background
- Check that images aren't being stretched

### Build Errors
- Clear Metro bundler cache: `npm start -- --reset-cache`
- Clean build folder and rebuild

## Alternative: Using Remote URLs

If you prefer to load logos from a CDN instead of bundling them in the app:

1. Host the logo images on a reliable CDN
2. Replace `require('../../assets/images/...')` with `{ uri: 'https://your-cdn.com/logo.png' }`
3. Add placeholder/loading states for better UX

## Legal Considerations

⚠️ **Important**: Ensure you have the right to use these logos and comply with each company's brand guidelines and terms of service. Using company logos may require permission or compliance with specific usage guidelines.
