import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  ActivityIndicator,
  Modal,
  Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useAppContext } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { firebaseService } from '../../services/FirebaseService';
import { bookingConfigService } from '../../services/BookingConfigurationService';
import { BookingData } from '../../services/FirebaseService';
import { Gym } from '../../types';
import RealtimeCalendar from '../../components/RealtimeCalendar';

const { width } = Dimensions.get('window');

interface RouteParams {
  booking: BookingData;
}

const RescheduleBookingScreen: React.FC = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const { isDarkMode } = useAppContext();
  const { user } = useAuth();
  
  const { booking } = route.params as RouteParams;
  
  // State
  const [loading, setLoading] = useState(false);
  const [gym, setGym] = useState<Gym | null>(null);
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [selectedTimeSlot, setSelectedTimeSlot] = useState<string>('');
  const [reason, setReason] = useState<string>('');
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [availableTimeSlots, setAvailableTimeSlots] = useState<string[]>([]);
  const [checkingAvailability, setCheckingAvailability] = useState(false);
  const [rescheduleValidation, setRescheduleValidation] = useState<{
    canReschedule: boolean;
    remainingReschedules: number;
    minHoursBefore: number;
    fee: number;
    reason?: string;
  } | null>(null);
  
  // Time slots (6-hour slots from 6 AM to 6 PM)
  const timeSlots = [
    '06:00', '08:00', '10:00', '12:00', '14:00', '16:00'
  ];

  useEffect(() => {
    loadGymData();
    loadRescheduleValidation();
  }, []);

  const loadRescheduleValidation = async () => {
    try {
      // Get current reschedule count (this would need to be implemented in FirebaseService)
      const currentReschedules = 0; // TODO: Get actual reschedule count from booking history
      
      const newDateTime = new Date(); // This will be updated when user selects new date/time
      const validation = await bookingConfigService.validateReschedule(booking, newDateTime, currentReschedules);
      setRescheduleValidation(validation);
    } catch (error) {
      console.error('Error loading reschedule validation:', error);
    }
  };

  useEffect(() => {
    if (selectedDate) {
      checkAvailability();
    }
  }, [selectedDate]);

  const loadGymData = async () => {
    try {
      setLoading(true);
      const gymData = await firebaseService.getGymById(booking.gymId);
      setGym(gymData);
    } catch (error) {
      console.error('Error loading gym data:', error);
      Alert.alert('Error', 'Failed to load gym information. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const checkAvailability = async () => {
    if (!selectedDate) return;
    
    setCheckingAvailability(true);
    try {
      // Mock availability check - in real implementation, this would check Firebase
      // For now, we'll assume all slots are available
      setAvailableTimeSlots(timeSlots);
    } catch (error) {
      console.error('Error checking availability:', error);
      Alert.alert('Error', 'Failed to check availability. Please try again.');
    } finally {
      setCheckingAvailability(false);
    }
  };

  const handleDateSelect = (date: string) => {
    setSelectedDate(date);
    setSelectedTimeSlot(''); // Reset time slot when date changes
    setShowDatePicker(false);
  };

  const handleTimeSelect = (time: string) => {
    setSelectedTimeSlot(time);
    setShowTimePicker(false);
  };

  const calculateEndTime = (startTime: string): string => {
    const [hours, minutes] = startTime.split(':').map(Number);
    const endHours = hours + 2; // 2-hour duration
    return `${endHours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  const formatTime = (timeString: string) => {
    const [hours, minutes] = timeString.split(':');
    const hour = parseInt(hours);
    const ampm = hour >= 12 ? 'PM' : 'AM';
    const displayHour = hour % 12 || 12;
    return `${displayHour}:${minutes} ${ampm}`;
  };

  const handleReschedule = async () => {
    if (!selectedDate || !selectedTimeSlot) {
      Alert.alert('Missing Information', 'Please select both date and time for your reschedule.');
      return;
    }

    const endTime = calculateEndTime(selectedTimeSlot);
    
    Alert.alert(
      'Confirm Reschedule',
      `Are you sure you want to reschedule your booking?\n\nNew Date: ${formatDate(selectedDate)}\nNew Time: ${formatTime(selectedTimeSlot)} - ${formatTime(endTime)}\nReschedule Fee: ₱${(rescheduleValidation?.fee || 0).toFixed(2)}`,
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Confirm', 
          style: 'default',
          onPress: async () => {
            setLoading(true);
            try {
              await firebaseService.rescheduleBooking(
                booking.id,
                selectedDate,
                selectedTimeSlot,
                endTime,
                rescheduleValidation?.fee || 0,
                reason || 'User requested reschedule'
              );
              
              Alert.alert(
                'Reschedule Successful',
                'Your booking has been rescheduled successfully!',
                [
                  {
                    text: 'OK',
                    onPress: () => navigation.goBack()
                  }
                ]
              );
            } catch (error) {
              console.error('Error rescheduling booking:', error);
              Alert.alert('Error', 'Failed to reschedule booking. Please try again.');
            } finally {
              setLoading(false);
            }
          }
        }
      ]
    );
  };

  const isFormValid = selectedDate && selectedTimeSlot;

  // Show error if rescheduling is not allowed
  if (rescheduleValidation && !rescheduleValidation.canReschedule) {
    return (
      <SafeAreaView style={[styles.container, isDarkMode && styles.containerDark]}>
        <View style={styles.errorContainer}>
          <Icon name="error" size={48} color="#EF4444" />
          <Text style={[styles.errorTitle, isDarkMode && styles.errorTitleDark]}>
            Cannot Reschedule
          </Text>
          <Text style={[styles.errorMessage, isDarkMode && styles.errorMessageDark]}>
            {rescheduleValidation.reason || 'This booking cannot be rescheduled.'}
          </Text>
          <TouchableOpacity 
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <Text style={styles.backButtonText}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, isDarkMode && styles.containerDark]}>
      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
        {/* Current Booking Info */}
        <View style={[styles.section, isDarkMode && styles.sectionDark]}>
          <Text style={[styles.sectionTitle, isDarkMode && styles.sectionTitleDark]}>
            Current Booking
          </Text>
          <View style={[styles.bookingCard, isDarkMode && styles.bookingCardDark]}>
            <View style={styles.bookingHeader}>
              <Text style={[styles.gymName, isDarkMode && styles.gymNameDark]}>
                {booking.gymName}
              </Text>
              <Text style={[styles.barangay, isDarkMode && styles.barangayDark]}>
                {booking.barangay}
              </Text>
            </View>
            <View style={styles.bookingDetails}>
              <View style={styles.detailRow}>
                <Icon name="event" size={16} color="#6B7280" />
                <Text style={[styles.detailText, isDarkMode && styles.detailTextDark]}>
                  {formatDate(booking.date || booking.startDate || '')}
                </Text>
              </View>
              <View style={styles.detailRow}>
                <Icon name="schedule" size={16} color="#6B7280" />
                <Text style={[styles.detailText, isDarkMode && styles.detailTextDark]}>
                  {formatTime(booking.startTime || '')} - {formatTime(booking.endTime || '')}
                </Text>
              </View>
              <View style={styles.detailRow}>
                <Icon name="attach-money" size={16} color="#6B7280" />
                <Text style={[styles.detailText, isDarkMode && styles.detailTextDark]}>
                  ₱{booking.amount?.toFixed(2) || '0.00'}
                </Text>
              </View>
            </View>
          </View>
        </View>

        {/* Reschedule Fee Notice */}
        <View style={[styles.feeNotice, isDarkMode && styles.feeNoticeDark]}>
          <Icon name="info" size={20} color="#F59E0B" />
          <View style={styles.feeNoticeContent}>
            <Text style={[styles.feeNoticeTitle, isDarkMode && styles.feeNoticeTitleDark]}>
              Reschedule Fee
            </Text>
            <Text style={[styles.feeNoticeText, isDarkMode && styles.feeNoticeTextDark]}>
              A reschedule fee of ₱{(rescheduleValidation?.fee || 0).toFixed(2)} will be charged.
            </Text>
          </View>
        </View>

        {/* New Date Selection */}
        <View style={[styles.section, isDarkMode && styles.sectionDark]}>
          <Text style={[styles.sectionTitle, isDarkMode && styles.sectionTitleDark]}>
            Select New Date
          </Text>
          <TouchableOpacity
            style={[styles.dateButton, isDarkMode && styles.dateButtonDark]}
            onPress={() => setShowDatePicker(true)}
          >
            <Icon name="calendar-today" size={20} color="#3B82F6" />
            <Text style={[styles.dateButtonText, isDarkMode && styles.dateButtonTextDark]}>
              {selectedDate ? formatDate(selectedDate) : 'Tap to select date'}
            </Text>
            <Icon name="chevron-right" size={20} color="#6B7280" />
          </TouchableOpacity>
        </View>

        {/* New Time Selection */}
        {selectedDate && (
          <View style={[styles.section, isDarkMode && styles.sectionDark]}>
            <Text style={[styles.sectionTitle, isDarkMode && styles.sectionTitleDark]}>
              Select New Time
            </Text>
            <TouchableOpacity
              style={[styles.timeButton, isDarkMode && styles.timeButtonDark]}
              onPress={() => setShowTimePicker(true)}
            >
              <Icon name="schedule" size={20} color="#3B82F6" />
              <Text style={[styles.timeButtonText, isDarkMode && styles.timeButtonTextDark]}>
                {selectedTimeSlot ? `${formatTime(selectedTimeSlot)} - ${formatTime(calculateEndTime(selectedTimeSlot))}` : 'Tap to select time'}
              </Text>
              <Icon name="chevron-right" size={20} color="#6B7280" />
            </TouchableOpacity>
          </View>
        )}

        {/* Reason (Optional) */}
        <View style={[styles.section, isDarkMode && styles.sectionDark]}>
          <Text style={[styles.sectionTitle, isDarkMode && styles.sectionTitleDark]}>
            Reason for Reschedule (Optional)
          </Text>
          <TextInput
            style={[styles.reasonInput, isDarkMode && styles.reasonInputDark]}
            placeholder="Enter reason for rescheduling..."
            placeholderTextColor={isDarkMode ? '#9CA3AF' : '#6B7280'}
            value={reason}
            onChangeText={setReason}
            multiline
            numberOfLines={3}
          />
        </View>

        {/* Cost Summary */}
        {isFormValid && (
          <View style={[styles.section, isDarkMode && styles.sectionDark]}>
            <Text style={[styles.sectionTitle, isDarkMode && styles.sectionTitleDark]}>
              Cost Summary
            </Text>
            <View style={[styles.costCard, isDarkMode && styles.costCardDark]}>
              <View style={styles.costRow}>
                <Text style={[styles.costLabel, isDarkMode && styles.costLabelDark]}>
                  Original Booking
                </Text>
                <Text style={[styles.costValue, isDarkMode && styles.costValueDark]}>
                  ₱{booking.amount?.toFixed(2) || '0.00'}
                </Text>
              </View>
              <View style={styles.costRow}>
                <Text style={[styles.costLabel, isDarkMode && styles.costLabelDark]}>
                  Reschedule Fee (10%)
                </Text>
                <Text style={[styles.costValue, isDarkMode && styles.costValueDark]}>
                  ₱{(rescheduleValidation?.fee || 0).toFixed(2)}
                </Text>
              </View>
              <View style={[styles.costRow, styles.totalRow]}>
                <Text style={[styles.totalLabel, isDarkMode && styles.totalLabelDark]}>
                  Total to Pay
                </Text>
                <Text style={[styles.totalValue, isDarkMode && styles.totalValueDark]}>
                  ₱{(rescheduleValidation?.fee || 0).toFixed(2)}
                </Text>
              </View>
            </View>
          </View>
        )}
      </ScrollView>

      {/* Fixed Bottom Button */}
      <View style={[styles.bottomContainer, isDarkMode && styles.bottomContainerDark]}>
        <TouchableOpacity
          style={[
            styles.rescheduleButton,
            !isFormValid && styles.rescheduleButtonDisabled
          ]}
          onPress={handleReschedule}
          disabled={!isFormValid || loading}
        >
          {loading ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <>
              <Icon name="update" size={20} color="#FFFFFF" />
              <Text style={styles.rescheduleButtonText}>
                Reschedule Booking (₱{(rescheduleValidation?.fee || 0).toFixed(2)})
              </Text>
            </>
          )}
        </TouchableOpacity>
      </View>

      {/* Date Picker Modal */}
      <Modal
        visible={showDatePicker}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setShowDatePicker(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, isDarkMode && styles.modalContentDark]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, isDarkMode && styles.modalTitleDark]}>
                Select Date
              </Text>
              <TouchableOpacity onPress={() => setShowDatePicker(false)}>
                <Icon name="close" size={24} color={isDarkMode ? '#FFFFFF' : '#1F2937'} />
              </TouchableOpacity>
            </View>
            {gym ? (
              <RealtimeCalendar
                gym={gym}
                onDateSelect={handleDateSelect}
                selectedDate={selectedDate}
              />
            ) : (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color="#3B82F6" />
                <Text style={[styles.loadingText, isDarkMode && styles.loadingTextDark]}>
                  Loading gym information...
                </Text>
              </View>
            )}
          </View>
        </View>
      </Modal>

      {/* Time Picker Modal */}
      <Modal
        visible={showTimePicker}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setShowTimePicker(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, isDarkMode && styles.modalContentDark]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, isDarkMode && styles.modalTitleDark]}>
                Select Time
              </Text>
              <TouchableOpacity onPress={() => setShowTimePicker(false)}>
                <Icon name="close" size={24} color={isDarkMode ? '#FFFFFF' : '#1F2937'} />
              </TouchableOpacity>
            </View>
            <View style={styles.timeSlotsContainer}>
              {checkingAvailability ? (
                <View style={styles.loadingContainer}>
                  <ActivityIndicator size="large" color="#3B82F6" />
                  <Text style={[styles.loadingText, isDarkMode && styles.loadingTextDark]}>
                    Checking availability...
                  </Text>
                </View>
              ) : (
                <View style={styles.timeSlotsGrid}>
                  {timeSlots.map((time) => (
                    <TouchableOpacity
                      key={time}
                      style={[
                        styles.timeSlot,
                        selectedTimeSlot === time && styles.timeSlotSelected,
                        isDarkMode && styles.timeSlotDark,
                        selectedTimeSlot === time && isDarkMode && styles.timeSlotSelectedDark
                      ]}
                      onPress={() => handleTimeSelect(time)}
                    >
                      <Text style={[
                        styles.timeSlotText,
                        selectedTimeSlot === time && styles.timeSlotTextSelected,
                        isDarkMode && styles.timeSlotTextDark,
                        selectedTimeSlot === time && isDarkMode && styles.timeSlotTextSelectedDark
                      ]}>
                        {formatTime(time)}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}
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
  scrollView: {
    flex: 1,
  },
  section: {
    margin: 16,
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 16,
  },
  sectionDark: {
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
  bookingCard: {
    backgroundColor: '#F3F4F6',
    borderRadius: 8,
    padding: 12,
  },
  bookingCardDark: {
    backgroundColor: '#4B5563',
  },
  bookingHeader: {
    marginBottom: 8,
  },
  gymName: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 4,
  },
  gymNameDark: {
    color: 'white',
  },
  barangay: {
    fontSize: 14,
    color: '#6B7280',
  },
  barangayDark: {
    color: '#9CA3AF',
  },
  bookingDetails: {
    gap: 8,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  detailText: {
    fontSize: 14,
    color: '#6B7280',
  },
  detailTextDark: {
    color: '#9CA3AF',
  },
  feeNotice: {
    flexDirection: 'row',
    backgroundColor: '#FEF3C7',
    margin: 16,
    padding: 16,
    borderRadius: 8,
    alignItems: 'flex-start',
    gap: 12,
  },
  feeNoticeDark: {
    backgroundColor: '#451A03',
  },
  feeNoticeContent: {
    flex: 1,
  },
  feeNoticeTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#92400E',
    marginBottom: 4,
  },
  feeNoticeTitleDark: {
    color: '#FCD34D',
  },
  feeNoticeText: {
    fontSize: 14,
    color: '#92400E',
    lineHeight: 20,
  },
  feeNoticeTextDark: {
    color: '#FCD34D',
  },
  dateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EBF8FF',
    padding: 16,
    borderRadius: 8,
    gap: 12,
  },
  dateButtonDark: {
    backgroundColor: '#1E3A8A',
  },
  dateButtonText: {
    flex: 1,
    fontSize: 16,
    color: '#1F2937',
  },
  dateButtonTextDark: {
    color: 'white',
  },
  timeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EBF8FF',
    padding: 16,
    borderRadius: 8,
    gap: 12,
  },
  timeButtonDark: {
    backgroundColor: '#1E3A8A',
  },
  timeButtonText: {
    flex: 1,
    fontSize: 16,
    color: '#1F2937',
  },
  timeButtonTextDark: {
    color: 'white',
  },
  reasonInput: {
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    color: '#1F2937',
    textAlignVertical: 'top',
  },
  reasonInputDark: {
    borderColor: '#4B5563',
    backgroundColor: '#374151',
    color: 'white',
  },
  costCard: {
    backgroundColor: '#F3F4F6',
    borderRadius: 8,
    padding: 16,
  },
  costCardDark: {
    backgroundColor: '#4B5563',
  },
  costRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  costLabel: {
    fontSize: 14,
    color: '#6B7280',
  },
  costLabelDark: {
    color: '#9CA3AF',
  },
  costValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1F2937',
  },
  costValueDark: {
    color: 'white',
  },
  totalRow: {
    borderTopWidth: 1,
    borderTopColor: '#D1D5DB',
    paddingTop: 8,
    marginTop: 8,
  },
  totalLabel: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#1F2937',
  },
  totalLabelDark: {
    color: 'white',
  },
  totalValue: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#059669',
  },
  totalValueDark: {
    color: '#10B981',
  },
  bottomContainer: {
    backgroundColor: 'white',
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },
  bottomContainerDark: {
    backgroundColor: '#374151',
    borderTopColor: '#4B5563',
  },
  rescheduleButton: {
    backgroundColor: '#3B82F6',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    borderRadius: 8,
    gap: 8,
  },
  rescheduleButtonDisabled: {
    backgroundColor: '#9CA3AF',
  },
  rescheduleButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    backgroundColor: 'white',
    borderRadius: 20,
    padding: 20,
    width: '100%',
    maxHeight: '80%',
  },
  modalContentDark: {
    backgroundColor: '#374151',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1F2937',
  },
  modalTitleDark: {
    color: 'white',
  },
  timeSlotsContainer: {
    minHeight: 200,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 40,
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: '#6B7280',
  },
  loadingTextDark: {
    color: '#9CA3AF',
  },
  timeSlotsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  timeSlot: {
    backgroundColor: '#F3F4F6',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    minWidth: (width - 80) / 2,
  },
  timeSlotDark: {
    backgroundColor: '#4B5563',
    borderColor: '#6B7280',
  },
  timeSlotSelected: {
    backgroundColor: '#3B82F6',
    borderColor: '#3B82F6',
  },
  timeSlotSelectedDark: {
    backgroundColor: '#1D4ED8',
    borderColor: '#1D4ED8',
  },
  timeSlotText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#6B7280',
    textAlign: 'center',
  },
  timeSlotTextDark: {
    color: '#9CA3AF',
  },
  timeSlotTextSelected: {
    color: '#FFFFFF',
  },
  timeSlotTextSelectedDark: {
    color: '#FFFFFF',
  },
  // Error styles
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  errorTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1F2937',
    marginTop: 16,
    marginBottom: 8,
  },
  errorTitleDark: {
    color: '#F9FAFB',
  },
  errorMessage: {
    fontSize: 16,
    color: '#6B7280',
    textAlign: 'center',
    marginBottom: 24,
  },
  errorMessageDark: {
    color: '#9CA3AF',
  },
  backButton: {
    backgroundColor: '#3B82F6',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  backButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
});

export default RescheduleBookingScreen;

