import React, { useState } from 'react';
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
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation } from '@react-navigation/native';
import { useAuth } from '../../context/AuthContext';
import { useApp } from '../../context/AppContext';

const ForgotPasswordScreen: React.FC = () => {
  // Always call hooks in the same order - context hooks first
  const { resetPassword, loading } = useAuth();
  const navigation = useNavigation();
  
  // State hooks
  const [email, setEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [emailSent, setEmailSent] = useState(false);
  
  // Get dark mode - always call the hook
  const { darkMode } = useApp();

  const handleResetPassword = async () => {
    if (!email) {
      Alert.alert('Error', 'Please enter your email address');
      return;
    }

    if (!email.includes('@')) {
      Alert.alert('Error', 'Please enter a valid email address');
      return;
    }

    try {
      setIsLoading(true);
      await resetPassword(email);
      setEmailSent(true);
      Alert.alert(
        'Password Reset Email Sent',
        'Please check your email for instructions to reset your password.',
        [{ text: 'OK' }]
      );
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Failed to send password reset email');
    } finally {
      setIsLoading(false);
    }
  };

  const styles = StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: darkMode ? '#1a1a1a' : '#f5f5f5',
    },
    gradient: {
      flex: 1,
      justifyContent: 'center',
      padding: 20,
    },
    header: {
      alignItems: 'center',
      marginBottom: 40,
    },
    icon: {
      marginBottom: 20,
    },
    title: {
      fontSize: 28,
      fontWeight: 'bold',
      color: darkMode ? '#ffffff' : '#333333',
      marginBottom: 10,
      textAlign: 'center',
    },
    subtitle: {
      fontSize: 16,
      color: darkMode ? '#cccccc' : '#666666',
      textAlign: 'center',
      lineHeight: 24,
    },
    formContainer: {
      backgroundColor: darkMode ? '#2a2a2a' : '#ffffff',
      borderRadius: 15,
      padding: 20,
      marginBottom: 20,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.1,
      shadowRadius: 4,
      elevation: 3,
    },
    inputContainer: {
      marginBottom: 20,
    },
    label: {
      fontSize: 14,
      fontWeight: '500',
      color: darkMode ? '#cccccc' : '#666666',
      marginBottom: 8,
    },
    input: {
      borderWidth: 1,
      borderColor: darkMode ? '#444444' : '#dddddd',
      borderRadius: 8,
      padding: 12,
      fontSize: 16,
      color: darkMode ? '#ffffff' : '#333333',
      backgroundColor: darkMode ? '#3a3a3a' : '#ffffff',
    },
    resetButton: {
      backgroundColor: '#007AFF',
      borderRadius: 12,
      padding: 16,
      alignItems: 'center',
      marginBottom: 20,
    },
    resetButtonDisabled: {
      backgroundColor: '#cccccc',
    },
    resetButtonText: {
      color: '#ffffff',
      fontSize: 18,
      fontWeight: '600',
    },
    backButton: {
      alignItems: 'center',
      padding: 16,
    },
    backButtonText: {
      color: '#007AFF',
      fontSize: 16,
      fontWeight: '500',
    },
    loadingContainer: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
    },
    loadingText: {
      color: '#ffffff',
      marginLeft: 10,
      fontSize: 16,
    },
    successContainer: {
      backgroundColor: darkMode ? '#2a2a2a' : '#ffffff',
      borderRadius: 15,
      padding: 20,
      marginBottom: 20,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.1,
      shadowRadius: 4,
      elevation: 3,
    },
    successIcon: {
      alignItems: 'center',
      marginBottom: 20,
    },
    successTitle: {
      fontSize: 20,
      fontWeight: 'bold',
      color: darkMode ? '#ffffff' : '#333333',
      textAlign: 'center',
      marginBottom: 10,
    },
    successMessage: {
      fontSize: 16,
      color: darkMode ? '#cccccc' : '#666666',
      textAlign: 'center',
      lineHeight: 24,
    },
  });

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <LinearGradient
        colors={darkMode ? ['#1a1a1a', '#2a2a2a'] : ['#f5f5f5', '#e5e5e5']}
        style={styles.gradient}
      >
        <View style={styles.header}>
          <Icon
            name="lock-reset"
            size={60}
            color="#007AFF"
            style={styles.icon}
          />
          <Text style={styles.title}>Reset Password</Text>
          <Text style={styles.subtitle}>
            Enter your email address and we'll send you a link to reset your password.
          </Text>
        </View>

        {emailSent ? (
          <View style={styles.successContainer}>
            <View style={styles.successIcon}>
              <Icon
                name="check-circle"
                size={60}
                color="#4CAF50"
              />
            </View>
            <Text style={styles.successTitle}>Email Sent!</Text>
            <Text style={styles.successMessage}>
              We've sent a password reset link to {email}. Please check your email and follow the instructions to reset your password.
            </Text>
          </View>
        ) : (
          <View style={styles.formContainer}>
            <View style={styles.inputContainer}>
              <Text style={styles.label}>Email Address</Text>
              <TextInput
                style={styles.input}
                value={email}
                onChangeText={setEmail}
                placeholder="Enter your email address"
                placeholderTextColor={darkMode ? '#888888' : '#999999'}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                autoFocus
              />
            </View>

            <TouchableOpacity
              style={[
                styles.resetButton,
                (isLoading || loading) && styles.resetButtonDisabled
              ]}
              onPress={handleResetPassword}
              disabled={isLoading || loading}
            >
              {isLoading || loading ? (
                <View style={styles.loadingContainer}>
                  <ActivityIndicator color="#ffffff" />
                  <Text style={styles.loadingText}>Sending Email...</Text>
                </View>
              ) : (
                <Text style={styles.resetButtonText}>Send Reset Email</Text>
              )}
            </TouchableOpacity>
          </View>
        )}

        <TouchableOpacity 
          style={styles.backButton}
          onPress={() => navigation.navigate('Login' as never)}
        >
          <Text style={styles.backButtonText}>Back to Login</Text>
        </TouchableOpacity>
      </LinearGradient>
    </KeyboardAvoidingView>
  );
};

export default ForgotPasswordScreen;
