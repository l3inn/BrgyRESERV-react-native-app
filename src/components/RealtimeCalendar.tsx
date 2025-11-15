import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Dimensions,
  ActivityIndicator,
  Alert,
  Modal,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { Gym } from '../types';
import { firebaseService, BookingData } from '../services/FirebaseService';
import { bookingConfigService } from '../services/BookingConfigurationService';
import { useAuth } from '../context/AuthContext';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { db, COLLECTIONS } from '../config/firebase';
import { safeTimestampToDate } from '../utils/timestampUtils';
import CustomBlockedDatesModal, { BlockedDateInfo } from './CustomBlockedDatesModal';
import { blockedDateNotificationService } from '../services/BlockedDateNotificationService';

interface RealtimeCalendarProps {
  gym: Gym;
  selectedDate: string;
  onDateSelect: (date: string) => void;
  onTimeSlotSelect?: (time: string) => void;
  selectedTimeSlot?: string;
  onEndTimeSelect?: (time: string) => void;
  selectedEndTime?: string;
  isDarkMode?: boolean;
  // Date range selection props
  selectedDateRange?: { startDate: string; endDate: string } | null;
  onDateRangeSelect?: (range: { startDate: string; endDate: string } | null) => void;
  enableDateRange?: boolean;
  // Weekly booking props
  isWeeklyBooking?: boolean;
  weeklyDuration?: number;
  weeklyEndDate?: string;
  // Whole day booking props
  isWholeDayBooking?: boolean;
  wholeDayType?: 'specificDate' | 'dayOfWeek';
  selectedDayOfWeek?: string;
  wholeDayMonth?: string;
  // Custom time selection props
  enableCustomTime?: boolean;
  onCustomTimeSelect?: (startTime: string, endTime: string) => void;
  customStartTime?: string;
  customEndTime?: string;
}

interface TimeSlot {
  time: string;
  isAvailable: boolean;
  isBooked: boolean;
  isReservation?: boolean;
  bookingId?: string;
  bookingStatus?: string;
}

interface DayAvailability {
  status: 'available' | 'unavailable' | 'closed' | 'past';
  availableSlots: number;
  totalSlots: number;
  timeSlots: TimeSlot[];
}

const { width } = Dimensions.get('window');

