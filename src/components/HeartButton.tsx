import React, { useState, useEffect } from 'react';
import {
  TouchableOpacity,
  View,
  Text,
  StyleSheet,
  Animated,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';

interface HeartButtonProps {
  isFavorited: boolean;
  onToggle: () => Promise<void>;
  disabled?: boolean;
  size?: 'sm' | 'md' | 'lg';
  style?: any;
  showText?: boolean;
  onInstantToggle?: () => void; // Callback for instant visual update
}

const HeartButton: React.FC<HeartButtonProps> = ({
  isFavorited,
  onToggle,
  disabled = false,
  size = 'md',
  style,
  showText = false,
  onInstantToggle
}) => {
  const [scaleValue] = useState(new Animated.Value(1));
  const [colorValue] = useState(new Animated.Value(isFavorited ? 1 : 0));
  const [localFavorited, setLocalFavorited] = useState(isFavorited);

  // Sync local state with prop changes
  useEffect(() => {
    setLocalFavorited(isFavorited);
  }, [isFavorited]);


  const handlePress = async () => {
    if (disabled) return;
    
    // INSTANT visual toggle - no waiting!
    const newFavoritedState = !localFavorited;
    setLocalFavorited(newFavoritedState);
    
    // Call instant toggle callback if provided
    if (onInstantToggle) {
      onInstantToggle();
    }
    
    // Instant visual feedback with animation
    Animated.parallel([
      Animated.sequence([
        Animated.timing(scaleValue, {
          toValue: 0.9,
          duration: 100,
          useNativeDriver: true,
        }),
        Animated.timing(scaleValue, {
          toValue: 1.1,
          duration: 100,
          useNativeDriver: true,
        }),
        Animated.timing(scaleValue, {
          toValue: 1,
          duration: 100,
          useNativeDriver: true,
        }),
      ]),
      Animated.timing(colorValue, {
        toValue: newFavoritedState ? 1 : 0,
        duration: 200,
        useNativeDriver: false,
      }),
    ]).start();

    // Execute Firebase toggle in background (fire and forget)
    onToggle().catch(error => {
      console.error('Error toggling favorite:', error);
      // Revert local state if Firebase fails
      setLocalFavorited(!newFavoritedState);
    });
  };

  const getSizeStyles = () => {
    switch (size) {
      case 'sm':
        return {
          container: styles.smContainer,
          icon: styles.smIcon,
          text: styles.smText,
        };
      case 'lg':
        return {
          container: styles.lgContainer,
          icon: styles.lgIcon,
          text: styles.lgText,
        };
      default: // md
        return {
          container: styles.mdContainer,
          icon: styles.mdIcon,
          text: styles.mdText,
        };
    }
  };

  const sizeStyles = getSizeStyles();

  return (
    <Animated.View style={[{ transform: [{ scale: scaleValue }] }, style]}>
      <TouchableOpacity
        onPress={handlePress}
        disabled={disabled}
        style={[
          sizeStyles.container,
          localFavorited ? styles.favorited : styles.notFavorited,
          disabled && styles.disabled,
        ]}
        activeOpacity={0.7}
      >
        <Animated.View>
          <Icon 
            name={localFavorited ? 'favorite' : 'favorite-border'} 
            size={size === 'sm' ? 18 : size === 'lg' ? 24 : 20}
            color={localFavorited ? '#EF4444' : '#9CA3AF'}
          />
        </Animated.View>
        {showText && (
          <Text style={[sizeStyles.text, isFavorited ? styles.favoritedText : styles.notFavoritedText]}>
            {isFavorited ? 'Favorited' : 'Add to Favorites'}
          </Text>
        )}
      </TouchableOpacity>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  // Container styles
  smContainer: {
    width: 32,
    height: 32,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  mdContainer: {
    width: 36,
    height: 36,
    borderRadius: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  lgContainer: {
    width: 44,
    height: 44,
    borderRadius: 22,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },

  // Icon styles
  smIcon: {
    fontSize: 16,
  },
  mdIcon: {
    fontSize: 20,
  },
  lgIcon: {
    fontSize: 24,
  },

  // Text styles
  smText: {
    fontSize: 12,
    marginLeft: 4,
    fontWeight: '500',
  },
  mdText: {
    fontSize: 14,
    marginLeft: 6,
    fontWeight: '500',
  },
  lgText: {
    fontSize: 16,
    marginLeft: 8,
    fontWeight: '600',
  },

  // State styles
  favorited: {
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.3)',
  },
  notFavorited: {
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    borderWidth: 1,
    borderColor: 'rgba(156, 163, 175, 0.3)',
  },
  disabled: {
    opacity: 0.5,
  },

  // Text color styles
  favoritedText: {
    color: '#EF4444', // red-500
  },
  notFavoritedText: {
    color: '#6B7280', // gray-500
  },
});

export default HeartButton;

