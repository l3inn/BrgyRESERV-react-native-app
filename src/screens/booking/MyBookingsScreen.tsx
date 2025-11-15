import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Alert,
  ScrollView,
  Modal,
  Share,
  TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import QRCode from 'react-native-qrcode-svg';
import { useNavigation } from '@react-navigation/native';
import { useAuth } from '../../context/AuthContext';
import { useApp } from '../../context/AppContext';
import { firebaseService } from '../../services/FirebaseService';
import { BookingData } from '../../services/FirebaseService';
import { generateBookingQRCode } from '../../utils/qrCodeGenerator';
import { Unsubscribe } from 'firebase/firestore';

const MyBookingsScreen: React.FC = () => {
  const navigation = useNavigation();
  const { currentUser } = useAuth();
  const { darkMode } = useApp();
  const [bookings, setBookings] = useState<BookingData[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedFilter, setSelectedFilter] = useState('all');
  const [showQRModal, setShowQRModal] = useState(false);
  const [selectedBooking, setSelectedBooking] = useState<BookingData | null>(null);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [detailsBooking, setDetailsBooking] = useState<BookingData | null>(null);
  const [gymCharges, setGymCharges] = useState<Record<string, any[]>>({});
  const [chargesLoading, setChargesLoading] = useState(false);
  const [cancelBooking, setCancelBooking] = useState<BookingData | null>(null);
  const [showCancelConfirmation, setShowCancelConfirmation] = useState(false);
  const unsubscribeRef = useRef<Unsubscribe | null>(null);
  const previousBookingsCountRef = useRef<number>(0);

  useEffect(() => {
    if (currentUser) {
      setupRealtimeSubscription();
    }

    // Cleanup function
    return () => {
      if (unsubscribeRef.current) {
        unsubscribeRef.current();
        unsubscribeRef.current = null;
      }
    };
  }, [currentUser]);

  const setupRealtimeSubscription = () => {
    if (!currentUser) return;

    try {
      setLoading(true);
      
      // Clean up existing subscription
      if (unsubscribeRef.current) {
        unsubscribeRef.current();
      }

      // Set up real-time subscription
      unsubscribeRef.current = firebaseService.subscribeToBookingsByUserId(
        currentUser.id,
        (bookingsData) => {
          // Only log on first load or when count changes significantly
          if (previousBookingsCountRef.current === 0 || 
              Math.abs(previousBookingsCountRef.current - bookingsData.length) > 0) {
            console.log('📋 Bookings updated:', bookingsData.length, 'items');
            previousBookingsCountRef.current = bookingsData.length;
          }
          setBookings(bookingsData);
          setLoading(false);
        },
        (error) => {
          console.error('Error in real-time subscription:', error);
          Alert.alert('Error', 'Failed to load bookings. Please try again.');
          setLoading(false);
        }
      );
    } catch (error) {
      console.error('Error setting up real-time subscription:', error);
      Alert.alert('Error', 'Failed to set up real-time updates. Please try again.');
      setLoading(false);
    }
  };

  const loadBookings = async () => {
    if (!currentUser) return;

    try {
      setLoading(true);
      const bookingsData = await firebaseService.getBookingsByUserId(currentUser.id);
      setBookings(bookingsData);
    } catch (error) {
      console.error('Error loading bookings:', error);
      Alert.alert('Error', 'Failed to load bookings. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    // Real-time subscription will automatically update, just refresh the subscription
    setupRealtimeSubscription();
    setRefreshing(false);
  };

  const loadGymCharges = async (gymId: string) => {
    if (gymCharges[gymId]) {
      return gymCharges[gymId]; // Return cached charges
    }

    try {
      setChargesLoading(true);
      const charges = await firebaseService.getCharges(gymId);
      setGymCharges(prev => ({
        ...prev,
        [gymId]: charges
      }));
      return charges;
    } catch (error) {
      console.error('Error loading gym charges:', error);
      return [];
    } finally {
      setChargesLoading(false);
    }
  };

  const openQRModal = (booking: BookingData) => {
    setSelectedBooking(booking);
    setShowQRModal(true);
  };

  const closeQRModal = () => {
    setShowQRModal(false);
    setSelectedBooking(null);
  };

  const openDetailsModal = async (booking: BookingData) => {
    setDetailsBooking(booking);
    setShowDetailsModal(true);
    // Load charges for this gym
    await loadGymCharges(booking.gymId);
  };

  const closeDetailsModal = () => {
    setShowDetailsModal(false);
    setDetailsBooking(null);
  };

  const handleShareQR = async () => {
    if (!selectedBooking) return;

    try {
      const dateTime = getBookingDateTime(selectedBooking);
      const shareContent = {
        message: `Booking QR Code for ${selectedBooking.gymName}\nDate: ${dateTime.date}\nTime: ${dateTime.time}\n\nShow this QR code to the barangay staff for verification.`,
        title: 'Booking QR Code',
      };

      await Share.share(shareContent);
    } catch (error) {
      console.error('Error sharing:', error);
    }
  };

  const handleReschedule = async (booking: BookingData) => {
    try {
      const eligibility = await firebaseService.checkRescheduleEligibility(booking.id);
      
      if (!eligibility.eligible) {
        Alert.alert('Cannot Reschedule', eligibility.reason || 'This booking cannot be rescheduled');
        return;
      }
      
      (navigation as any).navigate('RescheduleBooking', { booking });
    } catch (error) {
      console.error('Error checking reschedule eligibility:', error);
      Alert.alert('Error', 'Failed to check reschedule eligibility. Please try again.');
    }
  };

  const handleCancelBooking = async (booking: BookingData) => {
    setCancelBooking(booking);
    setShowCancelConfirmation(true);
  };

  const closeCancelModal = () => {
    setShowCancelConfirmation(false);
    setCancelBooking(null);
  };

  const proceedToCancellation = () => {
    setShowCancelConfirmation(false);
    (navigation as any).navigate('CancellationScreen', { booking: cancelBooking });
  };


  const getStatusColor = (status: string) => {
    switch (status) {
      case 'confirmed':
        return '#10B981';
      case 'in_session':
        return '#3B82F6';
      case 'pending':
      case 'pending_approval':
        return '#F59E0B';
      case 'cancelled':
        return '#EF4444';
      case 'completed':
        return '#6366F1';
      case 'expired':
        return '#9CA3AF';
      default:
        return '#6B7280';
    }
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case 'pending_approval':
        return 'Pending Approval';
      case 'pending_payment':
        return 'Pending Payment';
      case 'pending_cash_payment':
        return 'Pending Cash Payment';
      case 'in_session':
        return 'In Session';
      case 'expired':
        return 'Expired';
      default:
        return status.charAt(0).toUpperCase() + status.slice(1).replace(/_/g, ' ');
    }
  };

  const renderStatusBadge = (booking: BookingData) => {
    if (booking.cancellationStatus === 'requested') {
      return (
        <View style={styles.cancellationProgressBadge}>
          <Icon name="hourglass-top" size={14} color="#78350F" />
          <Text style={styles.cancellationProgressText} numberOfLines={1} ellipsizeMode="tail">
            Cancellation In Progress
          </Text>
        </View>
      );
    }

    return (
      <View style={[styles.statusBadge, { backgroundColor: getStatusColor(booking.status) }]}>
        <Text style={styles.statusText} numberOfLines={1} ellipsizeMode="tail">
          {getStatusText(booking.status)}
        </Text>
      </View>
    );
  };

  const renderCancellationBadge = (booking: BookingData) => {
    switch (booking.cancellationStatus) {
      case 'requested':
        return null;
      case 'approved':
        return (
          <View style={[styles.cancellationBadge, styles.cancellationBadgeApproved]}>
            <Icon name="check-circle" size={14} color="#065F46" />
            <Text 
              style={[styles.cancellationBadgeText, styles.cancellationBadgeTextApproved]}
              numberOfLines={1}
              ellipsizeMode="tail"
            >
              Cancellation Approved
            </Text>
          </View>
        );
      case 'rejected':
        return (
          <View style={[styles.cancellationBadge, styles.cancellationBadgeRejected]}>
            <Icon name="cancel" size={14} color="#991B1B" />
            <Text 
              style={[styles.cancellationBadgeText, styles.cancellationBadgeTextRejected]}
              numberOfLines={1}
              ellipsizeMode="tail"
            >
              Cancellation Rejected
            </Text>
          </View>
        );
      default:
        return null;
    }
  };

  const formatDate = (dateString: string) => {
    if (!dateString) return 'Date not available';
    
    try {
      const date = new Date(dateString);
      if (isNaN(date.getTime())) {
        return 'Date not available';
      }
      return date.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      });
    } catch (error) {
      console.error('Error formatting date:', error);
      return 'Date not available';
    }
  };

  const formatTime = (dateString: string) => {
    if (!dateString) return 'Time not available';
    
    try {
      const date = new Date(dateString);
      if (isNaN(date.getTime())) {
        return 'Time not available';
      }
      return date.toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch (error) {
      console.error('Error formatting time:', error);
      return 'Time not available';
    }
  };

  const formatPrice = (amount: number) => {
    return new Intl.NumberFormat('en-PH', {
      style: 'currency',
      currency: 'PHP',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount);
  };

  const getChargesForBooking = (booking: BookingData) => {
    const charges = gymCharges[booking.gymId] || [];
    return charges.filter(charge => charge.status === 'active' || charge.isActive === true);
  };

  const calculateChargeAmount = (charge: any, booking: BookingData) => {
    if (charge.type === 'hourly') {
      return charge.amount * (booking.duration || 1);
    }
    return charge.amount;
  };

  // Helper function to get the best available date/time information
  const getBookingDateTime = (booking: BookingData) => {
    // Try to use startDateTime and endDateTime first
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

    // Fallback to individual date and time fields
    let dateStr = 'Date not available';
    let timeStr = 'Time not available';

    // Try to construct date from available fields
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

    // Try to construct time from available fields
    if (booking.startTime && booking.endTime) {
      timeStr = `${booking.startTime} - ${booking.endTime}`;
    } else if (booking.startTime) {
      timeStr = booking.startTime;
    }

    return { date: dateStr, time: timeStr };
  };

  const filteredBookings = bookings.filter(booking => {
    if (selectedFilter === 'all') return true;
    return booking.status === selectedFilter;
  });

  const getGymNameFontSize = (gymName: string) => {
    if (!gymName) return 18;
    const length = gymName.length;
    if (length > 40) return 14;
    if (length > 30) return 15;
    if (length > 25) return 16;
    return 18;
  };

  const renderBookingCard = ({ item: booking }: { item: BookingData }) => (
    <TouchableOpacity
      style={[styles.bookingCard, darkMode && styles.bookingCardDark]}
      onPress={() => {
        // Navigate to booking details
      }}
    >
      <View style={styles.bookingHeader}>
        <View style={styles.bookingInfo}>
          <Text 
            style={[
              styles.gymName, 
              darkMode && styles.gymNameDark,
              { fontSize: getGymNameFontSize(booking.gymName) }
            ]} 
            numberOfLines={2}
            ellipsizeMode="tail"
          >
            {booking.gymName}
          </Text>
          <Text 
            style={[styles.barangay, darkMode && styles.barangayDark]} 
            numberOfLines={1}
            adjustsFontSizeToFit={true}
            minimumFontScale={0.75}
            ellipsizeMode="tail"
          >
            {booking.barangay}
          </Text>
        </View>
        <View style={styles.statusContainer}>
          {renderStatusBadge(booking)}
          {booking.isRescheduled && (
            <View style={styles.rescheduledBadge}>
              <Text 
                style={styles.rescheduledText}
                numberOfLines={1}
                ellipsizeMode="tail"
              >
                Rescheduled {booking.rescheduleCount && booking.rescheduleCount > 1 ? `(${booking.rescheduleCount}x)` : ''}
              </Text>
            </View>
          )}
          {renderCancellationBadge(booking)}
        </View>
      </View>

      <View style={styles.bookingDetails}>
        <View style={styles.detailRow}>
          <Icon name="event" size={16} color="#6B7280" />
          <Text style={[styles.detailText, darkMode && styles.detailTextDark]}>
            {getBookingDateTime(booking).date}
          </Text>
        </View>
        <View style={styles.detailRow}>
          <Icon name="schedule" size={16} color="#6B7280" />
          <Text style={[styles.detailText, darkMode && styles.detailTextDark]}>
            {getBookingDateTime(booking).time}
          </Text>
        </View>
        <View style={styles.detailRow}>
          <Icon name="attach-money" size={16} color="#6B7280" />
          <Text style={[styles.detailText, darkMode && styles.detailTextDark]}>
            {formatPrice(booking.amount || 0)}
          </Text>
        </View>
      </View>

      <View style={styles.bookingActions}>
        {(booking.status === 'confirmed' || booking.status === 'pending') && (
          <TouchableOpacity
            style={styles.rescheduleButton}
            onPress={() => handleReschedule(booking)}
          >
            <Icon name="update" size={16} color="#3B82F6" />
            <Text style={styles.rescheduleButtonText}>Reschedule</Text>
          </TouchableOpacity>
        )}
        {(booking.status === 'pending' || booking.status === 'pending_approval' || booking.status === 'confirmed') && (
          <TouchableOpacity 
            style={styles.cancelButton}
            onPress={() => handleCancelBooking(booking)}
          >
            <Icon name="cancel" size={16} color="#DC2626" />
            <Text style={styles.cancelButtonText}>Cancel</Text>
          </TouchableOpacity>
        )}
        {booking.status === 'confirmed' && (
          <TouchableOpacity
            style={styles.qrButton}
            onPress={() => openQRModal(booking)}
          >
            <Icon name="qr-code" size={16} color="#FFFFFF" />
            <Text style={styles.qrButtonText}>View QR Code</Text>
          </TouchableOpacity>
        )}
        <TouchableOpacity 
          style={styles.detailsButton}
          onPress={() => {
            // Navigate to MyBookingsDetailsScreen instead of opening modal
            (navigation as any).navigate('MyBookingsDetails', { 
              bookingId: booking.id, 
              booking: booking 
            });
          }}
        >
          <Icon name="info" size={16} color="#3B82F6" />
          <Text style={styles.detailsButtonText}>Details</Text>
        </TouchableOpacity>
      </View>
    </TouchableOpacity>
  );

  if (loading) {
    return (
      <SafeAreaView style={[styles.container, darkMode && styles.containerDark]}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#3B82F6" />
          <Text style={styles.loadingText}>Loading bookings...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, darkMode && styles.containerDark]}>
      {/* Header */}
      <View style={[styles.header, darkMode && styles.headerDark]}>
        <Text style={[styles.headerTitle, darkMode && styles.headerTitleDark]}>
          My Bookings
        </Text>
        <Text style={[styles.headerSubtitle, darkMode && styles.headerSubtitleDark]}>
          Manage your gymnasium reservations
        </Text>
      </View>

      {/* Filter Tabs */}
      <View style={[styles.filterContainer, darkMode && styles.filterContainerDark]}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <TouchableOpacity
            style={[
              styles.filterButton,
              selectedFilter === 'all' && styles.filterButtonActive
            ]}
            onPress={() => setSelectedFilter('all')}
          >
            <Text style={[
              styles.filterButtonText,
              selectedFilter === 'all' && styles.filterButtonTextActive
            ]}>
              All
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.filterButton,
              selectedFilter === 'pending' && styles.filterButtonActive
            ]}
            onPress={() => setSelectedFilter('pending')}
          >
            <Text style={[
              styles.filterButtonText,
              selectedFilter === 'pending' && styles.filterButtonTextActive
            ]}>
              Pending
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.filterButton,
              selectedFilter === 'confirmed' && styles.filterButtonActive
            ]}
            onPress={() => setSelectedFilter('confirmed')}
          >
            <Text style={[
              styles.filterButtonText,
              selectedFilter === 'confirmed' && styles.filterButtonTextActive
            ]}>
              Confirmed
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.filterButton,
              selectedFilter === 'completed' && styles.filterButtonActive
            ]}
            onPress={() => setSelectedFilter('completed')}
          >
            <Text style={[
              styles.filterButtonText,
              selectedFilter === 'completed' && styles.filterButtonTextActive
            ]}>
              Completed
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </View>

      {/* Bookings List */}
      <FlatList
        data={filteredBookings}
        renderItem={renderBookingCard}
        keyExtractor={(item) => item.id}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        contentContainerStyle={styles.bookingsList}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Icon name="event-busy" size={64} color="#9CA3AF" />
            <Text style={[styles.emptyTitle, darkMode && styles.emptyTitleDark]}>
              No bookings found
            </Text>
            <Text style={[styles.emptySubtitle, darkMode && styles.emptySubtitleDark]}>
              {selectedFilter === 'all' 
                ? "You haven't made any bookings yet"
                : `No ${selectedFilter} bookings found`
              }
            </Text>
            <TouchableOpacity
              style={styles.exploreButton}
              onPress={() => (navigation as any).navigate('Explore')}
            >
              <Text style={styles.exploreButtonText}>Explore Gyms</Text>
            </TouchableOpacity>
          </View>
        }
      />

      {/* QR Code Modal */}
      <Modal
        visible={showQRModal}
        transparent={true}
        animationType="fade"
        onRequestClose={closeQRModal}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, darkMode && styles.modalContentDark]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, darkMode && styles.modalTitleDark]}>
                Booking QR Code
              </Text>
              <TouchableOpacity onPress={closeQRModal} style={styles.closeButton}>
                <Icon name="close" size={24} color={darkMode ? '#FFFFFF' : '#1F2937'} />
              </TouchableOpacity>
            </View>

            {selectedBooking && (
              <View style={styles.qrModalContent}>
                <View style={styles.qrModalWrapper}>
                  <QRCode
                    value={generateBookingQRCode(selectedBooking)}
                    size={200}
                    color="#000000"
                    backgroundColor="#FFFFFF"
                    logoSize={30}
                    logoMargin={2}
                    logoBorderRadius={15}
                    quietZone={10}
                  />
                </View>

                <View style={styles.bookingInfo}>
                  <Text style={[styles.bookingInfoTitle, darkMode && styles.bookingInfoTitleDark]}>
                    {selectedBooking.gymName}
                  </Text>
                  <Text style={[styles.bookingInfoText, darkMode && styles.bookingInfoTextDark]}>
                    {selectedBooking.barangay}
                  </Text>
                  <Text style={[styles.bookingInfoText, darkMode && styles.bookingInfoTextDark]}>
                    {getBookingDateTime(selectedBooking).date}
                  </Text>
                  <Text style={[styles.bookingInfoText, darkMode && styles.bookingInfoTextDark]}>
                    {getBookingDateTime(selectedBooking).time}
                  </Text>
                </View>

                <View style={styles.instructions}>
                  <Text style={[styles.instructionTitle, darkMode && styles.instructionTitleDark]}>
                    Instructions:
                  </Text>
                  <Text style={[styles.instructionText, darkMode && styles.instructionTextDark]}>
                    • Present this QR code to barangay staff at the gymnasium
                  </Text>
                  <Text style={[styles.instructionText, darkMode && styles.instructionTextDark]}>
                    • Staff will scan the code to verify your booking
                  </Text>
                  <Text style={[styles.instructionText, darkMode && styles.instructionTextDark]}>
                    • Once verified, you can proceed with your gym session
                  </Text>
                </View>

                <View style={styles.modalActions}>
                  <TouchableOpacity style={styles.shareButton} onPress={handleShareQR}>
                    <Icon name="share" size={20} color="#FFFFFF" />
                    <Text style={styles.shareButtonText}>Share</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.closeModalButton} onPress={closeQRModal}>
                    <Text style={styles.closeModalButtonText}>Close</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </View>
        </View>
      </Modal>

      {/* Booking Details Modal */}
      <Modal
        visible={showDetailsModal}
        transparent={true}
        animationType="fade"
        onRequestClose={closeDetailsModal}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, darkMode && styles.modalContentDark]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, darkMode && styles.modalTitleDark]}>
                Booking Details
              </Text>
              <TouchableOpacity onPress={closeDetailsModal} style={styles.closeButton}>
                <Icon name="close" size={24} color={darkMode ? '#FFFFFF' : '#1F2937'} />
              </TouchableOpacity>
            </View>

            {detailsBooking && (
              <ScrollView style={styles.detailsContent} showsVerticalScrollIndicator={false}>
                {/* Basic Information */}
                <View style={styles.detailsSection}>
                  <Text style={[styles.sectionTitle, darkMode && styles.sectionTitleDark]}>
                    Basic Information
                  </Text>
                  <View style={styles.detailItem}>
                    <Text style={[styles.detailLabel, darkMode && styles.detailLabelDark]}>
                      Booking ID
                    </Text>
                    <View style={[styles.bookingIdBadge, { backgroundColor: '#3B82F6' }]}>
                      <Text style={styles.bookingIdText}>
                        #{detailsBooking.id}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.detailItem}>
                    <Text style={[styles.detailLabel, darkMode && styles.detailLabelDark]}>
                      Gymnasium
                    </Text>
                    <Text style={[styles.detailValue, darkMode && styles.detailValueDark]}>
                      {detailsBooking.gymName}
                    </Text>
                  </View>
                  <View style={styles.detailItem}>
                    <Text style={[styles.detailLabel, darkMode && styles.detailLabelDark]}>
                      Barangay
                    </Text>
                    <Text style={[styles.detailValue, darkMode && styles.detailValueDark]}>
                      {detailsBooking.barangay}
                    </Text>
                  </View>
                  <View style={styles.detailItem}>
                    <Text style={[styles.detailLabel, darkMode && styles.detailLabelDark]}>
                      Status
                    </Text>
                    <View style={[styles.statusBadge, { backgroundColor: getStatusColor(detailsBooking.status) }]}>
                      <Text style={styles.statusText}>
                        {getStatusText(detailsBooking.status)}
                      </Text>
                    </View>
                  </View>
                </View>

                {/* Date & Time Information */}
                <View style={styles.detailsSection}>
                  <Text style={[styles.sectionTitle, darkMode && styles.sectionTitleDark]}>
                    Date & Time
                  </Text>
                  <View style={styles.detailItem}>
                    <Text style={[styles.detailLabel, darkMode && styles.detailLabelDark]}>
                      Date
                    </Text>
                    <Text style={[styles.detailValue, darkMode && styles.detailValueDark]}>
                      {getBookingDateTime(detailsBooking).date}
                    </Text>
                  </View>
                  <View style={styles.detailItem}>
                    <Text style={[styles.detailLabel, darkMode && styles.detailLabelDark]}>
                      Time
                    </Text>
                    <Text style={[styles.detailValue, darkMode && styles.detailValueDark]}>
                      {getBookingDateTime(detailsBooking).time}
                    </Text>
                  </View>
                  {detailsBooking.duration && (
                    <View style={styles.detailItem}>
                      <Text style={[styles.detailLabel, darkMode && styles.detailLabelDark]}>
                        Duration
                      </Text>
                      <Text style={[styles.detailValue, darkMode && styles.detailValueDark]}>
                        {detailsBooking.duration} hours
                      </Text>
                    </View>
                  )}
                </View>

                {/* Payment Information */}
                <View style={styles.detailsSection}>
                  <Text style={[styles.sectionTitle, darkMode && styles.sectionTitleDark]}>
                    Payment Information
                  </Text>
                  <View style={styles.detailItem}>
                    <Text style={[styles.detailLabel, darkMode && styles.detailLabelDark]}>
                      Amount
                    </Text>
                    <Text style={[styles.detailValue, darkMode && styles.detailValueDark]}>
                      {formatPrice(detailsBooking.amount || 0)}
                    </Text>
                  </View>
                  {detailsBooking.paymentStatus && (
                    <View style={styles.detailItem}>
                      <Text style={[styles.detailLabel, darkMode && styles.detailLabelDark]}>
                        Payment Status
                      </Text>
                      <Text style={[styles.detailValue, darkMode && styles.detailValueDark]}>
                        {detailsBooking.paymentStatus.charAt(0).toUpperCase() + detailsBooking.paymentStatus.slice(1)}
                      </Text>
                    </View>
                  )}
                  {detailsBooking.payment?.method && (
                    <View style={styles.detailItem}>
                      <Text style={[styles.detailLabel, darkMode && styles.detailLabelDark]}>
                        Payment Method
                      </Text>
                      <Text style={[styles.detailValue, darkMode && styles.detailValueDark]}>
                        {detailsBooking.payment.method}
                      </Text>
                    </View>
                  )}
                </View>

                {/* Charges Information */}
                {detailsBooking && (
                  <View style={styles.detailsSection}>
                    <Text style={[styles.sectionTitle, darkMode && styles.sectionTitleDark]}>
                      Additional Charges
                    </Text>
                    {chargesLoading ? (
                      <View style={styles.loadingContainer}>
                        <ActivityIndicator size="small" color="#3B82F6" />
                        <Text style={[styles.chargesLoadingText, darkMode && styles.chargesLoadingTextDark]}>
                          Loading charges...
                        </Text>
                      </View>
                    ) : getChargesForBooking(detailsBooking).length > 0 ? (
                      getChargesForBooking(detailsBooking).map((charge, index) => {
                      const chargeAmount = calculateChargeAmount(charge, detailsBooking);
                      const isRequired = charge.isRequired || false;
                      
                      return (
                        <View key={charge.id || index} style={styles.detailItem}>
                          <View style={styles.chargeItem}>
                            <View style={styles.chargeInfo}>
                              <Text style={[styles.chargeName, darkMode && styles.chargeNameDark]}>
                                {charge.name}
                                {isRequired && (
                                  <Text style={[styles.requiredText, darkMode && styles.requiredTextDark]}> (Required)</Text>
                                )}
                              </Text>
                              <Text style={[styles.chargeDescription, darkMode && styles.chargeDescriptionDark]}>
                                {charge.description}
                              </Text>
                              <Text style={[styles.chargeType, darkMode && styles.chargeTypeDark]}>
                                {charge.type === 'hourly' ? 'Per hour' : 'Fixed amount'}
                              </Text>
                            </View>
                            <View style={styles.chargeAmount}>
                              <Text style={[styles.chargeAmountText, darkMode && styles.chargeAmountTextDark]}>
                                {formatPrice(chargeAmount)}
                              </Text>
                            </View>
                          </View>
                        </View>
                      );
                    })
                    ) : (
                      <Text style={[styles.noChargesText, darkMode && styles.noChargesTextDark]}>
                        No additional charges for this gymnasium.
                      </Text>
                    )}
                  </View>
                )}

                {/* User Information */}
                <View style={styles.detailsSection}>
                  <Text style={[styles.sectionTitle, darkMode && styles.sectionTitleDark]}>
                    User Information
                  </Text>
                  {detailsBooking.userName && (
                    <View style={styles.detailItem}>
                      <Text style={[styles.detailLabel, darkMode && styles.detailLabelDark]}>
                        Name
                      </Text>
                      <Text style={[styles.detailValue, darkMode && styles.detailValueDark]}>
                        {detailsBooking.userName}
                      </Text>
                    </View>
                  )}
                  {detailsBooking.userEmail && (
                    <View style={styles.detailItem}>
                      <Text style={[styles.detailLabel, darkMode && styles.detailLabelDark]}>
                        Email
                      </Text>
                      <Text style={[styles.detailValue, darkMode && styles.detailValueDark]}>
                        {detailsBooking.userEmail}
                      </Text>
                    </View>
                  )}
                  {detailsBooking.userPhone && (
                    <View style={styles.detailItem}>
                      <Text style={[styles.detailLabel, darkMode && styles.detailLabelDark]}>
                        Phone
                      </Text>
                      <Text style={[styles.detailValue, darkMode && styles.detailValueDark]}>
                        {detailsBooking.userPhone}
                      </Text>
                    </View>
                  )}
                </View>

                {/* Additional Information */}
                {(detailsBooking.purpose || detailsBooking.notes) && (
                  <View style={styles.detailsSection}>
                    <Text style={[styles.sectionTitle, darkMode && styles.sectionTitleDark]}>
                      Additional Information
                    </Text>
                    {detailsBooking.purpose && (
                      <View style={styles.detailItem}>
                        <Text style={[styles.detailLabel, darkMode && styles.detailLabelDark]}>
                          Purpose
                        </Text>
                        <Text style={[styles.detailValue, darkMode && styles.detailValueDark]}>
                          {detailsBooking.purpose}
                        </Text>
                      </View>
                    )}
                    {detailsBooking.notes && (
                      <View style={styles.detailItem}>
                        <Text style={[styles.detailLabel, darkMode && styles.detailLabelDark]}>
                          Notes
                        </Text>
                        <Text style={[styles.detailValue, darkMode && styles.detailValueDark]}>
                          {detailsBooking.notes}
                        </Text>
                      </View>
                    )}
                  </View>
                )}

                {/* Reschedule Information */}
                {detailsBooking.isRescheduled && (
                  <View style={styles.detailsSection}>
                    <Text style={[styles.sectionTitle, darkMode && styles.sectionTitleDark]}>
                      Reschedule Information
                    </Text>
                    <View style={styles.detailItem}>
                      <Text style={[styles.detailLabel, darkMode && styles.detailLabelDark]}>
                        Reschedule Count
                      </Text>
                      <Text style={[styles.detailValue, darkMode && styles.detailValueDark]}>
                        {detailsBooking.rescheduleCount || 0} time(s)
                      </Text>
                    </View>
                    {detailsBooking.originalBookingDate && (
                      <View style={styles.detailItem}>
                        <Text style={[styles.detailLabel, darkMode && styles.detailLabelDark]}>
                          Original Date
                        </Text>
                        <Text style={[styles.detailValue, darkMode && styles.detailValueDark]}>
                          {formatDate(detailsBooking.originalBookingDate)}
                        </Text>
                      </View>
                    )}
                  </View>
                )}

              </ScrollView>
            )}

            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.closeModalButton} onPress={closeDetailsModal}>
                <Text style={styles.closeModalButtonText}>Close</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Cancel Confirmation Modal */}
      <Modal
        visible={showCancelConfirmation}
        transparent={true}
        animationType="fade"
        onRequestClose={closeCancelModal}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, darkMode && styles.modalContentDark]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, darkMode && styles.modalTitleDark]}>
                Cancel Booking
              </Text>
              <TouchableOpacity onPress={closeCancelModal} style={styles.closeButton}>
                <Icon name="close" size={24} color={darkMode ? '#FFFFFF' : '#1F2937'} />
              </TouchableOpacity>
            </View>

            {cancelBooking && (
              <View style={styles.confirmationContent}>
                <View style={styles.warningContainer}>
                  <Icon name="warning" size={48} color="#F59E0B" />
                  <Text style={[styles.warningTitle, darkMode && styles.warningTitleDark]}>
                    Are you sure you want to cancel?
                  </Text>
                  <Text style={[styles.warningText, darkMode && styles.warningTextDark]}>
                    This action cannot be undone. You will lose your reservation for:
                  </Text>
                </View>

                <View style={styles.bookingSummary}>
                  <View style={styles.bookingSummaryItem}>
                    <Icon name="fitness-center" size={20} color="#3B82F6" />
                    <Text style={[styles.bookingSummaryText, darkMode && styles.bookingSummaryTextDark]}>
                      {cancelBooking.gymName}
                    </Text>
                  </View>
                  <View style={styles.bookingSummaryItem}>
                    <Icon name="location-on" size={20} color="#3B82F6" />
                    <Text style={[styles.bookingSummaryText, darkMode && styles.bookingSummaryTextDark]}>
                      {cancelBooking.barangay}
                    </Text>
                  </View>
                  <View style={styles.bookingSummaryItem}>
                    <Icon name="event" size={20} color="#3B82F6" />
                    <Text style={[styles.bookingSummaryText, darkMode && styles.bookingSummaryTextDark]}>
                      {getBookingDateTime(cancelBooking).date}
                    </Text>
                  </View>
                  <View style={styles.bookingSummaryItem}>
                    <Icon name="schedule" size={20} color="#3B82F6" />
                    <Text style={[styles.bookingSummaryText, darkMode && styles.bookingSummaryTextDark]}>
                      {getBookingDateTime(cancelBooking).time}
                    </Text>
                  </View>
                  <View style={styles.bookingSummaryItem}>
                    <Icon name="attach-money" size={20} color="#3B82F6" />
                    <Text style={[styles.bookingSummaryText, darkMode && styles.bookingSummaryTextDark]}>
                      {formatPrice(cancelBooking.amount || 0)}
                    </Text>
                  </View>
                </View>

                <View style={styles.confirmationActions}>
                  <TouchableOpacity 
                    style={styles.keepBookingButton} 
                    onPress={closeCancelModal}
                  >
                    <Text style={styles.keepBookingButtonText}>Keep Booking</Text>
                  </TouchableOpacity>
                  <TouchableOpacity 
                    style={styles.proceedCancelButton} 
                    onPress={proceedToCancellation}
                  >
                    <Icon name="arrow-forward" size={16} color="#FFFFFF" />
                    <Text style={styles.proceedCancelButtonText}>Proceed to Cancel</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}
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
    backgroundColor: '#F9FAFB',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: '#6B7280',
  },
  header: {
    paddingHorizontal: 20,
    paddingVertical: 20,
    backgroundColor: 'white',
  },
  headerDark: {
    backgroundColor: '#374151',
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 4,
  },
  headerTitleDark: {
    color: 'white',
  },
  headerSubtitle: {
    fontSize: 16,
    color: '#6B7280',
  },
  headerSubtitleDark: {
    color: '#9CA3AF',
  },
  filterContainer: {
    backgroundColor: 'white',
    paddingVertical: 16,
    paddingHorizontal: 20,
  },
  filterContainerDark: {
    backgroundColor: '#374151',
  },
  filterButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#F3F4F6',
    marginRight: 12,
  },
  filterButtonActive: {
    backgroundColor: '#3B82F6',
  },
  filterButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#6B7280',
  },
  filterButtonTextActive: {
    color: 'white',
  },
  bookingsList: {
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  bookingCard: {
    backgroundColor: 'white',
    borderRadius: 16,
    marginBottom: 16,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
    overflow: 'hidden',
  },
  bookingCardDark: {
    backgroundColor: '#374151',
  },
  bookingHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
    gap: 8,
    width: '100%',
  },
  bookingInfo: {
    flex: 1,
    flexShrink: 1,
    minWidth: 0,
    paddingRight: 8,
  },
  gymName: {
    fontSize: 18,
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
  statusContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-start',
    justifyContent: 'flex-end',
    gap: 6,
    flexShrink: 1,
    minWidth: 0,
    flexBasis: '40%',
    maxWidth: '40%',
    alignSelf: 'flex-start',
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    maxWidth: '100%',
    flexShrink: 1,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
    color: 'white',
  },
  cancellationProgressBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    maxWidth: '100%',
    flexShrink: 1,
  },
  cancellationProgressText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#B45309',
  },
  cancellationBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    maxWidth: '100%',
    flexShrink: 1,
  },
  cancellationBadgeApproved: {
    backgroundColor: '#DCFCE7',
  },
  cancellationBadgeRejected: {
    backgroundColor: '#FEE2E2',
  },
  cancellationBadgeText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#92400E',
  },
  cancellationBadgeTextApproved: {
    color: '#065F46',
  },
  cancellationBadgeTextRejected: {
    color: '#991B1B',
  },
  rescheduledBadge: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    maxWidth: '100%',
    flexShrink: 1,
  },
  rescheduledText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#92400E',
  },
  bookingDetails: {
    marginBottom: 16,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  detailText: {
    fontSize: 14,
    color: '#6B7280',
    marginLeft: 8,
  },
  detailTextDark: {
    color: '#9CA3AF',
  },
  bookingActions: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
  },
  rescheduleButton: {
    flex: 1,
    minWidth: 100,
    backgroundColor: '#EBF8FF',
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderRadius: 8,
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
  },
  rescheduleButtonText: {
    color: '#3B82F6',
    fontSize: 12,
    fontWeight: '600',
  },
  cancelButton: {
    flex: 1,
    minWidth: 100,
    backgroundColor: '#FEE2E2',
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderRadius: 8,
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
  },
  cancelButtonText: {
    color: '#DC2626',
    fontSize: 12,
    fontWeight: '600',
  },
  qrButton: {
    flex: 1,
    minWidth: 100,
    backgroundColor: '#10B981',
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderRadius: 8,
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
  },
  qrButtonText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },
  detailsButton: {
    flex: 1,
    minWidth: 100,
    backgroundColor: '#F3F4F6',
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderRadius: 8,
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
  },
  detailsButtonText: {
    color: '#6B7280',
    fontSize: 12,
    fontWeight: '600',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 60,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1F2937',
    marginTop: 16,
    marginBottom: 8,
  },
  emptyTitleDark: {
    color: 'white',
  },
  emptySubtitle: {
    fontSize: 16,
    color: '#6B7280',
    textAlign: 'center',
    marginBottom: 24,
  },
  emptySubtitleDark: {
    color: '#9CA3AF',
  },
  exploreButton: {
    backgroundColor: '#3B82F6',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  exploreButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  // Modal styles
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
    maxWidth: 400,
    maxHeight: '90%',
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
  closeButton: {
    padding: 4,
  },
  qrModalContent: {
    alignItems: 'center',
  },
  qrModalWrapper: {
    padding: 16,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
    marginBottom: 20,
  },
  bookingInfo: {
    alignItems: 'center',
    marginBottom: 20,
  },
  bookingInfoTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 8,
  },
  bookingInfoTitleDark: {
    color: 'white',
  },
  bookingInfoText: {
    fontSize: 14,
    color: '#6B7280',
    marginBottom: 4,
  },
  bookingInfoTextDark: {
    color: '#9CA3AF',
  },
  instructions: {
    width: '100%',
    marginBottom: 20,
  },
  instructionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 8,
  },
  instructionTitleDark: {
    color: 'white',
  },
  instructionText: {
    fontSize: 14,
    color: '#6B7280',
    lineHeight: 20,
    marginBottom: 4,
  },
  instructionTextDark: {
    color: '#9CA3AF',
  },
  modalActions: {
    flexDirection: 'row',
    gap: 12,
  },
  shareButton: {
    flex: 1,
    backgroundColor: '#10B981',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
  },
  shareButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  closeModalButton: {
    flex: 1,
    backgroundColor: '#6B7280',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  closeModalButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  // Booking Details Modal styles
  detailsContent: {
    maxHeight: 400,
    marginBottom: 20,
  },
  detailsSection: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
    paddingBottom: 8,
  },
  sectionTitleDark: {
    color: 'white',
    borderBottomColor: '#4B5563',
  },
  detailItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
    paddingVertical: 4,
  },
  detailLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: '#6B7280',
    flex: 1,
  },
  detailLabelDark: {
    color: '#9CA3AF',
  },
  detailValue: {
    fontSize: 14,
    color: '#1F2937',
    flex: 2,
    textAlign: 'right',
    fontWeight: '400',
  },
  detailValueDark: {
    color: 'white',
  },
  bookingIdBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    alignSelf: 'flex-end',
  },
  bookingIdText: {
    fontSize: 12,
    fontWeight: '600',
    color: 'white',
  },
  // Charge styles
  chargeItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingVertical: 8,
    paddingHorizontal: 4,
    backgroundColor: '#F9FAFB',
    borderRadius: 8,
    marginBottom: 8,
  },
  chargeInfo: {
    flex: 1,
    marginRight: 12,
  },
  chargeName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 4,
  },
  chargeNameDark: {
    color: 'white',
  },
  requiredText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#DC2626',
  },
  requiredTextDark: {
    color: '#F87171',
  },
  chargeDescription: {
    fontSize: 12,
    color: '#6B7280',
    marginBottom: 4,
    lineHeight: 16,
  },
  chargeDescriptionDark: {
    color: '#9CA3AF',
  },
  chargeType: {
    fontSize: 11,
    color: '#9CA3AF',
    fontStyle: 'italic',
  },
  chargeTypeDark: {
    color: '#6B7280',
  },
  chargeAmount: {
    alignItems: 'flex-end',
  },
  chargeAmountText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#059669',
  },
  chargeAmountTextDark: {
    color: '#10B981',
  },
  chargesLoadingText: {
    fontSize: 14,
    color: '#6B7280',
    marginLeft: 8,
  },
  chargesLoadingTextDark: {
    color: '#9CA3AF',
  },
  noChargesText: {
    fontSize: 14,
    color: '#6B7280',
    fontStyle: 'italic',
    textAlign: 'center',
    paddingVertical: 16,
  },
  noChargesTextDark: {
    color: '#9CA3AF',
  },
  // Confirmation Modal styles
  confirmationContent: {
    alignItems: 'center',
  },
  bookingSummary: {
    width: '100%',
    backgroundColor: '#F9FAFB',
    borderRadius: 12,
    padding: 16,
    marginBottom: 24,
  },
  bookingSummaryItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  bookingSummaryText: {
    fontSize: 14,
    color: '#1F2937',
    marginLeft: 12,
    fontWeight: '500',
  },
  bookingSummaryTextDark: {
    color: 'white',
  },
  confirmationActions: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
  },
  proceedCancelButton: {
    flex: 1,
    backgroundColor: '#F59E0B',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
  },
  proceedCancelButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  // Confirmation Modal styles
  warningContainer: {
    alignItems: 'center',
    marginBottom: 24,
    paddingHorizontal: 16,
  },
  warningTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1F2937',
    marginTop: 12,
    marginBottom: 8,
  },
  warningTitleDark: {
    color: 'white',
  },
  warningText: {
    fontSize: 16,
    color: '#6B7280',
    textAlign: 'center',
    marginBottom: 16,
  },
  warningTextDark: {
    color: '#9CA3AF',
  },
  keepBookingButton: {
    flex: 1,
    backgroundColor: '#F3F4F6',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  keepBookingButtonText: {
    color: '#6B7280',
    fontSize: 14,
    fontWeight: '600',
  },
});

export default MyBookingsScreen;

