# Firebase Authentication & Database Implementation

This document outlines the complete Firebase authentication and database implementation for the BrgyRESERVMobile React Native application.

## Overview

The application now includes:
- ✅ Complete Firebase Authentication (login, register, logout, password reset)
- ✅ Comprehensive database operations for all collections
- ✅ Proper error handling and user feedback
- ✅ Type-safe implementations with TypeScript
- ✅ Real-time data synchronization
- ✅ User management and verification systems

## Authentication Features

### 1. User Registration
- **Personal Users**: Basic information, emergency contacts, date of birth, gender
- **Company Users**: Company details, business registration, authorized signatory
- **Email Verification**: Automatic email verification sent upon registration
- **Form Validation**: Comprehensive client-side validation
- **Error Handling**: User-friendly error messages for all scenarios

### 2. User Login
- **Email/Password Authentication**: Standard Firebase Auth
- **User Document Retrieval**: Fetches complete user profile from Firestore
- **Last Login Tracking**: Updates timestamp on successful login
- **Error Handling**: Specific error messages for different failure scenarios

### 3. Password Management
- **Password Reset**: Email-based password reset functionality
- **Password Change**: Secure password change with re-authentication
- **Password Validation**: Minimum 6 characters requirement

### 4. User Profile Management
- **Profile Updates**: Update user information
- **Account Deletion**: Complete account removal
- **Status Management**: Active, inactive, suspended statuses
- **Verification System**: Email and ID verification tracking

## Database Operations

### Collections Implemented

#### 1. Users Collection (`users`)
```typescript
interface User {
  id: string;
  uid: string;
  email: string;
  name: string;
  firstName: string;
  lastName: string;
  phone: string;
  role: 'admin' | 'personal' | 'barangay_clerk' | 'barangay_staff' | 'company' | 'resident' | 'visitor';
  status: 'active' | 'inactive' | 'suspended';
  // ... additional fields
}
```

**Operations:**
- `getUserById(userId)` - Fetch user by ID
- `updateUserStatus(userId, status)` - Update user status
- `verifyUserEmail(userId)` - Mark email as verified
- `verifyUserId(userId, status)` - Approve/reject ID verification

#### 2. Gyms Collection (`gyms`)
```typescript
interface Gym {
  id: string;
  name: string;
  barangayId: string;
  barangay: string;
  description: string;
  // ... additional fields
}
```

**Operations:**
- `getGyms()` - Fetch all visible gyms
- `getGymById(gymId)` - Fetch specific gym
- `subscribeToGyms(callback)` - Real-time gym updates
- `getGymStats(gymId)` - Get gym statistics

#### 3. Bookings Collection (`bookings`)
```typescript
interface BookingData {
  id: string;
  userId: string;
  gymId: string;
  status: 'pending_payment' | 'pending_approval' | 'confirmed' | 'cancelled' | 'completed';
  // ... additional fields
}
```

**Operations:**
- `createBooking(bookingData)` - Create new booking
- `getBookingsByUserId(userId)` - User's bookings
- `getBookingsByGymId(gymId)` - Gym's bookings
- `getBookingsByBarangayId(barangayId)` - Barangay's bookings
- `updateBooking(bookingId, updates)` - Update booking
- `cancelBooking(bookingId, reason)` - Cancel booking
- `approveBooking(bookingId)` - Approve booking
- `rejectBooking(bookingId, reason)` - Reject booking

#### 4. Payments Collection (`payments`)
```typescript
interface Payment {
  id: string;
  bookingId: string;
  userId: string;
  amount: number;
  method: 'cash' | 'gcash' | 'bank_transfer' | 'card';
  status: 'pending' | 'paid' | 'failed' | 'refunded';
  // ... additional fields
}
```

**Operations:**
- `createPayment(paymentData)` - Create payment record
- `updatePaymentStatus(paymentId, status)` - Update payment status
- `getPaymentsByUserId(userId)` - User's payment history

#### 5. Notifications Collection (`notifications`)
```typescript
interface Notification {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: 'booking' | 'payment' | 'system' | 'warning' | 'info';
  priority: 'low' | 'medium' | 'high' | 'urgent';
  isRead: boolean;
  // ... additional fields
}
```

**Operations:**
- `createNotification(notificationData)` - Create notification
- `getNotificationsByUserId(userId)` - User's notifications
- `markNotificationAsRead(notificationId)` - Mark as read

#### 6. Audit Logs Collection (`auditLogs`)
```typescript
interface AuditLog {
  id: string;
  userId: string;
  action: string;
  resource: string;
  resourceId: string;
  timestamp: Date;
  // ... additional fields
}
```

**Operations:**
- `createAuditLog(logData)` - Create audit log entry
- `getAuditLogsByUserId(userId)` - User's audit logs

