import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  Alert,
  ActivityIndicator,
  Dimensions,
  Linking,
  Share,
  RefreshControl,
  Modal,
  Animated,
  PanResponder,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useAppContext } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { Gym, OperatingHours } from '../../types';
import { firebaseService } from '../../services/FirebaseService';
import MapView, { Marker, PROVIDER_GOOGLE } from 'react-native-maps';
import Geolocation from '@react-native-community/geolocation';
import GymImageSlideshow from '../../components/GymImageSlideshow';

const { width, height } = Dimensions.get('window');

interface BarangayContact {
  captainName: string;
  contactNumber: string;
  contactPerson: string;
  address: string;
  barangayName: string;
  city: string;
  province: string;
}

interface ModalContent {
  title: string;
  content: string;
  icon: React.ReactNode;
  bgColor: string;
}

const GymDetailsScreen: React.FC = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const { isDarkMode } = useAppContext();
  const { user } = useAuth();
  
  // Core state
  const [gym, setGym] = useState<Gym | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [maintenanceMode, setMaintenanceMode] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [gymImages, setGymImages] = useState<any[]>([]);
  
  // Additional data state
  const [termsAndConditions, setTermsAndConditions] = useState<any | null>(null);
  const [termsLoading, setTermsLoading] = useState(false);
  const [barangayContact, setBarangayContact] = useState<BarangayContact | null>(null);
  const [barangayLoading, setBarangayLoading] = useState(false);
  const [charges, setCharges] = useState<any[]>([]);
  const [chargesLoading, setChargesLoading] = useState(false);
  
  // UI state
  const [showFullDescription, setShowFullDescription] = useState(false);
  const [isFavorited, setIsFavorited] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalContent, setModalContent] = useState<ModalContent | null>(null);
  
  // Reservation modal state
  const [showReservationModal, setShowReservationModal] = useState(false);
  const [reservationType, setReservationType] = useState<'reserve' | 'book' | null>(null);
  
  // Chat topic selection state
  const [showTopicModal, setShowTopicModal] = useState(false);
  const [chatTopics, setChatTopics] = useState<any[]>([]);
  const [topicsLoading, setTopicsLoading] = useState(false);
  
  // Location and map state
  const [userLocation, setUserLocation] = useState<{ latitude: number; longitude: number } | null>(null);
  const [distance, setDistance] = useState<number | null>(null);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [mapRegion, setMapRegion] = useState({
    latitude: 14.5995,
    longitude: 120.9842,
    latitudeDelta: 0.01,
    longitudeDelta: 0.01,
  });
  
  // Navigation state
  const [showDirections, setShowDirections] = useState(false);
  const [directionsResult, setDirectionsResult] = useState<any | null>(null);
  const [currentStep, setCurrentStep] = useState(0);
  const [totalSteps, setTotalSteps] = useState(0);
  const [isAnimating, setIsAnimating] = useState(false);
  const [autoNavigationTriggered, setAutoNavigationTriggered] = useState(false);
  
  // Animation state
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(50)).current;
  const scaleAnim = useRef(new Animated.Value(0.9)).current;

  const { gymId } = route.params as { gymId: string };

  // Animation effects
  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 800,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 600,
        useNativeDriver: true,
      }),
      Animated.spring(scaleAnim, {
        toValue: 1,
        tension: 50,
        friction: 7,
        useNativeDriver: true,
      }),
    ]).start();
  }, [gym]);

  useEffect(() => {
    loadGymDetails();
    getUserLocation();
  }, [gymId]);

  useEffect(() => {
    if (gym) {
      setMapRegion({
        latitude: gym.latitude,
        longitude: gym.longitude,
        latitudeDelta: 0.01,
        longitudeDelta: 0.01,
      });
      calculateDistance();
    }
  }, [gym, userLocation]);

  const loadGymDetails = async () => {
    try {
      setLoading(true);
      setError(null);
      setMaintenanceMode(false);
      console.log('🔄 Loading gym details for ID:', gymId);
      
      // Load gym from Firebase
      const firebaseGyms = await firebaseService.getGyms();
      const foundGym = firebaseGyms.find(g => g.id === gymId || g.gymId === gymId);
      
      if (!foundGym) {
        throw new Error('Gym not found');
      }

      // Load amenities, operating hours, terms, charges, and images from subcollections
      const [amenities, operatingHours, gymConfig, gymCharges, images] = await Promise.all([
        firebaseService.getAmenities(foundGym.id),
        firebaseService.getOperatingHours(foundGym.id),
        firebaseService.getGymConfiguration(foundGym.id),
        firebaseService.getCharges(foundGym.id),
        firebaseService.getGymImages(foundGym.id)
      ]);
      
      // Load terms and conditions and barangay contact separately
      await Promise.all([
        loadTermsAndConditions(foundGym.id),
        loadBarangayContact(foundGym.barangayId || foundGym.id)
      ]);

      // Transform to Gym interface
      const gymData: Gym = {
        id: foundGym.id,
        gymId: foundGym.gymId || foundGym.id,
        name: foundGym.name || 'Unnamed Gym',
        barangayId: foundGym.barangayId || '',
        barangay: foundGym.barangay || 'Unknown Barangay',
        description: foundGym.description || 'No description available',
        latitude: foundGym.latitude || 0,
        longitude: foundGym.longitude || 0,
        address: foundGym.address || 'Address not available',
        pricePerHour: foundGym.pricePerHour || 0,
        courtType: foundGym.courtType || 'Multi-purpose',
        capacity: foundGym.capacity || 0,
        status: foundGym.status || 'available',
        amenities: amenities.map(amenity => amenity.name).filter(Boolean),
        operatingHours: operatingHours as unknown as OperatingHours,
        imageUrl: foundGym.imageUrl,
        imagePath: foundGym.imagePath,
        isVisible: foundGym.isVisible !== undefined ? foundGym.isVisible : true,
        createdAt: foundGym.createdAt,
        updatedAt: foundGym.updatedAt,
        // Night pricing configuration
        nightRateEnabled: foundGym.nightRateEnabled || false,
        nightRate: foundGym.nightRate || 0,
        nightStart: foundGym.nightStart || '18:00',
        nightEnd: foundGym.nightEnd || '06:00',
        // MOA configuration from gym config
        requireMOAForWeekly: gymConfig?.requireMOAForWeekly || false,
        requireMOAForMonthly: gymConfig?.requireMOAForMonthly || false,
        moaTemplateUrl: gymConfig?.moaTemplateUrl,
        // Physical details
        hectares: foundGym.hectares || 0,
        totalArea: foundGym.totalArea || 0,
        parkingSpaces: foundGym.parkingSpaces || 0,
        restrooms: foundGym.restrooms || 0,
        changingRooms: foundGym.changingRooms || 0,
        storageRooms: foundGym.storageRooms || 0,
        lightingType: foundGym.lightingType || 'LED',
        flooringType: foundGym.flooringType || 'Concrete',
        roofType: foundGym.roofType || 'Concrete',
        // Facility features
        accessibility: foundGym.accessibility || false,
        airConditioning: foundGym.airConditioning || false,
        soundSystem: foundGym.soundSystem || false,
        wifiAvailable: foundGym.wifiAvailable || false,
        securityFeatures: Array.isArray(foundGym.securityFeatures) ? foundGym.securityFeatures : [],
        emergencyExits: foundGym.emergencyExits || 0,
        fireExtinguishers: foundGym.fireExtinguishers || 0,
        firstAidKit: foundGym.firstAidKit || false,
        contactPerson: foundGym.contactPerson || '',
        contactNumber: foundGym.contactNumber || '',
        email: foundGym.email || '',
        establishedYear: foundGym.establishedYear || new Date().getFullYear(),
        lastRenovation: foundGym.lastRenovation || new Date().getFullYear(),
        specialFeatures: Array.isArray(foundGym.specialFeatures) ? foundGym.specialFeatures : [],
        rulesAndRegulations: Array.isArray(foundGym.rulesAndRegulations) ? foundGym.rulesAndRegulations : [],
        bookingRequirements: Array.isArray(foundGym.bookingRequirements) ? foundGym.bookingRequirements : []
      };

      setGym(gymData);
      setGymImages(images);
      setCharges(gymCharges || []);
      console.log('✅ Gym details loaded successfully:', gymData.name, 'isVisible:', gymData.isVisible, 'images:', images.length, 'charges:', gymCharges?.length || 0);
      
      // Check if gym is in maintenance mode
      if (gymData.status === 'maintenance' || !gymData.isVisible) {
        setMaintenanceMode(true);
      } else {
        setMaintenanceMode(false);
      }
    } catch (error) {
      console.error('❌ Error loading gym details:', error);
      setError(error instanceof Error ? error.message : 'Failed to load gym details');
    } finally {
      setLoading(false);
    }
  };

  const loadTermsAndConditions = async (gymId: string) => {
    try {
      setTermsLoading(true);
      console.log('🔄 Loading terms and conditions for gym:', gymId);
      
      // Note: getGymTermsFromSettings method needs to be implemented in FirebaseService
      const terms = null; // Placeholder until method is implemented
      setTermsAndConditions(terms);
      
      if (terms) {
        console.log('✅ Terms and conditions loaded successfully');
      } else {
        console.log('ℹ️ No terms and conditions found for this gym');
      }
      
      return terms;
    } catch (error) {
      console.error('❌ Error loading terms and conditions:', error);
      return null;
    } finally {
      setTermsLoading(false);
    }
  };

  const loadBarangayContact = async (barangayId: string) => {
    try {
      setBarangayLoading(true);
      console.log('🔄 Loading barangay contact for ID:', barangayId);
      
      const barangay = await firebaseService.getBarangayById(barangayId);
      
      if (barangay) {
        const contactInfo: BarangayContact = {
          captainName: barangay.captain || 'Unknown Captain',
          contactNumber: barangay.contactNumber || '',
          contactPerson: barangay.captain || '',
          address: barangay.address || '',
          barangayName: barangay.name || '',
          city: '', // Not available in mobile Barangay interface
          province: '' // Not available in mobile Barangay interface
        };
        
        setBarangayContact(contactInfo);
        console.log('✅ Barangay contact loaded successfully:', contactInfo.captainName);
      } else {
        console.log('ℹ️ No barangay found for ID:', barangayId);
        setBarangayContact(null);
      }
    } catch (error) {
      console.error('❌ Error loading barangay contact:', error);
      setBarangayContact(null);
    } finally {
      setBarangayLoading(false);
    }
  };


  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await loadGymDetails();
      console.log('✅ Gym details refreshed manually');
    } catch (error) {
      console.error('❌ Error refreshing gym details:', error);
    } finally {
      setIsRefreshing(false);
    }
  };

  const getUserLocation = async () => {
    try {
      const LocationService = require('../../services/LocationService').default;
      const locationService = LocationService.getInstance();
      const location = await locationService.getCurrentLocation();
      
      if (location) {
        setUserLocation(location);
        console.log('✅ User location obtained:', location);
        setLocationError(null);
      } else {
        setLocationError('Unable to retrieve your location. Please enable location services.');
      }
    } catch (error) {
      console.error('❌ Error getting location:', error);
      setLocationError('Unable to retrieve your location. Please enable location services.');
    }
  };

  const calculateDistance = () => {
    if (!userLocation || !gym) return;

    const R = 6371; // Earth's radius in kilometers
    const dLat = (gym.latitude - userLocation.latitude) * Math.PI / 180;
    const dLng = (gym.longitude - userLocation.longitude) * Math.PI / 180;
    const a = 
      Math.sin(dLat/2) * Math.sin(dLat/2) +
      Math.cos(userLocation.latitude * Math.PI / 180) * Math.cos(gym.latitude * Math.PI / 180) * 
      Math.sin(dLng/2) * Math.sin(dLng/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    const calculatedDistance = R * c;
    
    setDistance(calculatedDistance);
    console.log('📍 Distance calculated:', calculatedDistance.toFixed(2), 'km');
  };

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('en-PH', {
      style: 'currency',
      currency: 'PHP',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(price);
  };

  const calculateMinimumCost = () => {
    if (!gym) return 0;
    
    const baseRate = gym.pricePerHour || 0;
    const requiredCharges = charges.filter(charge => charge.isRequired && charge.status === 'active');
    
    let totalRequiredCharges = 0;
    requiredCharges.forEach(charge => {
      if (charge.type === 'hourly') {
        totalRequiredCharges += charge.amount; // For 1 hour
      } else if (charge.type === 'one_time') {
        totalRequiredCharges += charge.amount;
      }
      // Add other charge types as needed (daily, monthly)
    });
    
    return baseRate + totalRequiredCharges;
  };

  const getDisplayRateWithCharges = () => {
    if (!gym) return { rate: 0, isNightRate: false, label: 'base rate' };
    
    const displayRate = getDisplayRate(gym);
    const requiredCharges = charges.filter(charge => charge.isRequired && charge.status === 'active');
    
    let totalRequiredCharges = 0;
    requiredCharges.forEach(charge => {
      if (charge.type === 'hourly') {
        totalRequiredCharges += charge.amount; // For 1 hour
      } else if (charge.type === 'one_time') {
        totalRequiredCharges += charge.amount;
      }
    });
    
    return {
      rate: displayRate.rate + totalRequiredCharges,
      isNightRate: displayRate.isNightRate,
      label: displayRate.isNightRate ? 'night rate (incl. charges)' : 'per hour (incl. charges)'
    };
  };

  const hasRequiredCharges = () => {
    return charges && charges.length > 0 && charges.some(charge => charge.isRequired && charge.status === 'active');
  };

  const hasOptionalCharges = () => {
    return charges && charges.length > 0 && charges.some(charge => !charge.isRequired && charge.status === 'active');
  };

  const isNightTime = (gym: Gym): boolean => {
    if (!gym.nightRateEnabled || !gym.nightStart || !gym.nightEnd || !gym.nightRate) {
      return false;
    }

    const now = new Date();
    const currentTime = now.getHours() * 60 + now.getMinutes(); // Convert to minutes
    
    // Convert night start and end times to minutes
    const timeToMinutes = (time: string): number => {
      const [hours, minutes] = time.split(':').map(Number);
      return hours * 60 + minutes;
    };
    
    const nightStartMinutes = timeToMinutes(gym.nightStart);
    const nightEndMinutes = timeToMinutes(gym.nightEnd);
    
    // Handle overnight periods (e.g., 18:00 to 06:00)
    if (nightStartMinutes > nightEndMinutes) {
      // Night period crosses midnight
      return currentTime >= nightStartMinutes || currentTime < nightEndMinutes;
    } else {
      // Night period within same day
      return currentTime >= nightStartMinutes && currentTime < nightEndMinutes;
    }
  };

  const getDisplayRate = (gym: Gym): { rate: number; isNightRate: boolean; label: string } => {
    if (isNightTime(gym)) {
      return {
        rate: gym.nightRate || gym.pricePerHour,
        isNightRate: true,
        label: 'night rate'
      };
    }
    return {
      rate: gym.pricePerHour,
      isNightRate: false,
      label: 'base rate'
    };
  };

  const getCurrentOperatingHours = () => {
    if (!gym?.operatingHours) return null;
    
    const today = new Date().toLocaleDateString('en-US', { weekday: 'short' }).toLowerCase();
    const dayMap: { [key: string]: string } = {
      'mon': 'monday',
      'tue': 'tuesday', 
      'wed': 'wednesday',
      'thu': 'thursday',
      'fri': 'friday',
      'sat': 'saturday',
      'sun': 'sunday'
    };
    const todayKey = dayMap[today] as keyof OperatingHours;
    return todayKey ? gym.operatingHours[todayKey] : null;
  };

  const isGymClosedForToday = (gym: Gym): boolean => {
    if (!gym.operatingHours) return true;
    
    const today = new Date().toLocaleDateString('en-US', { weekday: 'long' }).toLowerCase();
    const dayHours = gym.operatingHours[today];
    
    if (!dayHours || !dayHours.isOpen) return true;
    
    const closeTime = dayHours.closeTime || dayHours.close;
    if (!closeTime) return true;
    
    // Get current time in 24-hour format
    const now = new Date();
    const currentTime = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;
    
    // Convert times to minutes for comparison
    const timeToMinutes = (time: string) => {
      const [hours, minutes] = time.split(':').map(Number);
      return hours * 60 + minutes;
    };
    
    const currentMinutes = timeToMinutes(currentTime);
    const closeMinutes = timeToMinutes(closeTime);
    
    // Return true if current time is beyond close time
    return currentMinutes >= closeMinutes;
  };

  const getGymAvailabilityStatus = (gym: Gym): { status: string; isAvailable: boolean; reason?: string; canBook?: boolean } => {
    // First check if gym is visible (maintenance mode)
    if (!gym.isVisible) {
      return { 
        status: 'maintenance', 
        isAvailable: false, 
        reason: 'Under maintenance',
        canBook: false
      };
    }
    
    // If gym is marked as unavailable in Firebase, respect that
    if (gym.status === 'unavailable') {
      return { 
        status: 'unavailable', 
        isAvailable: false, 
        reason: 'Currently unavailable',
        canBook: false
      };
    }
    
    // If gym is marked as maintenance in Firebase, respect that
    if (gym.status === 'maintenance') {
      return { 
        status: 'maintenance', 
        isAvailable: false, 
        reason: 'Under maintenance',
        canBook: false
      };
    }
    
    // If gym is marked as available in Firebase, show as available regardless of operating hours
    if (gym.status === 'available') {
      return { 
        status: 'available', 
        isAvailable: true, 
        reason: 'Available for booking',
        canBook: true
      };
    }
    
    // Default fallback
    const fallbackStatus = (gym.status || 'available') as 'available' | 'maintenance' | 'closed' | 'unavailable';
    return { 
      status: fallbackStatus, 
      isAvailable: fallbackStatus === 'available',
      canBook: fallbackStatus === 'available'
    };
  };

  const formatOperatingHours = (hours: any) => {
    if (!hours) return 'Not available';
    
    const days = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
    const dayNames = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
    
    return days.map((day, index) => {
      const dayHours = hours[day];
      if (dayHours && dayHours.isOpen) {
        return `${dayNames[index]}: ${dayHours.openTime || dayHours.open} - ${dayHours.closeTime || dayHours.close}`;
      }
      return `${dayNames[index]}: Closed`;
    }).join('\n');
  };

  const handleShare = async () => {
    if (gym) {
      try {
        await Share.share({
          message: `Check out ${gym.name} at ${gym.barangay}. Book your gym session now!`,
          title: `${gym.name} - Gym Details`,
        });
      } catch (error) {
        console.log('Error sharing:', error);
      }
    }
  };

  const handleToggleFavorite = async () => {
    if (!gym || !user) {
      Alert.alert('Login Required', 'Please log in to add favorites.');
      return;
    }
    
    try {
      if (isFavorited) {
        await firebaseService.removeFromFavorites(user.id || '', gymId);
        setIsFavorited(false);
      } else {
        await firebaseService.addToFavorites(user.id || '', gymId, gym?.name || '', gym?.barangay || '', gym?.barangayId || '');
        setIsFavorited(true);
      }
    } catch (error) {
      console.error('Error toggling favorite:', error);
      Alert.alert('Error', 'Failed to update favorite. Please try again.');
    }
  };

  const handleBookNow = () => {
    if (!user) {
      Alert.alert(
        'Login Required',
        'Please log in to make a reservation or booking.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Log In', onPress: () => (navigation as any).navigate('Login') }
        ]
      );
      return;
    }
    // Open the reservation type selection modal
    setReservationType(null); // Reset selection
    setShowReservationModal(true);
  };

  const handleReservationContinue = () => {
    if (!reservationType) {
      Alert.alert('Selection Required', 'Please select either Reserve or Book to continue.');
      return;
    }

    setShowReservationModal(false);

    // Navigate based on reservation type
    if (reservationType === 'reserve') {
      // Navigate to Reservation screen for reserve-only flow
      (navigation as any).navigate('ReservationScreen', { 
        gymId,
        gymName: gym?.name || 'Gym',
        pricePerHour: gym?.pricePerHour || 0
      });
    } else {
      // Navigate to booking form for immediate booking
      (navigation as any).navigate('BookingForm', { 
        gymId,
        reservationType: 'book'
      });
    }
  };

  const handleOpenChat = async () => {
    if (!user) {
      Alert.alert(
        'Login Required',
        'Please log in to chat with barangay staff.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Log In', onPress: () => (navigation as any).navigate('Login') }
        ]
      );
      return;
    }

    if (!gym) {
      Alert.alert('Error', 'Gym information not available.');
      return;
    }

    // Close the contact modal if open
    closeModal();

    // Load chat topics and show topic selection modal
    setTopicsLoading(true);
    try {
      const topics = await firebaseService.getChatTopics();
      setChatTopics(topics);
      setShowTopicModal(true);
    } catch (error) {
      console.error('Error loading chat topics:', error);
      Alert.alert('Error', 'Failed to load chat topics. Please try again.');
    } finally {
      setTopicsLoading(false);
    }
  };

  const handleTopicSelect = (topic: any) => {
    if (!gym) {
      Alert.alert('Error', 'Gym information not available.');
      return;
    }
    
    setShowTopicModal(false);
    
    // Navigate to ChatScreen with gym context and selected topic
    (navigation as any).navigate('Chat', {
      gymId: gym.id || gymId,
      gymName: gym.name,
      barangayId: gym.barangayId,
      barangay: gym.barangay,
      topicId: topic.id,
      topicName: topic.name,
    });
  };

  const openModal = (title: string, content: string, icon: React.ReactNode, bgColor: string) => {
    setModalContent({ title, content, icon, bgColor });
    setIsModalOpen(true);
  };

  const openContactModal = () => {
    setModalContent({ 
      title: 'Contact Information', 
      content: 'contact', 
      icon: <Icon name="contact-phone" size={24} color="#10B981" />, 
      bgColor: '#ECFDF5' 
    });
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setModalContent(null);
  };

  const openDirections = () => {
    if (gym) {
      const url = `https://www.google.com/maps/dir/?api=1&destination=${gym.latitude},${gym.longitude}`;
      Linking.openURL(url);
    }
  };

  const callBarangay = () => {
    if (barangayContact?.contactNumber) {
      Linking.openURL(`tel:${barangayContact.contactNumber}`);
    }
  };

  const getDirections = () => {
    if (!userLocation || !gym) {
      Alert.alert('Location Required', 'Please enable location services to get directions.');
      return;
    }

    const url = `https://www.google.com/maps/dir/?api=1&origin=${userLocation.latitude},${userLocation.longitude}&destination=${gym.latitude},${gym.longitude}&travelmode=driving`;
    Linking.openURL(url);
  };

  const clearDirections = () => {
    setShowDirections(false);
    setDirectionsResult(null);
    setCurrentStep(0);
    setTotalSteps(0);
    setIsAnimating(false);
  };

  const nextStep = () => {
    if (currentStep < totalSteps - 1) {
      setCurrentStep(currentStep + 1);
    }
  };

  const previousStep = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
    }
  };

  const getCurrentStep = () => {
    if (!directionsResult || !directionsResult.routes || !directionsResult.routes[0]) {
      return null;
    }
    const route = directionsResult.routes[0];
    const leg = route.legs[0];
    return leg.steps[currentStep] || null;
  };

  const startAutoNavigation = () => {
    if (!userLocation || !gym) {
      Alert.alert('Location Required', 'Please enable location services to start navigation.');
      return;
    }
    setAutoNavigationTriggered(true);
    getDirections();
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
        <Text style={[styles.errorText, isDarkMode && styles.darkErrorText]}>Gym not found</Text>
        <TouchableOpacity 
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <Text style={styles.backButtonText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const availabilityStatus = getGymAvailabilityStatus(gym);
  const displayRate = getDisplayRateWithCharges();
  const currentHours = getCurrentOperatingHours();

  return (
    <View style={[styles.container, isDarkMode && styles.darkContainer]}>
      <ScrollView
        style={styles.scrollView}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={handleRefresh}
            colors={['#3B82F6']}
            tintColor="#3B82F6"
          />
        }
        showsVerticalScrollIndicator={false}
      >
        {/* Header Image */}
        <Animated.View 
          style={[
            styles.imageContainer,
            {
              opacity: fadeAnim,
              transform: [{ scale: scaleAnim }]
            }
          ]}
        >
          {/* Use slideshow if multiple images, otherwise use single image */}
          {gymImages && gymImages.length > 0 ? (
            <GymImageSlideshow
              images={gymImages}
              isVisible={gym.isVisible !== false}
              height={300}
              autoPlay={true}
              autoPlayInterval={5000}
            />
          ) : (
            <Image 
              source={{ uri: gym.imageUrl || 'https://via.placeholder.com/400x300?text=Gym' }} 
              style={styles.gymImage} 
            />
          )}
          
          <View style={styles.imageOverlay}>
            <View style={styles.headerActions}>
              <TouchableOpacity 
                style={styles.actionButton}
                onPress={handleShare}
              >
                <Icon name="share" size={20} color="white" />
              </TouchableOpacity>
              <TouchableOpacity 
                style={styles.actionButton}
                onPress={handleToggleFavorite}
              >
                <Icon 
                  name={isFavorited ? "favorite" : "favorite-border"} 
                  size={20} 
                  color={isFavorited ? "#EF4444" : "white"} 
                />
              </TouchableOpacity>
            </View>
          </View>
          
          {/* Status Badge */}
          <View style={[
            styles.statusBadge,
            availabilityStatus.status === 'available' ? styles.availableBadge :
            availabilityStatus.status === 'maintenance' ? styles.maintenanceBadge :
            styles.closedBadge
          ]}>
            <Text style={styles.statusText}>
              {availabilityStatus.status === 'available' ? 'Available' :
               availabilityStatus.status === 'maintenance' ? 'Maintenance' :
               'Closed'}
            </Text>
          </View>
        </Animated.View>

        {/* Content */}
        <Animated.View 
          style={[
            styles.content,
            isDarkMode && styles.darkContent,
            {
              opacity: fadeAnim,
              transform: [{ translateY: slideAnim }],
              paddingBottom: 100 // Add padding to prevent content from being hidden behind fixed button
            }
          ]}
        >
          {/* Gym Header */}
          <View style={styles.header}>
            <Text style={[styles.gymName, isDarkMode && styles.darkGymName]}>{gym.name}</Text>
            <View style={styles.locationContainer}>
              <Icon name="location-on" size={16} color="#3B82F6" />
              <Text style={[styles.location, isDarkMode && styles.darkLocation]}>{gym.barangay}</Text>
              {distance && (
                <Text style={[styles.distance, isDarkMode && styles.darkDistance]}>
                  • {distance.toFixed(1)} km away
                </Text>
              )}
            </View>
            <View style={styles.ratingContainer}>
              <Icon name="star" size={16} color="#F59E0B" />
              <Text style={[styles.rating, isDarkMode && styles.darkRating]}>4.8 (24 reviews)</Text>
            </View>
          </View>

          {/* Price Section */}
          <View style={[styles.priceContainer, isDarkMode && styles.darkPriceContainer]}>
            <View style={styles.priceHeader}>
              <Text style={[styles.priceLabel, isDarkMode && styles.darkPriceLabel]}>
                {displayRate.label}
              </Text>
              {displayRate.isNightRate && (
                <View style={styles.nightRateBadge}>
                  <Icon name="nightlight-round" size={14} color="#F59E0B" />
                  <Text style={styles.nightRateText}>Night Rate</Text>
                </View>
              )}
            </View>
            <Text style={[styles.price, isDarkMode && styles.darkPrice]}>
              {formatPrice(displayRate.rate)}
            </Text>
            {hasRequiredCharges() && (
              <Text style={[styles.chargesNote, isDarkMode ? styles.darkChargesNote : null]}>
                *Includes required charges
              </Text>
            )}
          </View>

          {/* Minimum Total Cost Section */}
          {hasRequiredCharges() && (
            <View style={[styles.minimumCostContainer, isDarkMode ? styles.darkMinimumCostContainer : null]}>
              <View style={styles.minimumCostHeader}>
                <Icon name="attach-money" size={20} color="#3B82F6" />
                <Text style={[styles.minimumCostTitle, isDarkMode ? styles.darkMinimumCostTitle : null]}>
                  Minimum Total Cost
                </Text>
              </View>
              <Text style={[styles.minimumCostSubtitle, isDarkMode ? styles.darkMinimumCostSubtitle : null]}>
                Base rate + required charges (per hour)
              </Text>
              <Text style={[styles.minimumCostPrice, isDarkMode ? styles.darkMinimumCostPrice : null]}>
                {formatPrice(calculateMinimumCost())}
              </Text>
              <View style={[styles.minimumCostNote, isDarkMode ? styles.darkMinimumCostNote : null]}>
                <Icon name="info" size={16} color="#3B82F6" />
                <Text style={[styles.minimumCostNoteText, isDarkMode ? styles.darkMinimumCostNoteText : null]}>
                  This is the minimum cost for 1 hour. Required charges are automatically included in all bookings.
                </Text>
              </View>
            </View>
          )}

          {/* Quick Actions */}
          <View style={styles.quickActions}>
            <TouchableOpacity 
              style={[styles.quickActionButton, isDarkMode && styles.darkQuickActionButton]}
              onPress={openDirections}
            >
              <Icon name="directions" size={20} color="#3B82F6" />
              <Text style={[styles.quickActionText, isDarkMode && styles.darkQuickActionText]}>Directions</Text>
            </TouchableOpacity>
            <TouchableOpacity 
              style={[styles.quickActionButton, isDarkMode && styles.darkQuickActionButton]}
              onPress={() => openModal(
                'Operating Hours',
                formatOperatingHours(gym.operatingHours),
                <Icon name="schedule" size={24} color="#3B82F6" />,
                '#EBF8FF'
              )}
            >
              <Icon name="schedule" size={20} color="#8B5CF6" />
              <Text style={[styles.quickActionText, isDarkMode && styles.darkQuickActionText]}>Hours</Text>
            </TouchableOpacity>
            <TouchableOpacity 
              style={[styles.quickActionButton, isDarkMode && styles.darkQuickActionButton]}
              onPress={openContactModal}
            >
              <Icon name="contact-phone" size={20} color="#10B981" />
              <Text style={[styles.quickActionText, isDarkMode && styles.darkQuickActionText]}>Contact</Text>
            </TouchableOpacity>
          </View>

          {/* Description */}
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, isDarkMode && styles.darkSectionTitle]}>Description</Text>
            <Text style={[styles.description, isDarkMode && styles.darkDescription]}>
              {showFullDescription ? gym.description : gym.description.substring(0, 150)}
              {gym.description.length > 150 && (
                <Text 
                  style={styles.readMore}
                  onPress={() => setShowFullDescription(!showFullDescription)}
                >
                  {showFullDescription ? ' Show less' : '... Read more'}
                </Text>
              )}
            </Text>
          </View>

          {/* Amenities */}
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, isDarkMode && styles.darkSectionTitle]}>Amenities</Text>
            <View style={styles.amenitiesContainer}>
              {gym.amenities.map((amenity, index) => (
                <View key={index} style={[styles.amenityTag, isDarkMode && styles.darkAmenityTag]}>
                  <Text style={[styles.amenityText, isDarkMode && styles.darkAmenityText]}>
                    {amenity}
                  </Text>
                </View>
              ))}
            </View>
          </View>

          {/* Required Charges */}
          {hasRequiredCharges() && (
            <View style={styles.section}>
              <View style={styles.chargesSectionHeader}>
                <Icon name="warning" size={20} color="#EF4444" />
                <Text style={[styles.sectionTitle, isDarkMode && styles.darkSectionTitle]}>Required Charges</Text>
              </View>
              <Text style={[styles.chargesSectionSubtitle, isDarkMode && styles.darkChargesSectionSubtitle]}>
                These charges are automatically included in all bookings
              </Text>
              
              <View style={styles.chargesList}>
                {charges
                  .filter(charge => charge.isRequired && charge.status === 'active')
                  .map((charge) => (
                    <View key={charge.id} style={[styles.requiredChargeItem, isDarkMode ? styles.darkRequiredChargeItem : null]}>
                      <View style={styles.chargeInfo}>
                        <Text style={[styles.chargeName, isDarkMode ? styles.darkChargeName : null]}>
                          {charge.name}
                        </Text>
                        <Text style={[styles.chargeDescription, isDarkMode ? styles.darkChargeDescription : null]}>
                          {charge.description}
                        </Text>
                        <Text style={[styles.chargeType, isDarkMode ? styles.darkChargeType : null]}>
                          {charge.type === 'hourly' ? 'Per hour' : 
                           charge.type === 'one_time' ? 'One-time fee' :
                           charge.type === 'daily' ? 'Per day' :
                           charge.type === 'monthly' ? 'Per month' : charge.type}
                        </Text>
                      </View>
                      <View style={styles.chargeAmount}>
                        <Text style={[styles.chargePrice, isDarkMode ? styles.darkChargePrice : null]}>
                          {formatPrice(charge.amount)}
                        </Text>
                        <View style={styles.requiredBadge}>
                          <Text style={styles.requiredBadgeText}>Required</Text>
                        </View>
                      </View>
                    </View>
                  ))}
              </View>
              
              <View style={[styles.chargesNoteContainer, isDarkMode ? styles.darkChargesNoteContainer : null]}>
                <Icon name="info" size={16} color="#3B82F6" />
                <Text style={[styles.chargesNoteText, isDarkMode ? styles.darkChargesNoteText : null]}>
                  Required charges are automatically applied to your booking total and cannot be removed.
                </Text>
              </View>
            </View>
          )}

          {/* Optional Charges */}
          {hasOptionalCharges() && (
            <View style={styles.section}>
              <View style={styles.chargesSectionHeader}>
                <Icon name="add-circle-outline" size={20} color="#10B981" />
                <Text style={[styles.sectionTitle, isDarkMode && styles.darkSectionTitle]}>Optional Charges</Text>
              </View>
              <Text style={[styles.chargesSectionSubtitle, isDarkMode && styles.darkChargesSectionSubtitle]}>
                These charges can be selected during booking
              </Text>
              
              <View style={styles.chargesList}>
                {charges
                  .filter(charge => !charge.isRequired && charge.status === 'active')
                  .map((charge) => (
                    <View key={charge.id} style={[styles.optionalChargeItem, isDarkMode ? styles.darkOptionalChargeItem : null]}>
                      <View style={styles.chargeInfo}>
                        <Text style={[styles.chargeName, isDarkMode ? styles.darkChargeName : null]}>
                          {charge.name}
                        </Text>
                        <Text style={[styles.chargeDescription, isDarkMode ? styles.darkChargeDescription : null]}>
                          {charge.description}
                        </Text>
                        <Text style={[styles.chargeType, isDarkMode ? styles.darkChargeType : null]}>
                          {charge.type === 'hourly' ? 'Per hour' : 
                           charge.type === 'one_time' ? 'One-time fee' :
                           charge.type === 'daily' ? 'Per day' :
                           charge.type === 'monthly' ? 'Per month' : charge.type}
                        </Text>
                      </View>
                      <View style={styles.chargeAmount}>
                        <Text style={[styles.chargePrice, isDarkMode ? styles.darkChargePrice : null]}>
                          {formatPrice(charge.amount)}
                        </Text>
                        <View style={styles.optionalBadge}>
                          <Text style={styles.optionalBadgeText}>Optional</Text>
                        </View>
                      </View>
                    </View>
                  ))}
              </View>
              
              <View style={[styles.chargesNoteContainer, isDarkMode ? styles.darkChargesNoteContainer : null]}>
                <Icon name="info" size={16} color="#3B82F6" />
                <Text style={[styles.chargesNoteText, isDarkMode ? styles.darkChargesNoteText : null]}>
                  Optional charges can be selected or deselected during the booking process.
                </Text>
              </View>
            </View>
          )}

          {/* Physical Details */}
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, isDarkMode && styles.darkSectionTitle]}>Physical Details</Text>
            <View style={styles.detailsGrid}>
              <View style={[styles.detailItem, isDarkMode && styles.darkDetailItem]}>
                <Icon name="straighten" size={20} color="#10B981" />
                <Text style={[styles.detailLabel, isDarkMode && styles.darkDetailLabel]}>Hectares</Text>
                <Text style={[styles.detailValue, isDarkMode && styles.darkDetailValue]}>{gym.hectares || 0}</Text>
              </View>
              <View style={[styles.detailItem, isDarkMode && styles.darkDetailItem]}>
                <Icon name="aspect-ratio" size={20} color="#3B82F6" />
                <Text style={[styles.detailLabel, isDarkMode && styles.darkDetailLabel]}>Area (sq m)</Text>
                <Text style={[styles.detailValue, isDarkMode && styles.darkDetailValue]}>{gym.totalArea || 0}</Text>
              </View>
            </View>
          </View>

          {/* Facility Features */}
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, isDarkMode && styles.darkSectionTitle]}>Facility Features</Text>
            <View style={styles.detailsGrid}>
              <View style={[styles.detailItem, isDarkMode && styles.darkDetailItem]}>
                <Icon name="wb-sunny" size={20} color="#F59E0B" />
                <Text style={[styles.detailLabel, isDarkMode && styles.darkDetailLabel]}>Lighting</Text>
                <Text style={[styles.detailValue, isDarkMode && styles.darkDetailValue]}>{gym.lightingType || 'LED'}</Text>
              </View>
              <View style={[styles.detailItem, isDarkMode && styles.darkDetailItem]}>
                <Icon name="layers" size={20} color="#6B7280" />
                <Text style={[styles.detailLabel, isDarkMode && styles.darkDetailLabel]}>Flooring</Text>
                <Text style={[styles.detailValue, isDarkMode && styles.darkDetailValue]}>{gym.flooringType || 'Concrete'}</Text>
              </View>
              <View style={[styles.detailItem, isDarkMode && styles.darkDetailItem]}>
                <Icon name="home" size={20} color="#3B82F6" />
                <Text style={[styles.detailLabel, isDarkMode && styles.darkDetailLabel]}>Roof Type</Text>
                <Text style={[styles.detailValue, isDarkMode && styles.darkDetailValue]}>{gym.roofType || 'Concrete'}</Text>
              </View>
            </View>
            
            {/* Additional Facility Features */}
            {(gym.accessibility || gym.airConditioning || gym.soundSystem || gym.wifiAvailable || gym.firstAidKit) && (
              <View style={styles.additionalFeaturesContainer}>
                <Text style={[styles.additionalFeaturesTitle, isDarkMode && styles.darkAdditionalFeaturesTitle]}>
                  Additional Features
                </Text>
                <View style={styles.additionalFeaturesGrid}>
                  {gym.accessibility && (
                    <View style={[styles.featureTag, styles.accessibilityTag, isDarkMode && styles.darkFeatureTag]}>
                      <Icon name="accessible" size={16} color="#3B82F6" />
                      <Text style={[styles.featureText, styles.accessibilityText, isDarkMode && styles.darkFeatureText]}>
                        Accessibility
                      </Text>
                    </View>
                  )}
                  {gym.airConditioning && (
                    <View style={[styles.featureTag, styles.airConditioningTag, isDarkMode && styles.darkFeatureTag]}>
                      <Icon name="ac-unit" size={16} color="#06B6D4" />
                      <Text style={[styles.featureText, styles.airConditioningText, isDarkMode && styles.darkFeatureText]}>
                        Air Conditioning
                      </Text>
                    </View>
                  )}
                  {gym.soundSystem && (
                    <View style={[styles.featureTag, styles.soundSystemTag, isDarkMode && styles.darkFeatureTag]}>
                      <Icon name="volume-up" size={16} color="#8B5CF6" />
                      <Text style={[styles.featureText, styles.soundSystemText, isDarkMode && styles.darkFeatureText]}>
                        Sound System
                      </Text>
                    </View>
                  )}
                  {gym.wifiAvailable && (
                    <View style={[styles.featureTag, styles.wifiTag, isDarkMode && styles.darkFeatureTag]}>
                      <Icon name="wifi" size={16} color="#10B981" />
                      <Text style={[styles.featureText, styles.wifiText, isDarkMode && styles.darkFeatureText]}>
                        WiFi Available
                      </Text>
                    </View>
                  )}
                  {gym.firstAidKit && (
                    <View style={[styles.featureTag, styles.firstAidTag, isDarkMode && styles.darkFeatureTag]}>
                      <Icon name="medical-services" size={16} color="#EF4444" />
                      <Text style={[styles.featureText, styles.firstAidText, isDarkMode && styles.darkFeatureText]}>
                        First Aid Kit
                      </Text>
                    </View>
                  )}
                </View>
              </View>
            )}
          </View>

          {/* Special Features */}
          {gym.specialFeatures && gym.specialFeatures.length > 0 && (
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, isDarkMode && styles.darkSectionTitle]}>Special Features</Text>
              <View style={styles.specialFeaturesContainer}>
                {gym.specialFeatures.map((feature, index) => (
                  <View key={index} style={[styles.specialFeatureTag, isDarkMode && styles.darkSpecialFeatureTag]}>
                    <Icon name="star" size={16} color="#8B5CF6" />
                    <Text style={[styles.specialFeatureText, isDarkMode && styles.darkSpecialFeatureText]}>
                      {feature}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          {/* Rules and Regulations */}
          {gym.rulesAndRegulations && gym.rulesAndRegulations.length > 0 && (
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, isDarkMode && styles.darkSectionTitle]}>Rules and Regulations</Text>
              <View style={[styles.rulesContainer, isDarkMode && styles.darkRulesContainer]}>
                {gym.rulesAndRegulations.map((rule, index) => (
                  <View key={index} style={styles.ruleItem}>
                    <Icon name="check-circle" size={16} color="#10B981" />
                    <Text style={[styles.ruleText, isDarkMode && styles.darkRuleText]}>{rule}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          {/* Booking Requirements */}
          {gym.bookingRequirements && gym.bookingRequirements.length > 0 && (
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, isDarkMode && styles.darkSectionTitle]}>Booking Requirements</Text>
              <View style={[styles.requirementsContainer, isDarkMode && styles.darkRequirementsContainer]}>
                {gym.bookingRequirements.map((requirement, index) => (
                  <View key={index} style={styles.requirementItem}>
                    <Icon name="info" size={16} color="#3B82F6" />
                    <Text style={[styles.requirementText, isDarkMode && styles.darkRequirementText]}>{requirement}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          {/* Location Section */}
          <View style={styles.section}>
            <View style={styles.locationHeader}>
              <Text style={[styles.sectionTitle, isDarkMode && styles.darkSectionTitle]}>Location</Text>
              {!autoNavigationTriggered && userLocation && (
                <View style={[styles.autoNavBadge, isDarkMode && styles.darkAutoNavBadge]}>
                  <View style={styles.pulseDot} />
                  <Text style={[styles.autoNavText, isDarkMode && styles.darkAutoNavText]}>Auto-navigation ready</Text>
                </View>
              )}
              {isAnimating && (
                <View style={[styles.animationBadge, isDarkMode && styles.darkAnimationBadge]}>
                  <View style={styles.pingDot} />
                  <Text style={[styles.animationText, isDarkMode && styles.darkAnimationText]}>Animation active</Text>
                </View>
              )}
            </View>
            
            {distance && (
              <View style={[styles.distanceBadge, isDarkMode && styles.darkDistanceBadge]}>
                <Icon name="route" size={16} color="#3B82F6" />
                <Text style={[styles.distanceText, isDarkMode && styles.darkDistanceText]}>
                  {distance.toFixed(1)} km away
                </Text>
              </View>
            )}

            <View style={styles.addressContainer}>
              <Icon name="location-on" size={20} color="#3B82F6" />
              <View style={styles.addressTextContainer}>
                <Text style={[styles.addressText, isDarkMode && styles.darkAddressText]}>{gym.address}</Text>
                <Text style={[styles.barangayText, isDarkMode && styles.darkBarangayText]}>{gym.barangay}</Text>
              </View>
            </View>

            {/* Interactive Map */}
            <View style={styles.mapContainer}>
              <MapView
                provider={PROVIDER_GOOGLE}
                style={styles.map}
                region={mapRegion}
                showsUserLocation={true}
                showsMyLocationButton={true}
                showsCompass={true}
                showsScale={true}
              >
                <Marker
                  coordinate={{
                    latitude: gym.latitude,
                    longitude: gym.longitude,
                  }}
                  title={gym.name}
                  description={gym.address}
                >
                  <View style={styles.customMarker}>
                    <Icon name="fitness-center" size={20} color="white" />
                  </View>
                </Marker>
              </MapView>
            </View>

            {/* Navigation Controls */}
            <View style={styles.navigationControls}>
              <TouchableOpacity 
                style={[styles.navButton, styles.getLocationButton]}
                onPress={getUserLocation}
              >
                <Icon name="my-location" size={16} color="white" />
                <Text style={styles.navButtonText}>
                  {userLocation ? 'Update Location' : 'Get My Location'}
                </Text>
              </TouchableOpacity>

              {!autoNavigationTriggered && userLocation && (
                <TouchableOpacity 
                  style={[styles.navButton, styles.autoNavButton]}
                  onPress={startAutoNavigation}
                >
                  <Icon name="navigation" size={16} color="white" />
                  <Text style={styles.navButtonText}>Auto-Navigate</Text>
                </TouchableOpacity>
              )}

              {userLocation && (
                <TouchableOpacity 
                  style={[styles.navButton, showDirections ? styles.clearRouteButton : styles.startNavButton]}
                  onPress={showDirections ? clearDirections : getDirections}
                >
                  <Icon name="navigation" size={16} color="white" />
                  <Text style={styles.navButtonText}>
                    {showDirections ? 'Clear Route' : 'Start Navigation'}
                  </Text>
                </TouchableOpacity>
              )}

              <TouchableOpacity 
                style={[styles.navButton, styles.openMapsButton, isDarkMode && styles.darkOpenMapsButton]}
                onPress={openDirections}
              >
                <Icon name="open-in-new" size={16} color={isDarkMode ? "#D1D5DB" : "#374151"} />
                <Text style={[styles.navButtonText, styles.openMapsText, isDarkMode && styles.darkOpenMapsText]}>
                  Open in Maps
                </Text>
              </TouchableOpacity>
            </View>

            {/* Location Error */}
            {locationError && (
              <View style={[styles.locationErrorContainer, isDarkMode && styles.darkLocationErrorContainer]}>
                <Icon name="error-outline" size={16} color="#EF4444" />
                <Text style={[styles.locationErrorText, isDarkMode && styles.darkLocationErrorText]}>{locationError}</Text>
              </View>
            )}

            {/* Distance Information */}
            {distance && (
              <View style={[styles.distanceInfo, isDarkMode && styles.darkDistanceInfo]}>
                <View style={styles.distanceInfoHeader}>
                  <Text style={[styles.distanceInfoTitle, isDarkMode && styles.darkDistanceInfoTitle]}>
                    Distance from your location
                  </Text>
                  <Text style={[styles.distanceInfoSubtitle, isDarkMode && styles.darkDistanceInfoSubtitle]}>
                    {distance < 1 
                      ? `${(distance * 1000).toFixed(0)} meters away`
                      : `${distance.toFixed(1)} kilometers away`
                    }
                  </Text>
                </View>
                <View style={styles.distanceInfoValue}>
                  <Text style={[styles.distanceInfoNumber, isDarkMode && styles.darkDistanceInfoNumber]}>
                    {distance < 1 
                      ? `${(distance * 1000).toFixed(0)}m`
                      : `${distance.toFixed(1)}km`
                    }
                  </Text>
                  <Text style={[styles.distanceInfoLabel, isDarkMode && styles.darkDistanceInfoLabel]}>straight line</Text>
                </View>
              </View>
            )}

            {/* Turn-by-Turn Navigation */}
            {showDirections && directionsResult && (
              <View style={[styles.turnByTurnContainer, isDarkMode && styles.darkTurnByTurnContainer]}>
                <View style={styles.turnByTurnHeader}>
                  <View style={styles.turnByTurnTitleContainer}>
                    <Icon name="navigation" size={20} color="#3B82F6" />
                    <Text style={[styles.turnByTurnTitle, isDarkMode && styles.darkTurnByTurnTitle]}>
                      Turn-by-Turn Navigation
                    </Text>
                    {isAnimating && (
                      <View style={styles.animationIndicator}>
                        <View style={styles.pulseDot} />
                        <Text style={[styles.animationIndicatorText, isDarkMode && styles.darkAnimationIndicatorText]}>
                          Looping Animation
                        </Text>
                      </View>
                    )}
                  </View>
                  <View style={styles.stepControls}>
                    <TouchableOpacity 
                      style={[styles.stepButton, currentStep === 0 && styles.disabledStepButton]}
                      onPress={previousStep}
                      disabled={currentStep === 0}
                    >
                      <Icon name="chevron-left" size={16} color={currentStep === 0 ? "#9CA3AF" : "#374151"} />
                    </TouchableOpacity>
                    <Text style={[styles.stepCounter, isDarkMode && styles.darkStepCounter]}>
                      {currentStep + 1} of {totalSteps}
                    </Text>
                    <TouchableOpacity 
                      style={[styles.stepButton, currentStep === totalSteps - 1 && styles.disabledStepButton]}
                      onPress={nextStep}
                      disabled={currentStep === totalSteps - 1}
                    >
                      <Icon name="chevron-right" size={16} color={currentStep === totalSteps - 1 ? "#9CA3AF" : "#374151"} />
                    </TouchableOpacity>
                  </View>
                </View>

                {getCurrentStep() && (
                  <View style={styles.currentStepContainer}>
                    <View style={styles.stepNumber}>
                      <Text style={styles.stepNumberText}>{currentStep + 1}</Text>
                    </View>
                    <View style={styles.stepContent}>
                      <Text style={[styles.stepInstruction, isDarkMode && styles.darkStepInstruction]}>
                        {getCurrentStep()?.instructions || ''}
                      </Text>
                      <View style={styles.stepDetails}>
                        <View style={styles.stepDetailItem}>
                          <Icon name="access-time" size={14} color="#6B7280" />
                          <Text style={[styles.stepDetailText, isDarkMode && styles.darkStepDetailText]}>
                            {getCurrentStep()?.duration?.text}
                          </Text>
                        </View>
                        <View style={styles.stepDetailItem}>
                          <Icon name="route" size={14} color="#6B7280" />
                          <Text style={[styles.stepDetailText, isDarkMode && styles.darkStepDetailText]}>
                            {getCurrentStep()?.distance?.text}
                          </Text>
                        </View>
                      </View>
                    </View>
                  </View>
                )}

                {/* Route Summary */}
                {directionsResult.routes[0] && directionsResult.routes[0].legs[0] && (
                  <View style={[styles.routeSummary, isDarkMode && styles.darkRouteSummary]}>
                    <View style={styles.routeSummaryDetails}>
                      <Text style={[styles.routeSummaryText, isDarkMode && styles.darkRouteSummaryText]}>
                        Total Distance: <Text style={[styles.routeSummaryBold, isDarkMode && styles.darkRouteSummaryBold]}>
                          {directionsResult.routes[0].legs[0].distance?.text}
                        </Text>
                      </Text>
                      <Text style={[styles.routeSummaryText, isDarkMode && styles.darkRouteSummaryText]}>
                        Est. Time: <Text style={[styles.routeSummaryBold, isDarkMode && styles.darkRouteSummaryBold]}>
                          {directionsResult.routes[0].legs[0].duration?.text}
                        </Text>
                      </Text>
                    </View>
                    <TouchableOpacity onPress={clearDirections}>
                      <Text style={[styles.clearRouteText, isDarkMode && styles.darkClearRouteText]}>
                        Clear Route
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            )}
          </View>

          {/* Contact Information */}
          {barangayContact && (
            <View style={styles.section}>
              <View style={styles.contactSectionHeader}>
                <View style={styles.contactIconContainer}>
                  <Icon name="account-circle" size={24} color="white" />
                </View>
                <Text style={[styles.sectionTitle, isDarkMode && styles.darkSectionTitle]}>Contact Information</Text>
              </View>
              
              <View style={[styles.enhancedContactCard, isDarkMode && styles.darkEnhancedContactCard]}>
                <View style={styles.contactGrid}>
                  {/* Captain Information */}
                  <View style={styles.contactInfoSection}>
                    <View style={styles.contactPersonHeader}>
                      <View style={styles.captainIconContainer}>
                        <Icon name="account-circle" size={24} color="white" />
                      </View>
                      <View style={styles.contactPersonInfo}>
                        <Text style={[styles.contactPersonName, isDarkMode && styles.darkContactPersonName]}>
                          {barangayContact.captainName}
                        </Text>
                        <Text style={[styles.contactPersonRole, isDarkMode && styles.darkContactPersonRole]}>
                          Barangay Captain
                        </Text>
                      </View>
                    </View>
                    
                    {barangayContact.contactNumber && (
                      <View style={styles.contactDetailItem}>
                        <Icon name="phone" size={16} color="#3B82F6" />
                        <View style={styles.contactDetailInfo}>
                          <Text style={[styles.contactDetailLabel, isDarkMode && styles.darkContactDetailLabel]}>
                            Contact Number
                          </Text>
                          <Text style={[styles.contactDetailValue, isDarkMode && styles.darkContactDetailValue]}>
                            {barangayContact.contactNumber}
                          </Text>
                        </View>
                      </View>
                    )}

                  </View>

                  {/* Barangay Information */}
                  <View style={styles.barangayInfoSection}>
                    <View style={styles.barangayHeader}>
                      <View style={styles.barangayIconContainer}>
                        <Icon name="location-on" size={24} color="white" />
                      </View>
                      <View style={styles.barangayInfo}>
                        <Text style={[styles.barangayName, isDarkMode && styles.darkBarangayName]}>
                          {barangayContact.barangayName}
                        </Text>
                        <Text style={[styles.barangayLabel, isDarkMode && styles.darkBarangayLabel]}>
                          Barangay
                        </Text>
                      </View>
                    </View>
                    
                    {barangayContact.address && (
                      <View style={styles.contactDetailItem}>
                        <Icon name="location-on" size={16} color="#10B981" />
                        <View style={styles.contactDetailInfo}>
                          <Text style={[styles.contactDetailLabel, isDarkMode && styles.darkContactDetailLabel]}>
                            Address
                          </Text>
                          <Text style={[styles.contactDetailValue, isDarkMode && styles.darkContactDetailValue]}>
                            {barangayContact.address}
                            {barangayContact.city && `, ${barangayContact.city}`}
                            {barangayContact.province && `, ${barangayContact.province}`}
                          </Text>
                        </View>
                      </View>
                    )}

                    {barangayContact.contactPerson && barangayContact.contactPerson !== barangayContact.captainName && (
                      <View style={styles.contactDetailItem}>
                        <Icon name="person" size={16} color="#8B5CF6" />
                        <View style={styles.contactDetailInfo}>
                          <Text style={[styles.contactDetailLabel, isDarkMode && styles.darkContactDetailLabel]}>
                            Contact Person
                          </Text>
                          <Text style={[styles.contactDetailValue, isDarkMode && styles.darkContactDetailValue]}>
                            {barangayContact.contactPerson}
                          </Text>
                        </View>
                      </View>
                    )}
                  </View>
                </View>
              </View>
            </View>
          )}

          {/* Operating Hours */}
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, isDarkMode && styles.darkSectionTitle]}>Operating Hours</Text>
            <View style={[styles.operatingHoursContainer, isDarkMode && styles.darkOperatingHoursContainer]}>
              {['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'].map((day) => {
                const dayHours = gym.operatingHours?.[day as keyof OperatingHours];
                const dayName = day.charAt(0).toUpperCase() + day.slice(1);
                const isOpen = dayHours?.isOpen;
                const openTime = dayHours?.openTime || dayHours?.open;
                const closeTime = dayHours?.closeTime || dayHours?.close;
                const isToday = new Date().toLocaleDateString('en-US', { weekday: 'short' }).toLowerCase() === day.slice(0, 3);
                
                return (
                  <View 
                    key={day} 
                    style={[
                      styles.operatingHoursItem,
                      isToday && styles.todayOperatingHoursItem,
                      isDarkMode && styles.darkOperatingHoursItem,
                      isToday && isDarkMode && styles.darkTodayOperatingHoursItem
                    ]}
                  >
                    <View style={styles.operatingHoursDayContainer}>
                      <Text style={[
                        styles.operatingHoursDay,
                        isToday && styles.todayOperatingHoursDay,
                        isDarkMode && styles.darkOperatingHoursDay,
                        isToday && isDarkMode && styles.darkTodayOperatingHoursDay
                      ]}>
                        {dayName}
                      </Text>
                      {isToday && (
                        <View style={styles.todayBadge}>
                          <Text style={styles.todayBadgeText}>Today</Text>
                        </View>
                      )}
                    </View>
                    <View style={styles.operatingHoursTimeContainer}>
                      {isOpen && openTime && closeTime ? (
                        <>
                          <View style={[styles.statusIndicator, styles.openIndicator]} />
                          <Text style={[
                            styles.operatingHoursTime,
                            isToday && styles.todayOperatingHoursTime,
                            isDarkMode && styles.darkOperatingHoursTime,
                            isToday && isDarkMode && styles.darkTodayOperatingHoursTime
                          ]}>
                            {openTime} - {closeTime}
                          </Text>
                        </>
                      ) : (
                        <>
                          <View style={[styles.statusIndicator, styles.closedIndicator]} />
                          <Text style={[styles.operatingHoursTime, styles.closedTime, isDarkMode && styles.darkClosedTime]}>
                            Closed
                          </Text>
                        </>
                      )}
                    </View>
                  </View>
                );
              })}
            </View>
          </View>

        </Animated.View>
      </ScrollView>

      {/* Fixed Reserve/Book Button */}
      <View style={[styles.fixedBookButtonContainer, isDarkMode && styles.darkFixedBookButtonContainer]}>
        <TouchableOpacity 
          style={[
            styles.fixedBookButton,
            !availabilityStatus.canBook && styles.disabledFixedBookButton
          ]}
          onPress={handleBookNow}
          disabled={!availabilityStatus.canBook}
        >
          <Text style={styles.fixedBookButtonText}>
            {availabilityStatus.canBook ? 'Reserve / Book' : availabilityStatus.reason || 'Not Available'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Enhanced Modal */}
      <Modal
        visible={isModalOpen}
        transparent={true}
        animationType="slide"
        onRequestClose={closeModal}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.enhancedModalContent, isDarkMode && styles.darkEnhancedModalContent]}>
            {/* Modal Header */}
            <View style={styles.enhancedModalHeader}>
              <View style={styles.enhancedModalHeaderLeft}>
                <View style={[styles.enhancedModalIcon, { backgroundColor: modalContent?.bgColor || '#EBF8FF' }]}>
                  {modalContent?.icon}
                </View>
                <View style={styles.enhancedModalTitleContainer}>
                  <Text style={[styles.enhancedModalTitle, isDarkMode && styles.darkEnhancedModalTitle]}>
                    {modalContent?.title}
                  </Text>
                  <Text style={[styles.enhancedModalSubtitle, isDarkMode && styles.darkEnhancedModalSubtitle]}>
                    {modalContent?.content === 'contact' ? 'Get in touch with us' : 'Information'}
                  </Text>
                </View>
              </View>
              <TouchableOpacity style={styles.enhancedModalCloseButton} onPress={closeModal}>
                <Icon name="close" size={24} color="#6B7280" />
              </TouchableOpacity>
            </View>

            {/* Modal Body */}
            <ScrollView style={styles.enhancedModalBody} showsVerticalScrollIndicator={false}>
              {modalContent?.content === 'contact' ? (
                // Enhanced Contact Information
                <View style={styles.enhancedContactModalContent}>
                  {barangayContact ? (
                    <>
                      {/* Barangay Header */}
                      <View style={styles.contactModalBarangayHeader}>
                        <View style={styles.contactModalBarangayIcon}>
                          <Icon name="location-city" size={32} color="white" />
                        </View>
                        <View style={styles.contactModalBarangayInfo}>
                          <Text style={[styles.contactModalBarangayName, isDarkMode && styles.darkContactModalBarangayName]}>
                            {barangayContact.barangayName}
                          </Text>
                          <Text style={[styles.contactModalBarangayLabel, isDarkMode && styles.darkContactModalBarangayLabel]}>
                            Barangay Office
                          </Text>
                        </View>
                      </View>

                      {/* Captain Information Card */}
                      <View style={[styles.contactModalCaptainCard, isDarkMode && styles.darkContactModalCaptainCard]}>
                        <View style={styles.contactModalCaptainHeader}>
                          <View style={styles.contactModalCaptainAvatar}>
                            <Icon name="account-circle" size={40} color="white" />
                          </View>
                          <View style={styles.contactModalCaptainInfo}>
                            <Text style={[styles.contactModalCaptainName, isDarkMode && styles.darkContactModalCaptainName]}>
                              {barangayContact.captainName}
                            </Text>
                            <Text style={[styles.contactModalCaptainRole, isDarkMode && styles.darkContactModalCaptainRole]}>
                              Barangay Captain
                            </Text>
                          </View>
                        </View>

                        {/* Contact Details */}
                        <View style={styles.contactModalDetailsContainer}>
                          {barangayContact.contactNumber && (
                            <TouchableOpacity 
                              style={[styles.contactModalDetailItem, isDarkMode && styles.darkContactModalDetailItem]}
                              onPress={() => Linking.openURL(`tel:${barangayContact.contactNumber}`)}
                            >
                              <View style={styles.contactModalDetailIcon}>
                                <Icon name="phone" size={20} color="#3B82F6" />
                              </View>
                              <View style={styles.contactModalDetailContent}>
                                <Text style={[styles.contactModalDetailLabel, isDarkMode && styles.darkContactModalDetailLabel]}>
                                  Phone Number
                                </Text>
                                <Text style={[styles.contactModalDetailValue, isDarkMode && styles.darkContactModalDetailValue]}>
                                  {barangayContact.contactNumber}
                                </Text>
                              </View>
                              <Icon name="chevron-right" size={20} color="#9CA3AF" />
                            </TouchableOpacity>
                          )}

                          {barangayContact.address && (
                            <View style={[styles.contactModalDetailItem, isDarkMode && styles.darkContactModalDetailItem]}>
                              <View style={styles.contactModalDetailIcon}>
                                <Icon name="location-on" size={20} color="#10B981" />
                              </View>
                              <View style={styles.contactModalDetailContent}>
                                <Text style={[styles.contactModalDetailLabel, isDarkMode && styles.darkContactModalDetailLabel]}>
                                  Address
                                </Text>
                                <Text style={[styles.contactModalDetailValue, isDarkMode && styles.darkContactModalDetailValue]}>
                                  {barangayContact.address}
                                </Text>
                              </View>
                            </View>
                          )}
                        </View>

                        {/* Action Buttons */}
                        <View style={styles.contactModalActions}>
                          {barangayContact.contactNumber && (
                            <TouchableOpacity 
                              style={styles.contactModalCallButton}
                              onPress={() => Linking.openURL(`tel:${barangayContact.contactNumber}`)}
                            >
                              <Icon name="phone" size={20} color="white" />
                              <Text style={styles.contactModalCallButtonText}>Call Now</Text>
                            </TouchableOpacity>
                          )}
                          
                          <TouchableOpacity 
                            style={[styles.contactModalMessageButton, isDarkMode && styles.darkContactModalMessageButton]}
                            onPress={handleOpenChat}
                          >
                            <Icon name="message" size={20} color={isDarkMode ? "#D1D5DB" : "#374151"} />
                            <Text style={[styles.contactModalMessageButtonText, isDarkMode && styles.darkContactModalMessageButtonText]}>
                              Chat with Staff
                            </Text>
                          </TouchableOpacity>
                        </View>
                      </View>

                    </>
                  ) : (
                    // No Contact Information Available
                    <View style={styles.contactModalNoData}>
                      <View style={styles.contactModalNoDataIcon}>
                        <Icon name="contact-phone" size={48} color="#9CA3AF" />
                      </View>
                      <Text style={[styles.contactModalNoDataTitle, isDarkMode && styles.darkContactModalNoDataTitle]}>
                        Contact Information Not Available
                      </Text>
                      <Text style={[styles.contactModalNoDataSubtitle, isDarkMode && styles.darkContactModalNoDataSubtitle]}>
                        We're working on getting the contact details for this barangay. Please check back later.
                      </Text>
                    </View>
                  )}
                </View>
              ) : (
                // Regular Modal Content
                <Text style={[styles.modalText, isDarkMode && styles.darkModalText]}>
                  {modalContent?.content}
                </Text>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Reservation Type Selection Modal */}
      <Modal
        visible={showReservationModal}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowReservationModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.reservationModalContent, isDarkMode && styles.darkReservationModalContent]}>
            {/* Modal Header */}
            <View style={styles.reservationModalHeader}>
              <View style={styles.reservationModalIconContainer}>
                <Icon name="event-available" size={32} color="white" />
              </View>
              <View style={styles.reservationModalTitleContainer}>
                <Text style={[styles.reservationModalTitle, isDarkMode && styles.darkReservationModalTitle]}>
                  How would you like to proceed?
                </Text>
                <Text style={[styles.reservationModalSubtitle, isDarkMode && styles.darkReservationModalSubtitle]}>
                  Choose your preferred option
                </Text>
              </View>
              <TouchableOpacity 
                style={styles.reservationModalCloseButton}
                onPress={() => setShowReservationModal(false)}
              >
                <Icon name="close" size={24} color="#6B7280" />
              </TouchableOpacity>
            </View>

            {/* Modal Body - Options */}
            <View style={styles.reservationModalBody}>
              {/* Reserve Only Option */}
              <TouchableOpacity
                style={[
                  styles.reservationOption,
                  reservationType === 'reserve' && styles.reservationOptionSelected,
                  isDarkMode && styles.darkReservationOption,
                  reservationType === 'reserve' && isDarkMode && styles.darkReservationOptionSelected
                ]}
                onPress={() => setReservationType('reserve')}
              >
                <View style={styles.reservationOptionRadio}>
                  {reservationType === 'reserve' ? (
                    <View style={styles.reservationOptionRadioSelected}>
                      <View style={styles.reservationOptionRadioInner} />
                    </View>
                  ) : (
                    <View style={styles.reservationOptionRadioUnselected} />
                  )}
                </View>
                <View style={styles.reservationOptionContent}>
                  <View style={styles.reservationOptionHeader}>
                    <Icon name="schedule" size={24} color="#8B5CF6" />
                    <Text style={[styles.reservationOptionTitle, isDarkMode && styles.darkReservationOptionTitle]}>
                      Reserve only
                    </Text>
                  </View>
                  <Text style={[styles.reservationOptionDescription, isDarkMode && styles.darkReservationOptionDescription]}>
                    Temporarily hold this slot for 24 hours. Perfect if you need time to confirm details or gather your group.
                  </Text>
                  <View style={styles.reservationOptionBadge}>
                    <Icon name="access-time" size={14} color="#8B5CF6" />
                    <Text style={styles.reservationOptionBadgeText}>24-hour hold</Text>
                  </View>
                </View>
              </TouchableOpacity>

              {/* Book Now Option */}
              <TouchableOpacity
                style={[
                  styles.reservationOption,
                  reservationType === 'book' && styles.reservationOptionSelected,
                  isDarkMode && styles.darkReservationOption,
                  reservationType === 'book' && isDarkMode && styles.darkReservationOptionSelected
                ]}
                onPress={() => setReservationType('book')}
              >
                <View style={styles.reservationOptionRadio}>
                  {reservationType === 'book' ? (
                    <View style={styles.reservationOptionRadioSelected}>
                      <View style={styles.reservationOptionRadioInner} />
                    </View>
                  ) : (
                    <View style={styles.reservationOptionRadioUnselected} />
                  )}
                </View>
                <View style={styles.reservationOptionContent}>
                  <View style={styles.reservationOptionHeader}>
                    <Icon name="event-available" size={24} color="#3B82F6" />
                    <Text style={[styles.reservationOptionTitle, isDarkMode && styles.darkReservationOptionTitle]}>
                      Book now
                    </Text>
                  </View>
                  <Text style={[styles.reservationOptionDescription, isDarkMode && styles.darkReservationOptionDescription]}>
                    Confirm immediately with payment or approval. Your booking will be processed right away.
                  </Text>
                  <View style={[styles.reservationOptionBadge, styles.bookNowBadge]}>
                    <Icon name="check-circle" size={14} color="#10B981" />
                    <Text style={[styles.reservationOptionBadgeText, styles.bookNowBadgeText]}>Immediate confirmation</Text>
                  </View>
                </View>
              </TouchableOpacity>
            </View>

            {/* Modal Footer - Continue Button */}
            <View style={styles.reservationModalFooter}>
              <TouchableOpacity
                style={[
                  styles.reservationContinueButton,
                  !reservationType && styles.reservationContinueButtonDisabled
                ]}
                onPress={handleReservationContinue}
                disabled={!reservationType}
              >
                <Text style={styles.reservationContinueButtonText}>Continue</Text>
                <Icon name="arrow-forward" size={20} color="white" />
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Topic Selection Modal */}
      <Modal
        visible={showTopicModal}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setShowTopicModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.topicModalContent, isDarkMode && styles.darkReservationModalContent]}>
            {/* Modal Header */}
            <View style={styles.reservationModalHeader}>
              <View style={[styles.reservationModalIconContainer, { backgroundColor: '#8B5CF6' }]}>
                <Icon name="chat" size={32} color="white" />
              </View>
              <View style={styles.reservationModalTitleContainer}>
                <Text style={[styles.reservationModalTitle, isDarkMode && styles.darkReservationModalTitle]}>
                  Select Chat Topic
                </Text>
                <Text style={[styles.reservationModalSubtitle, isDarkMode && styles.darkReservationModalSubtitle]}>
                  What would you like to discuss?
                </Text>
              </View>
              <TouchableOpacity 
                style={styles.reservationModalCloseButton}
                onPress={() => setShowTopicModal(false)}
              >
                <Icon name="close" size={24} color="#6B7280" />
              </TouchableOpacity>
            </View>

            {/* Modal Body - Topics List */}
            <ScrollView style={styles.topicModalBody}>
              {topicsLoading ? (
                <View style={styles.topicLoadingContainer}>
                  <ActivityIndicator size="large" color="#3B82F6" />
                  <Text style={[styles.topicLoadingText, isDarkMode && styles.darkTopicLoadingText]}>
                    Loading topics...
                  </Text>
                </View>
              ) : (
                chatTopics.map((topic) => (
                  <TouchableOpacity
                    key={topic.id}
                    style={[
                      styles.topicOption,
                      isDarkMode && styles.darkReservationOption
                    ]}
                    onPress={() => handleTopicSelect(topic)}
                  >
                    <View style={styles.topicOptionContent}>
                      <View style={styles.topicOptionHeader}>
                        <Text style={styles.topicIcon}>{topic.icon}</Text>
                        <Text style={[styles.topicOptionTitle, isDarkMode && styles.darkReservationOptionTitle]}>
                          {topic.name}
                        </Text>
                      </View>
                      <Text style={[styles.topicOptionDescription, isDarkMode && styles.darkReservationOptionDescription]}>
                        {topic.description}
                      </Text>
                      {topic.isDefault && (
                        <View style={styles.topicDefaultBadge}>
                          <Icon name="star" size={12} color="#3B82F6" />
                          <Text style={styles.topicDefaultBadgeText}>Default</Text>
                        </View>
                      )}
                    </View>
                    <Icon name="arrow-forward-ios" size={18} color="#9CA3AF" />
                  </TouchableOpacity>
                ))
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
  errorText: {
    fontSize: 18,
    color: '#1F2937',
    marginTop: 16,
    marginBottom: 24,
  },
  darkErrorText: {
    color: '#F9FAFB',
  },
  backButton: {
    backgroundColor: '#3B82F6',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  backButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  scrollView: {
    flex: 1,
  },
  imageContainer: {
    position: 'relative',
    height: 300,
  },
  gymImage: {
    width: '100%',
    height: '100%',
  },
  imageOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'flex-start',
    padding: 20,
    paddingTop: 50,
  },
  headerActions: {
    flexDirection: 'row',
    gap: 12,
  },
  actionButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  statusBadge: {
    position: 'absolute',
    top: 20,
    right: 20,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  availableBadge: {
    backgroundColor: '#10B981',
  },
  maintenanceBadge: {
    backgroundColor: '#F59E0B',
  },
  closedBadge: {
    backgroundColor: '#EF4444',
  },
  statusText: {
    color: 'white',
    fontSize: 12,
    fontWeight: '600',
  },
  content: {
    backgroundColor: 'white',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    marginTop: -20,
    padding: 20,
  },
  darkContent: {
    backgroundColor: '#374151',
  },
  header: {
    marginBottom: 20,
  },
  gymName: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 8,
  },
  darkGymName: {
    color: '#F9FAFB',
  },
  locationContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  location: {
    fontSize: 16,
    color: '#6B7280',
    marginLeft: 4,
  },
  darkLocation: {
    color: '#9CA3AF',
  },
  distance: {
    fontSize: 14,
    color: '#6B7280',
    marginLeft: 8,
  },
  darkDistance: {
    color: '#9CA3AF',
  },
  ratingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  rating: {
    fontSize: 14,
    color: '#6B7280',
    marginLeft: 4,
  },
  darkRating: {
    color: '#9CA3AF',
  },
  priceContainer: {
    backgroundColor: '#F3F4F6',
    padding: 16,
    borderRadius: 12,
    marginBottom: 20,
  },
  darkPriceContainer: {
    backgroundColor: '#4B5563',
  },
  priceHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  priceLabel: {
    fontSize: 14,
    color: '#6B7280',
  },
  darkPriceLabel: {
    color: '#9CA3AF',
  },
  nightRateBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  nightRateText: {
    fontSize: 12,
    color: '#D97706',
    marginLeft: 4,
    fontWeight: '500',
  },
  price: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#3B82F6',
  },
  darkPrice: {
    color: '#60A5FA',
  },
  chargesNote: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 4,
    fontStyle: 'italic',
  },
  darkChargesNote: {
    color: '#9CA3AF',
  },
  // Minimum Cost Container styles
  minimumCostContainer: {
    backgroundColor: '#EBF8FF',
    padding: 16,
    borderRadius: 12,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#3B82F6',
  },
  darkMinimumCostContainer: {
    backgroundColor: '#1E3A8A',
    borderColor: '#60A5FA',
  },
  minimumCostHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  minimumCostTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
    marginLeft: 8,
  },
  darkMinimumCostTitle: {
    color: '#F9FAFB',
  },
  minimumCostSubtitle: {
    fontSize: 14,
    color: '#6B7280',
    marginBottom: 8,
  },
  darkMinimumCostSubtitle: {
    color: '#9CA3AF',
  },
  minimumCostPrice: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#3B82F6',
    marginBottom: 12,
  },
  darkMinimumCostPrice: {
    color: '#60A5FA',
  },
  minimumCostNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#F0F9FF',
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#BAE6FD',
  },
  darkMinimumCostNote: {
    backgroundColor: 'rgba(59, 130, 246, 0.1)',
    borderColor: '#3B82F6',
  },
  minimumCostNoteText: {
    fontSize: 12,
    color: '#1E40AF',
    marginLeft: 8,
    flex: 1,
    lineHeight: 16,
  },
  darkMinimumCostNoteText: {
    color: '#93C5FD',
  },
  // Charges Section styles
  chargesSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  chargesSectionSubtitle: {
    fontSize: 14,
    color: '#6B7280',
    marginBottom: 16,
  },
  darkChargesSectionSubtitle: {
    color: '#9CA3AF',
  },
  chargesList: {
    gap: 12,
  },
  // Required Charge Item styles
  requiredChargeItem: {
    backgroundColor: '#FEF2F2',
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#FECACA',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  darkRequiredChargeItem: {
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
    borderColor: '#F87171',
  },
  // Optional Charge Item styles
  optionalChargeItem: {
    backgroundColor: '#F0FDF4',
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#BBF7D0',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  darkOptionalChargeItem: {
    backgroundColor: 'rgba(16, 185, 129, 0.1)',
    borderColor: '#34D399',
  },
  // Charge Info styles
  chargeInfo: {
    flex: 1,
    marginRight: 12,
  },
  chargeName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 4,
  },
  darkChargeName: {
    color: '#F9FAFB',
  },
  chargeDescription: {
    fontSize: 14,
    color: '#6B7280',
    marginBottom: 4,
    lineHeight: 18,
  },
  darkChargeDescription: {
    color: '#9CA3AF',
  },
  chargeType: {
    fontSize: 12,
    color: '#9CA3AF',
    fontStyle: 'italic',
  },
  darkChargeType: {
    color: '#6B7280',
  },
  // Charge Amount styles
  chargeAmount: {
    alignItems: 'flex-end',
  },
  chargePrice: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 4,
  },
  darkChargePrice: {
    color: '#F9FAFB',
  },
  // Badge styles
  requiredBadge: {
    backgroundColor: '#EF4444',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  requiredBadgeText: {
    color: 'white',
    fontSize: 10,
    fontWeight: '600',
  },
  optionalBadge: {
    backgroundColor: '#10B981',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  optionalBadgeText: {
    color: 'white',
    fontSize: 10,
    fontWeight: '600',
  },
  // Charges Note styles
  chargesNoteContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#F0F9FF',
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#BAE6FD',
    marginTop: 16,
  },
  darkChargesNoteContainer: {
    backgroundColor: 'rgba(59, 130, 246, 0.1)',
    borderColor: '#3B82F6',
  },
  chargesNoteText: {
    fontSize: 12,
    color: '#1E40AF',
    marginLeft: 8,
    flex: 1,
    lineHeight: 16,
  },
  darkChargesNoteText: {
    color: '#93C5FD',
  },
  quickActions: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 24,
  },
  quickActionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'white',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    marginHorizontal: 4,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  darkQuickActionButton: {
    backgroundColor: '#4B5563',
    borderColor: '#6B7280',
  },
  quickActionText: {
    fontSize: 14,
    color: '#374151',
    marginLeft: 8,
    fontWeight: '500',
  },
  darkQuickActionText: {
    color: '#D1D5DB',
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 12,
  },
  darkSectionTitle: {
    color: '#F9FAFB',
  },
  description: {
    fontSize: 16,
    color: '#6B7280',
    lineHeight: 24,
  },
  darkDescription: {
    color: '#9CA3AF',
  },
  readMore: {
    color: '#3B82F6',
    fontWeight: '500',
  },
  amenitiesContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  amenityTag: {
    backgroundColor: '#EBF8FF',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    marginRight: 8,
    marginBottom: 8,
  },
  darkAmenityTag: {
    backgroundColor: '#1E3A8A',
  },
  amenityText: {
    fontSize: 14,
    color: '#3B82F6',
    fontWeight: '500',
  },
  darkAmenityText: {
    color: '#93C5FD',
  },
  detailsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  detailItem: {
    width: '48%',
    backgroundColor: 'white',
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  darkDetailItem: {
    backgroundColor: '#4B5563',
    borderColor: '#6B7280',
  },
  detailLabel: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 8,
    marginBottom: 4,
  },
  darkDetailLabel: {
    color: '#9CA3AF',
  },
  detailValue: {
    fontSize: 16,
    color: '#1F2937',
    fontWeight: '600',
  },
  darkDetailValue: {
    color: '#F9FAFB',
  },
  mapContainer: {
    height: 200,
    borderRadius: 12,
    overflow: 'hidden',
    position: 'relative',
  },
  map: {
    width: '100%',
    height: '100%',
  },
  customMarker: {
    backgroundColor: '#3B82F6',
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: 'white',
  },
  mapButton: {
    position: 'absolute',
    bottom: 12,
    right: 12,
    backgroundColor: '#3B82F6',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
  },
  mapButtonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '500',
    marginLeft: 4,
  },
  contactCard: {
    backgroundColor: 'white',
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  darkContactCard: {
    backgroundColor: '#4B5563',
    borderColor: '#6B7280',
  },
  contactHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  contactTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
    marginLeft: 8,
  },
  darkContactTitle: {
    color: '#F9FAFB',
  },
  contactSubtitle: {
    fontSize: 14,
    color: '#6B7280',
    marginBottom: 12,
  },
  darkContactSubtitle: {
    color: '#9CA3AF',
  },
  contactButton: {
    backgroundColor: '#10B981',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 8,
    marginBottom: 12,
  },
  contactButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
  },
  contactAddress: {
    fontSize: 14,
    color: '#6B7280',
    lineHeight: 20,
  },
  darkContactAddress: {
    color: '#9CA3AF',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    backgroundColor: 'white',
    borderRadius: 16,
    padding: 24,
    width: '100%',
    maxWidth: 400,
  },
  darkModalContent: {
    backgroundColor: '#374151',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalCloseButton: {
    padding: 4,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 12,
  },
  darkModalTitle: {
    color: '#F9FAFB',
  },
  modalText: {
    fontSize: 16,
    color: '#6B7280',
    lineHeight: 24,
  },
  darkModalText: {
    color: '#9CA3AF',
  },
  additionalFeaturesContainer: {
    marginTop: 16,
  },
  additionalFeaturesTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 12,
  },
  darkAdditionalFeaturesTitle: {
    color: '#F9FAFB',
  },
  additionalFeaturesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  featureTag: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    marginRight: 8,
    marginBottom: 8,
  },
  darkFeatureTag: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  accessibilityTag: {
    backgroundColor: '#EBF8FF',
  },
  airConditioningTag: {
    backgroundColor: '#ECFEFF',
  },
  soundSystemTag: {
    backgroundColor: '#F3E8FF',
  },
  wifiTag: {
    backgroundColor: '#ECFDF5',
  },
  firstAidTag: {
    backgroundColor: '#FEF2F2',
  },
  featureText: {
    fontSize: 14,
    fontWeight: '500',
    marginLeft: 6,
  },
  darkFeatureText: {
    color: '#D1D5DB',
  },
  accessibilityText: {
    color: '#1E40AF',
  },
  airConditioningText: {
    color: '#0891B2',
  },
  soundSystemText: {
    color: '#7C3AED',
  },
  wifiText: {
    color: '#059669',
  },
  firstAidText: {
    color: '#DC2626',
  },
  // Location section styles
  locationHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  autoNavBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EBF8FF',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#3B82F6',
  },
  darkAutoNavBadge: {
    backgroundColor: '#1E3A8A',
    borderColor: '#60A5FA',
  },
  pulseDot: {
    width: 8,
    height: 8,
    backgroundColor: '#3B82F6',
    borderRadius: 4,
    marginRight: 6,
  },
  autoNavText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#1E40AF',
  },
  darkAutoNavText: {
    color: '#93C5FD',
  },
  animationBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#10B981',
  },
  darkAnimationBadge: {
    backgroundColor: '#064E3B',
    borderColor: '#34D399',
  },
  pingDot: {
    width: 8,
    height: 8,
    backgroundColor: '#10B981',
    borderRadius: 4,
    marginRight: 6,
  },
  animationText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#059669',
  },
  darkAnimationText: {
    color: '#6EE7B7',
  },
  distanceBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EBF8FF',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    marginBottom: 16,
    alignSelf: 'flex-start',
  },
  darkDistanceBadge: {
    backgroundColor: '#1E3A8A',
  },
  distanceText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#1E40AF',
    marginLeft: 6,
  },
  darkDistanceText: {
    color: '#93C5FD',
  },
  addressContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  addressTextContainer: {
    flex: 1,
    marginLeft: 12,
  },
  addressText: {
    fontSize: 16,
    fontWeight: '500',
    color: '#1F2937',
    marginBottom: 4,
  },
  darkAddressText: {
    color: '#F9FAFB',
  },
  barangayText: {
    fontSize: 14,
    color: '#6B7280',
  },
  darkBarangayText: {
    color: '#9CA3AF',
  },
  navigationControls: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 16,
  },
  navButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 8,
    marginBottom: 8,
  },
  getLocationButton: {
    backgroundColor: '#3B82F6',
  },
  autoNavButton: {
    backgroundColor: '#8B5CF6',
  },
  startNavButton: {
    backgroundColor: '#10B981',
  },
  clearRouteButton: {
    backgroundColor: '#EF4444',
  },
  openMapsButton: {
    backgroundColor: 'white',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  darkOpenMapsButton: {
    backgroundColor: '#4B5563',
    borderColor: '#6B7280',
  },
  navButtonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '500',
    marginLeft: 6,
  },
  openMapsText: {
    color: '#374151',
  },
  darkOpenMapsText: {
    color: '#D1D5DB',
  },
  locationErrorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF2F2',
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FECACA',
    marginTop: 16,
  },
  darkLocationErrorContainer: {
    backgroundColor: '#7F1D1D',
    borderColor: '#F87171',
  },
  locationErrorText: {
    fontSize: 14,
    color: '#DC2626',
    marginLeft: 8,
  },
  darkLocationErrorText: {
    color: '#FCA5A5',
  },
  distanceInfo: {
    backgroundColor: '#EBF8FF',
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#3B82F6',
    marginTop: 16,
  },
  darkDistanceInfo: {
    backgroundColor: '#1E3A8A',
    borderColor: '#60A5FA',
  },
  distanceInfoHeader: {
    flex: 1,
  },
  distanceInfoTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 4,
  },
  darkDistanceInfoTitle: {
    color: '#F9FAFB',
  },
  distanceInfoSubtitle: {
    fontSize: 14,
    color: '#6B7280',
  },
  darkDistanceInfoSubtitle: {
    color: '#9CA3AF',
  },
  distanceInfoValue: {
    alignItems: 'flex-end',
  },
  distanceInfoNumber: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#3B82F6',
  },
  darkDistanceInfoNumber: {
    color: '#60A5FA',
  },
  distanceInfoLabel: {
    fontSize: 12,
    color: '#6B7280',
  },
  darkDistanceInfoLabel: {
    color: '#9CA3AF',
  },
  turnByTurnContainer: {
    backgroundColor: 'white',
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    marginTop: 16,
  },
  darkTurnByTurnContainer: {
    backgroundColor: '#374151',
    borderColor: '#6B7280',
  },
  turnByTurnHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  turnByTurnTitleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  turnByTurnTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1F2937',
    marginLeft: 8,
  },
  darkTurnByTurnTitle: {
    color: '#F9FAFB',
  },
  animationIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 12,
  },
  animationIndicatorText: {
    fontSize: 12,
    color: '#3B82F6',
    fontWeight: '500',
    marginLeft: 6,
  },
  darkAnimationIndicatorText: {
    color: '#60A5FA',
  },
  stepControls: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  stepButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F3F4F6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  disabledStepButton: {
    backgroundColor: '#F9FAFB',
  },
  stepCounter: {
    fontSize: 14,
    color: '#6B7280',
    marginHorizontal: 12,
  },
  darkStepCounter: {
    color: '#9CA3AF',
  },
  currentStepContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  stepNumber: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#3B82F6',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  stepNumberText: {
    color: 'white',
    fontSize: 14,
    fontWeight: 'bold',
  },
  stepContent: {
    flex: 1,
  },
  stepInstruction: {
    fontSize: 16,
    fontWeight: '500',
    color: '#1F2937',
    marginBottom: 8,
  },
  darkStepInstruction: {
    color: '#F9FAFB',
  },
  stepDetails: {
    flexDirection: 'row',
    gap: 16,
  },
  stepDetailItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  stepDetailText: {
    fontSize: 14,
    color: '#6B7280',
    marginLeft: 4,
  },
  darkStepDetailText: {
    color: '#9CA3AF',
  },
  routeSummary: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
    marginTop: 16,
  },
  darkRouteSummary: {
    borderTopColor: '#6B7280',
  },
  routeSummaryDetails: {
    flex: 1,
  },
  routeSummaryText: {
    fontSize: 14,
    color: '#6B7280',
    marginBottom: 4,
  },
  darkRouteSummaryText: {
    color: '#9CA3AF',
  },
  routeSummaryBold: {
    fontWeight: '600',
    color: '#1F2937',
  },
  darkRouteSummaryBold: {
    color: '#F9FAFB',
  },
  clearRouteText: {
    fontSize: 14,
    color: '#3B82F6',
    fontWeight: '500',
  },
  darkClearRouteText: {
    color: '#60A5FA',
  },
  // Special Features styles
  specialFeaturesContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  specialFeatureTag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F3E8FF',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    marginRight: 8,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#8B5CF6',
  },
  darkSpecialFeatureTag: {
    backgroundColor: 'rgba(139, 92, 246, 0.2)',
    borderColor: '#8B5CF6',
  },
  specialFeatureText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#7C3AED',
    marginLeft: 6,
  },
  darkSpecialFeatureText: {
    color: '#A78BFA',
  },
  // Rules and Regulations styles
  rulesContainer: {
    backgroundColor: '#F0FDF4',
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#10B981',
  },
  darkRulesContainer: {
    backgroundColor: 'rgba(16, 185, 129, 0.1)',
    borderColor: '#10B981',
  },
  ruleItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  ruleText: {
    fontSize: 14,
    color: '#065F46',
    marginLeft: 8,
    flex: 1,
    lineHeight: 20,
  },
  darkRuleText: {
    color: '#6EE7B7',
  },
  // Booking Requirements styles
  requirementsContainer: {
    backgroundColor: '#EBF8FF',
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#3B82F6',
  },
  darkRequirementsContainer: {
    backgroundColor: 'rgba(59, 130, 246, 0.1)',
    borderColor: '#3B82F6',
  },
  requirementItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  requirementText: {
    fontSize: 14,
    color: '#1E40AF',
    marginLeft: 8,
    flex: 1,
    lineHeight: 20,
  },
  darkRequirementText: {
    color: '#93C5FD',
  },
  // Enhanced Contact Information styles
  contactSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  contactIconContainer: {
    width: 40,
    height: 40,
    backgroundColor: '#3B82F6',
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  enhancedContactCard: {
    backgroundColor: '#F8FAFC',
    padding: 20,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  darkEnhancedContactCard: {
    backgroundColor: '#374151',
    borderColor: '#6B7280',
  },
  contactGrid: {
    gap: 20,
  },
  contactInfoSection: {
    gap: 16,
  },
  contactPersonHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  captainIconContainer: {
    width: 48,
    height: 48,
    backgroundColor: '#3B82F6',
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  contactPersonInfo: {
    flex: 1,
  },
  contactPersonName: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 2,
  },
  darkContactPersonName: {
    color: '#F9FAFB',
  },
  contactPersonRole: {
    fontSize: 14,
    color: '#6B7280',
  },
  darkContactPersonRole: {
    color: '#9CA3AF',
  },
  contactDetailItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  contactDetailInfo: {
    flex: 1,
    marginLeft: 12,
  },
  contactDetailLabel: {
    fontSize: 12,
    color: '#6B7280',
    marginBottom: 2,
  },
  darkContactDetailLabel: {
    color: '#9CA3AF',
  },
  contactDetailValue: {
    fontSize: 16,
    fontWeight: '500',
    color: '#1F2937',
  },
  darkContactDetailValue: {
    color: '#F9FAFB',
  },
  barangayInfoSection: {
    gap: 16,
  },
  barangayHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  barangayIconContainer: {
    width: 48,
    height: 48,
    backgroundColor: '#10B981',
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  barangayInfo: {
    flex: 1,
  },
  barangayName: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 2,
  },
  darkBarangayName: {
    color: '#F9FAFB',
  },
  barangayLabel: {
    fontSize: 14,
    color: '#6B7280',
  },
  darkBarangayLabel: {
    color: '#9CA3AF',
  },
  // Operating Hours styles
  operatingHoursContainer: {
    backgroundColor: '#F9FAFB',
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  darkOperatingHoursContainer: {
    backgroundColor: '#374151',
    borderColor: '#6B7280',
  },
  operatingHoursItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    marginBottom: 8,
    backgroundColor: '#FFFFFF',
  },
  todayOperatingHoursItem: {
    backgroundColor: '#EBF8FF',
    borderWidth: 1,
    borderColor: '#3B82F6',
  },
  darkOperatingHoursItem: {
    backgroundColor: '#4B5563',
  },
  darkTodayOperatingHoursItem: {
    backgroundColor: 'rgba(59, 130, 246, 0.2)',
    borderColor: '#60A5FA',
  },
  operatingHoursDayContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  operatingHoursDay: {
    fontSize: 16,
    fontWeight: '500',
    color: '#374151',
  },
  todayOperatingHoursDay: {
    color: '#1E40AF',
    fontWeight: '600',
  },
  darkOperatingHoursDay: {
    color: '#D1D5DB',
  },
  darkTodayOperatingHoursDay: {
    color: '#60A5FA',
  },
  todayBadge: {
    backgroundColor: '#3B82F6',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 12,
    marginLeft: 8,
  },
  todayBadgeText: {
    color: 'white',
    fontSize: 10,
    fontWeight: '600',
  },
  operatingHoursTimeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statusIndicator: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 8,
  },
  openIndicator: {
    backgroundColor: '#10B981',
  },
  closedIndicator: {
    backgroundColor: '#EF4444',
  },
  operatingHoursTime: {
    fontSize: 14,
    color: '#6B7280',
  },
  todayOperatingHoursTime: {
    color: '#1E40AF',
    fontWeight: '600',
  },
  darkOperatingHoursTime: {
    color: '#9CA3AF',
  },
  darkTodayOperatingHoursTime: {
    color: '#60A5FA',
  },
  closedTime: {
    color: '#9CA3AF',
  },
  darkClosedTime: {
    color: '#6B7280',
  },
  
  // Fixed Book Now Button Styles
  fixedBookButtonContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'white',
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 34, // Extra padding for safe area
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
  darkFixedBookButtonContainer: {
    backgroundColor: '#374151',
    borderTopColor: '#6B7280',
  },
  fixedBookButton: {
    backgroundColor: '#3B82F6',
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    shadowColor: '#3B82F6',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  disabledFixedBookButton: {
    backgroundColor: '#9CA3AF',
    shadowOpacity: 0.1,
  },
  fixedBookButtonText: {
    color: 'white',
    fontSize: 18,
    fontWeight: 'bold',
  },
  
  // Enhanced Modal Styles
  enhancedModalContent: {
    backgroundColor: 'white',
    borderRadius: 20,
    width: '95%',
    maxHeight: '90%',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 10,
    },
    shadowOpacity: 0.25,
    shadowRadius: 20,
    elevation: 10,
  },
  darkEnhancedModalContent: {
    backgroundColor: '#374151',
  },
  enhancedModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  enhancedModalHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  enhancedModalIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  enhancedModalTitleContainer: {
    flex: 1,
  },
  enhancedModalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 2,
  },
  darkEnhancedModalTitle: {
    color: '#F9FAFB',
  },
  enhancedModalSubtitle: {
    fontSize: 14,
    color: '#6B7280',
  },
  darkEnhancedModalSubtitle: {
    color: '#9CA3AF',
  },
  enhancedModalCloseButton: {
    padding: 8,
    borderRadius: 20,
    backgroundColor: '#F3F4F6',
  },
  enhancedModalBody: {
    maxHeight: 500,
  },
  
  // Enhanced Contact Modal Styles
  enhancedContactModalContent: {
    padding: 20,
  },
  contactModalBarangayHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#3B82F6',
    padding: 20,
    borderRadius: 16,
    marginBottom: 20,
  },
  contactModalBarangayIcon: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  contactModalBarangayInfo: {
    flex: 1,
  },
  contactModalBarangayName: {
    fontSize: 20,
    fontWeight: 'bold',
    color: 'white',
    marginBottom: 4,
  },
  darkContactModalBarangayName: {
    color: 'white',
  },
  contactModalBarangayLabel: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.8)',
  },
  darkContactModalBarangayLabel: {
    color: 'rgba(255, 255, 255, 0.8)',
  },
  
  // Captain Card Styles
  contactModalCaptainCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 16,
    padding: 20,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  darkContactModalCaptainCard: {
    backgroundColor: '#4B5563',
    borderColor: '#6B7280',
  },
  contactModalCaptainHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
  },
  contactModalCaptainAvatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#3B82F6',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  contactModalCaptainInfo: {
    flex: 1,
  },
  contactModalCaptainName: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 4,
  },
  darkContactModalCaptainName: {
    color: '#F9FAFB',
  },
  contactModalCaptainRole: {
    fontSize: 14,
    color: '#6B7280',
  },
  darkContactModalCaptainRole: {
    color: '#9CA3AF',
  },
  
  // Contact Details Styles
  contactModalDetailsContainer: {
    marginBottom: 20,
  },
  contactModalDetailItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'white',
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  darkContactModalDetailItem: {
    backgroundColor: '#374151',
    borderColor: '#6B7280',
  },
  contactModalDetailIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#EBF8FF',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  contactModalDetailContent: {
    flex: 1,
  },
  contactModalDetailLabel: {
    fontSize: 12,
    color: '#6B7280',
    marginBottom: 2,
  },
  darkContactModalDetailLabel: {
    color: '#9CA3AF',
  },
  contactModalDetailValue: {
    fontSize: 16,
    fontWeight: '500',
    color: '#1F2937',
  },
  darkContactModalDetailValue: {
    color: '#F9FAFB',
  },
  
  // Action Buttons Styles
  contactModalActions: {
    flexDirection: 'row',
    gap: 12,
  },
  contactModalCallButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#10B981',
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 12,
  },
  contactModalCallButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
  },
  contactModalMessageButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'white',
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  darkContactModalMessageButton: {
    backgroundColor: '#4B5563',
    borderColor: '#6B7280',
  },
  contactModalMessageButtonText: {
    color: '#374151',
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
  },
  darkContactModalMessageButtonText: {
    color: '#D1D5DB',
  },
  
  
  // No Data Styles
  contactModalNoData: {
    alignItems: 'center',
    padding: 40,
  },
  contactModalNoDataIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#F3F4F6',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  contactModalNoDataTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 8,
    textAlign: 'center',
  },
  darkContactModalNoDataTitle: {
    color: '#F9FAFB',
  },
  contactModalNoDataSubtitle: {
    fontSize: 14,
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 20,
  },
  darkContactModalNoDataSubtitle: {
    color: '#9CA3AF',
  },
  
  // Reservation Type Selection Modal Styles
  reservationModalContent: {
    backgroundColor: 'white',
    borderRadius: 20,
    width: '90%',
    maxWidth: 500,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 10,
    },
    shadowOpacity: 0.25,
    shadowRadius: 20,
    elevation: 10,
  },
  darkReservationModalContent: {
    backgroundColor: '#374151',
  },
  reservationModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  reservationModalIconContainer: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#3B82F6',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  reservationModalTitleContainer: {
    flex: 1,
  },
  reservationModalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 4,
  },
  darkReservationModalTitle: {
    color: '#F9FAFB',
  },
  reservationModalSubtitle: {
    fontSize: 14,
    color: '#6B7280',
  },
  darkReservationModalSubtitle: {
    color: '#9CA3AF',
  },
  reservationModalCloseButton: {
    padding: 8,
    borderRadius: 20,
    backgroundColor: '#F3F4F6',
  },
  reservationModalBody: {
    padding: 20,
    gap: 16,
  },
  
  // Reservation Option Styles
  reservationOption: {
    flexDirection: 'row',
    backgroundColor: '#F9FAFB',
    borderRadius: 16,
    padding: 16,
    borderWidth: 2,
    borderColor: '#E5E7EB',
  },
  reservationOptionSelected: {
    backgroundColor: '#EBF8FF',
    borderColor: '#3B82F6',
  },
  darkReservationOption: {
    backgroundColor: '#4B5563',
    borderColor: '#6B7280',
  },
  darkReservationOptionSelected: {
    backgroundColor: 'rgba(59, 130, 246, 0.2)',
    borderColor: '#60A5FA',
  },
  reservationOptionRadio: {
    marginRight: 12,
    marginTop: 2,
  },
  reservationOptionRadioSelected: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#3B82F6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  reservationOptionRadioInner: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#3B82F6',
  },
  reservationOptionRadioUnselected: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#9CA3AF',
  },
  reservationOptionContent: {
    flex: 1,
  },
  reservationOptionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  reservationOptionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1F2937',
    marginLeft: 12,
  },
  darkReservationOptionTitle: {
    color: '#F9FAFB',
  },
  reservationOptionDescription: {
    fontSize: 14,
    color: '#6B7280',
    lineHeight: 20,
    marginBottom: 12,
  },
  darkReservationOptionDescription: {
    color: '#9CA3AF',
  },
  reservationOptionBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F3E8FF',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    alignSelf: 'flex-start',
  },
  bookNowBadge: {
    backgroundColor: '#ECFDF5',
  },
  reservationOptionBadgeText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#8B5CF6',
    marginLeft: 6,
  },
  bookNowBadgeText: {
    color: '#10B981',
  },
  
  // Reservation Modal Footer Styles
  reservationModalFooter: {
    padding: 20,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },
  reservationContinueButton: {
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
  reservationContinueButtonDisabled: {
    backgroundColor: '#9CA3AF',
    shadowOpacity: 0.1,
  },
  reservationContinueButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
    marginRight: 8,
  },
  
  // Topic Modal Styles
  topicModalContent: {
    backgroundColor: 'white',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: height * 0.75,
    width: '100%',
    position: 'absolute',
    bottom: 0,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: -4,
    },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
  },
  topicModalBody: {
    padding: 20,
    maxHeight: height * 0.5,
  },
  topicLoadingContainer: {
    padding: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topicLoadingText: {
    marginTop: 16,
    fontSize: 14,
    color: '#6B7280',
  },
  darkTopicLoadingText: {
    color: '#9CA3AF',
  },
  topicOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'white',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  topicOptionContent: {
    flex: 1,
  },
  topicOptionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  topicIcon: {
    fontSize: 28,
    marginRight: 12,
  },
  topicOptionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
  },
  topicOptionDescription: {
    fontSize: 14,
    color: '#6B7280',
    lineHeight: 20,
    marginBottom: 8,
  },
  topicDefaultBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    alignSelf: 'flex-start',
  },
  topicDefaultBadgeText: {
    fontSize: 11,
    fontWeight: '500',
    color: '#3B82F6',
    marginLeft: 4,
  },
});

export default GymDetailsScreen;