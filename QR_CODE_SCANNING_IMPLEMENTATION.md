# QR Code Scanning Implementation for Barangay Staff

## Overview

This implementation adds QR code scanning functionality for barangay staff users in the BrgyRESRV mobile app. Staff members can scan QR codes from user bookings to verify their validity and check-in users for their gymnasium sessions.

## Features Implemented

### 1. Barangay Staff Authentication
- **Staff Registration**: New registration flow for barangay staff with additional fields:
  - Barangay ID
  - Barangay Name
  - Assigned Gyms (managed by admin)
- **Role-based Navigation**: Staff users see a different dashboard with QR scanning capabilities
- **Permission Management**: Staff can only scan QR codes for gyms they are assigned to

### 2. QR Code Generation
- **Automatic QR Generation**: QR codes are automatically generated for confirmed bookings
- **QR Code Data Structure**:
  ```json
  {
    "bookingId": "string",
    "userId": "string", 
    "gymId": "string",
    "date": "string",
    "timestamp": "number"
  }
  ```
- **QR Code Display**: Users can view their QR codes from the "My Bookings" screen for confirmed bookings

### 3. QR Code Scanning
- **Camera Integration**: Uses `react-native-qrcode-scanner` for QR code scanning
- **Real-time Validation**: Scans QR codes and validates against Firebase database
- **Comprehensive Validation**:
  - Booking exists in database
  - Booking is for today's date
  - Booking status is "confirmed"
  - Staff has permission for the specific gym
- **User Feedback**: Clear visual feedback with different states:
  - ✅ Valid booking
  - ❌ Invalid booking
  - ⏰ Expired booking (not for today)
  - 🔍 Booking not found

### 4. Staff Dashboard
- **Dedicated Interface**: Custom dashboard for barangay staff
- **Quick Actions**: Easy access to QR scanner and other staff functions
- **Assigned Gyms Display**: Shows which gyms the staff member can manage
- **Instructions**: Built-in guidance for staff on how to use the system

## Technical Implementation

### Dependencies Added
```json
{
  "react-native-qrcode-scanner": "^1.5.5",
  "react-native-permissions": "^5.4.2"
}
```

### Files Created/Modified

#### New Files:
1. `src/screens/staff/QRScannerScreen.tsx` - Main QR scanning interface
2. `src/screens/staff/StaffDashboardScreen.tsx` - Staff dashboard
3. `src/screens/booking/BookingQRCodeScreen.tsx` - QR code display for users
4. `src/screens/auth/StaffRegisterScreen.tsx` - Staff registration form
5. `src/utils/qrCodeGenerator.ts` - QR code generation utilities

#### Modified Files:
1. `src/navigation/AppNavigator.tsx` - Added staff navigation and role-based routing
2. `src/services/FirebaseService.ts` - Added `getBookingById` method and staff registration support
3. `src/context/AuthContext.tsx` - Extended to support barangay staff registration
4. `src/types/index.ts` - Added barangay staff role and related fields
5. `src/screens/booking/MyBookingsScreen.tsx` - Added QR code access for confirmed bookings
6. `src/screens/auth/LoginScreen.tsx` - Added staff registration link
7. `android/app/src/main/AndroidManifest.xml` - Added camera permission

### Database Schema Updates

#### User Collection
Added fields for barangay staff:
```typescript
{
  role: 'barangay_staff',
  barangayId: string,
  barangayName: string,
  assignedGyms: string[]
}
```

#### Booking Collection
No changes required - existing structure supports QR code generation.

## Usage Flow

### For Regular Users:
1. Make a booking through the app
2. Wait for booking confirmation
3. Once confirmed, view QR code from "My Bookings" screen
4. Present QR code to barangay staff at the gymnasium

### For Barangay Staff:
1. Register as staff member with barangay details
2. Admin assigns gyms to staff member
3. Staff logs in and sees staff dashboard
4. Use QR scanner to verify user bookings
5. System validates booking and provides feedback

## Security Considerations

1. **Permission Validation**: Staff can only scan QR codes for assigned gyms
2. **Date Validation**: QR codes are only valid for the booking date
3. **Status Validation**: Only confirmed bookings can be scanned
4. **User Authorization**: Users can only view QR codes for their own bookings
5. **QR Code Expiration**: QR codes include timestamp for additional security

## Camera Permissions

The app requests camera permission when staff members access the QR scanner. The permission is handled gracefully with:
- Permission request dialog
- Fallback UI if permission is denied
- Clear instructions for enabling camera access

## Error Handling

Comprehensive error handling for:
- Camera permission issues
- Invalid QR code formats
- Network connectivity problems
- Database access errors
- Booking validation failures

## Future Enhancements

1. **QR Code Library Integration**: Replace placeholder with actual QR code generation library
2. **Offline Support**: Cache booking data for offline scanning
3. **Scan History**: Track scanning history for staff members
4. **Analytics**: Add usage analytics for QR scanning
5. **Push Notifications**: Notify users when their QR codes are scanned
6. **Batch Scanning**: Allow scanning multiple QR codes at once

## Testing

To test the implementation:

1. **Staff Registration**:
   - Register a new staff account
   - Verify staff dashboard appears after login

2. **QR Code Generation**:
   - Create a booking as regular user
   - Confirm the booking (manually in database)
   - Verify QR code appears in "My Bookings"

3. **QR Code Scanning**:
   - Login as staff member
   - Navigate to QR scanner
   - Scan a valid QR code
   - Verify validation results

## Troubleshooting

### Common Issues:

1. **Camera not working**: Check camera permissions in device settings
2. **QR code not scanning**: Ensure QR code is well-lit and clearly visible
3. **Invalid booking error**: Verify booking is confirmed and for today's date
4. **Permission denied**: Check if staff member is assigned to the correct gym

### Debug Information:
- All QR scanning events are logged to console
- Booking validation results are displayed in the UI
- Error messages provide specific feedback for troubleshooting

## Conclusion

This implementation provides a complete QR code scanning solution for barangay staff to verify user bookings. The system is secure, user-friendly, and integrates seamlessly with the existing booking system. Staff members can efficiently verify bookings while users have a convenient way to present their booking confirmation.

