import React, { useRef, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
} from 'react-native';
import MapView, { Marker, PROVIDER_GOOGLE } from 'react-native-maps';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { Gym } from '../types';

interface CustomMapViewProps {
  gyms: Gym[];
  userLocation?: { latitude: number; longitude: number } | null;
  onGymSelect?: (gym: Gym) => void;
  selectedGym?: Gym | null;
  darkMode?: boolean;
}

const CustomMapView: React.FC<CustomMapViewProps> = ({
  gyms,
  userLocation,
  onGymSelect,
  selectedGym,
  darkMode = false,
}) => {
  const mapRef = useRef<MapView>(null);
  const [mapReady, setMapReady] = useState(false);

  const formatCurrency = (amount?: number | null) => {
    const numericAmount = typeof amount === 'number' && !Number.isNaN(amount) ? amount : 0;
    return new Intl.NumberFormat('en-PH', {
      style: 'currency',
      currency: 'PHP',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(numericAmount);
  };

  // Get map region based on gyms and user location
  const getMapRegion = () => {
    if (gyms.length === 0) {
      return {
        latitude: userLocation?.latitude || 11.0067,
        longitude: userLocation?.longitude || 124.6075,
        latitudeDelta: 0.01,
        longitudeDelta: 0.01,
      };
    }

    const validGyms = gyms.filter(gym => 
      gym.latitude && gym.longitude && 
      gym.latitude !== 0 && gym.longitude !== 0 &&
      gym.isVisible !== false
    );

    if (validGyms.length === 0) {
      return {
        latitude: userLocation?.latitude || 11.0067,
        longitude: userLocation?.longitude || 124.6075,
        latitudeDelta: 0.01,
        longitudeDelta: 0.01,
      };
    }

    const latitudes = validGyms.map(gym => gym.latitude);
    const longitudes = validGyms.map(gym => gym.longitude);

    const minLat = Math.min(...latitudes);
    const maxLat = Math.max(...latitudes);
    const minLng = Math.min(...longitudes);
    const maxLng = Math.max(...longitudes);

    const centerLat = (minLat + maxLat) / 2;
    const centerLng = (minLng + maxLng) / 2;
    const deltaLat = Math.max(maxLat - minLat, 0.01) * 1.5;
    const deltaLng = Math.max(maxLng - minLng, 0.01) * 1.5;

    return {
      latitude: centerLat,
      longitude: centerLng,
      latitudeDelta: deltaLat,
      longitudeDelta: deltaLng,
    };
  };

  // Fit all markers in view
  const fitAllMarkers = () => {
    if (!mapRef.current || !mapReady) return;
    
    const validGyms = gyms.filter(gym => 
      gym.latitude && gym.longitude && 
      gym.latitude !== 0 && gym.longitude !== 0 &&
      gym.isVisible !== false
    );
    
    if (validGyms.length === 0) return;

    const coordinates = validGyms.map(gym => ({
      latitude: gym.latitude,
      longitude: gym.longitude,
    }));

    mapRef.current.fitToCoordinates(coordinates, {
      edgePadding: { top: 50, right: 50, bottom: 50, left: 50 },
      animated: true,
    });
  };

  // Recenter on user location
  const recenterOnUser = () => {
    if (!mapRef.current || !userLocation) return;
    
    mapRef.current.animateToRegion({
      latitude: userLocation.latitude,
      longitude: userLocation.longitude,
      latitudeDelta: 0.01,
      longitudeDelta: 0.01,
    }, 1000);
  };

  // Get gym availability status
  const getGymAvailabilityStatus = (gym: Gym) => {
    if (!gym.isVisible) {
      return { status: 'maintenance', isAvailable: false };
    }
    
    if (gym.status === 'unavailable') {
      return { status: 'unavailable', isAvailable: false };
    }
    
    if (gym.status === 'maintenance') {
      return { status: 'maintenance', isAvailable: false };
    }
    
    if (gym.status === 'available') {
      return { status: 'available', isAvailable: true };
    }
    
    return { status: 'available', isAvailable: true };
  };

  // Get marker color based on gym status
  const getMarkerColor = (gym: Gym) => {
    const availability = getGymAvailabilityStatus(gym);
    
    switch (availability.status) {
      case 'available':
        return '#10B981'; // Green
      case 'closed':
        return '#EF4444'; // Red
      case 'maintenance':
        return '#6B7280'; // Gray
      case 'unavailable':
        return '#F59E0B'; // Orange
      default:
        return '#3B82F6'; // Blue
    }
  };

  // Custom marker component
  const CustomGymMarker = ({ gym }: { gym: Gym }) => {
    const markerColor = getMarkerColor(gym);
    const isSelected = selectedGym?.id === gym.id;
    
    return (
      <View style={styles.customMarker}>
        <View style={[
          styles.markerContainer,
          { backgroundColor: markerColor },
          isSelected && styles.markerSelected
        ]}>
          <Icon 
            name="fitness-center" 
            size={20} 
            color="white" 
          />
        </View>
        <View style={[
          styles.markerTail,
          { borderTopColor: markerColor }
        ]} />
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <MapView
        ref={mapRef}
        style={styles.map}
        provider={PROVIDER_GOOGLE}
        initialRegion={getMapRegion()}
        showsUserLocation={true}
        showsMyLocationButton={false}
        showsCompass={true}
        showsScale={true}
        onMapReady={() => {
          console.log('🗺️ CustomMapView: Map is ready');
          setMapReady(true);
        }}
      >
        {/* User location marker */}
        {userLocation && (
          <Marker
            coordinate={userLocation}
            title="Your Location"
            description="You are here"
            pinColor="blue"
          />
        )}
        
        {/* Custom gym markers */}
        {gyms
          .filter(gym => gym.isVisible !== false)
          .map((gym) => {
            // Use fallback coordinates if invalid
            let lat = gym.latitude;
            let lng = gym.longitude;
            
            if (!lat || !lng || lat === 0 || lng === 0 || isNaN(lat) || isNaN(lng)) {
              const baseLat = userLocation?.latitude || 11.0067;
              const baseLng = userLocation?.longitude || 124.6075;
              lat = baseLat + (Math.random() - 0.5) * 0.01;
              lng = baseLng + (Math.random() - 0.5) * 0.01;
            }
            
            return (
              <Marker
                key={gym.id}
                coordinate={{ latitude: lat, longitude: lng }}
                title={gym.name}
                description={`${gym.barangay} - ${formatCurrency(gym.pricePerHour)}/hour`}
                onPress={() => onGymSelect?.(gym)}
              >
                <CustomGymMarker gym={gym} />
              </Marker>
            );
          })}
      </MapView>
      
      {/* Map controls */}
      <View style={styles.mapControls}>
        <TouchableOpacity
          style={styles.controlButton}
          onPress={recenterOnUser}
        >
          <Icon name="my-location" size={20} color="white" />
        </TouchableOpacity>
        
        <TouchableOpacity
          style={[styles.controlButton, { marginTop: 8 }]}
          onPress={fitAllMarkers}
        >
          <Icon name="zoom-out-map" size={20} color="white" />
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    position: 'relative',
  },
  map: {
    flex: 1,
  },
  mapControls: {
    position: 'absolute',
    top: 20,
    right: 20,
    zIndex: 1000,
  },
  controlButton: {
    backgroundColor: '#3B82F6',
    width: 50,
    height: 50,
    borderRadius: 25,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
  },
  // Custom marker styles
  customMarker: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  markerContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 5,
    borderWidth: 3,
    borderColor: 'white',
  },
  markerSelected: {
    borderColor: '#3B82F6',
    borderWidth: 4,
    transform: [{ scale: 1.2 }],
  },
  markerTail: {
    width: 0,
    height: 0,
    backgroundColor: 'transparent',
    borderStyle: 'solid',
    borderLeftWidth: 8,
    borderRightWidth: 8,
    borderTopWidth: 12,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    marginTop: -2,
  },
});

export default CustomMapView;
