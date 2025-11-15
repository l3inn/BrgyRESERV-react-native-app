import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { PaymentMethod } from '../types/Payment';

interface PaymentMethodSelectorProps {
  selectedMethod: string | null;
  onMethodSelect: (method: PaymentMethod) => void;
  totalAmount: number;
}

const PaymentMethodSelector: React.FC<PaymentMethodSelectorProps> = ({
  selectedMethod,
  onMethodSelect,
  totalAmount,
}) => {
  const [showDetails, setShowDetails] = useState<string | null>(null);

  const paymentMethods: PaymentMethod[] = [
    {
      id: 'xendit_online',
      name: 'Online Payment',
      description: 'Pay instantly using credit/debit cards, e-wallets, or bank transfers',
      icon: 'credit-card',
      type: 'online',
      processingTime: 'Instant',
      fees: 'Processing fee may apply',
      isRecommended: true,
      isAvailable: true,
    },
    {
      id: 'gcash',
      name: 'GCash',
      description: 'Pay using your GCash mobile wallet',
      icon: 'smartphone',
      type: 'online',
      processingTime: 'Instant',
      fees: 'No additional fees',
      isAvailable: true,
    },
    {
      id: 'bank_transfer',
      name: 'Bank Transfer',
      description: 'Transfer directly from your bank account',
      icon: 'account-balance',
      type: 'online',
      processingTime: '1-3 business days',
      fees: 'Bank transfer fees may apply',
      isAvailable: true,
    },
    {
      id: 'qr_code',
      name: 'QR Code Payment',
      description: 'Scan QR code to pay with any supported app',
      icon: 'qr-code',
      type: 'online',
      processingTime: 'Instant',
      fees: 'No additional fees',
      isAvailable: true,
    },
    {
      id: 'over_counter',
      name: 'Over-the-Counter',
      description: 'Pay at convenience stores, banks, or payment centers',
      icon: 'store',
      type: 'online',
      processingTime: 'Up to 24 hours',
      fees: 'Convenience fee may apply',
      isAvailable: true,
    },
    {
      id: 'cash_on_site',
      name: 'Cash Payment On-Site',
      description: 'Pay in cash when you arrive at the gymnasium',
      icon: 'store',
      type: 'cash',
      processingTime: 'Pay on arrival',
      fees: 'No processing fees',
      isAvailable: true,
      unavailableReason: 'Subject to gym approval',
    },
  ];

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('en-PH', {
      style: 'currency',
      currency: 'PHP',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(price);
  };

  const handleMethodSelect = (method: PaymentMethod) => {
    if (!method.isAvailable) {
      Alert.alert('Payment Method Unavailable', method.unavailableReason || 'This payment method is currently unavailable.');
      return;
    }
    onMethodSelect(method);
  };

  const getStatusIcon = (method: PaymentMethod) => {
    if (!method.isAvailable) {
      return <Icon name="error" size={20} color="#ef4444" />;
    }
    if (selectedMethod === method.id) {
      return <Icon name="check-circle" size={20} color="#10b981" />;
    }
    return null;
  };

  const getProcessingTimeColor = (time: string) => {
    if (time === 'Instant') return '#10b981';
    if (time.includes('24 hours') || time.includes('business days')) return '#f59e0b';
    return '#3b82f6';
  };

  const getMethodDetails = (methodId: string) => {
    const details: Record<string, string[]> = {
      xendit_online: [
        '• Supports major credit/debit cards (Visa, Mastercard, JCB)',
        '• E-wallets: GCash, PayMaya, GrabPay',
        '• Bank transfers from major Philippine banks',
        '• Secure payment processing with 256-bit SSL encryption',
      ],
      gcash: [
        '• Direct payment from your GCash wallet',
        '• Instant confirmation and receipt',
        '• Supports GCash QR code scanning',
      ],
      bank_transfer: [
        '• Supported banks: BPI, BDO, Metrobank, UnionBank, etc.',
        '• Online banking or mobile app transfer',
        '• May require 1-3 business days for verification',
      ],
      qr_code: [
        '• Compatible with GCash, PayMaya, and other QR-enabled apps',
        '• Scan and pay instantly',
        '• No need to enter payment details manually',
      ],
      over_counter: [
        '• Pay at 7-Eleven, Cebuana Lhuillier, MLhuillier',
        '• Bayad Center, SM Bills Payment, Robinsons',
        '• Bring payment reference number',
      ],
      cash_on_site: [
        '• Pay directly at the gymnasium',
        '• Subject to staff availability and approval',
        '• Booking may be cancelled if payment is not made',
        '• Please bring exact change when possible',
      ],
    };
    return details[methodId] || [];
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Choose Payment Method</Text>
          <Text style={styles.subtitle}>
            Total Amount: <Text style={styles.amount}>{formatPrice(totalAmount)}</Text>
          </Text>
        </View>
        <View style={styles.securityBadge}>
          <Icon name="security" size={16} color="#10b981" />
          <Text style={styles.securityText}>Secure Payment</Text>
        </View>
      </View>

      <ScrollView style={styles.methodsContainer} showsVerticalScrollIndicator={false}>
        {paymentMethods.map((method) => (
          <TouchableOpacity
            key={method.id}
            style={[
              styles.methodCard,
              selectedMethod === method.id && styles.selectedMethodCard,
              !method.isAvailable && styles.disabledMethodCard,
            ]}
            onPress={() => handleMethodSelect(method)}
            disabled={!method.isAvailable}
            activeOpacity={0.7}
          >
            {/* Recommended Badge */}
            {method.isRecommended && (
              <View style={styles.recommendedBadge}>
                <Text style={styles.recommendedText}>Recommended</Text>
              </View>
            )}

            {/* Status Icon */}
            <View style={styles.statusIcon}>
              {getStatusIcon(method)}
            </View>

            <View style={styles.methodContent}>
              {/* Method Icon */}
              <View style={[
                styles.methodIcon,
                selectedMethod === method.id && styles.selectedMethodIcon,
              ]}>
                <Icon
                  name={method.icon}
                  size={24}
                  color={selectedMethod === method.id ? '#3b82f6' : '#6b7280'}
                />
              </View>

              {/* Method Details */}
              <View style={styles.methodDetails}>
                <Text style={styles.methodName}>{method.name}</Text>
                <Text style={styles.methodDescription}>{method.description}</Text>

                {/* Processing Time and Fees */}
                <View style={styles.methodInfo}>
                  <View style={styles.processingTime}>
                    <Icon name="schedule" size={12} color="#9ca3af" />
                    <Text style={[styles.processingTimeText, { color: getProcessingTimeColor(method.processingTime) }]}>
                      {method.processingTime}
                    </Text>
                  </View>
                  {method.fees && (
                    <Text style={styles.feesText}>{method.fees}</Text>
                  )}
                </View>

                {/* Unavailable Reason */}
                {!method.isAvailable && method.unavailableReason && (
                  <View style={styles.unavailableReason}>
                    <Text style={styles.unavailableText}>{method.unavailableReason}</Text>
                  </View>
                )}
              </View>
            </View>

            {/* Method Type Badge and Details Toggle */}
            <View style={styles.methodFooter}>
              <View style={[
                styles.typeBadge,
                method.type === 'online' ? styles.onlineBadge : styles.cashBadge,
              ]}>
                <Text style={[
                  styles.typeBadgeText,
                  method.type === 'online' ? styles.onlineBadgeText : styles.cashBadgeText,
                ]}>
                  {method.type === 'online' ? 'Online Payment' : 'Cash Payment'}
                </Text>
              </View>

              <TouchableOpacity
                onPress={() => setShowDetails(showDetails === method.id ? null : method.id)}
                style={styles.detailsButton}
              >
                <Text style={styles.detailsButtonText}>
                  {showDetails === method.id ? 'Hide Details' : 'More Info'}
                </Text>
              </TouchableOpacity>
            </View>

            {/* Expanded Details */}
            {showDetails === method.id && (
              <View style={styles.expandedDetails}>
                {getMethodDetails(method.id).map((detail, index) => (
                  <Text key={index} style={styles.detailText}>{detail}</Text>
                ))}
              </View>
            )}
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Security Notice */}
      <View style={styles.securityNotice}>
        <Icon name="security" size={20} color="#10b981" style={styles.securityIcon} />
        <View style={styles.securityContent}>
          <Text style={styles.securityTitle}>Secure Payment Processing</Text>
          <Text style={styles.securityDescription}>
            All online payments are processed securely through Xendit, a certified payment processor. 
            Your payment information is encrypted and never stored on our servers.
          </Text>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 24,
  },
  title: {
    fontSize: 18,
    fontWeight: '600',
    color: '#111827',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 14,
    color: '#6b7280',
  },
  amount: {
    fontWeight: '600',
    color: '#3b82f6',
  },
  securityBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f0fdf4',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  securityText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#10b981',
    marginLeft: 4,
  },
  methodsContainer: {
    flex: 1,
  },
  methodCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#e5e7eb',
    padding: 16,
    marginBottom: 16,
    position: 'relative',
  },
  selectedMethodCard: {
    borderColor: '#3b82f6',
    backgroundColor: '#eff6ff',
  },
  disabledMethodCard: {
    backgroundColor: '#f9fafb',
    opacity: 0.6,
  },
  recommendedBadge: {
    position: 'absolute',
    top: -8,
    right: -8,
    backgroundColor: '#3b82f6',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  recommendedText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '500',
  },
  statusIcon: {
    position: 'absolute',
    top: 16,
    right: 16,
  },
  methodContent: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  methodIcon: {
    width: 48,
    height: 48,
    borderRadius: 8,
    backgroundColor: '#f3f4f6',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  selectedMethodIcon: {
    backgroundColor: '#dbeafe',
  },
  methodDetails: {
    flex: 1,
  },
  methodName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#111827',
    marginBottom: 4,
  },
  methodDescription: {
    fontSize: 14,
    color: '#6b7280',
    marginBottom: 8,
    lineHeight: 20,
  },
  methodInfo: {
    marginBottom: 8,
  },
  processingTime: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  processingTimeText: {
    fontSize: 12,
    fontWeight: '500',
    marginLeft: 4,
  },
  feesText: {
    fontSize: 12,
    color: '#9ca3af',
  },
  unavailableReason: {
    backgroundColor: '#fef2f2',
    padding: 8,
    borderRadius: 8,
    marginTop: 8,
  },
  unavailableText: {
    fontSize: 12,
    color: '#dc2626',
  },
  methodFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#e5e7eb',
  },
  typeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  onlineBadge: {
    backgroundColor: '#f0fdf4',
  },
  cashBadge: {
    backgroundColor: '#fefce8',
  },
  typeBadgeText: {
    fontSize: 12,
    fontWeight: '500',
  },
  onlineBadgeText: {
    color: '#10b981',
  },
  cashBadgeText: {
    color: '#f59e0b',
  },
  detailsButton: {
    paddingVertical: 4,
  },
  detailsButtonText: {
    fontSize: 12,
    color: '#3b82f6',
    fontWeight: '500',
  },
  expandedDetails: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#e5e7eb',
  },
  detailText: {
    fontSize: 12,
    color: '#6b7280',
    marginBottom: 4,
    lineHeight: 16,
  },
  securityNotice: {
    flexDirection: 'row',
    backgroundColor: '#f9fafb',
    borderRadius: 12,
    padding: 16,
    marginTop: 16,
  },
  securityIcon: {
    marginRight: 12,
    marginTop: 2,
  },
  securityContent: {
    flex: 1,
  },
  securityTitle: {
    fontSize: 14,
    fontWeight: '500',
    color: '#111827',
    marginBottom: 4,
  },
  securityDescription: {
    fontSize: 12,
    color: '#6b7280',
    lineHeight: 16,
  },
});

export default PaymentMethodSelector;
