import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Share,
  Linking,
  Platform,
  StatusBar,
} from 'react-native';
import { useRoute, useNavigation, RouteProp } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { firebaseService } from '../../services/FirebaseService';
import { Gym, Booking } from '../../types';

type RootStackParamList = {
  BookingConfirmation: {
    bookingId: string;
    booking?: any;
    gym?: Gym;
    userInfo?: any;
    isWeeklyBooking?: boolean;
    isDateRangeBooking?: boolean;
    isWholeDayBooking?: boolean;
    weeklyBookingIds?: string[];
    dateRangeBookingIds?: string[];
    wholeDayBookingIds?: string[];
    weeklyBookingCount?: number;
    dateRangeBookingCount?: number;
    wholeDayBookingCount?: number;
  };
  MyBookings: undefined;
  BookingForm: { gymId: string };
};

type BookingConfirmationRouteProp = RouteProp<RootStackParamList, 'BookingConfirmation'>;
type BookingConfirmationNavigationProp = StackNavigationProp<RootStackParamList, 'BookingConfirmation'>;

const BookingConfirmationScreen: React.FC = () => {
  const route = useRoute<BookingConfirmationRouteProp>();
  const navigation = useNavigation<BookingConfirmationNavigationProp>();
  const { bookingId, booking: routeBooking, gym: routeGym, userInfo: routeUserInfo } = route.params;

  const [booking, setBooking] = useState<Booking | null>(routeBooking || null);
  const [gym, setGym] = useState<Gym | null>(routeGym || null);
  const [userInfo, setUserInfo] = useState(routeUserInfo || null);
  const [loading, setLoading] = useState(!routeBooking);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!routeBooking || !routeGym) {
      loadBookingData();
    }
  }, [bookingId]);

  const loadBookingData = async () => {
    try {
      setLoading(true);
      setError(null);

      // Load booking data
      const bookingData = await firebaseService.getBooking(bookingId);
      if (!bookingData) {
        setError('Booking not found');
        return;
      }

      setBooking(bookingData);

      // Load gym data
      const gymData = await firebaseService.getGym(bookingData.gymId);
      if (gymData) {
        setGym(gymData);
      }

      // Load user info if not provided
      if (!routeUserInfo && bookingData.userId) {
        const userData = await firebaseService.getUser(bookingData.userId);
        if (userData) {
          setUserInfo({
            firstName: userData.firstName || '',
            lastName: userData.lastName || '',
            email: userData.email || '',
            phone: userData.phone || '',
          });
        }
      }

    } catch (err) {
      console.error('Error loading booking data:', err);
      setError('Failed to load booking details');
    } finally {
      setLoading(false);
    }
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
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  const formatDateRange = (startDate: string, endDate: string) => {
    const start = new Date(startDate);
    const end = new Date(endDate);
    
    if (startDate === endDate) {
      return formatDate(startDate);
    }
    
    // Check if dates are in the same month and year
    if (start.getMonth() === end.getMonth() && start.getFullYear() === end.getFullYear()) {
      return `${start.toLocaleDateString('en-US', {
        month: 'long',
        day: 'numeric'
      })}-${end.getDate()}, ${start.getFullYear()}`;
    } else {
      return `${start.toLocaleDateString('en-US', {
        month: 'long',
        day: 'numeric',
        year: 'numeric'
      })} - ${end.toLocaleDateString('en-US', {
        month: 'long',
        day: 'numeric',
        year: 'numeric'
      })}`;
    }
  };

  const formatTime = (timeString: string) => {
    if (!timeString) return '';
    const [hours, minutes] = timeString.split(':');
    const hour = parseInt(hours);
    const ampm = hour >= 12 ? 'PM' : 'AM';
    const hour12 = hour === 0 ? 12 : hour > 12 ? hour - 12 : hour;
    return `${hour12}:${minutes} ${ampm}`;
  };

  const generateBookingReference = (bookingId: string) => {
    return `BRG${bookingId.slice(-8).toUpperCase()}`;
  };

  const copyToClipboard = async (text: string) => {
    try {
      const { Clipboard } = await import('react-native');
      await Clipboard.setString(text);
      Alert.alert('Copied', 'Booking reference copied to clipboard');
    } catch (error) {
      console.error('Error copying to clipboard:', error);
    }
  };

  const handleShare = async () => {
    if (!booking || !gym) return;

    try {
      const shareContent = {
        title: 'Gymnasium Booking Confirmation',
        message: `I've successfully booked ${gym.name} for ${booking.startDate && booking.endDate 
          ? formatDateRange(booking.startDate, booking.endDate)
          : formatDate(booking.date)
        } at ${formatTime(booking.startTime)}. Booking Reference: ${generateBookingReference(booking.id)}`,
        url: '', // You can add a deep link here if needed
      };

      await Share.share(shareContent);
    } catch (error) {
      console.error('Error sharing:', error);
    }
  };

  const handleNewBooking = () => {
    if (gym) {
      navigation.navigate('BookingForm', { gymId: gym.id });
    } else {
      navigation.navigate('MyBookings');
    }
  };

  const handleViewBookings = () => {
    navigation.navigate('MyBookings');
  };

  const getStatusColor = (status: string) => {
    switch (status?.toLowerCase()) {
      case 'confirmed':
      case 'approved':
        return '#10B981'; // green
      case 'pending':
        return '#F59E0B'; // yellow
      case 'cancelled':
      case 'rejected':
        return '#EF4444'; // red
      case 'completed':
        return '#3B82F6'; // blue
      default:
        return '#6B7280'; // gray
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status?.toLowerCase()) {
      case 'confirmed':
      case 'approved':
        return 'check-circle';
      case 'pending':
        return 'schedule';
      case 'cancelled':
      case 'rejected':
        return 'cancel';
      case 'completed':
        return 'done-all';
      default:
        return 'help';
    }
  };

  const getStatusMessage = (status: string) => {
    switch (status?.toLowerCase()) {
      case 'confirmed':
      case 'approved':
        return 'Your booking has been confirmed!';
      case 'pending':
        return 'Your booking is pending approval.';
      case 'cancelled':
        return 'Your booking has been cancelled.';
      case 'rejected':
        return 'Your booking has been rejected.';
      case 'completed':
        return 'Your booking has been completed.';
      default:
        return 'Booking status unknown.';
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <StatusBar barStyle="dark-content" backgroundColor="#F9FAFB" />
        <View style={styles.loadingContent}>
          <Icon name="schedule" size={48} color="#3B82F6" />
          <Text style={styles.loadingText}>Loading booking details...</Text>
        </View>
      </View>
    );
  }

  if (error || !booking || !gym) {
    return (
      <View style={styles.errorContainer}>
        <StatusBar barStyle="dark-content" backgroundColor="#F9FAFB" />
        <View style={styles.errorContent}>
          <Icon name="error" size={48} color="#EF4444" />
          <Text style={styles.errorTitle}>Error</Text>
          <Text style={styles.errorText}>{error || 'Booking not found'}</Text>
          <TouchableOpacity style={styles.retryButton} onPress={loadBookingData}>
            <Text style={styles.retryButtonText}>Try Again</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#F9FAFB" />
      
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <Icon name="arrow-back" size={24} color="#374151" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Booking Confirmation</Text>
        <TouchableOpacity style={styles.shareButton} onPress={handleShare}>
          <Icon name="share" size={24} color="#3B82F6" />
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Success Message */}
        <View style={styles.successCard}>
          <View style={styles.successIcon}>
            <Icon name="check-circle" size={48} color="#10B981" />
          </View>
          <Text style={styles.successTitle}>Booking Successful!</Text>
          <Text style={styles.successMessage}>
            Your gymnasium booking has been confirmed. You will receive a confirmation email shortly.
          </Text>
        </View>

        {/* Booking Reference */}
        <View style={styles.referenceCard}>
          <View style={styles.referenceHeader}>
            <Text style={styles.referenceTitle}>Booking Reference</Text>
            <TouchableOpacity
              style={styles.copyButton}
              onPress={() => copyToClipboard(generateBookingReference(booking.id))}
            >
              <Icon name="content-copy" size={20} color="#3B82F6" />
              <Text style={styles.copyButtonText}>Copy</Text>
            </TouchableOpacity>
          </View>
          <Text style={styles.referenceNumber}>
            {generateBookingReference(booking.id)}
          </Text>
        </View>

        {/* Booking Status */}
        <View style={styles.statusCard}>
          <View style={styles.statusHeader}>
            <Icon 
              name={getStatusIcon(booking.status)} 
              size={24} 
              color={getStatusColor(booking.status)} 
            />
            <Text style={styles.statusTitle}>Booking Status</Text>
          </View>
          <Text style={[styles.statusText, { color: getStatusColor(booking.status) }]}>
            {booking.status?.charAt(0).toUpperCase() + booking.status?.slice(1)}
          </Text>
          <Text style={styles.statusMessage}>
            {getStatusMessage(booking.status)}
          </Text>
        </View>

        {/* Booking Details */}
        <View style={styles.detailsCard}>
          <Text style={styles.detailsTitle}>Booking Details</Text>
          
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Gymnasium</Text>
            <Text style={styles.detailValue}>{gym.name}</Text>
          </View>
          
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Location</Text>
            <Text style={styles.detailValue}>{gym.barangay}</Text>
          </View>
          
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Date</Text>
            <Text style={styles.detailValue}>
              {booking.startDate && booking.endDate 
                ? formatDateRange(booking.startDate, booking.endDate)
                : formatDate(booking.date)
              }
            </Text>
          </View>
          
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Time</Text>
            <Text style={styles.detailValue}>
              {formatTime(booking.startTime)} - {formatTime(booking.endTime)}
            </Text>
          </View>
          
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Duration</Text>
            <Text style={styles.detailValue}>
              {booking.duration || 1} hour{(booking.duration || 1) > 1 ? 's' : ''}
            </Text>
          </View>
          
          {booking.purpose && (
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Purpose</Text>
              <Text style={styles.detailValue}>
                {booking.purpose.charAt(0).toUpperCase() + booking.purpose.slice(1)}
              </Text>
            </View>
          )}
        </View>

        {/* User Information */}
        {userInfo && (
          <View style={styles.detailsCard}>
            <Text style={styles.detailsTitle}>Contact Information</Text>
            
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Name</Text>
              <Text style={styles.detailValue}>
                {userInfo.firstName} {userInfo.lastName}
              </Text>
            </View>
            
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Email</Text>
              <Text style={styles.detailValue}>{userInfo.email}</Text>
            </View>
            
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Phone</Text>
              <Text style={styles.detailValue}>{userInfo.phone}</Text>
            </View>
          </View>
        )}

        {/* Payment Information */}
        <View style={styles.detailsCard}>
          <Text style={styles.detailsTitle}>Payment Information</Text>
          
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Total Amount</Text>
            <Text style={[styles.detailValue, styles.amountValue]}>
              {formatPrice(booking.amount || 0)}
            </Text>
          </View>
          
          {booking.paymentMethod && (
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Payment Method</Text>
              <Text style={styles.detailValue}>
                {booking.paymentMethod.charAt(0).toUpperCase() + booking.paymentMethod.slice(1)}
              </Text>
            </View>
          )}
          
          {booking.payment?.status && (
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Payment Status</Text>
              <Text style={[styles.detailValue, { color: getStatusColor(booking.payment.status) }]}>
                {booking.payment.status.charAt(0).toUpperCase() + booking.payment.status.slice(1)}
              </Text>
            </View>
          )}
        </View>

        {/* Important Notes */}
        <View style={styles.notesCard}>
          <Text style={styles.notesTitle}>Important Notes</Text>
          <Text style={styles.notesText}>
            • Please arrive 15 minutes before your scheduled time{'\n'}
            • Bring a valid ID for verification{'\n'}
            • Contact the gymnasium staff if you need to make changes{'\n'}
            • Cancellation policies apply as per terms and conditions
          </Text>
        </View>
      </ScrollView>

      {/* Action Buttons */}
      <View style={styles.actionButtons}>
        <TouchableOpacity
          style={styles.secondaryButton}
          onPress={handleViewBookings}
        >
          <Icon name="list" size={20} color="#374151" />
          <Text style={styles.secondaryButtonText}>View My Bookings</Text>
        </TouchableOpacity>
        
        <TouchableOpacity
          style={styles.primaryButton}
          onPress={handleNewBooking}
        >
          <Icon name="add" size={20} color="#FFFFFF" />
          <Text style={styles.primaryButtonText}>Book Again</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: '#F9FAFB',
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingContent: {
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 16,
    color: '#6B7280',
    marginTop: 16,
    fontWeight: '500',
  },
  errorContainer: {
    flex: 1,
    backgroundColor: '#F9FAFB',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  errorContent: {
    alignItems: 'center',
  },
  errorTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#111827',
    marginTop: 16,
    marginBottom: 8,
  },
  errorText: {
    fontSize: 16,
    color: '#6B7280',
    textAlign: 'center',
    marginBottom: 24,
  },
  retryButton: {
    backgroundColor: '#3B82F6',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  retryButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  backButton: {
    padding: 8,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#111827',
  },
  shareButton: {
    padding: 8,
  },
  content: {
    flex: 1,
    padding: 16,
  },
  successCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 24,
    alignItems: 'center',
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  successIcon: {
    marginBottom: 16,
  },
  successTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#111827',
    marginBottom: 8,
  },
  successMessage: {
    fontSize: 16,
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 24,
  },
  referenceCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 20,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  referenceHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  referenceTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#111827',
  },
  copyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: '#EFF6FF',
    borderRadius: 6,
  },
  copyButtonText: {
    fontSize: 14,
    color: '#3B82F6',
    marginLeft: 4,
    fontWeight: '500',
  },
  referenceNumber: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#3B82F6',
    letterSpacing: 1,
  },
  statusCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 20,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  statusHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  statusTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#111827',
    marginLeft: 8,
  },
  statusText: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  statusMessage: {
    fontSize: 14,
    color: '#6B7280',
  },
  detailsCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 20,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  detailsTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#111827',
    marginBottom: 16,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  detailLabel: {
    fontSize: 14,
    color: '#6B7280',
    flex: 1,
  },
  detailValue: {
    fontSize: 14,
    color: '#111827',
    fontWeight: '500',
    flex: 1,
    textAlign: 'right',
  },
  amountValue: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#059669',
  },
  notesCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 20,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  notesTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#111827',
    marginBottom: 12,
  },
  notesText: {
    fontSize: 14,
    color: '#6B7280',
    lineHeight: 20,
  },
  actionButtons: {
    flexDirection: 'row',
    padding: 16,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
    gap: 12,
  },
  secondaryButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: '#F9FAFB',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#D1D5DB',
  },
  secondaryButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#374151',
    marginLeft: 8,
  },
  primaryButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: '#3B82F6',
    borderRadius: 8,
  },
  primaryButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
    marginLeft: 8,
  },
});

export default BookingConfirmationScreen;

