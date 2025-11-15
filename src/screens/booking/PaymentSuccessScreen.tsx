import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  StatusBar,
  ScrollView,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRoute, useNavigation, RouteProp } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { firebaseService } from '../../services/FirebaseService';

type RootStackParamList = {
  PaymentSuccess: {
    bookingId: string;
    paymentAmount: number;
    paymentMethod: string;
    gymName: string;
    bookingDate: string;
    bookingTime: string;
  };
  BookingPending: {
    bookingId: string;
    booking: any;
    gym: any;
    userInfo: any;
    isWeeklyBooking: boolean;
    isDateRangeBooking: boolean;
    isWholeDayBooking: boolean;
    weeklyBookingIds: string[];
    dateRangeBookingIds: string[];
    wholeDayBookingIds: string[];
    weeklyBookingCount: number;
    dateRangeBookingCount: number;
    wholeDayBookingCount: number;
  };
};

type PaymentSuccessRouteProp = RouteProp<RootStackParamList, 'PaymentSuccess'>;
type PaymentSuccessNavigationProp = StackNavigationProp<RootStackParamList, 'PaymentSuccess'>;

const PaymentSuccessScreen: React.FC = () => {
  const route = useRoute<PaymentSuccessRouteProp>();
  const navigation = useNavigation<PaymentSuccessNavigationProp>();
  const insets = useSafeAreaInsets();
  const { bookingId, paymentAmount, paymentMethod, gymName, bookingDate, bookingTime } = route.params;

  const [isLoading, setIsLoading] = useState(false);
  const [bookingData, setBookingData] = useState<any>(null);
  const [gymData, setGymData] = useState<any>(null);
  const [userData, setUserData] = useState<any>(null);

  useEffect(() => {
    loadBookingData();
  }, [bookingId]);

  const loadBookingData = async () => {
    try {
      setIsLoading(true);
      
      // Load booking data
      const booking = await firebaseService.getBooking(bookingId);
      if (!booking) {
        Alert.alert('Error', 'Booking not found. Please try again.');
        return;
      }
      
      setBookingData(booking);
      
      // Load gym data
      const gym = await firebaseService.getGym(booking.gymId);
      setGymData(gym);
      
      // Load user data
      const user = await firebaseService.getUser(booking.userId);
      setUserData(user);
      
    } catch (error) {
      console.error('Error loading booking data:', error);
      Alert.alert('Error', 'Failed to load booking information. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleContinueToPending = () => {
    if (!bookingData || !gymData || !userData) {
      Alert.alert('Error', 'Booking information not loaded. Please try again.');
      return;
    }

    // Navigate to booking pending screen with all required data
    navigation.replace('BookingPending', {
      bookingId: bookingId,
      booking: bookingData,
      gym: gymData,
      userInfo: userData,
      isWeeklyBooking: (bookingData as any).isWeeklyBooking || false,
      isDateRangeBooking: (bookingData as any).isDateRangeBooking || false,
      isWholeDayBooking: (bookingData as any).isWholeDayBooking || false,
      weeklyBookingIds: (bookingData as any).isWeeklyBooking ? [bookingId] : [],
      dateRangeBookingIds: (bookingData as any).isDateRangeBooking ? [bookingId] : [],
      wholeDayBookingIds: (bookingData as any).isWholeDayBooking ? [bookingId] : [],
      weeklyBookingCount: (bookingData as any).isWeeklyBooking ? ((bookingData as any).weeklyBookingTotal || 1) : 0,
      dateRangeBookingCount: (bookingData as any).isDateRangeBooking ? ((bookingData as any).dateRangeBookingTotal || 1) : 0,
      wholeDayBookingCount: (bookingData as any).isWholeDayBooking ? ((bookingData as any).wholeDayBookingTotal || 1) : 0
    });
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
    return new Date(dateString).toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  if (isLoading) {
    return (
      <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
        <StatusBar barStyle="dark-content" backgroundColor="#f8fafc" />
        <View style={[styles.loadingContainer, { paddingTop: Math.max(insets.top, 20) + 20 }]}>
          <ActivityIndicator size="large" color="#3b82f6" />
          <Text style={styles.loadingText}>Loading booking information...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <StatusBar barStyle="dark-content" backgroundColor="#f8fafc" />
      
      <ScrollView 
        style={styles.scrollContainer}
        contentContainerStyle={[
          styles.content,
          { paddingTop: Math.max(insets.top, 20) + 20 }
        ]}
        showsVerticalScrollIndicator={true}
        bounces={true}
        scrollEnabled={true}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.contentWrapper}>
          {/* Success Icon */}
          <View style={styles.iconContainer}>
          <Icon name="check-circle" size={80} color="#10b981" />
        </View>

        {/* Success Message */}
        <View style={styles.messageContainer}>
          <Text style={styles.title}>Payment Successful!</Text>
          <Text style={styles.subtitle}>
            Your payment has been processed successfully. Your booking is now being reviewed by the barangay staff.
          </Text>
        </View>

        {/* Payment Details */}
        <View style={styles.detailsContainer}>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Payment Amount</Text>
            <Text style={styles.detailValue}>{formatPrice(paymentAmount)}</Text>
          </View>
          
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Payment Method</Text>
            <Text style={styles.detailValue}>{paymentMethod}</Text>
          </View>
          
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Gymnasium</Text>
            <Text style={styles.detailValue}>{gymName}</Text>
          </View>
          
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Booking Date</Text>
            <Text style={styles.detailValue}>{formatDate(bookingDate)}</Text>
          </View>
          
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Time Slot</Text>
            <Text style={styles.detailValue}>{bookingTime}</Text>
          </View>
        </View>

        {/* Next Steps Info */}
        <View style={styles.nextStepsContainer}>
          <View style={styles.nextStepsHeader}>
            <Icon name="access-time" size={20} color="#6b7280" />
            <Text style={styles.nextStepsTitle}>What happens next?</Text>
          </View>
          
          <View style={styles.stepsList}>
            <View style={styles.stepItem}>
              <View style={styles.stepNumber}>
                <Text style={styles.stepNumberText}>1</Text>
              </View>
              <Text style={styles.stepText}>
                Your booking request is being reviewed by barangay staff
              </Text>
            </View>
            
            <View style={styles.stepItem}>
              <View style={styles.stepNumber}>
                <Text style={styles.stepNumberText}>2</Text>
              </View>
              <Text style={styles.stepText}>
                You'll receive a notification once your booking is approved
              </Text>
            </View>
            
            <View style={styles.stepItem}>
              <View style={styles.stepNumber}>
                <Text style={styles.stepNumberText}>3</Text>
              </View>
              <Text style={styles.stepText}>
                You can track your booking status in real-time
              </Text>
            </View>
          </View>
        </View>

        {/* Important Note */}
        <View style={styles.noteContainer}>
          <Icon name="warning" size={16} color="#f59e0b" />
          <Text style={styles.noteText}>
            Please keep this booking reference for your records. You can view your booking status anytime in the app.
          </Text>
        </View>

        {/* Continue Button */}
        <TouchableOpacity
          style={styles.continueButton}
          onPress={handleContinueToPending}
          activeOpacity={0.8}
        >
          <Text style={styles.continueButtonText}>View Booking Status</Text>
          <Icon name="arrow-forward" size={20} color="#ffffff" />
        </TouchableOpacity>
        
        {/* Extra space to ensure scrolling works */}
        <View style={styles.bottomSpacer} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: '#6b7280',
    textAlign: 'center',
  },
  scrollContainer: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingBottom: 40,
    paddingVertical: 20,
  },
  contentWrapper: {
    flex: 1,
    justifyContent: 'center',
    minHeight: '100%',
  },
  bottomSpacer: {
    height: 100,
  },
  iconContainer: {
    alignItems: 'center',
    marginBottom: 32,
  },
  messageContainer: {
    alignItems: 'center',
    marginBottom: 32,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#1f2937',
    textAlign: 'center',
    marginBottom: 12,
  },
  subtitle: {
    fontSize: 16,
    color: '#6b7280',
    textAlign: 'center',
    lineHeight: 24,
    paddingHorizontal: 16,
  },
  detailsContainer: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 20,
    marginBottom: 24,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
  },
  detailLabel: {
    fontSize: 14,
    color: '#6b7280',
    fontWeight: '500',
  },
  detailValue: {
    fontSize: 14,
    color: '#1f2937',
    fontWeight: '600',
    textAlign: 'right',
    flex: 1,
    marginLeft: 16,
  },
  nextStepsContainer: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 20,
    marginBottom: 24,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  nextStepsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  nextStepsTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1f2937',
    marginLeft: 8,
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
    backgroundColor: '#3b82f6',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
    marginTop: 2,
  },
  stepNumberText: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#ffffff',
  },
  stepText: {
    flex: 1,
    fontSize: 14,
    color: '#6b7280',
    lineHeight: 20,
  },
  noteContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#fef3c7',
    borderRadius: 12,
    padding: 16,
    marginBottom: 24,
  },
  noteText: {
    flex: 1,
    fontSize: 14,
    color: '#92400e',
    lineHeight: 20,
    marginLeft: 8,
  },
  continueButton: {
    backgroundColor: '#3b82f6',
    borderRadius: 12,
    padding: 16,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#3b82f6',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  continueButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#ffffff',
    marginRight: 8,
  },
});

export default PaymentSuccessScreen;
