# Reservation Flow Implementation

## Overview
This document describes the "Reserve Only" UI implementation for the BrgyRESERV mobile app.

## Flow Diagram

```
GymDetailsScreen
    ↓ (User taps "Reserve / Book")
    ↓
Modal: Choose Reserve or Book
    ↓
    ├─→ "Reserve only" selected
    │       ↓
    │   ReservationScreen
    │       ├─ Select Date
    │       ├─ Select Time Slot
    │       ├─ View Cost Summary
    │       └─ Choose Payment Option:
    │           ├─ Pay Later (no payment now)
    │           └─ Pay Reservation Fee (20% upfront)
    │
    └─→ "Book now" selected
            ↓
        BookingForm (existing flow)
```

## Files Created/Modified

### 1. ReservationScreen.tsx (NEW)
**Location:** `BrgyRESERVMobile/src/screens/booking/ReservationScreen.tsx`

**Features:**
- ✅ 24-hour reservation hold info banner
- ✅ Date selection with modal (placeholder for calendar integration)
- ✅ Time slot selection grid (6 time slots)
- ✅ Cost summary card showing:
  - Rate per hour
  - Duration estimate
  - Total cost
  - Reservation fee (20%)
- ✅ Two payment options:
  - **Pay Later**: Reserve without payment
  - **Pay Reservation Fee**: Pay 20% now, rest later
- ✅ Payment breakdown display
- ✅ Terms and conditions notice
- ✅ Fixed "Continue" button at bottom
- ✅ Full dark mode support

### 2. GymDetailsScreen.tsx (MODIFIED)
**Changes:**
- Updated button text from "Book Now" to "Reserve / Book"
- Added `handleReservationContinue()` logic to route:
  - "Reserve only" → ReservationScreen
  - "Book now" → BookingForm

## UI Components

### 1. Info Banner
```
┌─────────────────────────────────────┐
│ 🕐  24-Hour Reservation Hold        │
│     Your slot will be held for      │
│     24 hours...                     │
└─────────────────────────────────────┘
```

### 2. Date Selection
```
┌─────────────────────────────────────┐
│ 📅  Reservation Date                │
│     Tap to select date         →   │
└─────────────────────────────────────┘
```

### 3. Time Slot Grid
```
┌──────────┐ ┌──────────┐
│ 🕐 08:00 │ │ 🕐 10:00 │
│ - 10:00  │ │ - 12:00  │
└──────────┘ └──────────┘
```

### 4. Cost Summary
```
┌─────────────────────────────────────┐
│ 🧾 Cost Summary                     │
│                                     │
│ Rate per hour         ₱500.00      │
│ Duration (estimate)   2 hours      │
│ ─────────────────────────────────  │
│ Total Cost            ₱1,000.00    │
│ Reservation Fee (20%) ₱200.00      │
└─────────────────────────────────────┘
```

### 5. Payment Options

#### Option A: Pay Later
```
┌─────────────────────────────────────┐
│ ( ) 🕐 Pay Later                    │
│     Reserve now without payment.    │
│     You'll have 24 hours to         │
│     complete the full payment...    │
│     [ℹ️ No payment required now]     │
└─────────────────────────────────────┘
```

#### Option B: Pay Reservation Fee
```
┌─────────────────────────────────────┐
│ ( ) 💳 Pay Reservation Fee          │
│     Pay ₱200.00 now to secure       │
│     your slot. Pay the remaining... │
│     [✓ Secure your slot]            │
│                                     │
│     Pay now:   ₱200.00             │
│     Pay later: ₱800.00             │
└─────────────────────────────────────┘
```

## Color Scheme

### Reserve Only Theme
- Primary: Purple (`#8B5CF6`)
- Background: Light Purple (`#F3E8FF`)
- Text: Dark Purple (`#6B21A8`, `#7C3AED`)

### Pay Later
- Icon: Orange (`#F59E0B`)
- Badge: Light Orange (`#FEF3C7`)

### Pay Reservation Fee
- Icon: Green (`#10B981`)
- Badge: Light Green (`#ECFDF5`)

## State Management

```typescript
const [selectedDate, setSelectedDate] = useState<Date | null>(null);
const [selectedTimeSlot, setSelectedTimeSlot] = useState<string | null>(null);
const [paymentOption, setPaymentOption] = useState<'later' | 'now' | null>(null);
```

## Validation

The "Continue" button is disabled until:
- ✅ Date is selected
- ✅ Time slot is selected
- ✅ Payment option is selected

## TODO: Integration Points

### 1. Date Picker Integration
Replace the placeholder modal with a real calendar component:
```typescript
// Recommended: react-native-calendars
import { Calendar } from 'react-native-calendars';
```

### 2. Time Slots from Backend
Currently using mock data. Replace with:
```typescript
const timeSlots = await firebaseService.getAvailableTimeSlots(gymId, selectedDate);
```

### 3. Continue Button Action
Currently shows an Alert. Implement:
```typescript
if (paymentOption === 'later') {
  // Save reservation to Firestore with status: 'reserved_pending_payment'
  // Set expiry: 24 hours from now
  navigation.navigate('ReservationConfirmation', { reservationId });
} else {
  // Navigate to payment screen
  navigation.navigate('PaymentScreen', {
    type: 'reservation_fee',
    amount: reservationFee,
    reservationId
  });
}
```

### 4. Backend Schema

**Reservations Collection:**
```typescript
interface Reservation {
  id: string;
  userId: string;
  gymId: string;
  date: Date;
  timeSlot: string;
  status: 'reserved_pending_payment' | 'reserved_partial_paid' | 'confirmed' | 'expired' | 'cancelled';
  totalCost: number;
  reservationFee: number;
  paidAmount: number;
  remainingAmount: number;
  paymentOption: 'later' | 'now';
  createdAt: Date;
  expiresAt: Date; // 24 hours from creation
  confirmedAt?: Date;
}
```

## Navigation Setup

Add the ReservationScreen to your navigation stack:

```typescript
// In your navigator file (e.g., BookingNavigator.tsx)
import ReservationScreen from './screens/booking/ReservationScreen';

<Stack.Screen 
  name="ReservationScreen" 
  component={ReservationScreen}
  options={{ headerShown: false }}
/>
```

## Testing Checklist

- [ ] Navigate from GymDetails → Modal → ReservationScreen
- [ ] Select date (currently uses test button)
- [ ] Select time slot
- [ ] View cost calculations
- [ ] Select "Pay Later" option
- [ ] Select "Pay Reservation Fee" option
- [ ] Test Continue button (disabled/enabled states)
- [ ] Test dark mode
- [ ] Test back navigation
- [ ] Test on different screen sizes

## Future Enhancements

1. **Calendar Integration**: Add visual calendar picker
2. **Real-time Availability**: Show only available slots
3. **Price Variations**: Handle night rates, special pricing
4. **Multiple Days**: Allow multi-day reservations
5. **Countdown Timer**: Show 24-hour countdown after reservation
6. **Push Notifications**: Remind user before expiry
7. **Auto-cancellation**: Job to cancel expired reservations

## Screenshots Location
(Screenshots will be added here after implementation)

## Support
For questions or issues, contact the development team.

---
**Last Updated:** October 20, 2025
**Version:** 1.0.0

