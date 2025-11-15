import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import LinearGradient from 'react-native-linear-gradient';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useApp } from '../../context/AppContext';
import { BookingData } from '../../services/FirebaseService';
import { User } from '../../types';

interface RouteParams {
  booking: BookingData;
  user: User;
  scannedBy?: string;
}

const ScannedBookingDetailsScreen: React.FC = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const { darkMode } = useApp();
  const [booking] = useState<BookingData | null>((route.params as RouteParams)?.booking || null);
  const [user] = useState<User | null>((route.params as RouteParams)?.user || null);
  const [scannedBy] = useState<string>((route.params as RouteParams)?.scannedBy || '');

  const formatDate = (dateString: string) => {
    if (!dateString) return 'N/A';
    try {
      const date = new Date(dateString);
      return date.toLocaleDateString('en-US', { 
        weekday: 'long', 
        year: 'numeric', 
        month: 'long', 
        day: 'numeric' 
      });
    } catch {
      return dateString;
    }
  };

  const formatTime = (timeString: string) => {
    if (!timeString) return 'N/A';
    try {
      const [hours, minutes] = timeString.split(':');
      const hour = parseInt(hours, 10);
      const ampm = hour >= 12 ? 'PM' : 'AM';
      const displayHour = hour % 12 || 12;
      return `${displayHour}:${minutes} ${ampm}`;
    } catch {
      return timeString;
    }
  };

