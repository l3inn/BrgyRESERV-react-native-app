import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Share,
  Dimensions,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/MaterialIcons';
import QRCode from 'react-native-qrcode-svg';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useAuth } from '../../context/AuthContext';
import { useApp } from '../../context/AppContext';
import { firebaseService } from '../../services/FirebaseService';
import { BookingData } from '../../services/FirebaseService';
import { generateBookingQRCode } from '../../utils/qrCodeGenerator';

const { width } = Dimensions.get('window');

const BookingQRCodeScreen: React.FC = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const { currentUser } = useAuth();
  const { darkMode } = useApp();
  
  const [booking, setBooking] = useState<BookingData | null>(null);
  const [loading, setLoading] = useState(true);
  const [qrCodeData, setQrCodeData] = useState<string>('');

  const { bookingId } = route.params as { bookingId: string };

  useEffect(() => {
    loadBookingDetails();
  }, [bookingId]);

  const loadBookingDetails = async () => {
    try {
      setLoading(true);
      const bookingData = await firebaseService.getBookingById(bookingId);
      
      if (!bookingData) {
        Alert.alert('Error', 'Booking not found');
        navigation.goBack();
        return;
      }

      // Check if user owns this booking
      if (bookingData.userId !== currentUser?.id) {
        Alert.alert('Error', 'You are not authorized to view this booking');
        navigation.goBack();
        return;
      }

      setBooking(bookingData);
      
      // Generate QR code data
      const qrData = generateBookingQRCode(bookingData);
      setQrCodeData(qrData);
      
    } catch (error) {
      console.error('Error loading booking:', error);
      Alert.alert('Error', 'Failed to load booking details');
      navigation.goBack();
    } finally {
      setLoading(false);
    }
  };

  const handleShare = async () => {
    if (!booking) return;

    try {
      const shareContent = {
        message: `Booking QR Code for ${booking.gymName}\nDate: ${booking.date || booking.startDate}\nTime: ${booking.startTime} - ${booking.endTime}\n\nShow this QR code to the barangay staff for verification.`,
        title: 'Booking QR Code',
      };

      await Share.share(shareContent);
    } catch (error) {
      console.error('Error sharing:', error);
    }
  };

  const formatDate = (dateString: string) => {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  const formatTime = (timeString: string) => {
    if (!timeString) return 'N/A';
    return timeString;
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'confirmed':
        return '#10B981';
      case 'pending':
      case 'pending_approval':
        return '#F59E0B';
      case 'cancelled':
        return '#EF4444';
      case 'completed':
        return '#6B7280';
      default:
        return '#6B7280';
    }
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case 'confirmed':
        return 'Confirmed';
      case 'pending':
      case 'pending_approval':
        return 'Pending';
      case 'cancelled':
        return 'Cancelled';
      case 'completed':
        return 'Completed';
      default:
        return status;
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#3B82F6" />
        <Text style={styles.loadingText}>Loading booking details...</Text>
      </View>
    );
  }

  if (!booking) {
    return (
      <View style={styles.errorContainer}>
        <Icon name="error" size={64} color="#EF4444" />
        <Text style={styles.errorTitle}>Booking Not Found</Text>
        <Text style={styles.errorMessage}>
          The booking you're looking for could not be found or you don't have permission to view it.
        </Text>
        <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
          <Text style={styles.backButtonText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={darkMode ? ['#1F2937', '#111827'] : ['#3B82F6', '#1D4ED8']}
        style={styles.header}
      >
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <Icon name="arrow-back" size={24} color="#FFFFFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Booking QR Code</Text>
        <TouchableOpacity style={styles.shareButton} onPress={handleShare}>
          <Icon name="share" size={24} color="#FFFFFF" />
        </TouchableOpacity>
      </LinearGradient>

      <View style={styles.content}>
        {/* Booking Status */}
        <View style={[styles.statusCard, { backgroundColor: darkMode ? '#374151' : '#FFFFFF' }]}>
          <View style={styles.statusHeader}>
            <View style={[styles.statusBadge, { backgroundColor: getStatusColor(booking.status) }]}>
              <Text style={styles.statusText}>{getStatusText(booking.status)}</Text>
            </View>
            <Text style={[styles.statusMessage, { color: darkMode ? '#D1D5DB' : '#6B7280' }]}>
              {booking.status === 'confirmed' 
                ? 'Your booking is confirmed. Show this QR code to barangay staff.'
                : 'Your booking is pending approval. QR code will be available once confirmed.'
              }
            </Text>
          </View>
        </View>

        {/* QR Code Section */}
        {booking.status === 'confirmed' ? (
          <View style={[styles.qrSection, { backgroundColor: darkMode ? '#374151' : '#FFFFFF' }]}>
            <Text style={[styles.qrTitle, { color: darkMode ? '#FFFFFF' : '#1F2937' }]}>
              Your Booking QR Code
            </Text>
            <Text style={[styles.qrSubtitle, { color: darkMode ? '#9CA3AF' : '#6B7280' }]}>
              Show this to barangay staff for verification
            </Text>
            
            <View style={styles.qrContainer}>
              <View style={styles.qrWrapper}>
                <QRCode
                  value={qrCodeData}
                  size={200}
                  color="#000000"
                  backgroundColor="#FFFFFF"
                  logoSize={30}
                  logoMargin={2}
                  logoBorderRadius={15}
                  quietZone={10}
                />
              </View>
            </View>

            <View style={styles.instructions}>
              <Text style={[styles.instructionTitle, { color: darkMode ? '#FFFFFF' : '#1F2937' }]}>
                Instructions:
              </Text>
              <Text style={[styles.instructionText, { color: darkMode ? '#D1D5DB' : '#6B7280' }]}>
                1. Present this QR code to the barangay staff at the gymnasium
              </Text>
              <Text style={[styles.instructionText, { color: darkMode ? '#D1D5DB' : '#6B7280' }]}>
                2. Staff will scan the code to verify your booking
              </Text>
              <Text style={[styles.instructionText, { color: darkMode ? '#D1D5DB' : '#6B7280' }]}>
                3. Once verified, you can proceed with your gym session
              </Text>
            </View>
          </View>
        ) : (
          <View style={[styles.pendingSection, { backgroundColor: darkMode ? '#374151' : '#FFFFFF' }]}>
            <Icon name="schedule" size={64} color="#F59E0B" />
            <Text style={[styles.pendingTitle, { color: darkMode ? '#FFFFFF' : '#1F2937' }]}>
              Booking Pending
            </Text>
            <Text style={[styles.pendingMessage, { color: darkMode ? '#D1D5DB' : '#6B7280' }]}>
              Your booking is currently pending approval. You will receive a notification once it's confirmed, and then you can access your QR code.
            </Text>
          </View>
        )}

        {/* Booking Details */}
        <View style={[styles.detailsCard, { backgroundColor: darkMode ? '#374151' : '#FFFFFF' }]}>
          <Text style={[styles.detailsTitle, { color: darkMode ? '#FFFFFF' : '#1F2937' }]}>
            Booking Details
          </Text>
          
          <View style={styles.detailRow}>
            <Icon name="sports-gymnastics" size={20} color="#3B82F6" />
            <View style={styles.detailContent}>
              <Text style={[styles.detailLabel, { color: darkMode ? '#9CA3AF' : '#6B7280' }]}>Gymnasium</Text>
              <Text style={[styles.detailValue, { color: darkMode ? '#FFFFFF' : '#1F2937' }]}>
                {booking.gymName}
              </Text>
            </View>
          </View>

          <View style={styles.detailRow}>
            <Icon name="location-on" size={20} color="#3B82F6" />
            <View style={styles.detailContent}>
              <Text style={[styles.detailLabel, { color: darkMode ? '#9CA3AF' : '#6B7280' }]}>Barangay</Text>
              <Text style={[styles.detailValue, { color: darkMode ? '#FFFFFF' : '#1F2937' }]}>
                {booking.barangay}
              </Text>
            </View>
          </View>

          <View style={styles.detailRow}>
            <Icon name="event" size={20} color="#3B82F6" />
            <View style={styles.detailContent}>
              <Text style={[styles.detailLabel, { color: darkMode ? '#9CA3AF' : '#6B7280' }]}>Date</Text>
              <Text style={[styles.detailValue, { color: darkMode ? '#FFFFFF' : '#1F2937' }]}>
                {formatDate(booking.date || booking.startDate || '')}
              </Text>
            </View>
          </View>

          <View style={styles.detailRow}>
            <Icon name="schedule" size={20} color="#3B82F6" />
            <View style={styles.detailContent}>
              <Text style={[styles.detailLabel, { color: darkMode ? '#9CA3AF' : '#6B7280' }]}>Time</Text>
              <Text style={[styles.detailValue, { color: darkMode ? '#FFFFFF' : '#1F2937' }]}>
                {formatTime(booking.startTime || '')} - {formatTime(booking.endTime || '')}
              </Text>
            </View>
          </View>

          <View style={styles.detailRow}>
            <Icon name="attach-money" size={20} color="#3B82F6" />
            <View style={styles.detailContent}>
              <Text style={[styles.detailLabel, { color: darkMode ? '#9CA3AF' : '#6B7280' }]}>Amount</Text>
              <Text style={[styles.detailValue, { color: darkMode ? '#FFFFFF' : '#1F2937' }]}>
                ₱{booking.amount?.toFixed(2) || '0.00'}
              </Text>
            </View>
          </View>
        </View>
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
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: '#6B7280',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    backgroundColor: '#F9FAFB',
  },
  errorTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#1F2937',
    marginTop: 16,
    marginBottom: 8,
  },
  errorMessage: {
    fontSize: 16,
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 24,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    paddingTop: 50,
  },
  backButton: {
    padding: 8,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  shareButton: {
    padding: 8,
  },
  content: {
    flex: 1,
    padding: 20,
  },
  statusCard: {
    borderRadius: 12,
    padding: 16,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  statusHeader: {
    alignItems: 'center',
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    marginBottom: 8,
  },
  statusText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  statusMessage: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
  qrSection: {
    borderRadius: 12,
    padding: 20,
    marginBottom: 20,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  qrTitle: {
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 4,
  },
  qrSubtitle: {
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 20,
  },
  qrContainer: {
    alignItems: 'center',
    marginBottom: 20,
  },
  qrWrapper: {
    padding: 16,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  instructions: {
    width: '100%',
  },
  instructionTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 8,
  },
  instructionText: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 4,
  },
  pendingSection: {
    borderRadius: 12,
    padding: 40,
    marginBottom: 20,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  pendingTitle: {
    fontSize: 20,
    fontWeight: '700',
    marginTop: 16,
    marginBottom: 8,
  },
  pendingMessage: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
  detailsCard: {
    borderRadius: 12,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  detailsTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 16,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  detailContent: {
    flex: 1,
    marginLeft: 12,
  },
  detailLabel: {
    fontSize: 12,
    marginBottom: 2,
  },
  detailValue: {
    fontSize: 16,
    fontWeight: '500',
  },
  backButtonText: {
    color: '#3B82F6',
    fontSize: 16,
    fontWeight: '600',
  },
});

export default BookingQRCodeScreen;

