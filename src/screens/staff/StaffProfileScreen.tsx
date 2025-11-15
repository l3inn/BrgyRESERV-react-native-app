import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
  ActivityIndicator,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation } from '@react-navigation/native';
import { useAuth } from '../../context/AuthContext';
import { useApp } from '../../context/AppContext';
import { firebaseService } from '../../services/FirebaseService';
import { Gym } from '../../types';

const StaffProfileScreen: React.FC = () => {
  const navigation = useNavigation();
  const { currentUser, logout } = useAuth();
  const { darkMode, toggleDarkMode } = useApp();
  const [loading, setLoading] = useState(false);
  const [assignedGyms, setAssignedGyms] = useState<Gym[]>([]);
  const [loadingGyms, setLoadingGyms] = useState(true);

  useEffect(() => {
    loadAssignedGyms();
  }, [currentUser]);

  const loadAssignedGyms = async () => {
    if (!currentUser?.assignedGyms || currentUser.assignedGyms.length === 0) {
      setLoadingGyms(false);
      return;
    }

    try {
      setLoadingGyms(true);
      const gymPromises = currentUser.assignedGyms.map(async (gymId: string) => {
        try {
          const gym = await firebaseService.getGymById(gymId);
          return gym;
        } catch (error) {
          console.error(`Error loading gym ${gymId}:`, error);
          return null;
        }
      });

      const gyms = (await Promise.all(gymPromises)).filter(Boolean) as Gym[];
      setAssignedGyms(gyms);
    } catch (error) {
      console.error('Error loading assigned gyms:', error);
    } finally {
      setLoadingGyms(false);
    }
  };

  const handleLogout = () => {
    Alert.alert(
      'Logout',
      'Are you sure you want to logout?',
      [
        { 
          text: 'Cancel', 
          style: 'cancel',
        },
        {
          text: 'Logout',
          style: 'destructive',
          onPress: async () => {
            try {
              setLoading(true);
              await logout();
            } catch (error) {
              Alert.alert('Error', 'Failed to logout');
            } finally {
              setLoading(false);
            }
          },
        },
      ],
      { cancelable: true }
    );
  };

  const menuItems = [
    {
      title: 'Notifications',
      icon: 'notifications',
      onPress: () => {
        navigation.navigate('Notifications' as never);
      },
    },
    {
      title: 'Help & Support',
      icon: 'help',
      onPress: () => {
        Alert.alert('Help & Support', 'For assistance, please contact your barangay administrator.');
      },
    },
    {
      title: 'About',
      icon: 'info',
      onPress: () => {
        Alert.alert('About', 'BrgyRESRV - Barangay Staff App\nVersion 1.0.0');
      },
    },
  ];

  return (
    <View style={[styles.container, darkMode && styles.containerDark]}>
      {/* Header */}
      <View style={[styles.header, darkMode && styles.headerDark]}>
        <View style={styles.profileInfo}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>
              {currentUser?.firstName?.[0]?.toUpperCase() || 
               currentUser?.name?.[0]?.toUpperCase() || 'S'}
            </Text>
          </View>
          <View style={styles.userInfo}>
            <Text style={[styles.userName, darkMode && styles.userNameDark]}>
              {currentUser?.firstName && currentUser?.lastName 
                ? `${currentUser.firstName} ${currentUser.lastName}`
                : currentUser?.name || 'Staff Member'}
            </Text>
            <Text style={[styles.userEmail, darkMode && styles.userEmailDark]}>
              {currentUser?.email}
            </Text>
            <Text style={[styles.userRole, darkMode && styles.userRoleDark]}>
              Barangay Staff
            </Text>
          </View>
        </View>
      </View>

      {/* Staff Information Section */}
      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Barangay Information */}
        <View style={[styles.section, darkMode && styles.sectionDark]}>
          <Text style={[styles.sectionTitle, darkMode && styles.sectionTitleDark]}>
            Barangay Information
          </Text>
          <View style={styles.infoRow}>
            <Icon name="location-on" size={20} color={darkMode ? '#60A5FA' : '#3B82F6'} />
            <View style={styles.infoContent}>
              <Text style={[styles.infoLabel, darkMode && styles.infoLabelDark]}>
                Barangay
              </Text>
              <Text style={[styles.infoValue, darkMode && styles.infoValueDark]}>
                {currentUser?.barangayName || currentUser?.barangay || 'Not assigned'}
              </Text>
            </View>
          </View>
          {currentUser?.barangayId && (
            <View style={styles.infoRow}>
              <Icon name="fingerprint" size={20} color={darkMode ? '#60A5FA' : '#3B82F6'} />
              <View style={styles.infoContent}>
                <Text style={[styles.infoLabel, darkMode && styles.infoLabelDark]}>
                  Barangay ID
                </Text>
                <Text style={[styles.infoValue, darkMode && styles.infoValueDark]}>
                  {currentUser.barangayId}
                </Text>
              </View>
            </View>
          )}
        </View>

        {/* Contact Information */}
        <View style={[styles.section, darkMode && styles.sectionDark]}>
          <Text style={[styles.sectionTitle, darkMode && styles.sectionTitleDark]}>
            Contact Information
          </Text>
          <View style={styles.infoRow}>
            <Icon name="email" size={20} color={darkMode ? '#60A5FA' : '#3B82F6'} />
            <View style={styles.infoContent}>
              <Text style={[styles.infoLabel, darkMode && styles.infoLabelDark]}>
                Email
              </Text>
              <Text style={[styles.infoValue, darkMode && styles.infoValueDark]}>
                {currentUser?.email || 'N/A'}
              </Text>
            </View>
          </View>
          {currentUser?.phone && (
            <View style={styles.infoRow}>
              <Icon name="phone" size={20} color={darkMode ? '#60A5FA' : '#3B82F6'} />
              <View style={styles.infoContent}>
                <Text style={[styles.infoLabel, darkMode && styles.infoLabelDark]}>
                  Phone
                </Text>
                <Text style={[styles.infoValue, darkMode && styles.infoValueDark]}>
                  {currentUser.phone}
                </Text>
              </View>
            </View>
          )}
        </View>

        {/* Assigned Gyms */}
        <View style={[styles.section, darkMode && styles.sectionDark]}>
          <Text style={[styles.sectionTitle, darkMode && styles.sectionTitleDark]}>
            Assigned Gyms
          </Text>
          {loadingGyms ? (
            <ActivityIndicator size="small" color={darkMode ? '#60A5FA' : '#3B82F6'} />
          ) : assignedGyms.length > 0 ? (
            assignedGyms.map((gym, index) => (
              <View key={gym.id || index} style={styles.gymItem}>
                <Icon name="sports-gymnastics" size={20} color="#10B981" />
                <View style={styles.gymInfo}>
                  <Text style={[styles.gymName, darkMode && styles.gymNameDark]}>
                    {gym.name}
                  </Text>
                  <Text style={[styles.gymLocation, darkMode && styles.gymLocationDark]}>
                    {gym.barangay || 'N/A'}
                  </Text>
                </View>
              </View>
            ))
          ) : (
            <Text style={[styles.emptyText, darkMode && styles.emptyTextDark]}>
              No gyms assigned
            </Text>
          )}
        </View>

        {/* Menu Items */}
        <View style={styles.menuSection}>
          {menuItems.map((item, index) => (
            <TouchableOpacity
              key={index}
              style={[styles.menuItem, darkMode && styles.menuItemDark]}
              onPress={item.onPress}
            >
              <View style={styles.menuItemLeft}>
                <Icon name={item.icon} size={24} color={darkMode ? '#9CA3AF' : '#6B7280'} />
                <Text style={[styles.menuItemText, darkMode && styles.menuItemTextDark]}>
                  {item.title}
                </Text>
              </View>
              <Icon name="chevron-right" size={24} color={darkMode ? '#9CA3AF' : '#6B7280'} />
            </TouchableOpacity>
          ))}

          {/* Dark Mode Toggle */}
          <TouchableOpacity
            style={[styles.menuItem, darkMode && styles.menuItemDark]}
            onPress={toggleDarkMode}
          >
            <View style={styles.menuItemLeft}>
              <Icon name={darkMode ? 'light-mode' : 'dark-mode'} size={24} color={darkMode ? '#9CA3AF' : '#6B7280'} />
              <Text style={[styles.menuItemText, darkMode && styles.menuItemTextDark]}>
                {darkMode ? 'Light Mode' : 'Dark Mode'}
              </Text>
            </View>
            <Icon name="chevron-right" size={24} color={darkMode ? '#9CA3AF' : '#6B7280'} />
          </TouchableOpacity>
        </View>

        {/* Logout Button */}
        <TouchableOpacity
          style={[styles.logoutButton, darkMode && styles.logoutButtonDark]}
          onPress={handleLogout}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator size="small" color="#EF4444" />
          ) : (
            <>
              <Icon name="logout" size={24} color="#EF4444" />
              <Text style={styles.logoutText}>Logout</Text>
            </>
          )}
        </TouchableOpacity>
      </ScrollView>
    </View>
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
    backgroundColor: 'white',
    paddingHorizontal: 20,
    paddingVertical: 30,
    paddingTop: 50,
  },
  headerDark: {
    backgroundColor: '#374151',
  },
  profileInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#3B82F6',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  avatarText: {
    fontSize: 32,
    fontWeight: 'bold',
    color: 'white',
  },
  userInfo: {
    flex: 1,
  },
  userName: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 4,
  },
  userNameDark: {
    color: 'white',
  },
  userEmail: {
    fontSize: 16,
    color: '#6B7280',
    marginBottom: 4,
  },
  userEmailDark: {
    color: '#9CA3AF',
  },
  userRole: {
    fontSize: 14,
    color: '#3B82F6',
    fontWeight: '600',
  },
  userRoleDark: {
    color: '#60A5FA',
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
  },
  section: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 16,
    marginTop: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  sectionDark: {
    backgroundColor: '#374151',
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 16,
  },
  sectionTitleDark: {
    color: 'white',
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  infoContent: {
    flex: 1,
    marginLeft: 12,
  },
  infoLabel: {
    fontSize: 12,
    color: '#6B7280',
    marginBottom: 4,
    fontWeight: '500',
  },
  infoLabelDark: {
    color: '#9CA3AF',
  },
  infoValue: {
    fontSize: 16,
    color: '#1F2937',
    fontWeight: '500',
  },
  infoValueDark: {
    color: 'white',
  },
  gymItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 12,
    backgroundColor: '#F3F4F6',
    borderRadius: 8,
    marginBottom: 8,
  },
  gymInfo: {
    flex: 1,
    marginLeft: 12,
  },
  gymName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 4,
  },
  gymNameDark: {
    color: 'white',
  },
  gymLocation: {
    fontSize: 14,
    color: '#6B7280',
  },
  gymLocationDark: {
    color: '#9CA3AF',
  },
  emptyText: {
    fontSize: 14,
    color: '#6B7280',
    fontStyle: 'italic',
  },
  emptyTextDark: {
    color: '#9CA3AF',
  },
  menuSection: {
    marginTop: 16,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'white',
    paddingVertical: 16,
    paddingHorizontal: 16,
    marginBottom: 8,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  menuItemDark: {
    backgroundColor: '#374151',
  },
  menuItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  menuItemText: {
    fontSize: 16,
    color: '#1F2937',
    marginLeft: 16,
    fontWeight: '500',
  },
  menuItemTextDark: {
    color: 'white',
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FEF2F2',
    paddingVertical: 16,
    paddingHorizontal: 16,
    marginTop: 20,
    marginBottom: 40,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  logoutButtonDark: {
    backgroundColor: '#7F1D1D',
    borderColor: '#991B1B',
  },
  logoutText: {
    fontSize: 16,
    color: '#EF4444',
    marginLeft: 16,
    fontWeight: '600',
  },
});

export default StaffProfileScreen;





















