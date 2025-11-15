import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Animated } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useColorScheme } from 'react-native';

const CancellationReviewedScreen: React.FC<any> = ({ navigation }) => {
  const darkMode = useColorScheme() === 'dark';
  const rotation = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const spin = Animated.loop(
      Animated.timing(rotation, {
        toValue: 1,
        duration: 1600,
        useNativeDriver: true,
      })
    );
    spin.start();
    return () => spin.stop();
  }, [rotation]);

  const rotateInterpolate = rotation.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg']
  });

  const goToMyBookings = () => {
    try {
      navigation.navigate('Main', { screen: 'Bookings' });
    } catch {
      navigation.navigate('Bookings');
    }
  };

  return (
    <View style={[styles.container, darkMode && styles.darkContainer]}>
      <View style={[styles.card, darkMode && styles.darkCard]}>
        <Animated.View style={{ transform: [{ rotate: rotateInterpolate }] }}>
          <Icon name="hourglass-empty" size={72} color={darkMode ? '#FBBF24' : '#F59E0B'} />
        </Animated.View>
        <Text style={[styles.title, darkMode && styles.darkTitle]}>Cancellation Request Reviewed</Text>
        <Text style={[styles.subtitle, darkMode && styles.darkSubtitle]}>
          Your cancellation request has been reviewed by the staff.
        </Text>
        <TouchableOpacity style={styles.button} onPress={goToMyBookings}>
          <Icon name="event" size={20} color="#FFFFFF" />
          <Text style={styles.buttonText}>Back to My Bookings</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  darkContainer: {
    backgroundColor: '#111827',
  },
  card: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingVertical: 32,
    paddingHorizontal: 24,
    alignItems: 'center',
    gap: 16,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 12,
    elevation: 4,
  },
  darkCard: {
    backgroundColor: '#1F2937',
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: '#111827',
    textAlign: 'center',
  },
  darkTitle: {
    color: '#F9FAFB',
  },
  subtitle: {
    fontSize: 14,
    color: '#6B7280',
    textAlign: 'center',
    marginTop: 4,
    marginBottom: 8,
  },
  darkSubtitle: {
    color: '#9CA3AF',
  },
  button: {
    marginTop: 8,
    backgroundColor: '#3B82F6',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
});

export default CancellationReviewedScreen;


