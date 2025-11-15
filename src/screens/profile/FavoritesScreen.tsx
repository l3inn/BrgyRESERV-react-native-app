import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Image,
  RefreshControl,
  ActivityIndicator,
  Alert,
  SafeAreaView,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation } from '@react-navigation/native';
import { useAuth } from '../../context/AuthContext';
import { useApp } from '../../context/AppContext';
import { useFavorites, Favorite } from '../../hooks/useFavorites';
import HeartButton from '../../components/HeartButton';
import { firebaseService } from '../../services/FirebaseService';
import { Gym } from '../../types';

const FavoritesScreen: React.FC = () => {
  const navigation = useNavigation();
  const { currentUser } = useAuth();
  const { darkMode } = useApp();
  const [favoriteGyms, setFavoriteGyms] = useState<Gym[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Favorites functionality
  const userId = currentUser?.uid || null;
  const { favorites, isFavorited, toggleFavorite, loading: favoritesLoading, refreshFavorites } = useFavorites(userId);

  useEffect(() => {
    loadFavoriteGyms();
  }, [favorites]);

  const loadFavoriteGyms = async () => {
    if (!favorites.length) {
      setFavoriteGyms([]);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      const gymPromises = favorites.map(async (favorite: Favorite) => {
        try {
          const gym = await firebaseService.getGym(favorite.gymId);
          if (gym) {
            // Load amenities and other details
            const [amenities, operatingHours, gymConfig] = await Promise.all([
              firebaseService.getAmenities(gym.id).catch(() => []),
              firebaseService.getOperatingHours(gym.id).catch(() => null),
              firebaseService.getGymConfiguration(gym.id).catch(() => null)
            ]);

            const amenityNames = amenities.map((amenity: any) => amenity.name).filter(Boolean);

            return {
              ...gym,
              amenities: amenityNames.length > 0 ? amenityNames : (gym.amenities || []),
              operatingHours: operatingHours as any,
              nightRateEnabled: gymConfig?.nightRateEnabled || false,
              nightRate: gymConfig?.nightRate || 0,
              nightStart: gymConfig?.nightStart || '18:00',
              nightEnd: gymConfig?.nightEnd || '06:00'
            };
          }
          return null;
        } catch (error) {
          console.error(`Error loading gym ${favorite.gymId}:`, error);
          return null;
        }
      });

      const gyms = (await Promise.all(gymPromises)).filter(Boolean) as Gym[];
      setFavoriteGyms(gyms);
    } catch (error) {
      console.error('Error loading favorite gyms:', error);
      Alert.alert('Error', 'Failed to load favorite gyms. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await refreshFavorites();
      await loadFavoriteGyms();
    } catch (error) {
      console.error('Error refreshing favorites:', error);
    } finally {
      setRefreshing(false);
    }
  };

  const handleToggleFavorite = async (gym: Gym) => {
    if (!userId) return;
    
    try {
      await toggleFavorite(gym.id, gym.name, gym.barangay, gym.barangayId);
      // The favorites list will be updated automatically via the hook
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

  const renderFavoriteGym = ({ item: gym }: { item: Gym }) => (
    <TouchableOpacity
      style={[styles.gymCard, darkMode && styles.gymCardDark]}
      onPress={() => (navigation as any).navigate('GymDetails', { gymId: gym.id })}
    >
      <View style={styles.imageContainer}>
        {gym.imageUrl ? (
          <Image source={{ uri: gym.imageUrl }} style={styles.gymImage} />
        ) : (
          <View style={styles.placeholderImage}>
            <Icon name="fitness-center" size={40} color="#9CA3AF" />
          </View>
        )}
        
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

        {/* Price Badge */}
        <View style={styles.priceBadge}>
          <Text style={styles.priceText}>
            {formatPrice(gym.pricePerHour || 0)}
          </Text>
          <Text style={styles.priceLabel}>per hour</Text>
        </View>

        {/* Status Badge */}
        <View style={[
          styles.statusBadge,
          gym.isVisible ? { backgroundColor: '#10B981' } : { backgroundColor: '#6B7280' }
        ]}>
          <Text style={styles.statusText}>
            {gym.isVisible ? 'Available' : 'Maintenance'}
          </Text>
        </View>
      </View>
      
      <View style={styles.gymInfo}>
        <Text style={[styles.gymName, darkMode && styles.gymNameDark]}>{gym.name}</Text>
        <View style={styles.locationContainer}>
          <Icon name="location-on" size={16} color="#3B82F6" />
          <Text style={[styles.locationText, darkMode && styles.locationTextDark]}>{gym.barangay}</Text>
        </View>
        <Text style={[styles.gymDescription, darkMode && styles.gymDescriptionDark]} numberOfLines={2}>
          {gym.description}
        </Text>
        
        {/* Amenities */}
        {gym.amenities && gym.amenities.length > 0 && (
          <View style={styles.amenitiesContainer}>
            {gym.amenities.slice(0, 3).map((amenity, index) => (
              <View key={index} style={styles.amenityTag}>
                <Text style={styles.amenityText}>{amenity}</Text>
              </View>
            ))}
            {gym.amenities.length > 3 && (
              <View style={styles.amenityTag}>
                <Text style={styles.amenityText}>+{gym.amenities.length - 3}</Text>
              </View>
            )}
          </View>
        )}
      </View>
    </TouchableOpacity>
  );

  const renderEmptyState = () => (
    <View style={styles.emptyContainer}>
      <View style={styles.emptyIconContainer}>
        <Icon name="favorite-border" size={80} color="#9CA3AF" />
      </View>
      <Text style={[styles.emptyTitle, darkMode && styles.emptyTitleDark]}>
        No Favorites Yet
      </Text>
      <Text style={[styles.emptyDescription, darkMode && styles.emptyDescriptionDark]}>
        Start exploring gyms and add them to your favorites by tapping the heart icon.
      </Text>
      <TouchableOpacity
        style={styles.exploreButton}
        onPress={() => (navigation as any).navigate('Explore')}
      >
        <Text style={styles.exploreButtonText}>Explore Gyms</Text>
        <Icon name="arrow-forward" size={20} color="white" />
      </TouchableOpacity>
    </View>
  );

  if (loading) {
    return (
      <SafeAreaView style={[styles.container, darkMode && styles.containerDark]}>
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <Icon name="arrow-back" size={24} color={darkMode ? '#F9FAFB' : '#1F2937'} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, darkMode && styles.headerTitleDark]}>
            My Favorites
          </Text>
          <View style={styles.headerRight} />
        </View>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#3B82F6" />
          <Text style={[styles.loadingText, darkMode && styles.loadingTextDark]}>
            Loading your favorites...
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, darkMode && styles.containerDark]}>
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <Icon name="arrow-back" size={24} color={darkMode ? '#F9FAFB' : '#1F2937'} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, darkMode && styles.headerTitleDark]}>
          My Favorites
        </Text>
        <TouchableOpacity
          style={styles.refreshButton}
          onPress={onRefresh}
          disabled={refreshing}
        >
          <Icon 
            name="refresh" 
            size={24} 
            color={darkMode ? '#F9FAFB' : '#1F2937'} 
          />
        </TouchableOpacity>
      </View>

      {favoriteGyms.length === 0 ? (
        renderEmptyState()
      ) : (
        <View style={styles.content}>
          <View style={styles.statsContainer}>
            <Text style={[styles.statsText, darkMode && styles.statsTextDark]}>
              {favoriteGyms.length} {favoriteGyms.length === 1 ? 'gym' : 'gyms'} saved
            </Text>
          </View>
          
          <FlatList
            data={favoriteGyms}
            renderItem={renderFavoriteGym}
            keyExtractor={(item) => item.id}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
            }
            contentContainerStyle={styles.listContainer}
          />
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  backButton: {
    padding: 8,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1F2937',
  },
  headerTitleDark: {
    color: '#F9FAFB',
  },
  headerRight: {
    width: 40,
  },
  refreshButton: {
    padding: 8,
  },
  content: {
    flex: 1,
  },
  statsContainer: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  statsText: {
    fontSize: 16,
    color: '#6B7280',
    fontWeight: '500',
  },
  statsTextDark: {
    color: '#9CA3AF',
  },
  listContainer: {
    padding: 20,
  },
  gymCard: {
    backgroundColor: 'white',
    borderRadius: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  gymCardDark: {
    backgroundColor: '#374151',
  },
  imageContainer: {
    height: 200,
    position: 'relative',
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
    bottom: 8,
    left: 8,
    backgroundColor: 'white',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  priceText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#1F2937',
  },
  priceLabel: {
    fontSize: 12,
    color: '#6B7280',
  },
  statusBadge: {
    position: 'absolute',
    top: 8,
    left: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
    color: 'white',
  },
  gymInfo: {
    padding: 16,
  },
  gymName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 8,
  },
  gymNameDark: {
    color: '#F9FAFB',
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
    gap: 8,
  },
  amenityTag: {
    backgroundColor: '#EBF4FF',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  amenityText: {
    fontSize: 12,
    color: '#3B82F6',
    fontWeight: '500',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  emptyIconContainer: {
    marginBottom: 24,
  },
  emptyTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 12,
    textAlign: 'center',
  },
  emptyTitleDark: {
    color: '#F9FAFB',
  },
  emptyDescription: {
    fontSize: 16,
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 32,
  },
  emptyDescriptionDark: {
    color: '#9CA3AF',
  },
  exploreButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#3B82F6',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
    gap: 8,
  },
  exploreButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: 'white',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 16,
    color: '#6B7280',
    marginTop: 16,
  },
  loadingTextDark: {
    color: '#9CA3AF',
  },
});

export default FavoritesScreen;