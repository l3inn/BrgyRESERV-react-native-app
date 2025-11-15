import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Modal,
  ScrollView,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation } from '@react-navigation/native';
import { useAuth } from '../../context/AuthContext';
import { useApp } from '../../context/AppContext';
import { firebaseService } from '../../services/FirebaseService';
import { Voucher } from '../../types/Payment';

const VouchersScreen: React.FC = () => {
  const navigation = useNavigation();
  const { currentUser } = useAuth();
  const { darkMode } = useApp();
  const [vouchers, setVouchers] = useState<Voucher[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedVoucher, setSelectedVoucher] = useState<Voucher | null>(null);
  const [showDetailsModal, setShowDetailsModal] = useState(false);

  useEffect(() => {
    loadVouchers();
  }, []);

  const loadVouchers = async () => {
    try {
      setLoading(true);
      const activeVouchers = await firebaseService.getActiveVouchers();
      setVouchers(activeVouchers);
    } catch (error) {
      console.error('Error loading vouchers:', error);
      Alert.alert('Error', 'Failed to load vouchers. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadVouchers();
    setRefreshing(false);
  };

  const formatPrice = (price: number) => {
    if (price === null || price === undefined) return '₱0.00';
    return new Intl.NumberFormat('en-PH', {
      style: 'currency',
      currency: 'PHP',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(price);
  };

  const formatDate = (dateString: string) => {
    if (!dateString) return 'Not available';
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return 'Invalid date';
    return date.toLocaleDateString('en-US', {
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
      const maxDiscountText = voucher.maxDiscount 
        ? ` (max ${formatPrice(voucher.maxDiscount)})` 
        : '';
      return `${voucher.value}% off${maxDiscountText}`;
    } else {
      return `${formatPrice(voucher.value)} off`;
    }
  };

  const isExpiringSoon = (endDate: string) => {
    if (!endDate) return false;
    const expiryDate = new Date(endDate).getTime();
    const now = new Date().getTime();
    if (isNaN(expiryDate)) return false;
    const diff = expiryDate - now;
    const daysUntilExpiry = diff / (1000 * 60 * 60 * 24);
    return daysUntilExpiry < 7 && daysUntilExpiry > 0;
  };

  const getRemainingDays = (endDate: string) => {
    if (!endDate) return 0;
    const expiryDate = new Date(endDate).getTime();
    const now = new Date().getTime();
    if (isNaN(expiryDate)) return 0;
    const diff = expiryDate - now;
    const daysUntilExpiry = Math.ceil(diff / (1000 * 60 * 60 * 24));
    return Math.max(0, daysUntilExpiry);
  };

  const handleVoucherPress = (voucher: Voucher) => {
    setSelectedVoucher(voucher);
    setShowDetailsModal(true);
  };

  const renderVoucherItem = ({ item }: { item: Voucher }) => {
    const isExpiring = isExpiringSoon(item.endDate);
    const daysRemaining = getRemainingDays(item.endDate);
    const isNewUserVoucher = item.isNewUserVoucher || false;

    return (
      <TouchableOpacity
        style={[styles.voucherCard, darkMode ? styles.darkVoucherCard : null]}
        onPress={() => handleVoucherPress(item)}
      >
        <View style={styles.voucherHeader}>
          <View style={[styles.voucherIconContainer, darkMode ? styles.darkVoucherIconContainer : null]}>
            <Icon name={getVoucherIcon(item)} size={24} color="#3B82F6" />
          </View>
          <View style={styles.voucherTitleContainer}>
            <View style={styles.voucherTitleRow}>
              <Text style={[styles.voucherTitle, darkMode ? styles.darkVoucherTitle : null]} numberOfLines={1}>
                {item.title || item.code}
              </Text>
              {isNewUserVoucher ? (
                <View style={styles.newUserBadge}>
                  <Text style={styles.newUserBadgeText}>New User</Text>
                </View>
              ) : null}
            </View>
            <Text style={[styles.voucherCode, darkMode ? styles.darkVoucherCode : null]}>
              Code: {item.code}
            </Text>
          </View>
        </View>

        {item.description ? (
          <Text style={[styles.voucherDescription, darkMode ? styles.darkVoucherDescription : null]} numberOfLines={2}>
            {item.description}
          </Text>
        ) : null}

        <View style={styles.voucherDetails}>
          <View style={styles.discountContainer}>
            <Icon name="local-offer" size={16} color="#10B981" />
            <Text style={[styles.discountAmount, darkMode ? styles.darkDiscountAmount : null]}>
              {getVoucherDescription(item)}
            </Text>
          </View>

          {item.minAmount ? (
            <View style={styles.minAmountContainer}>
              <Icon name="attach-money" size={16} color="#6B7280" />
              <Text style={[styles.minAmountText, darkMode ? styles.darkMinAmountText : null]}>
                Min: {formatPrice(item.minAmount)}
              </Text>
            </View>
          ) : null}
        </View>

        <View style={styles.voucherFooter}>
          <View style={styles.expiryContainer}>
            <Icon name="schedule" size={14} color={isExpiring ? '#F59E0B' : '#6B7280'} />
            <Text style={[
              styles.expiryText,
              isExpiring ? styles.expiringSoonText : null,
              darkMode ? styles.darkExpiryText : null
            ]}>
              {daysRemaining === 0
                ? 'Expired'
                : isExpiring
                  ? `Expires in ${daysRemaining} day${daysRemaining !== 1 ? 's' : ''}`
                  : formatDate(item.endDate)}
            </Text>
          </View>

          {item.usageLimit ? (
            <View style={styles.usageContainer}>
              <Icon name="people" size={14} color="#6B7280" />
              <Text style={[styles.usageText, darkMode ? styles.darkUsageText : null]}>
                {item.usedCount || 0}/{item.usageLimit} used
              </Text>
            </View>
          ) : null}
        </View>
      </TouchableOpacity>
    );
  };

  const renderDetailsModal = () => {
    if (!selectedVoucher) return null;

    const eligibilityText = selectedVoucher.newUserEligibilityDays
      ? ` Available for ${selectedVoucher.newUserEligibilityDays} days after registration.`
      : '';

    return (
      <Modal
        visible={showDetailsModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowDetailsModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, darkMode ? styles.darkModalContent : null]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, darkMode ? styles.darkModalTitle : null]}>
                Voucher Details
              </Text>
              <TouchableOpacity
                onPress={() => setShowDetailsModal(false)}
                style={styles.closeButton}
              >
                <Icon name="close" size={24} color={darkMode ? '#FFFFFF' : '#111827'} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {/* Voucher Code */}
              <View style={[styles.detailCard, darkMode ? styles.darkDetailCard : null]}>
                <View style={styles.detailRow}>
                  <Icon name="confirmation-number" size={20} color="#3B82F6" />
                  <View style={styles.detailContent}>
                    <Text style={[styles.detailLabel, darkMode ? styles.darkDetailLabel : null]}>
                      Voucher Code
                    </Text>
                    <Text style={[styles.detailValue, darkMode ? styles.darkDetailValue : null]}>
                      {selectedVoucher.code}
                    </Text>
                  </View>
                </View>
              </View>

              {/* Title and Description */}
              <View style={[styles.detailCard, darkMode ? styles.darkDetailCard : null]}>
                <Text style={[styles.detailTitle, darkMode ? styles.darkDetailTitle : null]}>
                  {selectedVoucher.title || selectedVoucher.code}
                </Text>
                {selectedVoucher.description ? (
                  <Text style={[styles.detailDescription, darkMode ? styles.darkDetailDescription : null]}>
                    {selectedVoucher.description}
                  </Text>
                ) : null}
              </View>

              {/* Discount Details */}
              <View style={[styles.detailCard, darkMode ? styles.darkDetailCard : null]}>
                <Text style={[styles.sectionTitle, darkMode ? styles.darkSectionTitle : null]}>
                  Discount Details
                </Text>
                <View style={styles.discountInfoContainer}>
                  <View style={[styles.discountBadge, darkMode ? styles.darkDiscountBadge : null]}>
                    <Icon name={getVoucherIcon(selectedVoucher)} size={20} color="#3B82F6" />
                    <Text style={[styles.discountBadgeText, darkMode ? styles.darkDiscountBadgeText : null]}>
                      {getVoucherDescription(selectedVoucher)}
                    </Text>
                  </View>
                  {selectedVoucher.minAmount ? (
                    <View style={styles.requirementItem}>
                      <Icon name="info" size={16} color="#6B7280" />
                      <Text style={[styles.requirementText, darkMode ? styles.darkRequirementText : null]}>
                        Minimum booking amount: {formatPrice(selectedVoucher.minAmount)}
                      </Text>
                    </View>
                  ) : null}
                </View>
              </View>

              {/* Validity Period */}
              <View style={[styles.detailCard, darkMode ? styles.darkDetailCard : null]}>
                <Text style={[styles.sectionTitle, darkMode ? styles.darkSectionTitle : null]}>
                  Validity
                </Text>
                <View style={styles.validityRow}>
                  <Icon name="event" size={16} color="#6B7280" />
                  <View style={styles.validityInfo}>
                    <Text style={[styles.validityLabel, darkMode ? styles.darkValidityLabel : null]}>
                      Start Date
                    </Text>
                    <Text style={[styles.validityValue, darkMode ? styles.darkValidityValue : null]}>
                      {formatDate(selectedVoucher.startDate)}
                    </Text>
                  </View>
                </View>
                <View style={styles.validityRow}>
                  <Icon name="schedule" size={16} color="#6B7280" />
                  <View style={styles.validityInfo}>
                    <Text style={[styles.validityLabel, darkMode ? styles.darkValidityLabel : null]}>
                      End Date
                    </Text>
                    <Text style={[styles.validityValue, darkMode ? styles.darkValidityValue : null]}>
                      {formatDate(selectedVoucher.endDate)}
                    </Text>
                  </View>
                </View>
              </View>

              {/* Usage Information */}
              {selectedVoucher.usageLimit ? (
                <View style={[styles.detailCard, darkMode ? styles.darkDetailCard : null]}>
                  <Text style={[styles.sectionTitle, darkMode ? styles.darkSectionTitle : null]}>
                    Usage Information
                  </Text>
                  <View style={styles.usageInfoContainer}>
                    <View style={styles.usageBarContainer}>
                      <View style={[styles.usageBarBackground, darkMode ? styles.darkUsageBarBackground : null]}>
                        <View
                          style={[
                            styles.usageBarFill,
                            {
                              width: `${((selectedVoucher.usedCount || 0) / selectedVoucher.usageLimit) * 100}%`,
                            },
                          ]}
                        />
                      </View>
                    </View>
                    <Text style={[styles.usageInfoText, darkMode ? styles.darkUsageInfoText : null]}>
                      {selectedVoucher.usedCount || 0} of {selectedVoucher.usageLimit} uses
                    </Text>
                  </View>
                </View>
              ) : null}

              {/* New User Voucher Info */}
              {selectedVoucher.isNewUserVoucher ? (
                <View style={[styles.detailCard, darkMode ? styles.darkDetailCard : null]}>
                  <Text style={[styles.sectionTitle, darkMode ? styles.darkSectionTitle : null]}>
                    New User Special
                  </Text>
                  <View style={styles.newUserInfoContainer}>
                    <Icon name="new-releases" size={20} color="#10B981" />
                    <View style={styles.newUserInfoContent}>
                      <Text style={[styles.newUserInfoTitle, darkMode ? styles.darkNewUserInfoTitle : null]}>
                        Welcome Offer
                      </Text>
                      <Text style={[styles.newUserInfoText, darkMode ? styles.darkNewUserInfoText : null]}>
                        This voucher is automatically applied to new user registrations.{eligibilityText}
                      </Text>
                    </View>
                  </View>
                </View>
              ) : null}

              {/* How to Use */}
              <View style={[styles.detailCard, darkMode ? styles.darkDetailCard : null]}>
                <Text style={[styles.sectionTitle, darkMode ? styles.darkSectionTitle : null]}>
                  How to Use
                </Text>
                <View style={styles.howToUseList}>
                  <View style={styles.howToUseItem}>
                    <Icon name="check-circle" size={16} color="#10B981" />
                    <Text style={[styles.howToUseText, darkMode ? styles.darkHowToUseText : null]}>
                      Enter the voucher code during checkout
                    </Text>
                  </View>
                  <View style={styles.howToUseItem}>
                    <Icon name="check-circle" size={16} color="#10B981" />
                    <Text style={[styles.howToUseText, darkMode ? styles.darkHowToUseText : null]}>
                      Discount will be applied automatically
                    </Text>
                  </View>
                  <View style={styles.howToUseItem}>
                    <Icon name="check-circle" size={16} color="#10B981" />
                    <Text style={[styles.howToUseText, darkMode ? styles.darkHowToUseText : null]}>
                      Vouchers cannot be combined with other promotions
                    </Text>
                  </View>
                  <View style={styles.howToUseItem}>
                    <Icon name="check-circle" size={16} color="#10B981" />
                    <Text style={[styles.howToUseText, darkMode ? styles.darkHowToUseText : null]}>
                      One voucher per booking
                    </Text>
                  </View>
                </View>
              </View>
            </ScrollView>

            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={[styles.copyCodeButton, darkMode ? styles.darkCopyCodeButton : null]}
                onPress={() => {
                  Alert.alert('Copied!', `Voucher code "${selectedVoucher.code}" copied to clipboard`);
                  setShowDetailsModal(false);
                }}
              >
                <Icon name="content-copy" size={20} color="#FFFFFF" />
                <Text style={styles.copyCodeButtonText}>Copy Code</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    );
  };

  const renderEmptyState = () => (
    <View style={styles.emptyContainer}>
      <Icon name="local-offer" size={64} color="#9CA3AF" />
      <Text style={[styles.emptyTitle, darkMode ? styles.darkEmptyTitle : null]}>
        No Vouchers Available
      </Text>
      <Text style={[styles.emptyMessage, darkMode ? styles.darkEmptyMessage : null]}>
        Check back soon for new voucher offers!
      </Text>
    </View>
  );

  if (loading && !refreshing) {
    return (
      <SafeAreaView style={[styles.container, darkMode ? styles.darkContainer : null]}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#3B82F6" />
          <Text style={[styles.loadingText, darkMode ? styles.darkLoadingText : null]}>
            Loading vouchers...
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, darkMode ? styles.darkContainer : null]} edges={['top']}>
      {/* Header */}
      <View style={[styles.header, darkMode ? styles.darkHeader : null]}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <Icon name="arrow-back" size={24} color={darkMode ? '#FFFFFF' : '#111827'} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, darkMode ? styles.darkHeaderTitle : null]}>
          My Vouchers
        </Text>
        <View style={styles.headerRight} />
      </View>

      {/* Vouchers List */}
      <FlatList
        data={vouchers}
        renderItem={renderVoucherItem}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={renderEmptyState}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={['#3B82F6']}
          />
        }
      />

      {/* Details Modal */}
      {renderDetailsModal()}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  darkContainer: {
    backgroundColor: '#111827',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  darkHeader: {
    borderBottomColor: '#374151',
  },
  backButton: {
    padding: 8,
    marginLeft: -8,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#111827',
    marginLeft: 8,
  },
  darkHeaderTitle: {
    color: '#FFFFFF',
  },
  headerRight: {
    width: 40,
  },
  listContent: {
    padding: 16,
  },
  voucherCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  darkVoucherCard: {
    backgroundColor: '#1F2937',
  },
  voucherHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  voucherIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#EFF6FF',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  darkVoucherIconContainer: {
    backgroundColor: '#1E3A8A',
  },
  voucherTitleContainer: {
    flex: 1,
  },
  voucherTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  voucherTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#111827',
    flex: 1,
  },
  darkVoucherTitle: {
    color: '#FFFFFF',
  },
  newUserBadge: {
    backgroundColor: '#10B981',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
    marginLeft: 8,
  },
  newUserBadgeText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  voucherCode: {
    fontSize: 14,
    color: '#6B7280',
    fontWeight: '500',
  },
  darkVoucherCode: {
    color: '#9CA3AF',
  },
  voucherDescription: {
    fontSize: 14,
    color: '#6B7280',
    marginBottom: 12,
    lineHeight: 20,
  },
  darkVoucherDescription: {
    color: '#D1D5DB',
  },
  voucherDetails: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 12,
  },
  discountContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 16,
    marginBottom: 8,
  },
  discountAmount: {
    fontSize: 16,
    fontWeight: '600',
    color: '#10B981',
    marginLeft: 4,
  },
  darkDiscountAmount: {
    color: '#34D399',
  },
  minAmountContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  minAmountText: {
    fontSize: 14,
    color: '#6B7280',
    marginLeft: 4,
  },
  darkMinAmountText: {
    color: '#9CA3AF',
  },
  voucherFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },
  expiryContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  expiryText: {
    fontSize: 12,
    color: '#6B7280',
    marginLeft: 4,
  },
  darkExpiryText: {
    color: '#9CA3AF',
  },
  expiringSoonText: {
    color: '#F59E0B',
    fontWeight: '600',
  },
  usageContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  usageText: {
    fontSize: 12,
    color: '#6B7280',
    marginLeft: 4,
  },
  darkUsageText: {
    color: '#9CA3AF',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: '#6B7280',
  },
  darkLoadingText: {
    color: '#9CA3AF',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 64,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#111827',
    marginTop: 16,
  },
  darkEmptyTitle: {
    color: '#FFFFFF',
  },
  emptyMessage: {
    fontSize: 16,
    color: '#6B7280',
    marginTop: 8,
    textAlign: 'center',
  },
  darkEmptyMessage: {
    color: '#9CA3AF',
  },
  // Modal Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '90%',
  },
  darkModalContent: {
    backgroundColor: '#1F2937',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#111827',
  },
  darkModalTitle: {
    color: '#FFFFFF',
  },
  closeButton: {
    padding: 4,
  },
  detailCard: {
    backgroundColor: '#F9FAFB',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  darkDetailCard: {
    backgroundColor: '#111827',
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  detailContent: {
    marginLeft: 12,
    flex: 1,
  },
  detailLabel: {
    fontSize: 12,
    color: '#6B7280',
    marginBottom: 4,
  },
  darkDetailLabel: {
    color: '#9CA3AF',
  },
  detailValue: {
    fontSize: 16,
    fontWeight: '600',
    color: '#111827',
  },
  darkDetailValue: {
    color: '#FFFFFF',
  },
  detailTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#111827',
    marginBottom: 8,
  },
  darkDetailTitle: {
    color: '#FFFFFF',
  },
  detailDescription: {
    fontSize: 14,
    color: '#6B7280',
    lineHeight: 20,
  },
  darkDetailDescription: {
    color: '#D1D5DB',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#111827',
    marginBottom: 12,
  },
  darkSectionTitle: {
    color: '#FFFFFF',
  },
  discountInfoContainer: {
    gap: 12,
  },
  discountBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EFF6FF',
    borderRadius: 8,
    padding: 12,
  },
  darkDiscountBadge: {
    backgroundColor: '#1E3A8A',
  },
  discountBadgeText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#3B82F6',
    marginLeft: 8,
  },
  darkDiscountBadgeText: {
    color: '#60A5FA',
  },
  requirementItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  requirementText: {
    fontSize: 14,
    color: '#6B7280',
    marginLeft: 8,
    flex: 1,
  },
  darkRequirementText: {
    color: '#9CA3AF',
  },
  validityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  validityInfo: {
    marginLeft: 12,
    flex: 1,
  },
  validityLabel: {
    fontSize: 12,
    color: '#6B7280',
    marginBottom: 2,
  },
  darkValidityLabel: {
    color: '#9CA3AF',
  },
  validityValue: {
    fontSize: 14,
    fontWeight: '500',
    color: '#111827',
  },
  darkValidityValue: {
    color: '#FFFFFF',
  },
  usageInfoContainer: {
    gap: 8,
  },
  usageBarContainer: {
    width: '100%',
    marginBottom: 4,
  },
  usageBarBackground: {
    height: 8,
    backgroundColor: '#E5E7EB',
    borderRadius: 4,
    overflow: 'hidden',
  },
  darkUsageBarBackground: {
    backgroundColor: '#374151',
  },
  usageBarFill: {
    height: '100%',
    backgroundColor: '#3B82F6',
  },
  usageInfoText: {
    fontSize: 14,
    color: '#6B7280',
    textAlign: 'center',
  },
  darkUsageInfoText: {
    color: '#9CA3AF',
  },
  newUserInfoContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  newUserInfoContent: {
    marginLeft: 12,
    flex: 1,
  },
  newUserInfoTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#111827',
    marginBottom: 4,
  },
  darkNewUserInfoTitle: {
    color: '#FFFFFF',
  },
  newUserInfoText: {
    fontSize: 14,
    color: '#6B7280',
    lineHeight: 20,
  },
  darkNewUserInfoText: {
    color: '#D1D5DB',
  },
  howToUseList: {
    gap: 12,
  },
  howToUseItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  howToUseText: {
    fontSize: 14,
    color: '#6B7280',
    marginLeft: 8,
    flex: 1,
    lineHeight: 20,
  },
  darkHowToUseText: {
    color: '#D1D5DB',
  },
  modalFooter: {
    padding: 20,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },
  copyCodeButton: {
    backgroundColor: '#3B82F6',
    borderRadius: 12,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  darkCopyCodeButton: {
    backgroundColor: '#2563EB',
  },
  copyCodeButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
    marginLeft: 8,
  },
});

export default VouchersScreen;
