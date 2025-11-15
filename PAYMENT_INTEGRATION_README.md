# Payment Integration for React Native

This document explains how to integrate the payment system components into your React Native booking application.

## Components Overview

The payment system consists of several key components:

1. **PaymentStep** - Main payment step component that combines all payment functionality
2. **PaymentMethodSelector** - Component for selecting payment methods
3. **VoucherSelector** - Component for applying voucher codes
4. **XenditService** - Service for handling Xendit payment gateway integration

## Installation Requirements

### 1. Install Required Dependencies

```bash
npm install react-native-vector-icons
# or
yarn add react-native-vector-icons
```

### 2. Configure Vector Icons

Follow the [react-native-vector-icons setup guide](https://github.com/oblador/react-native-vector-icons) for your platform.

### 3. Install Xendit SDK (Optional)

For enhanced payment functionality, you may want to install the Xendit React Native SDK:

```bash
npm install xendit-react-native
# or
yarn add xendit-react-native
```

## Configuration

### 1. Xendit Configuration

Update the XenditService with your actual API keys:

```typescript
// In src/services/XenditService.ts
constructor() {
  this.apiKey = 'xnd_public_development_YOUR_SECRET_KEY_HERE'; // Replace with your secret key
  this.publicKey = 'xnd_public_development_YOUR_PUBLIC_KEY_HERE'; // Replace with your public key
  this.baseUrl = 'https://api.xendit.co';
  this.webhookToken = 'YOUR_WEBHOOK_TOKEN_HERE'; // Replace with your webhook token
}
```

### 2. Deep Link Configuration

For mobile payment redirects, configure deep links in your app:

**Android (android/app/src/main/AndroidManifest.xml):**
```xml
<activity
  android:name=".MainActivity"
  android:exported="true"
  android:launchMode="singleTask">
  <intent-filter>
    <action android:name="android.intent.action.VIEW" />
    <category android:name="android.intent.category.DEFAULT" />
    <category android:name="android.intent.category.BROWSABLE" />
    <data android:scheme="brgyresrv" />
  </intent-filter>
</activity>
```

**iOS (ios/YourApp/Info.plist):**
```xml
<key>CFBundleURLTypes</key>
<array>
  <dict>
    <key>CFBundleURLName</key>
    <string>brgyresrv</string>
    <key>CFBundleURLSchemes</key>
    <array>
      <string>brgyresrv</string>
    </array>
  </dict>
</array>
```

## Usage

### Basic Integration

```typescript
import React, { useState } from 'react';
import { View, StyleSheet } from 'react-native';
import PaymentStep from '../components/PaymentStep';
import { PaymentMethod, Voucher } from '../types/Payment';

const BookingScreen: React.FC = () => {
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<PaymentMethod | null>(null);
  const [appliedVoucher, setAppliedVoucher] = useState<Voucher | null>(null);
  const [appliedDiscount, setAppliedDiscount] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Your booking data
  const userInfo = {
    firstName: 'John',
    lastName: 'Doe',
    email: 'john@example.com',
    phone: '+639123456789',
    address: '123 Main St, Ormoc City',
  };

  const bookingInfo = {
    date: '2024-01-15',
    startTime: '10:00',
    endTime: '12:00',
    duration: 2,
    purpose: 'basketball',
    customPurpose: '',
    isWeeklyBooking: false,
    weeklyDuration: 4,
    bookingType: 'single',
  };

  const gym = {
    id: 'gym_123',
    name: 'Ormoc City Gymnasium',
    barangay: 'Barangay 1',
    pricePerHour: 100,
  };

  const handleMethodSelect = (method: PaymentMethod) => {
    setSelectedPaymentMethod(method);
  };

  const handleVoucherApplied = (voucher: Voucher | null, discountAmount: number) => {
    setAppliedVoucher(voucher);
    setAppliedDiscount(discountAmount);
  };

  const handlePaymentSubmit = async (paymentMethod: PaymentMethod) => {
    try {
      setIsSubmitting(true);
      
      // Your payment processing logic here
      console.log('Processing payment with method:', paymentMethod);
      
      // Handle different payment methods
      if (paymentMethod.type === 'online') {
        // Online payment will be handled by XenditService
        // The user will be redirected to payment gateway
      } else {
        // Cash payment - create booking directly
        // await createBooking();
      }
      
    } catch (error) {
      console.error('Payment error:', error);
      setErrors({ submit: 'Payment failed. Please try again.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <View style={styles.container}>
      <PaymentStep
        selectedPaymentMethod={selectedPaymentMethod}
        onMethodSelect={handleMethodSelect}
        totalAmount={calculateTotalAmount()}
        gymId={gym.id}
        bookingAmount={originalAmount}
        appliedVoucher={appliedVoucher}
        appliedDiscount={appliedDiscount}
        onVoucherApplied={handleVoucherApplied}
        onPaymentSubmit={handlePaymentSubmit}
        isSubmitting={isSubmitting}
        errors={errors}
        userInfo={userInfo}
        bookingInfo={bookingInfo}
        gym={gym}
        selectedAmenities={selectedAmenities}
        selectedCharges={selectedCharges}
        amenities={amenities}
        charges={charges}
      />
    </View>
  );
};
```

### Individual Component Usage

You can also use the components individually:

```typescript
import PaymentMethodSelector from '../components/PaymentMethodSelector';
import VoucherSelector from '../components/VoucherSelector';

// Payment method selector only
<PaymentMethodSelector
  selectedMethod={selectedMethod?.id || null}
  onMethodSelect={setSelectedMethod}
  totalAmount={totalAmount}
/>

// Voucher selector only
<VoucherSelector
  gymId={gymId}
  bookingAmount={bookingAmount}
  onVoucherApplied={handleVoucherApplied}
  appliedVoucher={appliedVoucher}
  appliedDiscount={appliedDiscount}
/>
```

## Payment Methods Supported

The system supports the following payment methods:

1. **Online Payment (Xendit)** - Credit/debit cards, e-wallets, bank transfers
2. **GCash** - Direct GCash wallet payment
3. **Bank Transfer** - Direct bank account transfer
4. **QR Code Payment** - Scan QR code with supported apps
5. **Over-the-Counter** - Pay at convenience stores
6. **Cash on Site** - Pay when arriving at the gymnasium

## Voucher System

The voucher system supports:

- **Percentage discounts** - e.g., 20% off
- **Fixed amount discounts** - e.g., ₱100 off
- **Minimum amount requirements** - e.g., minimum ₱500 booking
- **Usage limits** - e.g., 100 uses total
- **Expiration dates** - Automatic expiry handling
- **Gym-specific vouchers** - Vouchers tied to specific gyms

## Xendit Integration

### Payment Flow

1. User selects online payment method
2. System creates Xendit invoice
3. User is redirected to Xendit payment page
4. User completes payment
5. Xendit sends webhook to your server
6. System updates booking status

### Webhook Handling

Set up webhook endpoints to handle payment status updates:

```typescript
// Example webhook handler
app.post('/webhook/xendit', async (req, res) => {
  try {
    const webhookData = req.body;
    
    // Validate webhook signature
    const isValid = xenditService.validateWebhookSignature(
      JSON.stringify(webhookData),
      req.headers['x-xendit-signature'],
      process.env.XENDIT_WEBHOOK_TOKEN
    );
    
    if (!isValid) {
      return res.status(400).send('Invalid signature');
    }
    
    // Process webhook
    await xenditService.handleWebhook(webhookData);
    
    res.status(200).send('OK');
  } catch (error) {
    console.error('Webhook error:', error);
    res.status(500).send('Error');
  }
});
```

## Error Handling

The components include comprehensive error handling:

- **Network errors** - Retry mechanisms and user-friendly messages
- **Validation errors** - Real-time form validation
- **Payment errors** - Specific error messages for different failure types
- **Voucher errors** - Clear feedback for invalid or expired vouchers

## Styling

The components use a consistent design system with:

- **Colors** - Blue primary (#3b82f6), green success (#10b981), red error (#ef4444)
- **Typography** - Clear hierarchy with appropriate font weights
- **Spacing** - Consistent 16px margins and 12px padding
- **Borders** - 12px border radius for modern look
- **Shadows** - Subtle elevation for cards and buttons

## Testing

### Unit Tests

```typescript
import { render, fireEvent } from '@testing-library/react-native';
import PaymentMethodSelector from '../components/PaymentMethodSelector';

test('selects payment method correctly', () => {
  const mockOnSelect = jest.fn();
  const { getByText } = render(
    <PaymentMethodSelector
      selectedMethod={null}
      onMethodSelect={mockOnSelect}
      totalAmount={100}
    />
  );
  
  fireEvent.press(getByText('Online Payment'));
  expect(mockOnSelect).toHaveBeenCalledWith(expect.objectContaining({
    id: 'xendit_online'
  }));
});
```

### Integration Tests

Test the complete payment flow:

```typescript
test('complete payment flow', async () => {
  // Test voucher application
  // Test payment method selection
  // Test payment submission
  // Test success/failure handling
});
```

## Security Considerations

1. **API Keys** - Store Xendit API keys securely (use environment variables)
2. **Webhook Validation** - Always validate webhook signatures
3. **HTTPS** - Use HTTPS for all payment-related communications
4. **Data Encryption** - Encrypt sensitive payment data
5. **PCI Compliance** - Follow PCI DSS guidelines for card data handling

## Troubleshooting

### Common Issues

1. **Vector Icons Not Showing**
   - Ensure proper installation and linking
   - Check icon names match MaterialIcons

2. **Payment Redirect Not Working**
   - Verify deep link configuration
   - Check URL scheme registration

3. **Voucher Validation Fails**
   - Ensure Firebase service is properly configured
   - Check voucher data structure

4. **Xendit API Errors**
   - Verify API keys are correct
   - Check network connectivity
   - Review Xendit dashboard for errors

### Debug Mode

Enable debug logging:

```typescript
// In XenditService.ts
console.log('🔧 Xendit Service initialized for React Native');
console.log('🔍 Validating voucher with original amount:', originalAmount);
console.log('✅ Voucher validation successful, applying discount:', result.discountAmount);
```

## Support

For issues or questions:

1. Check the troubleshooting section above
2. Review Xendit documentation: https://docs.xendit.co/
3. Check React Native Vector Icons documentation
4. Create an issue in your project repository

## License

This payment integration is part of the BrgyRESRV project and follows the same license terms.
