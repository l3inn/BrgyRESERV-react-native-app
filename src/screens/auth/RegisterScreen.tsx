import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Modal,
  FlatList,
  Dimensions,
  TouchableWithoutFeedback,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation } from '@react-navigation/native';
import { useAuth } from '../../context/AuthContext';
import { useApp } from '../../context/AppContext';
import { useOrmocBarangays } from '../../hooks/useOrmocBarangays';
import { firebaseService } from '../../services/FirebaseService';
import { fetchSignInMethodsForEmail, createUserWithEmailAndPassword, sendEmailVerification, updateProfile } from 'firebase/auth';
import { auth, db } from '../../config/firebase';
import { doc, setDoc, getDoc } from 'firebase/firestore';

const { width } = Dimensions.get('window');

  const styles = StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: '#F9FAFB',
    },
    safeArea: {
      flex: 1,
    },
    scrollContainer: {
      flexGrow: 1,
      paddingBottom: 24, // Normal padding for scroll content
    },
    header: {
      paddingTop: 60,
      paddingBottom: 40,
      paddingHorizontal: 20,
      alignItems: 'center',
      position: 'relative',
    },
    backButtonHeader: {
      position: 'absolute',
      top: 50,
      left: 20,
      zIndex: 10,
      padding: 8,
    },
    logoContainer: {
      alignItems: 'center',
    },
  logoIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  logoImage: {
    width: 60,
    height: 60,
  },
    logoText: {
      fontSize: 32,
      fontWeight: 'bold',
      color: 'white',
      marginBottom: 4,
    },
    logoSubtext: {
      fontSize: 16,
      color: 'rgba(255, 255, 255, 0.8)',
    },
    formContainer: {
      flex: 1,
      backgroundColor: 'white',
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 24,
      marginTop: -24,
      position: 'relative',
      zIndex: 1,
    },
    formContainerDark: {
      backgroundColor: '#374151',
    },
    title: {
      fontSize: 28,
      fontWeight: 'bold',
      color: '#1F2937',
      textAlign: 'center',
      marginBottom: 8,
    },
    titleDark: {
      color: 'white',
    },
    subtitle: {
      fontSize: 16,
      color: '#6B7280',
      textAlign: 'center',
      marginBottom: 32,
    },
    subtitleDark: {
      color: '#9CA3AF',
    },
    sectionTitle: {
    fontSize: 20,
    fontWeight: '700',
      color: '#1F2937',
    marginBottom: 20,
      marginTop: 8,
    },
  sectionTitleDark: {
    color: 'white',
  },
    inputContainer: {
    marginBottom: 24,
  },
  inputContainerRow: {
    marginBottom: 24,
    flex: 1,
    },
    label: {
    fontSize: 16,
      fontWeight: '600',
      color: '#374151',
    marginBottom: 12,
    },
    labelDark: {
      color: 'white',
    },
    inputWrapper: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: '#F9FAFB',
    borderRadius: 16,
      paddingHorizontal: 16,
      height: 56,
    borderWidth: 2,
      borderColor: '#E5E7EB',
    minHeight: 56,
    },
    inputWrapperDark: {
      backgroundColor: '#4B5563',
      borderColor: '#6B7280',
    },
    inputIcon: {
    marginRight: 16,
    },
    input: {
      flex: 1,
      fontSize: 16,
      color: '#1F2937',
    paddingVertical: 8,
    minHeight: 20,
    },
    inputDark: {
      color: 'white',
    },
    genderButton: {
      flex: 1,
      height: 48,
      borderRadius: 12,
    borderWidth: 2,
      justifyContent: 'center',
      alignItems: 'center',
    paddingVertical: 8,
    minHeight: 48,
    },
    genderButtonDark: {
      backgroundColor: '#4B5563',
      borderColor: '#6B7280',
    },
    genderButtonText: {
      fontSize: 14,
    fontWeight: '600',
      textTransform: 'capitalize',
    },
    genderButtonTextDark: {
      color: 'white',
    },
    registerButton: {
      backgroundColor: '#3B82F6',
      borderRadius: 12,
      height: 56,
      justifyContent: 'center',
      alignItems: 'center',
      marginTop: 24,
      marginBottom: 24,
    },
    registerButtonDisabled: {
      backgroundColor: '#3B82F6',
      opacity: 0.7,
    },
    registerButtonText: {
      fontSize: 16,
      fontWeight: '600',
      color: 'white',
    },
    divider: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 24,
    },
    dividerLine: {
      flex: 1,
      height: 1,
      backgroundColor: '#E5E7EB',
    },
    dividerText: {
      fontSize: 14,
      color: '#6B7280',
      marginHorizontal: 16,
    },
    dividerTextDark: {
      color: '#9CA3AF',
    },
    loginLink: {
      alignItems: 'center',
      paddingVertical: 8,
    },
    loginLinkText: {
      fontSize: 14,
      color: '#6B7280',
    },
    loginLinkTextDark: {
      color: '#9CA3AF',
    },
    loginLinkHighlight: {
      color: '#3B82F6',
      fontWeight: '600',
    },
    dateText: {
      flex: 1,
      fontSize: 16,
      color: '#1F2937',
    paddingVertical: 8,
    },
    dateTextDark: {
      color: 'white',
    },
    placeholderText: {
      color: '#9CA3AF',
    fontSize: 16,
    },
    modalOverlay: {
      flex: 1,
      backgroundColor: 'rgba(0, 0, 0, 0.5)',
      justifyContent: 'flex-end',
    },
    modalContainer: {
      backgroundColor: 'white',
      borderTopLeftRadius: 20,
      borderTopRightRadius: 20,
    paddingBottom: 34,
    },
    modalContainerDark: {
      backgroundColor: '#374151',
    },
    modalHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingHorizontal: 20,
      paddingVertical: 16,
      borderBottomWidth: 1,
      borderBottomColor: '#E5E7EB',
    },
    modalTitle: {
      fontSize: 18,
      fontWeight: '600',
      color: '#1F2937',
    },
    modalTitleDark: {
      color: 'white',
    },
    closeButton: {
      padding: 4,
    },
  datePickerContainer: {
    paddingHorizontal: 20,
    paddingVertical: 20,
    alignItems: 'center',
  },
  datePicker: {
    width: '100%',
    height: 200,
  },
    modalButtons: {
      flexDirection: 'row',
      paddingHorizontal: 20,
      gap: 12,
    },
    modalButton: {
      flex: 1,
      height: 48,
      borderRadius: 12,
      justifyContent: 'center',
      alignItems: 'center',
    },
    cancelButton: {
      backgroundColor: '#F3F4F6',
      borderWidth: 1,
      borderColor: '#D1D5DB',
    },
    confirmButton: {
      backgroundColor: '#3B82F6',
    },
    cancelButtonText: {
      fontSize: 16,
      fontWeight: '600',
      color: '#374151',
    },
    cancelButtonTextDark: {
      color: '#9CA3AF',
    },
    confirmButtonText: {
      fontSize: 16,
      fontWeight: '600',
      color: 'white',
    },
  // New styles for multi-step form
  stepIndicator: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
    gap: 8,
  },
  stepDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#E5E7EB',
  },
  stepDotActive: {
    backgroundColor: '#3B82F6',
  },
  stepContent: {
    flex: 1,
  },
  accountTypeCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  accountTypeIcon: {
    marginBottom: 16,
  },
  accountTypeTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 8,
  },
  accountTypeTitleDark: {
    color: 'white',
  },
  accountTypeDescription: {
    fontSize: 14,
    color: '#6B7280',
    textAlign: 'center',
    marginBottom: 16,
  },
  accountTypeDescriptionDark: {
    color: '#9CA3AF',
  },
  accountTypeFeature: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  accountTypeFeatureText: {
    fontSize: 14,
    color: '#374151',
    fontWeight: '500',
  },
  accountTypeFeatureTextDark: {
    color: 'white',
  },
  inputRow: {
    flexDirection: 'row',
    gap: 12,
    justifyContent: 'space-between',
  },
  sectionContainer: {
    marginTop: 24,
    padding: 16,
    backgroundColor: '#F8FAFC',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  disabledInput: {
    backgroundColor: '#F3F4F6',
    height: 56,
    borderRadius: 16,
    paddingHorizontal: 16,
    borderWidth: 2,
    borderColor: '#E5E7EB',
    justifyContent: 'center',
    alignItems: 'center',
    flexDirection: 'row',
  },
  disabledText: {
    color: '#6B7280',
    fontSize: 16,
    fontWeight: '500',
  },
  dropdown: {
    position: 'absolute',
    top: '100%',
    left: 0,
    right: 0,
    backgroundColor: 'white',
    borderRadius: 16,
    borderWidth: 2,
    borderColor: '#E5E7EB',
    maxHeight: 200,
    zIndex: 9999,
    elevation: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    marginTop: 4,
    marginBottom: 8,
  },
  dropdownDark: {
    backgroundColor: '#374151',
    borderColor: '#6B7280',
  },
  dropdownList: {
    maxHeight: 200,
  },
  dropdownItem: {
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
    minHeight: 56,
    justifyContent: 'center',
    backgroundColor: 'transparent',
  },
  dropdownItemDark: {
    borderBottomColor: '#4B5563',
  },
  dropdownItemText: {
    fontSize: 16,
    color: '#374151',
    fontWeight: '500',
  },
  dropdownItemTextDark: {
    color: 'white',
  },
  genderContainer: {
    flexDirection: 'row',
    gap: 12,
  },
  phonePrefix: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    borderRightWidth: 2,
    borderRightColor: '#E5E7EB',
    height: 56,
    minWidth: 80,
  },
  phonePrefixText: {
    fontSize: 14,
    color: '#6B7280',
    fontWeight: '600',
  },
  phoneInput: {
    paddingLeft: 8,
    fontSize: 16,
    flex: 1,
  },
  errorText: {
    fontSize: 14,
    color: '#EF4444',
    marginTop: 8,
    fontWeight: '500',
  },
  inputWrapperError: {
    borderColor: '#EF4444',
    backgroundColor: '#FEF2F2',
  },
  inputWrapperErrorDark: {
    borderColor: '#EF4444',
    backgroundColor: '#4B1F1F',
  },
  helpText: {
    fontSize: 14,
    color: '#6B7280',
    marginTop: 8,
    fontWeight: '500',
  },
  helpTextDark: {
    color: '#9CA3AF',
  },
  passwordRequirements: {
    backgroundColor: '#F0F9FF',
    borderRadius: 16,
    padding: 16,
    marginTop: 16,
    borderWidth: 2,
    borderColor: '#BAE6FD',
  },
  passwordRequirementsDark: {
    backgroundColor: '#1E3A8A',
    borderColor: '#3B82F6',
  },
  passwordRequirementsTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0369A1',
    marginBottom: 12,
  },
  passwordRequirementsTitleDark: {
    color: '#93C5FD',
  },
  passwordRequirement: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 8,
  },
  passwordRequirementText: {
    fontSize: 14,
    color: '#0369A1',
    fontWeight: '500',
  },
  passwordRequirementTextDark: {
    color: '#93C5FD',
  },
  termsContainer: {
    marginTop: 20,
    gap: 16,
  },
  checkboxContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 8,
  },
  checkboxText: {
    fontSize: 14,
    color: '#374151',
    flex: 1,
    fontWeight: '500',
    lineHeight: 20,
  },
  checkboxTextDark: {
    color: 'white',
  },
  verificationContainer: {
    alignItems: 'center',
    padding: 24,
  },
  verificationIcon: {
    marginBottom: 16,
  },
  verificationTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 8,
  },
  verificationTitleDark: {
    color: 'white',
  },
  verificationDescription: {
    fontSize: 14,
    color: '#6B7280',
    textAlign: 'center',
    marginBottom: 16,
  },
  verificationDescriptionDark: {
    color: '#9CA3AF',
  },
  verificationEmail: {
    fontWeight: '600',
    color: '#3B82F6',
  },
  verificationInfo: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: '#F0F9FF',
    borderRadius: 8,
    padding: 12,
    marginBottom: 16,
  },
  verificationInfoDark: {
    backgroundColor: '#1E3A8A',
  },
  verificationInfoText: {
    fontSize: 12,
    color: '#0369A1',
    flex: 1,
  },
  verificationInfoTextDark: {
    color: '#93C5FD',
  },
  resendButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F3F4F6',
    borderRadius: 8,
    padding: 12,
    marginBottom: 16,
  },
  resendButtonDark: {
    backgroundColor: '#4B5563',
  },
  resendButtonText: {
    fontSize: 14,
    color: '#3B82F6',
    fontWeight: '500',
  },
  resendButtonTextDark: {
    color: '#60A5FA',
  },
  verificationHelp: {
    fontSize: 12,
    color: '#6B7280',
    textAlign: 'center',
  },
  verificationHelpDark: {
    color: '#9CA3AF',
  },
  navigationContainer: {
    marginTop: 24,
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 16,
    gap: 16,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 12,
  },
  navButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderRadius: 16,
    minHeight: 56,
  },
  backButton: {
    backgroundColor: '#F3F4F6',
    borderWidth: 2,
    borderColor: '#D1D5DB',
  },
  backButtonDark: {
    backgroundColor: '#4B5563',
    borderColor: '#6B7280',
  },
  backButtonText: {
    color: '#374151',
    fontSize: 16,
    fontWeight: '600',
  },
  backButtonTextDark: {
    color: '#9CA3AF',
  },
  nextButton: {
    backgroundColor: '#3B82F6',
  },
  submitButton: {
    backgroundColor: '#10B981',
  },
  navButtonText: {
      fontSize: 16,
      fontWeight: '600',
      color: 'white',
    },
  // Email verification styles
  emailVerificationContainer: {
    marginTop: 12,
    gap: 8,
  },
  verificationButton: {
    backgroundColor: '#3B82F6',
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    alignSelf: 'flex-start',
  },
  verificationButtonDisabled: {
    backgroundColor: '#9CA3AF',
  },
  verificationButtonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '600',
  },
  verificationStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
  },
  verificationStatusText: {
    fontSize: 14,
    fontWeight: '500',
  },
  verificationStatusPending: {
    color: '#F59E0B',
  },
  verificationStatusVerified: {
    color: '#10B981',
  },
  verificationStatusError: {
    color: '#EF4444',
  },
  verificationButtonRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
  },
  
  // Gender Modal Styles
  genderModalContent: {
    padding: 20,
  },
  genderModalOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 20,
    marginBottom: 8,
    borderRadius: 12,
    backgroundColor: '#f9fafb',
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  genderModalOptionDark: {
    backgroundColor: '#374151',
    borderColor: '#4b5563',
  },
  genderModalOptionSelected: {
    backgroundColor: '#eff6ff',
    borderColor: '#3B82F6',
    borderWidth: 2,
  },
  genderModalOptionText: {
    flex: 1,
    marginLeft: 12,
    fontSize: 16,
    fontWeight: '500',
    color: '#374151',
  },
  genderModalOptionTextDark: {
    color: '#f3f4f6',
  },
  genderModalOptionTextSelected: {
    color: '#3B82F6',
    fontWeight: '600',
  },
  
  // Stop Button Styles
  stopButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    marginTop: 8,
    borderRadius: 8,
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fecaca',
  },
  stopButtonDark: {
    backgroundColor: '#451a1a',
    borderColor: '#7f1d1d',
  },
  stopButtonText: {
    marginLeft: 8,
    fontSize: 14,
    fontWeight: '500',
    color: '#EF4444',
  },
  stopButtonTextDark: {
    color: '#fca5a5',
  },
});

