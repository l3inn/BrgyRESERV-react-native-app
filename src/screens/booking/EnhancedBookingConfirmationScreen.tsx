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
  Dimensions,
} from 'react-native';
import { useRoute, useNavigation, RouteProp } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { firebaseService } from '../../services/FirebaseService';
import { Gym, Booking } from '../../types';

const { width } = Dimensions.get('window');

type RootStackParamList = {
  EnhancedBookingConfirmation: {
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

type EnhancedBookingConfirmationRouteProp = RouteProp<RootStackParamList, 'EnhancedBookingConfirmation'>;
type EnhancedBookingConfirmationNavigationProp = StackNavigationProp<RootStackParamList, 'EnhancedBookingConfirmation'>;

const EnhancedBookingConfirmationScreen: React.FC = () => {
  const route = useRoute<EnhancedBookingConfirmationRouteProp>();
  const navigation = useNavigation<EnhancedBookingConfirmationNavigationProp>();
  const { 
    bookingId, 
    booking: routeBooking, 
    gym: routeGym, 
    userInfo: routeUserInfo,
    isWeeklyBooking = false,
    isDateRangeBooking = false,
    isWholeDayBooking = false,
    weeklyBookingIds = [],
    dateRangeBookingIds = [],
    wholeDayBookingIds = [],
    weeklyBookingCount = 0,
    dateRangeBookingCount = 0,
    wholeDayBookingCount = 0,
  } = route.params;

  const [booking, setBooking] = useState<Booking | null>(routeBooking || null);
  const [gym, setGym] = useState<Gym | null>(routeGym || null);
  const [userInfo, setUserInfo] = useState(routeUserInfo || null);
  const [loading, setLoading] = useState(!routeBooking);
  const [error, setError] = useState<string | null>(null);
  const [showQRCode, setShowQRCode] = useState(false);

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
      Alert.alert('Copied', 'Text copied to clipboard');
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

  const handlePrint = async () => {
    // In React Native, we can't directly print, but we can share as PDF or open in browser
    Alert.alert(
      'Print Booking',
      'To print your booking confirmation, you can share it and save as PDF, or take a screenshot.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Share', onPress: handleShare },
      ]
    );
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

  const handleContactGym = () => {
    if (gym?.phone) {
      const phoneUrl = `tel:${gym.phone}`;
      Linking.openURL(phoneUrl).catch(() => {
        Alert.alert('Error', 'Unable to open phone dialer');
      });
    } else {
      Alert.alert('Contact Information', 'Phone number not available for this gymnasium.');
    }
  };

  const handleDirections = () => {
    if (gym?.latitude && gym?.longitude) {
      const url = Platform.select({
        ios: `maps:0,0?q=${gym.latitude},${gym.longitude}`,
        android: `geo:0,0?q=${gym.latitude},${gym.longitude}`,
      });
      
      if (url) {
        Linking.openURL(url).catch(() => {
          Alert.alert('Error', 'Unable to open maps');
        });
      }
    } else {
      Alert.alert('Location', 'Location coordinates not available for this gymnasium.');
    }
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

  const getBookingTypeInfo = () => {
    if (isWeeklyBooking && weeklyBookingCount > 0) {
      return {
        type: 'Weekly Recurring Booking',
        count: weeklyBookingCount,
        description: `Same time slot for ${weeklyBookingCount} weeks`,
        color: '#8B5CF6',
      };
    } else if (isDateRangeBooking && dateRangeBookingCount > 0) {
      return {
        type: 'Date Range Booking',
        count: dateRangeBookingCount,
        description: `Multiple consecutive days (${dateRangeBookingCount} days)`,
        color: '#06B6D4',
      };
    } else if (isWholeDayBooking && wholeDayBookingCount > 0) {
      return {
        type: 'Whole Day Booking',
        count: wholeDayBookingCount,
        description: `Full day access (${wholeDayBookingCount} day${wholeDayBookingCount > 1 ? 's' : ''})`,
        color: '#10B981',
      };
    } else {
      return {
        type: 'Single Booking',
        count: 1,
        description: 'One-time booking',
        color: '#3B82F6',
      };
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

  const bookingTypeInfo = getBookingTypeInfo();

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
        <View style={styles.headerActions}>
          <TouchableOpacity style={styles.headerActionButton} onPress={handleShare}>
            <Icon name="share" size={20} color="#3B82F6" />
          </TouchableOpacity>
          <TouchableOpacity style={styles.headerActionButton} onPress={handlePrint}>
            <Icon name="print" size={20} color="#3B82F6" />
          </TouchableOpacity>
        </View>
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

        {/* Booking Type Badge */}
        <View style={[styles.typeBadge, { backgroundColor: bookingTypeInfo.color }]}>
          <Icon name="event" size={20} color="#FFFFFF" />
          <Text style={styles.typeBadgeText}>{bookingTypeInfo.type}</Text>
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
          <Text style={styles.referenceNote}>
            Keep this reference number for your records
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

        {/* Gymnasium Information */}
        <View style={styles.gymCard}>
          <View style={styles.gymHeader}>
            <View style={styles.gymIcon}>
              <Icon name="sports" size={24} color="#3B82F6" />
            </View>
            <View style={styles.gymInfo}>
              <Text style={styles.gymName}>{gym.name}</Text>
              <Text style={styles.gymLocation}>{gym.barangay}</Text>
            </View>
          </View>
          
          {gym.description && (
            <Text style={styles.gymDescription}>{gym.description}</Text>
          )}

          <View style={styles.gymActions}>
            <TouchableOpacity style={styles.gymActionButton} onPress={handleContactGym}>
              <Icon name="phone" size={16} color="#3B82F6" />
              <Text style={styles.gymActionText}>Call</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.gymActionButton} onPress={handleDirections}>
              <Icon name="directions" size={16} color="#3B82F6" />
              <Text style={styles.gymActionText}>Directions</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Booking Details */}
        <View style={styles.detailsCard}>
          <Text style={styles.detailsTitle}>Booking Details</Text>
          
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

          {booking.notes && (
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Notes</Text>
              <Text style={styles.detailValue}>{booking.notes}</Text>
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

        {/* Booking Summary */}
        {(isWeeklyBooking || isDateRangeBooking || isWholeDayBooking) && (
          <View style={styles.summaryCard}>
            <Text style={styles.summaryTitle}>Booking Summary</Text>
            <View style={styles.summaryContent}>
              <View style={styles.summaryItem}>
                <Text style={styles.summaryLabel}>Type</Text>
                <Text style={styles.summaryValue}>{bookingTypeInfo.type}</Text>
              </View>
              <View style={styles.summaryItem}>
                <Text style={styles.summaryLabel}>Total Bookings</Text>
                <Text style={styles.summaryValue}>{bookingTypeInfo.count}</Text>
              </View>
              <View style={styles.summaryItem}>
                <Text style={styles.summaryLabel}>Description</Text>
                <Text style={styles.summaryValue}>{bookingTypeInfo.description}</Text>
              </View>
            </View>
          </View>
        )}

        {/* Important Notes */}
        <View style={styles.notesCard}>
          <Text style={styles.notesTitle}>Important Notes</Text>
          <View style={styles.notesList}>
            <View style={styles.noteItem}>
              <Icon name="check" size={16} color="#10B981" />
              <Text style={styles.noteText}>Please arrive 15 minutes before your scheduled time</Text>
            </View>
            <View style={styles.noteItem}>
              <Icon name="check" size={16} color="#10B981" />
              <Text style={styles.noteText}>Bring a valid ID for verification</Text>
            </View>
            <View style={styles.noteItem}>
              <Icon name="check" size={16} color="#10B981" />
              <Text style={styles.noteText}>Contact the gymnasium staff if you need to make changes</Text>
            </View>
            <View style={styles.noteItem}>
              <Icon name="check" size={16} color="#10B981" />
              <Text style={styles.noteText}>Cancellation policies apply as per terms and conditions</Text>
            </View>
          </View>
        </View>
      </ScrollView>

      {/* Action Buttons */}
      <View style={styles.actionButtons}>
        <TouchableOpacity
          style={styles.secondaryButton}
          onPress={handleViewBookings}
        >
          <Icon name="list" size={20} color="#374151" />
          <Text style={styles.secondaryButtonText}>My Bookings</Text>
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
  headerActions: {
    flexDirection: 'row',
  },
  headerActionButton: {
    padding: 8,
    marginLeft: 4,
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
  typeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    marginBottom: 16,
  },
  typeBadgeText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 6,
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
    marginBottom: 4,
  },
  referenceNote: {
    fontSize: 12,
    color: '#6B7280',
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
  gymCard: {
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
  gymHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  gymIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  gymInfo: {
    flex: 1,
  },
  gymName: {
    fontSize: 18,
    fontWeight: '600',
    color: '#111827',
    marginBottom: 4,
  },
  gymLocation: {
    fontSize: 14,
    color: '#6B7280',
  },
  gymDescription: {
    fontSize: 14,
    color: '#6B7280',
    lineHeight: 20,
    marginBottom: 16,
  },
  gymActions: {
    flexDirection: 'row',
    gap: 12,
  },
  gymActionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: '#EFF6FF',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#DBEAFE',
  },
  gymActionText: {
    fontSize: 14,
    color: '#3B82F6',
    marginLeft: 6,
    fontWeight: '500',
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
    alignItems: 'flex-start',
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
  summaryCard: {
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
  summaryTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#111827',
    marginBottom: 16,
  },
  summaryContent: {
    gap: 12,
  },
  summaryItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  summaryLabel: {
    fontSize: 14,
    color: '#6B7280',
  },
  summaryValue: {
    fontSize: 14,
    color: '#111827',
    fontWeight: '500',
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
  notesList: {
    gap: 12,
  },
  noteItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  noteText: {
    fontSize: 14,
    color: '#6B7280',
    lineHeight: 20,
    marginLeft: 8,
    flex: 1,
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

export default EnhancedBookingConfirmationScreen;

