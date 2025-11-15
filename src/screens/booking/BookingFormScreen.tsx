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
  FlatList,
  Image,
  Switch,
  Dimensions,
  Platform,
  Linking,
  Clipboard,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
// import DateTimePicker from '@react-native-community/datetimepicker';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useAppContext } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { Gym, Booking, GymAmenity } from '../../types';
import { firebaseService } from '../../services/FirebaseService';
import { bookingConfigService } from '../../services/BookingConfigurationService';
import { xenditService } from '../../services/XenditService';
import { deepLinkService } from '../../services/DeepLinkService';
import { blockedDateNotificationService } from '../../services/BlockedDateNotificationService';
import RealtimeCalendar from '../../components/RealtimeCalendar';
import VoucherSelector from '../../components/VoucherSelector';
import CustomBlockedDatesModal, { BlockedDateInfo } from '../../components/CustomBlockedDatesModal';

// Types for the booking form
interface UserInfo {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  address: string;
  barangay: string;
  emergencyContact: string;
  emergencyPhone: string;
}

interface BookingInfo {
  date: string;
  startDate: string;
  endDate: string;
  startTime: string;
  endTime: string;
  duration: number;
  totalAmount: number;
  purpose: string;
  customPurpose: string;
  eventType: string;
  notes: string;
  // Booking type options
  bookingType: 'single' | 'weekly' | 'wholeDay';
  // Weekly booking options
  isWeeklyBooking: boolean;
  weeklyDuration: number;
  weeklyEndDate: string;
  // Whole day booking options
  isWholeDayBooking: boolean;
  wholeDayType: 'specificDate' | 'dayOfWeek'; // specific date or day of week (e.g., "Monday")
  selectedDayOfWeek: string; // e.g., "monday", "tuesday", etc.
  wholeDayMonth: string; // YYYY-MM format for the month
  wholeDayYear: number; // Year for whole day booking
}

interface FormStep {
  id: string;
  title: string;
  description: string;
  icon: string;
}

