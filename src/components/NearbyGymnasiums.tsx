import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  Alert,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation } from '@react-navigation/native';
import { Gym } from '../types';
import { firebaseService } from '../services/FirebaseService';
import { getUserLocation, calculateDistance, formatDistance, Location } from '../utils/locationUtils';
import GymImageSlideshow from './GymImageSlideshow';

interface NearbyGymnasium extends Gym {
  distance: number;
}

interface NearbyGymnasiumsProps {
  darkMode?: boolean;
  maxDistance?: number; // Maximum distance in kilometers
  limit?: number; // Maximum number of gyms to show
}

const NearbyGymnasiums: React.FC<NearbyGymnasiumsProps> = ({
  darkMode = false,
  maxDistance = 50, // Default 50km radius
  limit = 5, // Default show 5 nearby gyms
}) => {
  const navigation = useNavigation();
  const [nearbyGyms, setNearbyGyms] = useState<NearbyGymnasium[]>([]);
  const [loading, setLoading] = useState(true);
  const [locationLoading, setLocationLoading] = useState(true);
  const [userLocation, setUserLocation] = useState<Location | null>(null);

  useEffect(() => {
    loadNearbyGymnasiums();
  }, []);

  const loadNearbyGymnasiums = async () => {
    try {
      setLoading(true);
      setLocationLoading(true);

      // Get user location
      const location = await getUserLocation();
      setUserLocation(location);
      setLocationLoading(false);

      if (!location) {
        setLoading(false);
        return;
      }

      // Get all gyms
      const allGyms = await firebaseService.getGyms();
      
      // Calculate distances and filter nearby gyms
      const gymsWithDistance: NearbyGymnasium[] = allGyms
        .filter((gym: Gym) => gym.latitude && gym.longitude && gym.isVisible !== false)
        .map((gym: Gym) => ({
          ...gym,
          distance: calculateDistance(
            location.latitude,
            location.longitude,
            gym.latitude,
            gym.longitude
          ),
        }))
        .filter((gym: NearbyGymnasium) => gym.distance <= maxDistance)
        .sort((a: NearbyGymnasium, b: NearbyGymnasium) => a.distance - b.distance)
        .slice(0, limit);

      setNearbyGyms(gymsWithDistance);
    } catch (error) {
      console.error('Error loading nearby gymnasiums:', error);
      Alert.alert(
        'Error',
        'Failed to load nearby gymnasiums. Please try again.',
        [{ text: 'OK' }]
      );
    } finally {
      setLoading(false);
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

  const renderGymCard = ({ item }: { item: NearbyGymnasium }) => (
    <TouchableOpacity
      style={[styles.gymCard, darkMode && styles.darkGymCard]}
      onPress={() => (navigation as any).navigate('GymDetails', { gymId: item.id })}
    >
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
          source={{
            uri: item.imageUrl || 'https://via.placeholder.com/200x150?text=Gym',
          }}
          style={styles.gymImage}
        />
      )}
      <View style={styles.gymInfo}>
        <Text style={[styles.gymName, darkMode && styles.darkGymName]} numberOfLines={1}>
          {item.name}
        </Text>
        <View style={styles.locationRow}>
          <Icon name="location-on" size={14} color="#6B7280" />
          <Text style={[styles.gymLocation, darkMode && styles.darkGymLocation]} numberOfLines={1}>
            {item.barangay}
          </Text>
        </View>
        <View style={styles.distanceRow}>
          <Icon name="my-location" size={14} color="#3B82F6" />
          <Text style={[styles.distanceText, darkMode && styles.darkDistanceText]}>
            {formatDistance(item.distance)} away
          </Text>
        </View>
        <Text style={[styles.gymPrice, darkMode && styles.darkGymPrice]}>
          {formatPrice(item.pricePerHour)}/hour
        </Text>
      </View>
    </TouchableOpacity>
  );

  const renderEmptyState = () => (
    <View style={[styles.emptyState, darkMode && styles.darkEmptyState]}>
      <Icon name="location-off" size={48} color="#9CA3AF" />
      <Text style={[styles.emptyText, darkMode && styles.darkEmptyText]}>
        {locationLoading
          ? 'Getting your location...'
          : !userLocation
          ? 'Location access required to show nearby gymnasiums'
          : 'No gymnasiums found within 50km'}
      </Text>
      {!userLocation && !locationLoading && (
        <TouchableOpacity style={styles.retryButton} onPress={loadNearbyGymnasiums}>
          <Text style={styles.retryButtonText}>Try Again</Text>
        </TouchableOpacity>
      )}
    </View>
  );

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#3B82F6" />
        <Text style={[styles.loadingText, darkMode && styles.darkLoadingText]}>
          Finding nearby gymnasiums...
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <Icon name="near-me" size={20} color="#3B82F6" />
          <Text style={[styles.sectionTitle, darkMode && styles.darkSectionTitle]}>
            Nearby Gymnasiums
          </Text>
        </View>
        {nearbyGyms.length > 0 && (
          <Text style={[styles.subtitle, darkMode && styles.darkSubtitle]}>
            Within {maxDistance}km of your location
          </Text>
        )}
      </View>

      {nearbyGyms.length === 0 ? (
        renderEmptyState()
      ) : (
        <FlatList
          horizontal
          showsHorizontalScrollIndicator={false}
          data={nearbyGyms}
          keyExtractor={(item) => item.id}
          renderItem={renderGymCard}
          contentContainerStyle={styles.listContainer}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: 20,
  },
  header: {
    paddingHorizontal: 20,
    marginBottom: 16,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1F2937',
    marginLeft: 8,
  },
  darkSectionTitle: {
    color: '#F9FAFB',
  },
  subtitle: {
    fontSize: 14,
    color: '#6B7280',
    marginLeft: 28,
  },
  darkSubtitle: {
    color: '#9CA3AF',
  },
  listContainer: {
    paddingHorizontal: 20,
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
  gymImage: {
    width: '100%',
    height: 120,
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
  },
  gymInfo: {
    padding: 12,
  },
  gymName: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 6,
  },
  darkGymName: {
    color: '#F9FAFB',
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  gymLocation: {
    fontSize: 12,
    color: '#6B7280',
    marginLeft: 4,
    flex: 1,
  },
  darkGymLocation: {
    color: '#9CA3AF',
  },
  distanceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  distanceText: {
    fontSize: 12,
    color: '#3B82F6',
    fontWeight: '600',
    marginLeft: 4,
  },
  darkDistanceText: {
    color: '#60A5FA',
  },
  gymPrice: {
    fontSize: 14,
    fontWeight: '600',
    color: '#10B981',
  },
  darkGymPrice: {
    color: '#34D399',
  },
  loadingContainer: {
    padding: 40,
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 16,
    color: '#6B7280',
    marginTop: 12,
  },
  darkLoadingText: {
    color: '#9CA3AF',
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 40,
    paddingHorizontal: 20,
  },
  darkEmptyState: {
    backgroundColor: '#374151',
  },
  emptyText: {
    fontSize: 16,
    color: '#6B7280',
    textAlign: 'center',
    marginTop: 12,
  },
  darkEmptyText: {
    color: '#9CA3AF',
  },
  retryButton: {
    marginTop: 16,
    backgroundColor: '#3B82F6',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  retryButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
});

export default NearbyGymnasiums;
