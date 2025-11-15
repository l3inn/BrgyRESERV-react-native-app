import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Image,
  TextInput,
  RefreshControl,
  ActivityIndicator,
  Alert,
  PermissionsAndroid,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation } from '@react-navigation/native';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { firebaseService } from '../../services/FirebaseService';
import { Gym } from '../../types';
import MapView, { Marker, PROVIDER_GOOGLE } from 'react-native-maps';
import Geolocation from '@react-native-community/geolocation';
import { useFavorites } from '../../hooks/useFavorites';
import HeartButton from '../../components/HeartButton';
import GymImageSlideshow from '../../components/GymImageSlideshow';
import CustomMapView from '../../components/CustomMapView';

const ExploreScreen: React.FC = () => {
  const navigation = useNavigation();
  const { darkMode } = useApp();
  const { currentUser } = useAuth();
  const [gyms, setGyms] = useState<Gym[]>([]);
  const [filteredGyms, setFilteredGyms] = useState<Gym[]>([]);
  const [loading, setLoading] = useState(true);

  // Favorites functionality
  const userId = currentUser?.uid || null;
  const { isFavorited, toggleFavorite, loading: favoritesLoading } = useFavorites(userId);
  const [refreshing, setRefreshing] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedBarangay, setSelectedBarangay] = useState('');
  const [priceRange, setPriceRange] = useState([0, 1000]);
  const [sortBy, setSortBy] = useState('name');
  const [viewMode, setViewMode] = useState<'grid' | 'list' | 'map'>('grid');
  const [gymCharges, setGymCharges] = useState<{[gymId: string]: any[]}>({});
  const [selectedGym, setSelectedGym] = useState<Gym | null>(null);
  const [userLocation, setUserLocation] = useState<{latitude: number, longitude: number} | null>(null);
  const [locationPermission, setLocationPermission] = useState(false);

  useEffect(() => {
    setupRealtimeListener();
    requestLocationPermission();
  }, []);

  useEffect(() => {
    filterGyms();
  }, [gyms, searchTerm, selectedBarangay, priceRange, sortBy]);


  const requestLocationPermission = async () => {
    try {
      // Use the new LocationService
      const LocationService = require('../../services/LocationService').default;
      const locationService = LocationService.getInstance();
      
      const location = await locationService.getCurrentLocation();
      if (location) {
        setLocationPermission(true);
        setUserLocation(location);
      } else {
        console.log('Location permission denied or failed');
        setLocationPermission(false);
        // Fallback to Ormoc City if location fails
        setUserLocation({ latitude: 11.0067, longitude: 124.6075 });
      }
    } catch (err) {
      console.warn('Location permission error:', err);
      setLocationPermission(false);
      // Fallback to Ormoc City if error occurs
      setUserLocation({ latitude: 11.0067, longitude: 124.6075 });
    }
  };

  const getCurrentLocation = async () => {
    try {
      const LocationService = require('../../services/LocationService').default;
      const locationService = LocationService.getInstance();
      const location = await locationService.getCurrentLocation();
      
      if (location) {
        setUserLocation(location);
      } else {
        // Fallback to Ormoc City if location fails
        setUserLocation({ latitude: 11.0067, longitude: 124.6075 });
      }
    } catch (error) {
      console.warn('Location error:', error);
      // Fallback to Ormoc City if location fails
      setUserLocation({ latitude: 11.0067, longitude: 124.6075 });
    }
  };

  const setupRealtimeListener = () => {
    try {
      setLoading(true);
      console.log('🔄 Setting up real-time gym listener...');
      
      // Subscribe to real-time gym updates
      const unsubscribe = firebaseService.subscribeToGyms(async (updatedGyms: Gym[]) => {
        console.log('📡 Real-time gym update received:', updatedGyms.length, 'gyms');
        console.log('📡 Raw gym data:', updatedGyms.map(gym => ({
          id: gym.id,
          name: gym.name,
          latitude: gym.latitude,
          longitude: gym.longitude,
          isVisible: gym.isVisible
        })));
        
        try {
          console.log('🔄 Loading amenities and gym configuration for each gym...');
          // Load amenities and gym configuration for each gym from subcollections
          const transformedGyms: Gym[] = await Promise.all(
            updatedGyms.map(async (gym: Gym) => {
              try {
                // Fetch amenities, operating hours, gym configuration, and charges from subcollections
                const [amenities, operatingHours, gymConfig, charges] = await Promise.all([
                  firebaseService.getAmenities(gym.id),
                  firebaseService.getOperatingHours(gym.id),
                  firebaseService.getGymConfiguration(gym.id).catch(() => null), // Don't fail if config doesn't exist
                  firebaseService.getCharges(gym.id).catch(() => []) // Don't fail if charges don't exist
                ]);
                
                // Extract amenity names for the amenities array
                const amenityNames = amenities.map((amenity: any) => amenity.name).filter(Boolean);
                
                // Store charges for this gym
                setGymCharges(prev => ({
                  ...prev,
                  [gym.id]: charges
                }));
                
                // Log coordinates for debugging
                console.log(`📍 Gym ${gym.name} coordinates:`, {
                  latitude: gym.latitude,
                  longitude: gym.longitude,
                  hasCoordinates: !!(gym.latitude && gym.longitude)
                });

                return {
                  ...gym,
                  latitude: gym.latitude || 0,
                  longitude: gym.longitude || 0,
                  pricePerHour: gym.pricePerHour || 0,
                  capacity: gym.capacity || 0,
                  status: gym.status === 'unavailable' ? 'unavailable' : (gym.status === 'emergency' ? 'emergency' : (gym.status || 'available')),
                  operatingHours: operatingHours as any,
                  amenities: amenityNames.length > 0 ? amenityNames : (gym.amenities || []),
                  isVisible: gym.isVisible !== undefined ? gym.isVisible : true,
                  // Night rate configuration from gym config
                  nightRateEnabled: gymConfig?.nightRateEnabled || false,
                  nightRate: gymConfig?.nightRate || 0,
                  nightStart: gymConfig?.nightStart || '18:00',
                  nightEnd: gymConfig?.nightEnd || '06:00'
                };
              } catch (subcollectionError) {
                console.warn(`⚠️ Failed to load subcollections for gym ${gym.name}:`, subcollectionError);
                // Store empty charges for this gym
                setGymCharges(prev => ({
                  ...prev,
                  [gym.id]: []
                }));
                // Log coordinates for debugging (fallback case)
                console.log(`📍 Gym ${gym.name} coordinates (fallback):`, {
                  latitude: gym.latitude,
                  longitude: gym.longitude,
                  hasCoordinates: !!(gym.latitude && gym.longitude)
                });

                // Return gym with fallback data if subcollections fail
                return {
                  ...gym,
                  latitude: gym.latitude || 0,
                  longitude: gym.longitude || 0,
                  pricePerHour: gym.pricePerHour || 0,
                  capacity: gym.capacity || 0,
                  status: gym.status === 'unavailable' ? 'unavailable' : (gym.status === 'emergency' ? 'emergency' : (gym.status || 'available')),
                  operatingHours: gym.operatingHours as any,
                  amenities: gym.amenities || [],
                  isVisible: gym.isVisible !== undefined ? gym.isVisible : true,
                  // Night rate configuration fallback
                  nightRateEnabled: false,
                  nightRate: 0,
                  nightStart: '18:00',
                  nightEnd: '06:00'
                };
              }
            })
          );
          
          setGyms(transformedGyms);
          setLoading(false);
        } catch (error) {
          console.error('❌ Error processing gym data:', error);
          setLoading(false);
        }
      });

      // Cleanup listener on component unmount
      return () => {
        console.log('🧹 Cleaning up real-time gym listener');
        unsubscribe();
      };
    } catch (error) {
      console.error('Error setting up real-time listener:', error);
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    // The real-time listener will automatically update the data
    setRefreshing(false);
  };


  const filterGyms = () => {
    let filtered = gyms || [];

    if (searchTerm) {
      filtered = filtered.filter(gym =>
        gym.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        gym.description.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    if (selectedBarangay) {
      filtered = filtered.filter(gym => gym.barangay === selectedBarangay);
    }

    filtered = filtered.filter(gym =>
      gym.pricePerHour >= priceRange[0] && gym.pricePerHour <= priceRange[1]
    );

    // Sort results
    switch (sortBy) {
      case 'price-low':
        filtered.sort((a, b) => a.pricePerHour - b.pricePerHour);
        break;
      case 'price-high':
        filtered.sort((a, b) => b.pricePerHour - a.pricePerHour);
        break;
      case 'name':
        filtered.sort((a, b) => a.name.localeCompare(b.name));
        break;
      default:
        break;
    }

    setFilteredGyms(filtered);
  };

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('en-PH', {
      style: 'currency',
      currency: 'PHP',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(price);
  };

  const handleToggleFavorite = async (gym: Gym) => {
    if (!userId) return;
    
    try {
      await toggleFavorite(gym.id, gym.name, gym.barangay, gym.barangayId);
    } catch (error) {
      console.error('Error toggling favorite:', error);
      Alert.alert('Error', 'Failed to update favorites. Please try again.');
    }
  };

  // Calculate minimum total cost (base rate + required charges for 1 hour)
  const calculateMinimumCost = (gym: Gym) => {
    const baseRate = gym.pricePerHour || 0;
    const charges = gymCharges[gym.id] || [];
    const requiredCharges = charges.filter((charge: any) => charge.isRequired && charge.status === 'active');
    
    let totalRequiredCharges = 0;
    requiredCharges.forEach((charge: any) => {
      if (charge.type === 'hourly') {
        totalRequiredCharges += charge.amount; // For 1 hour
      } else if (charge.type === 'one_time') {
        totalRequiredCharges += charge.amount;
      }
      // Add other charge types as needed (daily, monthly)
    });
    
    return baseRate + totalRequiredCharges;
  };

  // Check if gym has required charges
  const hasRequiredCharges = (gym: Gym) => {
    const charges = gymCharges[gym.id] || [];
    return charges.some((charge: any) => charge.isRequired && charge.status === 'active');
  };

  // Check if gym is closed for today based on operating hours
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

  // Check if current time is within night hours
  const isNightTime = (gym: Gym): boolean => {
    if (!gym.nightRateEnabled || !gym.nightStart || !gym.nightEnd || !gym.nightRate) {
      return false;
    }

    const now = new Date();
    const currentTime = now.getHours() * 60 + now.getMinutes(); // Convert to minutes
    
    // Convert night start and end times to minutes with proper validation
    const timeToMinutes = (time: string): number | null => {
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
    
    const nightStartMinutes = timeToMinutes(gym.nightStart);
    const nightEndMinutes = timeToMinutes(gym.nightEnd);
    
    // If either time is invalid, don't apply night rate
    if (nightStartMinutes === null || nightEndMinutes === null) {
      console.warn('Invalid night rate time configuration. Night rate will not be applied.');
      return false;
    }
    
    // Handle overnight periods (e.g., 18:00 to 06:00)
    if (nightStartMinutes > nightEndMinutes) {
      // Night period crosses midnight
      return currentTime >= nightStartMinutes || currentTime < nightEndMinutes;
    } else {
      // Night period within same day
      return currentTime >= nightStartMinutes && currentTime < nightEndMinutes;
    }
  };

  // Get the appropriate rate to display
  const getDisplayRate = (gym: Gym): { rate: number; isNightRate: boolean; label: string } => {
    const isNight = isNightTime(gym);
    
    if (isNight) {
      return {
        rate: gym.nightRate || gym.pricePerHour || 0,
        isNightRate: true,
        label: 'night rate'
      };
    }
    return {
      rate: gym.pricePerHour || 0,
      isNightRate: false,
      label: 'per hour'
    };
  };

  // Enhanced gym status check that considers both isVisible and operating hours
  const getGymAvailabilityStatus = (gym: Gym): { status: string; isAvailable: boolean; reason?: string; canBook?: boolean } => {
    // First check if gym is in emergency mode
    if (gym.status === 'emergency') {
      return { 
        status: 'emergency', 
        isAvailable: false, 
        reason: 'Currently serving as evacuation center',
        canBook: false
      };
    }
    
    // Check if gym is visible (maintenance mode)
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
    const fallbackStatus = (gym.status || 'available') as 'available' | 'maintenance' | 'closed' | 'unavailable' | 'emergency';
    return { 
      status: fallbackStatus, 
      isAvailable: fallbackStatus === 'available',
      canBook: fallbackStatus === 'available'
    };
  };

  const getUniqueBarangays = () => {
    return [...new Set((gyms || []).map(gym => gym.barangay).filter(Boolean))];
  };

  const renderGymCard = ({ item: gym }: { item: Gym }) => (
    <TouchableOpacity
      style={[
        styles.gymCard,
        darkMode && styles.gymCardDark,
        viewMode === 'list' && styles.gymCardList
      ]}
      onPress={() => (navigation as any).navigate('GymDetails', { gymId: gym.id })}
    >
      <View style={[
        styles.gymImageContainer,
        viewMode === 'list' && styles.gymImageContainerList
      ]}>
        {/* Use slideshow if multiple images, otherwise use single image */}
        {gym.images && gym.images.length > 0 ? (
          <GymImageSlideshow
            images={gym.images}
            isVisible={gym.isVisible !== false}
            height={viewMode === 'list' ? 120 : 200}
            autoPlay={true}
            autoPlayInterval={7000}
          />
        ) : gym.imageUrl ? (
          <Image source={{ uri: gym.imageUrl }} style={styles.gymImage} />
        ) : (
          <View style={styles.placeholderImage}>
            <Icon name="fitness-center" size={40} color="#9CA3AF" />
          </View>
        )}
        <View style={styles.priceBadge}>
          {(() => {
            const displayRate = getDisplayRate(gym);
            const baseRate = gym.pricePerHour || 0;
            const baseRateWithCharges = hasRequiredCharges(gym) ? calculateMinimumCost(gym) : baseRate;
            const nightRateWithCharges = hasRequiredCharges(gym) ? (gym.nightRate || 0) + (baseRateWithCharges - baseRate) : (gym.nightRate || 0);
            
            if (displayRate.isNightRate) {
              return (
                <>
                  <Text style={styles.priceText}>
                    {hasRequiredCharges(gym) ? formatPrice(nightRateWithCharges) : formatPrice(displayRate.rate)}
                  </Text>
                  <Text style={styles.priceLabel}>
                    night rate{hasRequiredCharges(gym) ? ' (incl. charges)' : ''}
                  </Text>
                </>
              );
            } else {
              return (
                <>
                  <Text style={styles.priceText}>
                    {hasRequiredCharges(gym) ? formatPrice(calculateMinimumCost(gym)) : formatPrice(gym.pricePerHour)}
                  </Text>
                  <Text style={styles.priceLabel}>
                    per hour{hasRequiredCharges(gym) ? ' (incl. charges)' : ''}
                  </Text>
                </>
              );
            }
          })()}
        </View>
        <View style={[
          styles.statusBadge,
          (() => {
            const availability = getGymAvailabilityStatus(gym);
            if (availability.status === 'emergency') {
              return { backgroundColor: '#DC2626' };
            } else if (availability.status === 'maintenance') {
              return { backgroundColor: '#6B7280' };
            } else if (availability.status === 'closed') {
              return { backgroundColor: '#EF4444' };
            } else if (availability.status === 'available') {
              return { backgroundColor: '#10B981' };
            } else {
              return { backgroundColor: '#F59E0B' };
            }
          })()
        ]}>
          <Text style={styles.statusText}>
            {(() => {
              const availability = getGymAvailabilityStatus(gym);
              if (availability.status === 'emergency') {
                return '🚨 Evacuation';
              } else if (availability.status === 'maintenance') {
                return 'Maintenance';
              } else if (availability.status === 'closed') {
                return 'Closed';
              } else if (availability.status === 'available') {
                return 'Available';
              } else {
                return 'Unavailable';
              }
            })()}
          </Text>
        </View>
        {/* Heart Button Overlay */}
        <View style={styles.heartButtonContainer}>
          <HeartButton
            isFavorited={isFavorited(gym.id)}
            onToggle={() => handleToggleFavorite(gym)}
            disabled={!userId || favoritesLoading}
            size="sm"
            style={styles.heartButton}
          />
        </View>
      </View>
      
      <View style={[styles.gymInfo, viewMode === 'list' && styles.gymInfoList]}>
        <Text style={[styles.gymName, darkMode && styles.gymNameDark]}>{gym.name}</Text>
        <View style={styles.locationContainer}>
          <Icon name="location-on" size={16} color="#3B82F6" />
          <Text style={[styles.locationText, darkMode && styles.locationTextDark]}>{gym.barangay}</Text>
        </View>
        <Text style={[styles.gymDescription, darkMode && styles.gymDescriptionDark]} numberOfLines={2}>
          {gym.description}
        </Text>
        
        {/* Show amenities in both grid and list view */}
        <View style={styles.amenitiesContainer}>
          {(gym.amenities || []).slice(0, 4).map((amenity: string, index: number) => (
            <View key={index} style={styles.amenityTag}>
              <Text style={styles.amenityText}>{amenity}</Text>
            </View>
          ))}
          {(gym.amenities || []).length > 4 && (
            <View style={styles.amenityTag}>
              <Text style={styles.amenityText}>+{(gym.amenities || []).length - 4} more</Text>
            </View>
          )}
        </View>
        
        <View style={styles.actionButtons}>
          {(() => {
            const availability = getGymAvailabilityStatus(gym);
            
            if (availability.status === 'emergency') {
              return (
                <View style={[styles.bookButton, { backgroundColor: '#DC2626' }]}>
                  <Text style={styles.bookButtonText}>🚨 Evacuation Center</Text>
                </View>
              );
            } else if (availability.status === 'maintenance') {
              return (
                <View style={[styles.bookButton, { backgroundColor: '#6B7280' }]}>
                  <Text style={styles.bookButtonText}>Under Maintenance</Text>
                </View>
              );
            } else if (availability.status === 'closed' && availability.canBook) {
              return (
                <>
                  <TouchableOpacity
                    style={styles.bookButton}
                    onPress={() => (navigation as any).navigate('BookingForm', { gymId: gym.id })}
                  >
                    <Text style={styles.bookButtonText}>Book for Later</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.detailsButton}
                    onPress={() => (navigation as any).navigate('GymDetails', { gymId: gym.id })}
                  >
                    <Text style={styles.detailsButtonText}>Details</Text>
                  </TouchableOpacity>
                </>
              );
            } else if (availability.status === 'available') {
              return (
                <>
                  <TouchableOpacity
                    style={styles.bookButton}
                    onPress={() => (navigation as any).navigate('BookingForm', { gymId: gym.id })}
                  >
                    <Text style={styles.bookButtonText}>Book Now</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.detailsButton}
                    onPress={() => (navigation as any).navigate('GymDetails', { gymId: gym.id })}
                  >
                    <Text style={styles.detailsButtonText}>Details</Text>
                  </TouchableOpacity>
                </>
              );
            } else {
              return (
                <View style={[styles.bookButton, { backgroundColor: '#F59E0B' }]}>
                  <Text style={styles.bookButtonText}>Unavailable</Text>
                </View>
              );
            }
          })()}
        </View>
      </View>
    </TouchableOpacity>
  );

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#3B82F6" />
        <Text style={styles.loadingText}>Loading gyms...</Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={[styles.container, darkMode && styles.containerDark]} edges={['top', 'left', 'right']}>
      {/* Header */}
      <View style={[styles.header, darkMode && styles.headerDark]}>
        <Text style={[styles.headerTitle, darkMode && styles.headerTitleDark]}>
          Explore Gyms
        </Text>
        <Text style={[styles.headerSubtitle, darkMode && styles.headerSubtitleDark]}>
          Find the perfect gymnasium for your needs
        </Text>
      </View>

      {/* Search and Filters */}
      <View style={[styles.searchContainer, darkMode && styles.searchContainerDark]}>
        <View style={styles.searchBar}>
          <Icon name="search" size={20} color="#9CA3AF" style={styles.searchIcon} />
          <TextInput
            style={[styles.searchInput, darkMode && styles.searchInputDark]}
            placeholder="Search gyms, amenities..."
            placeholderTextColor="#9CA3AF"
            value={searchTerm}
            onChangeText={setSearchTerm}
          />
        </View>
        
        <TouchableOpacity
          style={[styles.filterButton, darkMode && styles.filterButtonDark]}
          onPress={() => {
            // Implement filter modal
          }}
        >
          <Icon name="filter-list" size={20} color="#3B82F6" />
        </TouchableOpacity>
        
        <TouchableOpacity
          style={[styles.filterButton, darkMode && styles.filterButtonDark, { marginLeft: 8 }]}
          onPress={() => setViewMode(viewMode === 'map' ? 'grid' : 'map')}
        >
          <Icon name="map" size={20} color="#3B82F6" />
        </TouchableOpacity>
      </View>

      {/* View Controls */}
      <View style={[styles.controlsContainer, darkMode && styles.controlsContainerDark]}>
        <View style={styles.viewControls}>
          <TouchableOpacity
            style={[
              styles.viewButton,
              viewMode === 'grid' && styles.viewButtonActive
            ]}
            onPress={() => setViewMode('grid')}
          >
            <Icon name="grid-view" size={20} color={viewMode === 'grid' ? 'white' : '#6B7280'} />
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.viewButton,
              viewMode === 'list' && styles.viewButtonActive
            ]}
            onPress={() => setViewMode('list')}
          >
            <Icon name="view-list" size={20} color={viewMode === 'list' ? 'white' : '#6B7280'} />
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.viewButton,
              viewMode === 'map' && styles.viewButtonActive
            ]}
            onPress={() => setViewMode('map')}
          >
            <Icon name="map" size={20} color={viewMode === 'map' ? 'white' : '#6B7280'} />
          </TouchableOpacity>
        </View>
        
        <Text style={[styles.resultsText, darkMode && styles.resultsTextDark]}>
          {filteredGyms.length} results
        </Text>
      </View>

      {/* Map or Gyms List */}
      {viewMode === 'map' ? (
        <CustomMapView
          gyms={filteredGyms}
          userLocation={userLocation}
          onGymSelect={setSelectedGym}
          selectedGym={selectedGym}
          darkMode={darkMode}
        />
      ) : (
        <FlatList
          data={filteredGyms}
          renderItem={renderGymCard}
          keyExtractor={(item) => item.id}
          numColumns={viewMode === 'grid' ? 1 : 1}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
          contentContainerStyle={styles.gymsList}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Icon name="search-off" size={64} color="#9CA3AF" />
              <Text style={[styles.emptyTitle, darkMode && styles.emptyTitleDark]}>
                No gyms found
              </Text>
              <Text style={[styles.emptySubtitle, darkMode && styles.emptySubtitleDark]}>
                Try adjusting your search criteria
              </Text>
            </View>
          }
        />
      )}

      {/* Gym List Sidebar for Map View */}
      {viewMode === 'map' && filteredGyms.length > 0 && (
        <View style={[styles.mapSidebar, darkMode && styles.mapSidebarDark]}>
          <Text style={[styles.sidebarTitle, darkMode && styles.sidebarTitleDark]}>
            Gyms in this area
          </Text>
          <FlatList
            data={filteredGyms.slice(0, 6)}
            keyExtractor={(item) => item.id}
            showsVerticalScrollIndicator={false}
            renderItem={({ item: gym }) => (
              <TouchableOpacity
                style={[
                  styles.sidebarGymItem,
                  darkMode && styles.sidebarGymItemDark,
                  selectedGym?.id === gym.id && styles.sidebarGymItemSelected
                ]}
                onPress={() => setSelectedGym(gym)}
              >
                <View style={styles.sidebarGymInfo}>
                  <Text style={[styles.sidebarGymName, darkMode && styles.sidebarGymNameDark]} numberOfLines={1}>
                    {gym.name}
                  </Text>
                  <View style={styles.sidebarGymLocation}>
                    <Icon name="location-on" size={12} color="#3B82F6" />
                    <Text style={[styles.sidebarGymBarangay, darkMode && styles.sidebarGymBarangayDark]} numberOfLines={1}>
                      {gym.barangay}
                    </Text>
                  </View>
                  <Text style={[styles.sidebarGymPrice, darkMode && styles.sidebarGymPriceDark]}>
                    {(() => {
                      const baseRate = gym.pricePerHour || 0;
                      const charges = gymCharges[gym.id] || [];
                      const requiredCharges = charges.filter((charge: any) => charge.isRequired && charge.status === 'active');
                      
                      let totalRequiredCharges = 0;
                      requiredCharges.forEach((charge: any) => {
                        if (charge.type === 'hourly') {
                          totalRequiredCharges += charge.amount;
                        } else if (charge.type === 'one_time') {
                          totalRequiredCharges += charge.amount;
                        }
                      });
                      
                      const totalCost = baseRate + totalRequiredCharges;
                      const hasCharges = requiredCharges.length > 0;
                      
                      return `${formatPrice(totalCost)}/hour${hasCharges ? ' (incl. charges)' : ''}`;
                    })()}
                  </Text>
                </View>
                <View style={[
                  styles.sidebarGymStatus,
                  (() => {
                    const availability = getGymAvailabilityStatus(gym);
                    if (availability.status === 'emergency') {
                      return { backgroundColor: '#DC2626' };
                    } else if (availability.status === 'maintenance') {
                      return { backgroundColor: '#6B7280' };
                    } else if (availability.status === 'closed') {
                      return { backgroundColor: '#EF4444' };
                    } else if (availability.status === 'available') {
                      return { backgroundColor: '#10B981' };
                    } else {
                      return { backgroundColor: '#F59E0B' };
                    }
                  })()
                ]}>
                  <Text style={styles.sidebarGymStatusText}>
                    {(() => {
                      const availability = getGymAvailabilityStatus(gym);
                      if (availability.status === 'emergency') {
                        return '🚨 Evac';
                      } else if (availability.status === 'maintenance') {
                        return 'Maintenance';
                      } else if (availability.status === 'closed') {
                        return 'Closed';
                      } else if (availability.status === 'available') {
                        return 'Available';
                      } else {
                        return 'Unavailable';
                      }
                    })()}
                  </Text>
                </View>
              </TouchableOpacity>
            )}
            contentContainerStyle={styles.sidebarContent}
          />
          {filteredGyms.length > 6 && (
            <Text style={[styles.sidebarMoreText, darkMode && styles.sidebarMoreTextDark]}>
              +{filteredGyms.length - 6} more gyms available
            </Text>
          )}
        </View>
      )}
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
  searchContainer: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: 'white',
    alignItems: 'center',
  },
  searchContainerDark: {
    backgroundColor: '#374151',
  },
  searchBar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F3F4F6',
    borderRadius: 12,
    paddingHorizontal: 16,
    height: 48,
    marginRight: 12,
  },
  searchIcon: {
    marginRight: 12,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    color: '#1F2937',
  },
  searchInputDark: {
    color: 'white',
  },
  filterButton: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: '#F3F4F6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  filterButtonDark: {
    backgroundColor: '#4B5563',
  },
  controlsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: 'white',
  },
  controlsContainerDark: {
    backgroundColor: '#374151',
  },
  viewControls: {
    flexDirection: 'row',
    backgroundColor: '#F3F4F6',
    borderRadius: 8,
    padding: 2,
  },
  viewButton: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 6,
  },
  viewButtonActive: {
    backgroundColor: '#3B82F6',
  },
  resultsText: {
    fontSize: 14,
    color: '#6B7280',
  },
  resultsTextDark: {
    color: '#9CA3AF',
  },
  gymsList: {
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  gymCard: {
    backgroundColor: 'white',
    borderRadius: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  gymCardDark: {
    backgroundColor: '#374151',
  },
  gymCardList: {
    flexDirection: 'row',
  },
  gymImageContainer: {
    height: 200,
    position: 'relative',
  },
  gymImageContainerList: {
    width: 120,
    height: 120,
  },
  gymImage: {
    width: '100%',
    height: '100%',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
  },
  placeholderImage: {
    width: '100%',
    height: '100%',
    backgroundColor: '#F3F4F6',
    justifyContent: 'center',
    alignItems: 'center',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
  },
  heartButtonContainer: {
    position: 'absolute',
    top: 8,
    right: 8,
    zIndex: 1,
  },
  heartButton: {
    // Remove all styling - let HeartButton component handle its own styling
  },
  priceBadge: {
    position: 'absolute',
    bottom: 12,
    right: 12,
    backgroundColor: 'white',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
    elevation: 2,
  },
  priceText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#3B82F6',
  },
  priceLabel: {
    fontSize: 10,
    color: '#6B7280',
  },
  statusBadge: {
    position: 'absolute',
    top: 12,
    left: 12,
    backgroundColor: '#10B981',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  statusText: {
    fontSize: 12,
    color: 'white',
    fontWeight: '600',
  },
  gymInfo: {
    padding: 16,
  },
  gymInfoList: {
    flex: 1,
    paddingLeft: 12,
  },
  gymName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 8,
  },
  gymNameDark: {
    color: 'white',
  },
  locationContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  locationText: {
    fontSize: 14,
    color: '#6B7280',
    marginLeft: 4,
  },
  locationTextDark: {
    color: '#9CA3AF',
  },
  gymDescription: {
    fontSize: 14,
    color: '#6B7280',
    lineHeight: 20,
    marginBottom: 12,
  },
  gymDescriptionDark: {
    color: '#9CA3AF',
  },
  amenitiesContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 12,
    marginTop: 8,
  },
  amenityTag: {
    backgroundColor: '#EBF8FF',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    marginRight: 6,
    marginBottom: 6,
    borderWidth: 1,
    borderColor: '#DBEAFE',
  },
  amenityText: {
    fontSize: 11,
    color: '#3B82F6',
    fontWeight: '600',
  },
  actionButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  bookButton: {
    flex: 1,
    backgroundColor: '#3B82F6',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  bookButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  detailsButton: {
    flex: 1,
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: '#D1D5DB',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  detailsButtonText: {
    color: '#6B7280',
    fontSize: 16,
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
  },
  emptySubtitleDark: {
    color: '#9CA3AF',
  },
  mapSidebar: {
    position: 'absolute',
    bottom: 20,
    left: 20,
    right: 20,
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 16,
    maxHeight: 200,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 5,
  },
  mapSidebarDark: {
    backgroundColor: '#374151',
  },
  sidebarTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 12,
  },
  sidebarTitleDark: {
    color: 'white',
  },
  sidebarContent: {
    paddingBottom: 8,
  },
  sidebarGymItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    paddingHorizontal: 12,
    backgroundColor: '#F9FAFB',
    borderRadius: 8,
    marginBottom: 8,
  },
  sidebarGymItemDark: {
    backgroundColor: '#4B5563',
  },
  sidebarGymItemSelected: {
    backgroundColor: '#EBF8FF',
    borderWidth: 1,
    borderColor: '#3B82F6',
  },
  sidebarGymInfo: {
    flex: 1,
    marginRight: 8,
  },
  sidebarGymName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 2,
  },
  sidebarGymNameDark: {
    color: 'white',
  },
  sidebarGymLocation: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 2,
  },
  sidebarGymBarangay: {
    fontSize: 12,
    color: '#6B7280',
    marginLeft: 4,
  },
  sidebarGymBarangayDark: {
    color: '#9CA3AF',
  },
  sidebarGymPrice: {
    fontSize: 12,
    fontWeight: '600',
    color: '#3B82F6',
  },
  sidebarGymPriceDark: {
    color: '#60A5FA',
  },
  sidebarGymStatus: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  sidebarGymStatusText: {
    fontSize: 10,
    fontWeight: '600',
    color: 'white',
  },
  sidebarMoreText: {
    fontSize: 12,
    color: '#6B7280',
    textAlign: 'center',
    marginTop: 8,
    fontStyle: 'italic',
  },
  sidebarMoreTextDark: {
    color: '#9CA3AF',
  },
});

export default ExploreScreen;

