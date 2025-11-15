import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Modal,
  Alert,
  ActivityIndicator,
  TextInput,
  Platform,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useAppContext } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { firebaseService } from '../../services/FirebaseService';
import NotificationService from '../../services/NotificationService';
import RealtimeCalendar from '../../components/RealtimeCalendar';
import { Gym } from '../../types';

const ReservationScreen: React.FC = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const { isDarkMode } = useAppContext();
  const { user } = useAuth();
  
  // Get params from navigation
  const { gymId, gymName, pricePerHour } = route.params as { 
    gymId: string; 
    gymName: string;
    pricePerHour: number;
  };

  // State
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [selectedTimeSlot, setSelectedTimeSlot] = useState<string | null>(null);
  const [paymentOption, setPaymentOption] = useState<'later' | 'now' | null>(null);
  const [gym, setGym] = useState<Gym | null>(null);
  const [loading, setLoading] = useState(true);
  const [showTimeSlotPicker, setShowTimeSlotPicker] = useState(false);
  const [availableTimeSlots, setAvailableTimeSlots] = useState<string[]>([]);
  
  // Voucher system state
  const [voucherCode, setVoucherCode] = useState('');
  const [appliedVoucher, setAppliedVoucher] = useState<any>(null);
  const [voucherLoading, setVoucherLoading] = useState(false);
  const [showVoucherInput, setShowVoucherInput] = useState(false);
  
  // Payment deadline state
  const [paymentDeadline, setPaymentDeadline] = useState<Date | null>(null);
  const [timeRemaining, setTimeRemaining] = useState<string>('');
  
  // Notification storage using NotificationService
  const saveNotificationToStorage = async (notificationData: any) => {
    try {
      if (!user?.id) {
        console.error('No user ID available for notification');
        return;
      }

      const notificationService = NotificationService.getInstance();
      
      // Create payment reminder notification
      const notificationId = await notificationService.createNotification({
        userId: user.id,
        title: 'Payment Reminder',
        message: `Complete payment for your reservation to secure your slot. Reservation: ${notificationData.date} at ${notificationData.timeSlot}`,
        type: 'reminder',
        priority: 'high',
        data: {
          reservationId: notificationData.reservationId,
          reservationDate: notificationData.date,
          reservationTime: notificationData.timeSlot,
          reservationFee: notificationData.reservationFee,
          deadline: notificationData.deadline,
          paymentReminder: true
        }
      });
      
      console.log('📱 Payment reminder notification created:', notificationId);
    } catch (error) {
      console.error('Error creating payment reminder notification:', error);
    }
  };

  // Helper function to format time to 12-hour format
  const formatTimeTo12Hour = (time: string): string => {
    const [hour, minute] = time.split(':').map(Number);
    const period = hour >= 12 ? 'PM' : 'AM';
    const displayHour = hour === 0 ? 12 : hour > 12 ? hour - 12 : hour;
    return `${displayHour}:${minute.toString().padStart(2, '0')} ${period}`;
  };

  // Generate available time slots
  const generateTimeSlots = () => {
    if (!gym || !selectedDate) return [];

    const slots: string[] = [];
    const selectedDateObj = new Date(selectedDate);
    
    // Get operating hours for the selected day
    const dayOfWeek = selectedDateObj.toLocaleDateString('en-US', { weekday: 'long' }).toLowerCase() as keyof typeof gym.operatingHours;
    const dayHours = gym.operatingHours[dayOfWeek];
    
    if (!dayHours || !dayHours.isOpen) return [];

    // Parse opening and closing times
    const [openHour, openMinute] = dayHours.openTime?.split(':').map(Number) || [0, 0];
    const [closeHour, closeMinute] = dayHours.closeTime?.split(':').map(Number) || [0, 0];
    
    const openTime = openHour * 60 + openMinute;
    const closeTime = closeHour * 60 + closeMinute;
    
    // Generate 2-hour slots
    for (let time = openTime; time < closeTime - 120; time += 60) { // 1-hour intervals, 2-hour duration
      const startHour = Math.floor(time / 60);
      const startMinute = time % 60;
      const endHour = Math.floor((time + 120) / 60);
      const endMinute = (time + 120) % 60;
      
      // Convert to 12-hour format
      const formatTime = (hour: number, minute: number) => {
        const period = hour >= 12 ? 'PM' : 'AM';
        const displayHour = hour === 0 ? 12 : hour > 12 ? hour - 12 : hour;
        return `${displayHour}:${minute.toString().padStart(2, '0')} ${period}`;
      };
      
      const startTime = formatTime(startHour, startMinute);
      const endTime = formatTime(endHour, endMinute);
      
      slots.push(`${startTime} - ${endTime}`);
    }
    
    return slots;
  };

  // Update available time slots when date changes
  useEffect(() => {
    if (selectedDate && gym) {
      const slots = generateTimeSlots();
      setAvailableTimeSlots(slots);
      // Clear selected time slot when date changes
      setSelectedTimeSlot(null);
    }
  }, [selectedDate, gym]);

  // Load gym data
  useEffect(() => {
    const loadGymData = async () => {
      try {
        setLoading(true);
        const gymData = await firebaseService.getGymById(gymId);
        if (gymData) {
          setGym(gymData);
        } else {
          // Create a basic gym object if not found
          const basicGym: Gym = {
            id: gymId,
            gymId: gymId,
            name: gymName,
            barangayId: 'BRGY001',
            barangay: 'Barangay Tambulilid',
            description: 'Gym facility',
            pricePerHour: pricePerHour,
            capacity: 50,
            amenities: [],
            images: [],
            status: 'available',
            latitude: 0,
            longitude: 0,
            address: 'Gym Address',
            courtType: 'gym',
            operatingHours: {
              monday: { isOpen: true, openTime: '06:00', closeTime: '22:00' },
              tuesday: { isOpen: true, openTime: '06:00', closeTime: '22:00' },
              wednesday: { isOpen: true, openTime: '06:00', closeTime: '22:00' },
              thursday: { isOpen: true, openTime: '06:00', closeTime: '22:00' },
              friday: { isOpen: true, openTime: '06:00', closeTime: '22:00' },
              saturday: { isOpen: true, openTime: '06:00', closeTime: '22:00' },
              sunday: { isOpen: true, openTime: '06:00', closeTime: '22:00' }
            },
            createdAt: new Date(),
            updatedAt: new Date()
          };
          setGym(basicGym);
        }
      } catch (error) {
        console.error('Error loading gym data:', error);
        // Create a basic gym object as fallback
        const fallbackGym: Gym = {
          id: gymId,
          gymId: gymId,
          name: gymName,
          barangayId: 'BRGY001',
          barangay: 'Barangay Tambulilid',
          description: 'Gym facility',
          pricePerHour: pricePerHour,
          capacity: 50,
          amenities: [],
          images: [],
          status: 'available',
          latitude: 0,
          longitude: 0,
          address: 'Gym Address',
          courtType: 'gym',
          operatingHours: {
            monday: { isOpen: true, openTime: '06:00', closeTime: '22:00' },
            tuesday: { isOpen: true, openTime: '06:00', closeTime: '22:00' },
            wednesday: { isOpen: true, openTime: '06:00', closeTime: '22:00' },
            thursday: { isOpen: true, openTime: '06:00', closeTime: '22:00' },
            friday: { isOpen: true, openTime: '06:00', closeTime: '22:00' },
            saturday: { isOpen: true, openTime: '06:00', closeTime: '22:00' },
            sunday: { isOpen: true, openTime: '06:00', closeTime: '22:00' }
          },
          createdAt: new Date(),
          updatedAt: new Date()
        };
        setGym(fallbackGym);
      } finally {
        setLoading(false);
      }
    };

    loadGymData();
  }, [gymId, gymName, pricePerHour]);

  // Calculate actual duration and costs based on selected time slot
  const calculateCosts = () => {
    console.log('🔄 Calculating costs - selectedTimeSlot:', selectedTimeSlot, 'gym:', !!gym);
    
    if (!selectedTimeSlot || !gym) {
      console.log('❌ Missing data - selectedTimeSlot:', selectedTimeSlot, 'gym:', !!gym);
      return {
        duration: 0,
        totalCost: 0,
        reservationFee: 0,
        reservationFeePercentage: 20
      };
    }

    // Parse the time slot to get actual duration
    const [startTime, endTime] = selectedTimeSlot.split(' - ');
    console.log('🔄 Parsed times - startTime:', startTime, 'endTime:', endTime);
    
    if (!startTime || !endTime) {
      console.log('❌ Invalid time slot format');
      return {
        duration: 0,
        totalCost: 0,
        reservationFee: 0,
        reservationFeePercentage: 20
      };
    }

    // Convert 12-hour format to 24-hour format for calculation
    const parseTime = (timeStr: string) => {
      const [time, period] = timeStr.split(' ');
      const [hour, minute] = time.split(':').map(Number);
      let hour24 = hour;
      
      if (period === 'PM' && hour !== 12) {
        hour24 = hour + 12;
      } else if (period === 'AM' && hour === 12) {
        hour24 = 0;
      }
      
      return hour24 * 60 + minute; // Convert to minutes
    };

    const startMinutes = parseTime(startTime);
    const endMinutes = parseTime(endTime);
    const durationMinutes = endMinutes - startMinutes;
    const durationHours = durationMinutes / 60;

    // Calculate costs
    const totalCost = durationHours * pricePerHour;
    const reservationFeePercentage = 20; // 20% reservation fee
    const reservationFee = (totalCost * reservationFeePercentage) / 100;

    console.log('✅ Calculated costs - duration:', durationHours, 'totalCost:', totalCost, 'reservationFee:', reservationFee);

    return {
      duration: durationHours,
      totalCost,
      reservationFee,
      reservationFeePercentage
    };
  };

  const { duration, totalCost, reservationFee, reservationFeePercentage } = calculateCosts();

  // Voucher system functions
  const validateVoucher = async (code: string) => {
    try {
      setVoucherLoading(true);
      // Simulate API call to validate voucher
      // In real implementation, this would call your backend API
      await new Promise<void>(resolve => setTimeout(resolve, 1000));
      
      // Mock voucher data - replace with real API call
      const mockVouchers = [
        { code: 'WELCOME10', type: 'percentage', value: 10, description: '10% off for new users' },
        { code: 'SAVE20', type: 'percentage', value: 20, description: '20% off your reservation' },
        { code: 'FIXED50', type: 'fixed', value: 50, description: '₱50 off your reservation' },
        { code: 'FIRSTTIME', type: 'percentage', value: 15, description: '15% off first reservation' }
      ];
      
      const voucher = mockVouchers.find(v => v.code.toUpperCase() === code.toUpperCase());
      
      if (!voucher) {
        Alert.alert('Invalid Voucher', 'The voucher code you entered is not valid.');
        return null;
      }
      
      return voucher;
    } catch (error) {
      console.error('Error validating voucher:', error);
      Alert.alert('Error', 'Failed to validate voucher. Please try again.');
      return null;
    } finally {
      setVoucherLoading(false);
    }
  };

  const applyVoucher = async () => {
    if (!voucherCode.trim()) {
      Alert.alert('Voucher Code Required', 'Please enter a voucher code.');
      return;
    }

    const voucher = await validateVoucher(voucherCode.trim());
    if (voucher) {
      setAppliedVoucher(voucher);
      setVoucherCode('');
      setShowVoucherInput(false);
      Alert.alert('Voucher Applied!', `${voucher.description}`);
    }
  };

  const removeVoucher = () => {
    setAppliedVoucher(null);
    setVoucherCode('');
  };

  // Payment reminder notification system
  const showPaymentReminderNotification = async (reservationId: string, date: string, timeSlot: string, reservationFee: number) => {
    // Calculate expiration time (24 hours from now)
    const expirationTime = new Date();
    expirationTime.setHours(expirationTime.getHours() + 24);
    
    const expirationDate = expirationTime.toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'long', 
      day: 'numeric',
      year: 'numeric'
    });
    
    const expirationTimeStr = expirationTime.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    });

    // Save notification to storage
    await saveNotificationToStorage({
      reservationId,
      date,
      timeSlot,
      reservationFee,
      deadline: expirationTime.toISOString()
    });

    // Show detailed payment reminder
    Alert.alert(
      '⏰ Payment Reminder',
      `Your reservation is confirmed but requires payment to secure your slot.\n\n📅 Reservation Details:\n• Date: ${date}\n• Time: ${timeSlot}\n• Reservation Fee: ${formatPrice(reservationFee)}\n\n⏳ Payment Deadline:\n${expirationDate} at ${expirationTimeStr}\n\n⚠️ Important: Your reservation will be automatically cancelled if payment is not completed within 24 hours.\n\n💡 You can complete payment anytime before the deadline through the app.`,
      [
        {
          text: 'Remind Me Later',
          style: 'cancel',
          onPress: () => {
            // Schedule a reminder for 12 hours later
            schedulePaymentReminder(reservationId, date, timeSlot, reservationFee);
          }
        },
        {
          text: 'Pay Now',
          style: 'default',
          onPress: () => {
            // TODO: Navigate to payment screen
            Alert.alert('Payment', 'Payment feature will be implemented soon.');
          }
        }
      ]
    );
  };

  const schedulePaymentReminder = async (reservationId: string, date: string, timeSlot: string, reservationFee: number) => {
    // Schedule a reminder for 12 hours later
    const reminderTime = new Date();
    reminderTime.setHours(reminderTime.getHours() + 12);
    
    const reminderDate = reminderTime.toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'long', 
      day: 'numeric',
      year: 'numeric'
    });
    
    const reminderTimeStr = reminderTime.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    });

    // Create scheduled reminder notification
    try {
      if (user?.id) {
        const notificationService = NotificationService.getInstance();
        
        await notificationService.createNotification({
          userId: user.id,
          title: 'Payment Reminder - Scheduled',
          message: `Don't forget to complete payment for your reservation. You have 12 hours remaining.`,
          type: 'reminder',
          priority: 'medium',
          data: {
            reservationId,
            reservationDate: date,
            reservationTime: timeSlot,
            reservationFee,
            deadline: reminderTime.toISOString(),
            scheduledReminder: true,
            scheduledFor: reminderTime.toISOString()
          }
        });
      }
    } catch (error) {
      console.error('Error creating scheduled reminder notification:', error);
    }

    Alert.alert(
      '✅ Reminder Scheduled',
      `We'll remind you to complete payment on ${reminderDate} at ${reminderTimeStr}.\n\nYour reservation is still active and you can pay anytime before the 24-hour deadline.`,
      [
        {
          text: 'OK',
          onPress: () => {
            // In a real app, you would schedule a local notification here
            console.log('📱 Payment reminder scheduled for:', reminderTime);
          }
        }
      ]
    );
  };

  // Calculate discount amount
  const calculateDiscount = () => {
    if (!appliedVoucher || !totalCost) return 0;
    
    if (appliedVoucher.type === 'percentage') {
      return (totalCost * appliedVoucher.value) / 100;
    } else if (appliedVoucher.type === 'fixed') {
      return Math.min(appliedVoucher.value, totalCost); // Can't discount more than total cost
    }
    
    return 0;
  };

  const discountAmount = calculateDiscount();
  const finalTotal = totalCost - discountAmount;
  const finalReservationFee = (finalTotal * reservationFeePercentage) / 100;

  // Countdown timer for payment deadline
  useEffect(() => {
    if (paymentOption === 'later' && !paymentDeadline) {
      const deadline = new Date();
      deadline.setHours(deadline.getHours() + 24);
      setPaymentDeadline(deadline);
    }
  }, [paymentOption]);

  useEffect(() => {
    if (!paymentDeadline) return;

    const updateCountdown = () => {
      const now = new Date();
      const diff = paymentDeadline.getTime() - now.getTime();

      if (diff <= 0) {
        setTimeRemaining('Payment deadline expired');
        return;
      }

      const hours = Math.floor(diff / (1000 * 60 * 60));
      const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((diff % (1000 * 60)) / 1000);

      if (hours > 0) {
        setTimeRemaining(`${hours}h ${minutes}m remaining`);
      } else if (minutes > 0) {
        setTimeRemaining(`${minutes}m ${seconds}s remaining`);
      } else {
        setTimeRemaining(`${seconds}s remaining`);
      }
    };

    updateCountdown();
    const interval = setInterval(updateCountdown, 1000);

    return () => clearInterval(interval);
  }, [paymentDeadline]);


  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('en-PH', {
      style: 'currency',
      currency: 'PHP',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(price);
  };

  const handleContinue = async () => {
    if (!selectedDate) {
      Alert.alert('Date Required', 'Please select a date for your reservation.');
      return;
    }
    if (!selectedTimeSlot) {
      Alert.alert('Time Slot Required', 'Please select a time slot for your reservation.');
      return;
    }
    if (!paymentOption) {
      Alert.alert('Payment Option Required', 'Please select a payment option to continue.');
      return;
    }
    if (!user) {
      Alert.alert('Login Required', 'Please log in to make a reservation.');
      return;
    }

    try {
      console.log('🔄 Selected time slot:', selectedTimeSlot);
      
      // Extract start and end times from time slot
      const [startTime, endTime] = selectedTimeSlot.split(' - ');
      
      console.log('🔄 Parsed times - startTime:', startTime, 'endTime:', endTime);
      
      // Validate that we have both start and end times
      if (!startTime || !endTime) {
        Alert.alert('Invalid Time Slot', 'Please select a valid time slot.');
        return;
      }
      
      // Create reservation data
      const reservationData = {
        userId: user.id || user.uid || '',
        gymId,
        gymName,
        barangay: gym?.barangay || 'Barangay Tambulilid', // Get from gym data
        barangayId: gym?.barangayId || gymId, // Get actual barangay ID
        date: selectedDate, // Already in YYYY-MM-DD format
        timeSlot: selectedTimeSlot,
        startTime: startTime.trim(),
        endTime: endTime.trim(),
        totalCost: finalTotal, // Use final total after discount
        reservationFee: finalReservationFee, // Use final reservation fee
        paymentOption,
        duration: duration, // Real calculated duration
        purpose: 'Gym reservation',
        notes: '',
        userName: user.name || '',
        userEmail: user.email || '',
        userPhone: user.phone || '',
        userAddress: user.address || '',
        // Voucher information
        voucherApplied: appliedVoucher ? {
          code: appliedVoucher.code,
          type: appliedVoucher.type,
          value: appliedVoucher.value,
          discountAmount: discountAmount,
          originalTotal: totalCost,
          finalTotal: finalTotal
        } : null,
      };

      console.log('🔄 Creating reservation:', reservationData);
      
      // Create reservation in Firebase
      const reservationId = await firebaseService.createReservation(reservationData);
      
      console.log('✅ Reservation created successfully:', reservationId);
      
      // Show success message
      const formattedDate = selectedDate ? new Date(selectedDate + 'T00:00:00').toLocaleDateString('en-US', { 
        weekday: 'long', 
        month: 'long', 
        day: 'numeric',
        year: 'numeric'
      }) : 'Unknown';
      
      const voucherInfo = appliedVoucher ? `\nVoucher Applied: ${appliedVoucher.code} (${appliedVoucher.description})\nDiscount: ${formatPrice(discountAmount)}` : '';
      
      // Show success message
      Alert.alert(
        'Reservation Created!',
        `Your reservation has been created successfully.\n\nReservation ID: ${reservationId}\nDate: ${formattedDate}\nTime: ${selectedTimeSlot}\nDuration: ${duration.toFixed(1)} hours\nOriginal Cost: ${formatPrice(totalCost)}${appliedVoucher ? `\nDiscount: ${formatPrice(discountAmount)}` : ''}\nFinal Cost: ${formatPrice(finalTotal)}\nReservation Fee: ${formatPrice(finalReservationFee)}${voucherInfo}\nStatus: ${paymentOption === 'now' ? 'Partially Paid' : 'Pending Payment'}\n\n${paymentOption === 'now' ? 'You can now proceed to pay the reservation fee.' : 'You have 24 hours to complete payment.'}`,
        [
          {
            text: 'OK',
            onPress: () => {
              // Show payment reminder for "Pay Later" option
              if (paymentOption === 'later') {
                showPaymentReminderNotification(reservationId, formattedDate, selectedTimeSlot, finalReservationFee);
              }
              
              // Navigate back to gym details or to payment screen
              if (paymentOption === 'now') {
                // TODO: Navigate to payment screen
                navigation.goBack();
              } else {
                navigation.goBack();
              }
            }
          }
        ]
      );
      
    } catch (error: any) {
      console.error('❌ Error creating reservation:', error);
      
      // Check if it's a conflict error
      const errorMessage = error?.message || '';
      if (errorMessage.includes('time slot') || errorMessage.includes('no longer available')) {
        Alert.alert(
          'Time Slot Unavailable',
          'The selected time slot is no longer available. Another user may have booked it. Please refresh the calendar and select a different time.',
          [
            {
              text: 'Refresh Calendar',
              onPress: () => {
                setSelectedDate(null);
                setSelectedTimeSlot(null);
                // Calendar will auto-refresh when date is selected again
              }
            }
          ]
        );
      } else {
        Alert.alert(
          'Error',
          errorMessage || 'Failed to create reservation. Please try again.',
          [{ text: 'OK' }]
        );
      }
    }
  };

  if (loading) {
    return (
      <View style={[styles.container, isDarkMode && styles.darkContainer]}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#3B82F6" />
          <Text style={[styles.loadingText, isDarkMode && styles.darkLoadingText]}>
            Loading gym information...
          </Text>
        </View>
      </View>
    );
  }

  if (!gym) {
    return (
      <View style={[styles.container, isDarkMode && styles.darkContainer]}>
        <View style={styles.errorContainer}>
          <Icon name="error" size={48} color="#EF4444" />
          <Text style={[styles.errorTitle, isDarkMode && styles.darkErrorTitle]}>
            Gym Not Found
          </Text>
          <Text style={[styles.errorText, isDarkMode && styles.darkErrorText]}>
            Unable to load gym information. Please try again.
          </Text>
          <TouchableOpacity
            style={styles.retryButton}
            onPress={() => navigation.goBack()}
          >
            <Text style={styles.retryButtonText}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, isDarkMode && styles.darkContainer]}>
      {/* Header */}
      <View style={[styles.header, isDarkMode && styles.darkHeader]}>
        <TouchableOpacity 
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <Icon name="arrow-back" size={24} color={isDarkMode ? '#F9FAFB' : '#1F2937'} />
        </TouchableOpacity>
        <View style={styles.headerTitleContainer}>
          <Text style={[styles.headerTitle, isDarkMode && styles.darkHeaderTitle]}>
            Reserve Gym
          </Text>
          <Text style={[styles.headerSubtitle, isDarkMode && styles.darkHeaderSubtitle]}>
            {gymName}
          </Text>
        </View>
        <TouchableOpacity 
          style={styles.notificationsButton}
          onPress={() => (navigation as any).navigate('PaymentNotifications')}
        >
          <Icon name="notifications" size={24} color={isDarkMode ? '#F9FAFB' : '#1F2937'} />
        </TouchableOpacity>
      </View>

      <ScrollView 
        style={styles.scrollView}
        showsVerticalScrollIndicator={false}
      >
        {/* Info Banner */}
        <View style={[styles.infoBanner, isDarkMode && styles.darkInfoBanner]}>
          <View style={styles.infoBannerIcon}>
            <Icon name="schedule" size={24} color="#8B5CF6" />
          </View>
          <View style={styles.infoBannerContent}>
            <Text style={[styles.infoBannerTitle, isDarkMode && styles.darkInfoBannerTitle]}>
              24-Hour Reservation Hold
            </Text>
            <Text style={[styles.infoBannerText, isDarkMode && styles.darkInfoBannerText]}>
              Your slot will be held for 24 hours. Complete payment within this time to confirm your booking.
            </Text>
            {paymentOption === 'later' && timeRemaining && (
              <View style={[styles.countdownContainer, isDarkMode && styles.darkCountdownContainer]}>
                <Icon name="timer" size={16} color="#F59E0B" />
                <Text style={[styles.countdownText, isDarkMode && styles.darkCountdownText]}>
                  {timeRemaining}
                </Text>
              </View>
            )}
          </View>
        </View>

        {/* Date Selection */}
        <View style={[styles.sectionCard, isDarkMode && styles.darkSectionCard]}>
          <Text style={[styles.sectionTitle, isDarkMode && styles.darkSectionTitle]}>
            Select Date
          </Text>
          {gym && (
            <RealtimeCalendar
              gym={gym}
              selectedDate={selectedDate || ''}
              onDateSelect={setSelectedDate}
              onTimeSlotSelect={setSelectedTimeSlot}
              selectedTimeSlot={selectedTimeSlot || ''}
              isDarkMode={isDarkMode}
              enableCustomTime={true}
              onCustomTimeSelect={(startTime, endTime) => {
                const timeSlot = `${formatTimeTo12Hour(startTime)} - ${formatTimeTo12Hour(endTime)}`;
                console.log('🔄 Setting selected time slot:', timeSlot);
                setSelectedTimeSlot(timeSlot);
              }}
              customStartTime={selectedTimeSlot ? selectedTimeSlot.split(' - ')[0] : ''}
              customEndTime={selectedTimeSlot ? selectedTimeSlot.split(' - ')[1] : ''}
            />
          )}
        </View>


        {/* Cost Summary */}
        <View style={[styles.costSummaryCard, isDarkMode && styles.darkCostSummaryCard]}>
          <View style={styles.costSummaryHeader}>
            <Icon name="receipt" size={24} color="#3B82F6" />
            <Text style={[styles.costSummaryTitle, isDarkMode && styles.darkCostSummaryTitle]}>
              Cost Summary
            </Text>
          </View>
          <View style={styles.costSummaryBody}>
            <View style={styles.costRow}>
              <Text style={[styles.costLabel, isDarkMode && styles.darkCostLabel]}>
                Rate per hour
              </Text>
              <Text style={[styles.costValue, isDarkMode && styles.darkCostValue]}>
                {formatPrice(pricePerHour)}
              </Text>
            </View>
            <View style={styles.costRow}>
              <Text style={[styles.costLabel, isDarkMode && styles.darkCostLabel]}>
                Duration
              </Text>
              <Text style={[styles.costValue, isDarkMode && styles.darkCostValue]}>
                {selectedTimeSlot ? `${duration.toFixed(1)} hours` : 'Select time slot'}
              </Text>
            </View>
            {selectedTimeSlot && (
              <>
                <View style={styles.costRow}>
                  <Text style={[styles.costLabel, isDarkMode && styles.darkCostLabel]}>
                    Subtotal
                  </Text>
                  <Text style={[styles.costValue, isDarkMode && styles.darkCostValue]}>
                    {formatPrice(totalCost)}
                  </Text>
                </View>
                <View style={styles.costDivider} />
                <View style={styles.costRow}>
                  <Text style={[styles.costLabelBold, isDarkMode && styles.darkCostLabelBold]}>
                    Subtotal
                  </Text>
                  <Text style={[styles.costValueBold, isDarkMode && styles.darkCostValueBold]}>
                    {formatPrice(totalCost)}
                  </Text>
                </View>
                
                {/* Voucher Section */}
                {appliedVoucher ? (
                  <>
                    <View style={styles.costRow}>
                      <Text style={[styles.costLabelDiscount, isDarkMode && styles.darkCostLabelDiscount]}>
                        Discount ({appliedVoucher.code})
                      </Text>
                      <Text style={[styles.costValueDiscount, isDarkMode && styles.darkCostValueDiscount]}>
                        -{formatPrice(discountAmount)}
                      </Text>
                    </View>
                    <TouchableOpacity
                      style={styles.removeVoucherButton}
                      onPress={removeVoucher}
                    >
                      <Icon name="close" size={16} color="#EF4444" />
                      <Text style={styles.removeVoucherText}>Remove voucher</Text>
                    </TouchableOpacity>
                  </>
                ) : (
                  <TouchableOpacity
                    style={[styles.voucherButton, isDarkMode && styles.darkVoucherButton]}
                    onPress={() => setShowVoucherInput(true)}
                  >
                    <Icon name="local-offer" size={20} color="#8B5CF6" />
                    <Text style={[styles.voucherButtonText, isDarkMode && styles.darkVoucherButtonText]}>
                      Apply voucher code
                    </Text>
                    <Icon name="chevron-right" size={20} color="#8B5CF6" />
                  </TouchableOpacity>
                )}
                
                <View style={styles.costDivider} />
                <View style={styles.costRow}>
                  <Text style={[styles.costLabelBold, isDarkMode && styles.darkCostLabelBold]}>
                    Total Cost
                  </Text>
                  <Text style={[styles.costValueBold, isDarkMode && styles.darkCostValueBold]}>
                    {formatPrice(finalTotal)}
                  </Text>
                </View>
                <View style={styles.costRow}>
                  <Text style={[styles.costLabelHighlight, isDarkMode && styles.darkCostLabelHighlight]}>
                    Reservation Fee ({reservationFeePercentage}%)
                  </Text>
                  <Text style={[styles.costValueHighlight, isDarkMode && styles.darkCostValueHighlight]}>
                    {formatPrice(finalReservationFee)}
                  </Text>
                </View>
                <View style={styles.costRow}>
                  <Text style={[styles.costLabel, isDarkMode && styles.darkCostLabel]}>
                    Remaining Balance
                  </Text>
                  <Text style={[styles.costValue, isDarkMode && styles.darkCostValue]}>
                    {formatPrice(finalTotal - finalReservationFee)}
                  </Text>
                </View>
              </>
            )}
            {!selectedTimeSlot && (
              <View style={styles.costPlaceholder}>
                <Text style={[styles.costPlaceholderText, isDarkMode && styles.darkCostPlaceholderText]}>
                  Select a time slot to see detailed pricing
                </Text>
              </View>
            )}
          </View>
        </View>

        {/* Payment Options */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, isDarkMode && styles.darkSectionTitle]}>
            Payment Options
          </Text>
          <Text style={[styles.sectionSubtitle, isDarkMode && styles.darkSectionSubtitle]}>
            Choose how you'd like to proceed with payment
          </Text>

          {/* Pay Later Option */}
          <TouchableOpacity
            style={[
              styles.paymentOption,
              paymentOption === 'later' && styles.paymentOptionSelected,
              isDarkMode && styles.darkPaymentOption,
              paymentOption === 'later' && isDarkMode && styles.darkPaymentOptionSelected
            ]}
            onPress={() => setPaymentOption('later')}
          >
            <View style={styles.paymentOptionRadio}>
              {paymentOption === 'later' ? (
                <View style={styles.paymentOptionRadioSelected}>
                  <View style={styles.paymentOptionRadioInner} />
                </View>
              ) : (
                <View style={styles.paymentOptionRadioUnselected} />
              )}
            </View>
            <View style={styles.paymentOptionContent}>
              <View style={styles.paymentOptionHeader}>
                <Icon name="schedule" size={28} color="#F59E0B" />
                <Text style={[styles.paymentOptionTitle, isDarkMode && styles.darkPaymentOptionTitle]}>
                  Pay Later
                </Text>
              </View>
              <Text style={[styles.paymentOptionDescription, isDarkMode && styles.darkPaymentOptionDescription]}>
                Reserve now without payment. You'll have 24 hours to complete the full payment to confirm your booking.
              </Text>
              <View style={[styles.paymentDeadlineWarning, isDarkMode && styles.darkPaymentDeadlineWarning]}>
                <Icon name="schedule" size={16} color="#F59E0B" />
                <Text style={[styles.paymentDeadlineText, isDarkMode && styles.darkPaymentDeadlineText]}>
                  ⚠️ 24-hour payment deadline applies
                </Text>
              </View>
              <View style={styles.paymentOptionBadge}>
                <Icon name="info" size={14} color="#F59E0B" />
                <Text style={styles.paymentOptionBadgeText}>No payment required now</Text>
              </View>
            </View>
          </TouchableOpacity>

          {/* Pay Reservation Fee Option */}
          <TouchableOpacity
            style={[
              styles.paymentOption,
              paymentOption === 'now' && styles.paymentOptionSelected,
              isDarkMode && styles.darkPaymentOption,
              paymentOption === 'now' && isDarkMode && styles.darkPaymentOptionSelected
            ]}
            onPress={() => setPaymentOption('now')}
          >
            <View style={styles.paymentOptionRadio}>
              {paymentOption === 'now' ? (
                <View style={styles.paymentOptionRadioSelected}>
                  <View style={styles.paymentOptionRadioInner} />
                </View>
              ) : (
                <View style={styles.paymentOptionRadioUnselected} />
              )}
            </View>
            <View style={styles.paymentOptionContent}>
              <View style={styles.paymentOptionHeader}>
                <Icon name="payment" size={28} color="#10B981" />
                <Text style={[styles.paymentOptionTitle, isDarkMode && styles.darkPaymentOptionTitle]}>
                  Pay Reservation Fee
                </Text>
              </View>
              <Text style={[styles.paymentOptionDescription, isDarkMode && styles.darkPaymentOptionDescription]}>
                Pay {formatPrice(reservationFee)} now to secure your slot. Pay the remaining balance of {formatPrice(totalCost - reservationFee)} later before your reservation date.
              </Text>
              <View style={[styles.paymentOptionBadge, styles.paymentNowBadge]}>
                <Icon name="check-circle" size={14} color="#10B981" />
                <Text style={[styles.paymentOptionBadgeText, styles.paymentNowBadgeText]}>
                  Secure your slot
                </Text>
              </View>
              <View style={styles.paymentBreakdown}>
                <View style={styles.paymentBreakdownRow}>
                  <Text style={[styles.paymentBreakdownLabel, isDarkMode && styles.darkPaymentBreakdownLabel]}>
                    Pay now:
                  </Text>
                  <Text style={[styles.paymentBreakdownValue, isDarkMode && styles.darkPaymentBreakdownValue]}>
                    {formatPrice(reservationFee)}
                  </Text>
                </View>
                <View style={styles.paymentBreakdownRow}>
                  <Text style={[styles.paymentBreakdownLabel, isDarkMode && styles.darkPaymentBreakdownLabel]}>
                    Pay later:
                  </Text>
                  <Text style={[styles.paymentBreakdownValue, isDarkMode && styles.darkPaymentBreakdownValue]}>
                    {formatPrice(totalCost - reservationFee)}
                  </Text>
                </View>
              </View>
            </View>
          </TouchableOpacity>
        </View>

        {/* Terms Notice */}
        <View style={[styles.termsNotice, isDarkMode && styles.darkTermsNotice]}>
          <Icon name="info-outline" size={20} color="#6B7280" />
          <Text style={[styles.termsNoticeText, isDarkMode && styles.darkTermsNoticeText]}>
            By continuing, you agree to the gym's terms and conditions. Reservations not confirmed within 24 hours will be automatically cancelled.
          </Text>
        </View>

        {/* Spacer for fixed button */}
        <View style={{ height: 100 }} />
      </ScrollView>

      {/* Fixed Continue Button */}
      <View style={[styles.fixedButtonContainer, isDarkMode && styles.darkFixedButtonContainer]}>
        <TouchableOpacity
          style={[
            styles.continueButton,
            (!selectedDate || !selectedTimeSlot || !paymentOption) && styles.continueButtonDisabled
          ]}
          onPress={handleContinue}
          disabled={!selectedDate || !selectedTimeSlot || !paymentOption}
        >
          <Text style={styles.continueButtonText}>Continue</Text>
          <Icon name="arrow-forward" size={20} color="white" />
        </TouchableOpacity>
      </View>

      {/* Voucher Input Modal */}
      <Modal
        visible={showVoucherInput}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setShowVoucherInput(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.voucherModal, isDarkMode && styles.darkVoucherModal]}>
            <View style={styles.voucherModalHeader}>
              <Text style={[styles.voucherModalTitle, isDarkMode && styles.darkVoucherModalTitle]}>
                Apply Voucher Code
              </Text>
              <TouchableOpacity
                style={styles.voucherModalClose}
                onPress={() => setShowVoucherInput(false)}
              >
                <Icon name="close" size={24} color={isDarkMode ? '#9CA3AF' : '#6B7280'} />
              </TouchableOpacity>
            </View>
            
            <View style={styles.voucherModalContent}>
              <Text style={[styles.voucherModalDescription, isDarkMode && styles.darkVoucherModalDescription]}>
                Enter your voucher code to get a discount on your reservation.
              </Text>
              
              <View style={styles.voucherInputContainer}>
                <Text style={[styles.voucherInputLabel, isDarkMode && styles.darkVoucherInputLabel]}>
                  Voucher Code
                </Text>
                <View style={[styles.voucherInputWrapper, isDarkMode && styles.darkVoucherInputWrapper]}>
                  <Icon name="local-offer" size={20} color="#8B5CF6" />
                  <TextInput
                    style={[styles.voucherInput, isDarkMode && styles.darkVoucherInput]}
                    placeholder="Enter voucher code"
                    placeholderTextColor={isDarkMode ? '#9CA3AF' : '#6B7280'}
                    value={voucherCode}
                    onChangeText={setVoucherCode}
                    autoCapitalize="characters"
                    autoCorrect={false}
                  />
                </View>
              </View>
              
              <View style={styles.voucherModalFooter}>
                <TouchableOpacity
                  style={[styles.voucherModalButton, styles.voucherModalCancelButton]}
                  onPress={() => setShowVoucherInput(false)}
                >
                  <Text style={styles.voucherModalCancelText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.voucherModalButton, styles.voucherModalApplyButton]}
                  onPress={applyVoucher}
                  disabled={voucherLoading || !voucherCode.trim()}
                >
                  {voucherLoading ? (
                    <ActivityIndicator size="small" color="white" />
                  ) : (
                    <Text style={styles.voucherModalApplyText}>Apply Voucher</Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </View>
      </Modal>

      {/* Time Slot Picker Modal */}
      <Modal
        visible={showTimeSlotPicker}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setShowTimeSlotPicker(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.timeSlotModal, isDarkMode && styles.darkTimeSlotModal]}>
            <View style={styles.timeSlotModalHeader}>
              <Text style={[styles.timeSlotModalTitle, isDarkMode && styles.darkTimeSlotModalTitle]}>
                Select Time Slot
              </Text>
              <TouchableOpacity
                style={styles.timeSlotModalClose}
                onPress={() => setShowTimeSlotPicker(false)}
              >
                <Icon name="close" size={24} color={isDarkMode ? '#9CA3AF' : '#6B7280'} />
              </TouchableOpacity>
            </View>
            
            <ScrollView style={styles.timeSlotModalContent}>
              {availableTimeSlots.length > 0 ? (
                availableTimeSlots.map((slot, index) => (
                  <TouchableOpacity
                    key={index}
                    style={[
                      styles.timeSlotOption,
                      selectedTimeSlot === slot && styles.timeSlotOptionSelected,
                      isDarkMode && styles.darkTimeSlotOption,
                      selectedTimeSlot === slot && isDarkMode && styles.darkTimeSlotOptionSelected
                    ]}
                    onPress={() => {
                      setSelectedTimeSlot(slot);
                      setShowTimeSlotPicker(false);
                    }}
                  >
                    <View style={styles.timeSlotOptionContent}>
                      <Icon 
                        name="schedule" 
                        size={20} 
                        color={selectedTimeSlot === slot ? '#3B82F6' : (isDarkMode ? '#9CA3AF' : '#6B7280')} 
                      />
                      <Text style={[
                        styles.timeSlotOptionText,
                        isDarkMode && styles.darkTimeSlotOptionText,
                        selectedTimeSlot === slot && styles.timeSlotOptionTextSelected
                      ]}>
                        {slot}
                      </Text>
                    </View>
                    {selectedTimeSlot === slot && (
                      <Icon name="check-circle" size={20} color="#3B82F6" />
                    )}
                  </TouchableOpacity>
                ))
              ) : (
                <View style={styles.noTimeSlotsContainer}>
                  <Icon name="schedule" size={48} color={isDarkMode ? '#6B7280' : '#9CA3AF'} />
                  <Text style={[styles.noTimeSlotsText, isDarkMode && styles.darkNoTimeSlotsText]}>
                    No available time slots for this date
                  </Text>
                </View>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  darkContainer: {
    backgroundColor: '#1F2937',
  },
  
  // Header Styles
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 50,
    paddingBottom: 16,
    backgroundColor: 'white',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  darkHeader: {
    backgroundColor: '#374151',
    borderBottomColor: '#6B7280',
  },
  backButton: {
    padding: 8,
    marginRight: 12,
  },
  headerTitleContainer: {
    flex: 1,
  },
  notificationsButton: {
    padding: 8,
    marginLeft: 12,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 2,
  },
  darkHeaderTitle: {
    color: '#F9FAFB',
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#6B7280',
  },
  darkHeaderSubtitle: {
    color: '#9CA3AF',
  },
  
  scrollView: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  
  // Info Banner
  infoBanner: {
    flexDirection: 'row',
    backgroundColor: '#F3E8FF',
    padding: 16,
    borderRadius: 12,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: '#8B5CF6',
  },
  darkInfoBanner: {
    backgroundColor: 'rgba(139, 92, 246, 0.2)',
    borderColor: '#8B5CF6',
  },
  infoBannerIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'white',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  infoBannerContent: {
    flex: 1,
  },
  infoBannerTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#6B21A8',
    marginBottom: 4,
  },
  darkInfoBannerTitle: {
    color: '#A78BFA',
  },
  infoBannerText: {
    fontSize: 14,
    color: '#7C3AED',
    lineHeight: 20,
  },
  darkInfoBannerText: {
    color: '#C4B5FD',
  },
  countdownContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#F59E0B',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
    marginTop: 8,
    alignSelf: 'flex-start',
  },
  darkCountdownContainer: {
    backgroundColor: 'rgba(245, 158, 11, 0.2)',
    borderColor: '#F59E0B',
  },
  countdownText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#D97706',
    marginLeft: 4,
  },
  darkCountdownText: {
    color: '#F59E0B',
  },
  
  // Section Styles
  section: {
    marginBottom: 24,
  },
  sectionSubtitle: {
    fontSize: 14,
    color: '#6B7280',
    marginBottom: 16,
  },
  darkSectionSubtitle: {
    color: '#9CA3AF',
  },
  
  // Selection Card
  selectionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'white',
    padding: 16,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#E5E7EB',
  },
  darkSelectionCard: {
    backgroundColor: '#374151',
    borderColor: '#6B7280',
  },
  selectionCardActive: {
    borderColor: '#3B82F6',
    backgroundColor: '#EBF8FF',
  },
  selectionCardIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#F3F4F6',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  selectionCardContent: {
    flex: 1,
  },
  selectionCardLabel: {
    fontSize: 12,
    color: '#6B7280',
    marginBottom: 2,
  },
  darkSelectionCardLabel: {
    color: '#9CA3AF',
  },
  selectionCardValue: {
    fontSize: 16,
    fontWeight: '500',
    color: '#1F2937',
  },
  darkSelectionCardValue: {
    color: '#F9FAFB',
  },
  selectionCardPlaceholder: {
    color: '#9CA3AF',
    fontWeight: '400',
  },
  
  // Time Slots Grid
  timeSlotsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  timeSlotCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'white',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#E5E7EB',
    minWidth: '48%',
    flexGrow: 1,
    flexBasis: 0,
  },
  darkTimeSlotCard: {
    backgroundColor: '#374151',
    borderColor: '#6B7280',
  },
  timeSlotCardSelected: {
    backgroundColor: '#EBF8FF',
    borderColor: '#3B82F6',
  },
  darkTimeSlotCardSelected: {
    backgroundColor: 'rgba(59, 130, 246, 0.2)',
    borderColor: '#60A5FA',
  },
  timeSlotText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#374151',
    marginLeft: 8,
  },
  darkTimeSlotText: {
    color: '#D1D5DB',
  },
  timeSlotTextSelected: {
    color: '#1E40AF',
    fontWeight: '600',
  },
  
  // Cost Summary Card
  costSummaryCard: {
    backgroundColor: 'white',
    padding: 20,
    borderRadius: 12,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  darkCostSummaryCard: {
    backgroundColor: '#374151',
    borderColor: '#6B7280',
  },
  costSummaryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  costSummaryTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1F2937',
    marginLeft: 12,
  },
  darkCostSummaryTitle: {
    color: '#F9FAFB',
  },
  costSummaryBody: {
    gap: 12,
  },
  costRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  costLabel: {
    fontSize: 14,
    color: '#6B7280',
  },
  darkCostLabel: {
    color: '#9CA3AF',
  },
  costValue: {
    fontSize: 14,
    fontWeight: '500',
    color: '#374151',
  },
  darkCostValue: {
    color: '#D1D5DB',
  },
  costDivider: {
    height: 1,
    backgroundColor: '#E5E7EB',
    marginVertical: 4,
  },
  costLabelBold: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
  },
  darkCostLabelBold: {
    color: '#F9FAFB',
  },
  costValueBold: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1F2937',
  },
  darkCostValueBold: {
    color: '#F9FAFB',
  },
  costLabelHighlight: {
    fontSize: 14,
    fontWeight: '500',
    color: '#8B5CF6',
  },
  darkCostLabelHighlight: {
    color: '#A78BFA',
  },
  costValueHighlight: {
    fontSize: 16,
    fontWeight: '600',
    color: '#8B5CF6',
  },
  darkCostValueHighlight: {
    color: '#A78BFA',
  },
  costPlaceholder: {
    paddingVertical: 20,
    alignItems: 'center',
  },
  costPlaceholderText: {
    fontSize: 14,
    color: '#9CA3AF',
    fontStyle: 'italic',
  },
  darkCostPlaceholderText: {
    color: '#6B7280',
  },
  
  // Voucher System Styles
  voucherButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F3E8FF',
    borderWidth: 1,
    borderColor: '#8B5CF6',
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginVertical: 8,
  },
  darkVoucherButton: {
    backgroundColor: 'rgba(139, 92, 246, 0.2)',
    borderColor: '#8B5CF6',
  },
  voucherButtonText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#8B5CF6',
    marginLeft: 8,
    flex: 1,
  },
  darkVoucherButtonText: {
    color: '#A78BFA',
  },
  costLabelDiscount: {
    fontSize: 14,
    fontWeight: '500',
    color: '#10B981',
  },
  darkCostLabelDiscount: {
    color: '#34D399',
  },
  costValueDiscount: {
    fontSize: 14,
    fontWeight: '600',
    color: '#10B981',
  },
  darkCostValueDiscount: {
    color: '#34D399',
  },
  removeVoucherButton: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    marginTop: 8,
  },
  removeVoucherText: {
    fontSize: 12,
    color: '#EF4444',
    marginLeft: 4,
  },
  
  // Voucher Modal Styles
  voucherModal: {
    backgroundColor: 'white',
    borderRadius: 20,
    width: '90%',
    maxWidth: 400,
  },
  darkVoucherModal: {
    backgroundColor: '#374151',
  },
  voucherModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  darkVoucherModalHeader: {
    borderBottomColor: '#6B7280',
  },
  voucherModalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1F2937',
  },
  darkVoucherModalTitle: {
    color: '#F9FAFB',
  },
  voucherModalClose: {
    padding: 4,
  },
  voucherModalContent: {
    padding: 20,
  },
  voucherModalDescription: {
    fontSize: 14,
    color: '#6B7280',
    marginBottom: 20,
    lineHeight: 20,
  },
  darkVoucherModalDescription: {
    color: '#9CA3AF',
  },
  voucherInputContainer: {
    marginBottom: 20,
  },
  voucherInputLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: '#374151',
    marginBottom: 8,
  },
  darkVoucherInputLabel: {
    color: '#D1D5DB',
  },
  voucherInputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 8,
    paddingHorizontal: 12,
    backgroundColor: 'white',
  },
  darkVoucherInputWrapper: {
    borderColor: '#6B7280',
    backgroundColor: '#4B5563',
  },
  voucherInput: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 8,
    fontSize: 16,
    color: '#374151',
  },
  darkVoucherInput: {
    color: '#F9FAFB',
  },
  voucherModalFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  voucherModalButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  voucherModalCancelButton: {
    backgroundColor: '#F3F4F6',
    borderWidth: 1,
    borderColor: '#D1D5DB',
  },
  voucherModalApplyButton: {
    backgroundColor: '#8B5CF6',
  },
  voucherModalCancelText: {
    fontSize: 16,
    fontWeight: '500',
    color: '#374151',
  },
  voucherModalApplyText: {
    fontSize: 16,
    fontWeight: '600',
    color: 'white',
  },
  
  // Payment Options
  paymentOption: {
    flexDirection: 'row',
    backgroundColor: '#F9FAFB',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    borderWidth: 2,
    borderColor: '#E5E7EB',
  },
  paymentOptionSelected: {
    backgroundColor: '#EBF8FF',
    borderColor: '#3B82F6',
  },
  darkPaymentOption: {
    backgroundColor: '#4B5563',
    borderColor: '#6B7280',
  },
  darkPaymentOptionSelected: {
    backgroundColor: 'rgba(59, 130, 246, 0.2)',
    borderColor: '#60A5FA',
  },
  paymentOptionRadio: {
    marginRight: 12,
    marginTop: 4,
  },
  paymentOptionRadioSelected: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#3B82F6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  paymentOptionRadioInner: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#3B82F6',
  },
  paymentOptionRadioUnselected: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#9CA3AF',
  },
  paymentOptionContent: {
    flex: 1,
  },
  paymentOptionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  paymentOptionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1F2937',
    marginLeft: 12,
  },
  darkPaymentOptionTitle: {
    color: '#F9FAFB',
  },
  paymentOptionDescription: {
    fontSize: 14,
    color: '#6B7280',
    lineHeight: 20,
    marginBottom: 12,
  },
  darkPaymentOptionDescription: {
    color: '#9CA3AF',
  },
  paymentOptionBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    alignSelf: 'flex-start',
  },
  paymentNowBadge: {
    backgroundColor: '#ECFDF5',
  },
  paymentOptionBadgeText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#D97706',
    marginLeft: 6,
  },
  paymentNowBadgeText: {
    color: '#059669',
  },
  paymentBreakdown: {
    marginTop: 12,
    backgroundColor: 'white',
    padding: 12,
    borderRadius: 8,
    gap: 8,
  },
  paymentBreakdownRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  paymentBreakdownLabel: {
    fontSize: 14,
    color: '#6B7280',
  },
  darkPaymentBreakdownLabel: {
    color: '#9CA3AF',
  },
  paymentBreakdownValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1F2937',
  },
  darkPaymentBreakdownValue: {
    color: '#F9FAFB',
  },
  paymentDeadlineWarning: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#F59E0B',
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginTop: 8,
  },
  darkPaymentDeadlineWarning: {
    backgroundColor: 'rgba(245, 158, 11, 0.2)',
    borderColor: '#F59E0B',
  },
  paymentDeadlineText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#D97706',
    marginLeft: 6,
  },
  darkPaymentDeadlineText: {
    color: '#F59E0B',
  },
  
  // Terms Notice
  termsNotice: {
    flexDirection: 'row',
    backgroundColor: '#F3F4F6',
    padding: 12,
    borderRadius: 8,
    marginBottom: 24,
  },
  darkTermsNotice: {
    backgroundColor: '#4B5563',
  },
  termsNoticeText: {
    fontSize: 12,
    color: '#6B7280',
    marginLeft: 8,
    flex: 1,
    lineHeight: 18,
  },
  darkTermsNoticeText: {
    color: '#9CA3AF',
  },
  
  // Section Card Styles
  sectionCard: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 20,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 3.84,
    elevation: 5,
  },
  darkSectionCard: {
    backgroundColor: '#374151',
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 16,
  },
  darkSectionTitle: {
    color: '#F9FAFB',
  },
  
  // Time Slot Selector Styles
  timeSlotSelector: {
    marginTop: 8,
  },
  timeSlotLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 12,
  },
  darkTimeSlotLabel: {
    color: '#D1D5DB',
  },
  timeSlotDropdown: {
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 8,
    backgroundColor: 'white',
  },
  darkTimeSlotDropdown: {
    borderColor: '#6B7280',
    backgroundColor: '#4B5563',
  },
  timeSlotDropdownButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  darkTimeSlotDropdownButton: {
    backgroundColor: '#4B5563',
  },
  timeSlotDropdownText: {
    fontSize: 16,
    color: '#374151',
    flex: 1,
  },
  darkTimeSlotDropdownText: {
    color: '#F9FAFB',
  },
  placeholderText: {
    color: '#9CA3AF',
  },
  
  // Time Slot Modal Styles
  timeSlotModal: {
    backgroundColor: 'white',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '70%',
  },
  darkTimeSlotModal: {
    backgroundColor: '#374151',
  },
  timeSlotModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  timeSlotModalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1F2937',
  },
  darkTimeSlotModalTitle: {
    color: '#F9FAFB',
  },
  timeSlotModalClose: {
    padding: 4,
  },
  timeSlotModalContent: {
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  timeSlotOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 16,
    paddingHorizontal: 16,
    marginBottom: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    backgroundColor: 'white',
  },
  timeSlotOptionSelected: {
    borderColor: '#3B82F6',
    backgroundColor: '#EFF6FF',
  },
  darkTimeSlotOption: {
    borderColor: '#6B7280',
    backgroundColor: '#4B5563',
  },
  darkTimeSlotOptionSelected: {
    borderColor: '#3B82F6',
    backgroundColor: '#1E3A8A',
  },
  timeSlotOptionContent: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  timeSlotOptionText: {
    fontSize: 16,
    color: '#374151',
    marginLeft: 12,
  },
  darkTimeSlotOptionText: {
    color: '#F9FAFB',
  },
  timeSlotOptionTextSelected: {
    color: '#3B82F6',
    fontWeight: '600',
  },
  noTimeSlotsContainer: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  noTimeSlotsText: {
    fontSize: 16,
    color: '#6B7280',
    marginTop: 16,
    textAlign: 'center',
  },
  darkNoTimeSlotsText: {
    color: '#9CA3AF',
  },
  
  // Fixed Button Container
  fixedButtonContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'white',
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 34,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: -2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 8,
  },
  darkFixedButtonContainer: {
    backgroundColor: '#374151',
    borderTopColor: '#6B7280',
  },
  continueButton: {
    backgroundColor: '#3B82F6',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    borderRadius: 12,
    shadowColor: '#3B82F6',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  continueButtonDisabled: {
    backgroundColor: '#9CA3AF',
    shadowOpacity: 0.1,
  },
  continueButtonText: {
    color: 'white',
    fontSize: 18,
    fontWeight: 'bold',
    marginRight: 8,
  },
  
  // Modal Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  datePickerModal: {
    backgroundColor: 'white',
    borderRadius: 20,
    width: '100%',
    maxWidth: 400,
    padding: 20,
  },
  darkDatePickerModal: {
    backgroundColor: '#374151',
  },
  datePickerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  datePickerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1F2937',
  },
  darkDatePickerTitle: {
    color: '#F9FAFB',
  },
  datePickerBody: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  datePickerPlaceholder: {
    fontSize: 16,
    color: '#6B7280',
    marginBottom: 20,
  },
  darkDatePickerPlaceholder: {
    color: '#9CA3AF',
  },
  datePickerTestButton: {
    backgroundColor: '#3B82F6',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  datePickerTestButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  // Loading and Error States
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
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
    fontWeight: '600',
    color: '#1F2937',
    marginTop: 16,
    marginBottom: 8,
  },
  darkErrorTitle: {
    color: '#F9FAFB',
  },
  errorText: {
    fontSize: 14,
    color: '#6B7280',
    textAlign: 'center',
    marginBottom: 24,
  },
  darkErrorText: {
    color: '#9CA3AF',
  },
  retryButton: {
    backgroundColor: '#3B82F6',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  retryButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '500',
  },
});

export default ReservationScreen;

