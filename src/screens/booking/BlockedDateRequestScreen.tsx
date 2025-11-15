import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Alert,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useAppContext } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import blockedDateRequestService from '../../services/BlockedDateRequestService';
import firebaseService from '../../services/FirebaseService';
import RealtimeCalendar from '../../components/RealtimeCalendar';

interface RouteParams {
  bookingId: string;
  blockedDateId: string;
  blockedDate: string;
  blockedReason: string;
}

const BlockedDateRequestScreen: React.FC = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const { isDarkMode } = useAppContext();
  const { user } = useAuth();

  const { bookingId, blockedDateId, blockedDate, blockedReason } = route.params as RouteParams;

  // State
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [activeTab, setActiveTab] = useState<'refund' | 'reschedule'>('refund');
  const [booking, setBooking] = useState<any>(null);
  const [gym, setGym] = useState<any>(null);
  const [hasPendingRequest, setHasPendingRequest] = useState(false);

  // Reschedule state
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [selectedTimeSlot, setSelectedTimeSlot] = useState<string>('');

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);

      // Check if already has pending request
      const pending = await blockedDateRequestService.hasPendingRequest(bookingId);
      setHasPendingRequest(pending);

      // Load booking data
      const bookingData = await firebaseService.getBooking(bookingId);
      setBooking(bookingData);

      if (bookingData) {
        // Load gym data
        const gymData = await firebaseService.getGym(bookingData.gymId);
        setGym(gymData);
      }
    } catch (error) {
      console.error('Error loading data:', error);
      Alert.alert('Error', 'Failed to load booking details');
    } finally {
      setLoading(false);
    }
  };

  const handleRefundRequest = () => {
    if (!booking || !user) return;

    Alert.alert(
      'Confirm Refund Request',
      `Are you sure you want to request a full refund for this booking?\n\nAmount: ₱${booking.amount?.toFixed(2)}\n\nYou will receive a full refund after admin approval.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Confirm',
          onPress: async () => {
            try {
              setSubmitting(true);

              await blockedDateRequestService.createRefundRequest(
                bookingId,
                user.uid,
                {
                  gymId: booking.gymId,
                  gymName: booking.gymName,
                  barangay: booking.barangay,
                  barangayId: booking.barangayId,
                  date: booking.date || booking.startDate,
                  startTime: booking.startTime || '',
                  endTime: booking.endTime,
                  amount: booking.amount || 0,
                },
                {
                  blockedDateId,
                  blockedDate,
                  blockedReason,
                },
                user.displayName || user.email || 'User',
                user.email || ''
              );

              Alert.alert(
                'Success',
                'Your refund request has been submitted. You will be notified once it is reviewed by the admin.',
                [
                  {
                    text: 'OK',
                    onPress: () => navigation.goBack(),
                  },
                ]
              );
            } catch (error) {
              console.error('Error submitting refund request:', error);
              Alert.alert('Error', 'Failed to submit refund request. Please try again.');
            } finally {
              setSubmitting(false);
            }
          },
        },
      ]
    );
  };

  const handleRescheduleRequest = () => {
    if (!selectedDate || !selectedTimeSlot) {
      Alert.alert('Missing Information', 'Please select both date and time for your new booking');
      return;
    }

    if (!booking || !user) return;

    const [startTime, endTime] = selectedTimeSlot.split(' - ');

    Alert.alert(
      'Confirm Reschedule Request',
      `Are you sure you want to request to reschedule your booking?\n\nNew Date: ${selectedDate}\nNew Time: ${selectedTimeSlot}\n\n✅ No extra fee will be charged\n\nYour request will be reviewed by the admin.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Confirm',
          onPress: async () => {
            try {
              setSubmitting(true);

              await blockedDateRequestService.createRescheduleRequest(
                bookingId,
                user.uid,
                {
                  gymId: booking.gymId,
                  gymName: booking.gymName,
                  barangay: booking.barangay,
                  barangayId: booking.barangayId,
                  date: booking.date || booking.startDate,
                  startTime: booking.startTime || '',
                  endTime: booking.endTime,
                  amount: booking.amount || 0,
                },
                {
                  blockedDateId,
                  blockedDate,
                  blockedReason,
                },
                {
                  date: selectedDate,
                  startTime,
                  endTime,
                },
                user.displayName || user.email || 'User',
                user.email || ''
              );

              Alert.alert(
                'Success',
                'Your reschedule request has been submitted. You will be notified once it is reviewed by the admin.',
                [
                  {
                    text: 'OK',
                    onPress: () => navigation.goBack(),
                  },
                ]
              );
            } catch (error) {
              console.error('Error submitting reschedule request:', error);
              Alert.alert('Error', 'Failed to submit reschedule request. Please try again.');
            } finally {
              setSubmitting(false);
            }
          },
        },
      ]
    );
  };

  if (loading) {
    return (
      <View style={[styles.container, styles.centerContent, isDarkMode && styles.darkContainer]}>
        <ActivityIndicator size="large" color={isDarkMode ? '#60a5fa' : '#3b82f6'} />
        <Text style={[styles.loadingText, isDarkMode && styles.darkText]}>Loading...</Text>
      </View>
    );
  }

  if (hasPendingRequest) {
    return (
      <View style={[styles.container, isDarkMode && styles.darkContainer]}>
        <View style={styles.messageContainer}>
          <Text style={styles.messageEmoji}>⏳</Text>
          <Text style={[styles.messageTitle, isDarkMode && styles.darkText]}>Request Pending</Text>
          <Text style={[styles.messageText, isDarkMode && styles.darkSubtext]}>
            You already have a pending request for this booking. Please wait for admin review.
          </Text>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <Text style={styles.backButtonText}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  if (!booking) {
    return (
      <View style={[styles.container, isDarkMode && styles.darkContainer]}>
        <View style={styles.messageContainer}>
          <Text style={styles.messageEmoji}>❌</Text>
          <Text style={[styles.messageTitle, isDarkMode && styles.darkText]}>Booking Not Found</Text>
          <Text style={[styles.messageText, isDarkMode && styles.darkSubtext]}>
            Unable to load booking details
          </Text>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <Text style={styles.backButtonText}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, isDarkMode && styles.darkContainer]}>
      <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>
        {/* Header */}
        <View style={[styles.header, isDarkMode && styles.darkCard]}>
          <Text style={[styles.headerTitle, isDarkMode && styles.darkText]}>⚠️ Booking Affected</Text>
          <Text style={[styles.headerSubtitle, isDarkMode && styles.darkSubtext]}>
            Your booking date is no longer available
          </Text>
        </View>

        {/* Booking Details */}
        <View style={[styles.card, isDarkMode && styles.darkCard]}>
          <Text style={[styles.cardTitle, isDarkMode && styles.darkText]}>Booking Details</Text>
          <View style={styles.detailRow}>
            <Text style={[styles.detailLabel, isDarkMode && styles.darkSubtext]}>Gym:</Text>
            <Text style={[styles.detailValue, isDarkMode && styles.darkText]}>{booking.gymName}</Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={[styles.detailLabel, isDarkMode && styles.darkSubtext]}>Original Date:</Text>
            <Text style={[styles.detailValue, isDarkMode && styles.darkText]}>{blockedDate}</Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={[styles.detailLabel, isDarkMode && styles.darkSubtext]}>Time:</Text>
            <Text style={[styles.detailValue, isDarkMode && styles.darkText]}>
              {booking.startTime} - {booking.endTime}
            </Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={[styles.detailLabel, isDarkMode && styles.darkSubtext]}>Amount Paid:</Text>
            <Text style={[styles.detailValue, styles.amountText, isDarkMode && styles.darkText]}>
              ₱{booking.amount?.toFixed(2)}
            </Text>
          </View>
          <View style={[styles.reasonBox, isDarkMode && styles.darkReasonBox]}>
            <Text style={[styles.reasonLabel, isDarkMode && styles.darkSubtext]}>Reason for blocking:</Text>
            <Text style={[styles.reasonText, isDarkMode && styles.darkText]}>{blockedReason}</Text>
          </View>
        </View>

        {/* Tabs */}
        <View style={[styles.tabContainer, isDarkMode && styles.darkCard]}>
          <TouchableOpacity
            style={[
              styles.tab,
              activeTab === 'refund' && styles.activeTab,
              isDarkMode && activeTab === 'refund' && styles.darkActiveTab,
            ]}
            onPress={() => setActiveTab('refund')}
          >
            <Text
              style={[
                styles.tabText,
                activeTab === 'refund' && styles.activeTabText,
                isDarkMode && styles.darkText,
              ]}
            >
              💰 Request Refund
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.tab,
              activeTab === 'reschedule' && styles.activeTab,
              isDarkMode && activeTab === 'reschedule' && styles.darkActiveTab,
            ]}
            onPress={() => setActiveTab('reschedule')}
          >
            <Text
              style={[
                styles.tabText,
                activeTab === 'reschedule' && styles.activeTabText,
                isDarkMode && styles.darkText,
              ]}
            >
              📅 Reschedule (Free)
            </Text>
          </TouchableOpacity>
        </View>

        {/* Tab Content */}
        {activeTab === 'refund' ? (
          <View style={[styles.card, isDarkMode && styles.darkCard]}>
            <Text style={[styles.cardTitle, isDarkMode && styles.darkText]}>Full Refund</Text>
            <Text style={[styles.cardText, isDarkMode && styles.darkSubtext]}>
              You will receive a full refund of <Text style={styles.highlight}>₱{booking.amount?.toFixed(2)}</Text> after admin approval.
            </Text>
            <View style={[styles.infoBox, isDarkMode && styles.darkInfoBox]}>
              <Text style={[styles.infoText, isDarkMode && styles.darkSubtext]}>
                • Refund will be processed within 7-14 business days{'\n'}
                • You will be notified once approved{'\n'}
                • Your booking will be cancelled
              </Text>
            </View>
            <TouchableOpacity
              style={[styles.submitButton, submitting && styles.disabledButton]}
              onPress={handleRefundRequest}
              disabled={submitting}
            >
              {submitting ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.submitButtonText}>Submit Refund Request</Text>
              )}
            </TouchableOpacity>
          </View>
        ) : (
          <View style={[styles.card, isDarkMode && styles.darkCard]}>
            <Text style={[styles.cardTitle, isDarkMode && styles.darkText]}>Free Reschedule</Text>
            <View style={[styles.badge, isDarkMode && styles.darkBadge]}>
              <Text style={styles.badgeText}>✅ No Extra Fee</Text>
            </View>
            <Text style={[styles.cardText, isDarkMode && styles.darkSubtext]}>
              Select a new date and time for your booking. No additional charges will apply.
            </Text>

            {gym && (
              <View style={styles.calendarContainer}>
                <RealtimeCalendar
                  gym={gym}
                  selectedDate={selectedDate}
                  onDateSelect={setSelectedDate}
                  selectedTimeSlot={selectedTimeSlot}
                  onTimeSlotSelect={setSelectedTimeSlot}
                />
              </View>
            )}

            <TouchableOpacity
              style={[
                styles.submitButton,
                (submitting || !selectedDate || !selectedTimeSlot) && styles.disabledButton,
              ]}
              onPress={handleRescheduleRequest}
              disabled={submitting || !selectedDate || !selectedTimeSlot}
            >
              {submitting ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.submitButtonText}>Submit Reschedule Request</Text>
              )}
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f9fafb',
  },
  darkContainer: {
    backgroundColor: '#111827',
  },
  centerContent: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
  },
  header: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
    marginBottom: 16,
    alignItems: 'center',
  },
  darkCard: {
    backgroundColor: '#1f2937',
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 8,
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#6b7280',
    textAlign: 'center',
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
    marginBottom: 16,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#111827',
    marginBottom: 16,
  },
  cardText: {
    fontSize: 14,
    color: '#6b7280',
    lineHeight: 20,
    marginBottom: 16,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  detailLabel: {
    fontSize: 14,
    color: '#6b7280',
    fontWeight: '500',
  },
  detailValue: {
    fontSize: 14,
    color: '#111827',
    fontWeight: '600',
  },
  amountText: {
    color: '#059669',
  },
  reasonBox: {
    backgroundColor: '#fef3c7',
    padding: 12,
    borderRadius: 8,
    marginTop: 8,
  },
  darkReasonBox: {
    backgroundColor: '#78350f',
  },
  reasonLabel: {
    fontSize: 12,
    color: '#92400e',
    fontWeight: '600',
    marginBottom: 4,
  },
  reasonText: {
    fontSize: 14,
    color: '#78350f',
  },
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 4,
    marginBottom: 16,
  },
  tab: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    borderRadius: 8,
  },
  activeTab: {
    backgroundColor: '#3b82f6',
  },
  darkActiveTab: {
    backgroundColor: '#2563eb',
  },
  tabText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#6b7280',
  },
  activeTabText: {
    color: '#fff',
  },
  infoBox: {
    backgroundColor: '#eff6ff',
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
  },
  darkInfoBox: {
    backgroundColor: '#1e3a8a',
  },
  infoText: {
    fontSize: 13,
    color: '#1e40af',
    lineHeight: 20,
  },
  highlight: {
    fontWeight: '700',
    color: '#059669',
  },
  badge: {
    backgroundColor: '#d1fae5',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    alignSelf: 'flex-start',
    marginBottom: 12,
  },
  darkBadge: {
    backgroundColor: '#065f46',
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#065f46',
  },
  calendarContainer: {
    marginVertical: 16,
  },
  submitButton: {
    backgroundColor: '#3b82f6',
    borderRadius: 8,
    paddingVertical: 14,
    alignItems: 'center',
  },
  disabledButton: {
    opacity: 0.5,
  },
  submitButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: '#6b7280',
  },
  darkText: {
    color: '#f9fafb',
  },
  darkSubtext: {
    color: '#9ca3af',
  },
  messageContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  messageEmoji: {
    fontSize: 64,
    marginBottom: 16,
  },
  messageTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 8,
  },
  messageText: {
    fontSize: 14,
    color: '#6b7280',
    textAlign: 'center',
    marginBottom: 24,
  },
  backButton: {
    backgroundColor: '#3b82f6',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  backButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
  },
});

export default BlockedDateRequestScreen;

