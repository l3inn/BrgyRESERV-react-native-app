import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Alert,
  ActivityIndicator,
  TouchableOpacity,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { PaymentMethod, Voucher } from '../types/Payment';
import { xenditService } from '../services/XenditService';
import { firebaseService } from '../services/FirebaseService';
import PaymentMethodSelector from './PaymentMethodSelector';
import VoucherSelector from './VoucherSelector';

interface PaymentStepProps {
  selectedPaymentMethod: PaymentMethod | null;
  onMethodSelect: (method: PaymentMethod) => void;
  totalAmount: number;
  gymId: string;
  bookingAmount: number;
  appliedVoucher: Voucher | null;
  appliedDiscount: number;
  onVoucherApplied: (voucher: Voucher | null, discountAmount: number) => void;
  onPaymentSubmit: (paymentMethod: PaymentMethod) => void;
  isSubmitting: boolean;
  errors: Record<string, string>;
  // Additional props for booking context
  userInfo: {
    firstName: string;
    lastName: string;
    email: string;
    phone: string;
    address: string;
  };
  bookingInfo: {
    date: string;
    startTime: string;
    endTime: string;
    duration: number;
    purpose: string;
    customPurpose: string;
    isWeeklyBooking: boolean;
    weeklyDuration: number;
    bookingType: string;
  };
  gym: {
    id: string;
    name: string;
    barangay: string;
    pricePerHour: number;
  };
  selectedAmenities: Record<string, number>;
  selectedCharges: Record<string, boolean>;
  amenities: any[];
  charges: any[];
}

