import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  ActivityIndicator,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { Voucher, VoucherValidation } from '../types/Payment';
import { firebaseService } from '../services/FirebaseService';

interface VoucherSelectorProps {
  gymId: string;
  bookingAmount: number;
  onVoucherApplied: (voucher: Voucher | null, discountAmount: number) => void;
  appliedVoucher?: Voucher | null;
  appliedDiscount?: number;
}

const VoucherSelector: React.FC<VoucherSelectorProps> = ({
  gymId,
  bookingAmount,
  onVoucherApplied,
  appliedVoucher,
  appliedDiscount = 0,
}) => {
  const [voucherCode, setVoucherCode] = useState('');
  const [isValidating, setIsValidating] = useState(false);
  const [validation, setValidation] = useState<VoucherValidation | null>(null);
  const [availableVouchers, setAvailableVouchers] = useState<Voucher[]>([]);
  const [showAvailableVouchers, setShowAvailableVouchers] = useState(false);
  const [loadingVouchers, setLoadingVouchers] = useState(false);

  // Load available vouchers
  useEffect(() => {
    const loadAvailableVouchers = async () => {
      try {
        setLoadingVouchers(true);
        const vouchers = await firebaseService.getAvailableVouchers(gymId);
        setAvailableVouchers(vouchers);
      } catch (error) {
        console.error('Error loading available vouchers:', error);
      } finally {
        setLoadingVouchers(false);
      }
    };

    loadAvailableVouchers();
  }, [gymId]);

  const handleVoucherCodeChange = (text: string) => {
    const code = text.toUpperCase();
    setVoucherCode(code);
    
    // Clear validation when user types
    if (validation) {
      setValidation(null);
    }
  };

  const validateVoucher = async () => {
    if (!voucherCode.trim()) {
      setValidation({ isValid: false, message: 'Please enter a voucher code' });
      return;
    }

    try {
      setIsValidating(true);
      const currentUser = firebaseService.getCurrentUser();
      
      if (!currentUser) {
        setValidation({ isValid: false, message: 'You must be logged in to use vouchers' });
        return;
      }

      // Use the original booking amount (before any voucher discount) for validation
      const originalAmount = bookingAmount;
      console.log('🔍 Validating voucher with original amount:', originalAmount);

      const result = await firebaseService.validateVoucher(
        voucherCode,
        currentUser.uid || currentUser.id || '',
        gymId,
        originalAmount
      );

      setValidation(result);

      if (result.isValid && result.voucher && result.discountAmount !== undefined) {
        console.log('✅ Voucher validation successful, applying discount:', result.discountAmount);
        onVoucherApplied(result.voucher, result.discountAmount);
      } else {
        // Clear any previously applied voucher if validation fails
        onVoucherApplied(null, 0);
      }
    } catch (error) {
      console.error('Error validating voucher:', error);
      setValidation({ 
        isValid: false, 
        message: 'Error validating voucher. Please try again.' 
      });
      // Clear any previously applied voucher on error
      onVoucherApplied(null, 0);
    } finally {
      setIsValidating(false);
    }
  };

  const removeVoucher = () => {
    setVoucherCode('');
    setValidation(null);
    onVoucherApplied(null, 0);
  };

  const applyVoucherFromList = (voucher: Voucher) => {
    setVoucherCode(voucher.code);
    setShowAvailableVouchers(false);
    
    // Auto-validate the selected voucher
    setTimeout(() => {
      validateVoucher();
    }, 100);
  };

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('en-PH', {
      style: 'currency',
      currency: 'PHP',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(price);
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  const getVoucherIcon = (voucher: Voucher) => {
    return voucher.type === 'percentage' ? 'percent' : 'attach-money';
  };

  const getVoucherDescription = (voucher: Voucher) => {
    if (voucher.type === 'percentage') {
      return `${voucher.value}% off${voucher.maxDiscount ? ` (max ${formatPrice(voucher.maxDiscount)})` : ''}`;
    } else {
      return `${formatPrice(voucher.value)} off`;
    }
  };

  return (
    <View style={styles.container}>
      {/* Voucher Code Input */}
      <View style={styles.voucherInputContainer}>
        <View style={styles.voucherHeader}>
          <View style={styles.voucherTitleContainer}>
            <Icon name="local-offer" size={20} color="#3b82f6" />
            <Text style={styles.voucherTitle}>Apply Voucher Code</Text>
          </View>
          {availableVouchers.length > 0 && (
            <TouchableOpacity
              onPress={() => setShowAvailableVouchers(!showAvailableVouchers)}
              style={styles.viewVouchersButton}
            >
              <Text style={styles.viewVouchersText}>
                {showAvailableVouchers ? 'Hide' : 'View'} Available Vouchers
              </Text>
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.inputContainer}>
          <TextInput
            style={styles.voucherInput}
            value={voucherCode}
            onChangeText={handleVoucherCodeChange}
            placeholder="Enter voucher code (e.g., SAVE20)"
            placeholderTextColor="#9ca3af"
            editable={!isValidating}
            autoCapitalize="characters"
          />
          <TouchableOpacity
            style={[styles.applyButton, (!voucherCode.trim() || isValidating) && styles.disabledButton]}
            onPress={validateVoucher}
            disabled={isValidating || !voucherCode.trim()}
          >
            {isValidating ? (
              <ActivityIndicator size="small" color="#ffffff" />
            ) : (
              <Text style={styles.applyButtonText}>Apply</Text>
            )}
          </TouchableOpacity>
        </View>

        {/* Validation Message */}
        {validation && (
          <View style={[
            styles.validationMessage,
            validation.isValid ? styles.successValidation : styles.errorValidation,
          ]}>
            <Icon
              name={validation.isValid ? 'check-circle' : 'error'}
              size={16}
              color={validation.isValid ? '#10b981' : '#ef4444'}
            />
            <Text style={[
              styles.validationText,
              validation.isValid ? styles.successValidationText : styles.errorValidationText,
            ]}>
              {validation.isValid 
                ? `Voucher applied! You saved ${formatPrice(validation.discountAmount || 0)}`
                : validation.message
              }
            </Text>
          </View>
        )}

        {/* Applied Voucher Display */}
        {appliedVoucher && (
          <View style={styles.appliedVoucherContainer}>
            <View style={styles.appliedVoucherContent}>
              <View style={styles.appliedVoucherInfo}>
                <Icon name="check-circle" size={20} color="#10b981" />
                <View style={styles.appliedVoucherDetails}>
                  <Text style={styles.appliedVoucherTitle}>
                    {appliedVoucher.title || appliedVoucher.code}
                  </Text>
                  <Text style={styles.appliedVoucherDescription}>
                    {getVoucherDescription(appliedVoucher)}
                  </Text>
                </View>
              </View>
              <View style={styles.appliedVoucherAmount}>
                <Text style={styles.appliedVoucherDiscount}>
                  -{formatPrice(appliedDiscount)}
                </Text>
                <TouchableOpacity onPress={removeVoucher} style={styles.removeButton}>
                  <Text style={styles.removeButtonText}>Remove</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        )}
      </View>

      {/* Available Vouchers List */}
      {showAvailableVouchers && (
        <View style={styles.availableVouchersContainer}>
          <View style={styles.availableVouchersHeader}>
            <Icon name="local-offer" size={16} color="#3b82f6" />
            <Text style={styles.availableVouchersTitle}>Available Vouchers</Text>
          </View>
          
          {loadingVouchers ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="small" color="#3b82f6" />
              <Text style={styles.loadingText}>Loading vouchers...</Text>
            </View>
          ) : availableVouchers.length > 0 ? (
            <ScrollView style={styles.vouchersList} showsVerticalScrollIndicator={false}>
              {availableVouchers.map((voucher) => {
                const isExpiringSoon = new Date(voucher.endDate).getTime() - new Date().getTime() < 7 * 24 * 60 * 60 * 1000;
                
                return (
                  <TouchableOpacity
                    key={voucher.id}
                    style={styles.voucherItem}
                    onPress={() => applyVoucherFromList(voucher)}
                  >
                    <View style={styles.voucherItemContent}>
                      <View style={styles.voucherItemInfo}>
                        <View style={styles.voucherIconContainer}>
                          <Icon name={getVoucherIcon(voucher)} size={16} color="#3b82f6" />
                        </View>
                        <View style={styles.voucherItemDetails}>
                          <Text style={styles.voucherItemTitle}>
                            {voucher.title || voucher.code}
                          </Text>
                          <Text style={styles.voucherItemDescription}>
                            {voucher.description}
                          </Text>
                          <View style={styles.voucherItemMeta}>
                            <Text style={styles.voucherItemDiscount}>
                              {getVoucherDescription(voucher)}
                            </Text>
                            {voucher.minAmount && (
                              <Text style={styles.voucherItemMinAmount}>
                                Min: {formatPrice(voucher.minAmount)}
                              </Text>
                            )}
                          </View>
                        </View>
                      </View>
                      <View style={styles.voucherItemExpiry}>
                        <View style={styles.expiryInfo}>
                          <Icon name="schedule" size={12} color="#9ca3af" />
                          <Text style={styles.expiryText}>
                            Expires {formatDate(voucher.endDate)}
                          </Text>
                        </View>
                        {isExpiringSoon && (
                          <Text style={styles.expiringSoonText}>Expires Soon!</Text>
                        )}
                        {voucher.usageLimit && (
                          <View style={styles.usageInfo}>
                            <Icon name="people" size={12} color="#9ca3af" />
                            <Text style={styles.usageText}>
                              {voucher.usedCount}/{voucher.usageLimit} used
                            </Text>
                          </View>
                        )}
                      </View>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          ) : (
            <View style={styles.noVouchersContainer}>
              <Icon name="local-offer" size={32} color="#9ca3af" />
              <Text style={styles.noVouchersText}>No vouchers available</Text>
            </View>
          )}
        </View>
      )}

      {/* Voucher Info */}
      <View style={styles.voucherInfoContainer}>
        <Icon name="info" size={20} color="#3b82f6" style={styles.infoIcon} />
        <View style={styles.voucherInfoContent}>
          <Text style={styles.voucherInfoTitle}>Voucher Information</Text>
          <View style={styles.voucherInfoList}>
            <Text style={styles.voucherInfoItem}>• Vouchers can only be used once per booking</Text>
            <Text style={styles.voucherInfoItem}>• Discounts are applied before payment processing</Text>
            <Text style={styles.voucherInfoItem}>• Some vouchers may have minimum booking amount requirements</Text>
            <Text style={styles.voucherInfoItem}>• Vouchers cannot be combined with other promotions</Text>
          </View>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  voucherInputContainer: {
    backgroundColor: '#f9fafb',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  voucherHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  voucherTitleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  voucherTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#111827',
    marginLeft: 8,
  },
  viewVouchersButton: {
    paddingVertical: 4,
  },
  viewVouchersText: {
    fontSize: 14,
    color: '#3b82f6',
    fontWeight: '500',
  },
  inputContainer: {
    flexDirection: 'row',
    gap: 12,
  },
  voucherInput: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderWidth: 2,
    borderColor: '#e5e7eb',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    color: '#111827',
  },
  applyButton: {
    backgroundColor: '#3b82f6',
    borderRadius: 12,
    paddingHorizontal: 24,
    paddingVertical: 12,
    justifyContent: 'center',
    alignItems: 'center',
    minWidth: 80,
  },
  disabledButton: {
    backgroundColor: '#9ca3af',
  },
  applyButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
  validationMessage: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 12,
    padding: 12,
    borderRadius: 8,
  },
  successValidation: {
    backgroundColor: '#f0fdf4',
    borderColor: '#10b981',
    borderWidth: 1,
  },
  errorValidation: {
    backgroundColor: '#fef2f2',
    borderColor: '#ef4444',
    borderWidth: 1,
  },
  validationText: {
    fontSize: 14,
    fontWeight: '500',
    marginLeft: 8,
  },
  successValidationText: {
    color: '#10b981',
  },
  errorValidationText: {
    color: '#ef4444',
  },
  appliedVoucherContainer: {
    marginTop: 16,
    backgroundColor: '#f0fdf4',
    borderColor: '#10b981',
    borderWidth: 1,
    borderRadius: 8,
    padding: 16,
  },
  appliedVoucherContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  appliedVoucherInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  appliedVoucherDetails: {
    marginLeft: 12,
    flex: 1,
  },
  appliedVoucherTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#10b981',
    marginBottom: 4,
  },
  appliedVoucherDescription: {
    fontSize: 14,
    color: '#10b981',
  },
  appliedVoucherAmount: {
    alignItems: 'flex-end',
  },
  appliedVoucherDiscount: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#10b981',
    marginBottom: 4,
  },
  removeButton: {
    paddingVertical: 4,
  },
  removeButtonText: {
    fontSize: 12,
    color: '#10b981',
    textDecorationLine: 'underline',
  },
  availableVouchersContainer: {
    backgroundColor: '#ffffff',
    borderColor: '#e5e7eb',
    borderWidth: 1,
    borderRadius: 12,
    marginBottom: 16,
    overflow: 'hidden',
  },
  availableVouchersHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
    backgroundColor: '#f9fafb',
  },
  availableVouchersTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#111827',
    marginLeft: 8,
  },
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
  },
  loadingText: {
    fontSize: 14,
    color: '#6b7280',
    marginLeft: 8,
  },
  vouchersList: {
    maxHeight: 256,
  },
  voucherItem: {
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
  },
  voucherItemContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  voucherItemInfo: {
    flexDirection: 'row',
    flex: 1,
  },
  voucherIconContainer: {
    width: 32,
    height: 32,
    backgroundColor: '#eff6ff',
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  voucherItemDetails: {
    flex: 1,
  },
  voucherItemTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#111827',
    marginBottom: 4,
  },
  voucherItemDescription: {
    fontSize: 14,
    color: '#6b7280',
    marginBottom: 8,
  },
  voucherItemMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  voucherItemDiscount: {
    fontSize: 14,
    fontWeight: '500',
    color: '#3b82f6',
  },
  voucherItemMinAmount: {
    fontSize: 12,
    color: '#9ca3af',
  },
  voucherItemExpiry: {
    alignItems: 'flex-end',
  },
  expiryInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  expiryText: {
    fontSize: 12,
    color: '#9ca3af',
    marginLeft: 4,
  },
  expiringSoonText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#f59e0b',
    marginBottom: 4,
  },
  usageInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  usageText: {
    fontSize: 12,
    color: '#9ca3af',
    marginLeft: 4,
  },
  noVouchersContainer: {
    alignItems: 'center',
    padding: 32,
  },
  noVouchersText: {
    fontSize: 14,
    color: '#6b7280',
    marginTop: 8,
  },
  voucherInfoContainer: {
    flexDirection: 'row',
    backgroundColor: '#eff6ff',
    borderColor: '#3b82f6',
    borderWidth: 1,
    borderRadius: 8,
    padding: 16,
  },
  infoIcon: {
    marginRight: 12,
    marginTop: 2,
  },
  voucherInfoContent: {
    flex: 1,
  },
  voucherInfoTitle: {
    fontSize: 14,
    fontWeight: '500',
    color: '#111827',
    marginBottom: 8,
  },
  voucherInfoList: {
    gap: 4,
  },
  voucherInfoItem: {
    fontSize: 12,
    color: '#3b82f6',
    lineHeight: 16,
  },
});

export default VoucherSelector;
