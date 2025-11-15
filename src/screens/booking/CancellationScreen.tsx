import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
  ActivityIndicator,
  TextInput,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { firebaseService } from '../../services/FirebaseService';
import { cancellationService } from '../../services/CancellationService';
import { db } from '../../config/firebase';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { bookingConfigService } from '../../services/BookingConfigurationService';
import { BookingData } from '../../services/FirebaseService';

interface CancellationReason {
  id: string;
  title: string;
  description: string;
  icon: string;
}

const CANCELLATION_REASONS: CancellationReason[] = [
  {
    id: 'health_issues',
    title: 'Health Issues',
    description: 'Feeling unwell or health concerns',
    icon: 'sick',
  },
  {
    id: 'schedule_conflict',
    title: 'Schedule Conflict',
    description: 'I have a conflicting appointment',
    icon: 'schedule',
  },
  {
    id: 'emergency',
    title: 'Emergency',
    description: 'Unexpected emergency or urgent matter',
    icon: 'emergency',
  },
  {
    id: 'transportation',
    title: 'Transportation Issues',
    description: 'No transportation available',
    icon: 'directions-car',
  },
  {
    id: 'change_of_plans',
    title: 'Change of Plans',
    description: 'Decided to do something else',
    icon: 'swap-horiz',
  },
  {
    id: 'other',
    title: 'Other Reason',
    description: 'Please specify in the additional notes',
    icon: 'more-horiz',
  },
];