#### 7. Favorites Collection (`favorites`)
**Operations:**
- `addToFavorites(userId, gymId, gymName, barangay, barangayId)` - Add gym to favorites
- `removeFromFavorites(userId, gymId)` - Remove from favorites
- `getFavorites(userId)` - Get user's favorites
- `isFavorited(userId, gymId)` - Check if gym is favorited

## Error Handling

### Error Handler Utility (`src/utils/errorHandler.ts`)

The application includes a comprehensive error handling system:

#### Features:
- **Firebase Auth Error Mapping**: User-friendly messages for auth errors
- **Firestore Error Mapping**: Database error handling
- **Network Error Handling**: Connection and timeout errors
- **Retry Mechanism**: Automatic retry for transient errors
- **Validation Utilities**: Form validation helpers
- **Error Logging**: Structured error logging for debugging

#### Usage:
```typescript
import { errorHandler, handleAuthError, withErrorHandling } from '../utils/errorHandler';

// Handle authentication errors
try {
  await login(email, password);
} catch (error) {
  const message = handleAuthError(error);
  Alert.alert('Login Failed', message);
}

// Wrap operations with error handling
const result = await withErrorHandling(async () => {
  return await someOperation();
}, 'OperationContext');
```

## Security Features

### 1. Authentication Security
- **Email Verification**: Required for account activation
- **Password Requirements**: Minimum 6 characters
- **Account Status Management**: Active, inactive, suspended states
- **Re-authentication**: Required for sensitive operations

### 2. Data Security
- **User Data Validation**: Server-side validation
- **Audit Logging**: Track all user actions
- **Permission-based Access**: Role-based data access
- **Secure File Uploads**: Firebase Storage integration

### 3. Error Security
- **No Sensitive Data Exposure**: Error messages don't reveal sensitive information
- **Rate Limiting**: Protection against brute force attacks
- **Input Sanitization**: All user inputs are validated and sanitized

## Usage Examples

### 1. User Registration
```typescript
import { useAuth } from '../context/AuthContext';

const { register } = useAuth();

const handleRegister = async () => {
  try {
    const user = await register({
      email: 'user@example.com',
      password: 'password123',
      firstName: 'John',
      lastName: 'Doe',
      phone: '+1234567890',
      role: 'personal',
      dateOfBirth: '1990-01-01',
      gender: 'male',
      emergencyContact: {
        name: 'Jane Doe',
        phone: '+1234567891',
        relationship: 'Spouse'
      }
    });
    console.log('User registered:', user);
  } catch (error) {
    console.error('Registration failed:', error.message);
  }
};
```

### 2. User Login
```typescript
const { login } = useAuth();

const handleLogin = async () => {
  try {
    const user = await login('user@example.com', 'password123');
    console.log('User logged in:', user);
  } catch (error) {
    console.error('Login failed:', error.message);
  }
};
```

### 3. Database Operations
```typescript
import { firebaseService } from '../services/FirebaseService';

// Get user's bookings
const bookings = await firebaseService.getBookingsByUserId(userId);

// Create a new booking
const bookingId = await firebaseService.createBooking({
  userId: currentUser.id,
  gymId: 'gym123',
  gymName: 'Community Gym',
  barangay: 'Barangay Name',
  barangayId: 'barangay123',
  startDateTime: '2024-01-01T10:00:00Z',
  endDateTime: '2024-01-01T12:00:00Z',
  status: 'pending_approval',
  amount: 100
});

// Get gym statistics
const stats = await firebaseService.getGymStats('gym123');
```

## File Structure

```
src/
├── config/
│   └── firebase.ts              # Firebase configuration
├── context/
│   └── AuthContext.tsx          # Authentication context
├── services/
│   └── FirebaseService.ts       # Database operations
├── screens/
│   ├── LoginScreen.tsx          # Login interface
│   ├── RegisterScreen.tsx       # Registration interface
│   └── ForgotPasswordScreen.tsx # Password reset interface
├── types/
│   └── index.ts                 # TypeScript interfaces
├── utils/
│   └── errorHandler.ts          # Error handling utilities
└── navigation/
    └── AppNavigator.tsx         # Navigation setup
```

## Next Steps

1. **Firestore Security Rules**: Implement proper security rules for data protection
2. **Offline Support**: Add offline data synchronization
3. **Push Notifications**: Implement FCM for real-time notifications
4. **Analytics**: Add user behavior tracking
5. **Performance Optimization**: Implement data caching and pagination

## Testing

The implementation includes comprehensive error handling and validation. Test the following scenarios:

1. **Registration**: Valid/invalid email, weak passwords, duplicate emails
2. **Login**: Wrong credentials, disabled accounts, network errors
3. **Password Reset**: Invalid emails, network failures
4. **Database Operations**: Permission errors, network timeouts
5. **Form Validation**: Empty fields, invalid formats

## Support

For issues or questions regarding the authentication and database implementation, refer to:
- Firebase Documentation: https://firebase.google.com/docs
- React Native Firebase: https://rnfirebase.io/
- TypeScript Documentation: https://www.typescriptlang.org/docs/
