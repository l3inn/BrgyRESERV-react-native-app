# Reservation Firebase Functions Documentation

## Overview
This document describes the Firebase functions implemented for the BrgyRESERV reservation system. These functions handle creating, managing, and processing reservations with 24-hour hold periods.

## Firebase Collection Structure

### Collections Added
- **RESERVATIONS**: `reservations` - Stores all reservation data

### Reservation Document Schema
```typescript
interface Reservation {
  id: string;
  userId: string;
  gymId: string;
  gymName: string;
  barangay: string;
  barangayId: string;
  date: string; // YYYY-MM-DD format
  timeSlot: string; // e.g., "08:00 AM - 10:00 AM"
  startTime: string; // e.g., "08:00 AM"
  endTime: string; // e.g., "10:00 AM"
  status: 'reserved_pending_payment' | 'reserved_partial_paid' | 'confirmed' | 'expired' | 'cancelled';
  totalCost: number;
  reservationFee: number;
  paidAmount: number;
  remainingAmount: number;
  paymentOption: 'later' | 'now';
  duration: number; // in hours
  purpose?: string;
  notes?: string;
  // User information
  userName?: string;
  userEmail?: string;
  userPhone?: string;
  userAddress?: string;
  // Timestamps
  createdAt: Date | string;
  updatedAt: Date | string;
  expiresAt: Date | string; // 24 hours from creation
  confirmedAt?: Date | string;
  // Payment information
  payment?: {
    reservationFeePaid?: boolean;
    reservationFeeAmount?: number;
    reservationFeeMethod?: string;
    reservationFeeTransactionId?: string;
    fullPaymentPaid?: boolean;
    fullPaymentAmount?: number;
    fullPaymentMethod?: string;
    fullPaymentTransactionId?: string;
  };
  // Cancellation
  cancellationReason?: string;
  cancelledAt?: Date | string;
  cancelledBy?: string; // userId who cancelled
}
```

## Firebase Functions

### 1. `createReservation(reservationData)`
**Purpose**: Creates a new reservation in Firebase

**Parameters**:
```typescript
{
  userId: string;
  gymId: string;
  gymName: string;
  barangay: string;
  barangayId: string;
  date: string;
  timeSlot: string;
  startTime: string;
  endTime: string;
  totalCost: number;
  reservationFee: number;
  paymentOption: 'later' | 'now';
  duration: number;
  purpose?: string;
  notes?: string;
  userName?: string;
  userEmail?: string;
  userPhone?: string;
  userAddress?: string;
}
```

**Returns**: `Promise<string>` - Reservation ID

**Status Logic**:
- `paymentOption: 'now'` → Status: `reserved_partial_paid`
- `paymentOption: 'later'` → Status: `reserved_pending_payment`

**Example Usage**:
```typescript
const reservationId = await firebaseService.createReservation({
  userId: 'user123',
  gymId: 'GYM008',
  gymName: 'Barangay Tambulilid Gym',
  barangay: 'Barangay Tambulilid',
  barangayId: 'BRGY001',
  date: '2024-01-15',
  timeSlot: '08:00 AM - 10:00 AM',
  startTime: '08:00 AM',
  endTime: '10:00 AM',
  totalCost: 1000,
  reservationFee: 200,
  paymentOption: 'later',
  duration: 2,
  purpose: 'Gym reservation',
  userName: 'John Doe',
  userEmail: 'john@example.com',
  userPhone: '+639123456789'
});
```

### 2. `getUserReservations(userId)`
**Purpose**: Retrieves all reservations for a specific user

**Parameters**: `userId: string`

**Returns**: `Promise<Reservation[]>`

**Example Usage**:
```typescript
const reservations = await firebaseService.getUserReservations('user123');
console.log(`Found ${reservations.length} reservations`);
```

### 3. `getReservationById(reservationId)`
**Purpose**: Retrieves a specific reservation by ID

**Parameters**: `reservationId: string`

**Returns**: `Promise<Reservation | null>`

**Example Usage**:
```typescript
const reservation = await firebaseService.getReservationById('reservation123');
if (reservation) {
  console.log('Reservation found:', reservation.gymName);
}
```

### 4. `updateReservationStatus(reservationId, status, additionalData?)`
**Purpose**: Updates reservation status and related data

**Parameters**:
- `reservationId: string`
- `status: 'reserved_pending_payment' | 'reserved_partial_paid' | 'confirmed' | 'expired' | 'cancelled'`
- `additionalData?: object` (optional)

**Example Usage**:
```typescript
// Cancel a reservation
await firebaseService.updateReservationStatus('reservation123', 'cancelled', {
  cancellationReason: 'User requested cancellation',
  cancelledAt: new Date(),
  cancelledBy: 'user123'
});
```

### 5. `payReservationFee(reservationId, paymentData)`
**Purpose**: Processes payment for reservation fee

**Parameters**:
```typescript
{
  reservationId: string,
  paymentData: {
    method: string;
    transactionId: string;
    amount: number;
  }
}
```

**Returns**: `Promise<void>`

**Status Updates**:
- If remaining amount = 0 → Status: `confirmed`
- If remaining amount > 0 → Status: `reserved_partial_paid`

**Example Usage**:
```typescript
await firebaseService.payReservationFee('reservation123', {
  method: 'gcash',
  transactionId: 'TXN123456',
  amount: 200
});
```