const CancellationScreen: React.FC = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const { darkMode } = useApp();
  const { user } = useAuth();
  const { booking } = route.params as { booking: BookingData };
  
  const [selectedReason, setSelectedReason] = useState<string>('');
  const [additionalNotes, setAdditionalNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const [showConfirmationModal, setShowConfirmationModal] = useState(false);
  const [cancellationFee, setCancellationFee] = useState<{
    canCancel: boolean;
    feePercentage: number;
    feeAmount: number;
    refundAmount: number;
    reason?: string;
  } | null>(null);
  const [showResultModal, setShowResultModal] = useState(false);
  const [resultMessage, setResultMessage] = useState('');
  const [isAutoCancellation, setIsAutoCancellation] = useState(false);

  // Load cancellation fee information on component mount
  useEffect(() => {
    const loadCancellationFee = async () => {
      try {
        const feeResult = await bookingConfigService.calculateCancellationFee(booking);
        setCancellationFee(feeResult);
      } catch (error) {
        console.error('Error loading cancellation fee:', error);
      }
    };

    loadCancellationFee();
  }, [booking]);

  const handleReasonSelection = (reasonId: string) => {
    setSelectedReason(reasonId);
    setShowDropdown(false);
  };

  const getSelectedReasonText = () => {
    const reason = CANCELLATION_REASONS.find(r => r.id === selectedReason);
    return reason ? reason.title : 'Select a reason';
  };

  const handleContinue = () => {
    if (!selectedReason) {
      Alert.alert('Selection Required', 'Please select a reason for cancellation.');
      return;
    }
    setShowConfirmationModal(true);
  };

  const handleConfirmCancellation = async () => {
    const selectedReasonData = CANCELLATION_REASONS.find(r => r.id === selectedReason);
    if (!selectedReasonData) return;

    let finalReason = selectedReasonData.title;
    if (selectedReason === 'other' && additionalNotes.trim()) {
      finalReason = `Other: ${additionalNotes.trim()}`;
    } else if (additionalNotes.trim()) {
      finalReason = `${selectedReasonData.title} - ${additionalNotes.trim()}`;
    }

    setShowConfirmationModal(false);
    await performCancellation(finalReason);
  };

  const performCancellation = async (reason: string) => {
    if (!user) {
      Alert.alert('Error', 'User not authenticated');
      return;
    }

    try {
      setLoading(true);
      
      // Use the new cancellation service
      const result = await cancellationService.cancelBooking(
        booking,
        reason,
        user.id,
        user.email,
        user.name || user.email
      );

      if (!result.success) {
        Alert.alert('Cannot Cancel', result.message, [{ text: 'OK' }]);
        return;
      }

      // Set the result message and type
      setResultMessage(result.message);
      setIsAutoCancellation(result.type === 'auto_cancelled');
      setShowResultModal(true);
    } catch (error) {
      console.error('Error processing cancellation:', error);
      Alert.alert(
        'Error',
        'Failed to process cancellation. Please try again.',
        [{ text: 'OK' }]
      );
    } finally {
      setLoading(false);
    }
  };

  const getBookingDateTime = (booking: BookingData) => {
    if (booking.startDateTime && booking.endDateTime) {
      try {
        const startDate = new Date(booking.startDateTime);
        const endDate = new Date(booking.endDateTime);
        
        if (!isNaN(startDate.getTime()) && !isNaN(endDate.getTime())) {
          return {
            date: startDate.toLocaleDateString('en-US', {
              year: 'numeric',
              month: 'short',
              day: 'numeric',
            }),
            time: `${startDate.toLocaleTimeString('en-US', {
              hour: '2-digit',
              minute: '2-digit',
            })} - ${endDate.toLocaleTimeString('en-US', {
              hour: '2-digit',
              minute: '2-digit',
            })}`
          };
        }
      } catch (error) {
        console.warn('Error parsing startDateTime/endDateTime:', error);
      }
    }

    let dateStr = 'Date not available';
    let timeStr = 'Time not available';

    if (booking.date) {
      try {
        const date = new Date(booking.date);
        if (!isNaN(date.getTime())) {
          dateStr = date.toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
          });
        }
      } catch (error) {
        console.warn('Error parsing date field:', error);
      }
    } else if (booking.startDate) {
      try {
        const date = new Date(booking.startDate);
        if (!isNaN(date.getTime())) {
          dateStr = date.toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
          });
        }
      } catch (error) {
        console.warn('Error parsing startDate field:', error);
      }
    }

    if (booking.startTime && booking.endTime) {
      timeStr = `${booking.startTime} - ${booking.endTime}`;
    } else if (booking.startTime) {
      timeStr = booking.startTime;
    }

    return { date: dateStr, time: timeStr };
  };

  const formatPrice = (amount: number) => {
    return new Intl.NumberFormat('en-PH', {
      style: 'currency',
      currency: 'PHP',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount);
  };

  if (loading) {
    return (
      <SafeAreaView style={[styles.container, darkMode && styles.containerDark]}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#3B82F6" />
          <Text style={[styles.loadingText, darkMode && styles.loadingTextDark]}>
            Cancelling booking...
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, darkMode && styles.containerDark]}>
      {/* Header */}
      <View style={[styles.header, darkMode && styles.headerDark]}>
        <TouchableOpacity 
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <Icon name="arrow-back" size={24} color={darkMode ? '#FFFFFF' : '#1F2937'} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, darkMode && styles.headerTitleDark]}>
          Cancel Booking
        </Text>
        <View style={styles.placeholder} />
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Booking Summary */}
        <View style={[styles.bookingSummary, darkMode && styles.bookingSummaryDark]}>
          <Text style={[styles.sectionTitle, darkMode && styles.sectionTitleDark]}>
            Booking Details
          </Text>
          <View style={styles.bookingInfo}>
            <View style={styles.bookingInfoItem}>
              <Icon name="fitness-center" size={20} color="#3B82F6" />
              <Text style={[styles.bookingInfoText, darkMode && styles.bookingInfoTextDark]}>
                {booking.gymName}
              </Text>
            </View>
            <View style={styles.bookingInfoItem}>
              <Icon name="location-on" size={20} color="#3B82F6" />
              <Text style={[styles.bookingInfoText, darkMode && styles.bookingInfoTextDark]}>
                {booking.barangay}
              </Text>
            </View>
            <View style={styles.bookingInfoItem}>
              <Icon name="event" size={20} color="#3B82F6" />
              <Text style={[styles.bookingInfoText, darkMode && styles.bookingInfoTextDark]}>
                {getBookingDateTime(booking).date}
              </Text>
            </View>
            <View style={styles.bookingInfoItem}>
              <Icon name="schedule" size={20} color="#3B82F6" />
              <Text style={[styles.bookingInfoText, darkMode && styles.bookingInfoTextDark]}>
                {getBookingDateTime(booking).time}
              </Text>
            </View>
            <View style={styles.bookingInfoItem}>
              <Icon name="attach-money" size={20} color="#3B82F6" />
              <Text style={[styles.bookingInfoText, darkMode && styles.bookingInfoTextDark]}>
                {formatPrice(booking.amount || 0)}
              </Text>
            </View>
          </View>
        </View>

        {/* Cancellation Fee Information */}
        {cancellationFee && (
          <View style={[styles.feeInfoSection, darkMode && styles.feeInfoSectionDark]}>
            <Text style={[styles.sectionTitle, darkMode && styles.sectionTitleDark]}>
              Cancellation Information
            </Text>
            
            {!cancellationFee.canCancel ? (
              <View style={[styles.feeInfoCard, styles.errorCard, darkMode && styles.feeInfoCardDark]}>
                <Icon name="error" size={24} color="#EF4444" />
                <Text style={[styles.feeInfoText, styles.errorText, darkMode && styles.feeInfoTextDark]}>
                  {cancellationFee.reason || 'Cancellation is not allowed for this booking.'}
                </Text>
              </View>
            ) : (
              <View style={[styles.feeInfoCard, darkMode && styles.feeInfoCardDark]}>
                <View style={styles.feeInfoRow}>
                  <Text style={[styles.feeInfoLabel, darkMode && styles.feeInfoLabelDark]}>
                    Cancellation Fee:
                  </Text>
                  <Text style={[styles.feeInfoValue, darkMode && styles.feeInfoValueDark]}>
                    {cancellationFee.feeAmount > 0 
                      ? `${formatPrice(cancellationFee.feeAmount)} (${cancellationFee.feePercentage}%)`
                      : 'No fee'
                    }
                  </Text>
                </View>
                <View style={styles.feeInfoRow}>
                  <Text style={[styles.feeInfoLabel, darkMode && styles.feeInfoLabelDark]}>
                    Refund Amount:
                  </Text>
                  <Text style={[styles.feeInfoValue, darkMode && styles.feeInfoValueDark]}>
                    {formatPrice(cancellationFee.refundAmount)}
                  </Text>
                </View>
                {cancellationFee.reason && (
                  <Text style={[styles.feeInfoNote, darkMode && styles.feeInfoNoteDark]}>
                    {cancellationFee.reason}
                  </Text>
                )}
              </View>
            )}
          </View>
        )}

        {/* Cancellation Reasons */}
        <View style={styles.reasonsSection}>
          <Text style={[styles.sectionTitle, darkMode && styles.sectionTitleDark]}>
            Why are you cancelling?
          </Text>
          <Text style={[styles.sectionSubtitle, darkMode && styles.sectionSubtitleDark]}>
            Please select the reason that best describes your situation:
          </Text>

          <TouchableOpacity
            style={[styles.dropdown, darkMode && styles.dropdownDark]}
            onPress={() => setShowDropdown(true)}
          >
            <Text style={[
              styles.dropdownText,
              !selectedReason && styles.dropdownPlaceholder,
              darkMode && styles.dropdownTextDark,
              !selectedReason && darkMode && styles.dropdownPlaceholderDark,
            ]}>
              {getSelectedReasonText()}
            </Text>
            <Icon name="keyboard-arrow-down" size={24} color={darkMode ? '#9CA3AF' : '#6B7280'} />
          </TouchableOpacity>
        </View>

        {/* Additional Notes */}
        {selectedReason && (
          <View style={styles.notesSection}>
            <Text style={[styles.sectionTitle, darkMode && styles.sectionTitleDark]}>
              Additional Notes (Optional)
            </Text>
            <Text style={[styles.notesLabel, darkMode && styles.notesLabelDark]}>
              Provide any additional details about your cancellation:
            </Text>
            <View style={[styles.notesInputContainer, darkMode && styles.notesInputContainerDark]}>
              <TextInput
                style={[styles.notesInput, darkMode && styles.notesInputDark]}
                placeholder="Enter additional details here..."
                placeholderTextColor={darkMode ? '#9CA3AF' : '#6B7280'}
                value={additionalNotes}
                onChangeText={setAdditionalNotes}
                multiline
                numberOfLines={4}
                textAlignVertical="top"
              />
            </View>
          </View>
        )}
      </ScrollView>

      {/* Action Buttons */}
      <View style={[styles.actionButtons, darkMode && styles.actionButtonsDark]}>
        <TouchableOpacity 
          style={styles.cancelButton}
          onPress={() => navigation.goBack()}
        >
          <Text style={styles.cancelButtonText}>Cancel</Text>
        </TouchableOpacity>
        <TouchableOpacity 
          style={[
            styles.continueButton,
            !selectedReason && styles.continueButtonDisabled
          ]}
          onPress={handleContinue}
          disabled={!selectedReason}
        >
          <Icon name="arrow-forward" size={20} color="#FFFFFF" />
          <Text style={styles.continueButtonText}>Continue</Text>
        </TouchableOpacity>
      </View>

      {/* Dropdown Modal */}
      <Modal
        visible={showDropdown}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowDropdown(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setShowDropdown(false)}
        >
          <View style={[styles.dropdownModal, darkMode && styles.dropdownModalDark]}>
            <View style={styles.dropdownHeader}>
              <Text style={[styles.dropdownTitle, darkMode && styles.dropdownTitleDark]}>
                Select Reason
              </Text>
              <TouchableOpacity onPress={() => setShowDropdown(false)}>
                <Icon name="close" size={24} color={darkMode ? '#FFFFFF' : '#1F2937'} />
              </TouchableOpacity>
            </View>
            <ScrollView style={styles.dropdownList}>
              {CANCELLATION_REASONS.map((reason) => (
                <TouchableOpacity
                  key={reason.id}
                  style={[
                    styles.dropdownItem,
                    selectedReason === reason.id && styles.dropdownItemSelected,
                    darkMode && styles.dropdownItemDark,
                    selectedReason === reason.id && darkMode && styles.dropdownItemSelectedDark,
                  ]}
                  onPress={() => handleReasonSelection(reason.id)}
                >
                  <Text style={[
                    styles.dropdownItemText,
                    selectedReason === reason.id && styles.dropdownItemTextSelected,
                    darkMode && styles.dropdownItemTextDark,
                    selectedReason === reason.id && darkMode && styles.dropdownItemTextSelectedDark,
                  ]}>
                    {reason.title}
                  </Text>
                  {selectedReason === reason.id && (
                    <Icon name="check" size={20} color="#3B82F6" />
                  )}
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Confirmation Modal */}
      <Modal
        visible={showConfirmationModal}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowConfirmationModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.confirmationModal, darkMode && styles.confirmationModalDark]}>
            <View style={styles.confirmationHeader}>
              <Icon name="warning" size={48} color="#F59E0B" />
              <Text style={[styles.confirmationTitle, darkMode && styles.confirmationTitleDark]}>
                Are you sure?
              </Text>
              <Text style={[styles.confirmationMessage, darkMode && styles.confirmationMessageDark]}>
                You are about to cancel your booking for:
              </Text>
              <Text style={[styles.bookingName, darkMode && styles.bookingNameDark]}>
                {booking.gymName}
              </Text>
              <Text style={[styles.bookingLocation, darkMode && styles.bookingLocationDark]}>
                {booking.barangay}
              </Text>
              <Text style={[styles.bookingDateTime, darkMode && styles.bookingDateTimeDark]}>
                {getBookingDateTime(booking).date} at {getBookingDateTime(booking).time}
              </Text>
            </View>

            <View style={styles.confirmationActions}>
              <TouchableOpacity 
                style={styles.confirmationCancelButton}
                onPress={() => setShowConfirmationModal(false)}
              >
                <Text style={styles.confirmationCancelButtonText}>Keep Booking</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={styles.confirmationConfirmButton}
                onPress={handleConfirmCancellation}
              >
                <Icon name="cancel" size={20} color="#FFFFFF" />
                <Text style={styles.confirmationConfirmButtonText}>Yes, Cancel Booking</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Result Modal (Customized Alert) */}
      <Modal
        visible={showResultModal}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowResultModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.confirmationModal, darkMode && styles.confirmationModalDark]}>
            <View style={styles.confirmationHeader}>
              <Icon 
                name={isAutoCancellation ? "check-circle" : "info"} 
                size={48} 
                color={isAutoCancellation ? "#10B981" : "#3B82F6"} 
              />
              <Text style={[styles.confirmationTitle, darkMode && styles.confirmationTitleDark]}>
                {isAutoCancellation ? 'Booking Cancelled' : 'Cancellation Request Sent'}
              </Text>
              <Text style={[styles.confirmationMessage, darkMode && styles.confirmationMessageDark]}>
                {resultMessage}
              </Text>
              {!isAutoCancellation && (
                <View style={styles.notificationInfo}>
                  <Icon name="notifications-active" size={20} color="#3B82F6" />
                  <Text style={[styles.notificationInfoText, darkMode && styles.notificationInfoTextDark]}>
                    You will receive a push notification when the barangay staff reviews your request.
                  </Text>
                </View>
              )}
            </View>

            <View style={styles.confirmationActions}>
              <TouchableOpacity 
                style={styles.confirmationConfirmButton}
                onPress={() => {
                  setShowResultModal(false);
                  try {
                    (navigation as any).navigate('Main', { screen: 'Bookings' });
                  } catch {
                    navigation.goBack();
                  }
                }}
              >
                <Icon name="event" size={20} color="#FFFFFF" />
                <Text style={styles.confirmationConfirmButtonText}>Back to My Bookings</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  containerDark: {
    backgroundColor: '#1F2937',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: '#6B7280',
  },
  loadingTextDark: {
    color: '#9CA3AF',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: 'white',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  headerDark: {
    backgroundColor: '#374151',
    borderBottomColor: '#4B5563',
  },
  backButton: {
    padding: 4,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1F2937',
  },
  headerTitleDark: {
    color: 'white',
  },
  placeholder: {
    width: 32,
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
  },
  bookingSummary: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 16,
    marginTop: 20,
    marginBottom: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  bookingSummaryDark: {
    backgroundColor: '#374151',
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 12,
  },
  sectionTitleDark: {
    color: 'white',
  },
  bookingInfo: {
    gap: 8,
  },
  bookingInfoItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  bookingInfoText: {
    fontSize: 14,
    color: '#1F2937',
    marginLeft: 12,
    fontWeight: '500',
  },
  bookingInfoTextDark: {
    color: 'white',
  },
  reasonsSection: {
    marginBottom: 24,
  },
  sectionSubtitle: {
    fontSize: 14,
    color: '#6B7280',
    marginBottom: 16,
  },
  sectionSubtitleDark: {
    color: '#9CA3AF',
  },
  // Dropdown styles
  dropdown: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'white',
    borderRadius: 8,
    padding: 16,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    marginBottom: 16,
  },
  dropdownDark: {
    backgroundColor: '#374151',
    borderColor: '#4B5563',
  },
  dropdownText: {
    fontSize: 16,
    color: '#1F2937',
    flex: 1,
  },
  dropdownTextDark: {
    color: 'white',
  },
  dropdownPlaceholder: {
    color: '#9CA3AF',
  },
  dropdownPlaceholderDark: {
    color: '#6B7280',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  dropdownModal: {
    backgroundColor: 'white',
    borderRadius: 12,
    width: '100%',
    maxWidth: 400,
    maxHeight: '80%',
  },
  dropdownModalDark: {
    backgroundColor: '#374151',
  },
  dropdownHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  dropdownTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1F2937',
  },
  dropdownTitleDark: {
    color: 'white',
  },
  dropdownList: {
    maxHeight: 300,
  },
  dropdownItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  dropdownItemDark: {
    borderBottomColor: '#4B5563',
  },
  dropdownItemSelected: {
    backgroundColor: '#EBF8FF',
  },
  dropdownItemSelectedDark: {
    backgroundColor: '#1E3A8A',
  },
  dropdownItemText: {
    fontSize: 16,
    color: '#1F2937',
    flex: 1,
  },
  dropdownItemTextDark: {
    color: 'white',
  },
  dropdownItemTextSelected: {
    color: '#3B82F6',
    fontWeight: '600',
  },
  dropdownItemTextSelectedDark: {
    color: '#60A5FA',
    fontWeight: '600',
  },
  notesSection: {
    marginBottom: 24,
  },
  notesLabel: {
    fontSize: 14,
    color: '#6B7280',
    marginBottom: 8,
  },
  notesLabelDark: {
    color: '#9CA3AF',
  },
  notesInputContainer: {
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 8,
    backgroundColor: 'white',
  },
  notesInputContainerDark: {
    borderColor: '#4B5563',
    backgroundColor: '#374151',
  },
  notesInput: {
    padding: 12,
    fontSize: 14,
    color: '#1F2937',
    minHeight: 100,
  },
  notesInputDark: {
    color: 'white',
  },
  actionButtons: {
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: 'white',
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },
  actionButtonsDark: {
    backgroundColor: '#374151',
    borderTopColor: '#4B5563',
  },
  cancelButton: {
    flex: 1,
    backgroundColor: '#F3F4F6',
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: 'center',
  },
  cancelButtonText: {
    color: '#6B7280',
    fontSize: 16,
    fontWeight: '600',
  },
  continueButton: {
    flex: 1,
    backgroundColor: '#3B82F6',
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
  },
  continueButtonDisabled: {
    backgroundColor: '#9CA3AF',
  },
  continueButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  // Confirmation Modal styles
  confirmationModal: {
    backgroundColor: 'white',
    borderRadius: 20,
    padding: 24,
    width: '100%',
    maxWidth: 400,
    alignItems: 'center',
  },
  confirmationModalDark: {
    backgroundColor: '#374151',
  },
  confirmationHeader: {
    alignItems: 'center',
    marginBottom: 24,
  },
  confirmationTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1F2937',
    marginTop: 16,
    marginBottom: 8,
  },
  confirmationTitleDark: {
    color: 'white',
  },
  confirmationMessage: {
    fontSize: 16,
    color: '#6B7280',
    textAlign: 'center',
    marginBottom: 16,
  },
  confirmationMessageDark: {
    color: '#9CA3AF',
  },
  bookingName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1F2937',
    textAlign: 'center',
    marginBottom: 4,
  },
  bookingNameDark: {
    color: 'white',
  },
  bookingLocation: {
    fontSize: 14,
    color: '#6B7280',
    textAlign: 'center',
    marginBottom: 4,
  },
  bookingLocationDark: {
    color: '#9CA3AF',
  },
  bookingDateTime: {
    fontSize: 14,
    color: '#6B7280',
    textAlign: 'center',
    fontWeight: '500',
  },
  bookingDateTimeDark: {
    color: '#9CA3AF',
  },
  confirmationActions: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
  },
  confirmationCancelButton: {
    flex: 1,
    backgroundColor: '#F3F4F6',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  confirmationCancelButtonText: {
    color: '#6B7280',
    fontSize: 14,
    fontWeight: '600',
  },
  confirmationConfirmButton: {
    flex: 1,
    backgroundColor: '#DC2626',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
  },
  confirmationConfirmButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  // Fee Information styles
  feeInfoSection: {
    marginBottom: 24,
  },
  feeInfoSectionDark: {
    // Dark mode styles if needed
  },
  feeInfoCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  feeInfoCardDark: {
    backgroundColor: '#374151',
    borderColor: '#4B5563',
  },
  errorCard: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
  },
  feeInfoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  feeInfoLabel: {
    fontSize: 14,
    color: '#6B7280',
    fontWeight: '500',
  },
  feeInfoLabelDark: {
    color: '#9CA3AF',
  },
  feeInfoValue: {
    fontSize: 16,
    color: '#1F2937',
    fontWeight: '600',
  },
  feeInfoValueDark: {
    color: '#F9FAFB',
  },
  feeInfoText: {
    fontSize: 14,
    color: '#374151',
    textAlign: 'center',
    marginTop: 8,
  },
  feeInfoTextDark: {
    color: '#D1D5DB',
  },
  feeInfoNote: {
    fontSize: 12,
    color: '#6B7280',
    fontStyle: 'italic',
    marginTop: 8,
  },
  notificationInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EFF6FF',
    padding: 12,
    borderRadius: 8,
    marginTop: 16,
    gap: 8,
  },
  notificationInfoText: {
    flex: 1,
    fontSize: 13,
    color: '#1E40AF',
    lineHeight: 18,
  },
  notificationInfoTextDark: {
    color: '#93C5FD',
  },
  feeInfoNoteDark: {
    color: '#9CA3AF',
  },
  errorText: {
    color: '#DC2626',
    fontWeight: '500',
  },
});

export default CancellationScreen;