const RegisterScreen: React.FC = () => {
  // Always call hooks in the same order - context hooks first
  const { register, loading, currentUser } = useAuth();
  const navigation = useNavigation();
  
  // State hooks
  const [isLoading, setIsLoading] = useState(false);
  const [isResendingEmail, setIsResendingEmail] = useState(false);
  
  // Get dark mode - always call the hook
  const { darkMode } = useApp();
  
  // Get Ormoc barangays
  const { ormocBarangays } = useOrmocBarangays();
  
  // Form data state
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    confirmPassword: '',
    firstName: '',
    lastName: '',
    phone: '',
    role: 'personal' as 'personal',
    // Address fields
    province: 'Leyte',
    city: 'Ormoc City',
    barangay: '',
    houseBuildingStreet: '',
    // Personal fields
    gender: 'other' as 'male' | 'female' | 'other'
  });
  
  // UI state
  const [currentStep] = useState(1);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [phoneError, setPhoneError] = useState('');
  const [isPhoneValid, setIsPhoneValid] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [acceptedPrivacy, setAcceptedPrivacy] = useState(false);
  const [isValidatingEmail, setIsValidatingEmail] = useState(false);
  const [emailValidationTimeout, setEmailValidationTimeout] = useState<ReturnType<typeof setTimeout> | null>(null);
  const [isEmailVerified, setIsEmailVerified] = useState(false);
  const [isSendingVerification, setIsSendingVerification] = useState(false);
  const [verificationSent, setVerificationSent] = useState(false);
  const [verificationCheckInterval, setVerificationCheckInterval] = useState<ReturnType<typeof setInterval> | null>(null);
  const [showVerificationMessage, setShowVerificationMessage] = useState(false);
  const [verificationCheckCount, setVerificationCheckCount] = useState(0);
  const [showGenderModal, setShowGenderModal] = useState(false);
  
  // Error states for required fields
  const [fieldErrors, setFieldErrors] = useState<{[key: string]: string}>({});
  const [showFieldErrors, setShowFieldErrors] = useState(false);
  
  // Barangay search state
  const [barangaySearchTerm, setBarangaySearchTerm] = useState('');
  const [isBarangayDropdownOpen, setIsBarangayDropdownOpen] = useState(false);
  const barangayDropdownRef = useRef<View>(null);
  
  // Gender dropdown state
  
  const totalSteps = 1;

  // Cleanup timeout and interval on unmount
  useEffect(() => {
    return () => {
      if (emailValidationTimeout) {
        clearTimeout(emailValidationTimeout);
      }
      if (verificationCheckInterval) {
        clearInterval(verificationCheckInterval);
        setVerificationCheckInterval(null);
      }
    };
  }, [emailValidationTimeout, verificationCheckInterval]);

  // Debug effect to track verification state changes
  useEffect(() => {
    console.log('Verification state changed - verificationSent:', verificationSent, 'isEmailVerified:', isEmailVerified, 'showVerificationMessage:', showVerificationMessage);
  }, [verificationSent, isEmailVerified, showVerificationMessage]);

  // Prevent automatic navigation to HomeScreen when user is logged in during registration
  useEffect(() => {
    const currentUser = auth.currentUser;
    if (currentUser && showVerificationMessage && !isEmailVerified) {
      console.log('User logged in but verification message should be shown, preventing navigation');
      // Don't navigate automatically - let the verification message show
    }
  }, [showVerificationMessage, isEmailVerified]);

  // Note: AppNavigator will automatically handle navigation when isAuthenticated becomes true
  // No manual navigation needed here - the conditional rendering in AppNavigator handles stack switching

  // Gender options
  const genderOptions = [
    { value: 'male', label: 'Male' },
    { value: 'female', label: 'Female' },
    { value: 'other', label: 'Other' }
  ];


  // Utility functions
  const validatePhoneNumber = (phone: string): boolean => {
    const cleanPhone = phone.replace(/\D/g, '');
    const mobilePattern = /^9\d{9}$/;
    const landlinePattern = /^[2-9]\d{8}$/;
    return mobilePattern.test(cleanPhone) || landlinePattern.test(cleanPhone);
  };

  const checkEmailExists = async (email: string): Promise<boolean> => {
    try {
      console.log('Checking if email exists:', email);
      
      // Use fetchSignInMethodsForEmail to check if email exists
      const signInMethods = await fetchSignInMethodsForEmail(auth, email);
      console.log('Sign-in methods for email:', signInMethods);
      const exists = signInMethods.length > 0;
      console.log('Email exists:', exists);
      return exists;
    } catch (error: any) {
      console.error('Error checking email existence:', error);
      
      // If fetchSignInMethodsForEmail fails, we need to handle different error cases
      if (error.code === 'auth/invalid-email') {
        console.log('Invalid email format');
        return false; // Invalid email format, allow user to correct it
      } else if (error.code === 'auth/too-many-requests') {
        console.log('Too many requests, assuming email exists to be safe');
        return true; // Rate limited, assume email exists to prevent spam
      } else {
        // For other errors, assume email doesn't exist to allow registration
        console.log('Unknown error, assuming email does not exist');
        return false;
      }
    }
  };

  const formatPhoneNumber = (phone: string): string => {
    const cleanPhone = phone.replace(/\D/g, '');
    if (cleanPhone.startsWith('63')) {
      return cleanPhone.substring(2);
    }
    if (cleanPhone.startsWith('0')) {
      return cleanPhone.substring(1);
    }
    return cleanPhone;
  };

  // Helper functions for field validation and error management
  const setFieldError = (field: string, error: string) => {
    setFieldErrors(prev => ({
      ...prev,
      [field]: error
    }));
  };

  const clearFieldError = (field: string) => {
    setFieldErrors(prev => {
      const newErrors = { ...prev };
      delete newErrors[field];
      return newErrors;
    });
  };

  const hasFieldError = (field: string): boolean => {
    return showFieldErrors && !!fieldErrors[field];
  };

  const getFieldError = (field: string): string => {
    return showFieldErrors ? fieldErrors[field] || '' : '';
  };

  const isFieldEmpty = (field: string): boolean => {
    const value = formData[field as keyof typeof formData];
    return !value || (typeof value === 'string' && value.trim() === '');
  };

  // Event handlers
  const handleInputChange = (field: string, value: string) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
    
    // Clear field error when user starts typing
    if (fieldErrors[field]) {
      clearFieldError(field);
    }

    // Debounced email validation
    if (field === 'email' && value.trim() !== '') {
      // Clear existing timeout
      if (emailValidationTimeout) {
        clearTimeout(emailValidationTimeout);
      }

      // Set new timeout for email validation
      const timeout = setTimeout(async () => {
        if (value.trim() !== '' && /\S+@\S+\.\S+/.test(value)) {
          try {
            const emailExists = await checkEmailExists(value);
            if (emailExists) {
              setFieldError('email', 'This email address is already registered');
            }
          } catch (error) {
            // Silently handle validation errors during typing
            console.log('Email validation error during typing:', error);
          }
        }
      }, 1000); // 1 second delay

      setEmailValidationTimeout(timeout);
    }
  };

  const handlePhoneChange = (field: string, value: string) => {
    const formattedPhone = formatPhoneNumber(value);
    
    setFormData(prev => ({
      ...prev,
      [field]: formattedPhone
    }));

    // Clear field error when user starts typing
    if (fieldErrors[field]) {
      clearFieldError(field);
    }

    // Real-time validation for phone fields
    if (field === 'phone') {
      if (formattedPhone.length > 0) {
        const isValid = validatePhoneNumber(formattedPhone);
        setIsPhoneValid(isValid);
        
        if (!isValid && formattedPhone.length >= 3) {
          setPhoneError('Please enter a valid Philippine phone number (e.g., 9123456789)');
        } else {
          setPhoneError('');
        }
      } else {
        setIsPhoneValid(false);
        setPhoneError('');
      }
    }
  };

  const handleBarangaySelect = (barangayName: string) => {
    setFormData(prev => ({
      ...prev,
      barangay: `Barangay ${barangayName}`
    }));
    setBarangaySearchTerm('');
    setIsBarangayDropdownOpen(false);
    
    // Clear barangay error when user selects a barangay
    if (fieldErrors['barangay']) {
      clearFieldError('barangay');
    }
  };

  const handleBarangayInputChange = (value: string) => {
    setFormData(prev => ({
      ...prev,
      barangay: value
    }));
    
    // Clear barangay error when user starts typing
    if (fieldErrors['barangay']) {
      clearFieldError('barangay');
    }
    
    const searchTerm = value.toLowerCase().startsWith('barangay') 
      ? value.toLowerCase().replace('barangay', '').trim()
      : value.toLowerCase();
    
    setBarangaySearchTerm(searchTerm);
    setIsBarangayDropdownOpen(true);
  };

  const handleBarangayInputFocus = () => {
    setIsBarangayDropdownOpen(true);
    // If no search term, show all barangays
    if (!barangaySearchTerm) {
      setBarangaySearchTerm('');
    }
  };

  const handleGenderSelect = (gender: string) => {
    setFormData(prev => ({
      ...prev,
      gender: gender as 'male' | 'female' | 'other'
    }));
    setShowGenderModal(false);
    
    // Clear gender error when user selects a gender
    if (fieldErrors['gender']) {
      clearFieldError('gender');
    }
  };

  const handleGenderModalOpen = () => {
    setShowGenderModal(true);
  };

  const handleGenderModalClose = () => {
    setShowGenderModal(false);
  };



  const sendVerificationEmail = async () => {
    try {
      setIsSendingVerification(true);
      
      // First, create a temporary user to send verification email
      const userCredential = await createUserWithEmailAndPassword(auth, formData.email, formData.password);
      const user = userCredential.user;
      
      // Send email verification
      await sendEmailVerification(user);
      
      setVerificationSent(true);
      Alert.alert(
        'Verification Email Sent', 
        'Please check your email and click the verification link. We will automatically detect when your email is verified.',
        [{ text: 'OK' }]
      );
      
      // Start checking verification status
      startVerificationChecking();
      
    } catch (error: any) {
      console.error('Send verification email error:', error);
      
      if (error.code === 'auth/email-already-in-use') {
        Alert.alert(
          'Email Already Registered', 
          'This email address is already registered. Please use a different email or try signing in instead.'
        );
        setFieldError('email', 'This email address is already registered');
      } else if (error.code === 'auth/weak-password') {
        Alert.alert(
          'Weak Password', 
          'The password is too weak. Please choose a stronger password with at least 6 characters.'
        );
        setFieldError('password', 'Password is too weak');
      } else if (error.code === 'auth/invalid-email') {
        Alert.alert(
          'Invalid Email', 
          'Please enter a valid email address.'
        );
        setFieldError('email', 'Please enter a valid email address');
      } else {
        Alert.alert('Error', 'Failed to send verification email. Please try again.');
      }
    } finally {
      setIsSendingVerification(false);
    }
  };

  const startVerificationChecking = () => {
    // Clear any existing interval
    if (verificationCheckInterval) {
      clearInterval(verificationCheckInterval);
    }

    // Start checking verification status every 3 seconds
    const interval = setInterval(async () => {
      try {
        // Get current user from Firebase Auth
        const currentUser = auth.currentUser;
        if (currentUser) {
          // Reload user to get latest verification status
          await currentUser.reload();
          const isVerified = currentUser.emailVerified;
          setIsEmailVerified(isVerified);
          
          if (isVerified) {
            clearInterval(interval);
            setVerificationCheckInterval(null);
            Alert.alert(
              'Email Verified!', 
              'Your email has been successfully verified. You can now proceed to the next step.',
              [{ text: 'Continue', onPress: async () => {
                // Clear the temporary user and allow registration to proceed
                await auth.signOut();
              }}]
            );
          }
        } else {
          console.log('No current user found, stopping verification check');
          clearInterval(interval);
          setVerificationCheckInterval(null);
        }
      } catch (error) {
        console.error('Error checking verification status:', error);
      }
    }, 3000);

    setVerificationCheckInterval(interval);
  };


  const startVerificationCheckingAfterRegistration = () => {
    // Clear any existing interval
    if (verificationCheckInterval) {
      clearInterval(verificationCheckInterval);
    }

    // Reset check count
    setVerificationCheckCount(0);

    // Start checking verification status every 3 seconds
    const interval = setInterval(async () => {
      try {
        // Increment check count
        setVerificationCheckCount(prev => {
          const newCount = prev + 1;
          
          // Stop checking after 3 minutes (60 checks at 3-second intervals)
          if (newCount >= 60) {
            console.log('Stopping verification check after 3 minutes');
            clearInterval(interval);
            setVerificationCheckInterval(null);
            return newCount;
          }
          
          return newCount;
        });

        // Get current user from Firebase Auth
        const currentUser = auth.currentUser;
        if (!currentUser) {
          console.log('No current user found, stopping verification check');
          clearInterval(interval);
          setVerificationCheckInterval(null);
          return;
        }

        console.log(`Checking verification status for user: ${currentUser.uid} (check #${verificationCheckCount + 1})`);
        
        // Force reload user to get latest verification status
        await currentUser.reload();
        
        // Get fresh user data after reload
        const freshUser = auth.currentUser;
        if (!freshUser) {
          console.log('No fresh user found after reload');
          return;
        }

        const isVerified = freshUser.emailVerified;
        console.log('Fresh verification status after reload:', isVerified);
        console.log('User email:', freshUser.email);
        
        setIsEmailVerified(isVerified);
        
        if (isVerified) {
          console.log('Email verified! Showing success alert');
          clearInterval(interval);
          setVerificationCheckInterval(null);
          setIsEmailVerified(true);
          
          // Update user document in Firestore to mark email as verified
          try {
            await setDoc(doc(db, 'users', freshUser.uid), {
              emailVerified: true,
              updatedAt: new Date()
            }, { merge: true });
            console.log('User document updated with email verification status');
          } catch (firestoreError) {
            console.error('Error updating user document:', firestoreError);
          }
          
          Alert.alert(
            'Email Verified!', 
            'Your email has been successfully verified. Welcome to BrgyRESRV!',
            [{ text: 'Continue', onPress: async () => {
              try {
                // Force refresh of user data in FirebaseService
                const firebaseUser = auth.currentUser;
                if (firebaseUser) {
                  await firebaseUser.reload();
                  console.log('User reloaded after email verification');
                  
                  // Reload Firestore user data to ensure AuthContext has latest info
                  const userDoc = await getDoc(doc(db, 'users', firebaseUser.uid));
                  if (userDoc.exists()) {
                    // Trigger FirebaseService auth listener update by calling getCurrentUser
                    // The auth listener in FirebaseService will automatically update
                    console.log('User document refreshed, AppNavigator will handle navigation automatically');
                  }
                }
                
                // AppNavigator will automatically switch to MainStack when isAuthenticated is true
                // No manual navigation needed - the conditional rendering in AppNavigator handles it
              } catch (error) {
                console.error('Error during email verification confirmation:', error);
                // AppNavigator will still handle navigation based on auth state
              }
            }}]
          );
        }
      } catch (error) {
        console.error('Error checking verification status:', error);
        
        // If there's a persistent error, stop checking after 10 attempts
        if (verificationCheckCount >= 10) {
          console.log('Too many errors, stopping verification check');
          clearInterval(interval);
          setVerificationCheckInterval(null);
        }
      }
    }, 3000); // Check every 3 seconds

    setVerificationCheckInterval(interval);
  };

  const handleResendEmailVerification = async () => {
    try {
      setIsResendingEmail(true);
      const currentUser = auth.currentUser;
      if (currentUser) {
        await sendEmailVerification(currentUser);
        Alert.alert('Success', 'Verification email sent successfully!');
      } else {
        Alert.alert('Error', 'No user found. Please try registering again.');
      }
    } catch (error: any) {
      console.error('Email verification error:', error);
      Alert.alert('Error', 'Failed to resend verification email. Please try again.');
    } finally {
      setIsResendingEmail(false);
    }
  };

  const stopVerificationChecking = () => {
    if (verificationCheckInterval) {
      clearInterval(verificationCheckInterval);
      setVerificationCheckInterval(null);
      console.log('Verification checking stopped manually');
    }
  };

  const handleManualVerificationCheck = async () => {
    try {
      const currentUser = auth.currentUser;
      if (!currentUser) {
        console.log('Manual check - No current user found');
        Alert.alert('Error', 'No user found. Please try registering again.');
        return;
      }

      console.log('Manual verification check - reloading user...');
      await currentUser.reload();
      
      const freshUser = auth.currentUser;
      if (!freshUser) {
        console.log('Manual check - No fresh user found after reload');
        Alert.alert('Error', 'Unable to check verification status. Please try again.');
        return;
      }

      const isVerified = freshUser.emailVerified;
      console.log('Manual check - verification status:', isVerified);
      console.log('Manual check - User email:', freshUser.email);
      
      setIsEmailVerified(isVerified);
      
      if (isVerified) {
        console.log('Manual check - Email verified! Updating Firestore...');
        
        // Update Firestore document
        try {
          await setDoc(doc(db, 'users', freshUser.uid), {
            emailVerified: true,
            updatedAt: new Date()
          }, { merge: true });
          console.log('Manual check - User document updated successfully');
        } catch (firestoreError) {
          console.error('Manual check - Error updating user document:', firestoreError);
        }
        
        Alert.alert(
          'Email Verified!', 
          'Your email has been successfully verified. Welcome to BrgyRESRV!',
          [{ text: 'Continue', onPress: async () => {
            try {
              // Force refresh of user data in FirebaseService
              const firebaseUser = auth.currentUser;
              if (firebaseUser) {
                await firebaseUser.reload();
                console.log('Manual check - User reloaded after email verification');
                
                // Reload Firestore user data to ensure AuthContext has latest info
                const userDoc = await getDoc(doc(db, 'users', firebaseUser.uid));
                if (userDoc.exists()) {
                  // Trigger FirebaseService auth listener update
                  console.log('Manual check - User document refreshed, AppNavigator will handle navigation automatically');
                }
              }
              
              // AppNavigator will automatically switch to MainStack when isAuthenticated is true
              // No manual navigation needed - the conditional rendering in AppNavigator handles it
            } catch (error) {
              console.error('Manual check - Error during email verification confirmation:', error);
              // AppNavigator will still handle navigation based on auth state
            }
          }}]
        );
      } else {
        Alert.alert(
          'Not Verified Yet', 
          'Your email is not verified yet. Please check your email and click the verification link.',
          [{ text: 'OK' }]
        );
      }
    } catch (error: any) {
      console.error('Manual verification check error:', error);
      Alert.alert('Error', 'Failed to check verification status. Please try again.');
    }
  };

  // Validation functions
  const validateStep1 = () => {
    // Since we only have personal accounts now, this step is always valid
    return true;
  };

  const validateAllFields = async () => {
    setShowFieldErrors(true);
    let hasErrors = false;
    
    // Clear previous errors
    setFieldErrors({});
    
    // Validate Step 1 fields
    if (!formData.firstName || formData.firstName.trim() === '') {
      setFieldError('firstName', 'First name is required');
      hasErrors = true;
    }
    
    if (!formData.lastName || formData.lastName.trim() === '') {
      setFieldError('lastName', 'Last name is required');
      hasErrors = true;
    }
    
    if (!formData.barangay || formData.barangay.trim() === '') {
      setFieldError('barangay', 'Please select a barangay');
      hasErrors = true;
    }
    
    if (!formData.houseBuildingStreet || formData.houseBuildingStreet.trim() === '') {
      setFieldError('houseBuildingStreet', 'House/building street is required');
      hasErrors = true;
    }
    
    if (!formData.gender || formData.gender.trim() === '') {
      setFieldError('gender', 'Please select your gender');
      hasErrors = true;
    }
    
    // Validate Step 2 fields
    if (!formData.email || formData.email.trim() === '') {
      setFieldError('email', 'Email address is required');
      hasErrors = true;
    } else if (!/\S+@\S+\.\S+/.test(formData.email)) {
      setFieldError('email', 'Please enter a valid email address');
      hasErrors = true;
    }
    
    if (!formData.phone || formData.phone.trim() === '') {
      setFieldError('phone', 'Phone number is required');
      hasErrors = true;
    } else if (!validatePhoneNumber(formData.phone)) {
      setFieldError('phone', 'Please enter a valid Philippine phone number (e.g., 9123456789)');
      hasErrors = true;
    }
    
    if (!formData.password || formData.password.trim() === '') {
      setFieldError('password', 'Password is required');
      hasErrors = true;
    } else if (formData.password.length < 6) {
      setFieldError('password', 'Password must be at least 6 characters long');
      hasErrors = true;
    }
    
    if (!formData.confirmPassword || formData.confirmPassword.trim() === '') {
      setFieldError('confirmPassword', 'Please confirm your password');
      hasErrors = true;
    } else if (formData.password !== formData.confirmPassword) {
      setFieldError('confirmPassword', 'Passwords do not match');
      hasErrors = true;
    }
    
    if (!acceptedTerms) {
      setFieldError('terms', 'Please accept the Terms and Conditions');
      hasErrors = true;
    }
    
    if (!acceptedPrivacy) {
      setFieldError('privacy', 'Please accept the Data Privacy Policy');
      hasErrors = true;
    }
    
    if (hasErrors) {
      Alert.alert('Required Fields', 'Please fill in all required fields and accept the terms');
      return false;
    }

    // Check if email already exists
    try {
      setIsValidatingEmail(true);
      console.log('Validating email:', formData.email);
      const emailExists = await checkEmailExists(formData.email);
      console.log('Email validation result:', emailExists);
      if (emailExists) {
        console.log('Email already exists, blocking registration');
        setFieldError('email', 'This email address is already registered');
        Alert.alert('Email Already Registered', 'This email address is already registered. Please use a different email or try signing in instead.');
        return false;
      }
      console.log('Email is available, allowing registration');
    } catch (error: any) {
      console.error('Error validating email:', error);
      // Don't block registration if email validation fails
      // Let Firebase handle the email validation during actual registration
      console.log('Email validation failed, proceeding with registration - Firebase will handle validation');
    } finally {
      setIsValidatingEmail(false);
    }
    
    return true;
  };

  // Step navigation (no longer needed for single step, but keeping for potential future use)

  const handleRegister = async () => {
    try {
      setIsLoading(true);
      
      const userData = {
        email: formData.email,
        password: formData.password,
        firstName: formData.firstName,
        lastName: formData.lastName,
        phone: formData.phone,
        role: formData.role,
        // Address information
        address: {
          province: formData.province,
          city: formData.city,
          barangay: formData.barangay,
          houseBuildingStreet: formData.houseBuildingStreet
        },
        // Personal information
        gender: formData.gender
      };

      // Create account directly with Firebase instead of using AuthContext register
      // This prevents automatic login and navigation
      const userCredential = await createUserWithEmailAndPassword(auth, userData.email, userData.password);
      const firebaseUser = userCredential.user;
      
      // Update Firebase Auth profile
      await updateProfile(firebaseUser, {
        displayName: `${userData.firstName} ${userData.lastName}`
      });

      // Send email verification
      await sendEmailVerification(firebaseUser);

      // Create user document in Firestore
      const userDocData = {
        uid: firebaseUser.uid,
        email: userData.email,
        name: `${userData.firstName} ${userData.lastName}`,
        firstName: userData.firstName,
        lastName: userData.lastName,
        phone: userData.phone,
        role: userData.role,
        address: userData.address,
        gender: userData.gender,
        createdAt: new Date(),
        emailVerified: false,
        isActive: true
      };

      // Save user data to Firestore
      await setDoc(doc(db, 'users', firebaseUser.uid), userDocData);

      console.log('Registration successful, user:', firebaseUser);
      
      // Auto-apply new user vouchers after successful registration
      try {
        console.log('🎫 Auto-applying new user vouchers for:', firebaseUser.uid, 'with role:', userData.role);
        await firebaseService.autoApplyNewUserVouchers(firebaseUser.uid, userData.role);
        console.log('✅ New user vouchers auto-applied successfully');
      } catch (voucherError) {
        console.warn('⚠️ Could not auto-apply new user vouchers (non-critical):', voucherError);
        // Don't throw error here as registration was successful
      }
      
      // Account created successfully - show verification message
      console.log('Account created successfully, showing verification message');
      setVerificationSent(true);
      setShowVerificationMessage(true);
      console.log('verificationSent set to true, showVerificationMessage set to true');
      
      // Start checking verification status
      startVerificationCheckingAfterRegistration();
      
    } catch (error: any) {
      console.error('Registration error:', error);
      
      // Handle specific Firebase auth errors
      if (error.code === 'auth/email-already-in-use') {
        Alert.alert(
          'Email Already Registered', 
          'This email address is already registered. Please use a different email or try signing in instead.'
        );
        // Stay on current step to allow user to change email
        setFieldError('email', 'This email address is already registered');
      } else if (error.code === 'auth/weak-password') {
        Alert.alert(
          'Weak Password', 
          'The password is too weak. Please choose a stronger password with at least 6 characters.'
        );
        setFieldError('password', 'Password is too weak');
      } else if (error.code === 'auth/invalid-email') {
        Alert.alert(
          'Invalid Email', 
          'Please enter a valid email address.'
        );
        setFieldError('email', 'Please enter a valid email address');
      } else if (error.code === 'auth/network-request-failed') {
        Alert.alert(
          'Network Error', 
          'Please check your internet connection and try again.'
        );
      } else {
        Alert.alert('Registration Failed', error.message || 'An error occurred during registration. Please try again.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  // Filter barangays based on search term
  const filteredBarangays = ormocBarangays.filter(barangay => {
    const searchTerm = barangaySearchTerm.toLowerCase();
    const barangayName = barangay.name.toLowerCase();
    return barangayName.includes(searchTerm);
  });


  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView contentContainerStyle={styles.scrollContainer}>
          <LinearGradient
            colors={['#3B82F6', '#2563EB']}
            style={styles.header}
          >
            <TouchableOpacity
              style={styles.backButtonHeader}
              onPress={() => navigation.navigate('Login' as never)}
              activeOpacity={0.7}
            >
              <Icon name="arrow-back" size={24} color="#FFFFFF" />
            </TouchableOpacity>
            <View style={styles.logoContainer}>
              <View style={styles.logoIcon}>
                <Image 
                  source={require('../../assets/images/logo-removebg-preview.png')} 
                  style={styles.logoImage}
                  resizeMode="contain"
                />
              </View>
              <Text style={styles.logoText}>BrgyRESRV</Text>
              <Text style={styles.logoSubtext}>Gymnasium Booking</Text>
            </View>
          </LinearGradient>

                      <TouchableWithoutFeedback onPress={() => {
                        setIsBarangayDropdownOpen(false);
                      }}>
                        <View style={[styles.formContainer, darkMode && styles.formContainerDark]}>
                          <Text style={[styles.title, darkMode && styles.titleDark]}>
                            Create Account
                          </Text>
                          <Text style={[styles.subtitle, darkMode && styles.subtitleDark]}>
                            Create your account to get started
                          </Text>

                          {/* Registration Form */}
                          {!showVerificationMessage && (
                            <View style={styles.stepContent}>
                              {/* Personal Information Section */}
                              <View style={styles.sectionContainer}>
                  <Text style={[styles.sectionTitle, darkMode && styles.sectionTitleDark]}>
                    Personal Information
                  </Text>
                  
                  {/* Name Fields */}
                  <View style={styles.inputContainer}>
                    <Text style={[styles.label, darkMode && styles.labelDark]}>First Name *</Text>
                    <View style={[
                      styles.inputWrapper, 
                      darkMode && styles.inputWrapperDark,
                      hasFieldError('firstName') && styles.inputWrapperError,
                      hasFieldError('firstName') && darkMode && styles.inputWrapperErrorDark
                    ]}>
                      <Icon name="person" size={20} color="#9CA3AF" style={styles.inputIcon} />
                      <TextInput
                        style={[styles.input, darkMode && styles.inputDark]}
                        value={formData.firstName}
                        onChangeText={(value) => handleInputChange('firstName', value)}
                        placeholder="Enter first name"
                        placeholderTextColor="#9CA3AF"
                        autoCapitalize="words"
                      />
                    </View>
                    {getFieldError('firstName') && (
                      <Text style={styles.errorText}>{getFieldError('firstName')}</Text>
                    )}
                  </View>

                  <View style={styles.inputContainer}>
                    <Text style={[styles.label, darkMode && styles.labelDark]}>Last Name *</Text>
                    <View style={[
                      styles.inputWrapper, 
                      darkMode && styles.inputWrapperDark,
                      hasFieldError('lastName') && styles.inputWrapperError,
                      hasFieldError('lastName') && darkMode && styles.inputWrapperErrorDark
                    ]}>
                      <Icon name="person" size={20} color="#9CA3AF" style={styles.inputIcon} />
                      <TextInput
                        style={[styles.input, darkMode && styles.inputDark]}
                        value={formData.lastName}
                        onChangeText={(value) => handleInputChange('lastName', value)}
                        placeholder="Enter last name"
                        placeholderTextColor="#9CA3AF"
                        autoCapitalize="words"
                      />
                    </View>
                    {getFieldError('lastName') && (
                      <Text style={styles.errorText}>{getFieldError('lastName')}</Text>
                    )}
                  </View>

                  {/* Gender Field */}
                  <View style={styles.inputContainer}>
                    <Text style={[styles.label, darkMode && styles.labelDark]}>Gender *</Text>
                    <TouchableOpacity 
                      style={[
                        styles.inputWrapper, 
                        darkMode && styles.inputWrapperDark,
                        hasFieldError('gender') && styles.inputWrapperError,
                        hasFieldError('gender') && darkMode && styles.inputWrapperErrorDark
                      ]}
                      onPress={handleGenderModalOpen}
                      activeOpacity={0.7}
                    >
                      <Icon name="person" size={20} color="#9CA3AF" style={styles.inputIcon} />
                      <Text style={[
                        styles.dateText, 
                        darkMode && styles.dateTextDark,
                        !formData.gender && styles.placeholderText
                      ]}>
                        {formData.gender ? genderOptions.find(opt => opt.value === formData.gender)?.label : 'Select gender'}
                      </Text>
                      <Icon name="keyboard-arrow-down" size={20} color="#9CA3AF" />
                    </TouchableOpacity>
                    
                    {getFieldError('gender') && (
                      <Text style={styles.errorText}>{getFieldError('gender')}</Text>
                    )}
                  </View>
                </View>

                {/* Address Section */}
                <View style={styles.sectionContainer}>
                  <Text style={[styles.sectionTitle, darkMode && styles.sectionTitleDark]}>
                    Address Information
                  </Text>
                  
                  {/* Province and City (Fixed) */}
                  <View style={styles.inputRow}>
                    <View style={styles.inputContainerRow}>
                      <Text style={[styles.label, darkMode && styles.labelDark]}>Province</Text>
                      <View style={[styles.inputWrapper, styles.disabledInput, darkMode && styles.inputWrapperDark]}>
                        <Text style={[styles.input, styles.disabledText, darkMode && styles.inputDark]}>
                          {formData.province}
                        </Text>
                      </View>
                    </View>
                    <View style={styles.inputContainerRow}>
                      <Text style={[styles.label, darkMode && styles.labelDark]}>City</Text>
                      <View style={[styles.inputWrapper, styles.disabledInput, darkMode && styles.inputWrapperDark]}>
                        <Text style={[styles.input, styles.disabledText, darkMode && styles.inputDark]}>
                          {formData.city}
                        </Text>
                      </View>
                    </View>
                  </View>

                  {/* Barangay Selection */}
            <View style={styles.inputContainer}>
                    <Text style={[styles.label, darkMode && styles.labelDark]}>Barangay *</Text>
              <View style={[
                styles.inputWrapper, 
                darkMode && styles.inputWrapperDark,
                hasFieldError('barangay') && styles.inputWrapperError,
                hasFieldError('barangay') && darkMode && styles.inputWrapperErrorDark
              ]}>
                      <Icon name="location-on" size={20} color="#9CA3AF" style={styles.inputIcon} />
                <TextInput
                  style={[styles.input, darkMode && styles.inputDark]}
                        value={formData.barangay}
                        onChangeText={handleBarangayInputChange}
                        placeholder={`Search or select barangay... (${ormocBarangays.length} available)`}
                  placeholderTextColor="#9CA3AF"
                        onFocus={handleBarangayInputFocus}
                      />
                      <TouchableOpacity onPress={() => setIsBarangayDropdownOpen(!isBarangayDropdownOpen)}>
                        <Icon 
                          name={isBarangayDropdownOpen ? "keyboard-arrow-up" : "keyboard-arrow-down"} 
                          size={20} 
                          color="#9CA3AF" 
                        />
                      </TouchableOpacity>
              </View>
              {getFieldError('barangay') && (
                <Text style={styles.errorText}>{getFieldError('barangay')}</Text>
              )}
                    
                    {/* Barangay Dropdown */}
                    {isBarangayDropdownOpen && (
                      <View style={[styles.dropdown, darkMode && styles.dropdownDark]}>
                        {filteredBarangays.length > 0 ? (
                          <ScrollView
                            style={styles.dropdownList}
                            showsVerticalScrollIndicator={false}
                            keyboardShouldPersistTaps="handled"
                            nestedScrollEnabled={true}
                          >
                            {filteredBarangays.map((item) => (
                              <TouchableOpacity
                                key={item.code}
                                style={[styles.dropdownItem, darkMode && styles.dropdownItemDark]}
                                onPress={() => handleBarangaySelect(item.name)}
                                activeOpacity={0.7}
                              >
                                <Text style={[styles.dropdownItemText, darkMode && styles.dropdownItemTextDark]}>
                                  Barangay {item.name}
                                </Text>
                              </TouchableOpacity>
                            ))}
                          </ScrollView>
                        ) : (
                          <View style={[styles.dropdownItem, darkMode && styles.dropdownItemDark]}>
                            <Text style={[styles.dropdownItemText, darkMode && styles.dropdownItemTextDark]}>
                              {barangaySearchTerm ? `No barangays found for "${barangaySearchTerm}"` : 'No barangays available'}
                            </Text>
                          </View>
                        )}
                      </View>
                    )}
            </View>

                  {/* House/Building Street */}
            <View style={styles.inputContainer}>
                    <Text style={[styles.label, darkMode && styles.labelDark]}>House/Building Street Name *</Text>
                    <View style={[
                      styles.inputWrapper, 
                      darkMode && styles.inputWrapperDark,
                      hasFieldError('houseBuildingStreet') && styles.inputWrapperError,
                      hasFieldError('houseBuildingStreet') && darkMode && styles.inputWrapperErrorDark
                    ]}>
                      <Icon name="home" size={20} color="#9CA3AF" style={styles.inputIcon} />
                      <TextInput
                        style={[styles.input, darkMode && styles.inputDark]}
                        value={formData.houseBuildingStreet}
                        onChangeText={(value) => handleInputChange('houseBuildingStreet', value)}
                        placeholder="Enter house/building and street name"
                        placeholderTextColor="#9CA3AF"
                      />
                    </View>
                    {getFieldError('houseBuildingStreet') && (
                      <Text style={styles.errorText}>{getFieldError('houseBuildingStreet')}</Text>
                    )}
                  </View>
                </View>

                {/* Contact Details Section */}
                <View style={styles.sectionContainer}>
                  <Text style={[styles.sectionTitle, darkMode && styles.sectionTitleDark]}>
                    Contact Details & Security
                  </Text>
                  
                  {/* Email */}
            <View style={styles.inputContainer}>
              <Text style={[styles.label, darkMode && styles.labelDark]}>Email Address *</Text>
              <View style={[
                styles.inputWrapper, 
                darkMode && styles.inputWrapperDark,
                hasFieldError('email') && styles.inputWrapperError,
                hasFieldError('email') && darkMode && styles.inputWrapperErrorDark
              ]}>
                <Icon name="email" size={20} color="#9CA3AF" style={styles.inputIcon} />
                <TextInput
                  style={[styles.input, darkMode && styles.inputDark]}
                  value={formData.email}
                  onChangeText={(value) => handleInputChange('email', value)}
                  placeholder="Enter email address"
                  placeholderTextColor="#9CA3AF"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                />
              </View>
              {getFieldError('email') && (
                <Text style={styles.errorText}>{getFieldError('email')}</Text>
              )}
            </View>

                {/* Phone */}
                <View style={styles.inputContainer}>
                  <Text style={[styles.label, darkMode && styles.labelDark]}>Phone Number *</Text>
                  <View style={[
                    styles.inputWrapper, 
                    darkMode && styles.inputWrapperDark,
                    (hasFieldError('phone') || phoneError) && styles.inputWrapperError,
                    (hasFieldError('phone') || phoneError) && darkMode && styles.inputWrapperErrorDark
                  ]}>
                    <View style={styles.phonePrefix}>
                      <Text style={styles.phonePrefixText}>🇵🇭 +63</Text>
                    </View>
                    <TextInput
                      style={[styles.input, styles.phoneInput, darkMode && styles.inputDark]}
                      value={formData.phone}
                      onChangeText={(value) => handlePhoneChange('phone', value)}
                      placeholder="9123456789"
                      placeholderTextColor="#9CA3AF"
                      keyboardType="phone-pad"
                      maxLength={10}
                    />
                    {formData.phone.length > 0 && (
                      <Icon 
                        name={isPhoneValid ? "check-circle" : "error"} 
                        size={20} 
                        color={isPhoneValid ? "#10B981" : "#EF4444"} 
                      />
                    )}
                  </View>
                  {(getFieldError('phone') || phoneError) && (
                    <Text style={styles.errorText}>{getFieldError('phone') || phoneError}</Text>
                  )}
                  {formData.phone.length === 0 && !getFieldError('phone') && (
                    <Text style={[styles.helpText, darkMode && styles.helpTextDark]}>
                      Mobile: 09XXXXXXXXX | Landline: 0XX-XXX-XXXX
                    </Text>
                  )}
                </View>

                {/* Password Fields */}
            <View style={styles.inputContainer}>
              <Text style={[styles.label, darkMode && styles.labelDark]}>Password *</Text>
              <View style={[
                styles.inputWrapper, 
                darkMode && styles.inputWrapperDark,
                hasFieldError('password') && styles.inputWrapperError,
                hasFieldError('password') && darkMode && styles.inputWrapperErrorDark
              ]}>
                <Icon name="lock" size={20} color="#9CA3AF" style={styles.inputIcon} />
                <TextInput
                  style={[styles.input, darkMode && styles.inputDark]}
                  value={formData.password}
                  onChangeText={(value) => handleInputChange('password', value)}
                  placeholder="Enter password"
                  placeholderTextColor="#9CA3AF"
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                />
                <TouchableOpacity onPress={() => setShowPassword(!showPassword)}>
                  <Icon name={showPassword ? "visibility-off" : "visibility"} size={20} color="#9CA3AF" />
                </TouchableOpacity>
              </View>
              {getFieldError('password') && (
                <Text style={styles.errorText}>{getFieldError('password')}</Text>
              )}
            </View>

            <View style={styles.inputContainer}>
              <Text style={[styles.label, darkMode && styles.labelDark]}>Confirm Password *</Text>
              <View style={[
                styles.inputWrapper, 
                darkMode && styles.inputWrapperDark,
                hasFieldError('confirmPassword') && styles.inputWrapperError,
                hasFieldError('confirmPassword') && darkMode && styles.inputWrapperErrorDark
              ]}>
                <Icon name="lock" size={20} color="#9CA3AF" style={styles.inputIcon} />
                <TextInput
                  style={[styles.input, darkMode && styles.inputDark]}
                  value={formData.confirmPassword}
                  onChangeText={(value) => handleInputChange('confirmPassword', value)}
                  placeholder="Confirm password"
                  placeholderTextColor="#9CA3AF"
                  secureTextEntry={!showConfirmPassword}
                  autoCapitalize="none"
                />
                <TouchableOpacity onPress={() => setShowConfirmPassword(!showConfirmPassword)}>
                  <Icon name={showConfirmPassword ? "visibility-off" : "visibility"} size={20} color="#9CA3AF" />
                </TouchableOpacity>
              </View>
              {getFieldError('confirmPassword') && (
                <Text style={styles.errorText}>{getFieldError('confirmPassword')}</Text>
              )}
            </View>

                {/* Password Requirements */}
                <View style={[styles.passwordRequirements, darkMode && styles.passwordRequirementsDark]}>
                  <Text style={[styles.passwordRequirementsTitle, darkMode && styles.passwordRequirementsTitleDark]}>
                    Password Requirements:
                  </Text>
                  <View style={styles.passwordRequirement}>
                    <Icon 
                      name={formData.password.length >= 6 ? "check-circle" : "radio-button-unchecked"} 
                      size={16} 
                      color={formData.password.length >= 6 ? "#10B981" : "#9CA3AF"} 
                    />
                    <Text style={[styles.passwordRequirementText, darkMode && styles.passwordRequirementTextDark]}>
                      At least 6 characters
                    </Text>
                  </View>
                  <View style={styles.passwordRequirement}>
                    <Icon 
                      name={formData.password === formData.confirmPassword && formData.password ? "check-circle" : "radio-button-unchecked"} 
                      size={16} 
                      color={formData.password === formData.confirmPassword && formData.password ? "#10B981" : "#9CA3AF"} 
                    />
                    <Text style={[styles.passwordRequirementText, darkMode && styles.passwordRequirementTextDark]}>
                      Passwords match
                    </Text>
                  </View>
                </View>

                {/* Terms and Conditions */}
                <View style={styles.termsContainer}>
            <TouchableOpacity
                    style={styles.checkboxContainer}
                    onPress={() => {
                      setAcceptedTerms(!acceptedTerms);
                      if (fieldErrors['terms']) {
                        clearFieldError('terms');
                      }
                    }}
                  >
                    <Icon 
                      name={acceptedTerms ? "check-box" : "check-box-outline-blank"} 
                      size={20} 
                      color={acceptedTerms ? "#3B82F6" : (hasFieldError('terms') ? "#EF4444" : "#9CA3AF")} 
                    />
                    <Text style={[styles.checkboxText, darkMode && styles.checkboxTextDark]}>
                      I agree to the Terms and Conditions
                    </Text>
                  </TouchableOpacity>
                  {getFieldError('terms') && (
                    <Text style={styles.errorText}>{getFieldError('terms')}</Text>
                  )}
                  
                  <TouchableOpacity 
                    style={styles.checkboxContainer}
                    onPress={() => {
                      setAcceptedPrivacy(!acceptedPrivacy);
                      if (fieldErrors['privacy']) {
                        clearFieldError('privacy');
                      }
                    }}
                  >
                    <Icon 
                      name={acceptedPrivacy ? "check-box" : "check-box-outline-blank"} 
                      size={20} 
                      color={acceptedPrivacy ? "#3B82F6" : (hasFieldError('privacy') ? "#EF4444" : "#9CA3AF")} 
                    />
                    <Text style={[styles.checkboxText, darkMode && styles.checkboxTextDark]}>
                      I agree to the Data Privacy Policy
                    </Text>
                  </TouchableOpacity>
                  {getFieldError('privacy') && (
                    <Text style={styles.errorText}>{getFieldError('privacy')}</Text>
                  )}
                </View>
                              </View>
                              
                              {/* Navigation Buttons */}
                              <View style={styles.navigationContainer}>
                                <View style={styles.buttonRow}>
                                  <TouchableOpacity
                                    style={[styles.navButton, styles.backButton, darkMode && styles.backButtonDark]}
                                    onPress={() => navigation.navigate('Login' as never)}
                                  >
                                    <Icon name="arrow-back" size={20} color={darkMode ? "#9CA3AF" : "#374151"} />
                                    <Text style={[styles.navButtonText, styles.backButtonText, darkMode && styles.backButtonTextDark]}>
                                      Back
                                    </Text>
                                  </TouchableOpacity>
                                  <TouchableOpacity
                                    style={[styles.navButton, styles.submitButton]}
                                    onPress={async () => {
                                      const isValid = await validateAllFields();
                                      if (isValid) {
                                        handleRegister();
                                      }
                                    }}
                                    disabled={isLoading || loading || isValidatingEmail}
                                  >
                                    {isLoading || loading || isValidatingEmail ? (
                                      <ActivityIndicator color="white" />
                                    ) : (
                                      <>
                                        <Icon name="check-circle" size={20} color="white" />
                                        <Text style={styles.navButtonText}>Create Account</Text>
                                      </>
                                    )}
                                  </TouchableOpacity>
                                </View>
                              </View>
                            </View>
                          )}

                          {/* Email Verification Message - Show after account creation (overrides all steps) */}
                          {showVerificationMessage && (
                            <View style={styles.stepContent}>
                              <View style={styles.verificationContainer}>
                                <Icon name="email" size={64} color="#3B82F6" style={styles.verificationIcon} />
                                <Text style={[styles.verificationTitle, darkMode && styles.verificationTitleDark]}>
                                  {isEmailVerified ? 'Email Verified!' : 'Check Your Email'}
                                </Text>
                                <Text style={[styles.verificationDescription, darkMode && styles.verificationDescriptionDark]}>
                                  {isEmailVerified 
                                    ? 'Your email has been successfully verified. Welcome to BrgyRESRV!'
                                    : `We've sent a verification link to ${formData.email}. Please check your inbox or spam folder and click the verification link.`
                                  }
                                </Text>
                                
                                {!isEmailVerified && (
                                  <>
                                    <View style={[styles.verificationInfo, darkMode && styles.verificationInfoDark]}>
                                      <Icon name="info" size={20} color="#3B82F6" />
                                      <Text style={[styles.verificationInfoText, darkMode && styles.verificationInfoTextDark]}>
                                        Please check your email inbox and click the verification link to activate your account.
                                      </Text>
                                    </View>
                                    
                                    <View style={styles.verificationButtonRow}>
                                      <TouchableOpacity
                                        style={[styles.resendButton, darkMode && styles.resendButtonDark]}
                                        onPress={handleResendEmailVerification}
                                        disabled={isResendingEmail}
                                      >
                                        {isResendingEmail ? (
                                          <ActivityIndicator color="#3B82F6" />
                                        ) : (
                                          <>
                                            <Icon name="refresh" size={20} color="#3B82F6" />
                                            <Text style={[styles.resendButtonText, darkMode && styles.resendButtonTextDark]}>
                                              Resend Email
                                            </Text>
                                          </>
                                        )}
                                      </TouchableOpacity>
                                      
                                      <TouchableOpacity
                                        style={[styles.resendButton, darkMode && styles.resendButtonDark]}
                                        onPress={handleManualVerificationCheck}
                                      >
                                        <Icon name="check-circle" size={20} color="#3B82F6" />
                                        <Text style={[styles.resendButtonText, darkMode && styles.resendButtonTextDark]}>
                                          Check Status
                                        </Text>
                                      </TouchableOpacity>
                                    </View>
                                    
                                    {verificationCheckInterval && (
                                      <TouchableOpacity
                                        style={[styles.stopButton, darkMode && styles.stopButtonDark]}
                                        onPress={stopVerificationChecking}
                                      >
                                        <Icon name="stop" size={20} color="#EF4444" />
                                        <Text style={[styles.stopButtonText, darkMode && styles.stopButtonTextDark]}>
                                          Stop Auto-Checking
                                        </Text>
                                      </TouchableOpacity>
                                    )}
                                    
                                    <Text style={[styles.verificationHelp, darkMode && styles.verificationHelpDark]}>
                                      Didn't receive the email? Check your spam folder or try resending.{'\n'}
                                      After clicking the verification link, use "Check Status" to verify your email.
                                    </Text>
                                  </>
                                )}
                              </View>
                            </View>
                          )}

                        </View>
                      </TouchableWithoutFeedback>
                      
          {/* Login Link */}
          {!showVerificationMessage && (
            <View style={[styles.navigationContainer, { paddingTop: 8 }]}>
              <TouchableOpacity 
                style={styles.loginLink}
                onPress={() => navigation.navigate('Login' as never)}
              >
                <Text style={[styles.loginLinkText, darkMode && styles.loginLinkTextDark]}>
                  Already have an account? <Text style={styles.loginLinkHighlight}>Sign In</Text>
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </ScrollView>

        {/* Gender Selection Modal */}
        {showGenderModal && (
          <Modal
            visible={showGenderModal}
            transparent={true}
            animationType="slide"
            onRequestClose={handleGenderModalClose}
          >
            <View style={styles.modalOverlay}>
              <View style={[styles.modalContainer, darkMode && styles.modalContainerDark]}>
                <View style={styles.modalHeader}>
                  <Text style={[styles.modalTitle, darkMode && styles.modalTitleDark]}>
                    Select Gender
                  </Text>
                  <TouchableOpacity 
                    onPress={handleGenderModalClose} 
                    style={styles.closeButton}
                  >
                    <Icon name="close" size={24} color={darkMode ? '#ffffff' : '#374151'} />
                  </TouchableOpacity>
                </View>
                
                <View style={styles.genderModalContent}>
                  {genderOptions.map((option) => (
                    <TouchableOpacity
                      key={option.value}
                      style={[
                        styles.genderModalOption,
                        darkMode && styles.genderModalOptionDark,
                        formData.gender === option.value && styles.genderModalOptionSelected
                      ]}
                      onPress={() => handleGenderSelect(option.value)}
                      activeOpacity={0.7}
                    >
                      <Icon 
                        name="person" 
                        size={24} 
                        color={formData.gender === option.value ? '#3B82F6' : (darkMode ? '#9CA3AF' : '#6B7280')} 
                      />
                      <Text style={[
                        styles.genderModalOptionText,
                        darkMode && styles.genderModalOptionTextDark,
                        formData.gender === option.value && styles.genderModalOptionTextSelected
                      ]}>
                        {option.label}
                      </Text>
                      {formData.gender === option.value && (
                        <Icon name="check-circle" size={24} color="#3B82F6" />
                      )}
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            </View>
          </Modal>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

export default RegisterScreen;