const RealtimeCalendar: React.FC<RealtimeCalendarProps> = ({
  gym,
  selectedDate,
  onDateSelect,
  onTimeSlotSelect,
  selectedTimeSlot,
  onEndTimeSelect,
  selectedEndTime,
  isDarkMode = false,
  selectedDateRange,
  onDateRangeSelect,
  enableDateRange = false,
  isWeeklyBooking = false,
  weeklyDuration = 4,
  weeklyEndDate = '',
  isWholeDayBooking = false,
  wholeDayType = 'specificDate',
  selectedDayOfWeek = '',
  wholeDayMonth = '',
  enableCustomTime = false,
  onCustomTimeSelect
}) => {
  // Helper function to format date in local timezone (YYYY-MM-DD)
  const formatDateLocal = (date: Date): string => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [bookings, setBookings] = useState<BookingData[]>([]);
  const [blockedDates, setBlockedDates] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedDateAvailability, setSelectedDateAvailability] = useState<DayAvailability | null>(null);
  const [operatingHours, setOperatingHours] = useState<any>(null);
  const [operatingHoursLoading, setOperatingHoursLoading] = useState(false);
  
  // Booking configuration validation state
  const [bookingConfig, setBookingConfig] = useState<any>(null);
  const [validationErrors, setValidationErrors] = useState<{[key: string]: string}>({});
  const [isValidating, setIsValidating] = useState(false);
  
  // Date range selection state
  const [isSelectingRange, setIsSelectingRange] = useState(false);
  const [hoveredDate, setHoveredDate] = useState<string | null>(null);
  
  // Custom time selection state
  const [showStartTimePicker, setShowStartTimePicker] = useState(false);
  const [showEndTimePicker, setShowEndTimePicker] = useState(false);
  const [tempStartTime, setTempStartTime] = useState('');
  const [tempEndTime, setTempEndTime] = useState('');
  const [customStartTime, setCustomStartTime] = useState('');
  const [customEndTime, setCustomEndTime] = useState('');
  
  // Hour and minute picker state
  const [selectedHour, setSelectedHour] = useState(0);
  const [selectedMinute, setSelectedMinute] = useState(0);
  const [isSelectingStartTime, setIsSelectingStartTime] = useState(true);

  // Blocked dates modal state
  const [showBlockedDatesModal, setShowBlockedDatesModal] = useState(false);
  const [modalBlockedDates, setModalBlockedDates] = useState<BlockedDateInfo[]>([]);

  const { user } = useAuth();

  useEffect(() => {
    if (user) {
      loadBookings();
      loadOperatingHours();
      loadBookingConfiguration();
      loadBlockedDates();
    }
  }, [user, gym.id]);

  // Register modal callback for blocked dates
  useEffect(() => {
    blockedDateNotificationService.onShowBlockedDatesModal((blockedDates, gymName) => {
      setModalBlockedDates(blockedDates);
      setShowBlockedDatesModal(true);
    });

    return () => {
      // Cleanup - clear callback
      blockedDateNotificationService.onShowBlockedDatesModal(() => {});
    };
  }, []);

  // Load booking configuration
  const loadBookingConfiguration = async () => {
    try {
      console.log('🔄 Loading booking configuration...');
      await bookingConfigService.loadConfiguration();
      const config = bookingConfigService.getConfiguration();
      setBookingConfig(config);
      console.log('✅ Booking configuration loaded:', config);
    } catch (error) {
      console.error('❌ Error loading booking configuration:', error);
      const defaultConfig = bookingConfigService.getConfiguration();
      setBookingConfig(defaultConfig);
    }
  };

  // Real-time listener for bookings and reservations
  useEffect(() => {
    if (!user || !gym.id) return;

    console.log('🔄 Setting up real-time listeners for gym:', gym.id);
    
    // Set up real-time listener for bookings
    const bookingsRef = collection(db, COLLECTIONS.BOOKINGS);
    const bookingsQuery = query(
      bookingsRef,
      where('gymId', '==', gym.id),
      where('status', 'in', ['pending', 'pending_approval', 'confirmed', 'pending_payment', 'pending_cash_payment'])
    );
    
    const unsubscribeBookings = onSnapshot(bookingsQuery, (snapshot) => {
      console.log('📡 Real-time bookings update received:', snapshot.docs.length, 'documents');
      
      const updatedBookings: BookingData[] = [];
      snapshot.docs.forEach(doc => {
        try {
          const data = doc.data();
          if (!data || !data.gymId || !data.date) {
            console.warn('⚠️ Invalid booking data:', data);
            return;
          }
          
          updatedBookings.push({
            id: doc.id,
            ...data,
            createdAt: safeTimestampToDate(data.createdAt),
            updatedAt: safeTimestampToDate(data.updatedAt),
          } as BookingData);
        } catch (docError) {
          console.error('❌ Error processing booking document:', docError);
        }
      });
      
      console.log('✅ Updated bookings from real-time listener:', updatedBookings.length);
      console.log('📊 Booking statuses:', updatedBookings.map(b => `${b.id}: ${b.status}`).join(', '));
      setBookings(prevBookings => {
        // Keep reservations and update bookings
        const reservations = prevBookings.filter(booking => booking.id.startsWith('reservation_'));
        console.log(`🔄 Merging ${updatedBookings.length} bookings + ${reservations.length} reservations = ${updatedBookings.length + reservations.length} total`);
        return [...updatedBookings, ...reservations];
      });
    }, (error) => {
      console.error('❌ Error in real-time bookings listener:', error);
      console.error('Error details:', {
        message: error.message,
        code: error.code,
        stack: error.stack
      });
    });

    // Set up real-time listener for reservations
    const reservationsRef = collection(db, COLLECTIONS.RESERVATIONS);
    const reservationsQuery = query(
      reservationsRef,
      where('gymId', '==', gym.id),
      where('status', 'in', ['pending_payment', 'partial_paid', 'confirmed'])
    );
    
    const unsubscribeReservations = onSnapshot(reservationsQuery, (snapshot) => {
      console.log('📡 Real-time reservations update received:', snapshot.docs.length, 'documents');
      
      const updatedReservations: BookingData[] = [];
      snapshot.docs.forEach(doc => {
        try {
          const data = doc.data();
          if (!data || !data.gymId || !data.date || !data.startTime || !data.endTime) {
            console.warn('⚠️ Invalid reservation data:', data);
            return;
          }
          
          const reservation: BookingData = {
            id: `reservation_${doc.id}`,
            gymId: data.gymId,
            gymName: data.gymName || 'Gym',
            barangay: data.barangay || 'Barangay',
            barangayId: data.barangayId || 'BRGY001',
            date: data.date,
            startTime: data.startTime,
            endTime: data.endTime,
            startDateTime: `${data.date}T${data.startTime}:00`,
            endDateTime: `${data.date}T${data.endTime}:00`,
            // Map reservation status to booking status for conflict detection
            status: data.status === 'confirmed' ? 'confirmed' : 
                   data.status === 'partial_paid' ? 'pending_payment' : 
                   'pending',
            userId: data.userId || '',
            userName: data.userName || 'User',
            userEmail: data.userEmail || '',
            userPhone: data.userPhone || '',
            userAddress: data.userAddress || '',
            amount: data.totalCost || 0,
            purpose: data.purpose || '',
            notes: data.notes || '',
            createdAt: safeTimestampToDate(data.createdAt),
            updatedAt: safeTimestampToDate(data.updatedAt)
          };
          updatedReservations.push(reservation);
        } catch (docError) {
          console.error('❌ Error processing reservation document:', docError);
        }
      });
      
      console.log('✅ Updated reservations from real-time listener:', updatedReservations.length);
      console.log('📊 Reservation statuses:', updatedReservations.map(r => `${r.id}: ${r.status}`).join(', '));
      setBookings(prevBookings => {
        // Keep regular bookings and update reservations
        const regularBookings = prevBookings.filter(booking => !booking.id.startsWith('reservation_'));
        console.log(`🔄 Merging ${regularBookings.length} bookings + ${updatedReservations.length} reservations = ${regularBookings.length + updatedReservations.length} total`);
        return [...regularBookings, ...updatedReservations];
      });
    }, (error) => {
      console.error('❌ Error in real-time reservations listener:', error);
      console.error('Error details:', {
        message: error.message,
        code: error.code,
        stack: error.stack
      });
    });

    // Set up real-time listener for blocked dates
    const unsubscribeBlockedDates = firebaseService.subscribeToBlockedDates(gym.id, (blockedDatesData) => {
      console.log('📡 Real-time blocked dates update received:', blockedDatesData.length, 'documents');
      setBlockedDates(blockedDatesData);
    });

    // Cleanup listeners on component unmount or gymId change
    return () => {
      console.log('🧹 Cleaning up real-time listeners');
      unsubscribeBookings();
      unsubscribeReservations();
      unsubscribeBlockedDates();
    };
  }, [user, gym.id]);

  // Real-time listener for operating hours changes
  useEffect(() => {
    if (!gym.id) return;

    console.log('🔄 Setting up real-time operating hours listener for gym:', gym.id);
    
    // Set up real-time listener for operating hours subcollection
    const operatingHoursRef = collection(db, COLLECTIONS.GYMS, gym.id, 'operatingHours');
    const unsubscribe = onSnapshot(operatingHoursRef, (snapshot) => {
      console.log('📡 Real-time operating hours update received:', snapshot.docs.length, 'documents');
      
      if (snapshot.docs.length > 0) {
        // Convert array of day documents to object
        const updatedHours: any = {};
        snapshot.docs.forEach(doc => {
          updatedHours[doc.id] = doc.data();
        });
        
        // Normalize the operating hours data structure
        const normalizedHours: any = {};
        Object.entries(updatedHours).forEach(([dayName, dayData]: [string, any]) => {
          normalizedHours[dayName.toLowerCase()] = {
            isOpen: dayData.isOpen !== false, // Default to true if not explicitly set to false
            openTime: dayData.openTime || dayData.open || '00:00',
            closeTime: dayData.closeTime || dayData.close || '23:59',
            notes: dayData.notes || ''
          };
        });
        
        console.log('✅ Updated operating hours from real-time listener:', normalizedHours);
        setOperatingHours(normalizedHours);
      } else {
        console.log('📅 No operating hours documents found, using fallback');
        // Fallback to gym.operatingHours or default
        if (gym.operatingHours && Object.keys(gym.operatingHours).length > 0) {
          setOperatingHours(gym.operatingHours);
        } else {
          const defaultHours = {
            monday: { isOpen: true, openTime: '00:00', closeTime: '23:59' },
            tuesday: { isOpen: true, openTime: '00:00', closeTime: '23:59' },
            wednesday: { isOpen: true, openTime: '00:00', closeTime: '23:59' },
            thursday: { isOpen: true, openTime: '00:00', closeTime: '23:59' },
            friday: { isOpen: true, openTime: '00:00', closeTime: '23:59' },
            saturday: { isOpen: true, openTime: '00:00', closeTime: '23:59' },
            sunday: { isOpen: true, openTime: '00:00', closeTime: '23:59' }
          };
          setOperatingHours(defaultHours);
        }
      }
    }, (error) => {
      console.error('❌ Error in real-time operating hours listener:', error);
      // Fallback to static loading on error
      loadOperatingHours();
    });

    // Cleanup listener on component unmount or gymId change
    return () => {
      console.log('🧹 Cleaning up real-time operating hours listener');
      unsubscribe();
    };
  }, [gym.id]);

  const loadOperatingHours = async () => {
    try {
      setOperatingHoursLoading(true);
      console.log('🕐 Loading operating hours for gym:', gym.id);
      
      // First try to get operating hours from Firebase subcollection
      const hours = await firebaseService.getOperatingHours(gym.id);
      console.log('✅ Loaded operating hours from Firebase subcollection:', hours);
      
      if (hours && Object.keys(hours).length > 0) {
        // Normalize the operating hours data structure
        const normalizedHours: any = {};
        
        // Process each day from the subcollection
        Object.entries(hours).forEach(([dayName, dayData]: [string, any]) => {
          normalizedHours[dayName.toLowerCase()] = {
            isOpen: dayData.isOpen !== false, // Default to true if not explicitly set to false
            openTime: dayData.openTime || dayData.open || '00:00',
            closeTime: dayData.closeTime || dayData.close || '23:59',
            notes: dayData.notes || ''
          };
        });
        
        setOperatingHours(normalizedHours);
        console.log('📅 Using normalized operating hours from Firebase:', normalizedHours);
        return;
      }
      
      // Fallback to gym.operatingHours if subcollection is empty
      if (gym.operatingHours && Object.keys(gym.operatingHours).length > 0) {
        console.log('📅 Using gym.operatingHours as fallback:', gym.operatingHours);
        setOperatingHours(gym.operatingHours);
        return;
      }
      
      // Final fallback: use default 24/7 hours
      const defaultHours = {
        monday: { isOpen: true, openTime: '00:00', closeTime: '23:59' },
        tuesday: { isOpen: true, openTime: '00:00', closeTime: '23:59' },
        wednesday: { isOpen: true, openTime: '00:00', closeTime: '23:59' },
        thursday: { isOpen: true, openTime: '00:00', closeTime: '23:59' },
        friday: { isOpen: true, openTime: '00:00', closeTime: '23:59' },
        saturday: { isOpen: true, openTime: '00:00', closeTime: '23:59' },
        sunday: { isOpen: true, openTime: '00:00', closeTime: '23:59' }
      };
      setOperatingHours(defaultHours);
      console.log('📅 Using default 24/7 operating hours as final fallback');
      
    } catch (error: any) {
      console.error('❌ Error loading operating hours:', error);
      
      // Error fallback: try gym.operatingHours first, then default
      if (gym.operatingHours && Object.keys(gym.operatingHours).length > 0) {
        console.log('📅 Using gym.operatingHours as error fallback:', gym.operatingHours);
        setOperatingHours(gym.operatingHours);
      } else {
        const defaultHours = {
          monday: { isOpen: true, openTime: '00:00', closeTime: '23:59' },
          tuesday: { isOpen: true, openTime: '00:00', closeTime: '23:59' },
          wednesday: { isOpen: true, openTime: '00:00', closeTime: '23:59' },
          thursday: { isOpen: true, openTime: '00:00', closeTime: '23:59' },
          friday: { isOpen: true, openTime: '00:00', closeTime: '23:59' },
          saturday: { isOpen: true, openTime: '00:00', closeTime: '23:59' },
          sunday: { isOpen: true, openTime: '00:00', closeTime: '23:59' }
        };
        setOperatingHours(defaultHours);
        console.log('📅 Using default 24/7 operating hours as error fallback');
      }
    } finally {
      setOperatingHoursLoading(false);
    }
  };

  const loadBookings = async () => {
    try {
      setLoading(true);
      
      if (!user) {
        console.log('User not authenticated, skipping booking load');
        setBookings([]);
        return;
      }
      
      if (!gym?.id) {
        console.log('No gym ID provided, skipping booking load');
        setBookings([]);
        return;
      }
      
      console.log('🔄 Loading bookings and reservations for gym:', gym.id);
      
      // Load bookings for this specific gym from Firebase
      const gymBookings = await firebaseService.getBookingsByGymId(gym.id);
      console.log('📅 Loaded bookings:', gymBookings.length);
      
      // Load reservations for this specific gym from Firebase
      const gymReservations = await firebaseService.getReservationsByGymId(gym.id);
      console.log('📅 Loaded reservations:', gymReservations.length);
      
      // Filter out cancelled and rejected bookings
      const filteredBookings = gymBookings.filter(booking => {
        if (!booking || !booking.status) return false;
        return booking.status !== 'cancelled' && booking.status !== 'rejected';
      });
      
      // Filter out expired and cancelled reservations
      const filteredReservations = gymReservations.filter(reservation => {
        if (!reservation || !reservation.status) return false;
        return reservation.status !== 'expired' && reservation.status !== 'cancelled';
      });
      
      // Convert reservations to booking format for availability calculation
      const reservationBookings: BookingData[] = filteredReservations.map(reservation => {
        // Validate required fields
        if (!reservation.id || !reservation.gymId || !reservation.date || !reservation.startTime || !reservation.endTime) {
          console.warn('⚠️ Invalid reservation data:', reservation);
          return null;
        }
        
        return {
          id: `reservation_${reservation.id}`,
          gymId: reservation.gymId,
          gymName: reservation.gymName || 'Gym',
          barangay: reservation.barangay || 'Barangay',
          barangayId: reservation.barangayId || 'BRGY001',
          date: reservation.date,
          startTime: reservation.startTime,
          endTime: reservation.endTime,
          startDateTime: `${reservation.date}T${reservation.startTime}:00`,
          endDateTime: `${reservation.date}T${reservation.endTime}:00`,
          status: reservation.status === 'confirmed' ? 'confirmed' : 'pending',
          userId: reservation.userId || '',
          userName: reservation.userName || 'User',
          userEmail: reservation.userEmail || '',
          userPhone: reservation.userPhone || '',
          userAddress: reservation.userAddress || '',
          amount: reservation.totalCost || 0,
          purpose: reservation.purpose || '',
          notes: reservation.notes || '',
          createdAt: reservation.createdAt || new Date(),
          updatedAt: reservation.updatedAt || new Date()
        };
      }).filter(booking => booking !== null) as BookingData[];
      
      // Combine bookings and reservations
      const allBookings = [...filteredBookings, ...reservationBookings];
      
      console.log(`✅ Loaded ${filteredBookings.length} bookings and ${reservationBookings.length} reservations for gym ${gym.id}`);
      setBookings(allBookings);
      
    } catch (error: any) {
      console.error('❌ Error in loadBookings:', error);
      console.error('Error details:', {
        message: error.message,
        code: error.code,
        stack: error.stack
      });
      setBookings([]);
    } finally {
      setLoading(false);
    }
  };

  const loadBlockedDates = async () => {
    try {
      if (!gym?.id) {
        console.log('No gym ID provided, skipping blocked dates load');
        setBlockedDates([]);
        return;
      }
      
      console.log('🔄 Loading blocked dates for gym:', gym.id);
      const blockedDatesData = await firebaseService.getBlockedDates(gym.id);
      console.log('📅 Loaded blocked dates:', blockedDatesData.length);
      setBlockedDates(blockedDatesData);
    } catch (error: any) {
      console.error('❌ Error loading blocked dates:', error);
      setBlockedDates([]);
    }
  };

  const generateTimeSlots = (dayHours: any): TimeSlot[] => {
    // Check if gym is open on this day
    if (!dayHours || dayHours.isOpen === false) {
      console.log('🚫 Gym is closed on this day:', dayHours);
      return [];
    }
    
    // Get opening and closing times with fallbacks
    const openTime = dayHours.openTime || dayHours.open || '00:00';
    const closeTime = dayHours.closeTime || dayHours.close || '23:59';
    
    console.log(`🕐 Generating time slots for ${openTime} - ${closeTime}`);
    
    // Parse time strings
    const [openHour, openMin] = openTime.split(':').map(Number);
    const [closeHour, closeMin] = closeTime.split(':').map(Number);
    
    // Convert to minutes for easier calculation
    const openMinutes = openHour * 60 + openMin;
    const closeMinutes = closeHour * 60 + closeMin;
    
    // Validate time range
    if (openMinutes >= closeMinutes) {
      console.log('⚠️ Invalid time range: open time is after or equal to close time');
      return [];
    }
    
    const slots: TimeSlot[] = [];
    const slotDuration = 30; // 30-minute slots
    
    // Generate time slots
    for (let minutes = openMinutes; minutes < closeMinutes; minutes += slotDuration) {
      const hour = Math.floor(minutes / 60);
      const min = minutes % 60;
      const timeString = `${hour.toString().padStart(2, '0')}:${min.toString().padStart(2, '0')}`;
      
      slots.push({
        time: timeString,
        isAvailable: true,
        isBooked: false
      });
    }
    
    console.log(`✅ Generated ${slots.length} time slots`);
    return slots;
  };

  const calculateAvailability = (date: Date, dayBookings: BookingData[], dayBlockedDates: any[] = []): DayAvailability => {
    try {
      const dayName = date.toLocaleDateString('en-US', { weekday: 'long' }).toLowerCase();
      const dayHours = operatingHours?.[dayName] || gym.operatingHours?.[dayName];
      
      console.log(`📅 Calculating availability for ${dayName}:`, dayHours);
      console.log(`📅 Day bookings count:`, dayBookings.length);
      
      // If gym is closed on this day, return unavailable
      if (dayHours && dayHours.isOpen === false) {
        console.log('📅 Gym is closed on this day');
        return {
          status: 'closed',
          availableSlots: 0,
          totalSlots: 0,
          timeSlots: []
        };
      }
      
      // If no operating hours configured, provide default 24/7 availability
      if (!dayHours) {
        console.log('📅 No operating hours configured, using 24/7 default');
        // Generate default time slots for 24/7 availability
        const defaultTimeSlots: TimeSlot[] = [];
        for (let hour = 0; hour < 24; hour++) {
          for (let minute = 0; minute < 60; minute += 30) {
            const timeString = `${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`;
            defaultTimeSlots.push({
              time: timeString,
              isAvailable: true,
              isBooked: false
            });
          }
        }
        
        return { 
          status: 'available', 
          availableSlots: 48, // 24 hours * 2 (30-min slots)
          totalSlots: 48, 
          timeSlots: defaultTimeSlots
        };
      }
    
    // Check if gym is explicitly closed on this day
    if (dayHours.isOpen === false) {
      console.log('🚫 Gym is explicitly closed on this day');
      return { 
        status: 'closed', 
        availableSlots: 0, 
        totalSlots: 0, 
        timeSlots: [] 
      };
    }
    
    // Generate time slots based on operating hours
    const timeSlots = generateTimeSlots(dayHours);
    const totalSlots = timeSlots.length;
    
    if (totalSlots === 0) {
      console.log('⚠️ No time slots generated, marking as unavailable');
      return {
        status: 'unavailable',
        availableSlots: 0,
        totalSlots: 0,
        timeSlots: []
      };
    }
    
      // Mark booked time slots with improved conflict detection
      // Also check for time-based blocked dates
      const dateString = formatDateLocal(date);
      const relevantBlockedDates = dayBlockedDates.filter(bd => bd.date === dateString);
      
    const updatedTimeSlots = timeSlots.map(slot => {
        try {
          // First check if this slot is blocked by a time-based block
          let isBlocked = false;
          for (const blocked of relevantBlockedDates) {
            // If no startTime, entire day is blocked (shouldn't happen here, but check anyway)
            if (!blocked.startTime) {
              isBlocked = true;
              break;
            }
            
            // If startTime exists, check if this slot is after the blocked start time
            const timeToMinutes = (time: string): number => {
              const [hours, minutes] = time.split(':').map(Number);
              return hours * 60 + minutes;
            };
            
            const blockedStart = timeToMinutes(blocked.startTime);
            const slotStart = timeToMinutes(slot.time);
            
            // Block applies from startTime onwards
            if (slotStart >= blockedStart) {
              isBlocked = true;
              console.log(`🚫 Slot ${slot.time} is BLOCKED (blocked from ${blocked.startTime})`);
              break;
            }
          }
          
          // If blocked, mark as unavailable
          if (isBlocked) {
            return {
              ...slot,
              isBooked: false,
              isBlocked: true,
              isAvailable: false,
              isReservation: false
            };
          }
          
          // Check for booking conflicts
          const overlappingBooking = dayBookings.find(booking => {
            try {
              // Extract time from either startTime/endTime or startDateTime/endDateTime
              let bookingStart: string | undefined;
              let bookingEnd: string | undefined;
              
              if (booking.startTime && booking.endTime) {
                // Use direct time fields if available
                bookingStart = booking.startTime;
                bookingEnd = booking.endTime;
              } else if (booking.startDateTime && booking.endDateTime) {
                // Extract time from datetime fields
                bookingStart = booking.startDateTime.split('T')[1]?.split('.')[0];
                bookingEnd = booking.endDateTime.split('T')[1]?.split('.')[0];
              }
              
              if (!bookingStart || !bookingEnd) {
                console.warn('⚠️ Invalid booking time data:', { 
                  bookingStart, 
                  bookingEnd, 
                  bookingId: booking.id,
                  hasStartTime: !!booking.startTime,
                  hasEndTime: !!booking.endTime,
                  hasStartDateTime: !!booking.startDateTime,
                  hasEndDateTime: !!booking.endDateTime
                });
                return false;
              }
              
              // Normalize time format to HH:MM for comparison
              const normalizeTime = (time: string) => {
                // Remove seconds if present (e.g., "10:30:00" -> "10:30")
                return time.split(':').slice(0, 2).join(':');
              };
              
              const normalizedBookingStart = normalizeTime(bookingStart);
              const normalizedBookingEnd = normalizeTime(bookingEnd);
              
              // Check if this time slot overlaps with any booking
              const slotStart = slot.time;
              const slotEnd = addMinutesToTime(slot.time, 30);
              
              const overlaps = timeOverlaps(slotStart, slotEnd, normalizedBookingStart, normalizedBookingEnd);
              
              if (overlaps) {
                console.log(`🔴 CONFLICT FOUND: Slot ${slotStart}-${slotEnd} overlaps with ${booking.id.startsWith('reservation_') ? 'RESERVATION' : 'BOOKING'} ${normalizedBookingStart}-${normalizedBookingEnd} (${booking.id}) [Status: ${booking.status}]`);
              }
              
              return overlaps;
            } catch (bookingError) {
              console.error('❌ Error checking booking conflict:', bookingError);
              return false;
            }
          });
          
          const isBooked = !!overlappingBooking;
          const isReservation = overlappingBooking?.id?.startsWith('reservation_');
      
      if (isBooked) {
        console.log(`📍 Marking slot ${slot.time} as BOOKED (${isReservation ? 'Reservation' : 'Booking'}: ${overlappingBooking?.id})`);
      }
      
      return {
        ...slot,
        isBooked,
        isBlocked: false,
            isAvailable: !isBooked && !isBlocked,
            isReservation,
            bookingId: overlappingBooking?.id,
            bookingStatus: overlappingBooking?.status
          };
        } catch (slotError) {
          console.error('❌ Error processing time slot:', slotError);
          return {
            ...slot,
            isBooked: false,
            isBlocked: false,
            isAvailable: true,
            isReservation: false
          };
        }
    });
    
    const availableSlots = updatedTimeSlots.filter(slot => slot.isAvailable).length;
    
    const status = availableSlots > 0 ? 'available' : 'unavailable';
    console.log(`✅ Availability calculated: ${availableSlots}/${totalSlots} slots available (${status})`);
    
    return {
      status,
      availableSlots,
      totalSlots,
      timeSlots: updatedTimeSlots
    };
    } catch (error) {
      console.error('❌ Error in calculateAvailability:', error);
      return {
        status: 'unavailable',
        availableSlots: 0,
        totalSlots: 0,
        timeSlots: []
      };
    }
  };

  const addMinutesToTime = (time: string, minutes: number): string => {
    const [hour, min] = time.split(':').map(Number);
    const totalMinutes = hour * 60 + min + minutes;
    const newHour = Math.floor(totalMinutes / 60);
    const newMin = totalMinutes % 60;
    return `${newHour.toString().padStart(2, '0')}:${newMin.toString().padStart(2, '0')}`;
  };

  const timeOverlaps = (start1: string, end1: string, start2: string, end2: string): boolean => {
    const timeToMinutes = (time: string) => {
      const [hour, min] = time.split(':').map(Number);
      return hour * 60 + min;
    };
    
    const s1 = timeToMinutes(start1);
    const e1 = timeToMinutes(end1);
    const s2 = timeToMinutes(start2);
    const e2 = timeToMinutes(end2);
    
    return s1 < e2 && s2 < e1;
  };

  const calendarDays = useMemo(() => {
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();
    
    const firstDay = new Date(year, month, 1);
    const startDate = new Date(firstDay);
    // Go back to the start of the week (Sunday) to ensure proper calendar layout
    startDate.setDate(startDate.getDate() - firstDay.getDay());
    
    
    const days = [];
    const now = new Date();
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    // Check if today is past gym closing hours
    const isTodayPastClosing = () => {
      const dayName = now.toLocaleDateString('en-US', { weekday: 'long' }).toLowerCase();
      const dayHours = operatingHours?.[dayName] || gym.operatingHours?.[dayName];
      
      // If no operating hours configured, allow booking for today
      if (!dayHours) {
        return false; // Allow booking if no hours configured
      }
      
      // Only mark as past closing if explicitly closed
      if (dayHours.isOpen === false) {
        return true; // Gym is explicitly closed today
      }
      
      // If gym is open but no closing time specified, allow booking
      if (!dayHours.closeTime) {
        return false; // Allow booking if no closing time specified
      }
      
      // Check if current time is past closing time
      const currentTime = now.getHours() * 60 + now.getMinutes();
      const closingTime = parseInt(dayHours.closeTime.split(':')[0]) * 60 + parseInt(dayHours.closeTime.split(':')[1]);
      
      return currentTime >= closingTime;
    };
    
    // Generate exactly 42 days (6 weeks) to ensure proper calendar layout
    for (let i = 0; i < 42; i++) {
      const date = new Date(startDate);
      date.setDate(startDate.getDate() + i);
      
      
      const dayBookings = bookings.filter(booking => {
        const bookingDate = new Date(booking.date || booking.startDateTime?.split('T')[0] || '');
        return bookingDate.toDateString() === date.toDateString();
      });
      
      const dateString = formatDateLocal(date);
      const dayBlockedDates = blockedDates.filter(bd => bd.date === dateString);
      const availability = calculateAvailability(date, dayBookings, dayBlockedDates);
      
      // Check if gym is closed on this day
      const dayName = date.toLocaleDateString('en-US', { weekday: 'long' }).toLowerCase();
      const dayHours = operatingHours?.[dayName] || gym.operatingHours?.[dayName];
      // Only mark as closed if explicitly set to closed (isOpen === false), not if operating hours are missing
      const isClosed = dayHours && dayHours.isOpen === false;
      
      // Check if date is in selected range
      const isInRange = selectedDateRange && 
        dateString >= selectedDateRange.startDate && 
        dateString <= selectedDateRange.endDate;
      
      const isRangeStart = selectedDateRange && dateString === selectedDateRange.startDate;
      const isRangeEnd = selectedDateRange && dateString === selectedDateRange.endDate;
      
      // Check if date is in hovered range (for range selection preview)
      const isInHoverRange = hoveredDate && selectedDateRange && isSelectingRange && 
        ((dateString >= selectedDateRange.startDate && dateString <= hoveredDate) ||
         (dateString >= hoveredDate && dateString <= selectedDateRange.startDate));
      
      // Check if date is part of weekly booking pattern
      let isWeeklyBookingDate = false;
      let isWeeklyBookingStart = false;
      let isWeeklyBookingEnd = false;
      
      if (isWeeklyBooking && selectedDate && weeklyEndDate) {
        const startDate = new Date(selectedDate);
        const endDate = new Date(weeklyEndDate);
        const currentDate = new Date(dateString);
        
        // Check if current date is within the weekly booking range
        if (currentDate >= startDate && currentDate <= endDate) {
          // Check if it's a weekly interval (same day of week as start date)
          const startDayOfWeek = startDate.getDay();
          const currentDayOfWeek = currentDate.getDay();
          
          if (startDayOfWeek === currentDayOfWeek) {
            isWeeklyBookingDate = true;
            if (dateString === selectedDate) {
              isWeeklyBookingStart = true;
            }
            if (dateString === weeklyEndDate) {
              isWeeklyBookingEnd = true;
            }
          }
        }
      }
      
      // Check if date is part of whole day booking pattern
      let isWholeDayBookingHighlighted = false;
      
      if (isWholeDayBooking && wholeDayType === 'dayOfWeek' && selectedDayOfWeek && wholeDayMonth) {
        const currentDate = new Date(dateString);
        const currentDayOfWeek = currentDate.toLocaleDateString('en-US', { weekday: 'long' }).toLowerCase();
        const currentMonth = `${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, '0')}`;
        
        if (currentDayOfWeek === selectedDayOfWeek && currentMonth === wholeDayMonth) {
          isWholeDayBookingHighlighted = true;
        }
      } else if (isWholeDayBooking && wholeDayType === 'specificDate' && selectedDateRange) {
        const currentDate = new Date(dateString);
        const startDate = new Date(selectedDateRange.startDate);
        const endDate = new Date(selectedDateRange.endDate);
        
        if (currentDate >= startDate && currentDate <= endDate) {
          isWholeDayBookingHighlighted = true;
        }
      }
      
      // More accurate past date detection - only mark as past if it's before today (not including today)
      const isPast = date < today && date.toDateString() !== today.toDateString();
      
      // Check for blocked dates - distinguish between full-day and time-based blocks
      // (dayBlockedDates was already declared above at line 896, reuse it)
      // Only mark as blocked if it's a full-day block (no startTime means entire day is blocked)
      // Time-based blocks should not prevent date selection - they only block specific time slots
      const isBlocked = dayBlockedDates.some(bd => !bd.startTime);
      // Check if there are time-based blocks (partial blocks)
      const hasTimeBasedBlocks = dayBlockedDates.some(bd => bd.startTime);
      
      days.push({
        date,
        isCurrentMonth: date.getMonth() === month,
        isToday: date.toDateString() === today.toDateString(),
        isSelected: selectedDate === dateString,
        isPast: isPast,
        isBlocked: isBlocked, // Only true for full-day blocks
        hasTimeBasedBlocks: hasTimeBasedBlocks, // True if there are time-based blocks
        availability: availability.status,
        availableSlots: availability.availableSlots,
        totalSlots: availability.totalSlots,
        timeSlots: availability.timeSlots,
        isClosed,
        // Range selection properties
        isInRange: isInRange || isInHoverRange,
        isRangeStart,
        isRangeEnd,
        // Weekly booking properties
        isWeeklyBookingDate,
        isWeeklyBookingStart,
        isWeeklyBookingEnd,
        // Whole day booking properties
        isWholeDayBookingHighlighted
      });
      
    }
    
    return days;
  }, [currentMonth, bookings, selectedDate, operatingHours, gym.operatingHours, selectedDateRange, hoveredDate, isSelectingRange, isWeeklyBooking, weeklyEndDate, isWholeDayBooking, wholeDayType, selectedDayOfWeek, wholeDayMonth, blockedDates]);

  // Validate date against booking configuration
  const validateDateSelection = async (date: Date): Promise<{isValid: boolean, reason?: string}> => {
    if (!bookingConfig) {
      return { isValid: true }; // Allow if no config loaded yet
    }

    try {
      const dateString = formatDateLocal(date);
      const advanceValidation = await bookingConfigService.validateAdvanceBooking(dateString);
      
      if (!advanceValidation.canBook) {
        return { 
          isValid: false, 
          reason: advanceValidation.reason || 'Invalid booking date' 
        };
      }

      return { isValid: true };
    } catch (error) {
      console.error('❌ Error validating date selection:', error);
      return { isValid: true }; // Allow on error to avoid blocking user
    }
  };

  const handleDateClick = async (date: Date) => {
    console.log('📅 Date clicked:', date);
    
    // Create a new date object for today without time to avoid timezone issues
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    // Create a clean date object for comparison (remove time component)
    const clickedDate = new Date(date);
    clickedDate.setHours(0, 0, 0, 0);
    
    console.log('📅 Today:', today);
    console.log('📅 Clicked date:', clickedDate);
    console.log('📅 Date < today?', clickedDate < today);
    
    // Check if date is in the past (only block if it's actually yesterday or earlier)
    if (clickedDate < today) {
      console.log('❌ Date is in the past, blocking selection');
      Alert.alert(
        'Invalid Date',
        'Please select a date from today onwards.',
        [{ text: 'OK' }]
      );
      return;
    }

    // Validate against booking configuration
    setIsValidating(true);
    const validation = await validateDateSelection(date);
    setIsValidating(false);

    if (!validation.isValid) {
      console.log('❌ Date validation failed:', validation.reason);
      Alert.alert(
        'Invalid Date',
        validation.reason || 'This date is not available for booking.',
        [{ text: 'OK' }]
      );
      return;
    }
    
    // Check if the gym is open on this day
    const dayName = date.toLocaleDateString('en-US', { weekday: 'long' }).toLowerCase();
    const dayHours = operatingHours?.[dayName] || gym.operatingHours?.[dayName];
    
    console.log('📅 Day name:', dayName);
    console.log('📅 Day hours:', dayHours);
    console.log('📅 Operating hours:', operatingHours);
    
    // Only block selection if explicitly marked as closed AND we have operating hours data
    if (dayHours && dayHours.isOpen === false) {
      console.log('❌ Gym is explicitly closed on this day, blocking selection');
      Alert.alert(
        'Gym Closed',
        `The gym is closed on ${dayName}. Please select a different date.`,
        [{ text: 'OK' }]
      );
      return;
    }
    
    // Check if date is blocked (full day or time-based)
    const dateString = formatDateLocal(date);
    const dayBlockedDates = blockedDates.filter(bd => bd.date === dateString);
    
    // Check if entire day is blocked (no startTime means full day block)
    const isFullyBlocked = dayBlockedDates.some(bd => !bd.startTime);
    
    if (isFullyBlocked) {
      console.log('❌ Date is fully blocked, showing blocked dates modal');
      // Get all blocked dates and show them in modal
      const allBlockedDates: BlockedDateInfo[] = dayBlockedDates.map(bd => ({
        id: bd.id,
        date: bd.date,
        reason: bd.reason || 'No reason provided',
        blockedBy: bd.blockedBy || 'Admin',
        startTime: bd.startTime,
        createdAt: bd.createdAt,
      }));
      setModalBlockedDates(allBlockedDates);
      setShowBlockedDatesModal(true);
      return;
    }
    
    // Check availability and warn user if date is fully booked or has limited slots
    const dayBookings = bookings.filter(booking => {
      const bookingDate = new Date(booking.date || booking.startDateTime?.split('T')[0] || '');
      return bookingDate.toDateString() === date.toDateString();
    });
    
    // Calculate availability (this will account for time-based blocks in the time slots)
    const availability = calculateAvailability(date, dayBookings, dayBlockedDates);
    
    // If there are time-based blocks, inform user but allow date selection immediately
    const timeBasedBlocks = dayBlockedDates.filter(bd => bd.startTime);
    if (timeBasedBlocks.length > 0) {
      const blockedTimes = timeBasedBlocks.map(bd => bd.startTime).filter(Boolean).join(', ');
      console.log('⚠️ Date has time-based blocks, allowing date selection');
      
      // Show informative message about partial blocks (non-blocking)
      // But proceed with date selection immediately
      Alert.alert(
        'ℹ️ Partial Block Notice',
        `This date has some time slots blocked starting from ${blockedTimes}.\n\nYou can still book this date, but blocked time slots will not be available for selection.`,
        [{ text: 'OK' }] // Non-blocking alert - just inform the user
      );
    }
    
    console.log('✅ Date selection allowed, dateString:', dateString);
    
    // Always proceed with date selection (whether there are time-based blocks or not)
    // The availability calculation already accounts for blocked time slots
    finalizeDateSelection(dateString, availability);
  };
  
  // Helper function to finalize date selection
  const finalizeDateSelection = (dateString: string, availability: DayAvailability) => {
    if (enableDateRange && onDateRangeSelect) {
      // Handle date range selection
      if (!selectedDateRange) {
        // Start selecting range
        onDateRangeSelect({ startDate: dateString, endDate: dateString });
        setIsSelectingRange(true);
      } else if (isSelectingRange) {
        // Complete range selection
        if (dateString < selectedDateRange.startDate) {
          // If clicked date is before start date, make it the new start date
          onDateRangeSelect({ startDate: dateString, endDate: selectedDateRange.startDate });
        } else {
          // Complete the range
          onDateRangeSelect({ startDate: selectedDateRange.startDate, endDate: dateString });
        }
        setIsSelectingRange(false);
      } else {
        // Start new range selection
        onDateRangeSelect({ startDate: dateString, endDate: dateString });
        setIsSelectingRange(true);
      }
    } else {
      // Handle single date selection
      onDateSelect(dateString);
    }
    
    // Set availability for selected date
    setSelectedDateAvailability(availability);
  };

  // Check conflicts for all days in a date range
  const checkDateRangeConflicts = (startDate: string, endDate: string, startTime: string, endTime: string): { hasConflicts: boolean; conflictingDays: Array<{ date: string; reason: string }> } => {
    const conflictingDays: Array<{ date: string; reason: string }> = [];
    
    try {
      const start = new Date(startDate);
      const end = new Date(endDate);
      
      // Iterate through each day in the range
      for (let currentDate = new Date(start); currentDate <= end; currentDate.setDate(currentDate.getDate() + 1)) {
        const dateString = formatDateLocal(currentDate);
        
        // Check if date is blocked
        const isBlocked = blockedDates.some(blockedDate => blockedDate.date === dateString);
        if (isBlocked) {
          const blockedDate = blockedDates.find(bd => bd.date === dateString);
          conflictingDays.push({
            date: dateString,
            reason: `Blocked: ${blockedDate?.reason || 'Gym unavailable'}`
          });
          continue;
        }
        
        // Check if gym is closed on this day
        const dayName = currentDate.toLocaleDateString('en-US', { weekday: 'long' }).toLowerCase();
        const dayHours = operatingHours?.[dayName] || gym.operatingHours?.[dayName];
        if (dayHours && dayHours.isOpen === false) {
          conflictingDays.push({
            date: dateString,
            reason: 'Gym is closed on this day'
          });
          continue;
        }
        
        // Check if time is within operating hours
        if (dayHours && dayHours.isOpen !== false) {
          const openTime = dayHours.openTime || dayHours.open || '00:00';
          const closeTime = dayHours.closeTime || dayHours.close || '23:59';
          
          if (startTime < openTime || endTime > closeTime) {
            conflictingDays.push({
              date: dateString,
              reason: `Outside operating hours (${formatTimeTo12Hour(openTime)} - ${formatTimeTo12Hour(closeTime)})`
            });
            continue;
          }
        }
        
        // Check for conflicts with existing bookings
        const dayBookings = bookings.filter(booking => {
          const bookingDate = new Date(booking.date || booking.startDateTime?.split('T')[0] || '');
          return bookingDate.toDateString() === currentDate.toDateString();
        });
        
        // Check if the time range conflicts with any booking
        for (const booking of dayBookings) {
          let bookingStart: string | undefined;
          let bookingEnd: string | undefined;
          
          if (booking.startTime && booking.endTime) {
            bookingStart = booking.startTime;
            bookingEnd = booking.endTime;
          } else if (booking.startDateTime && booking.endDateTime) {
            bookingStart = booking.startDateTime.split('T')[1]?.split('.')[0];
            bookingEnd = booking.endDateTime.split('T')[1]?.split('.')[0];
          }
          
          if (bookingStart && bookingEnd) {
            const normalizeTime = (time: string) => time.split(':').slice(0, 2).join(':');
            const normalizedBookingStart = normalizeTime(bookingStart);
            const normalizedBookingEnd = normalizeTime(bookingEnd);
            const normalizedStartTime = normalizeTime(startTime);
            const normalizedEndTime = normalizeTime(endTime);
            
            if (timeOverlaps(normalizedStartTime, normalizedEndTime, normalizedBookingStart, normalizedBookingEnd)) {
              const isReservation = booking.id?.startsWith('reservation_') || false;
              const conflictType = isReservation ? 'reservation' : 'booking';
              conflictingDays.push({
                date: dateString,
                reason: `Conflicts with existing ${conflictType} (${formatTimeTo12Hour(normalizedBookingStart)} - ${formatTimeTo12Hour(normalizedBookingEnd)})`
              });
              break; // Found a conflict for this day, no need to check other bookings
            }
          }
        }
      }
      
      return {
        hasConflicts: conflictingDays.length > 0,
        conflictingDays
      };
    } catch (error) {
      console.error('❌ Error checking date range conflicts:', error);
      return { hasConflicts: false, conflictingDays: [] };
    }
  };

  // Validate time slot against booking configuration
  const validateTimeSlot = async (time: string): Promise<{isValid: boolean, reason?: string}> => {
    if (!bookingConfig || !selectedDate) {
      return { isValid: true };
    }

    try {
      // Calculate duration (assuming 1 hour for now, this could be enhanced)
      const duration = 1; // Default duration
      const durationValidation = await bookingConfigService.validateBookingDuration(duration);
      
      if (!durationValidation.isValid) {
        return { 
          isValid: false, 
          reason: durationValidation.errors.join(', ') 
        };
      }

      return { isValid: true };
    } catch (error) {
      console.error('❌ Error validating time slot:', error);
      return { isValid: true };
    }
  };

  const handleTimeSlotClick = async (time: string) => {
    if (onTimeSlotSelect) {
      console.log('🕐 Time slot clicked:', time);
      
      // Validate time format
      if (!time || !time.match(/^\d{2}:\d{2}$/)) {
        console.error('❌ Invalid time format:', time);
        Alert.alert(
          'Invalid Time Format',
          'Please select a valid time slot.',
          [{ text: 'OK' }]
        );
        return;
      }
      
      // If date range is selected, check conflicts for all days in the range
      if (enableDateRange && selectedDateRange && selectedDateRange.startDate !== selectedDateRange.endDate) {
        // For date range, we need to calculate end time (default 1 hour duration)
        const [hour, minute] = time.split(':').map(Number);
        const endTimeHour = (hour + 1) % 24;
        const endTime = `${endTimeHour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`;
        
        const rangeConflictCheck = checkDateRangeConflicts(
          selectedDateRange.startDate,
          selectedDateRange.endDate,
          time,
          endTime
        );
        
        if (rangeConflictCheck.hasConflicts) {
          const conflictingDaysCount = rangeConflictCheck.conflictingDays.length;
          const daysInRange = Math.ceil((new Date(selectedDateRange.endDate).getTime() - new Date(selectedDateRange.startDate).getTime()) / (1000 * 60 * 60 * 24)) + 1;
          
          let conflictMessage = `This time slot (${formatTimeTo12Hour(time)}) has conflicts on ${conflictingDaysCount} of ${daysInRange} selected day${daysInRange > 1 ? 's' : ''}:\n\n`;
          
          // Show first 5 conflicting days
          const displayConflicts = rangeConflictCheck.conflictingDays.slice(0, 5);
          displayConflicts.forEach((conflict, index) => {
            const conflictDate = new Date(conflict.date);
            conflictMessage += `• ${conflictDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}: ${conflict.reason}\n`;
          });
          
          if (conflictingDaysCount > 5) {
            conflictMessage += `\n... and ${conflictingDaysCount - 5} more day${conflictingDaysCount - 5 > 1 ? 's' : ''} with conflicts.`;
          }
          
          conflictMessage += '\n\nPlease select a different time slot or adjust your date range.';
          
          Alert.alert(
            '⚠️ Date Range Conflict',
            conflictMessage,
            [{ text: 'OK' }]
          );
          return;
        }
      }
      
      // Check for conflicts BEFORE allowing selection (for single date)
      if (selectedDate) {
        const [hour, minute] = time.split(':').map(Number);
        const conflict = checkTimeConflict(hour, minute);
        
        if (!conflict.isAvailable) {
          console.log('❌ Time slot conflict detected:', conflict);
          
          // Prepare user-friendly conflict message
          let conflictMessage = '';
          let conflictTitle = 'Time Slot Unavailable';
          
          if (conflict.conflictType === 'blocked_time' || conflict.conflictType === 'blocked_date') {
            // Get blocked date info for better error message
            if (selectedDate) {
              const dateString = formatDateLocal(new Date(selectedDate));
              const dayBlockedDates = blockedDates.filter(bd => bd.date === dateString);
              const relevantBlock = dayBlockedDates.find(bd => {
                if (!bd.startTime) return true; // Full day block
                const timeToMinutes = (timeStr: string): number => {
                  const [hours, minutes] = timeStr.split(':').map(Number);
                  return hours * 60 + minutes;
                };
                return timeToMinutes(time) >= timeToMinutes(bd.startTime);
              });
              
              if (relevantBlock) {
                conflictTitle = '⛔ Time Slot Blocked';
                if (relevantBlock.startTime) {
                  conflictMessage = `This time slot (${formatTimeTo12Hour(time)}) is blocked.\n\nThe gym is blocked from ${relevantBlock.startTime} onwards on this date.\n\nReason: ${relevantBlock.reason || 'No reason provided'}\n\nPlease select a time slot before ${relevantBlock.startTime}.`;
                } else {
                  conflictMessage = `This date is fully blocked.\n\nReason: ${relevantBlock.reason || 'No reason provided'}\n\nPlease select a different date.`;
                }
              } else {
                conflictTitle = '⛔ Time Slot Blocked';
                conflictMessage = `This time slot (${formatTimeTo12Hour(time)}) is blocked. Please select a different time slot.`;
              }
            } else {
              conflictTitle = '⛔ Time Slot Blocked';
              conflictMessage = `This time slot (${formatTimeTo12Hour(time)}) is blocked. Please select a different time slot.`;
            }
          } else if (conflict.isBooked) {
            const conflictType = conflict.isReservation ? 'reservation' : 'booking';
            conflictTitle = conflict.isReservation ? '⏰ Reservation Conflict' : '📅 Booking Conflict';
            conflictMessage = `This time slot (${formatTimeTo12Hour(time)}) is already ${conflictType === 'reservation' ? 'reserved' : 'booked'}.\n\nPlease select a different time slot.`;
          } else if (conflict.conflictType === 'invalid_end_time') {
            conflictTitle = 'Invalid Time Selection';
            conflictMessage = 'End time must be after start time.';
          } else {
            conflictTitle = 'Time Slot Unavailable';
            conflictMessage = 'This time slot is not available. It may be outside operating hours or fully booked.';
          }
          
          Alert.alert(
            conflictTitle,
            conflictMessage,
            [{ text: 'OK' }]
          );
          return;
        }
      }
      
      // Check if time is within operating hours
      if (selectedDate && operatingHours) {
        const dayName = new Date(selectedDate).toLocaleDateString('en-US', { weekday: 'long' }).toLowerCase();
        const dayHours = operatingHours[dayName];
        
        if (dayHours && dayHours.isOpen !== false) {
          const openTime = dayHours.openTime || dayHours.open || '00:00';
          const closeTime = dayHours.closeTime || dayHours.close || '23:59';
          
          if (time < openTime || time > closeTime) {
            console.warn('⚠️ Selected time is outside operating hours:', { time, openTime, closeTime });
            Alert.alert(
              'Outside Operating Hours',
              `The selected time ${formatTimeTo12Hour(time)} is outside the gym's operating hours (${formatTimeTo12Hour(openTime)} - ${formatTimeTo12Hour(closeTime)}).\n\nPlease select a time within operating hours.`,
              [{ text: 'OK' }]
            );
            return;
          }
        }
      }

      // Validate against booking configuration
      const validation = await validateTimeSlot(time);
      if (!validation.isValid) {
        console.log('❌ Time slot validation failed:', validation.reason);
        Alert.alert(
          'Invalid Time',
          validation.reason || 'This time slot is not available.',
          [{ text: 'OK' }]
        );
        return;
      }
      
      // Pass the raw time string to the parent component
      // Let the parent component handle duration calculation and formatting
      onTimeSlotSelect(time);
    }
  };

  const handleEndTimeClick = (time: string) => {
    if (onEndTimeSelect) {
      onEndTimeSelect(time);
    }
  };

  const clearDateRange = () => {
    if (onDateRangeSelect) {
      onDateRangeSelect(null);
    }
    setIsSelectingRange(false);
    setHoveredDate(null);
  };

  const formatTimeTo12Hour = (time: string): string => {
    const [hour, minute] = time.split(':').map(Number);
    const period = hour >= 12 ? 'PM' : 'AM';
    const displayHour = hour === 0 ? 12 : hour > 12 ? hour - 12 : hour;
    return `${displayHour}:${minute.toString().padStart(2, '0')} ${period}`;
  };

  // Generate hour options (0-23)
  const generateHourOptions = (): number[] => {
    return Array.from({ length: 24 }, (_, i) => i);
  };

  // Generate minute options (0-59)
  const generateMinuteOptions = (): number[] => {
    return Array.from({ length: 60 }, (_, i) => i);
  };

  // Generate minute options (0-59) - all minutes
  const generateMinuteOptionsAll = (): number[] => {
    return Array.from({ length: 60 }, (_, i) => i);
  };

  // Check if a specific time has conflicts
  const checkTimeConflict = (hour: number, minute: number): { isAvailable: boolean, isBooked: boolean, isReservation: boolean, conflictType?: string } => {
    try {
      // Early return if required data is not available
      if (!selectedDate) {
        console.log('⚠️ No selectedDate in checkTimeConflict - returning unavailable');
        return { isAvailable: false, isBooked: false, isReservation: false };
      }
      
      if (!operatingHours) {
        console.log('⚠️ No operatingHours in checkTimeConflict - returning unavailable');
        return { isAvailable: false, isBooked: false, isReservation: false };
      }
      
      const dayName = new Date(selectedDate).toLocaleDateString('en-US', { weekday: 'long' }).toLowerCase();
      const dayHours = operatingHours[dayName];
      
      if (!dayHours || !dayHours.isOpen) {
        console.log('⚠️ Gym is closed on this day:', dayName);
        return { isAvailable: false, isBooked: false, isReservation: false };
      }
      
      const timeString = `${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`;
      const openTime = dayHours.openTime || dayHours.open || '00:00';
      const closeTime = dayHours.closeTime || dayHours.close || '23:59';
      
      // Check if time is within operating hours
      const isWithinHours = timeString >= openTime && timeString <= closeTime;
      
      if (!isWithinHours) {
        console.log(`⚠️ Time ${timeString} is outside operating hours ${openTime}-${closeTime}`);
        return { isAvailable: false, isBooked: false, isReservation: false };
      }
      
      // Basic validation: Check if end time is before or same as start time
      if (isSelectingStartTime === false && customStartTime) {
        try {
          const [startHour, startMinute] = customStartTime.split(':').map(Number);
          const currentTimeMinutes = hour * 60 + minute;
          const startTimeMinutes = startHour * 60 + startMinute;
          
          if (currentTimeMinutes <= startTimeMinutes) {
            console.log(`⚠️ End time ${timeString} is before or same as start time ${customStartTime}`);
            return { 
              isAvailable: false, 
              isBooked: false, 
              isReservation: false,
              conflictType: 'invalid_end_time'
            };
          }
        } catch (validationError) {
          console.error('❌ Error in end time validation:', validationError);
        }
      }
      
      // Get bookings for this date with improved filtering
      const dayBookings = bookings.filter(booking => {
        try {
          if (!booking || !booking.date) return false;
          
          const bookingDate = new Date(booking.date);
          const selectedDateObj = new Date(selectedDate);
          
          if (isNaN(bookingDate.getTime()) || isNaN(selectedDateObj.getTime())) {
            console.warn('⚠️ Invalid date in booking:', booking);
            return false;
          }
          
          return bookingDate.toDateString() === selectedDateObj.toDateString();
        } catch (filterError) {
          console.error('❌ Error filtering bookings:', filterError);
          return false;
        }
      });
      
      console.log(`🔍 Checking conflicts for ${timeString} against ${dayBookings.length} bookings`);
      
      // Check for time-based blocked dates
      if (selectedDate) {
        const dateString = formatDateLocal(new Date(selectedDate));
        const dayBlockedDates = blockedDates.filter(bd => bd.date === dateString);
        
        for (const blocked of dayBlockedDates) {
          // If no startTime, entire day is blocked (should have been caught earlier, but double-check)
          if (!blocked.startTime) {
            console.log(`❌ Time ${timeString} is blocked - entire day is blocked`);
            return { 
              isAvailable: false, 
              isBooked: false, 
              isReservation: false,
              conflictType: 'blocked_date'
            };
          }
          
          // If startTime exists, check if this time slot is after the blocked start time
          const timeToMinutes = (time: string): number => {
            const [hours, minutes] = time.split(':').map(Number);
            return hours * 60 + minutes;
          };
          
          const blockedStart = timeToMinutes(blocked.startTime);
          const slotStart = timeToMinutes(timeString);
          const slotEnd = slotStart + 30; // 30-minute slot duration
          
          // Block applies from startTime onwards, so if slot overlaps with blocked time, it's blocked
          if (slotStart >= blockedStart) {
            console.log(`❌ Time ${timeString} is blocked - blocked from ${blocked.startTime} onwards`);
            return { 
              isAvailable: false, 
              isBooked: false, 
              isReservation: false,
              conflictType: 'blocked_time'
            };
          }
        }
      }
      
      // Check for conflicts with existing bookings
      for (const booking of dayBookings) {
        try {
          // Extract time from either startTime/endTime or startDateTime/endDateTime
          let bookingStart: string | undefined;
          let bookingEnd: string | undefined;
          
          if (booking.startTime && booking.endTime) {
            // Use direct time fields if available
            bookingStart = booking.startTime;
            bookingEnd = booking.endTime;
          } else if (booking.startDateTime && booking.endDateTime) {
            // Extract time from datetime fields
            bookingStart = booking.startDateTime.split('T')[1]?.split('.')[0];
            bookingEnd = booking.endDateTime.split('T')[1]?.split('.')[0];
          }
          
          if (!bookingStart || !bookingEnd) {
            console.warn('⚠️ Invalid booking time data:', { 
              bookingStart, 
              bookingEnd, 
              bookingId: booking.id,
              hasStartTime: !!booking.startTime,
              hasEndTime: !!booking.endTime,
              hasStartDateTime: !!booking.startDateTime,
              hasEndDateTime: !!booking.endDateTime
            });
            continue;
          }
          
          // Normalize time format to HH:MM for comparison
          const normalizeTime = (time: string) => {
            // Remove seconds if present (e.g., "10:30:00" -> "10:30")
            return time.split(':').slice(0, 2).join(':');
          };
          
          const normalizedBookingStart = normalizeTime(bookingStart);
          const normalizedBookingEnd = normalizeTime(bookingEnd);
          const normalizedTimeString = normalizeTime(timeString);
          
          // Check if this time falls within any booking/reservation
          // Use timeOverlaps function for more accurate conflict detection
          const slotStart = normalizedTimeString;
          const slotEnd = addMinutesToTime(normalizedTimeString, 30); // 30-minute slot duration
          
          if (timeOverlaps(slotStart, slotEnd, normalizedBookingStart, normalizedBookingEnd)) {
            const isReservation = booking.id?.startsWith('reservation_') || false;
            console.log(`🔍 Conflict detected: ${slotStart}-${slotEnd} overlaps with ${normalizedBookingStart}-${normalizedBookingEnd} (${booking.id})`);
            return {
              isAvailable: false,
              isBooked: true,
              isReservation,
              conflictType: isReservation ? 'reservation' : 'booking'
            };
          }
        } catch (bookingError) {
          console.error('❌ Error checking booking conflict:', bookingError);
          continue;
        }
      }
      
      console.log(`✅ No conflicts found for ${timeString}`);
      return { isAvailable: true, isBooked: false, isReservation: false };
    } catch (error) {
      console.error('❌ Error in checkTimeConflict:', error);
      return { isAvailable: false, isBooked: false, isReservation: false };
    }
  };

  // Generate time options with conflict detection
  const generateTimeOptionsWithConflicts = (): Array<{time: string, isAvailable: boolean, isBooked: boolean, isReservation: boolean, conflictType?: string}> => {
    if (!selectedDate || !operatingHours) return [];
    
    const dayName = new Date(selectedDate).toLocaleDateString('en-US', { weekday: 'long' }).toLowerCase();
    const dayHours = operatingHours[dayName];
    
    if (!dayHours || !dayHours.isOpen) return [];
    
    const openTime = dayHours.openTime || dayHours.open || '00:00';
    const closeTime = dayHours.closeTime || dayHours.close || '23:59';
    
    // Get bookings for this date
    const dayBookings = bookings.filter(booking => {
      const bookingDate = new Date(booking.date || booking.startDateTime?.split('T')[0] || '');
      const selectedDateObj = new Date(selectedDate);
      return bookingDate.toDateString() === selectedDateObj.toDateString();
    });
    
    const options: Array<{time: string, isAvailable: boolean, isBooked: boolean, isReservation: boolean, conflictType?: string}> = [];
    
    for (let hour = 0; hour < 24; hour++) {
      for (let minute = 0; minute < 60; minute++) {
        const timeString = `${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`;
        
        // Check if time is within operating hours
        const isWithinHours = timeString >= openTime && timeString <= closeTime;
        
        // Check for time-based blocked dates
        let isBlocked = false;
        let conflictType: string | undefined = undefined;
        if (selectedDate) {
          const dateString = formatDateLocal(new Date(selectedDate));
          const dayBlockedDates = blockedDates.filter(bd => bd.date === dateString);
          
          for (const blocked of dayBlockedDates) {
            // If no startTime, entire day is blocked
            if (!blocked.startTime) {
              isBlocked = true;
              conflictType = 'blocked_date';
              break;
            }
            
            // If startTime exists, check if this time slot is after the blocked start time
            const timeToMinutes = (time: string): number => {
              const [hours, minutes] = time.split(':').map(Number);
              return hours * 60 + minutes;
            };
            
            const blockedStart = timeToMinutes(blocked.startTime);
            const slotStart = timeToMinutes(timeString);
            
            // Block applies from startTime onwards
            if (slotStart >= blockedStart) {
              isBlocked = true;
              conflictType = 'blocked_time';
              break;
            }
          }
        }
        
        // Check for conflicts with existing bookings
        let isBooked = false;
        let isReservation = false;
        
        for (const booking of dayBookings) {
          // Extract time from either startTime/endTime or startDateTime/endDateTime
          let bookingStart: string | undefined;
          let bookingEnd: string | undefined;
          
          if (booking.startTime && booking.endTime) {
            // Use direct time fields if available
            bookingStart = booking.startTime;
            bookingEnd = booking.endTime;
          } else if (booking.startDateTime && booking.endDateTime) {
            // Extract time from datetime fields
            bookingStart = booking.startDateTime.split('T')[1]?.split('.')[0];
            bookingEnd = booking.endDateTime.split('T')[1]?.split('.')[0];
          }
          
          if (bookingStart && bookingEnd) {
            // Normalize time format to HH:MM for comparison
            const normalizeTime = (time: string) => {
              // Remove seconds if present (e.g., "10:30:00" -> "10:30")
              return time.split(':').slice(0, 2).join(':');
            };
            
            const normalizedBookingStart = normalizeTime(bookingStart);
            const normalizedBookingEnd = normalizeTime(bookingEnd);
            const normalizedTimeString = normalizeTime(timeString);
            
            // Check if this time falls within any booking/reservation
            if (normalizedTimeString >= normalizedBookingStart && normalizedTimeString < normalizedBookingEnd) {
              isBooked = true;
              isReservation = booking.id?.startsWith('reservation_') || false;
              conflictType = isReservation ? 'reservation' : 'booking';
              break;
            }
          }
        }
        
        options.push({
          time: timeString,
          isAvailable: isWithinHours && !isBooked && !isReservation && !isBlocked,
          isBooked,
          isReservation,
          conflictType: conflictType || undefined
        });
      }
    }
    
    return options;
  };

  // Check if custom time range is available and return conflict details
  const checkCustomTimeConflict = (startTime: string, endTime: string): { isAvailable: boolean, conflictReason?: string, conflictingBooking?: { start: string, end: string, type: string } } => {
    if (!selectedDate || !operatingHours) {
      return { isAvailable: false, conflictReason: 'Date or operating hours not available' };
    }
    
    const dayName = new Date(selectedDate).toLocaleDateString('en-US', { weekday: 'long' }).toLowerCase();
    const dayHours = operatingHours[dayName];
    
    if (!dayHours || !dayHours.isOpen) {
      return { isAvailable: false, conflictReason: 'Gym is closed on this day' };
    }
    
    // Check if times are within operating hours
    const openTime = dayHours.openTime || dayHours.open || '00:00';
    const closeTime = dayHours.closeTime || dayHours.close || '23:59';
    
    if (startTime < openTime || endTime > closeTime) {
      return { 
        isAvailable: false, 
        conflictReason: `Time range is outside operating hours (${formatTimeTo12Hour(openTime)} - ${formatTimeTo12Hour(closeTime)})` 
      };
    }
    
    // Check for conflicts with existing bookings
    const dayBookings = bookings.filter(booking => {
      const bookingDate = new Date(booking.date || booking.startDateTime?.split('T')[0] || '');
      const selectedDateObj = new Date(selectedDate);
      return bookingDate.toDateString() === selectedDateObj.toDateString();
    });
    
    // Check if the custom time range conflicts with any existing booking
    for (const booking of dayBookings) {
      // Extract time from either startTime/endTime or startDateTime/endDateTime
      let bookingStart: string | undefined;
      let bookingEnd: string | undefined;
      
      if (booking.startTime && booking.endTime) {
        // Use direct time fields if available
        bookingStart = booking.startTime;
        bookingEnd = booking.endTime;
      } else if (booking.startDateTime && booking.endDateTime) {
        // Extract time from datetime fields
        bookingStart = booking.startDateTime.split('T')[1]?.split('.')[0];
        bookingEnd = booking.endDateTime.split('T')[1]?.split('.')[0];
      }
      
      if (bookingStart && bookingEnd) {
        // Normalize time format to HH:MM for comparison
        const normalizeTime = (time: string) => {
          // Remove seconds if present (e.g., "10:30:00" -> "10:30")
          return time.split(':').slice(0, 2).join(':');
        };
        
        const normalizedBookingStart = normalizeTime(bookingStart);
        const normalizedBookingEnd = normalizeTime(bookingEnd);
        const normalizedStartTime = normalizeTime(startTime);
        const normalizedEndTime = normalizeTime(endTime);
        
        if (timeOverlaps(normalizedStartTime, normalizedEndTime, normalizedBookingStart, normalizedBookingEnd)) {
          const isReservation = booking.id?.startsWith('reservation_') || false;
          const conflictType = isReservation ? 'reservation' : 'booking';
          return {
            isAvailable: false,
            conflictReason: `Time range conflicts with an existing ${conflictType}`,
            conflictingBooking: {
              start: formatTimeTo12Hour(normalizedBookingStart),
              end: formatTimeTo12Hour(normalizedBookingEnd),
              type: conflictType
            }
          };
        }
      }
    }
    
    return { isAvailable: true };
  };

  // Legacy function for backward compatibility
  const isCustomTimeAvailable = (startTime: string, endTime: string): boolean => {
    return checkCustomTimeConflict(startTime, endTime).isAvailable;
  };

  // Validate custom time selection against booking configuration
  const validateCustomTimeSelection = async (startTime: string, endTime: string): Promise<{isValid: boolean, reason?: string}> => {
    if (!bookingConfig) {
      return { isValid: true };
    }

    try {
      // Calculate duration in hours
      const startMinutes = parseInt(startTime.split(':')[0]) * 60 + parseInt(startTime.split(':')[1]);
      const endMinutes = parseInt(endTime.split(':')[0]) * 60 + parseInt(endTime.split(':')[1]);
      const durationHours = (endMinutes - startMinutes) / 60;

      // Validate duration
      const durationValidation = await bookingConfigService.validateBookingDuration(durationHours);
      if (!durationValidation.isValid) {
        return { 
          isValid: false, 
          reason: durationValidation.errors.join(', ') 
        };
      }

      return { isValid: true };
    } catch (error) {
      console.error('❌ Error validating custom time selection:', error);
      return { isValid: true };
    }
  };

  // Handle custom time selection
  const handleCustomTimeSelect = async () => {
    if (tempStartTime && tempEndTime && onCustomTimeSelect) {
      if (tempStartTime >= tempEndTime) {
        Alert.alert(
          'Invalid Time Range',
          'End time must be after start time.',
          [{ text: 'OK' }]
        );
        return;
      }
      
      // If date range is selected, check conflicts for all days in the range
      if (enableDateRange && selectedDateRange && selectedDateRange.startDate !== selectedDateRange.endDate) {
        const rangeConflictCheck = checkDateRangeConflicts(
          selectedDateRange.startDate,
          selectedDateRange.endDate,
          tempStartTime,
          tempEndTime
        );
        
        if (rangeConflictCheck.hasConflicts) {
          const conflictingDaysCount = rangeConflictCheck.conflictingDays.length;
          const daysInRange = Math.ceil((new Date(selectedDateRange.endDate).getTime() - new Date(selectedDateRange.startDate).getTime()) / (1000 * 60 * 60 * 24)) + 1;
          
          let conflictMessage = `This time range (${formatTimeTo12Hour(tempStartTime)} - ${formatTimeTo12Hour(tempEndTime)}) has conflicts on ${conflictingDaysCount} of ${daysInRange} selected day${daysInRange > 1 ? 's' : ''}:\n\n`;
          
          // Show first 5 conflicting days
          const displayConflicts = rangeConflictCheck.conflictingDays.slice(0, 5);
          displayConflicts.forEach((conflict) => {
            const conflictDate = new Date(conflict.date);
            conflictMessage += `• ${conflictDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}: ${conflict.reason}\n`;
          });
          
          if (conflictingDaysCount > 5) {
            conflictMessage += `\n... and ${conflictingDaysCount - 5} more day${conflictingDaysCount - 5 > 1 ? 's' : ''} with conflicts.`;
          }
          
          conflictMessage += '\n\nPlease select a different time range or adjust your date range.';
          
          Alert.alert(
            '⚠️ Date Range Conflict',
            conflictMessage,
            [{ text: 'OK' }]
          );
          return;
        }
      } else {
        // Single date - use existing conflict check
        const conflictCheck = checkCustomTimeConflict(tempStartTime, tempEndTime);
        if (!conflictCheck.isAvailable) {
          let conflictMessage = conflictCheck.conflictReason || 'The selected time range is not available.';
          
          if (conflictCheck.conflictingBooking) {
            const { start, end, type } = conflictCheck.conflictingBooking;
            conflictMessage = `Your selected time range (${formatTimeTo12Hour(tempStartTime)} - ${formatTimeTo12Hour(tempEndTime)}) conflicts with an existing ${type} from ${start} to ${end}.\n\nPlease select a different time range.`;
          }
          
          Alert.alert(
            conflictCheck.conflictingBooking ? 
              (conflictCheck.conflictingBooking.type === 'reservation' ? '⏰ Reservation Conflict' : '📅 Booking Conflict') : 
              'Time Range Unavailable',
            conflictMessage,
            [{ text: 'OK' }]
          );
          return;
        }
      }

      // Validate against booking configuration
      const validation = await validateCustomTimeSelection(tempStartTime, tempEndTime);
      if (!validation.isValid) {
        Alert.alert(
          'Invalid Time Range',
          validation.reason || 'This time range is not allowed by booking policy.',
          [{ text: 'OK' }]
        );
        return;
      }
      
      onCustomTimeSelect(tempStartTime, tempEndTime);
      setShowStartTimePicker(false);
      setShowEndTimePicker(false);
    }
  };

  // Watch for changes in customStartTime and customEndTime to trigger callback
  useEffect(() => {
    if (customStartTime && customEndTime && onCustomTimeSelect) {
      console.log('🔄 Custom time selection changed - start:', customStartTime, 'end:', customEndTime);
      
      // Validate time range
      if (customStartTime >= customEndTime) {
        console.log('❌ Invalid time range - start time is after or same as end time');
        return;
      }
      
      // Check availability
      if (!isCustomTimeAvailable(customStartTime, customEndTime)) {
        console.log('❌ Time range not available');
        return;
      }
      
      // Call the callback with the selected times
      console.log('✅ Calling onCustomTimeSelect with:', customStartTime, customEndTime);
      onCustomTimeSelect(customStartTime, customEndTime);
    }
  }, [customStartTime, customEndTime, onCustomTimeSelect]);

  const formatDateRange = () => {
    if (!selectedDateRange) return 'Select date range';
    
    const start = new Date(selectedDateRange.startDate);
    const end = new Date(selectedDateRange.endDate);
    
    if (selectedDateRange.startDate === selectedDateRange.endDate) {
      return start.toLocaleDateString('en-US', { 
        month: 'long', 
        day: 'numeric', 
        year: 'numeric' 
      });
    }
    
    // Check if dates are in the same month and year
    const sameMonth = start.getMonth() === end.getMonth();
    const sameYear = start.getFullYear() === end.getFullYear();
    
    if (sameMonth && sameYear) {
      // Format: "Nov 14-16, 2024"
      const monthName = start.toLocaleDateString('en-US', { month: 'short' });
      const startDay = start.getDate();
      const endDay = end.getDate();
      const year = start.getFullYear();
      return `${monthName} ${startDay}-${endDay}, ${year}`;
    } else if (sameYear) {
      // Format: "Nov 14 - Dec 2, 2024"
      const startMonth = start.toLocaleDateString('en-US', { month: 'short' });
      const endMonth = end.toLocaleDateString('en-US', { month: 'short' });
      const startDay = start.getDate();
      const endDay = end.getDate();
      const year = start.getFullYear();
      return `${startMonth} ${startDay} - ${endMonth} ${endDay}, ${year}`;
    } else {
      // Format: "Nov 14, 2024 - Jan 2, 2025"
      const startFormatted = start.toLocaleDateString('en-US', { 
        month: 'short', 
        day: 'numeric', 
        year: 'numeric' 
      });
      const endFormatted = end.toLocaleDateString('en-US', { 
        month: 'short', 
        day: 'numeric', 
        year: 'numeric' 
      });
      return `${startFormatted} - ${endFormatted}`;
    }
  };

  const calculateDuration = () => {
    if (!selectedDateRange || selectedDateRange.startDate === selectedDateRange.endDate) return 1;
    
    const start = new Date(selectedDateRange.startDate);
    const end = new Date(selectedDateRange.endDate);
    const diffTime = Math.abs(end.getTime() - start.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
    
    return diffDays;
  };

  const navigateMonth = (direction: 'prev' | 'next') => {
    setCurrentMonth(prev => {
      const newMonth = new Date(prev);
      if (direction === 'prev') {
        newMonth.setMonth(prev.getMonth() - 1);
      } else {
        newMonth.setMonth(prev.getMonth() + 1);
      }
      return newMonth;
    });
  };

  const handleNextAvailable = () => {
    const now = new Date();
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    // Check if today is past gym closing hours
    const isTodayPastClosing = () => {
      const dayName = now.toLocaleDateString('en-US', { weekday: 'long' }).toLowerCase();
      const dayHours = operatingHours?.[dayName] || gym.operatingHours?.[dayName];
      
      if (!dayHours || !dayHours.isOpen) {
        return true; // Gym is closed today
      }
      
      // Check if current time is past closing time
      const currentTime = now.getHours() * 60 + now.getMinutes();
      const closingTime = dayHours.closeTime ? 
        (parseInt(dayHours.closeTime.split(':')[0]) * 60 + parseInt(dayHours.closeTime.split(':')[1])) : 
        23 * 60 + 59; // Default to 11:59 PM if no closing time
      
      return currentTime >= closingTime;
    };
    
    // Start from tomorrow if today is past closing, otherwise start from today
    const startDate = isTodayPastClosing() ? 
      new Date(today.getTime() + 24 * 60 * 60 * 1000) : // Tomorrow
      today; // Today
    
    // Look for the next available date within the next 30 days
    for (let i = 0; i < 30; i++) {
      const checkDate = new Date(startDate);
      checkDate.setDate(startDate.getDate() + i);
      
      const dayName = checkDate.toLocaleDateString('en-US', { weekday: 'long' }).toLowerCase();
      const dayHours = operatingHours?.[dayName] || gym.operatingHours?.[dayName];
      
      // Skip if gym is closed on this day
      if (!dayHours || !dayHours.isOpen) {
        continue;
      }
      
      // Check if there are available slots for this date
      const dayBookings = bookings.filter(booking => {
        const bookingDate = new Date(booking.date || booking.startDateTime?.split('T')[0] || '');
        return bookingDate.toDateString() === checkDate.toDateString();
      });
      
      const checkDateString = formatDateLocal(checkDate);
      const checkDayBlockedDates = blockedDates.filter(bd => bd.date === checkDateString);
      const availability = calculateAvailability(checkDate, dayBookings, checkDayBlockedDates);
      
      if (availability.status === 'available' && availability.availableSlots > 0) {
        // Found next available date
        const dateString = formatDateLocal(checkDate);
        onDateSelect(dateString);
        
        // Navigate to the month containing this date
        setCurrentMonth(new Date(checkDate.getFullYear(), checkDate.getMonth(), 1));
        
        // If date range is enabled, set it as start date
        if (enableDateRange && onDateRangeSelect) {
          onDateRangeSelect({ startDate: dateString, endDate: dateString });
        }
        
        return;
      }
    }
    
    // If no available date found, show a message or navigate to next month
    console.log('No available dates found in the next 30 days');
    setCurrentMonth(prev => {
      const newMonth = new Date(prev);
      newMonth.setMonth(prev.getMonth() + 1);
      return newMonth;
    });
  };

  const selectedDateObj = selectedDate ? new Date(selectedDate + 'T00:00:00') : null;

  if (loading || operatingHoursLoading) {
    return (
      <View style={[styles.loadingContainer, isDarkMode && styles.darkLoadingContainer]}>
        <ActivityIndicator size="large" color="#3B82F6" />
        <Text style={[styles.loadingText, isDarkMode && styles.darkLoadingText]}>
          Loading calendar and availability...
        </Text>
      </View>
    );
  }

  if (!user) {
    return (
      <View style={[styles.authContainer, isDarkMode && styles.darkAuthContainer]}>
        <View style={[styles.authCard, isDarkMode && styles.darkAuthCard]}>
          <Icon name="event" size={48} color="#F59E0B" />
          <Text style={[styles.authTitle, isDarkMode && styles.darkAuthTitle]}>
            Authentication Required
          </Text>
          <Text style={[styles.authMessage, isDarkMode && styles.darkAuthMessage]}>
            Please log in to view the calendar and make bookings.
          </Text>
        </View>
      </View>
    );
  }

  return (
    <ScrollView style={[styles.container, isDarkMode && styles.darkContainer]}>
      {/* Calendar Header */}
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <Text style={[styles.headerTitle, isDarkMode && styles.darkHeaderTitle]}>
            {enableDateRange ? 'Select Date Range & Time' : 'Select Date & Time'}
          </Text>
          <View style={styles.headerControls}>
            <TouchableOpacity
              style={[styles.navButton, isDarkMode && styles.darkNavButton]}
              onPress={() => navigateMonth('prev')}
            >
              <Icon name="chevron-left" size={20} color={isDarkMode ? '#F9FAFB' : '#374151'} />
            </TouchableOpacity>
            <Text style={[styles.monthTitle, isDarkMode && styles.darkMonthTitle]}>
              {currentMonth.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
            </Text>
            <TouchableOpacity
              style={[styles.navButton, isDarkMode && styles.darkNavButton]}
              onPress={() => navigateMonth('next')}
            >
              <Icon name="chevron-right" size={20} color={isDarkMode ? '#F9FAFB' : '#374151'} />
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.nextAvailableButton, isDarkMode && styles.darkNextAvailableButton]}
              onPress={handleNextAvailable}
            >
              <Text style={styles.nextAvailableText}>Next Available</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Date Range Selection Display */}
        {enableDateRange && (
          <View style={[styles.dateRangeCard, isDarkMode && styles.darkDateRangeCard]}>
            <View style={styles.dateRangeHeader}>
              <Icon name="event" size={20} color="#3B82F6" />
              <View style={styles.dateRangeInfo}>
                <Text style={styles.dateRangeLabel}>Selected Date Range</Text>
                <Text style={[styles.dateRangeValue, isDarkMode && styles.darkDateRangeValue]}>
                  {formatDateRange()}
                </Text>
                {selectedDateRange && selectedDateRange.startDate !== selectedDateRange.endDate && (
                  <Text style={styles.dateRangeDuration}>
                    {calculateDuration()} day{calculateDuration() > 1 ? 's' : ''}
                  </Text>
                )}
              </View>
              {selectedDateRange && (
                <TouchableOpacity onPress={clearDateRange}>
                  <Text style={styles.clearButton}>Clear</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        )}
        
        {/* Operating Hours Display */}
        <View style={[styles.operatingHoursCard, isDarkMode && styles.darkOperatingHoursCard]}>
          <Text style={[styles.operatingHoursTitle, isDarkMode && styles.darkOperatingHoursTitle]}>
            Operating Hours
          </Text>
          <View style={styles.operatingHoursGrid}>
            {Object.entries(operatingHours || {}).length > 0 ? (
              Object.entries(operatingHours || {}).map(([day, hours]: [string, any]) => (
                <View key={day} style={styles.operatingHoursRow}>
                  <Text style={[styles.operatingHoursDay, isDarkMode && styles.darkOperatingHoursDay]}>
                    {day.charAt(0).toUpperCase() + day.slice(1)}:
                  </Text>
                  <Text style={[
                    styles.operatingHoursTime,
                    hours.isOpen !== false ? styles.operatingHoursOpen : styles.operatingHoursClosed,
                    isDarkMode && styles.darkOperatingHoursTime
                  ]}>
                    {hours.isOpen !== false 
                      ? `${formatTimeTo12Hour(hours.openTime || hours.open || '00:00')} - ${formatTimeTo12Hour(hours.closeTime || hours.close || '23:59')}`
                      : 'Closed'
                    }
                  </Text>
                </View>
              ))
            ) : (
              <View style={styles.operatingHoursRow}>
                <Text style={[styles.operatingHoursDay, isDarkMode && styles.darkOperatingHoursDay]}>
                  Status:
                </Text>
                <Text style={[styles.operatingHoursTime, styles.operatingHoursOpen, isDarkMode && styles.darkOperatingHoursTime]}>
                  Operating hours not configured - 24/7 availability
                </Text>
              </View>
            )}
          </View>
        </View>
      </View>

      {/* Calendar Grid */}
      <View style={[styles.calendarCard, isDarkMode && styles.darkCalendarCard]}>
        {/* Day Headers */}
        <View style={[styles.dayHeaders, isDarkMode && styles.darkDayHeaders]}>
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => (
            <Text key={day} style={[styles.dayHeader, isDarkMode && styles.darkDayHeader]}>
              {day}
            </Text>
          ))}
        </View>

        {/* Calendar Days */}
        <View style={styles.calendarGrid}>
          {Array.from({ length: 6 }, (_, weekIndex) => {
            const weekDays = calendarDays.slice(weekIndex * 7, (weekIndex + 1) * 7);
            
            // Ensure each week has exactly 7 days
            const paddedWeekDays = [...weekDays];
            while (paddedWeekDays.length < 7) {
              paddedWeekDays.push({
                date: new Date(),
                isCurrentMonth: false,
                isToday: false,
                isSelected: false,
                isPast: false,
                isBlocked: false,
                hasTimeBasedBlocks: false,
                availability: 'unavailable' as const,
                availableSlots: 0,
                totalSlots: 0,
                timeSlots: [],
                isClosed: false,
                isInRange: false,
                isRangeStart: false,
                isRangeEnd: false,
                isWeeklyBookingDate: false,
                isWeeklyBookingStart: false,
                isWeeklyBookingEnd: false,
                isWholeDayBookingHighlighted: false
              });
            }
            
            return (
              <View key={weekIndex} style={styles.weekRow}>
                {paddedWeekDays.map((day, dayIndex) => (
                  day.isCurrentMonth || day.date.getDate() !== 1 ? (
                    <TouchableOpacity
                      key={weekIndex * 7 + dayIndex}
              style={[
                styles.dayButton,
                day.isCurrentMonth && styles.currentMonthDay,
                day.isToday && styles.todayDay,
                day.isSelected && styles.selectedDay,
                (day.isRangeStart || day.isRangeEnd) && styles.rangeEndDay,
                day.isInRange && !day.isRangeStart && !day.isRangeEnd && styles.rangeDay,
                day.isWeeklyBookingDate && !day.isSelected && styles.weeklyBookingDay,
                day.isWeeklyBookingStart && styles.weeklyBookingStartDay,
                day.isWeeklyBookingEnd && styles.weeklyBookingEndDay,
                day.isWholeDayBookingHighlighted && !day.isSelected && styles.wholeDayBookingDay,
                (day.isPast || day.isClosed || day.isBlocked) && styles.disabledDay,
                isDarkMode && styles.darkDayButton,
                isDarkMode && day.isSelected && styles.darkSelectedDay,
                isDarkMode && day.isInRange && !day.isRangeStart && !day.isRangeEnd && styles.darkRangeDay,
                isDarkMode && day.isWeeklyBookingDate && !day.isSelected && styles.darkWeeklyBookingDay,
                isDarkMode && day.isWholeDayBookingHighlighted && !day.isSelected && styles.darkWholeDayBookingDay,
                isDarkMode && (day.isPast || day.isClosed || day.isBlocked) && styles.darkDisabledDay,
                day.isBlocked && styles.blockedDay,
                isDarkMode && day.isBlocked && styles.darkBlockedDay,
              ]}
              onPress={() => handleDateClick(day.date)}
              disabled={day.isPast || day.isClosed || day.isBlocked}
            >
              <Text style={[
                styles.dayText,
                day.isCurrentMonth && styles.currentMonthDayText,
                day.isSelected && styles.selectedDayText,
                (day.isRangeStart || day.isRangeEnd) && styles.rangeEndDayText,
                day.isWeeklyBookingStart && styles.weeklyBookingStartDayText,
                day.isWeeklyBookingEnd && styles.weeklyBookingEndDayText,
                (day.isPast || day.isClosed) && styles.disabledDayText,
                isDarkMode && styles.darkDayText,
                isDarkMode && day.isSelected && styles.darkSelectedDayText,
                isDarkMode && (day.isRangeStart || day.isRangeEnd) && styles.darkRangeEndDayText,
                isDarkMode && day.isWeeklyBookingStart && styles.darkWeeklyBookingStartDayText,
                isDarkMode && day.isWeeklyBookingEnd && styles.darkWeeklyBookingEndDayText,
                isDarkMode && (day.isPast || day.isClosed) && styles.darkDisabledDayText,
              ]}>
                {day.date.getDate()}
              </Text>
              
              {/* Availability Indicator - Only show for current month and future dates */}
              {day.isCurrentMonth && !day.isPast && (
                <View style={[
                  styles.availabilityIndicator,
                  day.isClosed && styles.closedIndicator,
                  day.availability === 'available' && day.availableSlots > 0 && styles.availableIndicator,
                  day.availability === 'unavailable' && styles.unavailableIndicator,
                  day.availability === 'available' && day.availableSlots === 0 && styles.fullIndicator,
                ]} />
              )}
              
              {/* Time-based Block Indicator - Show orange indicator for partial blocks */}
              {day.isCurrentMonth && !day.isPast && day.hasTimeBasedBlocks && !day.isBlocked && (
                <View style={styles.timeBasedBlockIndicator}>
                  <Icon name="schedule" size={10} color="#F97316" />
                </View>
              )}
              
              {/* Weekly Booking Indicator */}
              {day.isWeeklyBookingDate && day.isCurrentMonth && !day.isPast && (
                <View style={styles.weeklyBookingIndicator} />
              )}
              
              {/* Available Slots Count - Only show for available dates with slots */}
              {day.isCurrentMonth && !day.isPast && day.availability === 'available' && day.availableSlots > 0 && (
                <View style={styles.slotsCount}>
                  <Icon name="access-time" size={12} color={isDarkMode ? '#9CA3AF' : '#6B7280'} />
                  <Text style={[styles.slotsText, isDarkMode && styles.darkSlotsText]}>
                    {day.availableSlots}/{day.totalSlots}
                  </Text>
                </View>
              )}
              
              {/* Closed Indicator */}
              {day.isCurrentMonth && !day.isPast && day.isClosed && (
                <Icon name="close" size={12} color={isDarkMode ? '#9CA3AF' : '#6B7280'} />
              )}
                    </TouchableOpacity>
                  ) : (
                    <View key={weekIndex * 7 + dayIndex} style={styles.dayButton} />
                  )
                ))}
              </View>
            );
          })}
        </View>
      </View>

      {/* Selected Date Display */}
      {selectedDate && (
        <View style={[styles.selectedDateCard, isDarkMode && styles.darkSelectedDateCard]}>
          <Icon name="event" size={20} color="#3B82F6" />
          <View style={styles.selectedDateInfo}>
            <Text style={[styles.selectedDateLabel, isDarkMode && styles.darkSelectedDateLabel]}>
              Selected Date
            </Text>
            <Text style={[styles.selectedDateValue, isDarkMode && styles.darkSelectedDateValue]}>
              {selectedDateObj?.toLocaleDateString('en-US', { 
                weekday: 'long', 
                month: 'long', 
                day: 'numeric',
                year: 'numeric'
              })}
            </Text>
          </View>
        </View>
      )}

      {/* Custom Time Selection */}
      {selectedDate && selectedDateAvailability && enableCustomTime && (
        <View style={styles.timeSlotsSection}>
          <View style={styles.timeSlotsHeader}>
            <Icon name="access-time" size={20} color={isDarkMode ? '#9CA3AF' : '#6B7280'} />
            <Text style={[styles.timeSlotsTitle, isDarkMode && styles.darkTimeSlotsTitle]}>
              Select Custom Time Range
            </Text>
          </View>
          
          {selectedDateAvailability?.status === 'closed' ? (
            <View style={[styles.closedCard, isDarkMode && styles.darkClosedCard]}>
              <Icon name="close" size={32} color={isDarkMode ? '#9CA3AF' : '#6B7280'} />
              <Text style={[styles.closedText, isDarkMode && styles.darkClosedText]}>
                This gym is closed on this day
              </Text>
            </View>
          ) : selectedDateAvailability?.status === 'unavailable' ? (
            <View style={[styles.unavailableCard, isDarkMode && styles.darkUnavailableCard]}>
              <Icon name="close" size={32} color="#EF4444" />
              <Text style={styles.unavailableText}>
                No available time slots for this date
              </Text>
            </View>
          ) : (
            <View style={styles.customTimeContainer}>
              {/* Start Time Selection */}
              <View style={styles.customTimeGroup}>
                <Text style={[styles.customTimeLabel, isDarkMode && styles.darkCustomTimeLabel]}>
                  Start Time
                </Text>
                <TouchableOpacity
                  style={[
                    styles.customTimeButton,
                    isDarkMode && styles.darkCustomTimeButton
                  ]}
                    onPress={() => {
                      // Parse existing start time if available
                      if (customStartTime) {
                      const [hour, minute] = customStartTime.split(':').map(Number);
                      setSelectedHour(hour);
                      setSelectedMinute(minute);
                    } else {
                      setSelectedHour(0);
                      setSelectedMinute(0);
                    }
                    setIsSelectingStartTime(true);
                    setShowStartTimePicker(true);
                  }}
                >
                  <Icon name="schedule" size={20} color={isDarkMode ? '#9CA3AF' : '#6B7280'} />
                  <Text style={[
                    styles.customTimeButtonText,
                    isDarkMode && styles.darkCustomTimeButtonText,
                    !customStartTime && styles.placeholderText
                  ]}>
                    {customStartTime ? formatTimeTo12Hour(customStartTime) : 'Select start time'}
                  </Text>
                  <Icon name="chevron-down" size={20} color={isDarkMode ? '#9CA3AF' : '#6B7280'} />
                </TouchableOpacity>
              </View>

              {/* End Time Selection */}
              <View style={styles.customTimeGroup}>
                <Text style={[styles.customTimeLabel, isDarkMode && styles.darkCustomTimeLabel]}>
                  End Time
                </Text>
                <TouchableOpacity
                  style={[
                    styles.customTimeButton,
                    isDarkMode && styles.darkCustomTimeButton
                  ]}
                  onPress={() => {
                    // Parse existing end time if available
                    if (customEndTime) {
                      const [hour, minute] = customEndTime.split(':').map(Number);
                      setSelectedHour(hour);
                      setSelectedMinute(minute);
                    } else {
                      setSelectedHour(0);
                      setSelectedMinute(0);
                    }
                    setIsSelectingStartTime(false);
                    setShowEndTimePicker(true);
                  }}
                >
                  <Icon name="schedule" size={20} color={isDarkMode ? '#9CA3AF' : '#6B7280'} />
                  <Text style={[
                    styles.customTimeButtonText,
                    isDarkMode && styles.darkCustomTimeButtonText,
                    !customEndTime && styles.placeholderText
                  ]}>
                    {customEndTime ? formatTimeTo12Hour(customEndTime) : 'Select end time'}
                  </Text>
                  <Icon name="chevron-down" size={20} color={isDarkMode ? '#9CA3AF' : '#6B7280'} />
                </TouchableOpacity>
              </View>

              {/* Confirm Button */}
              {customStartTime && customEndTime && (
                <TouchableOpacity
                  style={[
                    styles.confirmTimeButton,
                    isDarkMode && styles.darkConfirmTimeButton
                  ]}
                  onPress={handleCustomTimeSelect}
                >
                  <Icon name="check-circle" size={20} color="white" />
                  <Text style={styles.confirmTimeButtonText}>
                    Confirm Time Range
                  </Text>
                </TouchableOpacity>
              )}

              {/* Time Range Display */}
              {customStartTime && customEndTime && (
                <View style={[styles.timeRangeDisplay, isDarkMode && styles.darkTimeRangeDisplay]}>
                  <Text style={[styles.timeRangeText, isDarkMode && styles.darkTimeRangeText]}>
                    {formatTimeTo12Hour(customStartTime)} - {formatTimeTo12Hour(customEndTime)}
                  </Text>
                </View>
              )}
            </View>
          )}
        </View>
      )}

      {/* Traditional Time Slot Selection (fallback) */}
      {selectedDate && selectedDateAvailability && !enableCustomTime && (
        <View style={styles.timeSlotsSection}>
          <View style={styles.timeSlotsHeader}>
            <Icon name="access-time" size={20} color={isDarkMode ? '#9CA3AF' : '#6B7280'} />
            <Text style={[styles.timeSlotsTitle, isDarkMode && styles.darkTimeSlotsTitle]}>
              Available Time Slots
            </Text>
          </View>
          
          {selectedDateAvailability?.status === 'closed' ? (
            <View style={[styles.closedCard, isDarkMode && styles.darkClosedCard]}>
              <Icon name="close" size={32} color={isDarkMode ? '#9CA3AF' : '#6B7280'} />
              <Text style={[styles.closedText, isDarkMode && styles.darkClosedText]}>
                This gym is closed on this day
              </Text>
            </View>
          ) : selectedDateAvailability?.status === 'unavailable' ? (
            <View style={[styles.unavailableCard, isDarkMode && styles.darkUnavailableCard]}>
              <Icon name="close" size={32} color="#EF4444" />
              <Text style={styles.unavailableText}>
                No available time slots for this date
              </Text>
            </View>
          ) : (
            <View style={styles.timeSlotsContainer}>
              {/* Start Time Selection */}
              {onTimeSlotSelect && (
                <View style={styles.timeSlotGroup}>
                  <Text style={[styles.timeSlotLabel, isDarkMode && styles.darkTimeSlotLabel]}>
                    Select Start Time
                  </Text>
                  <View style={styles.timeSlotsGrid}>
                    {selectedDateAvailability.timeSlots.map((slot, index) => (
                      <TouchableOpacity
                        key={index}
                        style={[
                          styles.timeSlotButton,
                          slot.isAvailable && styles.availableTimeSlot,
                          selectedTimeSlot === slot.time && styles.selectedTimeSlot,
                          !slot.isAvailable && styles.unavailableTimeSlot,
                          isDarkMode && styles.darkTimeSlotButton,
                          isDarkMode && slot.isAvailable && styles.darkAvailableTimeSlot,
                          isDarkMode && selectedTimeSlot === slot.time && styles.darkSelectedTimeSlot,
                          isDarkMode && !slot.isAvailable && styles.darkUnavailableTimeSlot,
                        ]}
                        onPress={() => handleTimeSlotClick(slot.time)}
                        disabled={!slot.isAvailable}
                      >
                        <Icon 
                          name={
                            slot.isAvailable 
                              ? (selectedTimeSlot === slot.time ? "check-circle" : "access-time")
                              : slot.isReservation 
                                ? "schedule" 
                                : "block"
                          } 
                          size={12} 
                          color={
                            !slot.isAvailable 
                              ? slot.isReservation
                                ? (isDarkMode ? '#F59E0B' : '#D97706') // Orange for reservations
                                : (isDarkMode ? '#9CA3AF' : '#6B7280') // Gray for bookings
                              : selectedTimeSlot === slot.time 
                                ? 'white' 
                                : (isDarkMode ? '#F9FAFB' : '#374151')
                          } 
                        />
                        <Text style={[
                          styles.timeSlotText,
                          slot.isAvailable && styles.availableTimeSlotText,
                          selectedTimeSlot === slot.time && styles.selectedTimeSlotText,
                          !slot.isAvailable && styles.unavailableTimeSlotText,
                          isDarkMode && styles.darkTimeSlotText,
                          isDarkMode && slot.isAvailable && styles.darkAvailableTimeSlotText,
                          isDarkMode && selectedTimeSlot === slot.time && styles.darkSelectedTimeSlotText,
                          isDarkMode && !slot.isAvailable && styles.darkUnavailableTimeSlotText,
                        ]}>
                          {formatTimeTo12Hour(slot.time)}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              )}

              {/* End Time Selection */}
              {onEndTimeSelect && selectedTimeSlot && (
                <View style={styles.timeSlotGroup}>
                  <Text style={[styles.timeSlotLabel, isDarkMode && styles.darkTimeSlotLabel]}>
                    Select End Time
                  </Text>
                  <View style={styles.timeSlotsGrid}>
                    {selectedDateAvailability.timeSlots
                      .filter(slot => {
                        // Only show slots after the selected start time
                        const slotTime = slot.time;
                        const startTime = selectedTimeSlot;
                        return slotTime > startTime;
                      })
                      .map((slot, index) => (
                        <TouchableOpacity
                          key={index}
                          style={[
                            styles.timeSlotButton,
                            slot.isAvailable && styles.availableTimeSlot,
                            selectedEndTime === slot.time && styles.selectedEndTimeSlot,
                            !slot.isAvailable && styles.unavailableTimeSlot,
                            isDarkMode && styles.darkTimeSlotButton,
                            isDarkMode && slot.isAvailable && styles.darkAvailableTimeSlot,
                            isDarkMode && selectedEndTime === slot.time && styles.darkSelectedEndTimeSlot,
                            isDarkMode && !slot.isAvailable && styles.darkUnavailableTimeSlot,
                          ]}
                          onPress={() => handleEndTimeClick(slot.time)}
                          disabled={!slot.isAvailable}
                        >
                          <Icon 
                            name={slot.isAvailable ? "check-circle" : "cancel"} 
                            size={12} 
                            color={
                              !slot.isAvailable 
                                ? (isDarkMode ? '#9CA3AF' : '#6B7280')
                                : selectedEndTime === slot.time 
                                  ? 'white' 
                                  : (isDarkMode ? '#F9FAFB' : '#374151')
                            } 
                          />
                          <Text style={[
                            styles.timeSlotText,
                            slot.isAvailable && styles.availableTimeSlotText,
                            selectedEndTime === slot.time && styles.selectedEndTimeSlotText,
                            !slot.isAvailable && styles.unavailableTimeSlotText,
                            isDarkMode && styles.darkTimeSlotText,
                            isDarkMode && slot.isAvailable && styles.darkAvailableTimeSlotText,
                            isDarkMode && selectedEndTime === slot.time && styles.darkSelectedEndTimeSlotText,
                            isDarkMode && !slot.isAvailable && styles.darkUnavailableTimeSlotText,
                          ]}>
                            {formatTimeTo12Hour(slot.time)}
                          </Text>
                        </TouchableOpacity>
                      ))}
                  </View>
                </View>
              )}

              {/* Availability Summary */}
              <View style={[styles.availabilitySummary, isDarkMode && styles.darkAvailabilitySummary]}>
                <Text style={[styles.availabilityLabel, isDarkMode && styles.darkAvailabilityLabel]}>
                  Available slots:
                </Text>
                <Text style={[styles.availabilityValue, isDarkMode && styles.darkAvailabilityValue]}>
                  {selectedDateAvailability.availableSlots} of {selectedDateAvailability.totalSlots}
                </Text>
              </View>
            </View>
          )}
        </View>
      )}

      {/* Operating Hours Legend */}
      <View style={[styles.legendCard, isDarkMode && styles.darkLegendCard]}>
        <Text style={[styles.legendTitle, isDarkMode && styles.darkLegendTitle]}>
          Availability Legend
        </Text>
        <View style={styles.legendGrid}>
          <View style={styles.legendItem}>
            <View style={[styles.legendIndicator, styles.availableLegend]} />
            <Text style={[styles.legendText, isDarkMode && styles.darkLegendText]}>Available</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendIndicator, styles.fullLegend]} />
            <Text style={[styles.legendText, isDarkMode && styles.darkLegendText]}>Fully Booked</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendIndicator, styles.unavailableLegend]} />
            <Text style={[styles.legendText, isDarkMode && styles.darkLegendText]}>Unavailable</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendIndicator, styles.closedLegend]} />
            <Text style={[styles.legendText, isDarkMode && styles.darkLegendText]}>Closed</Text>
          </View>
        </View>
        
        {/* Custom Time Selection Legend */}
        {enableCustomTime && (
          <View style={styles.customTimeLegend}>
            <Text style={[styles.customTimeLegendTitle, isDarkMode && styles.darkCustomTimeLegendTitle]}>
              Time Selection Guide
            </Text>
            <View style={styles.customTimeLegendGrid}>
          <View style={styles.legendItem}>
                <View style={[styles.legendIndicator, styles.availableLegend]} />
                <Text style={[styles.legendText, isDarkMode && styles.darkLegendText]}>Available Times</Text>
          </View>
              <View style={styles.legendItem}>
                <View style={[styles.legendIndicator, { backgroundColor: '#FEF2F2', borderColor: '#FECACA' }]} />
                <Text style={[styles.legendText, isDarkMode && styles.darkLegendText]}>Booked Times</Text>
        </View>
              <View style={styles.legendItem}>
                <View style={[styles.legendIndicator, { backgroundColor: '#FFFBEB', borderColor: '#FED7AA' }]} />
                <Text style={[styles.legendText, isDarkMode && styles.darkLegendText]}>Reserved Times</Text>
              </View>
              <View style={styles.legendItem}>
                <View style={[styles.legendIndicator, { backgroundColor: '#F3F4F6', borderColor: '#E5E7EB', opacity: 0.6 }]} />
                <Text style={[styles.legendText, isDarkMode && styles.darkLegendText]}>Outside Hours</Text>
              </View>
              <View style={styles.legendItem}>
                <View style={[styles.legendIndicator, { backgroundColor: '#FEF2F2', borderColor: '#FECACA' }]} />
                <Text style={[styles.legendText, isDarkMode && styles.darkLegendText]}>Invalid End Time</Text>
              </View>
            </View>
            <Text style={[styles.timeSelectionNote, isDarkMode && styles.darkTimeSelectionNote]}>
              Select any hour (00-23) and any minute (00-59) for precise time selection. End time must be after start time.
            </Text>
          </View>
        )}
      </View>

      {/* Instructions */}
      <View style={[styles.instructionsCard, isDarkMode && styles.darkInstructionsCard]}>
        <Text style={[styles.instructionsText, isDarkMode && styles.darkInstructionsText]}>
          {enableDateRange ? (
            !selectedDateRange 
              ? 'Tap on a date to start selecting your range'
              : isSelectingRange 
              ? 'Tap on another date to complete your selection'
              : 'Tap "Clear" to select a different range'
          ) : (
            'Tap on a date to select it, then choose your time slot'
          )}
        </Text>
      </View>

      {/* Booking Configuration Notice */}
      {bookingConfig && (
        <View style={[styles.configNoticeCard, isDarkMode && styles.darkConfigNoticeCard]}>
          <Icon name="settings" size={16} color="#3B82F6" />
          <Text style={[styles.configNoticeText, isDarkMode && styles.darkConfigNoticeText]}>
            <Text style={styles.configNoticeBold}>Booking Policy:</Text> 
            {bookingConfig.advanceBooking?.enabled && (
              ` Max advance booking: ${bookingConfig.advanceBooking.maxAdvanceMonths} months`
            )}
            {bookingConfig.advanceBooking?.minAdvanceHours > 0 && (
              `, Min advance: ${bookingConfig.advanceBooking.minAdvanceHours} hours`
            )}
            {bookingConfig.bookingDuration && (
              `, Duration: ${bookingConfig.bookingDuration.minDurationHours}-${bookingConfig.bookingDuration.maxDurationHours} hours`
            )}
          </Text>
        </View>
      )}

      {/* Validation Status */}
      {isValidating && (
        <View style={[styles.validationCard, isDarkMode && styles.darkValidationCard]}>
          <ActivityIndicator size="small" color="#3B82F6" />
          <Text style={[styles.validationText, isDarkMode && styles.darkValidationText]}>
            Validating selection...
          </Text>
        </View>
      )}

      {/* Real-time Availability Notice */}
      {user && (
        <View style={[styles.noticeCard, isDarkMode && styles.darkNoticeCard]}>
          <Icon name="info" size={16} color="#10B981" />
          <Text style={[styles.noticeText, isDarkMode && styles.darkNoticeText]}>
            <Text style={styles.noticeBold}>Operating Hours:</Text> Calendar respects gym operating hours. 
            Only available dates and time slots within operating hours can be selected.
          </Text>
        </View>
      )}

      {/* Hour and Minute Time Picker Modal - Only render when needed */}
      {(showStartTimePicker || showEndTimePicker) && selectedDate && (
        <Modal
          visible={true}
          transparent={true}
          animationType="slide"
          onRequestClose={() => {
            setShowStartTimePicker(false);
            setShowEndTimePicker(false);
          }}
        >
        <View style={styles.modalOverlay}>
          <View style={[styles.timePickerModal, isDarkMode && styles.darkTimePickerModal]}>
            <View style={styles.timePickerHeader}>
              <Text style={[styles.timePickerTitle, isDarkMode && styles.darkTimePickerTitle]}>
                {isSelectingStartTime ? 'Select Start Time' : 'Select End Time'}
              </Text>
              <TouchableOpacity
                style={styles.timePickerClose}
                onPress={() => {
                  setShowStartTimePicker(false);
                  setShowEndTimePicker(false);
                }}
              >
                <Icon name="close" size={24} color={isDarkMode ? '#9CA3AF' : '#6B7280'} />
              </TouchableOpacity>
            </View>
            
            {selectedDate ? (
              <>
              <View style={styles.hourMinutePickerContainer}>
                {/* Hour Picker */}
                <View style={styles.pickerColumn}>
                  <Text style={[styles.pickerLabel, isDarkMode && styles.darkPickerLabel]}>Hour</Text>
                  <ScrollView style={styles.pickerScrollView} showsVerticalScrollIndicator={false}>
                    {generateHourOptions().map((hour) => {
                      const conflict = checkTimeConflict(hour, selectedMinute);
                    return (
                      <TouchableOpacity
                        key={hour}
                     style={[
                       styles.pickerOption,
                       selectedHour === hour && styles.pickerOptionSelected,
                       !conflict.isAvailable && styles.pickerOptionUnavailable,
                       conflict.isBooked && styles.pickerOptionBooked,
                       conflict.isReservation && styles.pickerOptionReservation,
                       conflict.conflictType === 'invalid_end_time' && styles.pickerOptionInvalid,
                       isDarkMode && styles.darkPickerOption,
                       selectedHour === hour && isDarkMode && styles.darkPickerOptionSelected,
                       !conflict.isAvailable && isDarkMode && styles.darkPickerOptionUnavailable,
                       conflict.isBooked && isDarkMode && styles.darkPickerOptionBooked,
                       conflict.isReservation && isDarkMode && styles.darkPickerOptionReservation,
                       conflict.conflictType === 'invalid_end_time' && isDarkMode && styles.darkPickerOptionInvalid,
                     ]}
                        onPress={() => {
                          if (conflict.isAvailable) {
                            setSelectedHour(hour);
                          }
                        }}
                        disabled={!conflict.isAvailable}
                      >
                     <Text style={[
                       styles.pickerOptionText,
                       isDarkMode && styles.darkPickerOptionText,
                       selectedHour === hour && styles.pickerOptionTextSelected,
                       !conflict.isAvailable && styles.pickerOptionTextUnavailable,
                       conflict.isBooked && styles.pickerOptionTextBooked,
                       conflict.isReservation && styles.pickerOptionTextReservation,
                       conflict.conflictType === 'invalid_end_time' && styles.pickerOptionTextInvalid,
                     ]}>
                          {hour.toString().padStart(2, '0')}
                        </Text>
                        {conflict.isBooked && (
                          <Icon 
                            name={conflict.isReservation ? "schedule" : "cancel"} 
                            size={16} 
                            color={conflict.isReservation ? "#F59E0B" : "#EF4444"} 
                          />
                        )}
                        {conflict.conflictType === 'invalid_end_time' && (
                          <Icon 
                            name="block" 
                            size={16} 
                            color="#9CA3AF" 
                          />
                        )}
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </View>

              {/* Minute Picker */}
              <View style={styles.pickerColumn}>
                <Text style={[styles.pickerLabel, isDarkMode && styles.darkPickerLabel]}>Minute</Text>
                <ScrollView style={styles.pickerScrollView} showsVerticalScrollIndicator={false}>
                  {generateMinuteOptionsAll().map((minute) => {
                    const conflict = checkTimeConflict(selectedHour, minute);
                    return (
                      <TouchableOpacity
                        key={minute}
                     style={[
                       styles.pickerOption,
                       selectedMinute === minute && styles.pickerOptionSelected,
                       !conflict.isAvailable && styles.pickerOptionUnavailable,
                       conflict.isBooked && styles.pickerOptionBooked,
                       conflict.isReservation && styles.pickerOptionReservation,
                       conflict.conflictType === 'invalid_end_time' && styles.pickerOptionInvalid,
                       isDarkMode && styles.darkPickerOption,
                       selectedMinute === minute && isDarkMode && styles.darkPickerOptionSelected,
                       !conflict.isAvailable && isDarkMode && styles.darkPickerOptionUnavailable,
                       conflict.isBooked && isDarkMode && styles.darkPickerOptionBooked,
                       conflict.isReservation && isDarkMode && styles.darkPickerOptionReservation,
                       conflict.conflictType === 'invalid_end_time' && isDarkMode && styles.darkPickerOptionInvalid,
                     ]}
                        onPress={() => {
                          if (conflict.isAvailable) {
                            setSelectedMinute(minute);
                          }
                        }}
                        disabled={!conflict.isAvailable}
                      >
                     <Text style={[
                       styles.pickerOptionText,
                       isDarkMode && styles.darkPickerOptionText,
                       selectedMinute === minute && styles.pickerOptionTextSelected,
                       !conflict.isAvailable && styles.pickerOptionTextUnavailable,
                       conflict.isBooked && styles.pickerOptionTextBooked,
                       conflict.isReservation && styles.pickerOptionTextReservation,
                       conflict.conflictType === 'invalid_end_time' && styles.pickerOptionTextInvalid,
                     ]}>
                       {minute.toString().padStart(2, '0')}
                     </Text>
                     {conflict.isBooked && (
                       <Icon 
                         name={conflict.isReservation ? "schedule" : "cancel"} 
                         size={16} 
                         color={conflict.isReservation ? "#F59E0B" : "#EF4444"} 
                       />
                     )}
                     {conflict.conflictType === 'invalid_end_time' && (
                       <Icon 
                         name="block" 
                         size={16} 
                         color="#9CA3AF" 
                       />
                     )}
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </View>
            </View>

            {/* Selected Time Display */}
            <View style={[styles.selectedTimeDisplay, isDarkMode && styles.darkSelectedTimeDisplay]}>
              <Text style={[styles.selectedTimeLabel, isDarkMode && styles.darkSelectedTimeLabel]}>
                Selected Time:
              </Text>
              <Text style={[styles.selectedTimeValue, isDarkMode && styles.darkSelectedTimeValue]}>
                {formatTimeTo12Hour(`${selectedHour.toString().padStart(2, '0')}:${selectedMinute.toString().padStart(2, '0')}`)}
              </Text>
            </View>
            
            <View style={styles.timePickerFooter}>
              <TouchableOpacity
                style={[styles.timePickerButton, styles.timePickerCancelButton]}
                onPress={() => {
                  setShowStartTimePicker(false);
                  setShowEndTimePicker(false);
                }}
              >
                <Text style={styles.timePickerCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.timePickerButton, styles.timePickerConfirmButton]}
                onPress={() => {
                  const timeString = `${selectedHour.toString().padStart(2, '0')}:${selectedMinute.toString().padStart(2, '0')}`;
                  if (isSelectingStartTime) {
                    setCustomStartTime(timeString);
                    setShowStartTimePicker(false);
                  } else {
                    setCustomEndTime(timeString);
                    setShowEndTimePicker(false);
                  }
                }}
              >
                <Text style={styles.timePickerConfirmText}>Select</Text>
              </TouchableOpacity>
            </View>
              </>
            ) : (
              <View style={[styles.hourMinutePickerContainer, { justifyContent: 'center', alignItems: 'center', padding: 40 }]}>
                <Text style={[styles.pickerLabel, isDarkMode && styles.darkPickerLabel]}>
                  Loading time slots...
                </Text>
              </View>
            )}
          </View>
        </View>
      </Modal>
      )}

      {/* Blocked Dates Modal */}
      <CustomBlockedDatesModal
        visible={showBlockedDatesModal}
        onClose={() => setShowBlockedDatesModal(false)}
        blockedDates={modalBlockedDates}
        gymName={gym.name}
        darkMode={isDarkMode}
      />

    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F3F4F6',
  },
  darkContainer: {
    backgroundColor: '#111827',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    backgroundColor: '#F3F4F6',
  },
  darkLoadingContainer: {
    backgroundColor: '#111827',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: '#6B7280',
    fontWeight: '500',
  },
  darkLoadingText: {
    color: '#9CA3AF',
  },
  authContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
    backgroundColor: '#F3F4F6',
  },
  darkAuthContainer: {
    backgroundColor: '#111827',
  },
  authCard: {
    backgroundColor: 'white',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 16,
    padding: 32,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 5,
  },
  darkAuthCard: {
    backgroundColor: '#1F2937',
    borderColor: '#374151',
  },
  authTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#111827',
    marginTop: 16,
    marginBottom: 8,
  },
  darkAuthTitle: {
    color: '#F9FAFB',
  },
  authMessage: {
    fontSize: 14,
    color: '#6B7280',
    textAlign: 'center',
    marginBottom: 16,
    lineHeight: 20,
  },
  darkAuthMessage: {
    color: '#9CA3AF',
  },
  header: {
    padding: 20,
    backgroundColor: 'white',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  headerTop: {
    marginBottom: 20,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 16,
    letterSpacing: -0.5,
  },
  darkHeaderTitle: {
    color: '#F9FAFB',
  },
  headerControls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  navButton: {
    padding: 10,
    borderRadius: 10,
    backgroundColor: 'white',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  darkNavButton: {
    backgroundColor: '#374151',
    borderColor: '#4B5563',
  },
  monthTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#111827',
    minWidth: 160,
    textAlign: 'center',
    letterSpacing: -0.3,
  },
  darkMonthTitle: {
    color: '#F9FAFB',
  },
  nextAvailableButton: {
    backgroundColor: '#3B82F6',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    shadowColor: '#3B82F6',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 3,
  },
  darkNextAvailableButton: {
    backgroundColor: '#2563EB',
  },
  nextAvailableText: {
    color: 'white',
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 0.2,
  },
  dateRangeCard: {
    backgroundColor: '#EFF6FF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#BFDBFE',
    shadowColor: '#3B82F6',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  darkDateRangeCard: {
    backgroundColor: '#1E3A8A',
    borderColor: '#3B82F6',
  },
  dateRangeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dateRangeInfo: {
    flex: 1,
    marginLeft: 8,
  },
  dateRangeLabel: {
    fontSize: 12,
    color: '#3B82F6',
  },
  dateRangeValue: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1E40AF',
  },
  darkDateRangeValue: {
    color: '#93C5FD',
  },
  dateRangeDuration: {
    fontSize: 10,
    color: '#3B82F6',
  },
  clearButton: {
    fontSize: 12,
    color: '#3B82F6',
    fontWeight: '500',
  },
  operatingHoursCard: {
    backgroundColor: 'white',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  darkOperatingHoursCard: {
    backgroundColor: '#1F2937',
    borderColor: '#374151',
  },
  operatingHoursTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 12,
    letterSpacing: -0.2,
  },
  darkOperatingHoursTitle: {
    color: '#F9FAFB',
  },
  operatingHoursGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  operatingHoursRow: {
    width: '48%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  operatingHoursDay: {
    fontSize: 10,
    fontWeight: '500',
    color: '#374151',
    textTransform: 'capitalize',
  },
  darkOperatingHoursDay: {
    color: '#D1D5DB',
  },
  operatingHoursTime: {
    fontSize: 10,
  },
  operatingHoursOpen: {
    color: '#059669',
  },
  operatingHoursClosed: {
    color: '#DC2626',
  },
  darkOperatingHoursTime: {
    color: '#9CA3AF',
  },
  calendarCard: {
    backgroundColor: 'white',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    margin: 8,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
  },
  darkCalendarCard: {
    backgroundColor: '#1F2937',
    borderColor: '#374151',
  },
  dayHeaders: {
    flexDirection: 'row',
    backgroundColor: '#F9FAFB',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
    justifyContent: 'space-evenly',
    paddingHorizontal: 2,
    paddingVertical: 6,
  },
  darkDayHeaders: {
    backgroundColor: '#4B5563',
    borderBottomColor: '#6B7280',
  },
  dayHeader: {
    width: (width - 120) / 7, // Match day button width
    padding: 6,
    textAlign: 'center',
    fontSize: 11,
    fontWeight: '600',
    color: '#4B5563',
  },
  darkDayHeader: {
    color: '#9CA3AF',
  },
  calendarGrid: {
    flexDirection: 'column',
    padding: 2,
  },
  weekRow: {
    flexDirection: 'row',
    justifyContent: 'space-evenly',
    marginBottom: 2,
    minHeight: 32,
  },
  dayButton: {
    width: (width - 120) / 7, // Further reduced width to fit all 7 days
    aspectRatio: 1,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 6,
    margin: 0.5,
    position: 'relative',
    backgroundColor: 'transparent',
  },
  darkDayButton: {
    backgroundColor: 'transparent',
  },
  currentMonthDay: {
    // Default styling for current month days
  },
  todayDay: {
    borderWidth: 2,
    borderColor: '#3B82F6',
    shadowColor: '#3B82F6',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 3,
  },
  selectedDay: {
    backgroundColor: '#2563EB',
    shadowColor: '#3B82F6',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.5,
    shadowRadius: 8,
    elevation: 6,
    borderWidth: 2,
    borderColor: '#1D4ED8',
  },
  darkSelectedDay: {
    backgroundColor: '#2563EB',
  },
  rangeEndDay: {
    backgroundColor: '#2563EB',
    shadowColor: '#3B82F6',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.5,
    shadowRadius: 8,
    elevation: 6,
    borderWidth: 2,
    borderColor: '#1D4ED8',
  },
  rangeDay: {
    backgroundColor: '#DBEAFE',
  },
  darkRangeDay: {
    backgroundColor: '#1E3A8A',
  },
  weeklyBookingDay: {
    backgroundColor: '#DCFCE7',
    borderWidth: 2,
    borderColor: '#16A34A',
  },
  darkWeeklyBookingDay: {
    backgroundColor: '#14532D',
    borderColor: '#22C55E',
  },
  weeklyBookingStartDay: {
    backgroundColor: '#16A34A',
  },
  weeklyBookingEndDay: {
    backgroundColor: '#22C55E',
  },
  wholeDayBookingDay: {
    backgroundColor: '#FEF3C7',
    borderWidth: 2,
    borderColor: '#F59E0B',
  },
  darkWholeDayBookingDay: {
    backgroundColor: '#451A03',
    borderColor: '#F59E0B',
  },
  disabledDay: {
    opacity: 0.5,
  },
  darkDisabledDay: {
    opacity: 0.3,
  },
  blockedDay: {
    backgroundColor: '#FEE2E2',
    borderColor: '#FCA5A5',
    borderWidth: 1,
    opacity: 0.8,
  },
  darkBlockedDay: {
    backgroundColor: '#451A1A',
    borderColor: '#7F1D1D',
    borderWidth: 1,
    opacity: 0.8,
  },
  dayText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#D1D5DB',
  },
  darkDayText: {
    color: '#6B7280',
  },
  currentMonthDayText: {
    color: '#1F2937',
    fontWeight: '600',
  },
  selectedDayText: {
    color: 'white',
    fontWeight: 'bold',
    fontSize: 16,
  },
  darkSelectedDayText: {
    color: 'white',
  },
  rangeEndDayText: {
    color: 'white',
    fontWeight: 'bold',
  },
  darkRangeEndDayText: {
    color: 'white',
  },
  weeklyBookingStartDayText: {
    color: 'white',
    fontWeight: 'bold',
  },
  darkWeeklyBookingStartDayText: {
    color: 'white',
  },
  weeklyBookingEndDayText: {
    color: 'white',
    fontWeight: 'bold',
  },
  darkWeeklyBookingEndDayText: {
    color: 'white',
  },
  disabledDayText: {
    color: '#9CA3AF',
  },
  darkDisabledDayText: {
    color: '#6B7280',
  },
  availabilityIndicator: {
    position: 'absolute',
    top: 3,
    right: 3,
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  availableIndicator: {
    backgroundColor: '#10B981',
  },
  unavailableIndicator: {
    backgroundColor: '#EF4444',
  },
  fullIndicator: {
    backgroundColor: '#F59E0B', // Orange for fully booked
  },
  closedIndicator: {
    backgroundColor: '#6B7280',
  },
  timeBasedBlockIndicator: {
    position: 'absolute',
    top: 3,
    left: 3,
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#F97316',
    justifyContent: 'center',
    alignItems: 'center',
  },
  weeklyBookingIndicator: {
    position: 'absolute',
    top: 4,
    left: 4,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#10B981',
  },
  slotsCount: {
    position: 'absolute',
    bottom: 1,
    left: '50%',
    transform: [{ translateX: -15 }],
    flexDirection: 'row',
    alignItems: 'center',
  },
  slotsText: {
    fontSize: 9,
    fontWeight: '600',
    color: '#4B5563',
    marginLeft: 2,
  },
  darkSlotsText: {
    color: '#9CA3AF',
  },
  selectedDateCard: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 16,
    margin: 16,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  darkSelectedDateCard: {
    backgroundColor: '#1F2937',
    borderColor: '#374151',
  },
  selectedDateInfo: {
    marginLeft: 8,
  },
  selectedDateLabel: {
    fontSize: 12,
    color: '#6B7280',
  },
  darkSelectedDateLabel: {
    color: '#9CA3AF',
  },
  selectedDateValue: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
  },
  darkSelectedDateValue: {
    color: '#F9FAFB',
  },
  timeSlotsSection: {
    margin: 16,
  },
  timeSlotsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  timeSlotsTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1F2937',
    marginLeft: 8,
  },
  darkTimeSlotsTitle: {
    color: '#F9FAFB',
  },
  closedCard: {
    backgroundColor: '#F3F4F6',
    borderRadius: 8,
    padding: 16,
    alignItems: 'center',
  },
  darkClosedCard: {
    backgroundColor: '#4B5563',
  },
  closedText: {
    color: '#6B7280',
    marginTop: 8,
  },
  darkClosedText: {
    color: '#9CA3AF',
  },
  unavailableCard: {
    backgroundColor: '#FEF2F2',
    borderRadius: 8,
    padding: 16,
    alignItems: 'center',
  },
  darkUnavailableCard: {
    backgroundColor: '#7F1D1D',
  },
  unavailableText: {
    color: '#DC2626',
    marginTop: 8,
  },
  timeSlotsContainer: {
    // Container for time slots
  },
  timeSlotGroup: {
    marginBottom: 16,
  },
  timeSlotLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: '#374151',
    marginBottom: 8,
  },
  darkTimeSlotLabel: {
    color: '#D1D5DB',
  },
  timeSlotsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  timeSlotButton: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 10,
    borderWidth: 1.5,
    minWidth: 90,
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  darkTimeSlotButton: {
    backgroundColor: '#374151',
    borderColor: '#4B5563',
  },
  availableTimeSlot: {
    backgroundColor: 'white',
    borderColor: '#E5E7EB',
  },
  darkAvailableTimeSlot: {
    backgroundColor: '#1F2937',
    borderColor: '#374151',
  },
  selectedTimeSlot: {
    backgroundColor: '#3B82F6',
    borderColor: '#3B82F6',
    shadowColor: '#3B82F6',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.4,
    shadowRadius: 6,
    elevation: 4,
  },
  darkSelectedTimeSlot: {
    backgroundColor: '#2563EB',
    borderColor: '#2563EB',
  },
  selectedEndTimeSlot: {
    backgroundColor: '#10B981',
    borderColor: '#10B981',
  },
  darkSelectedEndTimeSlot: {
    backgroundColor: '#059669',
    borderColor: '#059669',
  },
  unavailableTimeSlot: {
    backgroundColor: '#F3F4F6',
    borderColor: '#E5E7EB',
  },
  darkUnavailableTimeSlot: {
    backgroundColor: '#4B5563',
    borderColor: '#6B7280',
  },
  timeSlotText: {
    fontSize: 12,
    marginLeft: 4,
  },
  darkTimeSlotText: {
    color: '#D1D5DB',
  },
  availableTimeSlotText: {
    color: '#374151',
  },
  darkAvailableTimeSlotText: {
    color: '#F9FAFB',
  },
  selectedTimeSlotText: {
    color: 'white',
    fontWeight: '500',
  },
  darkSelectedTimeSlotText: {
    color: 'white',
  },
  selectedEndTimeSlotText: {
    color: 'white',
    fontWeight: '500',
  },
  darkSelectedEndTimeSlotText: {
    color: 'white',
  },
  unavailableTimeSlotText: {
    color: '#9CA3AF',
  },
  darkUnavailableTimeSlotText: {
    color: '#6B7280',
  },
  availabilitySummary: {
    backgroundColor: '#F9FAFB',
    borderRadius: 8,
    padding: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  darkAvailabilitySummary: {
    backgroundColor: '#4B5563',
  },
  availabilityLabel: {
    fontSize: 12,
    color: '#6B7280',
  },
  darkAvailabilityLabel: {
    color: '#9CA3AF',
  },
  availabilityValue: {
    fontSize: 12,
    fontWeight: '500',
    color: '#1F2937',
  },
  darkAvailabilityValue: {
    color: '#F9FAFB',
  },
  legendCard: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 16,
    margin: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  darkLegendCard: {
    backgroundColor: '#1F2937',
    borderColor: '#374151',
  },
  legendTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 12,
  },
  darkLegendTitle: {
    color: '#D1D5DB',
  },
  legendGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '48%',
    marginBottom: 8,
  },
  legendIndicator: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginRight: 8,
  },
  availableLegend: {
    backgroundColor: '#10B981',
  },
  unavailableLegend: {
    backgroundColor: '#EF4444',
  },
  fullLegend: {
    backgroundColor: '#F59E0B', // Orange for fully booked
  },
  closedLegend: {
    backgroundColor: '#6B7280',
  },
  legendText: {
    fontSize: 10,
    color: '#6B7280',
  },
  darkLegendText: {
    color: '#9CA3AF',
  },
  instructionsCard: {
    backgroundColor: '#F9FAFB',
    borderRadius: 8,
    padding: 12,
    margin: 16,
  },
  darkInstructionsCard: {
    backgroundColor: '#4B5563',
  },
  instructionsText: {
    fontSize: 12,
    color: '#6B7280',
  },
  darkInstructionsText: {
    color: '#9CA3AF',
  },
  noticeCard: {
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: 12,
    padding: 16,
    margin: 16,
    flexDirection: 'row',
    alignItems: 'flex-start',
    shadowColor: '#10B981',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  darkNoticeCard: {
    backgroundColor: '#064E3B',
    borderColor: '#10B981',
  },
  noticeText: {
    fontSize: 12,
    color: '#065F46',
    marginLeft: 8,
    flex: 1,
  },
  darkNoticeText: {
    color: '#6EE7B7',
  },
  noticeBold: {
    fontWeight: '600',
  },
  
  // Booking Configuration Notice Styles
  configNoticeCard: {
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: 12,
    padding: 16,
    margin: 16,
    flexDirection: 'row',
    alignItems: 'flex-start',
    shadowColor: '#3B82F6',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  darkConfigNoticeCard: {
    backgroundColor: '#1E3A8A',
    borderColor: '#3B82F6',
  },
  configNoticeText: {
    fontSize: 12,
    color: '#1E40AF',
    marginLeft: 8,
    flex: 1,
  },
  darkConfigNoticeText: {
    color: '#93C5FD',
  },
  configNoticeBold: {
    fontWeight: '600',
  },
  
  // Validation Status Styles
  validationCard: {
    backgroundColor: '#F0F9FF',
    borderWidth: 1,
    borderColor: '#BAE6FD',
    borderRadius: 12,
    padding: 16,
    margin: 16,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#0EA5E9',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  darkValidationCard: {
    backgroundColor: '#0C4A6E',
    borderColor: '#0EA5E9',
  },
  validationText: {
    fontSize: 12,
    color: '#0369A1',
    marginLeft: 8,
    fontWeight: '500',
  },
  darkValidationText: {
    color: '#7DD3FC',
  },
  
  // Custom Time Selection Styles
  customTimeContainer: {
    padding: 16,
  },
  customTimeGroup: {
    marginBottom: 16,
  },
  customTimeLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 8,
  },
  darkCustomTimeLabel: {
    color: '#D1D5DB',
  },
  customTimeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
    borderRadius: 10,
    backgroundColor: 'white',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  darkCustomTimeButton: {
    borderColor: '#4B5563',
    backgroundColor: '#374151',
  },
  customTimeButtonText: {
    fontSize: 16,
    color: '#374151',
    flex: 1,
    marginLeft: 12,
  },
  darkCustomTimeButtonText: {
    color: '#F9FAFB',
  },
  confirmTimeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#3B82F6',
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 10,
    marginTop: 16,
    shadowColor: '#3B82F6',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 5,
  },
  darkConfirmTimeButton: {
    backgroundColor: '#2563EB',
  },
  confirmTimeButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
  },
  timeRangeDisplay: {
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: 8,
    padding: 12,
    marginTop: 16,
    alignItems: 'center',
  },
  darkTimeRangeDisplay: {
    backgroundColor: '#1E3A8A',
    borderColor: '#3B82F6',
  },
  timeRangeText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1E40AF',
  },
  darkTimeRangeText: {
    color: '#93C5FD',
  },
  
  // Time Picker Modal Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  timePickerModal: {
    backgroundColor: 'white',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '75%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 10,
  },
  darkTimePickerModal: {
    backgroundColor: '#1F2937',
  },
  timePickerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  timePickerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1F2937',
  },
  darkTimePickerTitle: {
    color: '#F9FAFB',
  },
  timePickerClose: {
    padding: 4,
  },
  timePickerContent: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    maxHeight: 300,
  },
  timeOption: {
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
  timeOptionSelected: {
    borderColor: '#3B82F6',
    backgroundColor: '#EFF6FF',
  },
  darkTimeOption: {
    borderColor: '#6B7280',
    backgroundColor: '#4B5563',
  },
  darkTimeOptionSelected: {
    borderColor: '#3B82F6',
    backgroundColor: '#1E3A8A',
  },
  timeOptionText: {
    fontSize: 16,
    color: '#374151',
  },
  darkTimeOptionText: {
    color: '#F9FAFB',
  },
  timeOptionTextSelected: {
    color: '#3B82F6',
    fontWeight: '600',
  },
  timePickerFooter: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
    gap: 12,
  },
  timePickerButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  timePickerCancelButton: {
    backgroundColor: '#F3F4F6',
  },
  timePickerConfirmButton: {
    backgroundColor: '#3B82F6',
  },
  timePickerCancelText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#374151',
  },
  timePickerConfirmText: {
    fontSize: 16,
    fontWeight: '600',
    color: 'white',
  },
  placeholderText: {
    color: '#9CA3AF',
  },
  
  // Conflict Detection Styles
  timeOptionContent: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  timeOptionUnavailable: {
    backgroundColor: '#F3F4F6',
    borderColor: '#E5E7EB',
    opacity: 0.6,
  },
  darkTimeOptionUnavailable: {
    backgroundColor: '#4B5563',
    borderColor: '#6B7280',
    opacity: 0.4,
  },
  timeOptionBooked: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
  },
  darkTimeOptionBooked: {
    backgroundColor: '#7F1D1D',
    borderColor: '#F87171',
  },
  timeOptionReservation: {
    backgroundColor: '#FFFBEB',
    borderColor: '#FED7AA',
  },
  darkTimeOptionReservation: {
    backgroundColor: '#451A03',
    borderColor: '#F59E0B',
  },
  timeOptionTextUnavailable: {
    color: '#9CA3AF',
  },
  timeOptionTextBooked: {
    color: '#DC2626',
  },
  timeOptionTextReservation: {
    color: '#D97706',
  },
  conflictIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.1)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  conflictText: {
    fontSize: 10,
    fontWeight: '500',
    color: '#6B7280',
    marginLeft: 4,
  },
  darkConflictText: {
    color: '#9CA3AF',
  },
  
  // Custom Time Legend Styles
  customTimeLegend: {
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },
  customTimeLegendTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 12,
  },
  darkCustomTimeLegendTitle: {
    color: '#D1D5DB',
  },
  customTimeLegendGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  
  // Hour and Minute Picker Styles
  hourMinutePickerContainer: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingVertical: 16,
    height: 350,
  },
  pickerColumn: {
    flex: 1,
    marginHorizontal: 8,
  },
  pickerLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#374151',
    textAlign: 'center',
    marginBottom: 12,
  },
  darkPickerLabel: {
    color: '#D1D5DB',
  },
  pickerScrollView: {
    flex: 1,
    maxHeight: 300,
  },
  pickerOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: 16,
    marginBottom: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    backgroundColor: 'white',
  },
  pickerOptionSelected: {
    borderColor: '#3B82F6',
    backgroundColor: '#EFF6FF',
  },
  pickerOptionUnavailable: {
    backgroundColor: '#F3F4F6',
    borderColor: '#E5E7EB',
    opacity: 0.6,
  },
  pickerOptionBooked: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
  },
  pickerOptionReservation: {
    backgroundColor: '#FFFBEB',
    borderColor: '#FED7AA',
  },
  darkPickerOption: {
    borderColor: '#6B7280',
    backgroundColor: '#4B5563',
  },
  darkPickerOptionSelected: {
    borderColor: '#3B82F6',
    backgroundColor: '#1E3A8A',
  },
  darkPickerOptionUnavailable: {
    backgroundColor: '#4B5563',
    borderColor: '#6B7280',
    opacity: 0.4,
  },
  darkPickerOptionBooked: {
    backgroundColor: '#7F1D1D',
    borderColor: '#F87171',
  },
  darkPickerOptionReservation: {
    backgroundColor: '#451A03',
    borderColor: '#F59E0B',
  },
  pickerOptionText: {
    fontSize: 16,
    fontWeight: '500',
    color: '#374151',
  },
  darkPickerOptionText: {
    color: '#F9FAFB',
  },
  pickerOptionTextSelected: {
    color: '#3B82F6',
    fontWeight: '600',
  },
  pickerOptionTextUnavailable: {
    color: '#9CA3AF',
  },
  pickerOptionTextBooked: {
    color: '#DC2626',
  },
  pickerOptionTextReservation: {
    color: '#D97706',
  },
  pickerOptionInvalid: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
  },
  darkPickerOptionInvalid: {
    backgroundColor: '#4B5563',
    borderColor: '#6B7280',
  },
  pickerOptionTextInvalid: {
    color: '#9CA3AF',
  },
  selectedTimeDisplay: {
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: 8,
    padding: 16,
    marginHorizontal: 20,
    marginBottom: 16,
    alignItems: 'center',
  },
  darkSelectedTimeDisplay: {
    backgroundColor: '#1E3A8A',
    borderColor: '#3B82F6',
  },
  selectedTimeLabel: {
    fontSize: 14,
    color: '#6B7280',
    marginBottom: 4,
  },
  darkSelectedTimeLabel: {
    color: '#9CA3AF',
  },
  selectedTimeValue: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1E40AF',
  },
  darkSelectedTimeValue: {
    color: '#93C5FD',
  },
  timeSelectionNote: {
    fontSize: 12,
    color: '#6B7280',
    textAlign: 'center',
    marginTop: 8,
    fontStyle: 'italic',
  },
  darkTimeSelectionNote: {
    color: '#9CA3AF',
  },
});

export default RealtimeCalendar;

