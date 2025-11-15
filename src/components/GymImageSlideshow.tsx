import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { GymImage } from '../types';

interface GymImageSlideshowProps {
  images: GymImage[];
  isVisible: boolean;
  style?: any;
  height?: number;
  autoPlay?: boolean;
  autoPlayInterval?: number;
}

const GymImageSlideshow: React.FC<GymImageSlideshowProps> = ({
  images,
  isVisible,
  style,
  height = 200,
  autoPlay = true,
  autoPlayInterval = 7000,
}) => {
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const fadeAnim = useRef(new Animated.Value(1)).current;
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Auto-play slideshow
  useEffect(() => {
    if (autoPlay && images.length > 1) {
      intervalRef.current = setInterval(() => {
        setCurrentImageIndex((prevIndex) => {
          const nextIndex = (prevIndex + 1) % images.length;
          return nextIndex;
        });
      }, autoPlayInterval);
    } else {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    }

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [autoPlay, images.length, autoPlayInterval]);

  // Reset to first image when images change
  useEffect(() => {
    setCurrentImageIndex(0);
  }, [images]);

  // Add fade transition when image changes
  useEffect(() => {
    if (images.length > 1) {
      // Fade out, change image, fade in
      Animated.sequence([
        Animated.timing(fadeAnim, {
          toValue: 0.3,
          duration: 200,
          useNativeDriver: true,
        }),
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [currentImageIndex]);

  const handleImageLoad = () => {
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 300,
      useNativeDriver: true,
    }).start();
  };

  const handleImageError = () => {
    // Handle error silently
  };


  if (!images || images.length === 0) {
    return (
      <View style={[styles.container, { height }, style]}>
        <View style={styles.placeholderContainer}>
          <Icon name="fitness-center" size={48} color="#9CA3AF" />
          <Text style={styles.placeholderText}>Gymnasium Image</Text>
        </View>
      </View>
    );
  }

  const currentImage = images[currentImageIndex];

  return (
    <View style={[styles.container, { height }, style]}>
      {/* Main Image Container */}
      <View style={styles.imageContainer}>
        <Animated.Image
          source={{ uri: currentImage.url }}
          style={[
            styles.image,
            {
              opacity: fadeAnim,
              transform: [{ scale: isVisible ? 1 : 0.95 }],
            },
          ]}
          onLoad={handleImageLoad}
          onError={handleImageError}
          resizeMode="cover"
        />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'relative',
    backgroundColor: '#F3F4F6',
    overflow: 'hidden',
  },
  imageContainer: {
    flex: 1,
    width: '100%',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  placeholderContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F3F4F6',
  },
  placeholderText: {
    marginTop: 8,
    fontSize: 16,
    color: '#9CA3AF',
    fontWeight: '500',
  },
});

export default GymImageSlideshow;
