import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  RefreshControl,
  StatusBar,
  Animated,
} from 'react-native';
import { useRoute, useNavigation, RouteProp } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { firebaseService, BookingData } from '../../services/FirebaseService';
import { Gym } from '../../types';

type RootStackParamList = {
  BookingPending: {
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
  BookingConfirmation: any;
};

type BookingPendingRouteProp = RouteProp<RootStackParamList, 'BookingPending'>;
type BookingPendingNavigationProp = StackNavigationProp<RootStackParamList, 'BookingPending'>;

const BookingPendingScreen: React.FC = () => {
  const route = useRoute<BookingPendingRouteProp>();
  const navigation = useNavigation<BookingPendingNavigationProp>();
  const { bookingId, booking: routeBooking, gym: routeGym, userInfo: routeUserInfo } = route.params;

  const [booking, setBooking] = useState<BookingData | null>(routeBooking || null);
  const [gym, setGym] = useState<Gym | null>(routeGym || null);
  const [userInfo, setUserInfo] = useState(routeUserInfo || null);
  const [loading, setLoading] = useState(!routeBooking);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date>(new Date());

  // Animation for status updates
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!routeBooking || !routeGym) {
      loadBookingData();
    }

    // Set up real-time listener for booking updates
    console.log('🔄 Setting up real-time listener for booking:', bookingId);
    const unsubscribe = firebaseService.subscribeToBooking(bookingId, (updatedBooking) => {
      if (updatedBooking) {
        console.log('📡 Real-time booking update received:', {
          id: updatedBooking.id,
          status: updatedBooking.status,
          paymentStatus: updatedBooking.payment?.status,
          timestamp: new Date().toISOString()
        });
        
        setBooking(updatedBooking);
        setLastUpdated(new Date());
        
        // Animate status change
        Animated.sequence([
          Animated.timing(fadeAnim, {
            toValue: 1,
            duration: 300,
            useNativeDriver: true,
          }),
          Animated.timing(fadeAnim, {
            toValue: 0,
            duration: 300,
            useNativeDriver: true,
          }),
        ]).start();

        // Check if booking is no longer pending
        if (updatedBooking.status !== 'pending') {
          console.log('✅ Booking status changed from pending to:', updatedBooking.status);
          
          // Navigate to enhanced confirmation screen after a short delay
          setTimeout(() => {
            console.log('🔄 Navigating to EnhancedBookingConfirmation...');
            (navigation as any).replace('EnhancedBookingConfirmation', {
              bookingId: updatedBooking.id,
              booking: updatedBooking,
              gym: gym,
              userInfo: userInfo,
              isWeeklyBooking: (updatedBooking as any).isWeeklyBooking || false,
              isDateRangeBooking: (updatedBooking as any).isDateRangeBooking || false,
              isWholeDayBooking: (updatedBooking as any).isWholeDayBooking || false,
              weeklyBookingIds: [updatedBooking.id],
              dateRangeBookingIds: [updatedBooking.id],
              wholeDayBookingIds: [updatedBooking.id],
              weeklyBookingCount: (updatedBooking as any).isWeeklyBooking ? ((updatedBooking as any).weeklyBookingTotal || 1) : 0,
              dateRangeBookingCount: (updatedBooking as any).isDateRangeBooking ? ((updatedBooking as any).dateRangeBookingTotal || 1) : 0,
              wholeDayBookingCount: (updatedBooking as any).isWholeDayBooking ? ((updatedBooking as any).wholeDayBookingTotal || 1) : 0
            });
          }, 2000);
        }
      } else {
        console.log('❌ Real-time listener received null booking data');
      }
    });

    // Start pulse animation
    const startPulseAnimation = () => {
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.2,
            duration: 1000,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 1000,
            useNativeDriver: true,
          }),
        ])
      ).start();
    };

    startPulseAnimation();

    return () => {
      console.log('🧹 Cleaning up real-time listener for booking:', bookingId);
      unsubscribe();
    };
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

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadBookingData();
    setRefreshing(false);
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

  const formatTime = (timeString: string) => {
    if (!timeString) return '';
    const [hours, minutes] = timeString.split(':');
    const hour = parseInt(hours);
    const ampm = hour >= 12 ? 'PM' : 'AM';
    const hour12 = hour === 0 ? 12 : hour > 12 ? hour - 12 : hour;
    return `${hour12}:${minutes} ${ampm}`;
  };

  const calculateDuration = (startTime: string, endTime: string): number => {
    if (!startTime || !endTime) return 1;
    
    const [startHour, startMin] = startTime.split(':').map(Number);
    const [endHour, endMin] = endTime.split(':').map(Number);
    const startMinutes = startHour * 60 + startMin;
    const endMinutes = endHour * 60 + endMin;
    const durationMinutes = endMinutes - startMinutes;
    
    return Math.max(1, Math.ceil(durationMinutes / 60));
  };

  const generateBookingReference = (bookingId: string | undefined | null) => {
    if (!bookingId) {
      return 'BRG00000000';
    }
    const idString = String(bookingId);
    return `BRG${idString.slice(-8).toUpperCase()}`;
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
        return 'Your booking has been confirmed! You will be redirected shortly.';
      case 'pending':
        return 'Your booking is being reviewed by the gymnasium staff. This usually takes a few minutes.';
      case 'cancelled':
        return 'Your booking has been cancelled.';
      case 'rejected':
        return 'Your booking has been rejected. Please contact support for more information.';
      case 'completed':
        return 'Your booking has been completed.';
      default:
        return 'Booking status unknown.';
    }
  };

  const getEstimatedWaitTime = () => {
    const now = new Date();
    const bookingTime = new Date(booking?.createdAt || now);
    const diffMinutes = Math.floor((now.getTime() - bookingTime.getTime()) / (1000 * 60));
    
    if (diffMinutes < 5) {
      return 'Usually processed within 5-10 minutes';
    } else if (diffMinutes < 15) {
      return 'Should be processed soon';
    } else {
      return 'Taking longer than usual - please contact support if needed';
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

  // Calculate duration once to avoid multiple calculations
  const calculatedDuration = calculateDuration(booking.startTime || '', booking.endTime || '');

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
        <Text style={styles.headerTitle}>Booking Status</Text>
        <TouchableOpacity style={styles.refreshButton} onPress={handleRefresh}>
          <Icon name="refresh" size={24} color="#3B82F6" />
        </TouchableOpacity>
      </View>

      <ScrollView 
        style={styles.content} 
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />
        }
      >
        {/* Pending Status Card */}
        <View style={styles.statusCard}>
          <Animated.View style={[styles.statusIcon, { transform: [{ scale: pulseAnim }] }]}>
            <Icon name={getStatusIcon(booking.status)} size={48} color={getStatusColor(booking.status)} />
          </Animated.View>
          
          <Animated.View style={[styles.statusContent, { opacity: fadeAnim }]}>
            <Text style={styles.statusTitle}>Status Updated</Text>
          </Animated.View>
          
          <Text style={[styles.statusText, { color: getStatusColor(booking.status) }]}>
            {booking.status?.charAt(0).toUpperCase() + booking.status?.slice(1)}
          </Text>
          
          <Text style={styles.statusMessage}>
            {getStatusMessage(booking.status)}
          </Text>
          
          {booking.status === 'pending' && (
            <View style={styles.waitTimeContainer}>
              <Icon name="access-time" size={16} color="#6B7280" />
              <Text style={styles.waitTimeText}>{getEstimatedWaitTime()}</Text>
            </View>
          )}
        </View>

        {/* Booking Reference */}
        <View style={styles.referenceCard}>
          <Text style={styles.referenceTitle}>Booking Reference</Text>
          <Text style={styles.referenceNumber}>
            {generateBookingReference(booking.id || bookingId)}
          </Text>
          <Text style={styles.referenceNote}>
            Keep this reference number for your records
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
            <Text style={styles.detailValue}>{formatDate(booking.date || '')}</Text>
          </View>
          
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Time</Text>
            <Text style={styles.detailValue}>
              {formatTime(booking.startTime || '')} - {formatTime(booking.endTime || '')}
            </Text>
          </View>
          
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Duration</Text>
            <Text style={styles.detailValue}>
              {calculatedDuration} hour{calculatedDuration > 1 ? 's' : ''}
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

        {/* Real-time Updates Info */}
        <View style={styles.updatesCard}>
          <View style={styles.updatesHeader}>
            <Icon name="sync" size={20} color="#3B82F6" />
            <Text style={styles.updatesTitle}>Real-time Updates</Text>
          </View>
          <Text style={styles.updatesText}>
            This page automatically updates when your booking status changes. 
            You'll be notified immediately when your booking is confirmed.
          </Text>
          <Text style={styles.lastUpdatedText}>
            Last updated: {lastUpdated.toLocaleTimeString()}
          </Text>
        </View>

        {/* What's Next */}
        <View style={styles.nextStepsCard}>
          <Text style={styles.nextStepsTitle}>What's Next?</Text>
          <View style={styles.stepsList}>
            <View style={styles.stepItem}>
              <View style={styles.stepNumber}>
                <Text style={styles.stepNumberText}>1</Text>
              </View>
              <Text style={styles.stepText}>
                Your booking is being reviewed by gymnasium staff
              </Text>
            </View>
            <View style={styles.stepItem}>
              <View style={styles.stepNumber}>
                <Text style={styles.stepNumberText}>2</Text>
              </View>
              <Text style={styles.stepText}>
                You'll receive a confirmation notification
              </Text>
            </View>
            <View style={styles.stepItem}>
              <View style={styles.stepNumber}>
                <Text style={styles.stepNumberText}>3</Text>
              </View>
              <Text style={styles.stepText}>
                Arrive 15 minutes before your scheduled time
              </Text>
            </View>
          </View>
        </View>

        {/* Contact Information */}
        <View style={styles.contactCard}>
          <Text style={styles.contactTitle}>Need Help?</Text>
          <Text style={styles.contactText}>
            If you have any questions or need to make changes to your booking, 
            please contact the gymnasium staff directly.
          </Text>
          <TouchableOpacity style={styles.contactButton}>
            <Icon name="phone" size={16} color="#3B82F6" />
            <Text style={styles.contactButtonText}>Contact Gymnasium</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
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
  refreshButton: {
    padding: 8,
  },
  content: {
    flex: 1,
    padding: 16,
  },
  statusCard: {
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
  statusIcon: {
    marginBottom: 16,
  },
  statusContent: {
    marginBottom: 8,
  },
  statusTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#3B82F6',
  },
  statusText: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  statusMessage: {
    fontSize: 16,
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 16,
  },
  waitTimeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  waitTimeText: {
    fontSize: 14,
    color: '#92400E',
    marginLeft: 6,
    fontWeight: '500',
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
  referenceTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#111827',
    marginBottom: 8,
  },
  referenceNumber: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#3B82F6',
    letterSpacing: 1,
    marginBottom: 4,
  },
  referenceNote: {
    fontSize: 12,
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
  updatesCard: {
    backgroundColor: '#EFF6FF',
    borderRadius: 12,
    padding: 20,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#DBEAFE',
  },
  updatesHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  updatesTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1E40AF',
    marginLeft: 8,
  },
  updatesText: {
    fontSize: 14,
    color: '#1E40AF',
    lineHeight: 20,
    marginBottom: 8,
  },
  lastUpdatedText: {
    fontSize: 12,
    color: '#6B7280',
    fontStyle: 'italic',
  },
  nextStepsCard: {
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
  nextStepsTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#111827',
    marginBottom: 16,
  },
  stepsList: {
    gap: 16,
  },
  stepItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  stepNumber: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#3B82F6',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
    marginTop: 2,
  },
  stepNumberText: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  stepText: {
    flex: 1,
    fontSize: 14,
    color: '#374151',
    lineHeight: 20,
  },
  contactCard: {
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
  contactTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#111827',
    marginBottom: 8,
  },
  contactText: {
    fontSize: 14,
    color: '#6B7280',
    lineHeight: 20,
    marginBottom: 16,
  },
  contactButton: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: '#EFF6FF',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#DBEAFE',
  },
  contactButtonText: {
    fontSize: 14,
    color: '#3B82F6',
    marginLeft: 6,
    fontWeight: '500',
  },
});

export default BookingPendingScreen;