### 6. `cancelReservation(reservationId, reason, cancelledBy)`
**Purpose**: Cancels a reservation

**Parameters**:
- `reservationId: string`
- `reason: string`
- `cancelledBy: string`

**Example Usage**:
```typescript
await firebaseService.cancelReservation(
  'reservation123',
  'User requested cancellation',
  'user123'
);
```

### 7. `getExpiredReservations()`
**Purpose**: Retrieves all expired reservations (for cleanup job)

**Returns**: `Promise<Reservation[]>`

**Example Usage**:
```typescript
const expiredReservations = await firebaseService.getExpiredReservations();
console.log(`Found ${expiredReservations.length} expired reservations`);
```

### 8. `markReservationsAsExpired(reservationIds)`
**Purpose**: Marks multiple reservations as expired (batch operation)

**Parameters**: `reservationIds: string[]`

**Example Usage**:
```typescript
await firebaseService.markReservationsAsExpired(['res1', 'res2', 'res3']);
```

### 9. `convertReservationToBooking(reservationId)`
**Purpose**: Converts a confirmed reservation to a booking

**Parameters**: `reservationId: string`

**Returns**: `Promise<string>` - Booking ID

**Example Usage**:
```typescript
const bookingId = await firebaseService.convertReservationToBooking('reservation123');
console.log('Booking created:', bookingId);
```

## Integration with ReservationScreen

The `ReservationScreen.tsx` has been updated to use these Firebase functions:

### Key Integration Points:

1. **Import Firebase Service**:
```typescript
import { firebaseService } from '../../services/FirebaseService';
```

2. **Create Reservation on Continue**:
```typescript
const handleContinue = async () => {
  // ... validation logic ...
  
  const reservationData = {
    userId: user.id || user.uid || '',
    gymId,
    gymName,
    // ... other data ...
  };
  
  const reservationId = await firebaseService.createReservation(reservationData);
  // ... success handling ...
};
```

## Status Flow

```
1. User creates reservation
   ↓
2. Status: 'reserved_pending_payment' OR 'reserved_partial_paid'
   ↓
3. Within 24 hours:
   - Pay remaining amount → Status: 'confirmed'
   - Convert to booking
   ↓
4. After 24 hours (if not paid):
   - Status: 'expired' (cleanup job)
```

## Error Handling

All functions use the `withErrorHandling` wrapper for consistent error management:

```typescript
return withErrorHandling(async () => {
  // Function logic
}, 'FirebaseService.functionName');
```

## Testing

### Test Data Example:
```typescript
const testReservation = {
  userId: 'test-user-123',
  gymId: 'GYM008',
  gymName: 'Test Gym',
  barangay: 'Test Barangay',
  barangayId: 'BRGY001',
  date: '2024-01-15',
  timeSlot: '08:00 AM - 10:00 AM',
  startTime: '08:00 AM',
  endTime: '10:00 AM',
  totalCost: 1000,
  reservationFee: 200,
  paymentOption: 'later' as const,
  duration: 2,
  purpose: 'Test reservation',
  userName: 'Test User',
  userEmail: 'test@example.com',
  userPhone: '+639123456789'
};
```

## Security Rules (Firestore)

Add these rules to your `firestore.rules`:

```javascript
// Reservations collection
match /reservations/{reservationId} {
  allow read, write: if request.auth != null && 
    (request.auth.uid == resource.data.userId || 
     request.auth.uid in resource.data.barangayStaff);
  
  allow create: if request.auth != null && 
    request.auth.uid == request.resource.data.userId;
}
```

## Monitoring and Analytics

### Key Metrics to Track:
1. **Reservation Creation Rate**: Daily/weekly reservations created
2. **Conversion Rate**: Reservations → Bookings
3. **Expiration Rate**: Reservations that expire without payment
4. **Payment Completion Rate**: Reservations fully paid within 24 hours

### Console Logs:
All functions include detailed console logging:
- `🔄 Creating reservation:` - Function start
- `✅ Reservation created successfully:` - Success
- `❌ Error creating reservation:` - Error

## Future Enhancements

1. **Push Notifications**: Notify users before reservation expires
2. **Email Reminders**: Send email reminders for unpaid reservations
3. **Analytics Dashboard**: Track reservation metrics
4. **Auto-cleanup Job**: Scheduled function to mark expired reservations
5. **Refund Processing**: Handle refunds for cancelled reservations
6. **Reservation Conflicts**: Check for overlapping reservations
7. **Capacity Management**: Limit reservations per time slot

## Troubleshooting

### Common Issues:

1. **"Reservation not found"**
   - Check if reservation ID is correct
   - Verify reservation exists in Firestore

2. **"Reservation must be confirmed before converting to booking"**
   - Ensure reservation status is 'confirmed'
   - Check if full payment has been made

3. **Permission denied**
   - Verify Firestore security rules
   - Check user authentication status

4. **Timestamp conversion errors**
   - Ensure proper date formatting
   - Check timezone handling

## Support

For issues or questions regarding reservation functions, check:
1. Console logs for detailed error messages
2. Firestore console for data verification
3. Firebase Authentication status
4. Network connectivity

---
**Last Updated**: October 20, 2025
**Version**: 1.0.0
