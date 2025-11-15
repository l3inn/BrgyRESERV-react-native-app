import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Dimensions,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation } from '@react-navigation/native';
import { useAuth } from '../../context/AuthContext';
import { useApp } from '../../context/AppContext';

const { width } = Dimensions.get('window');

const StaffDashboardScreen: React.FC = () => {
  const navigation = useNavigation();
  const { currentUser } = useAuth();
  const { darkMode } = useApp();

  const handleQRScanner = () => {
    navigation.navigate('QRScanner' as never);
  };

  const handleViewReports = () => {
    // Navigate to booking history reports screen for staff
    navigation.navigate('BookingHistoryReports' as never);
  };

  const handleProfile = () => {
    navigation.navigate('StaffProfile' as never);
  };

  const handleChat = () => {
    navigation.navigate('StaffChat' as never);
  };

  const menuItems = [
    {
      id: 'qr-scanner',
      title: 'QR Code Scanner',
      subtitle: 'Scan user booking QR codes',
      icon: 'qr-code-scanner',
      color: '#3B82F6',
      onPress: handleQRScanner,
    },
    {
      id: 'booking-reports',
      title: 'Booking Reports',
      subtitle: 'View booking history and reports',
      icon: 'assessment',
      color: '#10B981',
      onPress: handleViewReports,
    },
    {
      id: 'staff-chat',
      title: 'Staff Chat',
      subtitle: 'Communicate with your team',
      icon: 'chat',
      color: '#EF4444',
      onPress: handleChat,
    },
    {
      id: 'profile',
      title: 'Profile',
      subtitle: 'Manage your account',
      icon: 'person',
      color: '#8B5CF6',
      onPress: handleProfile,
    },
  ];

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={darkMode ? ['#1F2937', '#111827'] : ['#3B82F6', '#1D4ED8']}
        style={styles.header}
      >
        <View style={styles.headerContent}>
          <View style={styles.userInfo}>
            <Text style={styles.welcomeText}>Welcome back,</Text>
            <Text style={styles.userName}>
              {currentUser?.firstName && currentUser?.lastName
                ? `${currentUser.firstName} ${currentUser.lastName}`
                : currentUser?.name || 'Staff Member'}
            </Text>
            <Text style={styles.roleText}>Barangay Staff</Text>
          </View>
          <View style={styles.avatarContainer}>
            <Icon name="person" size={32} color="#FFFFFF" />
          </View>
        </View>
      </LinearGradient>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: darkMode ? '#FFFFFF' : '#1F2937' }]}>
            Quick Actions
          </Text>
          <Text style={[styles.sectionSubtitle, { color: darkMode ? '#9CA3AF' : '#6B7280' }]}>
            Manage gymnasium bookings and user verification
          </Text>
        </View>

        <View style={styles.menuGrid}>
          {menuItems.map((item) => (
            <TouchableOpacity
              key={item.id}
              style={[styles.menuItem, { backgroundColor: darkMode ? '#374151' : '#FFFFFF' }]}
              onPress={item.onPress}
              activeOpacity={0.7}
            >
              <View style={[styles.menuIcon, { backgroundColor: item.color }]}>
                <Icon name={item.icon} size={24} color="#FFFFFF" />
              </View>
              <View style={styles.menuContent}>
                <Text style={[styles.menuTitle, { color: darkMode ? '#FFFFFF' : '#1F2937' }]}>
                  {item.title}
                </Text>
                <Text style={[styles.menuSubtitle, { color: darkMode ? '#9CA3AF' : '#6B7280' }]}>
                  {item.subtitle}
                </Text>
              </View>
              <Icon name="chevron-right" size={24} color={darkMode ? '#9CA3AF' : '#6B7280'} />
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.infoSection}>
          <View style={[styles.infoCard, { backgroundColor: darkMode ? '#374151' : '#F3F4F6' }]}>
            <Icon name="info" size={20} color="#3B82F6" />
            <View style={styles.infoContent}>
              <Text style={[styles.infoTitle, { color: darkMode ? '#FFFFFF' : '#1F2937' }]}>
                Staff Instructions
              </Text>
              <Text style={[styles.infoText, { color: darkMode ? '#D1D5DB' : '#6B7280' }]}>
                Use the QR Code Scanner to verify user bookings. Make sure to check that the booking is for today and that the user has a confirmed status.
              </Text>
            </View>
          </View>
        </View>

        {currentUser?.assignedGyms && currentUser.assignedGyms.length > 0 && (
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: darkMode ? '#FFFFFF' : '#1F2937' }]}>
              Assigned Gyms
            </Text>
            <View style={styles.gymList}>
              {currentUser.assignedGyms.map((gymId, index) => (
                <View key={index} style={[styles.gymItem, { backgroundColor: darkMode ? '#374151' : '#FFFFFF' }]}>
                  <Icon name="sports-gymnastics" size={20} color="#10B981" />
                  <Text style={[styles.gymText, { color: darkMode ? '#D1D5DB' : '#6B7280' }]}>
                    Gym ID: {gymId}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  header: {
    paddingTop: 50,
    paddingBottom: 24,
    paddingHorizontal: 20,
  },
  headerContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  userInfo: {
    flex: 1,
  },
  welcomeText: {
    fontSize: 16,
    color: '#E5E7EB',
    marginBottom: 4,
  },
  userName: {
    fontSize: 24,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  roleText: {
    fontSize: 14,
    color: '#D1D5DB',
    fontWeight: '500',
  },
  avatarContainer: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
  },
  section: {
    marginTop: 24,
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 4,
  },
  sectionSubtitle: {
    fontSize: 14,
    lineHeight: 20,
  },
  menuGrid: {
    gap: 12,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  menuIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  menuContent: {
    flex: 1,
  },
  menuTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 2,
  },
  menuSubtitle: {
    fontSize: 14,
    lineHeight: 18,
  },
  infoSection: {
    marginTop: 24,
    marginBottom: 16,
  },
  infoCard: {
    flexDirection: 'row',
    padding: 16,
    borderRadius: 12,
    alignItems: 'flex-start',
  },
  infoContent: {
    flex: 1,
    marginLeft: 12,
  },
  infoTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 4,
  },
  infoText: {
    fontSize: 14,
    lineHeight: 20,
  },
  gymList: {
    gap: 8,
  },
  gymItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 8,
  },
  gymText: {
    fontSize: 14,
    marginLeft: 8,
  },
});

export default StaffDashboardScreen;