const PaymentStep: React.FC<PaymentStepProps> = ({
  selectedPaymentMethod,
  onMethodSelect,
  totalAmount,
  gymId,
  bookingAmount,
  appliedVoucher,
  appliedDiscount,
  onVoucherApplied,
  onPaymentSubmit,
  isSubmitting,
  errors,
  userInfo,
  bookingInfo,
  gym,
  selectedAmenities,
  selectedCharges,
  amenities,
  charges,
}) => {
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('en-PH', {
      style: 'currency',
      currency: 'PHP',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(price);
  };

  const calculateOriginalAmount = () => {
    const baseAmount = (gym.pricePerHour || 0) * (bookingInfo.duration || 0);
    
    // Calculate amenities cost
    let amenitiesCost = 0;
    Object.entries(selectedAmenities).forEach(([amenityName, quantity]) => {
      const amenity = amenities.find(a => a.name === amenityName);
      if (amenity && quantity > 0) {
        amenitiesCost += (amenity.price || 0) * quantity;
      }
    });
    
    // Calculate charges cost
    let chargesCost = 0;
    Object.entries(selectedCharges).forEach(([chargeId, isSelected]) => {
      if (isSelected) {
        const charge = charges.find(c => c.id === chargeId);
        if (charge && charge.status === 'active') {
          if (charge.type === 'hourly') {
            chargesCost += charge.amount * (bookingInfo.duration || 1);
          } else if (charge.type === 'one_time') {
            chargesCost += charge.amount;
          }
        }
      }
    });
    
    const subtotal = baseAmount + amenitiesCost + chargesCost;
    
    // Calculate original amount based on booking type
    let originalAmount = subtotal;
    
    if (bookingInfo.isWeeklyBooking) {
      originalAmount = subtotal * bookingInfo.weeklyDuration;
    }
    
    return originalAmount;
  };

  const handlePaymentSubmit = async () => {
    if (!selectedPaymentMethod) {
      Alert.alert('Payment Method Required', 'Please select a payment method to continue.');
      return;
    }

    try {
      setIsProcessingPayment(true);

      if (selectedPaymentMethod.type === 'online') {
        await handleOnlinePayment();
      } else {
        // For cash payments, proceed with booking creation
        onPaymentSubmit(selectedPaymentMethod);
      }
    } catch (error) {
      console.error('Error processing payment:', error);
      Alert.alert('Payment Error', 'Failed to process payment. Please try again.');
    } finally {
      setIsProcessingPayment(false);
    }
  };

  const handleOnlinePayment = async () => {
    try {
      if (!selectedPaymentMethod || !gym) return;

      const redirectUrls = xenditService.getRedirectUrls('temp_booking_id'); // Will be updated after booking creation
      
      // Create Xendit payment invoice
      let description = `Gymnasium booking - ${gym.name}`;
      
      if (bookingInfo.isWeeklyBooking) {
        description += ` (Weekly booking for ${bookingInfo.weeklyDuration} weeks starting ${bookingInfo.date})`;
      } else {
        description += ` on ${bookingInfo.date}`;
      }
      
      const paymentRequest = {
        externalId: `booking_temp_${Date.now()}`,
        payerEmail: userInfo.email,
        description: description,
        amount: totalAmount,
        currency: 'PHP',
        successRedirectUrl: redirectUrls.successUrl,
        failureRedirectUrl: redirectUrls.failureUrl,
        customerName: `${userInfo.firstName} ${userInfo.lastName}`,
        customerAddress: userInfo.address,
        customerPhone: userInfo.phone,
        shouldSendEmail: true,
        paymentMethods: selectedPaymentMethod.id === 'xendit_online' ? undefined : [selectedPaymentMethod.id.toUpperCase()]
      };

      const invoice = await xenditService.createInvoice(paymentRequest);

      // Open payment URL in external browser
      await xenditService.openPaymentUrl(invoice.invoice_url);

      // Show success message
      Alert.alert(
        'Payment Redirected',
        'You have been redirected to complete your payment. Please complete the payment and return to the app.',
        [
          {
            text: 'OK',
            onPress: () => {
              // You might want to navigate to a payment status screen here
              console.log('Payment initiated, user should complete payment');
            }
          }
        ]
      );

    } catch (error) {
      console.error('Error creating payment:', error);
      Alert.alert('Payment Error', 'Failed to create payment. Please try again.');
    }
  };

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      <View style={styles.header}>
        <Text style={styles.title}>Choose Payment Method</Text>
        <Text style={styles.subtitle}>Select how you'd like to pay for your booking</Text>
      </View>

      {/* Voucher Selector */}
      <VoucherSelector
        gymId={gymId}
        bookingAmount={calculateOriginalAmount()}
        onVoucherApplied={onVoucherApplied}
        appliedVoucher={appliedVoucher}
        appliedDiscount={appliedDiscount}
      />

      {/* Payment Method Selector */}
      <PaymentMethodSelector
        selectedMethod={selectedPaymentMethod?.id || null}
        onMethodSelect={onMethodSelect}
        totalAmount={totalAmount}
      />

      {/* Payment Method Details */}
      {selectedPaymentMethod && (
        <View style={styles.paymentSummaryContainer}>
          <View style={styles.paymentSummaryHeader}>
            <Icon name="attach-money" size={20} color="#3b82f6" />
            <Text style={styles.paymentSummaryTitle}>Payment Summary</Text>
          </View>
          
          <View style={styles.paymentBreakdown}>
            <View style={styles.paymentRow}>
              <Text style={styles.paymentLabel}>
                Base Rate ({bookingInfo.duration}h):
              </Text>
              <Text style={styles.paymentValue}>
                {formatPrice((gym.pricePerHour || 0) * bookingInfo.duration)}
              </Text>
            </View>
            
            {/* Show amenities cost if any */}
            {Object.keys(selectedAmenities).length > 0 && (
              <View style={styles.paymentRow}>
                <Text style={styles.paymentLabel}>Amenities:</Text>
                <Text style={styles.paymentValue}>
                  {formatPrice(
                    Object.entries(selectedAmenities).reduce((total, [amenityName, quantity]) => {
                      const amenity = amenities.find(a => a.name === amenityName);
                      return total + (amenity ? (amenity.price || 0) * quantity : 0);
                    }, 0)
                  )}
                </Text>
              </View>
            )}
            
            {/* Show charges cost if any */}
            {Object.keys(selectedCharges).length > 0 && (
              <View style={styles.paymentRow}>
                <Text style={styles.paymentLabel}>Additional Charges:</Text>
                <Text style={styles.paymentValue}>
                  {formatPrice(
                    Object.entries(selectedCharges).reduce((total, [chargeId, isSelected]) => {
                      if (!isSelected) return total;
                      const charge = charges.find(c => c.id === chargeId);
                      if (!charge) return total;
                      return total + (charge.type === 'hourly' ? charge.amount * bookingInfo.duration : charge.amount);
                    }, 0)
                  )}
                </Text>
              </View>
            )}
            
            {/* Show subtotal if there are additional costs or vouchers */}
            {(Object.keys(selectedAmenities).length > 0 || Object.keys(selectedCharges).length > 0 || appliedVoucher) && (
              <View style={[styles.paymentRow, styles.subtotalRow]}>
                <Text style={styles.subtotalLabel}>Subtotal:</Text>
                <Text style={styles.subtotalValue}>{formatPrice(calculateOriginalAmount())}</Text>
              </View>
            )}
            
            {/* Show voucher discount if applied */}
            {appliedVoucher && appliedDiscount > 0 && (
              <View style={styles.paymentRow}>
                <Text style={[styles.paymentLabel, styles.discountLabel]}>
                  Voucher Discount ({appliedVoucher.code}):
                </Text>
                <Text style={[styles.paymentValue, styles.discountValue]}>
                  -{formatPrice(appliedDiscount)}
                </Text>
              </View>
            )}
            
            <View style={[styles.paymentRow, styles.totalRow]}>
              <Text style={styles.totalLabel}>Total Amount:</Text>
              <Text style={styles.totalValue}>{formatPrice(totalAmount)}</Text>
            </View>
          </View>
        </View>
      )}

      {/* Error Display */}
      {errors.paymentMethod && (
        <View style={styles.errorContainer}>
          <Icon name="error" size={16} color="#ef4444" />
          <Text style={styles.errorText}>{errors.paymentMethod}</Text>
        </View>
      )}

      {/* Submit Button */}
      <View style={styles.submitContainer}>
        <TouchableOpacity
          style={[
            styles.submitButton,
            (!selectedPaymentMethod || isSubmitting || isProcessingPayment) && styles.disabledButton,
          ]}
          onPress={handlePaymentSubmit}
          disabled={!selectedPaymentMethod || isSubmitting || isProcessingPayment}
        >
          {isSubmitting || isProcessingPayment ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="small" color="#ffffff" />
              <Text style={styles.submitButtonText}>
                {selectedPaymentMethod?.type === 'online' ? 'Processing Payment...' : 'Creating Booking...'}
              </Text>
            </View>
          ) : (
            <View style={styles.submitButtonContent}>
              <Icon
                name={selectedPaymentMethod?.type === 'online' ? 'credit-card' : 'receipt'}
                size={20}
                color="#ffffff"
              />
              <Text style={styles.submitButtonText}>
                {selectedPaymentMethod?.type === 'online' ? 'Pay & Book Now' : 'Confirm Booking'}
              </Text>
            </View>
          )}
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  header: {
    paddingHorizontal: 16,
    paddingVertical: 24,
    alignItems: 'center',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#111827',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: '#6b7280',
    textAlign: 'center',
  },
  paymentSummaryContainer: {
    margin: 16,
    backgroundColor: '#eff6ff',
    borderColor: '#3b82f6',
    borderWidth: 1,
    borderRadius: 12,
    padding: 16,
  },
  paymentSummaryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  paymentSummaryTitle: {
    fontSize: 16,
    fontWeight: '500',
    color: '#111827',
    marginLeft: 8,
  },
  paymentBreakdown: {
    gap: 8,
  },
  paymentRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  paymentLabel: {
    fontSize: 14,
    color: '#6b7280',
  },
  paymentValue: {
    fontSize: 14,
    fontWeight: '500',
    color: '#111827',
  },
  subtotalRow: {
    borderTopWidth: 1,
    borderTopColor: '#d1d5db',
    paddingTop: 8,
    marginTop: 8,
  },
  subtotalLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: '#111827',
  },
  subtotalValue: {
    fontSize: 14,
    fontWeight: '500',
    color: '#111827',
  },
  discountLabel: {
    color: '#10b981',
  },
  discountValue: {
    color: '#10b981',
    fontWeight: '600',
  },
  totalRow: {
    borderTopWidth: 1,
    borderTopColor: '#3b82f6',
    paddingTop: 12,
    marginTop: 12,
  },
  totalLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#111827',
  },
  totalValue: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#3b82f6',
  },
  errorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fef2f2',
    borderColor: '#ef4444',
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    marginHorizontal: 16,
    marginBottom: 16,
  },
  errorText: {
    fontSize: 14,
    color: '#ef4444',
    marginLeft: 8,
  },
  submitContainer: {
    padding: 16,
  },
  submitButton: {
    backgroundColor: '#3b82f6',
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabledButton: {
    backgroundColor: '#9ca3af',
  },
  submitButtonContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  submitButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
  },
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
});

export default PaymentStep;