const formatCurrency = (amount?: number | null) => {
  const numericAmount = typeof amount === 'number' && !Number.isNaN(amount) ? amount : 0;
  return new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(numericAmount);
};

  const getStatusColor = (status: string) => {
    switch (status?.toLowerCase()) {
      case 'confirmed':
      case 'approved':
        return '#10B981';
      case 'in_session':
        return '#3B82F6';
      case 'completed':
        return '#6366F1';
      case 'pending':
      case 'pending_approval':
        return '#F59E0B';
      case 'cancelled':
        return '#EF4444';
      default:
        return '#6B7280';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status?.toLowerCase()) {
      case 'confirmed':
      case 'approved':
        return 'check-circle';
      case 'in_session':
        return 'event-available';
      case 'completed':
        return 'done-all';
      case 'pending':
        return 'schedule';
      case 'cancelled':
        return 'cancel';
      default:
        return 'help';
    }
  };

  if (!booking || !user) {
    return (
      <SafeAreaView style={[styles.container, darkMode && styles.darkContainer]}>
        <View style={styles.errorContainer}>
          <Icon name="error-outline" size={64} color="#EF4444" />
          <Text style={[styles.errorTitle, darkMode && styles.darkErrorTitle]}>
            Invalid Booking Data
          </Text>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <Icon name="arrow-back" size={20} color="white" />
            <Text style={styles.backButtonText}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, darkMode && styles.darkContainer]}>
      <LinearGradient
        colors={darkMode ? ['#1F2937', '#111827'] : ['#3B82F6', '#2563EB']}
        style={styles.header}
      >
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <Icon name="arrow-back" size={24} color="#FFFFFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Scanned Booking</Text>
        <View style={styles.placeholder} />
      </LinearGradient>

      <ScrollView 
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Success Badge */}
        <View style={styles.successBadge}>
          <Icon name="check-circle" size={48} color="#10B981" />
          <Text style={styles.successText}>Booking Verified Successfully</Text>
          <Text style={[styles.successSubtext, darkMode && styles.darkSuccessSubtext]}>
            {booking.status === 'in_session' 
              ? 'User is in session. Booking will automatically complete when end time is reached.' 
              : booking.status === 'completed' 
              ? 'This booking has been marked as completed' 
              : 'Booking is valid and active'}
          </Text>
        </View>

        {/* Booking Status */}
        <View style={[styles.section, { backgroundColor: darkMode ? '#1F2937' : '#FFFFFF' }]}>
          <View style={styles.sectionHeader}>
            <Icon name="info" size={20} color={darkMode ? '#FFFFFF' : '#1F2937'} />
            <Text style={[styles.sectionTitle, { color: darkMode ? '#FFFFFF' : '#1F2937' }]}>
              Booking Status
            </Text>
          </View>
          <View style={styles.statusContainer}>
            <Icon 
              name={getStatusIcon(booking.status || '')} 
              size={24} 
              color={getStatusColor(booking.status || '')} 
            />
            <Text style={[styles.statusText, { color: getStatusColor(booking.status || '') }]}>
              {booking.status === 'in_session' ? 'In Session' : booking.status?.charAt(0).toUpperCase() + booking.status?.slice(1).replace(/_/g, ' ') || 'Unknown'}
            </Text>
          </View>
        </View>

        {/* User Information */}
        <View style={[styles.section, { backgroundColor: darkMode ? '#1F2937' : '#FFFFFF' }]}>
          <View style={styles.sectionHeader}>
            <Icon name="person" size={20} color={darkMode ? '#FFFFFF' : '#1F2937'} />
            <Text style={[styles.sectionTitle, { color: darkMode ? '#FFFFFF' : '#1F2937' }]}>
              User Information
            </Text>
          </View>
          <View style={styles.infoRow}>
            <Icon name="account-circle" size={16} color={darkMode ? '#9CA3AF' : '#6B7280'} />
            <Text style={[styles.infoLabel, { color: darkMode ? '#D1D5DB' : '#6B7280' }]}>Name:</Text>
            <Text style={[styles.infoValue, { color: darkMode ? '#FFFFFF' : '#1F2937' }]}>
              {user.firstName} {user.lastName}
            </Text>
          </View>
          <View style={styles.infoRow}>
            <Icon name="email" size={16} color={darkMode ? '#9CA3AF' : '#6B7280'} />
            <Text style={[styles.infoLabel, { color: darkMode ? '#D1D5DB' : '#6B7280' }]}>Email:</Text>
            <Text style={[styles.infoValue, { color: darkMode ? '#FFFFFF' : '#1F2937' }]}>
              {user.email || 'N/A'}
            </Text>
          </View>
          <View style={styles.infoRow}>
            <Icon name="phone" size={16} color={darkMode ? '#9CA3AF' : '#6B7280'} />
            <Text style={[styles.infoLabel, { color: darkMode ? '#D1D5DB' : '#6B7280' }]}>Phone:</Text>
            <Text style={[styles.infoValue, { color: darkMode ? '#FFFFFF' : '#1F2937' }]}>
              {user.phone || 'N/A'}
            </Text>
          </View>
        </View>

        {/* Booking Details */}
        <View style={[styles.section, { backgroundColor: darkMode ? '#1F2937' : '#FFFFFF' }]}>
          <View style={styles.sectionHeader}>
            <Icon name="sports-gymnastics" size={20} color={darkMode ? '#FFFFFF' : '#1F2937'} />
            <Text style={[styles.sectionTitle, { color: darkMode ? '#FFFFFF' : '#1F2937' }]}>
              Booking Details
            </Text>
          </View>
          <View style={styles.infoRow}>
            <Icon name="business" size={16} color={darkMode ? '#9CA3AF' : '#6B7280'} />
            <Text style={[styles.infoLabel, { color: darkMode ? '#D1D5DB' : '#6B7280' }]}>Gymnasium:</Text>
            <Text style={[styles.infoValue, { color: darkMode ? '#FFFFFF' : '#1F2937' }]}>
              {booking.gymName || 'N/A'}
            </Text>
          </View>
          <View style={styles.infoRow}>
            <Icon name="calendar-today" size={16} color={darkMode ? '#9CA3AF' : '#6B7280'} />
            <Text style={[styles.infoLabel, { color: darkMode ? '#D1D5DB' : '#6B7280' }]}>Date:</Text>
            <Text style={[styles.infoValue, { color: darkMode ? '#FFFFFF' : '#1F2937' }]}>
              {formatDate(booking.date || booking.startDate || '')}
            </Text>
          </View>
          <View style={styles.infoRow}>
            <Icon name="access-time" size={16} color={darkMode ? '#9CA3AF' : '#6B7280'} />
            <Text style={[styles.infoLabel, { color: darkMode ? '#D1D5DB' : '#6B7280' }]}>Time:</Text>
            <Text style={[styles.infoValue, { color: darkMode ? '#FFFFFF' : '#1F2937' }]}>
              {formatTime(booking.startTime || '')} - {formatTime(booking.endTime || '')}
            </Text>
          </View>
          {booking.duration && (
            <View style={styles.infoRow}>
              <Icon name="schedule" size={16} color={darkMode ? '#9CA3AF' : '#6B7280'} />
              <Text style={[styles.infoLabel, { color: darkMode ? '#D1D5DB' : '#6B7280' }]}>Duration:</Text>
              <Text style={[styles.infoValue, { color: darkMode ? '#FFFFFF' : '#1F2937' }]}>
                {booking.duration} hour(s)
              </Text>
            </View>
          )}
          {typeof booking.amount === 'number' && (
            <View style={styles.infoRow}>
              <Icon name="attach-money" size={16} color={darkMode ? '#9CA3AF' : '#6B7280'} />
              <Text style={[styles.infoLabel, { color: darkMode ? '#D1D5DB' : '#6B7280' }]}>Amount:</Text>
              <Text style={[styles.infoValue, { color: darkMode ? '#FFFFFF' : '#1F2937' }]}>
                {formatCurrency(booking.amount)}
              </Text>
            </View>
          )}
        </View>

        {/* Scan Information */}
        {scannedBy && (
          <View style={[styles.section, { backgroundColor: darkMode ? '#1F2937' : '#FFFFFF' }]}>
            <View style={styles.sectionHeader}>
              <Icon name="qr-code-scanner" size={20} color={darkMode ? '#FFFFFF' : '#1F2937'} />
              <Text style={[styles.sectionTitle, { color: darkMode ? '#FFFFFF' : '#1F2937' }]}>
                Scan Information
              </Text>
            </View>
            <View style={styles.infoRow}>
              <Icon name="verified-user" size={16} color={darkMode ? '#9CA3AF' : '#6B7280'} />
              <Text style={[styles.infoLabel, { color: darkMode ? '#D1D5DB' : '#6B7280' }]}>Scanned by:</Text>
              <Text style={[styles.infoValue, { color: darkMode ? '#FFFFFF' : '#1F2937' }]}>
                {scannedBy}
              </Text>
            </View>
            <View style={styles.infoRow}>
              <Icon name="schedule" size={16} color={darkMode ? '#9CA3AF' : '#6B7280'} />
              <Text style={[styles.infoLabel, { color: darkMode ? '#D1D5DB' : '#6B7280' }]}>Scanned at:</Text>
              <Text style={[styles.infoValue, { color: darkMode ? '#FFFFFF' : '#1F2937' }]}>
                {new Date().toLocaleString()}
              </Text>
            </View>
          </View>
        )}

        {/* Action Button */}
        <TouchableOpacity
          style={styles.scanAnotherButton}
          onPress={() => navigation.goBack()}
        >
          <Icon name="qr-code-scanner" size={20} color="#FFFFFF" />
          <Text style={styles.scanAnotherButtonText}>Scan Another QR Code</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  darkContainer: {
    backgroundColor: '#111827',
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
    color: '#FFFFFF',
  },
  placeholder: {
    width: 40,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
  },
  successBadge: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 24,
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  successText: {
    fontSize: 20,
    fontWeight: '600',
    color: '#10B981',
    marginTop: 12,
  },
  successSubtext: {
    fontSize: 14,
    color: '#6B7280',
    marginTop: 8,
    textAlign: 'center',
  },
  darkSuccessSubtext: {
    color: '#9CA3AF',
  },
  section: {
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginLeft: 8,
  },
  statusContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: '#F3F4F6',
    borderRadius: 8,
  },
  statusText: {
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  infoLabel: {
    fontSize: 14,
    fontWeight: '500',
    marginLeft: 8,
    minWidth: 80,
  },
  infoValue: {
    fontSize: 14,
    flex: 1,
    marginLeft: 8,
  },
  scanAnotherButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#3B82F6',
    paddingVertical: 16,
    borderRadius: 12,
    marginTop: 8,
    marginBottom: 32,
  },
  scanAnotherButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  errorTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#1F2937',
    marginTop: 16,
    marginBottom: 8,
  },
  darkErrorTitle: {
    color: '#FFFFFF',
  },
  backButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
  },
});

export default ScannedBookingDetailsScreen;

