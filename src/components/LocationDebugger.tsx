import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ScrollView,
} from 'react-native';
import {
  getUserLocation,
  checkLocationPermission,
  checkLocationServicesEnabled,
  debugLocationSettings,
} from '../utils/locationUtils';

interface LocationDebuggerProps {
  onLocationObtained?: (location: { latitude: number; longitude: number }) => void;
}

export const LocationDebugger: React.FC<LocationDebuggerProps> = ({
  onLocationObtained,
}) => {
  const [debugInfo, setDebugInfo] = useState<string>('');
  const [isLoading, setIsLoading] = useState(false);

  const addDebugInfo = (info: string) => {
    setDebugInfo(prev => prev + `\n${new Date().toLocaleTimeString()}: ${info}`);
  };

  const clearDebugInfo = () => {
    setDebugInfo('');
  };

  const testLocationPermission = async () => {
    setIsLoading(true);
    addDebugInfo('Testing location permission...');
    
    try {
      const hasPermission = await checkLocationPermission();
      addDebugInfo(`Location permission: ${hasPermission ? 'GRANTED' : 'DENIED'}`);
    } catch (error) {
      addDebugInfo(`Permission check error: ${error}`);
    }
    
    setIsLoading(false);
  };

  const testLocationServices = async () => {
    setIsLoading(true);
    addDebugInfo('Testing location services...');
    
    try {
      const servicesEnabled = await checkLocationServicesEnabled();
      addDebugInfo(`Location services: ${servicesEnabled ? 'ENABLED' : 'DISABLED'}`);
    } catch (error) {
      addDebugInfo(`Services check error: ${error}`);
    }
    
    setIsLoading(false);
  };

  const testGetLocation = async () => {
    setIsLoading(true);
    addDebugInfo('Testing location acquisition...');
    
    try {
      const location = await getUserLocation();
      if (location) {
        addDebugInfo(`Location obtained: ${location.latitude}, ${location.longitude}`);
        onLocationObtained?.(location);
      } else {
        addDebugInfo('Location acquisition failed');
      }
    } catch (error) {
      addDebugInfo(`Location error: ${error}`);
    }
    
    setIsLoading(false);
  };

  const runFullDebug = async () => {
    setIsLoading(true);
    clearDebugInfo();
    addDebugInfo('Running full location debug...');
    
    try {
      await debugLocationSettings();
      addDebugInfo('Full debug completed - check console for details');
    } catch (error) {
      addDebugInfo(`Debug error: ${error}`);
    }
    
    setIsLoading(false);
  };

  const showLocationSettings = () => {
    Alert.alert(
      'Location Settings',
      'To fix location issues:\n\n1. Enable Location Services\n2. Enable GPS\n3. Grant app permission\n4. Set to High Accuracy mode\n5. Disable battery optimization',
      [
        { text: 'OK' },
        { text: 'Open Settings', onPress: () => {
          // This would open device settings
          addDebugInfo('Opening device settings...');
        }}
      ]
    );
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Location Debugger</Text>
      
      <ScrollView style={styles.buttonContainer}>
        <TouchableOpacity
          style={[styles.button, isLoading && styles.buttonDisabled]}
          onPress={testLocationPermission}
          disabled={isLoading}
        >
          <Text style={styles.buttonText}>Test Permission</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.button, isLoading && styles.buttonDisabled]}
          onPress={testLocationServices}
          disabled={isLoading}
        >
          <Text style={styles.buttonText}>Test Services</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.button, isLoading && styles.buttonDisabled]}
          onPress={testGetLocation}
          disabled={isLoading}
        >
          <Text style={styles.buttonText}>Get Location</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.button, isLoading && styles.buttonDisabled]}
          onPress={runFullDebug}
          disabled={isLoading}
        >
          <Text style={styles.buttonText}>Full Debug</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.button, styles.settingsButton]}
          onPress={showLocationSettings}
        >
          <Text style={styles.buttonText}>Location Settings Help</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.button, styles.clearButton]}
          onPress={clearDebugInfo}
        >
          <Text style={styles.buttonText}>Clear Log</Text>
        </TouchableOpacity>
      </ScrollView>

      <View style={styles.debugContainer}>
        <Text style={styles.debugTitle}>Debug Log:</Text>
        <ScrollView style={styles.debugLog}>
          <Text style={styles.debugText}>
            {debugInfo || 'No debug information yet. Tap a test button above.'}
          </Text>
        </ScrollView>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 16,
    backgroundColor: '#f5f5f5',
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 20,
    color: '#333',
  },
  buttonContainer: {
    maxHeight: 200,
    marginBottom: 20,
  },
  button: {
    backgroundColor: '#007AFF',
    padding: 12,
    borderRadius: 8,
    marginBottom: 8,
    alignItems: 'center',
  },
  buttonDisabled: {
    backgroundColor: '#ccc',
  },
  settingsButton: {
    backgroundColor: '#FF9500',
  },
  clearButton: {
    backgroundColor: '#FF3B30',
  },
  buttonText: {
    color: 'white',
    fontWeight: 'bold',
    fontSize: 16,
  },
  debugContainer: {
    flex: 1,
    backgroundColor: '#000',
    borderRadius: 8,
    padding: 12,
  },
  debugTitle: {
    color: '#0F0',
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  debugLog: {
    flex: 1,
  },
  debugText: {
    color: '#0F0',
    fontSize: 12,
    fontFamily: 'monospace',
    lineHeight: 16,
  },
});

export default LocationDebugger;
