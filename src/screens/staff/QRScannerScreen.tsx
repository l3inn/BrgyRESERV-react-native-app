import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Modal,
  Dimensions,
  ScrollView,
  Platform,
} from 'react-native';
import { Camera, useCameraDevices, useCodeScanner } from 'react-native-vision-camera';
import { check, request, PERMISSIONS, RESULTS, openSettings } from 'react-native-permissions';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation } from '@react-navigation/native';
import { useAuth } from '../../context/AuthContext';
import { useApp } from '../../context/AppContext';
import { firebaseService } from '../../services/FirebaseService';
import { BookingData } from '../../services/FirebaseService';
import { User } from '../../types';
import { jsonToQrData, validateQRCodeData, isQRCodeExpired } from '../../utils/qrCodeGenerator';
import ScanSoundService from '../../utils/scanSoundService';

const { width, height } = Dimensions.get('window');

interface QRData {
  bookingId: string;
  userId: string;
  gymId: string;
  date: string;
  timestamp: number;
}

const QRScannerScreen: React.FC = () => {
  const navigation = useNavigation();
  const { currentUser } = useAuth();
  const { darkMode } = useApp();
  
  const [hasPermission, setHasPermission] = useState<boolean | null>(null);
  const [scanned, setScanned] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [scannedBooking, setScannedBooking] = useState<BookingData | null>(null);
  const [scannedUser, setScannedUser] = useState<User | null>(null);
  const [showResultModal, setShowResultModal] = useState(false);
  const [scanResult, setScanResult] = useState<'valid' | 'invalid' | 'expired' | 'not_found'>('invalid');
  const [scanError, setScanError] = useState<string>('');
  // Sound will be implemented using react-native-sound (requires installation)

  const devices = useCameraDevices();
  const device = devices.find(d => d.position === 'back');

  const formatCurrency = (amount?: number | null) => {
    const numericAmount = typeof amount === 'number' && !Number.isNaN(amount) ? amount : 0;
    return new Intl.NumberFormat('en-PH', {
      style: 'currency',
      currency: 'PHP',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(numericAmount);
  };

  useEffect(() => {
    checkCameraPermission();
  }, []);

  const checkCameraPermission = async () => {
    try {
      // Use react-native-permissions for better error handling
      const permission = Platform.OS === 'ios' 
        ? PERMISSIONS.IOS.CAMERA 
        : PERMISSIONS.ANDROID.CAMERA;
      
      const result = await check(permission);
      
      if (result === RESULTS.GRANTED) {
        // Also request permission through vision-camera to ensure it's set up correctly
        const visionCameraPermission = await Camera.requestCameraPermission();
        setHasPermission(visionCameraPermission === 'granted');
      } else if (result === RESULTS.BLOCKED) {
        setHasPermission(false);
        Alert.alert(
          'Camera Permission Blocked',
          'Camera access has been blocked. Please enable it in your device settings.',
          [
            { text: 'Cancel', style: 'cancel' },
            { 
              text: 'Open Settings', 
              onPress: () => {
                openSettings().catch(() => {
                  Alert.alert('Error', 'Failed to open settings');
                });
              }
            }
          ]
        );
      } else {
        // Request permission
        const requestResult = await request(permission);
        if (requestResult === RESULTS.GRANTED) {
          const visionCameraPermission = await Camera.requestCameraPermission();
          setHasPermission(visionCameraPermission === 'granted');
        } else {
          setHasPermission(false);
          Alert.alert(
            'Camera Permission Required',
            'This app needs camera access to scan QR codes. Please grant camera permission.',
            [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Try Again', onPress: () => checkCameraPermission() }
            ]
          );
        }
      }
    } catch (error: any) {
      console.error('Camera permission error:', error);
      setHasPermission(false);
      
      // Handle camera-is-restricted error specifically
      const errorMessage = error?.message || String(error);
      if (errorMessage.includes('camera-is-restricted') || errorMessage.includes('restricted')) {
        Alert.alert(
          'Camera Restricted',
          'Camera functionality is restricted by your device or device policy. Please check your device settings or contact your administrator.',
          [
            { text: 'OK', style: 'default' },
            { 
              text: 'Open Settings', 
              onPress: () => {
                openSettings().catch(() => {
                  Alert.alert('Error', 'Failed to open settings');
                });
              }
            }
          ]
        );
      } else {
        Alert.alert(
          'Camera Error',
          'Failed to access camera. Please check your device settings and try again.',
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Try Again', onPress: () => checkCameraPermission() },
            { 
              text: 'Open Settings', 
              onPress: () => {
                openSettings().catch(() => {
                  Alert.alert('Error', 'Failed to open settings');
                });
              }
            }
          ]
        );
      }
    }
  };

  const processQRCode = async (qrData: string) => {
    if (scanned) return;
    
    setScanned(true);
    setIsLoading(true);
    setScanError('');

    try {
      console.log('QR Code scanned:', qrData);
      
      // Parse and validate QR code data
      const parsedQrData = jsonToQrData(qrData);
      
      if (!parsedQrData || !validateQRCodeData(parsedQrData)) {
        throw new Error('Invalid QR code format');
      }

      // Check if QR code is expired (older than 24 hours)
      if (isQRCodeExpired(parsedQrData)) {
        setScanResult('expired');
        setScanError('QR code has expired (older than 24 hours)');
        setShowResultModal(true);
        return;
      }

      // Get booking details from Firebase
      const booking = await firebaseService.getBookingById(parsedQrData.bookingId);
      
      if (!booking) {
        setScanResult('not_found');
        setScanError('Booking not found in database');
        setShowResultModal(true);
        return;
      }

      // Get user details from Firebase
      const user = await firebaseService.getUserById(parsedQrData.userId);
      
      if (!user) {
        setScanResult('not_found');
        setScanError('User not found in database');
        setShowResultModal(true);
        return;
      }

      // Check if booking is for today
      const today = new Date().toISOString().split('T')[0];
      const bookingDate = booking.date || booking.startDate;
      
      if (bookingDate !== today) {
        setScanResult('expired');
        setScannedBooking(booking);
        setScannedUser(user);
        setScanError(`Booking is for ${bookingDate}, not today (${today})`);
        setShowResultModal(true);
        return;
      }

      // Check if booking is confirmed/approved/in_session (ongoing bookings)
      if (booking.status !== 'confirmed' && booking.status !== 'approved' && booking.status !== 'in_session') {
        setScanResult('invalid');
        setScannedBooking(booking);
        setScannedUser(user);
        setScanError(`Booking status is ${booking.status}. Only confirmed, approved, or in-session bookings can be verified.`);
        setShowResultModal(true);
        return;
      }

      // Check if staff has permission for this gym
      if (currentUser?.role === 'barangay_staff' && currentUser.assignedGyms) {
        const hasPermission = currentUser.assignedGyms.includes(booking.gymId);
        if (!hasPermission) {
          setScanResult('invalid');
          setScannedBooking(booking);
          setScannedUser(user);
          setScanError('You do not have permission to verify bookings for this gym');
          setShowResultModal(true);
          return;
        }
      }

      // All validations passed - update booking status to 'in_session' if it's confirmed/approved
      // Status will automatically change to 'completed' when end time is reached
      if (booking.status === 'confirmed' || booking.status === 'approved') {
        try {
          console.log(`📝 Updating booking ${booking.id} status from ${booking.status} to in_session`);
          await firebaseService.updateBooking(booking.id, { 
            status: 'in_session',
            checkInAt: new Date().toISOString(),
            checkInMethod: 'qr'
          });
          
          // Update the local booking state to reflect the new status
          booking.status = 'in_session';
          console.log('✅ Booking status updated to in_session successfully');
        } catch (updateError) {
          console.error('❌ Error updating booking status:', updateError);
          // Continue to show success even if update fails - the scan is still valid
          // But log the error for debugging
        }
      } else if (booking.status === 'in_session') {
        console.log(`ℹ️ Booking ${booking.id} is already in session - showing as valid without updating`);
      }

      // Valid booking - navigate to details screen instead of showing modal
      // Play barcode scanner beep sound first
      playScanSound();
      
      // Navigate to scanned booking details screen
      (navigation as any).navigate('ScannedBookingDetails', {
        booking: booking,
        user: user,
        scannedBy: currentUser?.firstName && currentUser?.lastName 
          ? `${currentUser.firstName} ${currentUser.lastName}`
          : currentUser?.email || 'Staff Member'
      });
      
      // Reset scanner state after navigation
      setTimeout(() => {
        setScanned(false);
        setScannedBooking(null);
        setScannedUser(null);
      }, 100);

    } catch (error) {
      console.error('QR scan error:', error);
      setScanResult('invalid');
      setScanError(error instanceof Error ? error.message : 'Failed to process QR code');
      setShowResultModal(true);
    } finally {
      setIsLoading(false);
    }
  };

  const codeScanner = useCodeScanner({
    codeTypes: ['qr', 'ean-13'],
    onCodeScanned: (codes) => {
      if (codes.length > 0 && !scanned && codes[0].value) {
        processQRCode(codes[0].value);
      }
    },
  });

  const playScanSound = () => {
    // Play barcode scanner beep sound using ScanSoundService
    // This provides vibration immediately and optional audio if react-native-sound is installed
    const soundService = ScanSoundService.getInstance();
    soundService.playScanSound();
  };

  const resetScanner = () => {
    setScanned(false);
    setScannedBooking(null);
    setScannedUser(null);
    setShowResultModal(false);
    setScanResult('invalid');
    setScanError('');
  };

  const getResultIcon = () => {
    switch (scanResult) {
      case 'valid':
        return 'check-circle';
      case 'invalid':
        return 'cancel';
      case 'expired':
        return 'schedule';
      case 'not_found':
        return 'search-off';
      default:
        return 'help';
    }
  };

  const getResultColor = () => {
    switch (scanResult) {
      case 'valid':
        return '#10B981';
      case 'invalid':
        return '#EF4444';
      case 'expired':
        return '#F59E0B';
      case 'not_found':
        return '#6B7280';
      default:
        return '#6B7280';
    }
  };

  const getResultTitle = () => {
    switch (scanResult) {
      case 'valid':
        return 'Valid Booking';
      case 'invalid':
        return 'Invalid Booking';
      case 'expired':
        return 'Expired Booking';
      case 'not_found':
        return 'Booking Not Found';
      default:
        return 'Unknown Error';
    }
  };

  const getResultMessage = () => {
    switch (scanResult) {
      case 'valid':
        return 'This booking has been successfully verified and marked as completed. The user can proceed with their gym session.';
      case 'invalid':
        return 'This booking is not valid. Please check the booking status or contact the user.';
      case 'expired':
        return 'This booking is not for today. Please check the booking date.';
      case 'not_found':
        return 'No booking found with this QR code. Please verify the QR code is correct.';
      default:
        return 'An error occurred while processing the QR code.';
    }
  };


  return (
    <View style={styles.container}>
      <LinearGradient
        colors={darkMode ? ['#1F2937', '#111827'] : ['#F3F4F6', '#E5E7EB']}
        style={styles.header}
      >
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <Icon name="arrow-back" size={24} color={darkMode ? '#FFFFFF' : '#1F2937'} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: darkMode ? '#FFFFFF' : '#1F2937' }]}>
          QR Code Scanner
        </Text>
        <View style={styles.placeholder} />
      </LinearGradient>

      {hasPermission === null ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color="#3B82F6" />
          <Text style={styles.loadingText}>Requesting camera permission...</Text>
        </View>
      ) : hasPermission === false ? (
        <View style={styles.centerContainer}>
          <Icon name="camera-alt" size={64} color="#6B7280" />
          <Text style={styles.errorTitle}>Camera Permission Required</Text>
          <Text style={styles.errorMessage}>
            This app needs camera access to scan QR codes. Please enable camera permission in your device settings.
          </Text>
          <View style={styles.buttonContainer}>
            <TouchableOpacity style={styles.retryButton} onPress={checkCameraPermission}>
              <Text style={styles.retryButtonText}>Retry</Text>
            </TouchableOpacity>
            <TouchableOpacity 
              style={[styles.retryButton, styles.settingsButton]} 
              onPress={() => {
                openSettings().catch(() => {
                  Alert.alert('Error', 'Failed to open settings');
                });
              }}
            >
              <Text style={styles.retryButtonText}>Open Settings</Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : !device ? (
        <View style={styles.centerContainer}>
          <Icon name="camera-alt" size={64} color="#6B7280" />
          <Text style={styles.errorTitle}>Camera Not Available</Text>
          <Text style={styles.errorMessage}>
            No camera device found. Please check your device.
          </Text>
        </View>
      ) : (
        <View style={styles.scannerContainer}>
          <View style={styles.topContent}>
            <Text style={[styles.instructionText, { color: darkMode ? '#D1D5DB' : '#6B7280' }]}>
              Position the QR code within the frame to scan
            </Text>
          </View>
          
          <View style={styles.cameraWrapper}>
            <Camera
              style={styles.camera}
              device={device}
              isActive={!scanned && hasPermission}
              codeScanner={codeScanner}
              onError={(error) => {
                console.error('Camera error:', error);
                const errorMessage = error?.message || String(error) || 'Camera error';
                if (errorMessage.includes('camera-is-restricted') || 
                    errorMessage.includes('restricted') ||
                    error?.code?.includes('restricted')) {
                  setHasPermission(false);
                  Alert.alert(
                    'Camera Restricted',
                    'Camera functionality is restricted by your device or device policy. Please check your device settings or contact your administrator.',
                    [
                      { text: 'OK', style: 'default' },
                      { 
                        text: 'Open Settings', 
                        onPress: () => {
                          openSettings().catch(() => {
                            Alert.alert('Error', 'Failed to open settings');
                          });
                        }
                      }
                    ]
                  );
                }
              }}
            />
          </View>
          
          <View style={styles.scanOverlay}>
            <View style={styles.scanFrame} />
          </View>
          
          <View style={styles.bottomContent}>
            <Text style={[styles.helpText, { color: darkMode ? '#9CA3AF' : '#6B7280' }]}>
              Make sure the QR code is clearly visible and well-lit
            </Text>
          </View>
        </View>
      )}

      {isLoading && (
        <View style={styles.loadingOverlay}>
          <ActivityIndicator size="large" color="#3B82F6" />
          <Text style={styles.loadingText}>Processing QR code...</Text>
        </View>
      )}

      <Modal
        visible={showResultModal}
        transparent={true}
        animationType="slide"
        onRequestClose={resetScanner}
      >
        <View style={styles.modalOverlay}>
          <ScrollView contentContainerStyle={styles.modalScrollContent}>
            <View style={[styles.modalContent, { backgroundColor: darkMode ? '#1F2937' : '#FFFFFF' }]}>
              <View style={styles.resultHeader}>
                <Icon
                  name={getResultIcon()}
                  size={48}
                  color={getResultColor()}
                />
                <Text style={[styles.resultTitle, { color: darkMode ? '#FFFFFF' : '#1F2937' }]}>
                  {getResultTitle()}
                </Text>
              </View>

              <Text style={[styles.resultMessage, { color: darkMode ? '#D1D5DB' : '#6B7280' }]}>
                {getResultMessage()}
              </Text>

              {scanError && (
                <View style={[styles.errorBox, { backgroundColor: darkMode ? '#7F1D1D' : '#FEF2F2' }]}>
                  <Icon name="error" size={20} color="#EF4444" />
                  <Text style={[styles.errorText, { color: darkMode ? '#FCA5A5' : '#DC2626' }]}>
                    {scanError}
                  </Text>
                </View>
              )}

              {scannedUser && (
                <View style={[styles.infoSection, { backgroundColor: darkMode ? '#374151' : '#F9FAFB' }]}>
                  <Text style={[styles.sectionTitle, { color: darkMode ? '#FFFFFF' : '#1F2937' }]}>
                    User Information
                  </Text>
                  <View style={styles.infoRow}>
                    <Icon name="person" size={16} color={darkMode ? '#9CA3AF' : '#6B7280'} />
                    <Text style={[styles.infoText, { color: darkMode ? '#D1D5DB' : '#6B7280' }]}>
                      {scannedUser.firstName} {scannedUser.lastName}
                    </Text>
                  </View>
                  <View style={styles.infoRow}>
                    <Icon name="email" size={16} color={darkMode ? '#9CA3AF' : '#6B7280'} />
                    <Text style={[styles.infoText, { color: darkMode ? '#D1D5DB' : '#6B7280' }]}>
                      {scannedUser.email}
                    </Text>
                  </View>
                  <View style={styles.infoRow}>
                    <Icon name="phone" size={16} color={darkMode ? '#9CA3AF' : '#6B7280'} />
                    <Text style={[styles.infoText, { color: darkMode ? '#D1D5DB' : '#6B7280' }]}>
                      {scannedUser.phone}
                    </Text>
                  </View>
                  <View style={styles.infoRow}>
                    <Icon name="badge" size={16} color={darkMode ? '#9CA3AF' : '#6B7280'} />
                    <Text style={[styles.infoText, { color: darkMode ? '#D1D5DB' : '#6B7280' }]}>
                      {scannedUser.role}
                    </Text>
                  </View>
                </View>
              )}

              {scannedBooking && (
                <View style={[styles.infoSection, { backgroundColor: darkMode ? '#374151' : '#F9FAFB' }]}>
                  <Text style={[styles.sectionTitle, { color: darkMode ? '#FFFFFF' : '#1F2937' }]}>
                    Booking Details
                  </Text>
                  <View style={styles.infoRow}>
                    <Icon name="sports-gymnastics" size={16} color={darkMode ? '#9CA3AF' : '#6B7280'} />
                    <Text style={[styles.infoText, { color: darkMode ? '#D1D5DB' : '#6B7280' }]}>
                      {scannedBooking.gymName || 'Unknown Gym'}
                    </Text>
                  </View>
                  <View style={styles.infoRow}>
                    <Icon name="calendar-today" size={16} color={darkMode ? '#9CA3AF' : '#6B7280'} />
                    <Text style={[styles.infoText, { color: darkMode ? '#D1D5DB' : '#6B7280' }]}>
                      {scannedBooking.date || scannedBooking.startDate || 'Unknown Date'}
                    </Text>
                  </View>
                  <View style={styles.infoRow}>
                    <Icon name="access-time" size={16} color={darkMode ? '#9CA3AF' : '#6B7280'} />
                    <Text style={[styles.infoText, { color: darkMode ? '#D1D5DB' : '#6B7280' }]}>
                      {scannedBooking.startTime} - {scannedBooking.endTime}
                    </Text>
                  </View>
                  <View style={styles.infoRow}>
                    <Icon name="info" size={16} color={darkMode ? '#9CA3AF' : '#6B7280'} />
                    <Text style={[styles.infoText, { color: darkMode ? '#D1D5DB' : '#6B7280' }]}>
                      Status: {scannedBooking.status}
                    </Text>
                  </View>
                  {scannedBooking.duration && (
                    <View style={styles.infoRow}>
                      <Icon name="schedule" size={16} color={darkMode ? '#9CA3AF' : '#6B7280'} />
                      <Text style={[styles.infoText, { color: darkMode ? '#D1D5DB' : '#6B7280' }]}>
                        Duration: {scannedBooking.duration} hours
                      </Text>
                    </View>
                  )}
                  {typeof scannedBooking.amount === 'number' && (
                    <View style={styles.infoRow}>
                      <Icon name="attach-money" size={16} color={darkMode ? '#9CA3AF' : '#6B7280'} />
                      <Text style={[styles.infoText, { color: darkMode ? '#D1D5DB' : '#6B7280' }]}>
                        Amount: {formatCurrency(scannedBooking.amount)}
                      </Text>
                    </View>
                  )}
                </View>
              )}

              <View style={styles.modalButtons}>
                <TouchableOpacity
                  style={[styles.modalButton, styles.secondaryButton]}
                  onPress={resetScanner}
                >
                  <Text style={styles.secondaryButtonText}>Scan Another</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.modalButton, styles.primaryButton]}
                  onPress={() => {
                    setShowResultModal(false);
                    navigation.goBack();
                  }}
                >
                  <Text style={styles.primaryButtonText}>Done</Text>
                </TouchableOpacity>
              </View>
            </View>
          </ScrollView>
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
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    backgroundColor: '#F9FAFB',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    paddingTop: 50,
  },
  backButton: {
    padding: 8,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
  },
  placeholder: {
    width: 40,
  },
  scannerContainer: {
    flex: 1,
  },
  topContent: {
    padding: 20,
    alignItems: 'center',
  },
  instructionText: {
    fontSize: 16,
    textAlign: 'center',
    fontWeight: '500',
  },
  bottomContent: {
    padding: 20,
    alignItems: 'center',
  },
  helpText: {
    fontSize: 14,
    textAlign: 'center',
  },
  cameraWrapper: {
    height: height * 0.6,
    position: 'relative',
  },
  camera: {
    width: '100%',
    height: '100%',
  },
  scanOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scanFrame: {
    width: 250,
    height: 250,
    borderColor: '#3B82F6',
    borderWidth: 2,
    borderRadius: 12,
    backgroundColor: 'transparent',
  },
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: '#FFFFFF',
    fontWeight: '500',
  },
  errorTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#1F2937',
    marginTop: 16,
    marginBottom: 8,
  },
  errorMessage: {
    fontSize: 16,
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 24,
  },
  buttonContainer: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
  },
  retryButton: {
    backgroundColor: '#3B82F6',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  settingsButton: {
    backgroundColor: '#6B7280',
  },
  retryButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalScrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    width: '100%',
    maxWidth: 400,
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
  },
  resultHeader: {
    alignItems: 'center',
    marginBottom: 16,
  },
  resultTitle: {
    fontSize: 20,
    fontWeight: '600',
    marginTop: 12,
  },
  resultMessage: {
    fontSize: 16,
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 20,
  },
  bookingDetails: {
    width: '100%',
    backgroundColor: 'rgba(59, 130, 246, 0.1)',
    borderRadius: 12,
    padding: 16,
    marginBottom: 20,
  },
  detailsTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 8,
  },
  detailText: {
    fontSize: 14,
    marginBottom: 4,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 8,
    marginVertical: 10,
    width: '100%',
  },
  errorText: {
    marginLeft: 8,
    fontSize: 14,
    flex: 1,
  },
  infoSection: {
    width: '100%',
    padding: 16,
    borderRadius: 12,
    marginVertical: 8,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 12,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  infoText: {
    marginLeft: 8,
    fontSize: 14,
    flex: 1,
  },
  modalButtons: {
    flexDirection: 'row',
    width: '100%',
    gap: 12,
  },
  modalButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  primaryButton: {
    backgroundColor: '#3B82F6',
  },
  secondaryButton: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: '#D1D5DB',
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  secondaryButtonText: {
    color: '#6B7280',
    fontSize: 16,
    fontWeight: '600',
  },
});

export default QRScannerScreen;

