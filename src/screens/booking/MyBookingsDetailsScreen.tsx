import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Share,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import QRCode from 'react-native-qrcode-svg';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useAuth } from '../../context/AuthContext';
import { useApp } from '../../context/AppContext';
import { firebaseService } from '../../services/FirebaseService';
import { BookingData } from '../../services/FirebaseService';
import { generateBookingQRCode } from '../../utils/qrCodeGenerator';

interface RouteParams {
  bookingId: string;
  booking?: BookingData;
}

const MyBookingsDetailsScreen: React.FC = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const { currentUser } = useAuth();
  const { darkMode } = useApp();
  const [booking, setBooking] = useState<BookingData | null>(null);
  const [loading, setLoading] = useState(true);
  const [gymCharges, setGymCharges] = useState<any[]>([]);
  const [chargesLoading, setChargesLoading] = useState(false);
  const [noShowCount, setNoShowCount] = useState<number>(0);
  const [qrCodeData, setQrCodeData] = useState<string>('');

  const { bookingId, booking: initialBooking } = (route.params as RouteParams) || {};

  useEffect(() => {
    if (initialBooking) {
      setBooking(initialBooking);
      setLoading(false);
    } else if (bookingId) {
      loadBookingDetails();
    }
  }, [bookingId, initialBooking]);

  // Generate QR code data whenever booking changes
  useEffect(() => {
    if (booking) {
      const qrData = generateBookingQRCode(booking);
      setQrCodeData(qrData);
    }
  }, [booking]);

  // Realtime subscribe to booking updates so status changes (e.g., approved/confirmed) reflect immediately
  useEffect(() => {
    if (!bookingId) return;
    const unsubscribe = firebaseService.onBookingSnapshot(
      bookingId,
      (b) => {
        if (b) {
          setBooking(b);
          setLoading(false);
        }
      },
      () => {}
    );
    return () => unsubscribe && unsubscribe();
  }, [bookingId]);

  useEffect(() => {
    if (currentUser?.id) {
      firebaseService.getUserById(currentUser.id)
        .then((u) => setNoShowCount(((u as any)?.noShowCount as number) || 0))
        .catch(() => setNoShowCount(0));
    }
  }, [currentUser?.id]);

  const loadBookingDetails = async () => {
    if (!bookingId || !currentUser) return;

    try {
      setLoading(true);
      const bookingData = await firebaseService.getBookingById(bookingId);
      if (bookingData) {
        setBooking(bookingData);
        if (bookingData.gymId) {
          loadGymCharges(bookingData.gymId);
        }
      }
    } catch (error) {
      console.error('Error loading booking details:', error);
      Alert.alert('Error', 'Failed to load booking details. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const loadGymCharges = async (gymId: string) => {
    try {
      setChargesLoading(true);
      const charges = await firebaseService.getCharges(gymId);
      setGymCharges(charges);
    } catch (error) {
      console.error('Error loading gym charges:', error);
    } finally {
      setChargesLoading(false);
    }
  };

  const handleShare = async () => {
    if (!booking) return;

    try {
      const shareText = `Booking Details:
Gym: ${booking.gymName}
Date: ${booking.date}
Time: ${booking.startTime} - ${booking.endTime}
Status: ${booking.status}
Total: ${formatCurrency(booking.amount)}`;

      await Share.share({
        message: shareText,
        title: 'Booking Details',
      });
    } catch (error) {
      console.error('Error sharing booking:', error);
      Alert.alert('Error', 'Failed to share booking details.');
    }
  };

  const handleCancelBooking = async () => {
    if (!booking) return;

    const isPaid = Boolean(
      (booking.payment &&
        (booking.payment.status === 'completed' ||
         booking.payment.status === 'PAID' ||
         booking.payment.status === 'paid') &&
        booking.payment.amount && booking.payment.amount > 0) ||
      (booking.amount && booking.amount > 0)
    );

    // If paid and confirmed, route to the cancellation request flow instead of direct cancel
    if ((booking.status === 'confirmed' || booking.status === 'approved') && isPaid) {
      (navigation as any).navigate('CancellationScreen', { booking });
      return;
    }

    Alert.alert(
      'Cancel Booking',
      'Are you sure you want to cancel this booking? This action cannot be undone.',
      [
        { text: 'Keep Booking', style: 'cancel' },
        {
          text: 'Cancel Booking',
          style: 'destructive',
          onPress: async () => {
            try {
              await firebaseService.cancelBooking(booking.id, 'User cancelled');
              Alert.alert('Success', 'Booking has been cancelled.');
              navigation.goBack();
            } catch (error) {
              console.error('Error cancelling booking:', error);
              Alert.alert('Error', 'Failed to cancel booking. Please try again.');
            }
          },
        },
      ]
    );
  };

  const formatDate = (dateString: string | undefined) => {
    if (!dateString) return 'Not specified';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  const formatTime = (timeString: string | undefined) => {
    if (!timeString) return 'Not specified';
    const [hours, minutes] = timeString.split(':');
    const hour = parseInt(hours);
    const ampm = hour >= 12 ? 'PM' : 'AM';
    const displayHour = hour % 12 || 12;
    return `${displayHour}:${minutes} ${ampm}`;
  };

  const formatCurrency = (amount?: number | null) => {
    const numericAmount = typeof amount === 'number' && !Number.isNaN(amount) ? amount : 0;
    return new Intl.NumberFormat('en-PH', {
      style: 'currency',
      currency: 'PHP',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(numericAmount);
  };

  const getStatusColor = (status: string) => {
    switch (status.toLowerCase()) {
      case 'confirmed':
        return '#10B981';
      case 'approved':
        return '#10B981';
      case 'in_session':
        return '#3B82F6';
      case 'checked_in':
        return '#0EA5E9';
      case 'no_show':
        return '#DC2626';
      case 'pending':
      case 'pending_approval':
      case 'pending_payment':
        return '#F59E0B';
      case 'cancelled':
        return '#EF4444';
      case 'completed':
        return '#6366F1';
      default:
        return '#6B7280';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status.toLowerCase()) {
      case 'confirmed':
        return 'check-circle';
      case 'approved':
        return 'check-circle';
      case 'in_session':
        return 'event-available';
      case 'checked_in':
        return 'login';
      case 'no_show':
        return 'report-problem';
      case 'pending':
      case 'pending_approval':
      case 'pending_payment':
        return 'schedule';
      case 'cancelled':
        return 'cancel';
      case 'completed':
        return 'done-all';
      default:
        return 'help';
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={[styles.container, darkMode && styles.darkContainer]}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#3B82F6" />
          <Text style={[styles.loadingText, darkMode && styles.darkLoadingText]}>
            Loading booking details...
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!booking) {
    return (
      <SafeAreaView style={[styles.container, darkMode && styles.darkContainer]}>
        <View style={styles.errorContainer}>
          <Icon name="error-outline" size={64} color="#EF4444" />
          <Text style={[styles.errorTitle, darkMode && styles.darkErrorTitle]}>
            Booking not found
          </Text>
          <Text style={[styles.errorText, darkMode && styles.darkErrorText]}>
            The booking you're looking for doesn't exist or has been removed.
          </Text>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <Icon name="arrow-back" size={20} color="white" />
            <Text style={styles.backButtonText}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, darkMode && styles.darkContainer]}>
      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={[styles.header, darkMode && styles.darkHeader]}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <Icon name="arrow-back" size={24} color={darkMode ? '#F9FAFB' : '#1F2937'} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, darkMode && styles.darkHeaderTitle]}>
            Booking Details
          </Text>
          <TouchableOpacity style={styles.shareButton} onPress={handleShare}>
            <Icon name="share" size={24} color={darkMode ? '#F9FAFB' : '#1F2937'} />
          </TouchableOpacity>
        </View>

        {/* Booking Status */}
        <View style={[styles.statusContainer, darkMode && styles.darkStatusContainer]}>
          <View style={styles.statusHeader}>
            <Icon
              name={getStatusIcon(booking.status)}
              size={32}
              color={getStatusColor(booking.status)}
            />
            <Text style={[styles.statusText, darkMode && styles.darkStatusText]}>
              {booking.status === 'in_session' ? 'IN SESSION' : booking.status.toUpperCase().replace(/_/g, ' ')}
            </Text>
          </View>
          {booking.cancellationStatus === 'requested' && (
            <View style={[styles.cancellationInfoBox, darkMode && styles.darkCancellationInfoBox]}>
              <Icon name="hourglass-top" size={20} color={darkMode ? '#FCD34D' : '#B45309'} />
              <View style={styles.cancellationInfoTextContainer}>
                <Text style={[styles.cancellationInfoTitle, darkMode && styles.darkCancellationInfoTitle]}>
                  Cancellation In Progress
                </Text>
                <Text style={[styles.cancellationInfoDescription, darkMode && styles.darkCancellationInfoDescription]}>
                  Your cancellation request is awaiting staff review. We will notify you once it is approved or rejected.
                </Text>
              </View>
            </View>
          )}
          {booking.cancellationStatus === 'approved' && (
            <View style={[styles.cancellationInfoBoxApproved, darkMode && styles.darkCancellationInfoBoxApproved]}>
              <Icon name="check-circle" size={20} color="#047857" />
              <View style={styles.cancellationInfoTextContainer}>
                <Text style={[styles.cancellationInfoTitle, styles.cancellationApprovedTitle]}>
                  Cancellation Approved
                </Text>
                <Text style={[styles.cancellationInfoDescription, styles.cancellationApprovedDescription]}>
                  Your cancellation request has been approved. Refund amount will follow the cancellation policy.
                </Text>
              </View>
            </View>
          )}
          {booking.cancellationStatus === 'rejected' && (
            <View style={[styles.cancellationInfoBoxRejected, darkMode && styles.darkCancellationInfoBoxRejected]}>
              <Icon name="cancel" size={20} color="#B91C1C" />
              <View style={styles.cancellationInfoTextContainer}>
                <Text style={[styles.cancellationInfoTitle, styles.cancellationRejectedTitle]}>
                  Cancellation Rejected
                </Text>
                <Text style={[styles.cancellationInfoDescription, styles.cancellationRejectedDescription]}>
                  Your cancellation request was rejected. Please check your notifications for more details.
                </Text>
              </View>
            </View>
          )}
          {booking.status === 'no_show' && (
            <Text style={[styles.statusSubtext, { color: '#DC2626' }, darkMode && styles.darkStatusSubtext]}>
              No-show warnings: {noShowCount}/3. Multiple no-shows may result in suspension.
            </Text>
          )}
          <Text style={[styles.statusSubtext, darkMode && styles.darkStatusSubtext]}>
            {(booking.status === 'confirmed' || booking.status === 'approved') && 'Your booking has been confirmed'}
            {booking.status === 'in_session' && 'You are in session. Booking will automatically complete when end time is reached.'}
            {booking.status === 'checked_in' && 'Checked in at the facility'}
            {booking.status === 'no_show' && 'You missed this reservation (No-Show)'}
            {(booking.status === 'pending' || booking.status === 'pending_approval' || booking.status === 'pending_payment') && 'Your booking is being processed'}
            {booking.status === 'cancelled' && 'This booking has been cancelled'}
            {booking.status === 'completed' && 'This booking has been completed'}
          </Text>
        </View>

        {/* Booking ID */}
        <View style={[styles.bookingIdContainer, darkMode && styles.darkBookingIdContainer]}>
          <View style={styles.bookingIdHeader}>
            <Icon
              name="confirmation-number"
              size={32}
              color="#FFFFFF"
            />
            <Text style={[styles.bookingIdText, darkMode && styles.darkBookingIdText]}>
              BOOKING ID
            </Text>
          </View>
          <Text style={[styles.bookingIdValue, darkMode && styles.darkBookingIdValue]}>
            {booking.id || bookingId || 'N/A'}
          </Text>
        </View>

        {/* Booking Information */}
        <View style={[styles.section, darkMode && styles.darkSection]}>
          <Text style={[styles.sectionTitle, darkMode && styles.darkSectionTitle]}>
            Booking Information
          </Text>
          
          <View style={styles.detailItem}>
            <Text style={[styles.detailLabel, darkMode && styles.darkDetailLabel]}>
              Gymnasium
            </Text>
            <Text style={[styles.detailValue, darkMode && styles.darkDetailValue]}>
              {booking.gymName}
            </Text>
          </View>

          <View style={styles.detailItem}>
            <Text style={[styles.detailLabel, darkMode && styles.darkDetailLabel]}>
              Location
            </Text>
            <Text style={[styles.detailValue, darkMode && styles.darkDetailValue]}>
              {booking.barangay}
            </Text>
          </View>

          <View style={styles.detailItem}>
            <Text style={[styles.detailLabel, darkMode && styles.darkDetailLabel]}>
              Date
            </Text>
            <Text style={[styles.detailValue, darkMode && styles.darkDetailValue]}>
              {formatDate(booking.date)}
            </Text>
          </View>

          <View style={styles.detailItem}>
            <Text style={[styles.detailLabel, darkMode && styles.darkDetailLabel]}>
              Time
            </Text>
            <Text style={[styles.detailValue, darkMode && styles.darkDetailValue]}>
              {formatTime(booking.startTime)} - {formatTime(booking.endTime)}
            </Text>
          </View>

          <View style={styles.detailItem}>
            <Text style={[styles.detailLabel, darkMode && styles.darkDetailLabel]}>
              Duration
            </Text>
            <Text style={[styles.detailValue, darkMode && styles.darkDetailValue]}>
              {booking.duration} hour{booking.duration !== 1 ? 's' : ''}
            </Text>
          </View>

          {booking.purpose && (
            <View style={styles.detailItem}>
              <Text style={[styles.detailLabel, darkMode && styles.darkDetailLabel]}>
                Purpose
              </Text>
              <Text style={[styles.detailValue, darkMode && styles.darkDetailValue]}>
                {booking.purpose}
              </Text>
            </View>
          )}

          {booking.notes && (
            <View style={styles.detailItem}>
              <Text style={[styles.detailLabel, darkMode && styles.darkDetailLabel]}>
                Notes
              </Text>
              <Text style={[styles.detailValue, darkMode && styles.darkDetailValue]}>
                {booking.notes}
              </Text>
            </View>
          )}
        </View>

        {/* Payment Information */}
        <View style={[styles.section, darkMode && styles.darkSection]}>
          <Text style={[styles.sectionTitle, darkMode && styles.darkSectionTitle]}>
            Payment Information
          </Text>
          
          <View style={styles.detailItem}>
            <Text style={[styles.detailLabel, darkMode && styles.darkDetailLabel]}>
              Total Amount
            </Text>
            <Text style={[styles.detailValue, styles.totalAmount, darkMode && styles.darkTotalAmount]}>
              {formatCurrency(booking.amount)}
            </Text>
          </View>

          <View style={styles.detailItem}>
            <Text style={[styles.detailLabel, darkMode && styles.darkDetailLabel]}>
              Payment Method
            </Text>
            <Text style={[styles.detailValue, darkMode && styles.darkDetailValue]}>
              {booking.paymentMethod || 'Not specified'}
            </Text>
          </View>

          <View style={styles.detailItem}>
            <Text style={[styles.detailLabel, darkMode && styles.darkDetailLabel]}>
              Payment Status
            </Text>
            <Text style={[styles.detailValue, darkMode && styles.darkDetailValue]}>
              {booking.paymentStatus ? booking.paymentStatus.charAt(0).toUpperCase() + booking.paymentStatus.slice(1) : 'Pending'}
            </Text>
          </View>
        </View>

        {/* QR Code - Show for confirmed, approved, and completed bookings */}
        {(booking.status === 'confirmed' || booking.status === 'approved' || booking.status === 'completed') && (
          <View style={[styles.section, darkMode && styles.darkSection]}>
            <Text style={[styles.sectionTitle, darkMode && styles.darkSectionTitle]}>
              Booking QR Code
            </Text>
            <View style={styles.qrContainer}>
              <QRCode
                value={qrCodeData || booking.id}
                size={200}
                color={darkMode ? '#F9FAFB' : '#1F2937'}
                backgroundColor={darkMode ? '#374151' : '#FFFFFF'}
              />
              <Text style={[styles.qrText, darkMode && styles.darkQrText]}>
                Show this QR code at the gym for check-in
              </Text>
            </View>
          </View>
        )}

        {/* Paid & confirmed notice */}
        {(() => {
          const paid = Boolean(
            (booking.payment &&
              (booking.payment.status === 'completed' ||
               booking.payment.status === 'PAID' ||
               booking.payment.status === 'paid') &&
              booking.payment.amount && booking.payment.amount > 0) ||
            (booking.amount && booking.amount > 0)
          );
          const needsRequest = (booking.status === 'confirmed' || booking.status === 'approved') && paid;
          return needsRequest ? (
            <View style={[styles.noticeBox, darkMode && styles.darkNoticeBox]}>
              <Icon name="info" size={18} color={darkMode ? '#FBBF24' : '#B45309'} />
              <Text style={[styles.noticeText, darkMode && styles.darkNoticeText]}>
                Paid & confirmed bookings require staff approval to cancel.
              </Text>
            </View>
          ) : null;
        })()}

        {/* Action Buttons */}
        <View style={styles.actionButtons}>
          {booking.status === 'pending' && (
            <TouchableOpacity
              style={styles.cancelButton}
              onPress={handleCancelBooking}
            >
              <Icon name="cancel" size={20} color="white" />
              <Text style={styles.cancelButtonText}>Cancel Booking</Text>
            </TouchableOpacity>
          )}

          {(() => {
            const paid = Boolean(
              (booking.payment &&
                (booking.payment.status === 'completed' ||
                 booking.payment.status === 'PAID' ||
                 booking.payment.status === 'paid') &&
                booking.payment.amount && booking.payment.amount > 0) ||
              (booking.amount && booking.amount > 0)
            );
            const showRequest = (booking.status === 'confirmed' || booking.status === 'approved') && paid;
            return showRequest ? (
              <TouchableOpacity
                style={styles.requestButton}
                onPress={() => (navigation as any).navigate('CancellationScreen', { booking })}
              >
                <Icon name="request-page" size={20} color="#1F2937" />
                <Text style={styles.requestButtonText}>Request Cancellation</Text>
              </TouchableOpacity>
            ) : null;
          })()}
          
          <TouchableOpacity
            style={styles.shareButtonLarge}
            onPress={handleShare}
          >
            <Icon name="share" size={20} color="white" />
            <Text style={styles.shareButtonText}>Share Details</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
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
  scrollView: {
    flex: 1,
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
  darkLoadingText: {
    color: '#9CA3AF',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  errorTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1F2937',
    marginTop: 16,
    marginBottom: 8,
  },
  darkErrorTitle: {
    color: '#F9FAFB',
  },
  errorText: {
    fontSize: 16,
    color: '#6B7280',
    textAlign: 'center',
    marginBottom: 24,
  },
  darkErrorText: {
    color: '#9CA3AF',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: 'white',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  darkHeader: {
    backgroundColor: '#374151',
    borderBottomColor: '#4B5563',
  },
  backButton: {
    padding: 8,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1F2937',
  },
  darkHeaderTitle: {
    color: '#F9FAFB',
  },
  shareButton: {
    padding: 8,
  },
  statusContainer: {
    backgroundColor: 'white',
    margin: 16,
    padding: 20,
    borderRadius: 12,
    alignItems: 'center',
  },
  darkStatusContainer: {
    backgroundColor: '#374151',
  },
  statusHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  statusText: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1F2937',
    marginLeft: 12,
  },
  darkStatusText: {
    color: '#F9FAFB',
  },
  statusSubtext: {
    fontSize: 14,
    color: '#6B7280',
    textAlign: 'center',
  },
  darkStatusSubtext: {
    color: '#9CA3AF',
  },
  bookingIdContainer: {
    backgroundColor: '#3B82F6',
    margin: 16,
    padding: 20,
    borderRadius: 12,
    alignItems: 'center',
  },
  darkBookingIdContainer: {
    backgroundColor: '#2563EB',
  },
  bookingIdHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  bookingIdText: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginLeft: 12,
  },
  darkBookingIdText: {
    color: '#FFFFFF',
  },
  bookingIdValue: {
    fontSize: 18,
    color: '#FFFFFF',
    fontWeight: '700',
    textAlign: 'center',
    letterSpacing: 0.5,
  },
  darkBookingIdValue: {
    color: '#DBEAFE',
  },
  section: {
    backgroundColor: 'white',
    marginHorizontal: 16,
    marginBottom: 16,
    padding: 20,
    borderRadius: 12,
  },
  darkSection: {
    backgroundColor: '#374151',
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 16,
  },
  darkSectionTitle: {
    color: '#F9FAFB',
  },
  detailItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
    paddingVertical: 4,
  },
  detailLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: '#6B7280',
    flex: 1,
  },
  darkDetailLabel: {
    color: '#9CA3AF',
  },
  detailValue: {
    fontSize: 14,
    color: '#1F2937',
    flex: 2,
    textAlign: 'right',
  },
  darkDetailValue: {
    color: '#F9FAFB',
  },
  totalAmount: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#3B82F6',
  },
  darkTotalAmount: {
    color: '#60A5FA',
  },
  qrContainer: {
    alignItems: 'center',
    padding: 20,
  },
  qrText: {
    fontSize: 14,
    color: '#6B7280',
    textAlign: 'center',
    marginTop: 12,
  },
  darkQrText: {
    color: '#9CA3AF',
  },
  actionButtons: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingBottom: 20,
    gap: 12,
  },
  noticeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 16,
    marginBottom: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    backgroundColor: '#FEF3C7',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  darkNoticeBox: {
    backgroundColor: '#78350F',
    borderColor: '#B45309',
  },
  noticeText: {
    color: '#92400E',
    fontSize: 13,
    flex: 1,
  },
  cancellationInfoBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    marginTop: 8,
    marginBottom: 12,
    padding: 14,
    backgroundColor: '#FEF3C7',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  darkCancellationInfoBox: {
    backgroundColor: '#78350F',
    borderColor: '#B45309',
  },
  cancellationInfoBoxApproved: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    marginTop: 8,
    marginBottom: 12,
    padding: 14,
    backgroundColor: '#DCFCE7',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#BBF7D0',
  },
  darkCancellationInfoBoxApproved: {
    backgroundColor: '#064E3B',
    borderColor: '#10B981',
  },
  cancellationInfoBoxRejected: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    marginTop: 8,
    marginBottom: 12,
    padding: 14,
    backgroundColor: '#FEE2E2',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  darkCancellationInfoBoxRejected: {
    backgroundColor: '#7F1D1D',
    borderColor: '#F87171',
  },
  cancellationInfoTextContainer: {
    flex: 1,
    gap: 4,
  },
  cancellationInfoTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#92400E',
  },
  darkCancellationInfoTitle: {
    color: '#FCD34D',
  },
  cancellationInfoDescription: {
    fontSize: 13,
    color: '#92400E',
  },
  darkCancellationInfoDescription: {
    color: '#FDE68A',
  },
  cancellationApprovedTitle: {
    color: '#065F46',
  },
  cancellationApprovedDescription: {
    color: '#047857',
  },
  cancellationRejectedTitle: {
    color: '#B91C1C',
  },
  cancellationRejectedDescription: {
    color: '#B91C1C',
  },
  darkNoticeText: {
    color: '#FBBF24',
  },
  cancelButton: {
    flex: 1,
    backgroundColor: '#EF4444',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  cancelButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  shareButtonLarge: {
    flex: 1,
    backgroundColor: '#10B981',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  requestButton: {
    flex: 1,
    backgroundColor: '#FCD34D',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  requestButtonText: {
    color: '#1F2937',
    fontSize: 16,
    fontWeight: '600',
  },
  shareButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  backButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
  },
});

export default MyBookingsDetailsScreen;
