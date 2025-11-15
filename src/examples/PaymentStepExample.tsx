import React, { useState } from 'react';
import {
  View,
  StyleSheet,
  SafeAreaView,
  StatusBar,
} from 'react-native';
import PaymentStep from '../components/PaymentStep';
import { PaymentMethod, Voucher } from '../types/Payment';

/**
 * Example usage of the PaymentStep component
 * This shows how to integrate the payment step into your booking flow
 */
const PaymentStepExample: React.FC = () => {
  // Payment state
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<PaymentMethod | null>(null);
  const [appliedVoucher, setAppliedVoucher] = useState<Voucher | null>(null);
  const [appliedDiscount, setAppliedDiscount] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Mock data - replace with your actual data
  const mockUserInfo = {
    firstName: 'John',
    lastName: 'Doe',
    email: 'john.doe@example.com',
    phone: '+639123456789',
    address: '123 Main Street, Ormoc City, Leyte',
  };

  const mockBookingInfo = {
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

  const mockGym = {
    id: 'gym_123',
    name: 'Ormoc City Gymnasium',
    barangay: 'Barangay 1',
    pricePerHour: 100,
  };

  const mockSelectedAmenities = {
    'Basketball': 2,
    'Sound System': 1,
  };

  const mockSelectedCharges = {
    'cleaning_fee': true,
    'security_fee': true,
  };

  const mockAmenities = [
    { id: 'amenity_1', name: 'Basketball', price: 50, stockCount: 10 },
    { id: 'amenity_2', name: 'Sound System', price: 100, stockCount: 5 },
  ];

  const mockCharges = [
    { id: 'cleaning_fee', name: 'Cleaning Fee', amount: 50, type: 'one_time', isRequired: true, status: 'active' },
    { id: 'security_fee', name: 'Security Fee', amount: 25, type: 'one_time', isRequired: false, status: 'active' },
  ];

  // Calculate total amount (this should match your booking calculation logic)
  const calculateTotalAmount = () => {
    const baseAmount = mockGym.pricePerHour * mockBookingInfo.duration;
    
    // Calculate amenities cost
    let amenitiesCost = 0;
    Object.entries(mockSelectedAmenities).forEach(([amenityName, quantity]) => {
      const amenity = mockAmenities.find(a => a.name === amenityName);
      if (amenity && quantity > 0) {
        amenitiesCost += amenity.price * quantity;
      }
    });
    
    // Calculate charges cost
    let chargesCost = 0;
    Object.entries(mockSelectedCharges).forEach(([chargeId, isSelected]) => {
      if (isSelected) {
        const charge = mockCharges.find(c => c.id === chargeId);
        if (charge && charge.status === 'active') {
          chargesCost += charge.amount;
        }
      }
    });
    
    const subtotal = baseAmount + amenitiesCost + chargesCost;
    const finalTotal = Math.max(0, subtotal - appliedDiscount);
    
    return finalTotal;
  };

  const handleMethodSelect = (method: PaymentMethod) => {
    setSelectedPaymentMethod(method);
    // Clear any payment method errors
    if (errors.paymentMethod) {
      setErrors(prev => ({ ...prev, paymentMethod: '' }));
    }
  };

  const handleVoucherApplied = (voucher: Voucher | null, discountAmount: number) => {
    setAppliedVoucher(voucher);
    setAppliedDiscount(discountAmount);
  };

  const handlePaymentSubmit = async (paymentMethod: PaymentMethod) => {
    try {
      setIsSubmitting(true);
      
      // Clear any previous errors
      setErrors({});

      // Validate payment method
      if (!paymentMethod) {
        setErrors({ paymentMethod: 'Please select a payment method' });
        return;
      }

      // Here you would typically:
      // 1. Create the booking in your backend
      // 2. Handle payment processing based on the selected method
      // 3. Navigate to success/failure screen
      
      console.log('Processing payment with method:', paymentMethod);
      console.log('Total amount:', calculateTotalAmount());
      console.log('Applied voucher:', appliedVoucher);
      console.log('Discount amount:', appliedDiscount);

      // Simulate API call
      await new Promise(resolve => setTimeout(resolve, 2000));

      // For demo purposes, show success
      console.log('Payment processed successfully!');
      
    } catch (error) {
      console.error('Payment processing error:', error);
      setErrors({ submit: 'Failed to process payment. Please try again.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#ffffff" />
      
      <PaymentStep
        selectedPaymentMethod={selectedPaymentMethod}
        onMethodSelect={handleMethodSelect}
        totalAmount={calculateTotalAmount()}
        gymId={mockGym.id}
        bookingAmount={calculateTotalAmount() + appliedDiscount} // Original amount before discount
        appliedVoucher={appliedVoucher}
        appliedDiscount={appliedDiscount}
        onVoucherApplied={handleVoucherApplied}
        onPaymentSubmit={handlePaymentSubmit}
        isSubmitting={isSubmitting}
        errors={errors}
        userInfo={mockUserInfo}
        bookingInfo={mockBookingInfo}
        gym={mockGym}
        selectedAmenities={mockSelectedAmenities}
        selectedCharges={mockSelectedCharges}
        amenities={mockAmenities}
        charges={mockCharges}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
});

export default PaymentStepExample;
