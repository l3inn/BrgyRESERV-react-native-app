import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, Image, FlatList, RefreshControl, Alert, Modal } from 'react-native';
import { LinearGradient } from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation } from '@react-navigation/native';
import { useAuth } from '../../context/AuthContext';
import { useApp } from '../../context/AppContext';
import { Gym } from '../../types';
import { firebaseService } from '../../services/FirebaseService';
import NearbyGymnasiums from '../../components/NearbyGymnasiums';
import NotificationBell from '../../components/NotificationBell';
import { useFavorites } from '../../hooks/useFavorites';
import HeartButton from '../../components/HeartButton';
import GymImageSlideshow from '../../components/GymImageSlideshow';
import { useCustomPopupNotifications } from '../../hooks/useCustomPopupNotifications';

const HomeScreen: React.FC = () => {
  // Enable custom popup notifications for this screen
  useCustomPopupNotifications();
  
  const navigation = useNavigation();
  const { currentUser } = useAuth();
  const { darkMode } = useApp();
  const [searchTerm, setSearchTerm] = useState('');
  const [gyms, setGyms] = useState<Gym[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [gymCharges, setGymCharges] = useState<{[gymId: string]: any[]}>({});
  const [showNewUserVoucherModal, setShowNewUserVoucherModal] = useState(false);
  const [newUserVoucher, setNewUserVoucher] = useState<any>(null);
  const [voucherChecked, setVoucherChecked] = useState(false);

  // Favorites functionality
  const userId = currentUser?.uid || null;
  const { isFavorited, toggleFavorite, loading: favoritesLoading } = useFavorites(userId);

  useEffect(() => {
    setupRealtimeListener();
  }, []);

  // Check for new user vouchers when user logs in
  useEffect(() => {
    const checkNewUserVoucher = async () => {
      if (!currentUser?.uid || voucherChecked) {
        return;
      }

      try {
        console.log('🎫 Checking for new user vouchers for user:', currentUser.uid);
        const userVouchers = await firebaseService.getUserVouchers(currentUser.uid);
        console.log('📋 Found user vouchers:', userVouchers.length);
        
        if (userVouchers.length > 0) {
          // Find the first new user voucher that hasn't been shown yet
          const newUserVoucherAssignment = userVouchers.find((uv: any) => 
            uv.applicationType === 'auto_applied' && 
            !uv.shownToUser
          );

          console.log('🔍 New user voucher assignment found:', newUserVoucherAssignment);

          if (newUserVoucherAssignment) {
            // Fetch the full voucher details
            const voucherDoc = await firebaseService.getVoucherById(newUserVoucherAssignment.voucherId);
            if (voucherDoc) {
              console.log('🎉 Found new user voucher to display:', voucherDoc.code);
              setNewUserVoucher(voucherDoc);
              setShowNewUserVoucherModal(true);
              
              // Mark voucher as shown to user
              await firebaseService.updateUserVoucher(newUserVoucherAssignment.id, { shownToUser: true });
            }
          }
        } else {
          console.log('⚠️ No user vouchers found for user');
        }
        setVoucherChecked(true);
      } catch (error) {
        console.error('❌ Error checking for new user vouchers:', error);
        setVoucherChecked(true);
      }
    };

    checkNewUserVoucher();
  }, [currentUser]);

  const setupRealtimeListener = () => {
    try {
      setLoading(true);
      console.log('🔄 Setting up real-time gym listener...');
      
      // Subscribe to real-time gym updates
      const unsubscribe = firebaseService.subscribeToGyms(async (updatedGyms: Gym[]) => {
        console.log('📡 Real-time gym update received:', updatedGyms.length, 'gyms');
        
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
                
                return {
                  ...gym,
                  latitude: gym.latitude || 0,
                  longitude: gym.longitude || 0,
                  pricePerHour: gym.pricePerHour || 0,
                  capacity: gym.capacity || 0,
                  status: gym.status === 'unavailable' ? 'unavailable' : (gym.status || 'available'),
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
                // Return gym with fallback data if subcollections fail
                return {
                  ...gym,
                  latitude: gym.latitude || 0,
                  longitude: gym.longitude || 0,
                  pricePerHour: gym.pricePerHour || 0,
                  capacity: gym.capacity || 0,
                  status: gym.status === 'unavailable' ? 'unavailable' : (gym.status || 'available'),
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
          
          setGyms(transformedGyms.slice(0, Math.min(5, transformedGyms.length))); // Show only first 5 for featured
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

  const handleToggleFavorite = async (gym: Gym) => {
    if (!userId) return;
    
    try {
      await toggleFavorite(gym.id, gym.name, gym.barangay, gym.barangayId);
    } catch (error) {
      console.error('Error toggling favorite:', error);
      Alert.alert('Error', 'Failed to update favorites. Please try again.');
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

  return (
    <>
    <ScrollView 
      style={[styles.container, darkMode && styles.darkContainer]}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      }
    >
      {/* Header */}
      <LinearGradient
        colors={['#3B82F6', '#2563EB']}
        style={styles.header}
      >
        <View style={styles.headerContent}>
          <View>
            <Text style={styles.headerTitle}>Welcome back!</Text>
            <Text style={styles.headerSubtitle}>
              {currentUser ? currentUser.name || `${currentUser.firstName || ''} ${currentUser.lastName || ''}`.trim() || 'User' : 'Guest User'}
            </Text>
          </View>
          <View style={styles.headerButtons}>
            <NotificationBell size={24} color="white" />
            <TouchableOpacity 
              style={styles.chatButton}
              onPress={() => navigation.navigate('ChatList' as never)}
            >
              <Icon name="chat" size={24} color="white" />
            </TouchableOpacity>
            <TouchableOpacity 
              style={styles.profileButton}
              onPress={() => navigation.navigate('Profile' as never)}
            >
              <Icon name="person" size={24} color="white" />
            </TouchableOpacity>
          </View>
        </View>
      </LinearGradient>

      {/* Search Bar */}
      <View style={[styles.searchContainer, darkMode && styles.darkSearchContainer]}>
        <View style={styles.searchBar}>
          <Icon name="search" size={20} color="#6B7280" />
          <TextInput
            style={[styles.searchInput, darkMode && styles.darkSearchInput]}
            placeholder="Search gyms..."
            placeholderTextColor={darkMode ? '#9CA3AF' : '#6B7280'}
            value={searchTerm}
            onChangeText={setSearchTerm}
          />
        </View>
      </View>

      {/* Quick Actions */}
      <View style={styles.quickActions}>
        <TouchableOpacity 
          style={styles.actionButton}
          onPress={() => navigation.navigate('Explore' as never)}
        >
          <Icon name="explore" size={24} color="#3B82F6" />
          <Text style={[styles.actionText, darkMode && styles.darkActionText]}>Explore</Text>
        </TouchableOpacity>
        
        <TouchableOpacity 
          style={styles.actionButton}
          onPress={() => navigation.navigate('Bookings' as never)}
        >
          <Icon name="event" size={24} color="#10B981" />
          <Text style={[styles.actionText, darkMode && styles.darkActionText]}>My Bookings</Text>
        </TouchableOpacity>
        
        <TouchableOpacity 
          style={styles.actionButton}
          onPress={() => navigation.navigate('Favorites' as never)}
        >
          <Icon name="favorite" size={24} color="#F59E0B" />
          <Text style={[styles.actionText, darkMode && styles.darkActionText]}>Favorites</Text>
        </TouchableOpacity>
      </View>

      {/* Nearby Gymnasiums */}
      <View style={[styles.section, darkMode && styles.darkSection]}>
        <NearbyGymnasiums darkMode={darkMode} maxDistance={50} limit={5} />
      </View>

      {/* Featured Gyms */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, darkMode && styles.darkSectionTitle]}>Featured Gyms</Text>
          <TouchableOpacity onPress={() => navigation.navigate('Explore' as never)}>
            <Text style={styles.seeAllText}>See All</Text>
          </TouchableOpacity>
        </View>
        
        {loading ? (
          <View style={styles.loadingContainer}>
            <Text style={[styles.loadingText, darkMode && styles.darkLoadingText]}>Loading gyms...</Text>
          </View>
        ) : (
          <FlatList
            horizontal
            showsHorizontalScrollIndicator={false}
            data={gyms}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => (
              <TouchableOpacity 
                style={[styles.gymCard, darkMode && styles.darkGymCard]}
                onPress={() => (navigation as any).navigate('GymDetails', { gymId: item.id })}
              >
                <View style={styles.imageContainer}>
                  {/* Use slideshow if multiple images, otherwise use single image */}
                  {item.images && item.images.length > 0 ? (
                    <GymImageSlideshow
                      images={item.images}
                      isVisible={item.isVisible !== false}
                      height={120}
                      autoPlay={true}
                      autoPlayInterval={7000}
                    />
                  ) : (
                    <Image 
                      source={{ uri: item.imageUrl || 'https://via.placeholder.com/200x150?text=Gym' }} 
                      style={styles.gymImage} 
                    />
                  )}
                  {/* Heart Button Overlay */}
                  <View style={styles.heartButtonContainer}>
                    <HeartButton
                      isFavorited={isFavorited(item.id)}
                      onToggle={() => handleToggleFavorite(item)}
                      disabled={!userId || favoritesLoading}
                      size="sm"
                      style={styles.heartButton}
                    />
                  </View>
                </View>
                <View style={styles.gymInfo}>
                  <Text style={[styles.gymName, darkMode && styles.darkGymName]}>{item.name}</Text>
                  <Text style={[styles.gymLocation, darkMode && styles.darkGymLocation]}>{item.barangay}</Text>
                  <Text style={[styles.gymPrice, darkMode && styles.darkGymPrice]}>
                    {(() => {
                      const displayRate = getDisplayRate(item);
                      const baseRate = item.pricePerHour || 0;
                      const baseRateWithCharges = hasRequiredCharges(item) ? calculateMinimumCost(item) : baseRate;
                      const nightRateWithCharges = hasRequiredCharges(item) ? (item.nightRate || 0) + (baseRateWithCharges - baseRate) : (item.nightRate || 0);
                      
                      if (displayRate.isNightRate) {
                        return (
                          <>
                            {hasRequiredCharges(item) ? formatPrice(nightRateWithCharges) : formatPrice(displayRate.rate)}
                            {hasRequiredCharges(item) && (
                              <Text style={styles.chargeNote}> (incl. charges)</Text>
                            )}
                            <Text style={styles.nightRateLabel}>/hour (night rate)</Text>
                          </>
                        );
                      } else {
                        return (
                          <>
                            {hasRequiredCharges(item) ? formatPrice(calculateMinimumCost(item)) : formatPrice(item.pricePerHour)}
                            {hasRequiredCharges(item) && (
                              <Text style={styles.chargeNote}> (incl. charges)</Text>
                            )}
                            <Text style={styles.hourLabel}>/hour</Text>
                          </>
                        );
                      }
                    })()}
                  </Text>
                </View>
              </TouchableOpacity>
            )}
          />
        )}
      </View>

    </ScrollView>

    {/* New User Voucher Modal */}
    {showNewUserVoucherModal && newUserVoucher && (
      <Modal
        visible={showNewUserVoucherModal}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowNewUserVoucherModal(false)}
      >
        <View style={styles.voucherModalOverlay}>
          <View style={[styles.voucherModalContainer, darkMode && styles.voucherModalContainerDark]}>
            <View style={[styles.voucherModalIcon, darkMode && styles.voucherModalIconDark]}>
              <Icon name="card-giftcard" size={40} color="#3B82F6" />
            </View>
            
            <Text style={[styles.voucherModalTitle, darkMode && styles.voucherModalTitleDark]}>
              🎉 Welcome Gift!
            </Text>
            <Text style={[styles.voucherModalSubtitle, darkMode && styles.voucherModalSubtitleDark]}>
              You've received a special voucher for new users!
            </Text>

            <View style={[styles.voucherCard, darkMode && styles.voucherCardDark]}>
              <Text style={[styles.voucherCode, darkMode && styles.voucherCodeDark]}>
                {newUserVoucher.code}
              </Text>
              <Text style={[styles.voucherTitle, darkMode && styles.voucherTitleDark]}>
                {newUserVoucher.title}
              </Text>
              <Text style={[styles.voucherDescription, darkMode && styles.voucherDescriptionDark]}>
                {newUserVoucher.description}
              </Text>
              <Text style={styles.voucherDiscount}>
                {newUserVoucher.type === 'percentage' 
                  ? `${newUserVoucher.value}% OFF` 
                  : `${formatPrice(newUserVoucher.value)} OFF`
                }
              </Text>
            </View>

            <TouchableOpacity
              style={styles.voucherModalButton}
              onPress={() => {
                setShowNewUserVoucherModal(false);
              }}
            >
              <Text style={styles.voucherModalButtonText}>
                Awesome, Thanks! 🎉
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    )}
    </>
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
  header: {
    paddingTop: 50,
    paddingBottom: 20,
    paddingHorizontal: 20,
  },
  headerContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: 'white',
  },
  headerSubtitle: {
    fontSize: 16,
    color: 'rgba(255, 255, 255, 0.8)',
    marginTop: 4,
  },
  chatButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  profileButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  searchContainer: {
    padding: 20,
    backgroundColor: 'white',
  },
  darkSearchContainer: {
    backgroundColor: '#374151',
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F3F4F6',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  searchInput: {
    flex: 1,
    marginLeft: 12,
    fontSize: 16,
    color: '#1F2937',
  },
  darkSearchInput: {
    color: '#F9FAFB',
  },
  quickActions: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 20,
    backgroundColor: 'white',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  darkQuickActions: {
    backgroundColor: '#374151',
    borderBottomColor: '#4B5563',
  },
  actionButton: {
    alignItems: 'center',
    padding: 12,
  },
  actionText: {
    marginTop: 8,
    fontSize: 14,
    fontWeight: '500',
    color: '#374151',
  },
  darkActionText: {
    color: '#D1D5DB',
  },
  section: {
    padding: 20,
    backgroundColor: 'white',
  },
  darkSection: {
    backgroundColor: '#374151',
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1F2937',
  },
  darkSectionTitle: {
    color: '#F9FAFB',
  },
  seeAllText: {
    fontSize: 14,
    color: '#3B82F6',
    fontWeight: '500',
  },
  loadingContainer: {
    padding: 20,
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 16,
    color: '#6B7280',
  },
  darkLoadingText: {
    color: '#9CA3AF',
  },
  gymCard: {
    width: 200,
    marginRight: 16,
    backgroundColor: 'white',
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  darkGymCard: {
    backgroundColor: '#4B5563',
  },
  imageContainer: {
    position: 'relative',
  },
  gymImage: {
    width: '100%',
    height: 120,
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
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
  gymInfo: {
    padding: 12,
  },
  gymName: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 4,
  },
  darkGymName: {
    color: '#F9FAFB',
  },
  gymLocation: {
    fontSize: 14,
    color: '#6B7280',
    marginBottom: 4,
  },
  darkGymLocation: {
    color: '#9CA3AF',
  },
  gymPrice: {
    fontSize: 14,
    fontWeight: '600',
    color: '#3B82F6',
  },
  darkGymPrice: {
    color: '#60A5FA',
  },
  chargeNote: {
    fontSize: 12,
    color: '#6B7280',
    fontStyle: 'italic',
  },
  nightRateLabel: {
    fontSize: 12,
    color: '#8B5CF6',
    fontWeight: '500',
  },
  hourLabel: {
    fontSize: 12,
    color: '#6B7280',
  },
  // New User Voucher Modal Styles
  voucherModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  voucherModalContainer: {
    backgroundColor: 'white',
    borderRadius: 24,
    padding: 24,
    width: '100%',
    maxWidth: 400,
    alignItems: 'center',
  },
  voucherModalContainerDark: {
    backgroundColor: '#374151',
  },
  voucherModalIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#DBEAFE',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  voucherModalIconDark: {
    backgroundColor: '#1E3A8A',
  },
  voucherModalTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1F2937',
    textAlign: 'center',
    marginBottom: 8,
  },
  voucherModalTitleDark: {
    color: 'white',
  },
  voucherModalSubtitle: {
    fontSize: 16,
    color: '#6B7280',
    textAlign: 'center',
    marginBottom: 24,
  },
  voucherModalSubtitleDark: {
    color: '#9CA3AF',
  },
  voucherCard: {
    backgroundColor: '#F0F9FF',
    borderRadius: 16,
    padding: 20,
    width: '100%',
    borderWidth: 2,
    borderColor: '#3B82F6',
    marginBottom: 24,
  },
  voucherCardDark: {
    backgroundColor: '#1E3A8A',
    borderColor: '#60A5FA',
  },
  voucherCode: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#3B82F6',
    textAlign: 'center',
    marginBottom: 8,
    fontFamily: 'monospace',
  },
  voucherCodeDark: {
    color: '#60A5FA',
  },
  voucherTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1F2937',
    textAlign: 'center',
    marginBottom: 8,
  },
  voucherTitleDark: {
    color: 'white',
  },
  voucherDescription: {
    fontSize: 14,
    color: '#6B7280',
    textAlign: 'center',
  },
  voucherDescriptionDark: {
    color: '#9CA3AF',
  },
  voucherDiscount: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#10B981',
    textAlign: 'center',
    marginTop: 8,
  },
  voucherModalButton: {
    backgroundColor: '#3B82F6',
    borderRadius: 12,
    paddingVertical: 16,
    paddingHorizontal: 32,
    width: '100%',
    alignItems: 'center',
  },
  voucherModalButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
});

export default HomeScreen;