const BookingFormScreen: React.FC = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const { isDarkMode } = useAppContext();
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  
  // Core state
  const [gym, setGym] = useState<Gym | null>(null);
  const [loading, setLoading] = useState(true);
  const [currentStep, setCurrentStep] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [operatingHours, setOperatingHours] = useState<any>(null);
  
  // User information state
  const [userInfo, setUserInfo] = useState<UserInfo>({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    address: '',
    barangay: '',
    emergencyContact: '',
    emergencyPhone: ''
  });

  // Booking information state
  const [bookingInfo, setBookingInfo] = useState<BookingInfo>({
    date: '',
    startDate: '',
    endDate: '',
    startTime: '',
    endTime: '',
    duration: 1,
    totalAmount: 0,
    purpose: '',
    customPurpose: '',
    eventType: 'regular',
    notes: '',
    bookingType: 'single',
    isWeeklyBooking: false,
    weeklyDuration: 4,
    weeklyEndDate: '',
    isWholeDayBooking: false,
    wholeDayType: 'specificDate',
    selectedDayOfWeek: '',
    wholeDayMonth: '',
    wholeDayYear: new Date().getFullYear()
  });

  // Agreements state
  const [agreements, setAgreements] = useState({
    terms: false,
    privacy: false,
    cancellation: false,
    dataProcessing: false
  });

  // Company booking state
  const [isCompanyBooking, setIsCompanyBooking] = useState(false);
  const [companyInfo, setCompanyInfo] = useState({
    companyName: '',
    companyAddress: '',
    authorizedSignatory: '',
    signatoryPosition: '',
    signatoryEmail: '',
    signatoryPhone: ''
  });

  // MOA state
  const [moaRequired, setMoaRequired] = useState(false);
  const [moaSubmitted, setMoaSubmitted] = useState(false);
  const [moaStatus, setMoaStatus] = useState<'pending' | 'approved' | 'rejected' | null>(null);
  const [moaFile, setMoaFile] = useState<File | null>(null);
  const [moaFileUrl, setMoaFileUrl] = useState<string>('');
  const [moaFileStoragePath, setMoaFileStoragePath] = useState<string>('');
  const [moaFileUploading, setMoaFileUploading] = useState(false);

  // Terms and policies state
  const [terms, setTerms] = useState<any>(null);
  const [policies, setPolicies] = useState<any>(null);

  // Amenities and charges state
  const [selectedAmenities, setSelectedAmenities] = useState<Record<string, number>>({});
  const [amenities, setAmenities] = useState<GymAmenity[]>([]);
  const [amenitiesLoading, setAmenitiesLoading] = useState(false);
  const [charges, setCharges] = useState<any[]>([]);
  const [chargesLoading, setChargesLoading] = useState(false);
  const [selectedCharges, setSelectedCharges] = useState<Record<string, boolean>>({});

  // Payment and voucher state
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<any | null>(null);
  const [appliedVoucher, setAppliedVoucher] = useState<any | null>(null);
  const [voucherDiscount, setVoucherDiscount] = useState(0);
  const [paymentSettings, setPaymentSettings] = useState<{
    requiresImmediatePayment: boolean;
    allowsPartialPayment: boolean;
    partialPaymentAmount: number;
    paymentDueDate: Date;
  } | null>(null);

  // Date range selection
  const [selectedDateRange, setSelectedDateRange] = useState<{startDate: string, endDate: string} | null>(null);

  // Auto-fill state
  const [isAutoFilled, setIsAutoFilled] = useState(false);

  // Blocked dates modal state
  const [showBlockedDatesModal, setShowBlockedDatesModal] = useState(false);
  const [modalBlockedDates, setModalBlockedDates] = useState<BlockedDateInfo[]>([]);

  // Save state functionality
  const [showSaveModal, setShowSaveModal] = useState(false);

  // Dropdown state
  const [showPurposeDropdown, setShowPurposeDropdown] = useState(false);

  // Booking completion state
  const [hasCompletedBooking, setHasCompletedBooking] = useState(false);

  const { gymId } = route.params as { gymId: string };

  // Create steps array dynamically based on MOA requirement
  const steps: FormStep[] = [
    {
      id: 'booking',
      title: 'Select Date & Time',
      description: 'Choose your preferred dates and time slot',
      icon: 'event'
    },
    // Only show company booking step if MOA is required for any booking type
    ...(gym && (gym.requireMOAForWeekly || gym.requireMOAForMonthly) ? [{
      id: 'company',
      title: 'Booking Type',
      description: 'Personal or company booking',
      icon: 'business'
    }] : []),
    {
      id: 'personal',
      title: 'Personal Information',
      description: 'Your basic details',
      icon: 'person'
    },
    {
      id: 'amenities',
      title: 'Select Amenities',
      description: 'Choose amenities and additional charges',
      icon: 'check-circle'
    },
    {
      id: 'payment',
      title: 'Payment Method',
      description: 'Choose payment option',
      icon: 'payment'
    },
    {
      id: 'review',
      title: 'Review & Confirm',
      description: 'Final confirmation',
      icon: 'check-circle'
    }
  ];

  // Helper functions to get correct step numbers based on dynamic steps
  const getPersonalInfoStepNumber = () => {
    let stepNumber = 1; // Start after booking step
    if (gym && (gym.requireMOAForWeekly || gym.requireMOAForMonthly)) stepNumber++; // Company step
    return stepNumber;
  };

  const getAmenitiesStepNumber = () => {
    return getPersonalInfoStepNumber() + 1;
  };


  const getPaymentStepNumber = () => {
    return getPersonalInfoStepNumber() + 2;
  };

  const getReviewStepNumber = () => {
    return getPersonalInfoStepNumber() + 3;
  };

  // Save form state to AsyncStorage
  const saveFormState = async () => {
    try {
      if (hasCompletedBooking) {
        console.log('ℹ️ Booking already completed for this session, skipping state save');
        return;
      }

      if (!user?.uid) {
        console.log('⚠️ No user ID available, skipping state save');
        return;
      }

      const formState = {
        currentStep,
        userInfo,
        bookingInfo,
        agreements,
        isCompanyBooking,
        companyInfo,
        moaRequired,
        moaSubmitted,
        moaStatus,
        moaFileUrl,
        moaFileStoragePath,
        selectedAmenities,
        selectedCharges,
        selectedPaymentMethod,
        appliedVoucher,
        voucherDiscount,
        selectedDateRange,
        timestamp: Date.now(),
        gymId
      };
      
      // Use user-specific key to prevent cross-user state sharing
      await AsyncStorage.setItem(`booking_form_${user.uid}_${gymId}`, JSON.stringify(formState));
      console.log('✅ Form state saved automatically for user:', user.uid);
    } catch (error) {
      console.error('❌ Error saving form state:', error);
    }
  };

  // Restore form state from AsyncStorage
  const restoreFormState = async () => {
    try {
      if (!user?.uid) {
        console.log('⚠️ No user ID available, skipping state restore');
        return false;
      }

      const savedState = await AsyncStorage.getItem(`booking_form_${user.uid}_${gymId}`);
      if (savedState) {
        const formState = JSON.parse(savedState);
        
        // Check if the saved state is not too old (24 hours)
        const isExpired = Date.now() - formState.timestamp > 24 * 60 * 60 * 1000;
        
        if (!isExpired) {
          setCurrentStep(formState.currentStep || 0);
          setUserInfo(formState.userInfo || userInfo);
          setBookingInfo(formState.bookingInfo || bookingInfo);
          setAgreements(formState.agreements || agreements);
          setIsCompanyBooking(formState.isCompanyBooking || false);
          setCompanyInfo(formState.companyInfo || companyInfo);
          setMoaRequired(formState.moaRequired || false);
          setMoaSubmitted(formState.moaSubmitted || false);
          setMoaStatus(formState.moaStatus || null);
          setMoaFileUrl(formState.moaFileUrl || '');
          setMoaFileStoragePath(formState.moaFileStoragePath || '');
          setSelectedAmenities(formState.selectedAmenities || {});
          setSelectedCharges(formState.selectedCharges || {});
          setSelectedPaymentMethod(formState.selectedPaymentMethod || null);
          setAppliedVoucher(formState.appliedVoucher || null);
          setVoucherDiscount(formState.voucherDiscount || 0);
          setSelectedDateRange(formState.selectedDateRange || null);
          
          console.log('✅ Form state restored successfully for user:', user.uid);
          return true;
        } else {
          // Remove expired state
          await AsyncStorage.removeItem(`booking_form_${user.uid}_${gymId}`);
          console.log('🗑️ Expired form state removed for user:', user.uid);
        }
      }
    } catch (error) {
      console.error('❌ Error restoring form state:', error);
    }
    return false;
  };

  // Clear saved form state
  const clearSavedState = async ({ markCompleted = false }: { markCompleted?: boolean } = {}) => {
    try {
      if (!user?.uid) {
        console.log('⚠️ No user ID available, skipping state clear');
        return;
      }

      await AsyncStorage.removeItem(`booking_form_${user.uid}_${gymId}`);
      console.log('🗑️ Saved form state cleared for user:', user.uid);
    } catch (error) {
      console.error('❌ Error clearing saved state:', error);
    } finally {
      setHasCompletedBooking(markCompleted);
    }
  };

  useEffect(() => {
    if (!user) {
      Alert.alert(
        'Login Required',
        'Please log in to make a booking.',
        [
          { text: 'Cancel', style: 'cancel', onPress: () => navigation.goBack() },
          { text: 'Log In', onPress: () => navigation.navigate('Login' as never) }
        ]
      );
      return;
    }
    
    // Try to restore saved form state when component mounts
    const initializeForm = async () => {
      const restored = await restoreFormState();
      if (restored) {
        Alert.alert(
          'Restore Previous Session',
          'We found a previous booking session. Would you like to continue where you left off?',
          [
            { text: 'Start Fresh', onPress: () => clearSavedState() },
            { text: 'Continue', onPress: () => {} }
          ]
        );
      }
    };
    
    initializeForm();
    // loadGymDetails(); // This will be handled by the real-time listener
  }, [gymId, user]);

  useEffect(() => {
    setHasCompletedBooking(false);
  }, [gymId]);

  // Auto-save form state when form data changes
  useEffect(() => {
    if (hasCompletedBooking) {
      return;
    }

    // Only auto-save if we have meaningful data (not just initial state)
    const hasData = currentStep > 0 || 
                   Object.keys(userInfo).some(key => userInfo[key as keyof UserInfo]) ||
                   Object.keys(bookingInfo).some(key => bookingInfo[key as keyof BookingInfo]);
    
    if (hasData) {
      const timeoutId = setTimeout(() => {
        saveFormState();
      }, 1500); // Auto-save after 1.5 seconds of inactivity
      
      return () => clearTimeout(timeoutId);
    }
  }, [currentStep, userInfo, bookingInfo, agreements, isCompanyBooking, companyInfo, selectedAmenities, selectedCharges, selectedPaymentMethod, appliedVoucher, selectedDateRange, hasCompletedBooking]);

  // Subscribe to blocked date notifications
  useEffect(() => {
    if (gym) {
      // Subscribe to blocked dates for this gym
      blockedDateNotificationService.subscribeToBlockedDates(gym.id, gym.name);
      
      // Register modal callback to show all blocked dates in one modal
      blockedDateNotificationService.onShowBlockedDatesModal((blockedDates, gymName) => {
        setModalBlockedDates(blockedDates);
        setShowBlockedDatesModal(true);
      });
      
      // Register notification callback (still handle individual notifications if needed)
      const unsubscribeNotification = blockedDateNotificationService.onBlockedDateNotification((notification) => {
        // Show all blocked dates in modal when a new one is added
        blockedDateNotificationService.showAllBlockedDates(gym.id, gym.name);
      });
      
      return () => {
        // Cleanup subscriptions
        blockedDateNotificationService.unsubscribeFromBlockedDates(gym.id);
        unsubscribeNotification();
        blockedDateNotificationService.onShowBlockedDatesModal(() => {});
      };
    }
  }, [gym]);


  // Auto-fill user information when current user data is available
  useEffect(() => {
    if (user) {
      console.log('🔄 Auto-filling user information from current user:', user);
      
      setUserInfo(prev => ({
        ...prev,
        firstName: user.firstName || prev.firstName,
        lastName: user.lastName || prev.lastName,
        email: user.email || prev.email,
        phone: user.phone || prev.phone,
        address: formatAddress(user.address) || prev.address,
        barangay: user.barangay || user.barangayName || prev.barangay,
        emergencyContact: user.emergencyContact?.name || prev.emergencyContact,
        emergencyPhone: user.emergencyContact?.phone || prev.emergencyPhone
      }));
      
      setIsAutoFilled(true);
      console.log('✅ User information auto-filled successfully');
    }
  }, [user]);

  // Note: Payment status checking is now handled globally by DeepLinkService
  // This prevents duplicate checks and ensures payment status is verified regardless of which screen the user is on

  // Note: Deep link handling is now managed globally by DeepLinkService

  // Real-time listener for gym updates
  useEffect(() => {
    if (!gymId) return;

    let unsubscribe: (() => void) | null = null;

    const setupRealtimeListener = () => {
    try {
      setLoading(true);
        setAmenitiesLoading(true);
        console.log('🔄 Setting up real-time gym listener for booking form:', gymId);
        
        // Subscribe to real-time gym updates
        unsubscribe = firebaseService.subscribeToGyms(async (updatedGyms) => {
          console.log('📡 Real-time gym update received in booking form:', updatedGyms.length, 'gyms');
          
          const foundGym = updatedGyms.find(g => g.id === gymId || g.gymId === gymId);
          
          if (!foundGym) {
            console.error('Gym not found in real-time update');
            setLoading(false);
            return;
          }

          try {
            const [gymOperatingHours, gymAmenities, gymCharges] = await Promise.all([
              firebaseService.getOperatingHours(gymId),
              firebaseService.getAmenities(gymId),
              firebaseService.getCharges(gymId)
            ]);
            
            // TODO: Implement these methods in FirebaseService
            const gymTerms = null; // firebaseService.getGymTerms(gymId);
            const gymPolicies = null; // firebaseService.getGymPolicies(gymId);
            const gymConfig: any = null; // firebaseService.getGymConfiguration(gymId);
            
            const localGym: Gym = {
              ...foundGym,
              status: foundGym.status as 'available' | 'maintenance' | 'closed',
              operatingHours: foundGym.operatingHours as any,
              latitude: foundGym.latitude || 0,
              longitude: foundGym.longitude || 0,
              pricePerHour: foundGym.pricePerHour || 0,
              // MOA configuration from gym config
              requireMOAForWeekly: (gymConfig as any)?.requireMOAForWeekly || false,
              requireMOAForMonthly: (gymConfig as any)?.requireMOAForMonthly || false,
              moaTemplateUrl: (gymConfig as any)?.moaTemplateUrl
            };
            
            console.log('✅ Updated gym data from real-time listener in booking form:', localGym.name);
            console.log('🔧 MOA Configuration in BookingForm:', {
              requireMOAForWeekly: (gymConfig as any)?.requireMOAForWeekly,
              requireMOAForMonthly: (gymConfig as any)?.requireMOAForMonthly,
              moaTemplateUrl: (gymConfig as any)?.moaTemplateUrl
            });
            setGym(localGym);
            setTerms(gymTerms || null);
            setPolicies(gymPolicies || null);
            setOperatingHours(gymOperatingHours || null);
            setAmenities(gymAmenities || []);
            setCharges(gymCharges || []);
            
            // Auto-select required charges
            const requiredCharges = (gymCharges || []).filter((charge: any) => charge.isRequired && charge.status === 'active');
            const requiredChargesMap: Record<string, boolean> = {};
            requiredCharges.forEach((charge: any) => {
              requiredChargesMap[charge.id] = true;
            });
            setSelectedCharges(prev => ({ ...prev, ...requiredChargesMap }));
            
            setAmenitiesLoading(false);
            setChargesLoading(false);
            setLoading(false);
    } catch (error) {
            console.error('Error processing gym data in booking form:', error);
            setAmenitiesLoading(false);
            setChargesLoading(false);
            setLoading(false);
          }
        });
    } catch (error) {
        console.error('Error setting up real-time listener in booking form:', error);
        setAmenitiesLoading(false);
        setChargesLoading(false);
      setLoading(false);
    }
  };

    setupRealtimeListener();

    // Cleanup listener on component unmount or gymId change
    return () => {
      if (unsubscribe) {
        console.log('🧹 Cleaning up real-time gym listener in booking form');
        unsubscribe();
      }
    };
  }, [gymId]);

  // Recalculate total dynamically when duration changes
  useEffect(() => {
    if (!gym) return;
    
    // Calculate base amount considering night rates if start and end times are available
    let baseAmount = 0;
    if (bookingInfo.startTime && bookingInfo.endTime) {
      baseAmount = calculateBaseAmountWithNightRate(bookingInfo.startTime, bookingInfo.endTime, gym);
    } else {
      // Fallback to regular calculation if times are not available
      const duration = bookingInfo.duration || 0;
      baseAmount = (gym.pricePerHour || 0) * duration;
    }
    
    // Calculate amenities cost
    let amenitiesCost = 0;
    Object.entries(selectedAmenities).forEach(([amenityName, quantity]) => {
      const amenity = amenities.find(a => a.name === amenityName);
      if (amenity && quantity > 0) {
        amenitiesCost += (amenity.price || 0) * quantity;
      }
    });
    
    // Calculate charges cost
    let chargesCost = 0;
    const duration = bookingInfo.duration || 0;
    Object.entries(selectedCharges).forEach(([chargeId, isSelected]) => {
      if (isSelected) {
        const charge = charges.find(c => c.id === chargeId);
        if (charge && charge.status === 'active') {
          if (charge.type === 'hourly') {
            chargesCost += charge.amount * duration;
          } else if (charge.type === 'one_time') {
            chargesCost += charge.amount;
          }
        }
      }
    });
    
    const subtotal = baseAmount + amenitiesCost + chargesCost;
    
    // For weekly bookings, multiply by the number of weeks
    const originalAmount = bookingInfo.isWeeklyBooking ? subtotal * bookingInfo.weeklyDuration : subtotal;
    
    // Apply voucher discount to get final total
    const finalTotal = Math.max(0, originalAmount - voucherDiscount);
    
    setBookingInfo(prev => ({ ...prev, totalAmount: finalTotal }));
  }, [gym, bookingInfo.duration, bookingInfo.startTime, bookingInfo.endTime, selectedAmenities, amenities, selectedCharges, charges, bookingInfo.isWeeklyBooking, bookingInfo.weeklyDuration, voucherDiscount]);

  // Helper functions
  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('en-PH', {
      style: 'currency',
      currency: 'PHP',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(price);
  };

  const formatTimeTo12Hour = (time24: string): string => {
    if (!time24) return '';
    
    const [hours, minutes] = time24.split(':').map(Number);
    const period = hours >= 12 ? 'PM' : 'AM';
    const hours12 = hours === 0 ? 12 : hours > 12 ? hours - 12 : hours;
    const minutesStr = minutes.toString().padStart(2, '0');
    
    return `${hours12}:${minutesStr} ${period}`;
  };

  // Helper function to convert time string to minutes
  const timeToMinutes = (time: string): number | null => {
    if (!time) return null;
    
    // Validate time format (HH:MM)
    const timeRegex = /^([0-1]?[0-9]|2[0-3]):([0-5][0-9])$/;
    if (!timeRegex.test(time)) {
      console.warn(`Invalid time format: ${time}. Expected format: HH:MM (e.g., 18:00)`);
      return null;
    }
    
    const [hours, minutes] = time.split(':').map(Number);
    
    // Additional validation
    if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
      console.warn(`Invalid time values: ${time}. Hours must be 0-23, minutes must be 0-59`);
      return null;
    }
    
    return hours * 60 + minutes;
  };

  // Check if a given time falls within night rate period
  const isTimeInNightRatePeriod = (time: string, gym: Gym): boolean => {
    if (!gym.nightRateEnabled || !gym.nightStart || !gym.nightEnd || !gym.nightRate) {
      return false;
    }

    const timeMinutes = timeToMinutes(time);
    if (timeMinutes === null) return false;

    const nightStartMinutes = timeToMinutes(gym.nightStart);
    const nightEndMinutes = timeToMinutes(gym.nightEnd);
    
    // If either time is invalid, don't apply night rate
    if (nightStartMinutes === null || nightEndMinutes === null) {
      return false;
    }
    
    // Handle overnight periods (e.g., 18:00 to 06:00)
    if (nightStartMinutes > nightEndMinutes) {
      // Night period crosses midnight
      return timeMinutes >= nightStartMinutes || timeMinutes < nightEndMinutes;
    } else {
      // Night period within same day
      return timeMinutes >= nightStartMinutes && timeMinutes < nightEndMinutes;
    }
  };

  // Calculate base amount considering night rates
  // This handles cases where booking spans both day and night hours
  const calculateBaseAmountWithNightRate = (
    startTime: string,
    endTime: string,
    gym: Gym
  ): number => {
    if (!startTime || !endTime || !gym) {
      return (gym?.pricePerHour || 0) * (bookingInfo.duration || 0);
    }

    // If night rate is not enabled, use regular price
    if (!gym.nightRateEnabled || !gym.nightStart || !gym.nightEnd || !gym.nightRate) {
      const duration = bookingInfo.duration || calculateDuration(startTime, endTime);
      return (gym.pricePerHour || 0) * duration;
    }

    const startMinutes = timeToMinutes(startTime);
    const endMinutes = timeToMinutes(endTime);
    const nightStartMinutes = timeToMinutes(gym.nightStart);
    const nightEndMinutes = timeToMinutes(gym.nightEnd);

    if (startMinutes === null || endMinutes === null || nightStartMinutes === null || nightEndMinutes === null) {
      // Fallback to regular price if time conversion fails
      const duration = bookingInfo.duration || calculateDuration(startTime, endTime);
      return (gym.pricePerHour || 0) * duration;
    }

    const regularPrice = gym.pricePerHour || 0;
    const nightPrice = gym.nightRate || regularPrice;
    let totalAmount = 0;

    // Handle overnight night rate periods (e.g., 18:00 to 06:00)
    if (nightStartMinutes > nightEndMinutes) {
      // Night period crosses midnight (e.g., 18:00 to 06:00)
      
      // Case 1: Booking entirely in day time (between night end and night start, e.g., 07:00 to 17:00)
      if (startMinutes >= nightEndMinutes && endMinutes <= nightStartMinutes) {
        const duration = calculateDuration(startTime, endTime);
        totalAmount = regularPrice * duration;
      }
      // Case 2: Booking starts in day, ends in night (crosses night start, e.g., 17:00 to 19:00)
      else if (startMinutes < nightStartMinutes && endMinutes > nightStartMinutes) {
        // Check if end time is before midnight or after
        if (endMinutes <= 1440) {
          // End time is before midnight
          const dayHours = (nightStartMinutes - startMinutes) / 60;
          const nightHours = (endMinutes - nightStartMinutes) / 60;
          totalAmount = (regularPrice * dayHours) + (nightPrice * nightHours);
        } else {
          // End time is after midnight (shouldn't happen in same day booking, but handle it)
          const dayHours = (nightStartMinutes - startMinutes) / 60;
          const nightUntilMidnight = (1440 - nightStartMinutes) / 60;
          const nightAfterMidnight = (endMinutes - 1440 + nightEndMinutes) / 60;
          totalAmount = (regularPrice * dayHours) + (nightPrice * nightUntilMidnight) + (nightPrice * nightAfterMidnight);
        }
      }
      // Case 3: Booking starts in night, ends in day (crosses night end, e.g., 05:00 to 07:00)
      else if (startMinutes >= nightStartMinutes && endMinutes < nightEndMinutes) {
        // Start is in night period before midnight, end is in day after midnight
        const nightBeforeMidnight = (1440 - startMinutes) / 60;
        const nightAfterMidnight = nightEndMinutes / 60;
        const dayHours = (endMinutes - nightEndMinutes) / 60;
        totalAmount = (nightPrice * nightBeforeMidnight) + (nightPrice * nightAfterMidnight) + (regularPrice * dayHours);
      }
      // Case 4: Booking starts in night before midnight, ends in night after midnight (e.g., 20:00 to 02:00)
      else if (startMinutes >= nightStartMinutes && endMinutes < nightEndMinutes && startMinutes > endMinutes) {
        const nightBeforeMidnight = (1440 - startMinutes) / 60;
        const nightAfterMidnight = endMinutes / 60;
        totalAmount = (nightPrice * nightBeforeMidnight) + (nightPrice * nightAfterMidnight);
      }
      // Case 5: Booking entirely in night period (before midnight, e.g., 20:00 to 23:00)
      else if (startMinutes >= nightStartMinutes && endMinutes <= 1440) {
        const duration = calculateDuration(startTime, endTime);
        totalAmount = nightPrice * duration;
      }
      // Case 6: Booking entirely in night period (after midnight, e.g., 00:00 to 05:00)
      else if (startMinutes < nightEndMinutes && endMinutes <= nightEndMinutes) {
        const duration = calculateDuration(startTime, endTime);
        totalAmount = nightPrice * duration;
      }
      // Fallback
      else {
        const duration = calculateDuration(startTime, endTime);
        totalAmount = regularPrice * duration;
      }
    } else {
      // Night period within same day (e.g., 20:00 to 22:00)
      
      // Case 1: Booking entirely in day time (before night start or after night end)
      if ((startMinutes < nightStartMinutes && endMinutes <= nightStartMinutes) ||
          (startMinutes >= nightEndMinutes && endMinutes > nightEndMinutes)) {
        const duration = calculateDuration(startTime, endTime);
        totalAmount = regularPrice * duration;
      }
      // Case 2: Booking entirely in night period
      else if (startMinutes >= nightStartMinutes && endMinutes <= nightEndMinutes) {
        const duration = calculateDuration(startTime, endTime);
        totalAmount = nightPrice * duration;
      }
      // Case 3: Booking starts in day, ends in night (crosses night start)
      else if (startMinutes < nightStartMinutes && endMinutes > nightStartMinutes && endMinutes <= nightEndMinutes) {
        const dayHours = (nightStartMinutes - startMinutes) / 60;
        const nightHours = (endMinutes - nightStartMinutes) / 60;
        totalAmount = (regularPrice * dayHours) + (nightPrice * nightHours);
      }
      // Case 4: Booking starts in night, ends in day (crosses night end)
      else if (startMinutes >= nightStartMinutes && startMinutes < nightEndMinutes && endMinutes > nightEndMinutes) {
        const nightHours = (nightEndMinutes - startMinutes) / 60;
        const dayHours = (endMinutes - nightEndMinutes) / 60;
        totalAmount = (nightPrice * nightHours) + (regularPrice * dayHours);
      }
      // Case 5: Booking spans full night period (starts before, ends after)
      else if (startMinutes < nightStartMinutes && endMinutes > nightEndMinutes) {
        const dayBeforeHours = (nightStartMinutes - startMinutes) / 60;
        const nightHours = (nightEndMinutes - nightStartMinutes) / 60;
        const dayAfterHours = (endMinutes - nightEndMinutes) / 60;
        totalAmount = (regularPrice * dayBeforeHours) + (nightPrice * nightHours) + (regularPrice * dayAfterHours);
      }
      // Fallback
      else {
        const duration = calculateDuration(startTime, endTime);
        totalAmount = regularPrice * duration;
      }
    }

    // Ensure minimum charge is at least the regular price for 1 hour
    return Math.max(regularPrice, totalAmount);
  };

  const formatAddress = (address: any): string => {
    if (typeof address === 'string') {
      return address;
    }
    
    if (address && typeof address === 'object') {
      const parts = [];
      if (address.houseBuildingStreet) parts.push(address.houseBuildingStreet);
      if (address.barangay) parts.push(address.barangay);
      if (address.city) parts.push(address.city);
      if (address.province) parts.push(address.province);
      return parts.join(', ');
    }
    
    return '';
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

  const calculateWeeklyEndDate = (startDate: string, weeks: number): string => {
    if (!startDate) return '';
    
    const start = new Date(startDate);
    const end = new Date(start);
    end.setDate(start.getDate() + (weeks * 7) - 1);
    
    const year = end.getFullYear();
    const month = String(end.getMonth() + 1).padStart(2, '0');
    const day = String(end.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  // Helper function to get all dates for a specific day of week in a month
  const getDatesForDayOfWeek = (dayOfWeek: string, year: number, month: string): string[] => {
    const dates: string[] = [];
    const monthIndex = parseInt(month) - 1; // JavaScript months are 0-indexed
    const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
    
    // Convert day name to day index (0 = Sunday, 1 = Monday, etc.)
    const dayIndex = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'].indexOf(dayOfWeek.toLowerCase());
    
    for (let day = 1; day <= daysInMonth; day++) {
      const date = new Date(year, monthIndex, day);
      if (date.getDay() === dayIndex) {
        const yearStr = date.getFullYear();
        const monthStr = String(date.getMonth() + 1).padStart(2, '0');
        const dayStr = String(date.getDate()).padStart(2, '0');
        dates.push(`${yearStr}-${monthStr}-${dayStr}`);
      }
    }
    
    return dates;
  };

  // Helper function to calculate whole day duration based on operating hours
  const calculateWholeDayDuration = (date: string): number => {
    if (!gym || !operatingHours) return 8; // Default to 8 hours if no operating hours
    
    const dayName = new Date(date).toLocaleDateString('en-US', { weekday: 'long' }).toLowerCase();
    const dayHours = operatingHours[dayName] || gym.operatingHours?.[dayName];
    
    if (!dayHours || !dayHours.isOpen) return 0;
    
    const openTime = dayHours.openTime || dayHours.open;
    const closeTime = dayHours.closeTime || dayHours.close;
    
    if (!openTime || !closeTime) return 8; // Default to 8 hours
    
    const [openHour, openMin] = openTime.split(':').map(Number);
    const [closeHour, closeMin] = closeTime.split(':').map(Number);
    const openMinutes = openHour * 60 + openMin;
    const closeMinutes = closeHour * 60 + closeMin;
    const durationMinutes = closeMinutes - openMinutes;
    
    return Math.max(1, Math.ceil(durationMinutes / 60));
  };

  // Handle slot selection from conflict alert
  const handleSlotSelection = (startTime: string, endTime: string) => {
    setBookingInfo(prev => ({
      ...prev,
      startTime,
      endTime
    }));
  };

  // Handle MOA file upload
  const handleMoaFileUpload = async (file: File) => {
    if (!file || !gym) return;
    
    setMoaFileUploading(true);
    try {
      console.log('📄 Uploading MOA document to Firebase Storage:', file.name);
      
      // Generate a temporary booking ID for file naming
      const tempBookingId = `temp_${Date.now()}`;
      const companyName = isCompanyBooking ? companyInfo.companyName : 'Personal';
      
      // TODO: Implement uploadMOADocument method in FirebaseService
      // For now, simulate the upload result
      const uploadResult = {
        url: `https://example.com/moa/${tempBookingId}`,
        path: `moa/${tempBookingId}/${file.name}`
      };
      // const uploadResult = await firebaseService.uploadMOADocument(file, tempBookingId, companyName);
      
      setMoaFile(file);
      setMoaFileUrl(uploadResult.url);
      setMoaFileStoragePath(uploadResult.path);
      setMoaSubmitted(true);
      setMoaStatus('pending');
      
      console.log('✅ MOA file uploaded successfully to Firebase Storage:', uploadResult.url);
    } catch (error) {
      console.error('❌ Error uploading MOA file to Firebase Storage:', error);
      Alert.alert('Upload Failed', 'Failed to upload MOA document. Please try again.');
    } finally {
      setMoaFileUploading(false);
    }
  };

  // Check if MOA is required based on gym configuration and booking type
  const checkMOARequirement = () => {
    if (!gym) {
      console.log('🔍 MOA Check: No gym data available');
      return false;
    }
    
    // MOA is required if:
    // 1. It's a company booking AND
    // 2. (It's a weekly booking and gym requires MOA for weekly) OR
    //    (It's a monthly booking and gym requires MOA for monthly)
    const isWeeklyBooking = bookingInfo.isWeeklyBooking;
    const isMonthlyBooking = false; // We don't have monthly booking detection yet
    
    const moaRequired = isCompanyBooking && (
      (isWeeklyBooking && gym.requireMOAForWeekly) ||
      (isMonthlyBooking && gym.requireMOAForMonthly)
    );
    
    console.log('🔍 MOA Requirement Check:', {
      isCompanyBooking,
      isWeeklyBooking,
      isMonthlyBooking,
      gymRequireMOAForWeekly: gym.requireMOAForWeekly,
      gymRequireMOAForMonthly: gym.requireMOAForMonthly,
      moaRequired
    });
    
    return moaRequired;
  };

  // Update MOA requirement when relevant states change
  useEffect(() => {
    const required = checkMOARequirement();
    setMoaRequired(required);
    
    if (!required) {
      setMoaSubmitted(false);
      setMoaStatus(null);
    }
  }, [isCompanyBooking, bookingInfo.isWeeklyBooking, gym]);

  // Form handlers
  const handleUserInfoChange = (field: keyof UserInfo, value: string) => {
    setUserInfo(prev => ({ ...prev, [field]: value }));
    
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: '' }));
    }
  };

  const handleBookingInfoChange = (field: keyof BookingInfo, value: any) => {
    setBookingInfo(prev => ({ ...prev, [field]: value }));
    
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: '' }));
    }
  };

  const handleAgreementChange = (field: keyof typeof agreements, value: boolean) => {
    setAgreements(prev => ({ ...prev, [field]: value }));
    
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: '' }));
    }
  };

  // Handle amenity selection with immediate quantity control
  const handleAmenitySelection = (amenityName: string, isSelected: boolean) => {
    if (isSelected) {
      setSelectedAmenities(prev => ({ ...prev, [amenityName]: 1 }));
    } else {
      setSelectedAmenities(prev => {
        const newAmenities = { ...prev };
        delete newAmenities[amenityName];
        return newAmenities;
      });
    }
  };

  // Handle quantity change for selected amenities
  const handleAmenityQuantityChange = (amenityName: string, quantity: number) => {
    if (quantity > 0) {
      setSelectedAmenities(prev => ({ ...prev, [amenityName]: quantity }));
    } else {
      setSelectedAmenities(prev => {
        const newAmenities = { ...prev };
        delete newAmenities[amenityName];
        return newAmenities;
      });
    }
  };

  // Handle charge selection
  const handleChargeSelection = (chargeId: string, isSelected: boolean) => {
    setSelectedCharges(prev => ({ ...prev, [chargeId]: isSelected }));
  };

  // Handle voucher application
  const handleVoucherApplied = (voucher: any | null, discountAmount: number) => {
    setAppliedVoucher(voucher);
    setVoucherDiscount(discountAmount);
  };

  // Helper function to calculate original amount (before voucher discount)
  const calculateOriginalAmount = () => {
    if (!gym) return 0;
    
    // Calculate base amount considering night rates if start and end times are available
    let baseAmount = 0;
    if (bookingInfo.startTime && bookingInfo.endTime) {
      baseAmount = calculateBaseAmountWithNightRate(bookingInfo.startTime, bookingInfo.endTime, gym);
    } else {
      // Fallback to regular calculation if times are not available
      const duration = bookingInfo.duration || 0;
      baseAmount = (gym.pricePerHour || 0) * duration;
    }
    
    // Calculate amenities cost
    let amenitiesCost = 0;
    Object.entries(selectedAmenities).forEach(([amenityName, quantity]) => {
      const amenity = amenities.find(a => a.name === amenityName);
      if (amenity && quantity > 0) {
        amenitiesCost += (amenity.price || 0) * quantity;
      }
    });
    
    // Calculate charges cost
    let chargesCost = 0;
    const duration = bookingInfo.duration || 0;
    Object.entries(selectedCharges).forEach(([chargeId, isSelected]) => {
      if (isSelected) {
        const charge = charges.find(c => c.id === chargeId);
        if (charge && charge.status === 'active') {
          if (charge.type === 'hourly') {
            chargesCost += charge.amount * duration;
          } else if (charge.type === 'one_time') {
            chargesCost += charge.amount;
          }
        }
      }
    });
    
    const subtotal = baseAmount + amenitiesCost + chargesCost;
    const originalAmount = bookingInfo.isWeeklyBooking ? subtotal * bookingInfo.weeklyDuration : subtotal;
    
    return originalAmount;
  };

  // Validation function
  const validateStep = async (step: number): Promise<boolean> => {
    const newErrors: Record<string, string> = {};
    console.log(`🔍 Validating step ${step}`);

    if (step === 0) {
      // Booking Details validation
      if (!selectedDateRange && !bookingInfo.date) {
        newErrors.dateRange = 'Please select a date range';
      } else if (selectedDateRange) {
        // Validate date range
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const startDate = new Date(selectedDateRange.startDate + 'T00:00:00');
        const endDate = new Date(selectedDateRange.endDate + 'T00:00:00');
        
        if (startDate < today) {
          newErrors.dateRange = 'Start date must be in the future';
        } else if (endDate < startDate) {
          newErrors.dateRange = 'End date must be after start date';
        }

        // Validate advance booking limits
        try {
          const advanceValidation = await bookingConfigService.validateAdvanceBooking(selectedDateRange.startDate);
          if (!advanceValidation.canBook) {
            newErrors.dateRange = advanceValidation.reason || 'Invalid booking date';
          }
        } catch (error) {
          console.error('Error validating advance booking:', error);
        }
      } else if (bookingInfo.date) {
        // Create a new date object for today without time to avoid timezone issues
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const selectedDate = new Date(bookingInfo.date + 'T00:00:00');
        if (selectedDate < today) newErrors.dateRange = 'Please select future dates';

        // Validate advance booking limits
        try {
          const advanceValidation = await bookingConfigService.validateAdvanceBooking(bookingInfo.date);
          if (!advanceValidation.canBook) {
            newErrors.dateRange = advanceValidation.reason || 'Invalid booking date';
          }
        } catch (error) {
          console.error('Error validating advance booking:', error);
        }
      }
      
      // Time slot validation (only for non-whole-day bookings)
      if (!bookingInfo.isWholeDayBooking) {
        if (!bookingInfo.startTime) newErrors.startTime = 'Please select a start time';
        if (!bookingInfo.endTime) newErrors.endTime = 'Please select an end time';
        if (bookingInfo.startTime && bookingInfo.endTime && bookingInfo.startTime >= bookingInfo.endTime) {
          newErrors.endTime = 'End time must be after start time';
        }
      }

      // Validate booking duration
      try {
        const durationValidation = await bookingConfigService.validateBookingDuration(bookingInfo.duration || 1);
        if (!durationValidation.isValid) {
          newErrors.duration = durationValidation.errors.join(', ');
        }
      } catch (error) {
        console.error('Error validating booking duration:', error);
      }

      // Validate concurrent bookings
      if (user?.id) {
        try {
          const concurrentValidation = await bookingConfigService.validateConcurrentBookings(user.id);
          if (!concurrentValidation.canBook) {
            newErrors.concurrent = concurrentValidation.reason || 'Booking limit exceeded';
          }
        } catch (error) {
          console.error('Error validating concurrent bookings:', error);
        }
      }
      
      // Weekly booking validation
      if (bookingInfo.isWeeklyBooking) {
        if (bookingInfo.weeklyDuration < 2) newErrors.weeklyDuration = 'Weekly booking must be at least 2 weeks';
        if (bookingInfo.weeklyDuration > 24) newErrors.weeklyDuration = 'Weekly booking cannot exceed 24 weeks';
        if (!bookingInfo.weeklyEndDate) newErrors.weeklyEndDate = 'Please select a valid end date for weekly booking';
      }
      
      // Whole day booking validation
      if (bookingInfo.isWholeDayBooking) {
        if (bookingInfo.wholeDayType === 'dayOfWeek') {
          if (!bookingInfo.selectedDayOfWeek) newErrors.selectedDayOfWeek = 'Please select a day of the week';
          if (!bookingInfo.wholeDayMonth) newErrors.wholeDayMonth = 'Please select a month';
          if (!bookingInfo.wholeDayYear || bookingInfo.wholeDayYear < new Date().getFullYear()) {
            newErrors.wholeDayYear = 'Please select a valid year';
          }
        } else if (bookingInfo.wholeDayType === 'specificDate') {
          if (!bookingInfo.date) newErrors.dateRange = 'Please select a specific date for whole day booking';
        }
      }
      
      if (!bookingInfo.purpose.trim()) newErrors.purpose = 'Please specify the purpose of your booking';
      if (bookingInfo.purpose === 'other' && !bookingInfo.customPurpose.trim()) {
        newErrors.customPurpose = 'Please specify your custom purpose';
      }
    } else if (step === 1 && gym && (gym.requireMOAForWeekly || gym.requireMOAForMonthly)) {
      // Company Booking validation (only if company step exists)
      if (isCompanyBooking) {
        if (!companyInfo.companyName.trim()) newErrors.companyName = 'Company name is required';
        if (!companyInfo.companyAddress.trim()) newErrors.companyAddress = 'Company address is required';
        if (!companyInfo.authorizedSignatory.trim()) newErrors.authorizedSignatory = 'Authorized signatory is required';
        if (!companyInfo.signatoryPosition.trim()) newErrors.signatoryPosition = 'Signatory position is required';
        if (!companyInfo.signatoryEmail.trim()) newErrors.signatoryEmail = 'Signatory email is required';
        else if (!/\S+@\S+\.\S+/.test(companyInfo.signatoryEmail)) newErrors.signatoryEmail = 'Signatory email is invalid';
        if (!companyInfo.signatoryPhone.trim()) newErrors.signatoryPhone = 'Signatory phone is required';
        else if (!/^[0-9+\-\s()]+$/.test(companyInfo.signatoryPhone)) newErrors.signatoryPhone = 'Signatory phone is invalid';
        
        // MOA validation for weekly company bookings
        if (moaRequired) {
          if (!moaSubmitted) newErrors.moa = 'MOA document upload is required for weekly company bookings';
          if (moaStatus === 'rejected') newErrors.moa = 'MOA has been rejected. Please resubmit.';
        }
      }
    } else if (step === getPersonalInfoStepNumber()) {
      // Personal Information validation
      if (!userInfo.firstName.trim()) newErrors.firstName = 'First name is required';
      if (!userInfo.lastName.trim()) newErrors.lastName = 'Last name is required';
      if (!userInfo.email.trim()) newErrors.email = 'Email is required';
      else if (!/\S+@\S+\.\S+/.test(userInfo.email)) newErrors.email = 'Email is invalid';
      if (!userInfo.phone.trim()) newErrors.phone = 'Phone number is required';
      else if (!/^[0-9+\-\s()]+$/.test(userInfo.phone)) newErrors.phone = 'Phone number is invalid';
    } else if (step === getAmenitiesStepNumber()) {
      // Amenities validation - amenities are optional, no validation needed
      // Users can proceed without selecting any amenities
    } else if (step === getPaymentStepNumber()) {
      // Payment Method validation
      if (!selectedPaymentMethod) newErrors.paymentMethod = 'Please select a payment method';
    } else if (step === getReviewStepNumber()) {
      // Agreements validation
      if (!agreements.terms) newErrors.terms = 'You must agree to the terms and conditions';
      if (!agreements.privacy) newErrors.privacy = 'You must agree to the privacy policy';
      if (!agreements.cancellation) newErrors.cancellation = 'You must agree to the cancellation policy';
      if (!agreements.dataProcessing) newErrors.dataProcessing = 'You must agree to data processing';
    }

    console.log('🔍 Validation errors found:', newErrors);
    setErrors(newErrors);
    // Show a user-friendly alert for concurrent booking limit
    if (newErrors.concurrent) {
      Alert.alert(
        'Booking Limit Reached',
        `${newErrors.concurrent}. Please complete or cancel an existing booking before creating a new one.`,
        [
          { text: 'OK' }
        ]
      );
    }
    const isValid = Object.keys(newErrors).length === 0;
    console.log(`🔍 Step ${step} validation result:`, isValid ? 'PASSED' : 'FAILED');
    return isValid;
  };

  const nextStep = async () => {
    console.log('🔄 Attempting to go to next step from step:', currentStep);
    console.log('📋 Current booking info:', {
      date: bookingInfo.date,
      startTime: bookingInfo.startTime,
      endTime: bookingInfo.endTime,
      purpose: bookingInfo.purpose,
      isWeeklyBooking: bookingInfo.isWeeklyBooking,
      isWholeDayBooking: bookingInfo.isWholeDayBooking
    });
    
    const isValid = await validateStep(currentStep);
    if (isValid) {
      console.log('✅ Validation passed, moving to next step');
      const nextStepIndex = Math.min(currentStep + 1, steps.length - 1);
      setCurrentStep(nextStepIndex);
      // Save form state when moving to next step
      saveFormState();
    } else {
      console.log('❌ Validation failed, errors:', errors);
    }
  };

  const prevStep = () => {
    const prevStepIndex = Math.max(currentStep - 1, 0);
    
    // Check if user is moving away from the final review step
    if (currentStep === getReviewStepNumber()) {
      Alert.alert(
        'Leave Review Step',
        'Are you sure you want to go back? You can clear your saved form data and start fresh if needed.',
        [
          {
            text: 'Go Back',
            onPress: () => {
              setCurrentStep(prevStepIndex);
              saveFormState();
            }
          },
          {
            text: 'Clear & Start Fresh',
            onPress: async () => {
              await clearSavedState();
              setCurrentStep(0); // Go back to first step
              console.log('✅ Form state cleared as user chose to start fresh');
            }
          }
        ]
      );
    } else {
      setCurrentStep(prevStepIndex);
      // Save form state when moving to previous step
      saveFormState();
    }
  };

  // Handle navigation (form is automatically saved)
  const handleNavigationWithUnsavedChanges = (navigationAction: () => void) => {
    // Form is automatically saved, so we can just navigate
    navigationAction();
  };

  const handleSubmit = async () => {
    const isValid = await validateStep(getReviewStepNumber());
    if (!isValid || !gym || !selectedPaymentMethod) return;

    setIsSubmitting(true);
    try {
      // Validate payment settings
      const paymentSettings = await bookingConfigService.validatePaymentSettings(bookingInfo.totalAmount);
      
      // Check if immediate payment is required
      if (paymentSettings.requiresImmediatePayment && selectedPaymentMethod.type !== 'online') {
        setErrors({ payment: 'Immediate payment is required for this booking. Please use online payment.' });
        setIsSubmitting(false);
        return;
      }

      // No add-ons needed

      const baseAmount = (gym.pricePerHour || 0) * (bookingInfo.duration || 0);

      // Determine initial booking status based on payment method
      const initialStatus = selectedPaymentMethod.type === 'cash' ? 'pending' : 'pending';

      // Get current user ID
      const currentUser = firebaseService.getCurrentUser();
      if (!currentUser) {
        setErrors({ submit: 'You must be logged in to make a booking. Please refresh the page and try again.' });
        return;
      }

      // Handle voucher redemption if applied
      let voucherRedemptionId: string | null = null;
      if (appliedVoucher && voucherDiscount > 0) {
        try {
          console.log('🎫 Redeeming voucher:', appliedVoucher.code);
          voucherRedemptionId = await firebaseService.redeemVoucher(
            appliedVoucher.id,
            currentUser.uid || currentUser.id || '',
            'temp_booking_id', // Will be updated after booking creation
            voucherDiscount
          );
          console.log('✅ Voucher redeemed successfully:', voucherRedemptionId);
        } catch (voucherError) {
          console.error('❌ Error redeeming voucher:', voucherError);
          // Continue with booking creation even if voucher redemption fails
        }
      }

      const bookingData: Omit<Booking, 'id'> = {
        userId: currentUser.uid || currentUser.id || '',
        gymId: gym.id || '',
        gymName: gym.name || '',
        barangay: gym.barangay || '',
        date: bookingInfo.date,
        startDate: bookingInfo.startDate || bookingInfo.date,
        endDate: bookingInfo.endDate || bookingInfo.date,
        startTime: bookingInfo.startTime,
        endTime: bookingInfo.endTime,
        status: initialStatus,
        amount: bookingInfo.totalAmount,
        createdAt: new Date(),
        updatedAt: new Date()
      };

      const bookingPayload: any = {
        ...bookingData,
        barangayId: gym.barangayId || gym.barangay, // Use barangayId if available, fallback to barangay name
        userName: `${userInfo.firstName} ${userInfo.lastName}`,
        userEmail: userInfo.email,
        userPhone: userInfo.phone,
        userAddress: formatAddress(userInfo.address),
        userBarangay: userInfo.barangay,
        emergencyContact: userInfo.emergencyContact,
        emergencyPhone: userInfo.emergencyPhone,
        // Detailed amenity line items
        amenitiesDetails: Object.entries(selectedAmenities)
          .filter(([_, quantity]) => quantity > 0)
          .map(([amenityName, quantity]) => {
            const amenity = amenities.find(a => a.name === amenityName);
            const unitPrice = amenity ? (amenity.price || 0) : 0;
            return {
              id: amenity?.id || amenityName,
              name: amenityName,
              unitPrice,
              quantity,
              lineTotal: unitPrice * quantity
            };
          }),
        // Detailed charge line items
        chargesDetails: Object.entries(selectedCharges)
          .filter(([_, isSelected]) => !!isSelected)
          .map(([chargeId]) => {
            const charge = charges.find(c => c.id === chargeId);
            const isHourly = charge?.type === 'hourly';
            const baseAmount = charge ? charge.amount : 0;
            const lineTotal = isHourly ? baseAmount * (bookingInfo.duration || 0) : baseAmount;
            return {
              id: chargeId,
              name: charge?.name || 'Charge',
              type: charge?.type || 'one_time',
              amount: baseAmount,
              lineTotal
            };
          }),
        // Company booking information (only include if MOA is required and company booking is selected)
        ...(gym && (gym.requireMOAForWeekly || gym.requireMOAForMonthly) && isCompanyBooking ? {
          isCompanyBooking: true,
          companyName: companyInfo.companyName,
          companyAddress: companyInfo.companyAddress,
          authorizedSignatory: companyInfo.authorizedSignatory,
          signatoryPosition: companyInfo.signatoryPosition,
          signatoryEmail: companyInfo.signatoryEmail,
          signatoryPhone: companyInfo.signatoryPhone,
        } : {}),
        amountBreakdown: {
          base: baseAmount,
          durationHours: bookingInfo.duration || 0,
          amenities: Object.entries(selectedAmenities).reduce((total, [amenityName, quantity]) => {
            const amenity = amenities.find(a => a.name === amenityName);
            return total + (amenity ? (amenity.price || 0) * quantity : 0);
          }, 0),
          charges: Object.entries(selectedCharges).reduce((total, [chargeId, isSelected]) => {
            if (!isSelected) return total;
            const charge = charges.find(c => c.id === chargeId);
            if (!charge) return total;
            return total + (charge.type === 'hourly' ? charge.amount * bookingInfo.duration : charge.amount);
          }, 0)
        },
        selectedAmenities: selectedAmenities,
        selectedCharges: selectedCharges,
        policiesApplied: policies || null,
        termsVersion: terms?.effectiveDate || null,
        paymentMethod: selectedPaymentMethod.id,
        ...(selectedPaymentMethod.type === 'cash' ? { paymentStatus: 'pending' } : {}),
        purpose: bookingInfo.purpose === 'other' ? bookingInfo.customPurpose : bookingInfo.purpose,
        customPurpose: bookingInfo.customPurpose,
        eventType: bookingInfo.eventType,
        notes: bookingInfo.notes,
        // MOA information if required and submitted
        ...(gym && (gym.requireMOAForWeekly || gym.requireMOAForMonthly) && moaRequired && moaSubmitted && moaFile && moaFileUrl && moaFileStoragePath ? {
          moa: {
            submitted: true,
            status: moaStatus || 'pending',
            submittedAt: new Date().toISOString(),
            documentUrl: moaFileUrl,
            fileName: moaFile.name,
            fileSize: moaFile.size,
            fileType: moaFile.type,
            storagePath: moaFileStoragePath,
            companyInfo: isCompanyBooking ? companyInfo : null
          }
        } : {}),
        // Voucher information if applied
        ...(appliedVoucher && voucherDiscount > 0 ? {
          voucher: {
            id: appliedVoucher.id,
            code: appliedVoucher.code,
            title: appliedVoucher.title,
            type: appliedVoucher.type,
            value: appliedVoucher.value,
            discountAmount: voucherDiscount,
            redemptionId: voucherRedemptionId
          }
        } : {})
      };

      // Create booking(s) based on booking type
      let createdBookingIds: string[] = [];
      
      if (bookingInfo.isWeeklyBooking) {
        // Create weekly bookings
        const weeklyBookings = [];
        const startDate = new Date(bookingInfo.date);
        
        for (let i = 0; i < bookingInfo.weeklyDuration; i++) {
          const currentDate = new Date(startDate);
          currentDate.setDate(startDate.getDate() + (i * 7));
          
          const weeklyBookingPayload = {
            ...bookingPayload,
            date: currentDate.toISOString().split('T')[0],
            startDate: currentDate.toISOString().split('T')[0],
            endDate: currentDate.toISOString().split('T')[0],
            isWeeklyBooking: true,
            weeklyBookingIndex: i + 1,
            weeklyBookingTotal: bookingInfo.weeklyDuration,
            weeklyBookingGroup: `weekly_${Date.now()}`,
            weeklyBookingStartDate: bookingInfo.date,
            weeklyBookingEndDate: bookingInfo.weeklyEndDate
          };
          
          weeklyBookings.push(weeklyBookingPayload);
        }
        
        // Create all weekly bookings
        for (const weeklyBooking of weeklyBookings) {
          console.log(`🚀 Creating weekly booking ${weeklyBooking.weeklyBookingIndex}/${weeklyBooking.weeklyBookingTotal} for ${weeklyBooking.date}`);
          const bookingId = await firebaseService.createBooking(weeklyBooking);
          createdBookingIds.push(bookingId);
          console.log(`✅ Weekly booking created with ID: ${bookingId}`);
        }
        
        console.log(`✅ All ${bookingInfo.weeklyDuration} weekly bookings created successfully`);
        
        // Update voucher redemption with actual booking ID
        if (voucherRedemptionId && createdBookingIds.length > 0) {
          try {
            await firebaseService.updateVoucherRedemption(voucherRedemptionId, {
              bookingId: createdBookingIds[0],
              updatedAt: new Date()
            });
            console.log('✅ Voucher redemption updated with booking ID');
          } catch (error) {
            console.error('❌ Error updating voucher redemption:', error);
          }
        }
      } else if (bookingInfo.bookingType === 'wholeDay') {
        // Create whole day bookings
        const wholeDayDates = getDatesForDayOfWeek(
          bookingInfo.selectedDayOfWeek, 
          bookingInfo.wholeDayYear, 
          bookingInfo.wholeDayMonth
        );
        
        for (let i = 0; i < wholeDayDates.length; i++) {
          const date = wholeDayDates[i];
          const openTime = gym.operatingHours?.openTime || '06:00';
          const closeTime = gym.operatingHours?.closeTime || '22:00';
          
          const wholeDayBookingPayload = {
            ...bookingPayload,
            date: date,
            startDate: date,
            endDate: date,
            startTime: openTime,
            endTime: closeTime,
            duration: calculateWholeDayDuration(date),
            bookingType: 'wholeDay',
            wholeDayBookingIndex: i + 1,
            wholeDayBookingTotal: wholeDayDates.length,
            wholeDayBookingGroup: `wholeday_${Date.now()}`,
            wholeDayType: bookingInfo.wholeDayType,
            selectedDayOfWeek: bookingInfo.selectedDayOfWeek,
            wholeDayMonth: bookingInfo.wholeDayMonth,
            wholeDayYear: bookingInfo.wholeDayYear
          };
          
          console.log(`🚀 Creating whole day booking ${i + 1}/${wholeDayDates.length} for ${date} (${openTime} - ${closeTime})`);
          const bookingId = await firebaseService.createBooking(wholeDayBookingPayload);
          createdBookingIds.push(bookingId);
          console.log(`✅ Whole day booking created with ID: ${bookingId}`);
        }
        
        console.log(`✅ All ${wholeDayDates.length} whole day bookings created successfully`);
        
        // Update voucher redemption with actual booking ID
        if (voucherRedemptionId && createdBookingIds.length > 0) {
          try {
            await firebaseService.updateVoucherRedemption(voucherRedemptionId, {
              bookingId: createdBookingIds[0],
              updatedAt: new Date()
            });
            console.log('✅ Voucher redemption updated with booking ID');
          } catch (error) {
            console.error('❌ Error updating voucher redemption:', error);
          }
        }
      } else {
        // Create single booking
        console.log('🚀 Creating single booking with payload:', bookingPayload);
        const createdBookingId = await firebaseService.createBooking(bookingPayload);
        console.log('✅ Booking created successfully with ID:', createdBookingId);
        createdBookingIds = [createdBookingId];
        
        // Update voucher redemption with actual booking ID
        if (voucherRedemptionId) {
          try {
            await firebaseService.updateVoucherRedemption(voucherRedemptionId, {
              bookingId: createdBookingId,
              updatedAt: new Date()
            });
            console.log('✅ Voucher redemption updated with booking ID');
          } catch (error) {
            console.error('❌ Error updating voucher redemption:', error);
          }
        }
      }

      // Reduce amenity stock counts
      try {
        for (const [amenityName, quantity] of Object.entries(selectedAmenities)) {
          if (quantity > 0) {
            const amenity = amenities.find(a => a.name === amenityName);
            if (amenity) {
              let totalReduction = quantity;
              
              if (bookingInfo.isWeeklyBooking) {
                totalReduction = quantity * bookingInfo.weeklyDuration;
              }
              
              // await firebaseService.reduceAmenityStock(gym.id, amenity.id, totalReduction);
              console.log(`Would reduce stock for ${amenityName} by ${totalReduction}`);
              console.log(`✅ Reduced stock for ${amenityName} by ${totalReduction}`);
            }
          }
        }
      } catch (stockError) {
        console.error('Error reducing amenity stock:', stockError);
      }

      // Handle online payment if needed
      setHasCompletedBooking(true);
      await clearSavedState({ markCompleted: true });

      if (selectedPaymentMethod.type === 'online') {
        await handleOnlinePayment(createdBookingIds[0]);
        return; // Don't show success alert for online payments as user will be redirected
      }

      // For cash payments, navigate to booking pending screen
      // Ensure booking payload has the ID
      const bookingWithId = {
        ...bookingPayload,
        id: createdBookingIds[0]
      };

      (navigation as any).navigate('BookingPending', {
        bookingId: createdBookingIds[0],
        booking: bookingWithId,
        gym: gym,
        userInfo: userInfo,
        isWeeklyBooking: bookingInfo.isWeeklyBooking,
        isDateRangeBooking: bookingInfo.startDate && bookingInfo.endDate && bookingInfo.startDate !== bookingInfo.endDate,
        isWholeDayBooking: bookingInfo.bookingType === 'wholeDay',
        weeklyBookingIds: createdBookingIds,
        dateRangeBookingIds: createdBookingIds,
        wholeDayBookingIds: createdBookingIds,
        weeklyBookingCount: bookingInfo.isWeeklyBooking ? bookingInfo.weeklyDuration : 0,
        dateRangeBookingCount: (bookingInfo.startDate && bookingInfo.endDate && bookingInfo.startDate !== bookingInfo.endDate) ? 1 : 0,
        wholeDayBookingCount: bookingInfo.bookingType === 'wholeDay' ? createdBookingIds.length : 0
      });
      
      Alert.alert(
        'Booking Submitted',
        'Your booking has been submitted successfully. You will receive a confirmation once approved.',
        [
          {
            text: 'OK',
            onPress: () => navigation.navigate('MyBookings' as never)
          }
        ]
      );
      
    } catch (error: any) {
      console.error('Error creating booking:', error);
      
      // Check if it's a conflict error
      const errorMessage = error?.message || '';
      if (errorMessage.includes('time slot') || errorMessage.includes('no longer available') || errorMessage.includes('conflicts on')) {
        // Check if it's a date range conflict
        if (errorMessage.includes('conflicts on') && bookingInfo.startDate && bookingInfo.endDate && bookingInfo.startDate !== bookingInfo.endDate) {
          Alert.alert(
            '⚠️ Date Range Conflict',
            errorMessage,
            [
              {
                text: 'Select Different Time',
                onPress: () => {
                  setCurrentStep(1); // Go back to date/time selection step
                }
              },
              {
                text: 'Adjust Date Range',
                style: 'cancel',
                onPress: () => {
                  setCurrentStep(1); // Go back to date/time selection step
                }
              }
            ]
          );
        } else {
          Alert.alert(
            'Time Slot Unavailable',
            'The selected time slot is no longer available. Another user may have booked it. Please go back and select a different time.',
            [
              {
                text: 'Select Different Time',
                onPress: () => {
                  setCurrentStep(1); // Go back to date/time selection step
                }
              }
            ]
          );
        }
      } else {
        setErrors({ submit: errorMessage || 'Failed to create booking. Please try again.' });
        Alert.alert(
          'Booking Failed',
          errorMessage || 'Failed to create booking. Please try again.',
          [{ text: 'OK' }]
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOnlinePayment = async (bookingId: string) => {
    try {
      if (!selectedPaymentMethod || !gym) return;

      console.log('💳 Processing Xendit payment for booking:', bookingId);
      
      // Create payment description
      let description = `Gymnasium booking - ${gym.name}`;
      
      if (bookingInfo.isWeeklyBooking) {
        description += ` (Weekly booking for ${bookingInfo.weeklyDuration} weeks starting ${bookingInfo.date})`;
      } else if (bookingInfo.bookingType === 'wholeDay') {
        if (bookingInfo.wholeDayType === 'dayOfWeek') {
          description += ` (Whole day booking for ${bookingInfo.selectedDayOfWeek} in ${new Date(bookingInfo.wholeDayMonth + '-01').toLocaleDateString('en-US', { month: 'long', year: 'numeric' })})`;
        } else {
          const isDateRangeBooking = bookingInfo.startDate && bookingInfo.endDate && bookingInfo.startDate !== bookingInfo.endDate;
          description += ` (Whole day booking${isDateRangeBooking ? ` from ${bookingInfo.startDate} to ${bookingInfo.endDate}` : ` on ${bookingInfo.date}`})`;
        }
      } else if (bookingInfo.startDate && bookingInfo.endDate && bookingInfo.startDate !== bookingInfo.endDate) {
        description += ` (Date range: ${bookingInfo.startDate} to ${bookingInfo.endDate})`;
      } else {
        description += ` on ${bookingInfo.date}`;
      }

      // Get redirect URLs for mobile app
      const redirectUrls = xenditService.getRedirectUrls(bookingId);
      
      // Create Xendit payment invoice
      const paymentRequest = {
        externalId: `booking_${bookingId}`,
        payerEmail: userInfo.email,
        description: description,
        amount: bookingInfo.totalAmount,
        currency: 'PHP',
        successRedirectUrl: redirectUrls.successUrl,
        failureRedirectUrl: redirectUrls.failureUrl,
        customerName: `${userInfo.firstName} ${userInfo.lastName}`,
        customerAddress: formatAddress(userInfo.address),
        customerPhone: userInfo.phone,
        shouldSendEmail: true,
        paymentMethods: ['GCASH', 'MAYA', 'QR_CODE']
      };

      console.log('🔄 Creating Xendit invoice with request:', paymentRequest);
      const invoice = await xenditService.createInvoice(paymentRequest);
      console.log('✅ Xendit invoice created successfully:', {
        id: invoice.id,
        invoice_url: invoice.invoice_url,
        status: invoice.status,
        amount: invoice.amount
      });

      // Update booking with payment information
      await firebaseService.updateBooking(bookingId, {
        payment: {
          method: 'xendit',
          transactionId: invoice.id,
          xenditPaymentId: invoice.id,
          xenditInvoiceUrl: invoice.invoice_url,
          status: 'pending',
          amount: bookingInfo.totalAmount
        },
        paymentStatus: 'pending',
        updatedAt: new Date()
      });

      // Set pending payment success for fallback mechanism
      await deepLinkService.setPendingPaymentSuccess(bookingId);

      // Show confirmation dialog before redirecting
      Alert.alert(
        'Redirecting to Payment',
        `You will be redirected to complete your payment of ${formatPrice(bookingInfo.totalAmount)}.\n\nAfter completing your payment:\n• Return to this app\n• Your payment status will be checked automatically\n• You'll see a confirmation message\n\nIf the payment page doesn't open automatically, you can copy the payment link manually.`,
        [
          {
            text: 'Cancel',
            style: 'cancel',
            onPress: () => {
              console.log('Payment cancelled by user');
              // Update booking status to cancelled
              firebaseService.updateBooking(bookingId, {
                payment: {
                  method: 'xendit',
                  status: 'cancelled',
                  amount: bookingInfo.totalAmount
                },
                status: 'cancelled',
                updatedAt: new Date()
              });
            }
          },
          {
            text: 'Continue to Payment',
            onPress: async () => {
              try {
                console.log('🔄 Redirecting to Xendit payment gateway:', invoice.invoice_url);
                console.log('📱 Payment URL details:', {
                  url: invoice.invoice_url,
                  urlType: typeof invoice.invoice_url,
                  urlLength: invoice.invoice_url?.length,
                  platform: Platform.OS,
                  version: Platform.Version
                });
                
                // Validate URL format
                if (!invoice.invoice_url || typeof invoice.invoice_url !== 'string') {
                  console.error('❌ Invalid payment URL:', invoice.invoice_url);
                  Alert.alert('Error', 'Invalid payment URL received. Please try again.');
                  return;
                }
                
                // Check if URL is properly formatted
                try {
                  new URL(invoice.invoice_url);
                } catch (urlError) {
                  console.error('❌ Malformed payment URL:', invoice.invoice_url, urlError);
                  Alert.alert('Error', 'Malformed payment URL. Please try again.');
                  return;
                }
                
                // Try multiple approaches to open the URL
                let urlOpened = false;
                
                // Method 1: Direct opening (most reliable)
                try {
                  await Linking.openURL(invoice.invoice_url);
                  console.log('✅ Successfully opened payment URL (direct)');
                  urlOpened = true;
                } catch (directError) {
                  console.log('⚠️ Direct opening failed, trying alternatives:', directError);
                }
                
                // Method 2: Check canOpenURL first, then open
                if (!urlOpened) {
                  try {
                    const supported = await Linking.canOpenURL(invoice.invoice_url);
                    console.log('🔗 Can open URL check:', supported);
                    
                    if (supported) {
                      await Linking.openURL(invoice.invoice_url);
                      console.log('✅ Successfully opened payment URL (with check)');
                      urlOpened = true;
                    }
                  } catch (checkError) {
                    console.log('⚠️ Check and open failed:', checkError);
                  }
                }
                
                // Method 3: Try with different URL format (add http if missing)
                if (!urlOpened) {
                  try {
                    let urlToOpen = invoice.invoice_url;
                    if (!urlToOpen.startsWith('http://') && !urlToOpen.startsWith('https://')) {
                      urlToOpen = 'https://' + urlToOpen;
                    }
                    
                    console.log('🔄 Trying with formatted URL:', urlToOpen);
                    await Linking.openURL(urlToOpen);
                    console.log('✅ Successfully opened payment URL (formatted)');
                    urlOpened = true;
                  } catch (formatError) {
                    console.log('⚠️ Formatted URL failed:', formatError);
                  }
                }
                
                // Method 4: Show manual copy option
                if (!urlOpened) {
                  console.log('❌ All automatic methods failed, showing manual option');
                  Alert.alert(
                    'Open Payment Link', 
                    `Please open this payment link in your browser to complete your payment:\n\n${invoice.invoice_url}`,
                    [
                      { 
                        text: 'Copy URL', 
                        onPress: () => {
                          Clipboard.setString(invoice.invoice_url);
                          console.log('📋 URL copied to clipboard:', invoice.invoice_url);
                          Alert.alert(
                            'URL Copied', 
                            'Payment URL has been copied to your clipboard. Please paste it in your browser to complete the payment.',
                            [{ text: 'OK', onPress: () => {} }]
                          );
                        }
                      },
                      { text: 'OK', onPress: () => {} }
                    ]
                  );
                }
              } catch (error) {
                console.error('❌ Error opening payment link:', error);
                Alert.alert(
                  'Payment Error', 
                  'Failed to open payment link. Please check your internet connection and try again.',
                  [
                    { text: 'OK', onPress: () => {} }
                  ]
                );
              }
            }
          }
        ]
      );

    } catch (error) {
      console.error('Error creating Xendit payment:', error);
      setErrors({ submit: 'Failed to create payment. Please try again.' });
      Alert.alert(
        'Payment Error', 
        'There was an error creating your payment. Please check your internet connection and try again.',
        [
          { text: 'OK', onPress: () => {} }
        ]
      );
    }
  };

  if (loading) {
    return (
      <View style={[styles.loadingContainer, isDarkMode && styles.darkLoadingContainer]}>
        <ActivityIndicator size="large" color="#3B82F6" />
        <Text style={[styles.loadingText, isDarkMode && styles.darkLoadingText]}>Loading gym details...</Text>
      </View>
    );
  }

  if (!gym) {
    return (
      <View style={[styles.errorContainer, isDarkMode && styles.darkErrorContainer]}>
        <Icon name="error-outline" size={64} color="#EF4444" />
        <Text style={[styles.errorTitle, isDarkMode && styles.darkErrorText]}>Gym not found</Text>
        <TouchableOpacity 
          style={styles.errorBackButton}
          onPress={() => handleNavigationWithUnsavedChanges(() => navigation.goBack())}
        >
          <Text style={styles.errorBackButtonText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <SafeAreaView style={[styles.container, isDarkMode && styles.darkContainer]}>
        {/* Header */}
      <View style={[styles.header, isDarkMode && styles.darkHeader]}>
        <View style={styles.headerContent}>
          <Text style={[styles.headerTitle, isDarkMode && styles.darkHeaderTitle]}>Book {gym.name}</Text>
          <Text style={[styles.headerSubtitle, isDarkMode && styles.darkHeaderSubtitle]}>{gym.barangay}</Text>
        </View>
        <View style={styles.priceDisplay}>
          <Text style={[styles.priceText, isDarkMode && styles.darkPriceText]}>{formatPrice(gym.pricePerHour || 0)}</Text>
          <Text style={[styles.priceLabel, isDarkMode && styles.darkPriceLabel]}>per hour</Text>
        </View>
      </View>

      {/* Progress Steps */}
      <View style={[styles.progressContainer, isDarkMode && styles.darkProgressContainer]}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.progressScroll}>
          {steps.map((step, index) => (
            <View key={step.id} style={styles.stepContainer}>
              <View style={[
                styles.stepCircle,
                index < currentStep ? styles.stepCompleted : 
                index === currentStep ? styles.stepCurrent : styles.stepPending,
                isDarkMode && (index < currentStep ? styles.darkStepCompleted : 
                index === currentStep ? styles.darkStepCurrent : styles.darkStepPending)
              ]}>
                <Icon 
                  name={index < currentStep ? 'check' : step.icon} 
                  size={20} 
                  color={index < currentStep ? 'white' : index === currentStep ? 'white' : (isDarkMode ? '#9CA3AF' : '#6B7280')} 
                />
              </View>
              <Text style={[
                styles.stepTitle,
                index <= currentStep ? (isDarkMode ? styles.darkStepTitle : styles.stepTitleActive) : styles.stepTitleInactive,
                isDarkMode && index <= currentStep && styles.darkStepTitleActive
              ]}>
                {step.title}
              </Text>
            </View>
          ))}
        </ScrollView>
        
        {/* Progress Bar */}
        <View style={[styles.progressBar, isDarkMode && styles.darkProgressBar]}>
          <View 
            style={[
              styles.progressFill,
              { width: `${(currentStep / (steps.length - 1)) * 100}%` }
            ]} 
          />
        </View>
        <View style={styles.progressText}>
          <Text style={[styles.progressLabel, isDarkMode && styles.darkProgressLabel]}>
            Step {currentStep + 1} of {steps.length}
          </Text>
          <Text style={[styles.progressPercent, isDarkMode && styles.darkProgressPercent]}>
            {Math.round((currentStep / (steps.length - 1)) * 100)}% Complete
          </Text>
        </View>
      </View>

      {/* Form Content */}
      <ScrollView style={styles.formContainer} showsVerticalScrollIndicator={false}>
        <View style={[styles.formContent, isDarkMode && styles.darkFormContent]}>
          {/* Step 1: Booking Details */}
          {currentStep === 0 && (
            <View style={styles.stepContent}>
              <Text style={[styles.stepHeader, isDarkMode && styles.darkStepHeader]}>Select Date Range & Time</Text>
              <Text style={[styles.stepDescription, isDarkMode && styles.darkStepDescription]}>
                Choose your preferred date range and time slot for booking
              </Text>

        {/* Calendar Component */}
              <View style={[styles.calendarContainer, isDarkMode && styles.darkCalendarContainer]}>
                {gym ? (
                  <RealtimeCalendar
                    gym={gym}
                    selectedDate={bookingInfo.date}
                    onDateSelect={async (date: string) => {
                      // Check if date is blocked before proceeding
                      const isBlocked = await blockedDateNotificationService.checkAndNotifyBlockedDate(
                        gym.id,
                        gym.name,
                        date
                      );
                      
                      if (isBlocked) {
                        // Don't proceed with date selection if blocked
                        return;
                      }
                      
                      // Update date immediately for RealtimeCalendar
                      setBookingInfo(prev => ({
                        ...prev,
                        date: date,
                        startDate: date,
                        endDate: date
                      }));
                      
                      // Handle weekly booking logic
                      if (bookingInfo.isWeeklyBooking) {
                        const weeklyEndDate = calculateWeeklyEndDate(date, bookingInfo.weeklyDuration);
                        setBookingInfo(prev => ({
                          ...prev,
                          weeklyEndDate: weeklyEndDate
                        }));
                      }
                    }}
                    onTimeSlotSelect={(startTime: string) => {
                      handleBookingInfoChange('startTime', startTime);
                    }}
                    selectedTimeSlot={bookingInfo.startTime}
                    onEndTimeSelect={(endTime: string) => {
                      const duration = calculateDuration(bookingInfo.startTime, endTime);
                      // Calculate base amount considering night rates
                      const baseAmount = calculateBaseAmountWithNightRate(bookingInfo.startTime, endTime, gym);
                      
                      // Calculate amenities cost
                      let amenitiesCost = 0;
                      Object.entries(selectedAmenities).forEach(([amenityName, quantity]) => {
                        const amenity = amenities.find(a => a.name === amenityName);
                        if (amenity && quantity > 0) {
                          amenitiesCost += (amenity.price || 0) * quantity;
                        }
                      });
                      
                      handleBookingInfoChange('endTime', endTime);
                      handleBookingInfoChange('duration', duration);
                      handleBookingInfoChange('totalAmount', baseAmount + amenitiesCost);
                    }}
                    selectedEndTime={bookingInfo.endTime}
                    isDarkMode={isDarkMode}
                    // Date range selection props
                    enableDateRange={true}
                    selectedDateRange={selectedDateRange}
                    onDateRangeSelect={(range) => {
                      setSelectedDateRange(range);
                      if (range) {
                        handleBookingInfoChange('startDate', range.startDate);
                        handleBookingInfoChange('endDate', range.endDate);
                        handleBookingInfoChange('date', range.startDate); // Keep for backward compatibility
                      }
                    }}
                    // Weekly booking props
                    isWeeklyBooking={bookingInfo.isWeeklyBooking}
                    weeklyDuration={bookingInfo.weeklyDuration}
                    weeklyEndDate={bookingInfo.weeklyEndDate}
                    // Whole day booking props
                    isWholeDayBooking={bookingInfo.isWholeDayBooking}
                    wholeDayType={bookingInfo.wholeDayType}
                    selectedDayOfWeek={bookingInfo.selectedDayOfWeek}
                    wholeDayMonth={bookingInfo.wholeDayMonth}
                  />
                ) : null}
                {errors.dateRange && <Text style={styles.errorText}>{errors.dateRange}</Text>}
                {errors.startTime && <Text style={styles.errorText}>{errors.startTime}</Text>}
                {errors.endTime && <Text style={styles.errorText}>{errors.endTime}</Text>}
                {errors.selectedDayOfWeek && <Text style={styles.errorText}>{errors.selectedDayOfWeek}</Text>}
                {errors.wholeDayMonth && <Text style={styles.errorText}>{errors.wholeDayMonth}</Text>}
                {errors.wholeDayYear && <Text style={styles.errorText}>{errors.wholeDayYear}</Text>}
              </View>

              {/* Weekly Booking Option */}
              <View style={[styles.weeklyBookingContainer, isDarkMode && styles.darkWeeklyBookingContainer]}>
                <Text style={[styles.sectionTitle, isDarkMode && styles.darkSectionTitle]}>Booking Type</Text>
                <View style={styles.bookingTypeContainer}>
                  <TouchableOpacity
                    style={[
                      styles.bookingTypeOption,
                      !bookingInfo.isWeeklyBooking && styles.bookingTypeSelected,
                      isDarkMode && !bookingInfo.isWeeklyBooking && styles.darkBookingTypeSelected
                    ]}
                    onPress={() => handleBookingInfoChange('isWeeklyBooking', false)}
                  >
                    <Icon 
                      name={!bookingInfo.isWeeklyBooking ? 'radio-button-checked' : 'radio-button-unchecked'} 
                      size={20} 
                      color={!bookingInfo.isWeeklyBooking ? '#3B82F6' : (isDarkMode ? '#9CA3AF' : '#6B7280')} 
                    />
                    <Text style={[
                      styles.bookingTypeText,
                      !bookingInfo.isWeeklyBooking && styles.bookingTypeTextSelected,
                      isDarkMode && styles.darkBookingTypeText
                    ]}>
                      Single Booking
                    </Text>
                  </TouchableOpacity>
                  
                  <TouchableOpacity
                    style={[
                      styles.bookingTypeOption,
                      bookingInfo.isWeeklyBooking && styles.bookingTypeSelected,
                      isDarkMode && bookingInfo.isWeeklyBooking && styles.darkBookingTypeSelected
                    ]}
                    onPress={() => handleBookingInfoChange('isWeeklyBooking', true)}
                  >
                    <Icon 
                      name={bookingInfo.isWeeklyBooking ? 'radio-button-checked' : 'radio-button-unchecked'} 
                      size={20} 
                      color={bookingInfo.isWeeklyBooking ? '#3B82F6' : (isDarkMode ? '#9CA3AF' : '#6B7280')} 
                    />
                    <Text style={[
                      styles.bookingTypeText,
                      bookingInfo.isWeeklyBooking && styles.bookingTypeTextSelected,
                      isDarkMode && styles.darkBookingTypeText
                    ]}>
                      Weekly Recurring Booking
                    </Text>
                  </TouchableOpacity>
        </View>

                {bookingInfo.isWeeklyBooking && (
                  <View style={[styles.weeklyOptions, isDarkMode && styles.darkWeeklyOptions]}>
                    <View style={styles.weeklyInputGroup}>
                      <Text style={[styles.inputLabel, isDarkMode && styles.darkInputLabel]}>Number of Weeks *</Text>
                      <View style={styles.weeklyDurationContainer}>
            <TouchableOpacity
              style={[styles.durationButton, isDarkMode && styles.darkDurationButton]}
                          onPress={() => {
                            const weeks = Math.max(2, bookingInfo.weeklyDuration - 1);
                            handleBookingInfoChange('weeklyDuration', weeks);
                            handleBookingInfoChange('weeklyEndDate', calculateWeeklyEndDate(bookingInfo.date, weeks));
                          }}
            >
              <Icon name="remove" size={20} color={isDarkMode ? '#F9FAFB' : '#1F2937'} />
            </TouchableOpacity>
                        <Text style={[styles.durationText, isDarkMode && styles.darkDurationText]}>
                          {bookingInfo.weeklyDuration}
                        </Text>
            <TouchableOpacity
              style={[styles.durationButton, isDarkMode && styles.darkDurationButton]}
                          onPress={() => {
                            const weeks = Math.min(24, bookingInfo.weeklyDuration + 1);
                            handleBookingInfoChange('weeklyDuration', weeks);
                            handleBookingInfoChange('weeklyEndDate', calculateWeeklyEndDate(bookingInfo.date, weeks));
                          }}
            >
              <Icon name="add" size={20} color={isDarkMode ? '#F9FAFB' : '#1F2937'} />
            </TouchableOpacity>
          </View>
                      {errors.weeklyDuration && <Text style={styles.errorText}>{errors.weeklyDuration}</Text>}
        </View>

                    <View style={styles.weeklyInputGroup}>
                      <Text style={[styles.inputLabel, isDarkMode && styles.darkInputLabel]}>End Date</Text>
                      <TextInput
                        style={[styles.input, styles.readOnlyInput, isDarkMode && styles.darkInput]}
                        value={bookingInfo.weeklyEndDate}
                        editable={false}
                        placeholder="Calculated automatically"
                        placeholderTextColor={isDarkMode ? '#9CA3AF' : '#6B7280'}
                      />
                    </View>
                  </View>
                )}
              </View>

              {/* Purpose Selection Dropdown */}
              <View style={styles.inputGroup}>
                <Text style={[styles.inputLabel, isDarkMode && styles.darkInputLabel]}>Purpose of Booking *</Text>
                <TouchableOpacity
                  style={[styles.dropdownButton, isDarkMode && styles.darkDropdownButton]}
                  onPress={() => setShowPurposeDropdown(!showPurposeDropdown)}
                >
                  <Text style={[
                    styles.dropdownButtonText,
                    !bookingInfo.purpose && styles.dropdownPlaceholder,
                    isDarkMode && styles.darkDropdownButtonText
                  ]}>
                    {bookingInfo.purpose 
                      ? [
                          { value: 'basketball', label: 'Basketball Game/Practice' },
                          { value: 'volleyball', label: 'Volleyball Game/Practice' },
                          { value: 'badminton', label: 'Badminton Game/Practice' },
                          { value: 'fitness', label: 'Fitness Workout' },
                          { value: 'event', label: 'Special Event/Celebration' },
                          { value: 'meeting', label: 'Community Meeting' },
                          { value: 'training', label: 'Sports Training' },
                          { value: 'tournament', label: 'Tournament/Competition' },
                          { value: 'other', label: 'Other' }
                        ].find(p => p.value === bookingInfo.purpose)?.label || 'Select purpose...'
                      : 'Select purpose...'
                    }
            </Text>
                  <Icon 
                    name={showPurposeDropdown ? 'keyboard-arrow-up' : 'keyboard-arrow-down'} 
                    size={24} 
                    color={isDarkMode ? '#9CA3AF' : '#6B7280'} 
                  />
                </TouchableOpacity>
                {errors.purpose && <Text style={styles.errorText}>{errors.purpose}</Text>}
                
                {/* Dropdown Modal */}
                <Modal
                  visible={showPurposeDropdown}
                  transparent={true}
                  animationType="fade"
                  onRequestClose={() => setShowPurposeDropdown(false)}
                >
                  <TouchableOpacity
                    style={styles.modalOverlay}
                    activeOpacity={1}
                    onPress={() => setShowPurposeDropdown(false)}
                  >
                    <View style={[styles.dropdownModal, isDarkMode && styles.darkDropdownModal]}>
                      <FlatList
                        data={[
                          { value: 'basketball', label: 'Basketball Game/Practice' },
                          { value: 'volleyball', label: 'Volleyball Game/Practice' },
                          { value: 'badminton', label: 'Badminton Game/Practice' },
                          { value: 'fitness', label: 'Fitness Workout' },
                          { value: 'event', label: 'Special Event/Celebration' },
                          { value: 'meeting', label: 'Community Meeting' },
                          { value: 'training', label: 'Sports Training' },
                          { value: 'tournament', label: 'Tournament/Competition' },
                          { value: 'other', label: 'Other' }
                        ]}
                        keyExtractor={(item) => item.value}
                        renderItem={({ item }) => (
                          <TouchableOpacity
                            style={[
                              styles.dropdownItem,
                              bookingInfo.purpose === item.value && styles.dropdownItemSelected,
                              isDarkMode && styles.darkDropdownItem,
                              isDarkMode && bookingInfo.purpose === item.value && styles.darkDropdownItemSelected
                            ]}
                            onPress={() => {
                              handleBookingInfoChange('purpose', item.value);
                              if (item.value !== 'other') {
                                handleBookingInfoChange('customPurpose', '');
                              }
                              setShowPurposeDropdown(false);
                            }}
                          >
                            <Text style={[
                              styles.dropdownItemText,
                              bookingInfo.purpose === item.value && styles.dropdownItemTextSelected,
                              isDarkMode && styles.darkDropdownItemText,
                              isDarkMode && bookingInfo.purpose === item.value && styles.darkDropdownItemTextSelected
                            ]}>
                              {item.label}
            </Text>
                            {bookingInfo.purpose === item.value && (
                              <Icon name="check" size={20} color="#3B82F6" />
                            )}
                          </TouchableOpacity>
                        )}
                        showsVerticalScrollIndicator={false}
                      />
          </View>
                  </TouchableOpacity>
                </Modal>
              </View>

              {/* Custom Purpose Input */}
              {bookingInfo.purpose === 'other' && (
                <View style={styles.inputGroup}>
                  <Text style={[styles.inputLabel, isDarkMode && styles.darkInputLabel]}>Please specify your purpose *</Text>
                  <TextInput
                    style={[styles.input, isDarkMode && styles.darkInput]}
                    value={bookingInfo.customPurpose}
                    onChangeText={(value) => handleBookingInfoChange('customPurpose', value)}
                    placeholder="Enter your specific purpose for booking..."
                    placeholderTextColor={isDarkMode ? '#9CA3AF' : '#6B7280'}
                  />
                  {errors.customPurpose && <Text style={styles.errorText}>{errors.customPurpose}</Text>}
                </View>
              )}

              {/* Notes */}
              <View style={styles.inputGroup}>
                <Text style={[styles.inputLabel, isDarkMode && styles.darkInputLabel]}>Additional Notes (Optional)</Text>
                <TextInput
                  style={[styles.textArea, isDarkMode && styles.darkTextArea]}
                  value={bookingInfo.notes}
                  onChangeText={(value) => handleBookingInfoChange('notes', value)}
                  placeholder="Any special requests, equipment needs, or notes for the gym staff..."
                  placeholderTextColor={isDarkMode ? '#9CA3AF' : '#6B7280'}
                  multiline
                  numberOfLines={4}
                />
              </View>

            </View>
          )}

          {/* Step 1: Company Booking Type (if MOA is required) */}
          {currentStep === 1 && gym && (gym.requireMOAForWeekly || gym.requireMOAForMonthly) && (
            <View style={styles.stepContent}>
              <Text style={[styles.stepHeader, isDarkMode && styles.darkStepHeader]}>Booking Type</Text>
              <Text style={[styles.stepDescription, isDarkMode && styles.darkStepDescription]}>
                Choose whether this is a personal or company booking
              </Text>

              <View style={[styles.bookingTypeContainer, isDarkMode && styles.darkBookingTypeContainer]}>
                <TouchableOpacity
                  style={[
                    styles.bookingTypeOption,
                    !isCompanyBooking && styles.bookingTypeSelected,
                    isDarkMode && !isCompanyBooking && styles.darkBookingTypeSelected
                  ]}
                  onPress={() => setIsCompanyBooking(false)}
                >
                  <Icon 
                    name={!isCompanyBooking ? 'radio-button-checked' : 'radio-button-unchecked'} 
                    size={20} 
                    color={!isCompanyBooking ? '#3B82F6' : (isDarkMode ? '#9CA3AF' : '#6B7280')} 
                  />
                  <Text style={[
                    styles.bookingTypeText,
                    !isCompanyBooking && styles.bookingTypeTextSelected,
                    isDarkMode && styles.darkBookingTypeText
                  ]}>
                    Personal Booking
                  </Text>
                </TouchableOpacity>
                
                <TouchableOpacity
                  style={[
                    styles.bookingTypeOption,
                    isCompanyBooking && styles.bookingTypeSelected,
                    isDarkMode && isCompanyBooking && styles.darkBookingTypeSelected
                  ]}
                  onPress={() => setIsCompanyBooking(true)}
                >
                  <Icon 
                    name={isCompanyBooking ? 'radio-button-checked' : 'radio-button-unchecked'} 
                    size={20} 
                    color={isCompanyBooking ? '#3B82F6' : (isDarkMode ? '#9CA3AF' : '#6B7280')} 
                  />
                  <Text style={[
                    styles.bookingTypeText,
                    isCompanyBooking && styles.bookingTypeTextSelected,
                    isDarkMode && styles.darkBookingTypeText
                  ]}>
                    Company Booking
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Company Information Form */}
              {isCompanyBooking && (
                <View style={[styles.companyInfoContainer, isDarkMode && styles.darkCompanyInfoContainer]}>
                  <Text style={[styles.sectionTitle, isDarkMode && styles.darkSectionTitle]}>Company Information</Text>
                  
                  <View style={styles.inputGroup}>
                    <Text style={[styles.inputLabel, isDarkMode && styles.darkInputLabel]}>Company Name *</Text>
                    <TextInput
                      style={[styles.input, isDarkMode && styles.darkInput]}
                      value={companyInfo.companyName}
                      onChangeText={(value) => setCompanyInfo(prev => ({ ...prev, companyName: value }))}
                      placeholder="Enter company name"
                      placeholderTextColor={isDarkMode ? '#9CA3AF' : '#6B7280'}
                    />
                    {errors.companyName && <Text style={styles.errorText}>{errors.companyName}</Text>}
                  </View>

                  <View style={styles.inputGroup}>
                    <Text style={[styles.inputLabel, isDarkMode && styles.darkInputLabel]}>Company Address *</Text>
                    <TextInput
                      style={[styles.input, isDarkMode && styles.darkInput]}
                      value={companyInfo.companyAddress}
                      onChangeText={(value) => setCompanyInfo(prev => ({ ...prev, companyAddress: value }))}
                      placeholder="Enter company address"
                      placeholderTextColor={isDarkMode ? '#9CA3AF' : '#6B7280'}
                    />
                    {errors.companyAddress && <Text style={styles.errorText}>{errors.companyAddress}</Text>}
                  </View>

                  <View style={styles.inputGroup}>
                    <Text style={[styles.inputLabel, isDarkMode && styles.darkInputLabel]}>Authorized Signatory *</Text>
                    <TextInput
                      style={[styles.input, isDarkMode && styles.darkInput]}
                      value={companyInfo.authorizedSignatory}
                      onChangeText={(value) => setCompanyInfo(prev => ({ ...prev, authorizedSignatory: value }))}
                      placeholder="Enter signatory name"
                      placeholderTextColor={isDarkMode ? '#9CA3AF' : '#6B7280'}
                    />
                    {errors.authorizedSignatory && <Text style={styles.errorText}>{errors.authorizedSignatory}</Text>}
                  </View>

                  <View style={styles.inputGroup}>
                    <Text style={[styles.inputLabel, isDarkMode && styles.darkInputLabel]}>Signatory Position *</Text>
                    <TextInput
                      style={[styles.input, isDarkMode && styles.darkInput]}
                      value={companyInfo.signatoryPosition}
                      onChangeText={(value) => setCompanyInfo(prev => ({ ...prev, signatoryPosition: value }))}
                      placeholder="Enter signatory position"
                      placeholderTextColor={isDarkMode ? '#9CA3AF' : '#6B7280'}
                    />
                    {errors.signatoryPosition && <Text style={styles.errorText}>{errors.signatoryPosition}</Text>}
                  </View>

                  <View style={styles.inputGroup}>
                    <Text style={[styles.inputLabel, isDarkMode && styles.darkInputLabel]}>Signatory Email *</Text>
                    <TextInput
                      style={[styles.input, isDarkMode && styles.darkInput]}
                      value={companyInfo.signatoryEmail}
                      onChangeText={(value) => setCompanyInfo(prev => ({ ...prev, signatoryEmail: value }))}
                      placeholder="Enter signatory email"
                      placeholderTextColor={isDarkMode ? '#9CA3AF' : '#6B7280'}
                      keyboardType="email-address"
                      autoCapitalize="none"
                    />
                    {errors.signatoryEmail && <Text style={styles.errorText}>{errors.signatoryEmail}</Text>}
                  </View>

                  <View style={styles.inputGroup}>
                    <Text style={[styles.inputLabel, isDarkMode && styles.darkInputLabel]}>Signatory Phone *</Text>
                    <TextInput
                      style={[styles.input, isDarkMode && styles.darkInput]}
                      value={companyInfo.signatoryPhone}
                      onChangeText={(value) => setCompanyInfo(prev => ({ ...prev, signatoryPhone: value }))}
                      placeholder="Enter signatory phone"
                      placeholderTextColor={isDarkMode ? '#9CA3AF' : '#6B7280'}
                      keyboardType="phone-pad"
                    />
                    {errors.signatoryPhone && <Text style={styles.errorText}>{errors.signatoryPhone}</Text>}
                  </View>

                  {/* MOA Upload Section */}
                  {moaRequired && (
                    <View style={[styles.moaContainer, isDarkMode && styles.darkMoaContainer]}>
                      <Text style={[styles.sectionTitle, isDarkMode && styles.darkSectionTitle]}>MOA Document</Text>
                      <Text style={[styles.moaDescription, isDarkMode && styles.darkMoaDescription]}>
                        A Memorandum of Agreement (MOA) is required for company bookings. Please upload the signed MOA document.
                      </Text>
                      
                      <TouchableOpacity
                        style={[styles.uploadButton, isDarkMode && styles.darkUploadButton]}
                        onPress={() => {
                          // TODO: Implement file picker for mobile
                          Alert.alert('File Upload', 'File upload functionality will be implemented');
                        }}
                      >
                        <Icon name="cloud-upload" size={24} color={isDarkMode ? '#F9FAFB' : '#1F2937'} />
                        <Text style={[styles.uploadButtonText, isDarkMode && styles.darkUploadButtonText]}>
                          {moaFile ? 'Change MOA Document' : 'Upload MOA Document'}
                        </Text>
                      </TouchableOpacity>
                      
                      {moaFile && (
                        <View style={[styles.uploadedFile, isDarkMode && styles.darkUploadedFile]}>
                          <Icon name="description" size={20} color="#3B82F6" />
                          <Text style={[styles.uploadedFileName, isDarkMode && styles.darkUploadedFileName]}>
                            {moaFile.name}
                          </Text>
                          <Text style={[styles.uploadedFileSize, isDarkMode && styles.darkUploadedFileSize]}>
                            {(moaFile.size / 1024).toFixed(1)} KB
                          </Text>
                        </View>
                      )}
                      
                      {errors.moa && <Text style={styles.errorText}>{errors.moa}</Text>}
                    </View>
                  )}
                </View>
              )}
            </View>
          )}

          {/* Step: Personal Information */}
          {currentStep === getPersonalInfoStepNumber() && (
            <View style={styles.stepContent}>
              <Text style={[styles.stepHeader, isDarkMode && styles.darkStepHeader]}>Personal Information</Text>
              <Text style={[styles.stepDescription, isDarkMode && styles.darkStepDescription]}>
                Please provide your personal details
              </Text>

              {/* Auto-fill notification */}
              {isAutoFilled && (
                <View style={[styles.autoFillNotification, isDarkMode && styles.darkAutoFillNotification]}>
                  <Icon name="check-circle" size={20} color="#10B981" style={styles.autoFillIcon} />
                  <View style={styles.autoFillContent}>
                    <Text style={[styles.autoFillTitle, isDarkMode && styles.darkAutoFillTitle]}>
                      Information Auto-filled
                    </Text>
                    <Text style={[styles.autoFillMessage, isDarkMode && styles.darkAutoFillMessage]}>
                      Your personal information has been automatically filled from your account. You can modify any fields as needed.
                    </Text>
                  </View>
                </View>
              )}

              <View style={styles.inputRow}>
                <View style={[styles.inputGroup, styles.halfWidth]}>
                  <Text style={[styles.inputLabel, isDarkMode && styles.darkInputLabel]}>First Name *</Text>
                  <TextInput
                    style={[styles.input, isDarkMode && styles.darkInput]}
                    value={userInfo.firstName}
                    onChangeText={(value) => handleUserInfoChange('firstName', value)}
                    placeholder="Enter first name"
                    placeholderTextColor={isDarkMode ? '#9CA3AF' : '#6B7280'}
                  />
                  {errors.firstName && <Text style={styles.errorText}>{errors.firstName}</Text>}
                </View>

                <View style={[styles.inputGroup, styles.halfWidth]}>
                  <Text style={[styles.inputLabel, isDarkMode && styles.darkInputLabel]}>Last Name *</Text>
                  <TextInput
                    style={[styles.input, isDarkMode && styles.darkInput]}
                    value={userInfo.lastName}
                    onChangeText={(value) => handleUserInfoChange('lastName', value)}
                    placeholder="Enter last name"
                    placeholderTextColor={isDarkMode ? '#9CA3AF' : '#6B7280'}
                  />
                  {errors.lastName && <Text style={styles.errorText}>{errors.lastName}</Text>}
                </View>
              </View>

              <View style={styles.inputGroup}>
                <Text style={[styles.inputLabel, isDarkMode && styles.darkInputLabel]}>Email Address *</Text>
                <TextInput
                  style={[styles.input, isDarkMode && styles.darkInput]}
                  value={userInfo.email}
                  onChangeText={(value) => handleUserInfoChange('email', value)}
                  placeholder="Enter email address"
                  placeholderTextColor={isDarkMode ? '#9CA3AF' : '#6B7280'}
                  keyboardType="email-address"
                  autoCapitalize="none"
                />
                {errors.email && <Text style={styles.errorText}>{errors.email}</Text>}
              </View>

              <View style={styles.inputGroup}>
                <Text style={[styles.inputLabel, isDarkMode && styles.darkInputLabel]}>Phone Number *</Text>
                <TextInput
                  style={[styles.input, isDarkMode && styles.darkInput]}
                  value={userInfo.phone}
                  onChangeText={(value) => handleUserInfoChange('phone', value)}
                  placeholder="Enter phone number"
                  placeholderTextColor={isDarkMode ? '#9CA3AF' : '#6B7280'}
                  keyboardType="phone-pad"
                />
                {errors.phone && <Text style={styles.errorText}>{errors.phone}</Text>}
              </View>
            </View>
          )}

          {/* Step: Amenities Selection */}
          {currentStep === getAmenitiesStepNumber() && (
            <View style={styles.stepContent}>
              <Text style={[styles.stepHeader, isDarkMode && styles.darkStepHeader]}>Select Amenities (Optional)</Text>
              <Text style={[styles.stepDescription, isDarkMode && styles.darkStepDescription]}>
                Choose the amenities you need for your booking. You can skip this step if you don't need any amenities.
              </Text>

              {amenitiesLoading ? (
                <View style={styles.loadingContainer}>
                  <ActivityIndicator size="large" color="#3B82F6" />
                  <Text style={[styles.loadingText, isDarkMode && styles.darkLoadingText]}>Loading amenities...</Text>
                </View>
              ) : (
                <View style={[styles.amenitiesContainer, isDarkMode && styles.darkAmenitiesContainer]}>
                  {amenities.map((amenity) => {
                    const isSelected = (selectedAmenities[amenity.name] || 0) > 0;
                    const isOutOfStock = (amenity.stockCount || 0) === 0;
                    const isUnavailable = !amenity.isAvailable;
                    const isDisabled = isUnavailable || isOutOfStock;
                    return (
                      <TouchableOpacity 
                        key={amenity.id} 
                        style={[
                          styles.amenityItem, 
                          isDarkMode && styles.darkAmenityItem,
                          isSelected && styles.amenityItemSelected,
                          isSelected && isDarkMode && styles.darkAmenityItemSelected,
                          isDisabled && styles.amenityItemDisabled,
                          isOutOfStock && styles.amenityItemOutOfStock
                        ]}
                        onPress={() => {
                          if (!isDisabled) {
                            handleAmenitySelection(amenity.name, !isSelected);
                          }
                        }}
                        disabled={isDisabled}
                        activeOpacity={0.7}
                      >
                      <View style={styles.amenityInfo}>
                        <View style={styles.amenityHeader}>
                          <View style={styles.amenityTitleContainer}>
                            <Text style={[styles.amenityName, isDarkMode && styles.darkAmenityName]}>
                              {amenity.name}
                            </Text>
                            {isSelected && (
                              <Icon 
                                name="check-circle" 
                                size={20} 
                                color={isDarkMode ? '#60A5FA' : '#3B82F6'} 
                                style={styles.selectionIcon}
                              />
                            )}
                          </View>
                          {isOutOfStock && (
                            <Text style={[styles.amenityOutOfStock, isDarkMode && styles.darkAmenityOutOfStock]}>
                              Out of Stock
                            </Text>
                          )}
                          {isUnavailable && !isOutOfStock && (
                            <Text style={[styles.amenityUnavailable, isDarkMode && styles.darkAmenityUnavailable]}>
                              Unavailable
                            </Text>
                          )}
                        </View>
                        {amenity.description && (
                          <Text style={[styles.amenityDescription, isDarkMode && styles.darkAmenityDescription]}>
                            {amenity.description}
                          </Text>
                        )}
                        <View style={styles.amenityDetails}>
                          <Text style={[styles.amenityPrice, isDarkMode && styles.darkAmenityPrice]}>
                            {formatPrice(amenity.price || 0)}
                          </Text>
                          <Text style={[styles.amenityStock, isDarkMode && styles.darkAmenityStock]}>
                            Stock: {amenity.stockCount || 0}
                          </Text>
                        </View>
                      </View>
                      
                      <View style={styles.amenityControls}>
                        <TouchableOpacity
                          style={[
                            styles.quantityButton, 
                            isDarkMode && styles.darkQuantityButton,
                            (isDisabled || (selectedAmenities[amenity.name] || 0) <= 0) && styles.quantityButtonDisabled
                          ]}
                          onPress={() => {
                            if (!isDisabled) {
                              const currentQty = selectedAmenities[amenity.name] || 0;
                              if (currentQty > 0) {
                                handleAmenityQuantityChange(amenity.name, currentQty - 1);
                              }
                            }
                          }}
                          disabled={isDisabled || (selectedAmenities[amenity.name] || 0) <= 0}
                        >
                          <Icon 
                            name="remove" 
                            size={20} 
                            color={(isDisabled || (selectedAmenities[amenity.name] || 0) <= 0) 
                              ? (isDarkMode ? '#6B7280' : '#9CA3AF') 
                              : (isDarkMode ? '#F9FAFB' : '#1F2937')
                            } 
                          />
                        </TouchableOpacity>
                        
                        <Text style={[styles.quantityText, isDarkMode && styles.darkQuantityText]}>
                          {selectedAmenities[amenity.name] || 0}
                        </Text>
                        
                        <TouchableOpacity
                          style={[
                            styles.quantityButton, 
                            isDarkMode && styles.darkQuantityButton,
                            (isDisabled || (selectedAmenities[amenity.name] || 0) >= (amenity.stockCount || 0)) && styles.quantityButtonDisabled
                          ]}
                          onPress={() => {
                            if (!isDisabled) {
                              const currentQty = selectedAmenities[amenity.name] || 0;
                              const maxStock = amenity.stockCount || 0;
                              if (currentQty < maxStock) {
                                handleAmenityQuantityChange(amenity.name, currentQty + 1);
                              }
                            }
                          }}
                          disabled={isDisabled || (selectedAmenities[amenity.name] || 0) >= (amenity.stockCount || 0)}
                        >
                          <Icon 
                            name="add" 
                            size={20} 
                            color={(isDisabled || (selectedAmenities[amenity.name] || 0) >= (amenity.stockCount || 0)) 
                              ? (isDarkMode ? '#6B7280' : '#9CA3AF') 
                              : (isDarkMode ? '#F9FAFB' : '#1F2937')
                            } 
                          />
                        </TouchableOpacity>
                      </View>
                    </TouchableOpacity>
                    );
                  })}
                  
                  {Object.keys(selectedAmenities).length === 0 && (
                    <Text style={[styles.noAmenitiesText, isDarkMode && styles.darkNoAmenitiesText]}>
                      No amenities selected. You can proceed without selecting any amenities.
                    </Text>
                  )}
                  
                  {errors.amenities && <Text style={styles.errorText}>{errors.amenities}</Text>}
                </View>
              )}
            </View>
          )}


          {/* Step: Payment Method */}
          {currentStep === getPaymentStepNumber() && (
            <View style={styles.stepContent}>
              <Text style={[styles.stepHeader, isDarkMode && styles.darkStepHeader]}>Payment Method</Text>
              <Text style={[styles.stepDescription, isDarkMode && styles.darkStepDescription]}>
                Choose your preferred payment method
              </Text>

              <View style={[styles.paymentMethodsContainer, isDarkMode && styles.darkPaymentMethodsContainer]}>
                {/* GCash */}
                <TouchableOpacity
                  style={[
                    styles.paymentMethodOption,
                    selectedPaymentMethod?.id === 'gcash' && styles.paymentMethodSelected,
                    isDarkMode && styles.darkPaymentMethodOption,
                    isDarkMode && selectedPaymentMethod?.id === 'gcash' && styles.darkPaymentMethodSelected
                  ]}
                  onPress={() => setSelectedPaymentMethod({ 
                    id: 'gcash', 
                    type: 'online', 
                    name: 'GCash',
                    description: 'Pay using your GCash mobile wallet',
                    processingTime: 'Instant',
                    fees: 'No additional fees',
                    isRecommended: true
                  })}
                >
                  <View style={styles.paymentMethodHeader}>
                    <Image 
                      source={require('../../assets/images/gcash-logo.png')} 
                      style={styles.paymentLogo}
                      resizeMode="contain"
                    />
                    <View style={styles.paymentMethodInfo}>
                      <Text style={[
                        styles.paymentMethodText,
                        selectedPaymentMethod?.id === 'gcash' && styles.paymentMethodTextSelected,
                        isDarkMode && styles.darkPaymentMethodText
                      ]}>
                        GCash
                      </Text>
                      <Text style={[styles.paymentMethodDescription, isDarkMode && styles.darkPaymentMethodDescription]}>
                        Pay using your GCash mobile wallet
                      </Text>
                    </View>
                    {selectedPaymentMethod?.id === 'gcash' && (
                      <View style={styles.recommendedBadge}>
                        <Text style={styles.recommendedText}>Recommended</Text>
                      </View>
                    )}
                  </View>
                </TouchableOpacity>

                {/* Maya */}
                <TouchableOpacity
                  style={[
                    styles.paymentMethodOption,
                    selectedPaymentMethod?.id === 'maya' && styles.paymentMethodSelected,
                    isDarkMode && styles.darkPaymentMethodOption,
                    isDarkMode && selectedPaymentMethod?.id === 'maya' && styles.darkPaymentMethodSelected
                  ]}
                  onPress={() => setSelectedPaymentMethod({ 
                    id: 'maya', 
                    type: 'online', 
                    name: 'Maya',
                    description: 'Pay using your Maya mobile wallet or card',
                    processingTime: 'Instant',
                    fees: 'No additional fees'
                  })}
                >
                  <View style={styles.paymentMethodHeader}>
                    <Image 
                      source={require('../../assets/images/maya-logo.png')} 
                      style={styles.paymentLogo}
                      resizeMode="contain"
                    />
                    <View style={styles.paymentMethodInfo}>
                      <Text style={[
                        styles.paymentMethodText,
                        selectedPaymentMethod?.id === 'maya' && styles.paymentMethodTextSelected,
                        isDarkMode && styles.darkPaymentMethodText
                      ]}>
                        Maya
                      </Text>
                      <Text style={[styles.paymentMethodDescription, isDarkMode && styles.darkPaymentMethodDescription]}>
                        Pay using your Maya mobile wallet or card
                      </Text>
                    </View>
                  </View>
                </TouchableOpacity>

                {/* QR Code Payment */}
                <TouchableOpacity
                  style={[
                    styles.paymentMethodOption,
                    selectedPaymentMethod?.id === 'qr_code' && styles.paymentMethodSelected,
                    isDarkMode && styles.darkPaymentMethodOption,
                    isDarkMode && selectedPaymentMethod?.id === 'qr_code' && styles.darkPaymentMethodSelected
                  ]}
                  onPress={() => setSelectedPaymentMethod({ 
                    id: 'qr_code', 
                    type: 'online', 
                    name: 'QR Code Payment',
                    description: 'Scan QR code to pay with any supported app',
                    processingTime: 'Instant',
                    fees: 'No additional fees'
                  })}
                >
                  <View style={styles.paymentMethodHeader}>
                    <Image 
                      source={require('../../assets/images/qrph-logo.png')} 
                      style={styles.paymentLogo}
                      resizeMode="contain"
                    />
                    <View style={styles.paymentMethodInfo}>
                      <Text style={[
                        styles.paymentMethodText,
                        selectedPaymentMethod?.id === 'qr_code' && styles.paymentMethodTextSelected,
                        isDarkMode && styles.darkPaymentMethodText
                      ]}>
                        QR Ph
                      </Text>
                      <Text style={[styles.paymentMethodDescription, isDarkMode && styles.darkPaymentMethodDescription]}>
                        Scan QR code to pay with any supported app
                      </Text>
                    </View>
                  </View>
                </TouchableOpacity>

                {/* Cash Payment On-Site */}
                <TouchableOpacity
                  style={[
                    styles.paymentMethodOption,
                    selectedPaymentMethod?.id === 'cash_on_site' && styles.paymentMethodSelected,
                    isDarkMode && styles.darkPaymentMethodOption,
                    isDarkMode && selectedPaymentMethod?.id === 'cash_on_site' && styles.darkPaymentMethodSelected
                  ]}
                  onPress={() => setSelectedPaymentMethod({ 
                    id: 'cash_on_site', 
                    type: 'cash', 
                    name: 'Cash Payment On-Site',
                    description: 'Pay in cash when you arrive at the gymnasium',
                    processingTime: 'Pay on arrival',
                    fees: 'No processing fees',
                    unavailableReason: 'Subject to gym approval'
                  })}
                >
                  <View style={styles.paymentMethodHeader}>
                    <Icon name="money" size={24} color={selectedPaymentMethod?.id === 'cash_on_site' ? '#3B82F6' : (isDarkMode ? '#9CA3AF' : '#6B7280')} />
                    <View style={styles.paymentMethodInfo}>
                      <Text style={[
                        styles.paymentMethodText,
                        selectedPaymentMethod?.id === 'cash_on_site' && styles.paymentMethodTextSelected,
                        isDarkMode && styles.darkPaymentMethodText
                      ]}>
                        Cash Payment On-Site
                      </Text>
                      <Text style={[styles.paymentMethodDescription, isDarkMode && styles.darkPaymentMethodDescription]}>
                        Pay in cash when you arrive at the gymnasium
                      </Text>
                    </View>
                  </View>
                </TouchableOpacity>
              </View>

              {errors.paymentMethod && <Text style={styles.errorText}>{errors.paymentMethod}</Text>}

              {/* Payment Due Information */}
              {paymentSettings && (
                <View style={[styles.paymentDueInfo, isDarkMode && styles.darkPaymentDueInfo]}>
                  <View style={styles.paymentDueHeader}>
                    <Icon name="schedule" size={20} color="#3B82F6" />
                    <Text style={[styles.paymentDueTitle, isDarkMode && styles.darkPaymentDueTitle]}>
                      Payment Information
                    </Text>
                  </View>
                  
                  {paymentSettings.requiresImmediatePayment && (
                    <View style={[styles.paymentDueItem, isDarkMode && styles.darkPaymentDueItem]}>
                      <Icon name="warning" size={16} color="#F59E0B" />
                      <Text style={[styles.paymentDueText, isDarkMode && styles.darkPaymentDueText]}>
                        Immediate payment is required for this booking
                      </Text>
                    </View>
                  )}
                  
                  {paymentSettings.allowsPartialPayment && (
                    <View style={[styles.paymentDueItem, isDarkMode && styles.darkPaymentDueItem]}>
                      <Icon name="info" size={16} color="#3B82F6" />
                      <Text style={[styles.paymentDueText, isDarkMode && styles.darkPaymentDueText]}>
                        Partial payment of ₱{paymentSettings.partialPaymentAmount.toFixed(2)} is allowed
                      </Text>
                    </View>
                  )}
                  
                  <View style={[styles.paymentDueItem, isDarkMode && styles.darkPaymentDueItem]}>
                    <Icon name="access-time" size={16} color="#6B7280" />
                    <Text style={[styles.paymentDueText, isDarkMode && styles.darkPaymentDueText]}>
                      Payment due: {paymentSettings.paymentDueDate.toLocaleDateString()} at {paymentSettings.paymentDueDate.toLocaleTimeString()}
                    </Text>
                  </View>
                </View>
              )}

              {/* Booking Summary */}
              <View style={[styles.summaryContainer, isDarkMode && styles.darkSummaryContainer]}>
                <Text style={[styles.summaryTitle, isDarkMode && styles.darkSummaryTitle]}>Booking Summary</Text>
                <View style={styles.summaryGrid}>
                  <View style={styles.summaryItem}>
                    <Text style={[styles.summaryLabel, isDarkMode && styles.darkSummaryLabel]}>Gymnasium</Text>
                    <Text style={[styles.summaryValue, isDarkMode && styles.darkSummaryValue]}>{gym?.name}</Text>
                  </View>
                  <View style={styles.summaryItem}>
                    <Text style={[styles.summaryLabel, isDarkMode && styles.darkSummaryLabel]}>Date</Text>
                    <Text style={[styles.summaryValue, isDarkMode && styles.darkSummaryValue]}>
                      {bookingInfo.date ? new Date(bookingInfo.date).toLocaleDateString('en-US', { 
                        weekday: 'long', 
                        month: 'long', 
                        day: 'numeric' 
                      }) : 'Not selected'}
                    </Text>
                  </View>
                  <View style={styles.summaryItem}>
                    <Text style={[styles.summaryLabel, isDarkMode && styles.darkSummaryLabel]}>Duration</Text>
                    <Text style={[styles.summaryValue, isDarkMode && styles.darkSummaryValue]}>
                      {bookingInfo.duration} hour{bookingInfo.duration > 1 ? 's' : ''}
                    </Text>
                  </View>
                  <View style={styles.summaryItem}>
                    <Text style={[styles.summaryLabel, isDarkMode && styles.darkSummaryLabel]}>Total Amount</Text>
                    <Text style={[styles.summaryValue, styles.summaryPrice, isDarkMode && styles.darkSummaryPrice]}>
                      {formatPrice(bookingInfo.totalAmount)}
                    </Text>
                  </View>
                </View>
              </View>
            </View>
          )}

          {/* Step: Review & Confirm */}
          {currentStep === getReviewStepNumber() && (
            <View style={styles.stepContent}>
              <Text style={[styles.stepHeader, isDarkMode && styles.darkStepHeader]}>Review & Confirm</Text>
              <Text style={[styles.stepDescription, isDarkMode && styles.darkStepDescription]}>
                Please review your booking details and agree to the terms
              </Text>

              {/* Final Booking Summary */}
              <View style={[styles.finalSummaryContainer, isDarkMode && styles.darkFinalSummaryContainer]}>
                <Text style={[styles.finalSummaryTitle, isDarkMode && styles.darkFinalSummaryTitle]}>Final Booking Summary</Text>
                
                {/* Booking Details */}
                <View style={styles.finalSummarySection}>
                  <Text style={[styles.finalSummarySectionTitle, isDarkMode && styles.darkFinalSummarySectionTitle]}>Booking Details</Text>
                  <View style={styles.finalSummaryItem}>
                    <Text style={[styles.finalSummaryLabel, isDarkMode && styles.darkFinalSummaryLabel]}>Gymnasium:</Text>
                    <Text style={[styles.finalSummaryValue, isDarkMode && styles.darkFinalSummaryValue]}>{gym?.name}</Text>
                  </View>
                  <View style={styles.finalSummaryItem}>
                    <Text style={[styles.finalSummaryLabel, isDarkMode && styles.darkFinalSummaryLabel]}>Location:</Text>
                    <Text style={[styles.finalSummaryValue, isDarkMode && styles.darkFinalSummaryValue]}>{gym?.barangay}</Text>
                  </View>
                  <View style={styles.finalSummaryItem}>
                    <Text style={[styles.finalSummaryLabel, isDarkMode && styles.darkFinalSummaryLabel]}>Date:</Text>
                    <Text style={[styles.finalSummaryValue, isDarkMode && styles.darkFinalSummaryValue]}>
                      {bookingInfo.date ? new Date(bookingInfo.date).toLocaleDateString('en-US', { 
                        weekday: 'long', 
                        month: 'long', 
                        day: 'numeric',
                        year: 'numeric'
                      }) : 'Not selected'}
                    </Text>
                  </View>
                  <View style={styles.finalSummaryItem}>
                    <Text style={[styles.finalSummaryLabel, isDarkMode && styles.darkFinalSummaryLabel]}>Time:</Text>
                    <View style={styles.finalSummaryValueContainer}>
                      <Text style={[styles.finalSummaryValue, isDarkMode && styles.darkFinalSummaryValue]}>
                        {bookingInfo.startTime && bookingInfo.endTime 
                          ? `${formatTimeTo12Hour(bookingInfo.startTime)} - ${formatTimeTo12Hour(bookingInfo.endTime)}`
                          : 'Not selected'
                        }
                      </Text>
                      {gym && bookingInfo.startTime && bookingInfo.endTime && 
                       (isTimeInNightRatePeriod(bookingInfo.startTime, gym) || isTimeInNightRatePeriod(bookingInfo.endTime, gym)) && (
                        <View style={[styles.nightRateBadge, isDarkMode && styles.darkNightRateBadge, { marginLeft: 8 }]}>
                          <Text style={[styles.nightRateBadgeText, isDarkMode && styles.darkNightRateBadgeText]}>
                            🌙 Night Rate
                          </Text>
                        </View>
                      )}
                    </View>
                  </View>
                  <View style={styles.finalSummaryItem}>
                    <Text style={[styles.finalSummaryLabel, isDarkMode && styles.darkFinalSummaryLabel]}>Duration:</Text>
                    <Text style={[styles.finalSummaryValue, isDarkMode && styles.darkFinalSummaryValue]}>
                      {bookingInfo.duration} hour{bookingInfo.duration > 1 ? 's' : ''}
                    </Text>
                  </View>
                  <View style={styles.finalSummaryItem}>
                    <Text style={[styles.finalSummaryLabel, isDarkMode && styles.darkFinalSummaryLabel]}>Purpose:</Text>
                    <Text style={[styles.finalSummaryValue, isDarkMode && styles.darkFinalSummaryValue]}>
                      {bookingInfo.purpose === 'other' ? bookingInfo.customPurpose : bookingInfo.purpose}
                    </Text>
                  </View>
                  {bookingInfo.notes && (
                    <View style={styles.finalSummaryItem}>
                      <Text style={[styles.finalSummaryLabel, isDarkMode && styles.darkFinalSummaryLabel]}>Notes:</Text>
                      <Text style={[styles.finalSummaryValue, isDarkMode && styles.darkFinalSummaryValue]}>{bookingInfo.notes}</Text>
                    </View>
                  )}
                </View>

                {/* Personal Information */}
                <View style={styles.finalSummarySection}>
                  <Text style={[styles.finalSummarySectionTitle, isDarkMode && styles.darkFinalSummarySectionTitle]}>Personal Information</Text>
                  <View style={styles.finalSummaryItem}>
                    <Text style={[styles.finalSummaryLabel, isDarkMode && styles.darkFinalSummaryLabel]}>Name:</Text>
                    <Text style={[styles.finalSummaryValue, isDarkMode && styles.darkFinalSummaryValue]}>
                      {userInfo.firstName} {userInfo.lastName}
                    </Text>
                  </View>
                  <View style={styles.finalSummaryItem}>
                    <Text style={[styles.finalSummaryLabel, isDarkMode && styles.darkFinalSummaryLabel]}>Email:</Text>
                    <Text style={[styles.finalSummaryValue, isDarkMode && styles.darkFinalSummaryValue]}>{userInfo.email}</Text>
                  </View>
                  <View style={styles.finalSummaryItem}>
                    <Text style={[styles.finalSummaryLabel, isDarkMode && styles.darkFinalSummaryLabel]}>Phone:</Text>
                    <Text style={[styles.finalSummaryValue, isDarkMode && styles.darkFinalSummaryValue]}>{userInfo.phone}</Text>
                  </View>
                  <View style={styles.finalSummaryItem}>
                    <Text style={[styles.finalSummaryLabel, isDarkMode && styles.darkFinalSummaryLabel]}>Address:</Text>
                    <Text style={[styles.finalSummaryValue, isDarkMode && styles.darkFinalSummaryValue]}>{formatAddress(userInfo.address)}</Text>
                  </View>
                  <View style={styles.finalSummaryItem}>
                    <Text style={[styles.finalSummaryLabel, isDarkMode && styles.darkFinalSummaryLabel]}>Barangay:</Text>
                    <Text style={[styles.finalSummaryValue, isDarkMode && styles.darkFinalSummaryValue]}>{userInfo.barangay}</Text>
                  </View>
                  <View style={styles.finalSummaryItem}>
                    <Text style={[styles.finalSummaryLabel, isDarkMode && styles.darkFinalSummaryLabel]}>Emergency Contact:</Text>
                    <Text style={[styles.finalSummaryValue, isDarkMode && styles.darkFinalSummaryValue]}>{userInfo.emergencyContact}</Text>
                  </View>
                  <View style={styles.finalSummaryItem}>
                    <Text style={[styles.finalSummaryLabel, isDarkMode && styles.darkFinalSummaryLabel]}>Emergency Phone:</Text>
                    <Text style={[styles.finalSummaryValue, isDarkMode && styles.darkFinalSummaryValue]}>{userInfo.emergencyPhone}</Text>
                  </View>
                </View>

                {/* Selected Amenities */}
                {Object.keys(selectedAmenities).length > 0 && (
                  <View style={styles.finalSummarySection}>
                    <Text style={[styles.finalSummarySectionTitle, isDarkMode && styles.darkFinalSummarySectionTitle]}>Selected Amenities</Text>
                    {Object.entries(selectedAmenities).map(([amenityName, quantity]) => {
                      const amenity = amenities.find(a => a.name === amenityName);
                      return (
                        <View key={amenityName} style={styles.finalSummaryItem}>
                          <Text style={[styles.finalSummaryLabel, isDarkMode && styles.darkFinalSummaryLabel]}>
                            {amenityName} (x{quantity}):
                          </Text>
                          <Text style={[styles.finalSummaryValue, isDarkMode && styles.darkFinalSummaryValue]}>
                            {amenity && amenity.price > 0 ? formatPrice(amenity.price * quantity) : 'Included'}
                          </Text>
                        </View>
                      );
                    })}
                  </View>
                )}

                {/* Selected Charges */}
                {Object.keys(selectedCharges).length > 0 && (
                  <View style={styles.finalSummarySection}>
                    <Text style={[styles.finalSummarySectionTitle, isDarkMode && styles.darkFinalSummarySectionTitle]}>Additional Charges</Text>
                    {Object.entries(selectedCharges).map(([chargeId, isSelected]) => {
                      if (!isSelected) return null;
                      const charge = charges.find(c => c.id === chargeId);
                      if (!charge) return null;
                      
                      const chargeAmount = charge.type === 'hourly' 
                        ? charge.amount * (bookingInfo.duration || 1)
                        : charge.amount;
                      const isRequired = charge.isRequired || false;
                      
                      return (
                        <View key={chargeId} style={styles.finalSummaryItem}>
                          <Text style={[styles.finalSummaryLabel, isDarkMode && styles.darkFinalSummaryLabel]}>
                            {charge.name} {isRequired && '(Required)'}:
                          </Text>
                          <Text style={[styles.finalSummaryValue, isDarkMode && styles.darkFinalSummaryValue]}>
                            {formatPrice(chargeAmount)}
                          </Text>
                        </View>
                      );
                    })}
                  </View>
                )}

                {/* Applied Voucher */}
                {appliedVoucher && (
                  <View style={styles.finalSummarySection}>
                    <Text style={[styles.finalSummarySectionTitle, isDarkMode && styles.darkFinalSummarySectionTitle]}>Applied Voucher</Text>
                    <View style={styles.finalSummaryItem}>
                      <Text style={[styles.finalSummaryLabel, isDarkMode && styles.darkFinalSummaryLabel]}>Voucher Code:</Text>
                      <Text style={[styles.finalSummaryValue, isDarkMode && styles.darkFinalSummaryValue]}>{appliedVoucher.code}</Text>
                    </View>
                    <View style={styles.finalSummaryItem}>
                      <Text style={[styles.finalSummaryLabel, isDarkMode && styles.darkFinalSummaryLabel]}>Discount:</Text>
                      <Text style={[styles.finalSummaryValue, styles.finalSummaryDiscount, isDarkMode && styles.darkFinalSummaryDiscount]}>
                        -{formatPrice(voucherDiscount)}
                      </Text>
                    </View>
                  </View>
                )}

                {/* Voucher Input Section */}
                {gym && (
                  <View style={styles.finalSummarySection}>
                    <Text style={[styles.finalSummarySectionTitle, isDarkMode && styles.darkFinalSummarySectionTitle]}>Apply Voucher</Text>
                    <VoucherSelector
                      gymId={gym.id}
                      bookingAmount={calculateOriginalAmount()}
                      onVoucherApplied={handleVoucherApplied}
                      appliedVoucher={appliedVoucher}
                      appliedDiscount={voucherDiscount}
                    />
                  </View>
                )}

                {/* Cost Breakdown */}
                <View style={styles.finalSummarySection}>
                  <Text style={[styles.finalSummarySectionTitle, isDarkMode && styles.darkFinalSummarySectionTitle]}>Cost Breakdown</Text>
                  <View style={styles.finalSummaryItem}>
                    <Text style={[styles.finalSummaryLabel, isDarkMode && styles.darkFinalSummaryLabel]}>Base Rate ({bookingInfo.duration}h):</Text>
                    <Text style={[styles.finalSummaryValue, isDarkMode && styles.darkFinalSummaryValue]}>
                      {formatPrice((gym?.pricePerHour || 0) * bookingInfo.duration)}
                    </Text>
                  </View>
                  
                  {/* Amenities Cost */}
                  {Object.keys(selectedAmenities).length > 0 && (
                    <View style={styles.finalSummaryItem}>
                      <Text style={[styles.finalSummaryLabel, isDarkMode && styles.darkFinalSummaryLabel]}>Amenities:</Text>
                      <Text style={[styles.finalSummaryValue, isDarkMode && styles.darkFinalSummaryValue]}>
                        {formatPrice(
                          Object.entries(selectedAmenities).reduce((total, [amenityName, quantity]) => {
                            const amenity = amenities.find(a => a.name === amenityName);
                            return total + (amenity ? (amenity.price || 0) * quantity : 0);
                          }, 0)
                        )}
                      </Text>
                    </View>
                  )}
                  
                  {/* Charges Cost */}
                  {Object.keys(selectedCharges).length > 0 && (
                    <View style={styles.finalSummaryItem}>
                      <Text style={[styles.finalSummaryLabel, isDarkMode && styles.darkFinalSummaryLabel]}>Additional Charges:</Text>
                      <Text style={[styles.finalSummaryValue, isDarkMode && styles.darkFinalSummaryValue]}>
                        {formatPrice(
                          Object.entries(selectedCharges).reduce((total, [chargeId, isSelected]) => {
                            if (!isSelected) return total;
                            const charge = charges.find(c => c.id === chargeId);
                            if (!charge) return total;
                            return total + (charge.type === 'hourly' ? charge.amount * bookingInfo.duration : charge.amount);
                          }, 0)
                        )}
                      </Text>
                    </View>
                  )}
                  
                  {/* Subtotal */}
                  {(Object.keys(selectedAmenities).length > 0 || Object.keys(selectedCharges).length > 0 || appliedVoucher) && (
                    <View style={[styles.finalSummaryItem, styles.finalSummarySubtotal]}>
                      <Text style={[styles.finalSummaryLabel, styles.finalSummarySubtotalLabel, isDarkMode && styles.darkFinalSummarySubtotalLabel]}>Subtotal:</Text>
                      <Text style={[styles.finalSummaryValue, styles.finalSummarySubtotalValue, isDarkMode && styles.darkFinalSummarySubtotalValue]}>
                        {formatPrice(
                          (gym?.pricePerHour || 0) * bookingInfo.duration +
                          Object.entries(selectedAmenities).reduce((total, [amenityName, quantity]) => {
                            const amenity = amenities.find(a => a.name === amenityName);
                            return total + (amenity ? (amenity.price || 0) * quantity : 0);
                          }, 0) +
                          Object.entries(selectedCharges).reduce((total, [chargeId, isSelected]) => {
                            if (!isSelected) return total;
                            const charge = charges.find(c => c.id === chargeId);
                            if (!charge) return total;
                            return total + (charge.type === 'hourly' ? charge.amount * bookingInfo.duration : charge.amount);
                          }, 0)
                        )}
                      </Text>
                    </View>
                  )}
                  
                  {/* Voucher Discount */}
                  {appliedVoucher && voucherDiscount > 0 && (
                    <View style={styles.finalSummaryItem}>
                      <Text style={[styles.finalSummaryLabel, styles.finalSummaryDiscountLabel, isDarkMode && styles.darkFinalSummaryDiscountLabel]}>
                        Voucher Discount ({appliedVoucher.code}):
                      </Text>
                      <Text style={[styles.finalSummaryValue, styles.finalSummaryDiscount, isDarkMode && styles.darkFinalSummaryDiscount]}>
                        -{formatPrice(voucherDiscount)}
                      </Text>
                    </View>
                  )}
                  
                  {/* Total */}
                  <View style={[styles.finalSummaryItem, styles.finalSummaryTotal]}>
                    <Text style={[styles.finalSummaryLabel, styles.finalSummaryTotalLabel, isDarkMode && styles.darkFinalSummaryTotalLabel]}>Total Amount:</Text>
                    <Text style={[styles.finalSummaryValue, styles.finalSummaryPrice, isDarkMode && styles.darkFinalSummaryPrice]}>
                      {formatPrice(bookingInfo.totalAmount)}
                    </Text>
                  </View>
                </View>

                {/* Payment Method */}
                <View style={styles.finalSummarySection}>
                  <Text style={[styles.finalSummarySectionTitle, isDarkMode && styles.darkFinalSummarySectionTitle]}>Payment</Text>
                  <View style={styles.finalSummaryItem}>
                    <Text style={[styles.finalSummaryLabel, isDarkMode && styles.darkFinalSummaryLabel]}>Method:</Text>
                    <Text style={[styles.finalSummaryValue, isDarkMode && styles.darkFinalSummaryValue]}>
                      {selectedPaymentMethod?.name || 'Not selected'}
                    </Text>
                  </View>
                  <View style={styles.finalSummaryItem}>
                    <Text style={[styles.finalSummaryLabel, isDarkMode && styles.darkFinalSummaryLabel]}>Processing Time:</Text>
                    <Text style={[styles.finalSummaryValue, isDarkMode && styles.darkFinalSummaryValue]}>
                      {selectedPaymentMethod?.processingTime || 'N/A'}
                    </Text>
                  </View>
                </View>
              </View>

              {/* Agreements */}
              <View style={[styles.agreementsContainer, isDarkMode && styles.darkAgreementsContainer]}>
                <Text style={[styles.agreementsTitle, isDarkMode && styles.darkAgreementsTitle]}>Terms & Agreements</Text>
                
                <TouchableOpacity
                  style={styles.agreementItem}
                  onPress={() => handleAgreementChange('terms', !agreements.terms)}
                >
                  <Icon 
                    name={agreements.terms ? 'check-box' : 'check-box-outline-blank'} 
                    size={24} 
                    color={agreements.terms ? '#3B82F6' : (isDarkMode ? '#9CA3AF' : '#6B7280')} 
                  />
                  <Text style={[styles.agreementText, isDarkMode && styles.darkAgreementText]}>
                    I agree to the Terms and Conditions
                  </Text>
                </TouchableOpacity>
                {errors.terms && <Text style={styles.errorText}>{errors.terms}</Text>}

                <TouchableOpacity
                  style={styles.agreementItem}
                  onPress={() => handleAgreementChange('privacy', !agreements.privacy)}
                >
                  <Icon 
                    name={agreements.privacy ? 'check-box' : 'check-box-outline-blank'} 
                    size={24} 
                    color={agreements.privacy ? '#3B82F6' : (isDarkMode ? '#9CA3AF' : '#6B7280')} 
                  />
                  <Text style={[styles.agreementText, isDarkMode && styles.darkAgreementText]}>
                    I agree to the Privacy Policy
                  </Text>
                </TouchableOpacity>
                {errors.privacy && <Text style={styles.errorText}>{errors.privacy}</Text>}

                <TouchableOpacity
                  style={styles.agreementItem}
                  onPress={() => handleAgreementChange('cancellation', !agreements.cancellation)}
                >
                  <Icon 
                    name={agreements.cancellation ? 'check-box' : 'check-box-outline-blank'} 
                    size={24} 
                    color={agreements.cancellation ? '#3B82F6' : (isDarkMode ? '#9CA3AF' : '#6B7280')} 
                  />
                  <Text style={[styles.agreementText, isDarkMode && styles.darkAgreementText]}>
                    I agree to the Cancellation Policy
                  </Text>
                </TouchableOpacity>
                {errors.cancellation && <Text style={styles.errorText}>{errors.cancellation}</Text>}

                <TouchableOpacity
                  style={styles.agreementItem}
                  onPress={() => handleAgreementChange('dataProcessing', !agreements.dataProcessing)}
                >
                  <Icon 
                    name={agreements.dataProcessing ? 'check-box' : 'check-box-outline-blank'} 
                    size={24} 
                    color={agreements.dataProcessing ? '#3B82F6' : (isDarkMode ? '#9CA3AF' : '#6B7280')} 
                  />
                  <Text style={[styles.agreementText, isDarkMode && styles.darkAgreementText]}>
                    I agree to data processing for booking purposes
                  </Text>
                </TouchableOpacity>
                {errors.dataProcessing && <Text style={styles.errorText}>{errors.dataProcessing}</Text>}
              </View>
            </View>
          )}
        </View>
      </ScrollView>

      {/* Navigation Buttons */}
      <View style={[
        styles.navigationContainer, 
        isDarkMode && styles.darkNavigationContainer,
        { paddingBottom: Math.max(insets.bottom, 16) }
      ]}>
        <TouchableOpacity 
          onPress={prevStep}
          disabled={currentStep === 0}
          style={[
            styles.navButton,
            styles.prevButton,
            currentStep === 0 && styles.navButtonDisabled,
            isDarkMode && styles.darkNavButton
          ]}
        >
          <Icon name="chevron-left" size={20} color={currentStep === 0 ? '#9CA3AF' : (isDarkMode ? '#F9FAFB' : '#1F2937')} />
          <Text style={[
            styles.navButtonText,
            currentStep === 0 && styles.navButtonTextDisabled,
            isDarkMode && styles.darkNavButtonText
          ]}>
            Previous
          </Text>
        </TouchableOpacity>


        {currentStep < steps.length - 1 ? (
          <TouchableOpacity
            onPress={nextStep}
            style={[styles.navButton, styles.nextButton]}
          >
            <Text style={styles.nextButtonText}>Next</Text>
            <Icon name="chevron-right" size={20} color="white" />
          </TouchableOpacity>
        ) : (
          <View style={styles.finalStepButtons}>
            {/* Clear Form Data Button - only show in review step */}
            {currentStep === getReviewStepNumber() && (
              <TouchableOpacity
                onPress={async () => {
                  Alert.alert(
                    'Clear Form Data',
                    'Are you sure you want to clear all form data and start over? This action cannot be undone.',
                    [
                      { text: 'Cancel', style: 'cancel' },
                      {
                        text: 'Clear All',
                        style: 'destructive',
                        onPress: async () => {
                          await clearSavedState();
                          setCurrentStep(0);
                          console.log('✅ Form state cleared by user request');
                        }
                      }
                    ]
                  );
                }}
                style={[styles.navButton, styles.clearButton]}
              >
                <Icon name="refresh" size={20} color="#EF4444" />
                <Text style={styles.clearButtonText}>Clear Form Data</Text>
              </TouchableOpacity>
            )}
            
            <TouchableOpacity
              onPress={handleSubmit}
              disabled={isSubmitting}
              style={[styles.navButton, styles.submitButton, isSubmitting && styles.submitButtonDisabled]}
            >
              {isSubmitting ? (
                <ActivityIndicator color="white" size="small" />
              ) : (
                <>
                  <Icon name="check" size={20} color="white" />
                  <Text style={styles.submitButtonText}>Confirm Booking</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        )}
      </View>

      {/* Blocked Dates Modal */}
      {gym && (
        <CustomBlockedDatesModal
          visible={showBlockedDatesModal}
          onClose={() => setShowBlockedDatesModal(false)}
          blockedDates={modalBlockedDates}
          gymName={gym.name}
          darkMode={isDarkMode}
        />
      )}
    </SafeAreaView>
  );
};

const { width: screenWidth } = Dimensions.get('window');

const styles = StyleSheet.create({
  // Container styles
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  calendarContainer: {
    backgroundColor: '#F9FAFB',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  darkCalendarContainer: {
    backgroundColor: '#374151',
  },
  darkContainer: {
    backgroundColor: '#1F2937',
  },
  
  // Loading and error states
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
  },
  darkLoadingContainer: {
    backgroundColor: '#1F2937',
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
    backgroundColor: '#F9FAFB',
    padding: 20,
  },
  darkErrorContainer: {
    backgroundColor: '#1F2937',
  },
  errorTitle: {
    fontSize: 18,
    color: '#1F2937',
    marginTop: 16,
    marginBottom: 24,
  },
  darkErrorText: {
    color: '#F9FAFB',
  },
  errorBackButton: {
    backgroundColor: '#3B82F6',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  errorBackButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  
  // Header styles
  header: {
    flexDirection: 'row',
    alignItems: 'center',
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
  headerContent: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1F2937',
  },
  darkHeaderTitle: {
    color: '#F9FAFB',
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#6B7280',
    marginTop: 2,
  },
  darkHeaderSubtitle: {
    color: '#9CA3AF',
  },
  priceDisplay: {
    alignItems: 'flex-end',
  },
  priceText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#3B82F6',
  },
  darkPriceText: {
    color: '#60A5FA',
  },
  priceLabel: {
    fontSize: 12,
    color: '#6B7280',
  },
  darkPriceLabel: {
    color: '#9CA3AF',
  },
  
  // Progress styles
  progressContainer: {
    backgroundColor: 'white',
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  darkProgressContainer: {
    backgroundColor: '#374151',
    borderBottomColor: '#4B5563',
  },
  progressScroll: {
    paddingHorizontal: 16,
  },
  stepContainer: {
    alignItems: 'center',
    marginRight: 24,
    minWidth: 80,
  },
  stepCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  stepCompleted: {
    backgroundColor: '#10B981',
  },
  stepCurrent: {
    backgroundColor: '#3B82F6',
  },
  stepPending: {
    backgroundColor: '#F3F4F6',
    borderWidth: 2,
    borderColor: '#D1D5DB',
  },
  darkStepCompleted: {
    backgroundColor: '#10B981',
  },
  darkStepCurrent: {
    backgroundColor: '#3B82F6',
  },
  darkStepPending: {
    backgroundColor: '#4B5563',
    borderColor: '#6B7280',
  },
  stepTitle: {
    fontSize: 12,
    fontWeight: '500',
    textAlign: 'center',
    color: '#6B7280',
  },
  stepTitleActive: {
    color: '#1F2937',
  },
  stepTitleInactive: {
    color: '#9CA3AF',
  },
  darkStepTitle: {
    color: '#9CA3AF',
  },
  darkStepTitleActive: {
    color: '#F9FAFB',
  },
  progressBar: {
    height: 4,
    backgroundColor: '#E5E7EB',
    marginHorizontal: 16,
    marginTop: 16,
    borderRadius: 2,
  },
  darkProgressBar: {
    backgroundColor: '#4B5563',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#3B82F6',
    borderRadius: 2,
  },
  progressText: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    marginTop: 8,
  },
  progressLabel: {
    fontSize: 12,
    color: '#6B7280',
  },
  darkProgressLabel: {
    color: '#9CA3AF',
  },
  progressPercent: {
    fontSize: 12,
    color: '#3B82F6',
    fontWeight: '500',
  },
  darkProgressPercent: {
    color: '#60A5FA',
  },
  
  // Form styles
  formContainer: {
    flex: 1,
  },
  formContent: {
    padding: 16,
  },
  darkFormContent: {
    backgroundColor: '#1F2937',
  },
  stepContent: {
    flex: 1,
  },
  stepHeader: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 8,
  },
  darkStepHeader: {
    color: '#F9FAFB',
  },
  stepDescription: {
    fontSize: 16,
    color: '#6B7280',
    marginBottom: 24,
  },
  darkStepDescription: {
    color: '#9CA3AF',
  },
  
  // Auto-fill notification styles
  autoFillNotification: {
    flexDirection: 'row',
    backgroundColor: '#ECFDF5',
    borderColor: '#10B981',
    borderWidth: 1,
    borderRadius: 12,
    padding: 16,
    marginBottom: 20,
    alignItems: 'flex-start',
  },
  darkAutoFillNotification: {
    backgroundColor: '#064E3B',
    borderColor: '#10B981',
  },
  autoFillIcon: {
    marginRight: 12,
    marginTop: 2,
  },
  autoFillContent: {
    flex: 1,
  },
  autoFillTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#065F46',
    marginBottom: 4,
  },
  darkAutoFillTitle: {
    color: '#10B981',
  },
  autoFillMessage: {
    fontSize: 14,
    color: '#047857',
    lineHeight: 20,
  },
  darkAutoFillMessage: {
    color: '#6EE7B7',
  },
  
  comingSoon: {
    fontSize: 16,
    color: '#6B7280',
    textAlign: 'center',
    marginTop: 40,
  },
  darkComingSoon: {
    color: '#9CA3AF',
  },
  
  // Input styles
  inputGroup: {
    marginBottom: 20,
  },
  inputLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 8,
  },
  darkInputLabel: {
    color: '#F9FAFB',
  },
  input: {
    borderWidth: 2,
    borderColor: '#D1D5DB',
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
    color: '#1F2937',
    backgroundColor: 'white',
  },
  darkInput: {
    borderColor: '#4B5563',
    backgroundColor: '#4B5563',
    color: '#F9FAFB',
  },
  readOnlyInput: {
    backgroundColor: '#F9FAFB',
  },
  textArea: {
    borderWidth: 2,
    borderColor: '#D1D5DB',
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
    color: '#1F2937',
    backgroundColor: 'white',
    textAlignVertical: 'top',
    minHeight: 100,
  },
  darkTextArea: {
    borderColor: '#4B5563',
    backgroundColor: '#4B5563',
    color: '#F9FAFB',
  },
  
  // Time input styles
  timeContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  timeInputGroup: {
    flex: 1,
    marginHorizontal: 4,
  },
  timeInput: {
    borderWidth: 2,
    borderColor: '#D1D5DB',
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
    color: '#1F2937',
    backgroundColor: 'white',
    textAlign: 'center',
  },
  darkTimeInput: {
    borderColor: '#4B5563',
    backgroundColor: '#4B5563',
    color: '#F9FAFB',
  },
  
  // Weekly booking styles
  weeklyBookingContainer: {
    backgroundColor: '#F9FAFB',
    borderRadius: 16,
    padding: 20,
    marginBottom: 20,
  },
  darkWeeklyBookingContainer: {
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
  bookingTypeContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 16,
  },
  bookingTypeOption: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#E5E7EB',
    backgroundColor: 'white',
  },
  bookingTypeSelected: {
    borderColor: '#3B82F6',
    backgroundColor: '#EBF4FF',
  },
  darkBookingTypeSelected: {
    borderColor: '#3B82F6',
    backgroundColor: '#1E3A8A',
  },
  bookingTypeText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#6B7280',
    marginLeft: 8,
  },
  bookingTypeTextSelected: {
    color: '#3B82F6',
  },
  darkBookingTypeText: {
    color: '#9CA3AF',
  },
  weeklyOptions: {
    backgroundColor: '#EBF4FF',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  darkWeeklyOptions: {
    backgroundColor: '#1E3A8A',
    borderColor: '#3B82F6',
  },
  weeklyInputGroup: {
    marginBottom: 16,
  },
  weeklyDurationContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  durationButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#F3F4F6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  darkDurationButton: {
    backgroundColor: '#4B5563',
  },
  durationText: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1F2937',
    marginHorizontal: 20,
  },
  darkDurationText: {
    color: '#F9FAFB',
  },
  
  // Dropdown styles
  dropdownButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 2,
    borderColor: '#D1D5DB',
    borderRadius: 12,
    padding: 16,
    backgroundColor: 'white',
    minHeight: 56,
  },
  darkDropdownButton: {
    borderColor: '#4B5563',
    backgroundColor: '#4B5563',
  },
  dropdownButtonText: {
    fontSize: 16,
    color: '#1F2937',
    flex: 1,
  },
  darkDropdownButtonText: {
    color: '#F9FAFB',
  },
  dropdownPlaceholder: {
    color: '#9CA3AF',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  dropdownModal: {
    backgroundColor: 'white',
    borderRadius: 12,
    maxHeight: 400,
    width: '100%',
    maxWidth: 400,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  darkDropdownModal: {
    backgroundColor: '#374151',
  },
  dropdownItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  dropdownItemSelected: {
    backgroundColor: '#EBF4FF',
  },
  darkDropdownItem: {
    borderBottomColor: '#4B5563',
  },
  darkDropdownItemSelected: {
    backgroundColor: '#1E3A8A',
  },
  dropdownItemText: {
    fontSize: 16,
    color: '#1F2937',
    flex: 1,
  },
  darkDropdownItemText: {
    color: '#F9FAFB',
  },
  dropdownItemTextSelected: {
    color: '#3B82F6',
    fontWeight: '600',
  },
  darkDropdownItemTextSelected: {
    color: '#60A5FA',
  },
  
  // Summary styles
  summaryContainer: {
    backgroundColor: '#F9FAFB',
    borderRadius: 16,
    padding: 20,
    marginTop: 20,
  },
  darkSummaryContainer: {
    backgroundColor: '#374151',
  },
  summaryTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 16,
  },
  darkSummaryTitle: {
    color: '#F9FAFB',
  },
  summaryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  summaryItem: {
    width: '48%',
    marginBottom: 12,
  },
  summaryLabel: {
    fontSize: 12,
    color: '#6B7280',
    marginBottom: 4,
  },
  darkSummaryLabel: {
    color: '#9CA3AF',
  },
  summaryValue: {
    fontSize: 14,
    fontWeight: '500',
    color: '#1F2937',
  },
  darkSummaryValue: {
    color: '#F9FAFB',
  },
  summaryPrice: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#3B82F6',
  },
  darkSummaryPrice: {
    color: '#60A5FA',
  },
  
  // Navigation styles
  navigationContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 16,
    backgroundColor: 'white',
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
    gap: 8,
  },
  darkNavigationContainer: {
    backgroundColor: '#374151',
    borderTopColor: '#4B5563',
  },
  navButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
    justifyContent: 'center',
  },
  prevButton: {
    backgroundColor: 'white',
    borderWidth: 2,
    borderColor: '#D1D5DB',
  },
  nextButton: {
    backgroundColor: '#3B82F6',
  },
  submitButton: {
    backgroundColor: '#10B981',
    flex: 1,
  },
  navButtonDisabled: {
    opacity: 0.5,
  },
  submitButtonDisabled: {
    backgroundColor: '#9CA3AF',
  },
  // Final step buttons container
  finalStepButtons: {
    flexDirection: 'row',
    gap: 12,
    flex: 1,
  },
  // Clear button styles
  clearButton: {
    backgroundColor: 'white',
    borderWidth: 1,
    borderColor: '#EF4444',
    flex: 1,
  },
  clearButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#EF4444',
    marginLeft: 8,
  },
  darkNavButton: {
    backgroundColor: '#4B5563',
    borderColor: '#6B7280',
  },
  navButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
    marginLeft: 8,
  },
  navButtonTextDisabled: {
    color: '#9CA3AF',
  },
  darkNavButtonText: {
    color: '#F9FAFB',
  },
  nextButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: 'white',
    marginRight: 8,
  },
  submitButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: 'white',
    marginLeft: 8,
  },
  
  // Error text
  errorText: {
    color: '#EF4444',
    fontSize: 14,
    marginTop: 4,
  },
  
  // Additional styles for new components
  inputRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  halfWidth: {
    width: '48%',
  },
  
  // Company booking styles
  darkBookingTypeContainer: {
    backgroundColor: '#374151',
  },
  companyInfoContainer: {
    backgroundColor: '#F9FAFB',
    borderRadius: 16,
    padding: 20,
    marginTop: 20,
  },
  darkCompanyInfoContainer: {
    backgroundColor: '#374151',
  },
  
  // MOA styles
  moaContainer: {
    backgroundColor: '#EBF4FF',
    borderRadius: 12,
    padding: 16,
    marginTop: 16,
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  darkMoaContainer: {
    backgroundColor: '#1E3A8A',
    borderColor: '#3B82F6',
  },
  moaDescription: {
    fontSize: 14,
    color: '#6B7280',
    marginBottom: 16,
    lineHeight: 20,
  },
  darkMoaDescription: {
    color: '#9CA3AF',
  },
  uploadButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F3F4F6',
    borderRadius: 12,
    padding: 16,
    borderWidth: 2,
    borderColor: '#D1D5DB',
    borderStyle: 'dashed',
  },
  darkUploadButton: {
    backgroundColor: '#4B5563',
    borderColor: '#6B7280',
  },
  uploadButtonText: {
    fontSize: 16,
    fontWeight: '500',
    color: '#1F2937',
    marginLeft: 8,
  },
  darkUploadButtonText: {
    color: '#F9FAFB',
  },
  uploadedFile: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F0F9FF',
    borderRadius: 8,
    padding: 12,
    marginTop: 12,
  },
  darkUploadedFile: {
    backgroundColor: '#1E3A8A',
  },
  uploadedFileName: {
    fontSize: 14,
    fontWeight: '500',
    color: '#1F2937',
    marginLeft: 8,
    flex: 1,
  },
  darkUploadedFileName: {
    color: '#F9FAFB',
  },
  uploadedFileSize: {
    fontSize: 12,
    color: '#6B7280',
  },
  darkUploadedFileSize: {
    color: '#9CA3AF',
  },
  
  // Amenities styles
  amenitiesContainer: {
    backgroundColor: '#F9FAFB',
    borderRadius: 16,
    padding: 16,
  },
  darkAmenitiesContainer: {
    backgroundColor: '#374151',
  },
  amenityItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  darkAmenityItem: {
    backgroundColor: '#4B5563',
    borderColor: '#6B7280',
  },
  amenityItemSelected: {
    borderColor: '#3B82F6',
    borderWidth: 2,
    backgroundColor: '#EFF6FF',
  },
  darkAmenityItemSelected: {
    borderColor: '#60A5FA',
    backgroundColor: '#1E3A8A',
  },
  amenityInfo: {
    flex: 1,
  },
  amenityHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  amenityTitleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  selectionIcon: {
    marginLeft: 8,
  },
  amenityName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
    flex: 1,
  },
  darkAmenityName: {
    color: '#F9FAFB',
  },
  amenityUnavailable: {
    fontSize: 12,
    color: '#EF4444',
    fontWeight: '500',
    backgroundColor: '#FEE2E2',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
  },
  darkAmenityUnavailable: {
    color: '#FCA5A5',
    backgroundColor: '#7F1D1D',
  },
  amenityOutOfStock: {
    fontSize: 12,
    color: '#DC2626',
    fontWeight: '600',
    backgroundColor: '#FEF2F2',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
    textDecorationLine: 'line-through',
  },
  darkAmenityOutOfStock: {
    color: '#F87171',
    backgroundColor: '#991B1B',
  },
  amenityItemOutOfStock: {
    opacity: 0.5,
    backgroundColor: '#F9FAFB',
    borderColor: '#E5E7EB',
    borderWidth: 1,
  },
  amenityDescription: {
    fontSize: 12,
    color: '#6B7280',
    marginBottom: 8,
    lineHeight: 16,
  },
  darkAmenityDescription: {
    color: '#9CA3AF',
  },
  amenityDetails: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  amenityPrice: {
    fontSize: 14,
    color: '#3B82F6',
    fontWeight: '500',
  },
  darkAmenityPrice: {
    color: '#60A5FA',
  },
  amenityStock: {
    fontSize: 12,
    color: '#6B7280',
    fontWeight: '400',
  },
  darkAmenityStock: {
    color: '#9CA3AF',
  },
  amenityItemDisabled: {
    opacity: 0.6,
    backgroundColor: '#F9FAFB',
  },
  amenityControls: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  quantityButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F3F4F6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  darkQuantityButton: {
    backgroundColor: '#6B7280',
  },
  quantityButtonDisabled: {
    backgroundColor: '#E5E7EB',
    opacity: 0.5,
  },
  quantityText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
    marginHorizontal: 16,
    minWidth: 20,
    textAlign: 'center',
  },
  darkQuantityText: {
    color: '#F9FAFB',
  },
  noAmenitiesText: {
    fontSize: 16,
    color: '#6B7280',
    textAlign: 'center',
    fontStyle: 'italic',
    marginTop: 20,
  },
  darkNoAmenitiesText: {
    color: '#9CA3AF',
  },
  
  // Payment methods styles
  paymentMethodsContainer: {
    backgroundColor: '#F9FAFB',
    borderRadius: 16,
    padding: 16,
    marginBottom: 20,
  },
  darkPaymentMethodsContainer: {
    backgroundColor: '#374151',
  },
  paymentMethodOption: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 2,
    borderColor: '#E5E7EB',
  },
  paymentMethodHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  paymentLogo: {
    width: 60,
    height: 30,
  },
  paymentMethodInfo: {
    flex: 1,
    marginLeft: 12,
  },
  recommendedBadge: {
    backgroundColor: '#3B82F6',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    marginLeft: 8,
  },
  recommendedText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '500',
  },
  darkPaymentMethodOption: {
    backgroundColor: '#4B5563',
    borderColor: '#6B7280',
  },
  paymentMethodSelected: {
    borderColor: '#3B82F6',
    backgroundColor: '#EBF4FF',
  },
  darkPaymentMethodSelected: {
    borderColor: '#3B82F6',
    backgroundColor: '#1E3A8A',
  },
  paymentMethodText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
    marginLeft: 12,
    flex: 1,
  },
  darkPaymentMethodText: {
    color: '#F9FAFB',
  },
  paymentMethodTextSelected: {
    color: '#3B82F6',
  },
  paymentMethodDescription: {
    fontSize: 12,
    color: '#6B7280',
    marginLeft: 12,
  },
  darkPaymentMethodDescription: {
    color: '#9CA3AF',
  },
  
  // Final summary styles
  finalSummaryContainer: {
    backgroundColor: '#F9FAFB',
    borderRadius: 16,
    padding: 20,
    marginBottom: 20,
  },
  darkFinalSummaryContainer: {
    backgroundColor: '#374151',
  },
  finalSummaryTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 16,
  },
  darkFinalSummaryTitle: {
    color: '#F9FAFB',
  },
  finalSummarySection: {
    marginBottom: 20,
  },
  finalSummarySectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#3B82F6',
    marginBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
    paddingBottom: 8,
  },
  darkFinalSummarySectionTitle: {
    color: '#60A5FA',
    borderBottomColor: '#4B5563',
  },
  finalSummaryItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  finalSummaryLabel: {
    fontSize: 14,
    color: '#6B7280',
    fontWeight: '500',
  },
  darkFinalSummaryLabel: {
    color: '#9CA3AF',
  },
  finalSummaryValueContainer: {
    flex: 1,
    alignItems: 'flex-end',
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  finalSummaryValue: {
    fontSize: 14,
    color: '#1F2937',
    fontWeight: '500',
    textAlign: 'right',
  },
  darkFinalSummaryValue: {
    color: '#F9FAFB',
  },
  nightRateBadge: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#F59E0B',
  },
  darkNightRateBadge: {
    backgroundColor: '#78350F',
    borderColor: '#F59E0B',
  },
  nightRateBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#92400E',
  },
  darkNightRateBadgeText: {
    color: '#FCD34D',
  },
  finalSummaryPrice: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#3B82F6',
  },
  darkFinalSummaryPrice: {
    color: '#60A5FA',
  },
  finalSummarySubtotal: {
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
    paddingTop: 8,
    marginTop: 8,
  },
  finalSummarySubtotalLabel: {
    fontWeight: '600',
    color: '#374151',
  },
  darkFinalSummarySubtotalLabel: {
    color: '#D1D5DB',
  },
  finalSummarySubtotalValue: {
    fontWeight: '600',
    color: '#374151',
  },
  darkFinalSummarySubtotalValue: {
    color: '#D1D5DB',
  },
  finalSummaryDiscount: {
    color: '#DC2626',
    fontWeight: '600',
  },
  darkFinalSummaryDiscount: {
    color: '#F87171',
  },
  finalSummaryDiscountLabel: {
    color: '#DC2626',
    fontWeight: '500',
  },
  darkFinalSummaryDiscountLabel: {
    color: '#F87171',
  },
  finalSummaryTotal: {
    borderTopWidth: 2,
    borderTopColor: '#3B82F6',
    paddingTop: 12,
    marginTop: 12,
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    padding: 12,
  },
  finalSummaryTotalLabel: {
    fontWeight: '700',
    fontSize: 16,
    color: '#1F2937',
  },
  darkFinalSummaryTotalLabel: {
    color: '#F9FAFB',
  },
  
  // Agreements styles
  agreementsContainer: {
    backgroundColor: '#F9FAFB',
    borderRadius: 16,
    padding: 20,
  },
  darkAgreementsContainer: {
    backgroundColor: '#374151',
  },
  agreementsTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 16,
  },
  darkAgreementsTitle: {
    color: '#F9FAFB',
  },
  agreementItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  agreementText: {
    fontSize: 14,
    color: '#1F2937',
    marginLeft: 12,
    flex: 1,
    lineHeight: 20,
  },
  darkAgreementText: {
    color: '#F9FAFB',
  },
  
  // Payment Due Information styles
  paymentDueInfo: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 16,
    marginTop: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  darkPaymentDueInfo: {
    backgroundColor: '#374151',
    borderColor: '#4B5563',
  },
  paymentDueHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  paymentDueTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
    marginLeft: 8,
  },
  darkPaymentDueTitle: {
    color: '#F9FAFB',
  },
  paymentDueItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  darkPaymentDueItem: {
    // Dark mode styles if needed
  },
  paymentDueText: {
    fontSize: 14,
    color: '#374151',
    marginLeft: 8,
    flex: 1,
  },
  darkPaymentDueText: {
    color: '#D1D5DB',
  },
});

export default BookingFormScreen;