import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation } from '@react-navigation/native';
import { useAuth } from '../../context/AuthContext';
import { useApp } from '../../context/AppContext';

const ProfileScreen: React.FC = () => {
  const navigation = useNavigation();
  const { currentUser, logout, updateUserProfile } = useAuth();
  const { darkMode, toggleDarkMode } = useApp();
  const [loading, setLoading] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [profileData, setProfileData] = useState({
    firstName: currentUser?.firstName || '',
    lastName: currentUser?.lastName || '',
    phone: currentUser?.phone || '',
    email: currentUser?.email || '',
    dateOfBirth: currentUser?.dateOfBirth || '',
    gender: currentUser?.gender || '',
    emergencyContactName: currentUser?.emergencyContact?.name || '',
    emergencyContactPhone: currentUser?.emergencyContact?.phone || '',
    emergencyContactRelationship: currentUser?.emergencyContact?.relationship || '',
  });
  const [profileLoading, setProfileLoading] = useState(false);
  const [validationErrors, setValidationErrors] = useState<{[key: string]: string}>({});

  const handleLogout = () => {
    Alert.alert(
      'Logout',
      'Are you sure you want to logout?',
      [
        { 
          text: 'Cancel', 
          style: 'cancel',
          onPress: () => {
            // Do nothing, just close the alert
          }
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

  const validateProfileData = () => {
    const errors: {[key: string]: string} = {};

    // Required fields validation
    if (!profileData.firstName.trim()) {
      errors.firstName = 'First name is required';
    }
    if (!profileData.lastName.trim()) {
      errors.lastName = 'Last name is required';
    }
    if (!profileData.phone.trim()) {
      errors.phone = 'Phone number is required';
    } else if (!/^[0-9+\-\s()]+$/.test(profileData.phone)) {
      errors.phone = 'Please enter a valid phone number';
    }

    // Date of birth validation
    if (profileData.dateOfBirth && !/^\d{4}-\d{2}-\d{2}$/.test(profileData.dateOfBirth)) {
      errors.dateOfBirth = 'Please enter date in YYYY-MM-DD format';
    }

    // Emergency contact validation
    if (profileData.emergencyContactName && !profileData.emergencyContactPhone) {
      errors.emergencyContactPhone = 'Emergency contact phone is required when name is provided';
    }
    if (profileData.emergencyContactPhone && !profileData.emergencyContactName) {
      errors.emergencyContactName = 'Emergency contact name is required when phone is provided';
    }
    if (profileData.emergencyContactPhone && !/^[0-9+\-\s()]+$/.test(profileData.emergencyContactPhone)) {
      errors.emergencyContactPhone = 'Please enter a valid phone number';
    }

    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSaveProfile = async () => {
    if (!validateProfileData()) {
      return;
    }

    try {
      setProfileLoading(true);
      
      const updates = {
        firstName: profileData.firstName.trim(),
        lastName: profileData.lastName.trim(),
        phone: profileData.phone.trim(),
        dateOfBirth: profileData.dateOfBirth.trim() || undefined,
        gender: profileData.gender as 'male' | 'female' | 'other' || undefined,
        emergencyContact: {
          name: profileData.emergencyContactName.trim(),
          phone: profileData.emergencyContactPhone.trim(),
          relationship: profileData.emergencyContactRelationship.trim(),
        },
      };

      await updateUserProfile(updates);
      setShowProfileModal(false);
      setValidationErrors({});
      Alert.alert('Success', 'Profile updated successfully!');
    } catch (error) {
      console.error('Profile update error:', error);
      Alert.alert('Error', 'Failed to update profile. Please try again.');
    } finally {
      setProfileLoading(false);
    }
  };

  const handleOpenProfileModal = () => {
    setProfileData({
      firstName: currentUser?.firstName || '',
      lastName: currentUser?.lastName || '',
      phone: currentUser?.phone || '',
      email: currentUser?.email || '',
      dateOfBirth: currentUser?.dateOfBirth || '',
      gender: currentUser?.gender || '',
      emergencyContactName: currentUser?.emergencyContact?.name || '',
      emergencyContactPhone: currentUser?.emergencyContact?.phone || '',
      emergencyContactRelationship: currentUser?.emergencyContact?.relationship || '',
    });
    setShowProfileModal(true);
  };

  const menuItems = [
    {
      title: 'Edit Profile',
      icon: 'edit',
      onPress: handleOpenProfileModal,
    },
    {
      title: 'My Favorites',
      icon: 'favorite',
      onPress: () => {
        navigation.navigate('Favorites' as never);
      },
    },
    {
      title: 'My Vouchers',
      icon: 'local-offer',
      onPress: () => {
        navigation.navigate('Vouchers' as never);
      },
    },
    {
      title: 'Verify ID',
      icon: 'badge',
      onPress: () => {
        navigation.navigate('IDVerification' as never);
      },
    },
    {
      title: 'Notifications',
      icon: 'notifications',
      onPress: () => {
        navigation.navigate('Notifications' as never);
      },
    },
    {
      title: 'Chat History',
      icon: 'chat',
      onPress: () => {
        navigation.navigate('ChatList' as never);
      },
    },
    {
      title: 'Help & Support',
      icon: 'help',
      onPress: () => {
        // Navigate to help
      },
    },
    {
      title: 'About',
      icon: 'info',
      onPress: () => {
        // Navigate to about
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
               currentUser?.name?.[0]?.toUpperCase() || 'U'}
            </Text>
          </View>
          <View style={styles.userInfo}>
            <Text style={[styles.userName, darkMode && styles.userNameDark]}>
              {currentUser?.firstName && currentUser?.lastName 
                ? `${currentUser.firstName} ${currentUser.lastName}`
                : currentUser?.name || 'User'
              }
            </Text>
            <Text style={[styles.userEmail, darkMode && styles.userEmailDark]}>
              {currentUser?.email}
            </Text>
            <Text style={[styles.userRole, darkMode && styles.userRoleDark]}>
              {currentUser?.role === 'personal' ? 'Personal User' : 
               currentUser?.role === 'company' ? 'Company User' : 
               currentUser?.role || 'User'}
            </Text>
          </View>
        </View>
      </View>

      {/* Menu Items */}
      <ScrollView style={styles.menuContainer}>
        {menuItems.map((item, index) => (
          <TouchableOpacity
            key={index}
            style={[styles.menuItem, darkMode && styles.menuItemDark]}
            onPress={item.onPress}
          >
            <View style={styles.menuItemLeft}>
              <Icon name={item.icon} size={24} color="#6B7280" />
              <Text style={[styles.menuItemText, darkMode && styles.menuItemTextDark]}>
                {item.title}
              </Text>
            </View>
            <Icon name="chevron-right" size={24} color="#9CA3AF" />
          </TouchableOpacity>
        ))}

        {/* Dark Mode Toggle */}
        <TouchableOpacity
          style={[styles.menuItem, darkMode && styles.menuItemDark]}
          onPress={toggleDarkMode}
        >
          <View style={styles.menuItemLeft}>
            <Icon name={darkMode ? 'light-mode' : 'dark-mode'} size={24} color="#6B7280" />
            <Text style={[styles.menuItemText, darkMode && styles.menuItemTextDark]}>
              {darkMode ? 'Light Mode' : 'Dark Mode'}
            </Text>
          </View>
          <Icon name="chevron-right" size={24} color="#9CA3AF" />
        </TouchableOpacity>

        {/* Logout Button */}
        <TouchableOpacity
          style={[styles.logoutButton, darkMode && styles.logoutButtonDark]}
          onPress={handleLogout}
        >
          <Icon name="logout" size={24} color="#EF4444" />
          <Text style={styles.logoutText}>Logout</Text>
        </TouchableOpacity>
      </ScrollView>

      {/* Profile Settings Modal */}
      <Modal
        visible={showProfileModal}
        animationType="slide"
        presentationStyle="pageSheet"
      >
        <KeyboardAvoidingView 
          style={[styles.modalContainer, darkMode && styles.modalContainerDark]}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={[styles.modalHeader, darkMode && styles.modalHeaderDark]}>
            <TouchableOpacity
              onPress={() => setShowProfileModal(false)}
              style={styles.modalCloseButton}
            >
              <Icon name="close" size={24} color={darkMode ? 'white' : '#1F2937'} />
            </TouchableOpacity>
            <Text style={[styles.modalTitle, darkMode && styles.modalTitleDark]}>
              Edit Profile
            </Text>
            <TouchableOpacity
              onPress={handleSaveProfile}
              disabled={profileLoading}
              style={[styles.modalSaveButton, profileLoading && styles.modalSaveButtonDisabled]}
            >
              <Text style={[styles.modalSaveText, profileLoading && styles.modalSaveTextDisabled]}>
                {profileLoading ? 'Saving...' : 'Save'}
              </Text>
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.modalContent} showsVerticalScrollIndicator={false}>
            {/* Personal Information */}
            <View style={[styles.sectionContainer, darkMode && styles.sectionContainerDark]}>
              <Text style={[styles.sectionTitle, darkMode && styles.sectionTitleDark]}>
                Personal Information
              </Text>
              
              <View style={styles.inputRow}>
                <View style={styles.inputHalf}>
                  <Text style={[styles.inputLabel, darkMode && styles.inputLabelDark]}>
                    First Name
                  </Text>
                  <TextInput
                    style={[
                      styles.textInput, 
                      darkMode && styles.textInputDark,
                      validationErrors.firstName && styles.textInputError
                    ]}
                    value={profileData.firstName}
                    onChangeText={(text) => {
                      setProfileData({...profileData, firstName: text});
                      if (validationErrors.firstName) {
                        setValidationErrors({...validationErrors, firstName: ''});
                      }
                    }}
                    placeholder="Enter first name"
                    placeholderTextColor={darkMode ? '#9CA3AF' : '#6B7280'}
                  />
                  {validationErrors.firstName && (
                    <Text style={[styles.errorText, darkMode && styles.errorTextDark]}>
                      {validationErrors.firstName}
                    </Text>
                  )}
                </View>
                <View style={styles.inputHalf}>
                  <Text style={[styles.inputLabel, darkMode && styles.inputLabelDark]}>
                    Last Name
                  </Text>
                  <TextInput
                    style={[
                      styles.textInput, 
                      darkMode && styles.textInputDark,
                      validationErrors.lastName && styles.textInputError
                    ]}
                    value={profileData.lastName}
                    onChangeText={(text) => {
                      setProfileData({...profileData, lastName: text});
                      if (validationErrors.lastName) {
                        setValidationErrors({...validationErrors, lastName: ''});
                      }
                    }}
                    placeholder="Enter last name"
                    placeholderTextColor={darkMode ? '#9CA3AF' : '#6B7280'}
                  />
                  {validationErrors.lastName && (
                    <Text style={[styles.errorText, darkMode && styles.errorTextDark]}>
                      {validationErrors.lastName}
                    </Text>
                  )}
                </View>
              </View>

              <View style={styles.inputContainer}>
                <Text style={[styles.inputLabel, darkMode && styles.inputLabelDark]}>
                  Phone Number
                </Text>
                <TextInput
                  style={[
                    styles.textInput, 
                    darkMode && styles.textInputDark,
                    validationErrors.phone && styles.textInputError
                  ]}
                  value={profileData.phone}
                  onChangeText={(text) => {
                    setProfileData({...profileData, phone: text});
                    if (validationErrors.phone) {
                      setValidationErrors({...validationErrors, phone: ''});
                    }
                  }}
                  placeholder="Enter phone number"
                  placeholderTextColor={darkMode ? '#9CA3AF' : '#6B7280'}
                  keyboardType="phone-pad"
                />
                {validationErrors.phone && (
                  <Text style={[styles.errorText, darkMode && styles.errorTextDark]}>
                    {validationErrors.phone}
                  </Text>
                )}
              </View>

              <View style={styles.inputContainer}>
                <Text style={[styles.inputLabel, darkMode && styles.inputLabelDark]}>
                  Email Address
                </Text>
                <TextInput
                  style={[styles.textInput, darkMode && styles.textInputDark, styles.textInputDisabled]}
                  value={profileData.email}
                  editable={false}
                  placeholderTextColor={darkMode ? '#9CA3AF' : '#6B7280'}
                />
                <Text style={[styles.inputHelper, darkMode && styles.inputHelperDark]}>
                  Email cannot be changed
                </Text>
              </View>

              <View style={styles.inputRow}>
                <View style={styles.inputHalf}>
                  <Text style={[styles.inputLabel, darkMode && styles.inputLabelDark]}>
                    Date of Birth
                  </Text>
                  <TextInput
                    style={[
                      styles.textInput, 
                      darkMode && styles.textInputDark,
                      validationErrors.dateOfBirth && styles.textInputError
                    ]}
                    value={profileData.dateOfBirth}
                    onChangeText={(text) => {
                      setProfileData({...profileData, dateOfBirth: text});
                      if (validationErrors.dateOfBirth) {
                        setValidationErrors({...validationErrors, dateOfBirth: ''});
                      }
                    }}
                    placeholder="YYYY-MM-DD"
                    placeholderTextColor={darkMode ? '#9CA3AF' : '#6B7280'}
                  />
                  {validationErrors.dateOfBirth && (
                    <Text style={[styles.errorText, darkMode && styles.errorTextDark]}>
                      {validationErrors.dateOfBirth}
                    </Text>
                  )}
                </View>
                <View style={styles.inputHalf}>
                  <Text style={[styles.inputLabel, darkMode && styles.inputLabelDark]}>
                    Gender
                  </Text>
                  <View style={[styles.genderContainer, darkMode && styles.genderContainerDark]}>
                    {['male', 'female', 'other'].map((gender) => (
                      <TouchableOpacity
                        key={gender}
                        style={[
                          styles.genderOption,
                          profileData.gender === gender && styles.genderOptionSelected,
                          darkMode && styles.genderOptionDark,
                          profileData.gender === gender && darkMode && styles.genderOptionSelectedDark
                        ]}
                        onPress={() => setProfileData({...profileData, gender})}
                      >
                        <Text style={[
                          styles.genderText,
                          profileData.gender === gender && styles.genderTextSelected,
                          darkMode && styles.genderTextDark,
                          profileData.gender === gender && darkMode && styles.genderTextSelectedDark
                        ]}>
                          {gender.charAt(0).toUpperCase() + gender.slice(1)}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              </View>
            </View>

            {/* Emergency Contact */}
            <View style={[styles.sectionContainer, darkMode && styles.sectionContainerDark]}>
              <Text style={[styles.sectionTitle, darkMode && styles.sectionTitleDark]}>
                Emergency Contact
              </Text>
              
              <View style={styles.inputContainer}>
                <Text style={[styles.inputLabel, darkMode && styles.inputLabelDark]}>
                  Contact Name
                </Text>
                <TextInput
                  style={[
                    styles.textInput, 
                    darkMode && styles.textInputDark,
                    validationErrors.emergencyContactName && styles.textInputError
                  ]}
                  value={profileData.emergencyContactName}
                  onChangeText={(text) => {
                    setProfileData({...profileData, emergencyContactName: text});
                    if (validationErrors.emergencyContactName) {
                      setValidationErrors({...validationErrors, emergencyContactName: ''});
                    }
                  }}
                  placeholder="Enter emergency contact name"
                  placeholderTextColor={darkMode ? '#9CA3AF' : '#6B7280'}
                />
                {validationErrors.emergencyContactName && (
                  <Text style={[styles.errorText, darkMode && styles.errorTextDark]}>
                    {validationErrors.emergencyContactName}
                  </Text>
                )}
              </View>

              <View style={styles.inputRow}>
                <View style={styles.inputHalf}>
                  <Text style={[styles.inputLabel, darkMode && styles.inputLabelDark]}>
                    Contact Phone
                  </Text>
                  <TextInput
                    style={[
                      styles.textInput, 
                      darkMode && styles.textInputDark,
                      validationErrors.emergencyContactPhone && styles.textInputError
                    ]}
                    value={profileData.emergencyContactPhone}
                    onChangeText={(text) => {
                      setProfileData({...profileData, emergencyContactPhone: text});
                      if (validationErrors.emergencyContactPhone) {
                        setValidationErrors({...validationErrors, emergencyContactPhone: ''});
                      }
                    }}
                    placeholder="Enter phone number"
                    placeholderTextColor={darkMode ? '#9CA3AF' : '#6B7280'}
                    keyboardType="phone-pad"
                  />
                  {validationErrors.emergencyContactPhone && (
                    <Text style={[styles.errorText, darkMode && styles.errorTextDark]}>
                      {validationErrors.emergencyContactPhone}
                    </Text>
                  )}
                </View>
                <View style={styles.inputHalf}>
                  <Text style={[styles.inputLabel, darkMode && styles.inputLabelDark]}>
                    Relationship
                  </Text>
                  <TextInput
                    style={[styles.textInput, darkMode && styles.textInputDark]}
                    value={profileData.emergencyContactRelationship}
                    onChangeText={(text) => setProfileData({...profileData, emergencyContactRelationship: text})}
                    placeholder="e.g., Spouse, Parent"
                    placeholderTextColor={darkMode ? '#9CA3AF' : '#6B7280'}
                  />
                </View>
              </View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </Modal>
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
  menuContainer: {
    flex: 1,
    paddingHorizontal: 20,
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
  // Modal Styles
  modalContainer: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  modalContainerDark: {
    backgroundColor: '#1F2937',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    paddingTop: 50,
    backgroundColor: 'white',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  modalHeaderDark: {
    backgroundColor: '#374151',
    borderBottomColor: '#4B5563',
  },
  modalCloseButton: {
    padding: 8,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1F2937',
  },
  modalTitleDark: {
    color: 'white',
  },
  modalSaveButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: '#3B82F6',
    borderRadius: 8,
  },
  modalSaveButtonDisabled: {
    backgroundColor: '#9CA3AF',
  },
  modalSaveText: {
    color: 'white',
    fontWeight: '600',
    fontSize: 16,
  },
  modalSaveTextDisabled: {
    color: '#6B7280',
  },
  modalContent: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  // Form Styles
  sectionContainer: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 20,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  sectionContainerDark: {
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
  inputContainer: {
    marginBottom: 16,
  },
  inputRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  inputHalf: {
    flex: 1,
    marginRight: 8,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: '#374151',
    marginBottom: 8,
  },
  inputLabelDark: {
    color: '#D1D5DB',
  },
  textInput: {
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 16,
    color: '#1F2937',
    backgroundColor: 'white',
  },
  textInputDark: {
    borderColor: '#4B5563',
    backgroundColor: '#4B5563',
    color: 'white',
  },
  textInputDisabled: {
    backgroundColor: '#F3F4F6',
    color: '#6B7280',
  },
  inputHelper: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 4,
  },
  inputHelperDark: {
    color: '#9CA3AF',
  },
  // Gender Selection Styles
  genderContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  genderContainerDark: {
    // Same as light mode
  },
  genderOption: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 12,
    marginHorizontal: 2,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    alignItems: 'center',
    backgroundColor: 'white',
  },
  genderOptionDark: {
    borderColor: '#4B5563',
    backgroundColor: '#4B5563',
  },
  genderOptionSelected: {
    backgroundColor: '#3B82F6',
    borderColor: '#3B82F6',
  },
  genderOptionSelectedDark: {
    backgroundColor: '#3B82F6',
    borderColor: '#3B82F6',
  },
  genderText: {
    fontSize: 14,
    color: '#374151',
    fontWeight: '500',
  },
  genderTextDark: {
    color: '#D1D5DB',
  },
  genderTextSelected: {
    color: 'white',
  },
  genderTextSelectedDark: {
    color: 'white',
  },
  // Error Styles
  textInputError: {
    borderColor: '#EF4444',
    borderWidth: 2,
  },
  errorText: {
    fontSize: 12,
    color: '#EF4444',
    marginTop: 4,
  },
  errorTextDark: {
    color: '#F87171',
  },
});

export default ProfileScreen;

