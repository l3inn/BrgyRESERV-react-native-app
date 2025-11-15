import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Image,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation } from '@react-navigation/native';
import { useAuth } from '../../context/AuthContext';
import { useApp } from '../../context/AppContext';
import { handleAuthError, validateEmail } from '../../utils/errorHandler';

const LoginScreen: React.FC = () => {
  // Always call hooks in the same order - context hooks first
  const { login, loading } = useAuth();
  const navigation = useNavigation();
  const { darkMode } = useApp();
  
  // State hooks
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');


  const handleEmailChange = (text: string) => {
    setEmail(text);
    if (error) {
      setError('');
    }
  };

  const handlePasswordChange = (text: string) => {
    setPassword(text);
    if (error) {
      setError('');
    }
  };


  const handleLogin = async () => {
    // Clear any existing errors
    setError('');

    // Validate required fields
    if (!email || !password) {
      setError('Please fill in all fields');
      return;
    }

    // Validate email format
    const emailError = validateEmail(email);
    if (emailError) {
      setError(emailError);
      return;
    }

    setIsLoading(true);

    try {
      await login(email, password);
      setPassword('');
    } catch (error: any) {
      setPassword('');
      // Use the error handler to get user-friendly error messages
      const errorMessage = handleAuthError(error);
      setError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  // Show loading screen if auth context is still loading
  if (loading) {
    return (
      <View style={styles.loadingOverlay}>
        <ActivityIndicator size="large" color="#3B82F6" />
        <Text style={styles.loadingText}>Loading...</Text>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView contentContainerStyle={styles.scrollContainer}>
        <LinearGradient
          colors={['#3B82F6', '#2563EB']}
          style={styles.header}
        >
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

        <View style={[styles.formContainer, darkMode && styles.formContainerDark]}>
          <Text style={[styles.title, darkMode && styles.titleDark]}>
            Welcome Back
          </Text>
          <Text style={[styles.subtitle, darkMode && styles.subtitleDark]}>
            Sign in to your account to continue
          </Text>

          <View style={styles.inputContainer}>
            {/* Error Message Display */}
            {error ? (
              <View style={[
                styles.errorContainer, 
                darkMode && styles.errorContainerDark
              ]}>
                <Icon name="error-outline" size={20} color="#EF4444" style={styles.errorIcon} />
                <Text style={[styles.errorText, darkMode && styles.errorTextDark]}>
                  {error}
                </Text>
              </View>
            ) : null}
            
            <Text style={[styles.label, darkMode && styles.labelDark]}>Email</Text>
            <View style={[
              styles.inputWrapper, 
              darkMode && styles.inputWrapperDark,
              error && styles.inputWrapperError,
              error && darkMode && styles.inputWrapperErrorDark
            ]}>
              <Icon name="email" size={20} color={error ? "#EF4444" : "#9CA3AF"} style={styles.inputIcon} />
              <TextInput
                style={[styles.input, darkMode && styles.inputDark]}
                placeholder="Enter your email"
                placeholderTextColor="#9CA3AF"
                value={email}
                onChangeText={handleEmailChange}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
              />
            </View>
          </View>

          <View style={styles.inputContainer}>
            <Text style={[styles.label, darkMode && styles.labelDark]}>Password</Text>
            <View style={[
              styles.inputWrapper, 
              darkMode && styles.inputWrapperDark,
              error && styles.inputWrapperError,
              error && darkMode && styles.inputWrapperErrorDark
            ]}>
              <Icon name="lock" size={20} color={error ? "#EF4444" : "#9CA3AF"} style={styles.inputIcon} />
              <TextInput
                style={[styles.input, darkMode && styles.inputDark]}
                placeholder="Enter your password"
                placeholderTextColor="#9CA3AF"
                value={password}
                onChangeText={handlePasswordChange}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                autoCorrect={false}
              />
              <TouchableOpacity
                onPress={() => setShowPassword(!showPassword)}
                style={styles.eyeIcon}
              >
                <Icon
                  name={showPassword ? 'visibility-off' : 'visibility'}
                  size={20}
                  color={error ? "#EF4444" : "#9CA3AF"}
                />
              </TouchableOpacity>
            </View>
          </View>

          <TouchableOpacity 
            style={styles.forgotPassword}
            onPress={() => navigation.navigate('ForgotPassword' as never)}
          >
            <Text style={styles.forgotPasswordText}>Forgot Password?</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.loginButton, isLoading && styles.loginButtonDisabled]}
            onPress={handleLogin}
            disabled={isLoading}
          >
            {isLoading ? (
              <ActivityIndicator color="white" />
            ) : (
              <Text style={styles.loginButtonText}>Sign In</Text>
            )}
          </TouchableOpacity>




          <View style={styles.divider}>
            <View style={styles.dividerLine} />
            <Text style={[styles.dividerText, darkMode && styles.dividerTextDark]}>OR</Text>
            <View style={styles.dividerLine} />
          </View>

          <TouchableOpacity 
            style={styles.registerButton}
            onPress={() => navigation.navigate('Register' as never)}
          >
            <Text style={[styles.registerButtonText, darkMode && styles.registerButtonTextDark]}>
              Don't have an account? <Text style={styles.registerLink}>Sign Up</Text>
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  scrollContainer: {
    flexGrow: 1,
  },
  header: {
    paddingTop: 60,
    paddingBottom: 40,
    paddingHorizontal: 20,
    alignItems: 'center',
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
    paddingHorizontal: 24,
    paddingTop: 32,
    marginTop: -24,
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
  inputContainer: {
    marginBottom: 20,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 8,
  },
  labelDark: {
    color: 'white',
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
    borderRadius: 12,
    paddingHorizontal: 16,
    height: 56,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  inputWrapperDark: {
    backgroundColor: '#4B5563',
    borderColor: '#6B7280',
  },
  inputWrapperError: {
    borderColor: '#EF4444',
    borderWidth: 2,
    backgroundColor: '#FEF2F2',
  },
  inputWrapperErrorDark: {
    borderColor: '#DC2626',
    borderWidth: 2,
    backgroundColor: '#7F1D1D',
  },
  inputIcon: {
    marginRight: 12,
  },
  input: {
    flex: 1,
    fontSize: 16,
    color: '#1F2937',
  },
  inputDark: {
    color: 'white',
  },
  eyeIcon: {
    padding: 4,
  },
  forgotPassword: {
    alignSelf: 'flex-end',
    marginBottom: 24,
  },
  forgotPasswordText: {
    fontSize: 14,
    color: '#3B82F6',
    fontWeight: '600',
  },
  errorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    marginBottom: 16,
  },
  errorContainerDark: {
    backgroundColor: '#7F1D1D',
    borderColor: '#DC2626',
  },
  errorIcon: {
    marginRight: 8,
  },
  errorText: {
    flex: 1,
    fontSize: 14,
    color: '#DC2626',
    fontWeight: '500',
  },
  errorTextDark: {
    color: '#FCA5A5',
  },
  loginButton: {
    backgroundColor: '#3B82F6',
    borderRadius: 12,
    height: 56,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
  },
  loginButtonDisabled: {
    backgroundColor: '#3B82F6',
    opacity: 0.7,
  },
  loginButtonText: {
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
  registerButton: {
    alignItems: 'center',
  },
  registerButtonText: {
    fontSize: 14,
    color: '#6B7280',
  },
  registerButtonTextDark: {
    color: '#9CA3AF',
  },
  registerLink: {
    color: '#3B82F6',
    fontWeight: '600',
  },
  loadingOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: '#6B7280',
    fontWeight: '500',
  },
});

export default LoginScreen;

