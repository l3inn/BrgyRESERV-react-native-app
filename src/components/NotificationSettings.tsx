import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Switch,
  TouchableOpacity,
  Alert,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useAuth } from '../context/AuthContext';
import { useApp } from '../context/AppContext';
import { firebaseService } from '../services/FirebaseService';

interface NotificationSettingsProps {
  darkMode?: boolean;
}

const NotificationSettings: React.FC<NotificationSettingsProps> = ({
  darkMode = false,
}) => {
  const { currentUser } = useAuth();
  const { darkMode: appDarkMode } = useApp();
  const isDarkMode = darkMode || appDarkMode;

  const [settings, setSettings] = useState({
    bookingCancellations: true,
    blockedDateAlerts: true,
    paymentReminders: true,
    systemAnnouncements: true,
    pushNotifications: true,
  });

  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadNotificationSettings();
  }, []);

  const loadNotificationSettings = async () => {
    if (!currentUser?.id) return;

    try {
      setLoading(true);
      // Load user's notification preferences from Firestore
      const userDoc = await firebaseService.getUserProfile(currentUser.id);
      if (userDoc?.notificationSettings) {
        setSettings(prev => ({
          ...prev,
          ...userDoc.notificationSettings,
        }));
      }
    } catch (error) {
      console.error('Error loading notification settings:', error);
    } finally {
      setLoading(false);
    }
  };

  const updateSetting = async (key: keyof typeof settings, value: boolean) => {
    if (!currentUser?.id) return;

    try {
      setLoading(true);
      
      const newSettings = { ...settings, [key]: value };
      setSettings(newSettings);

      // Update in Firestore
      await firebaseService.updateUserProfile({
        notificationSettings: newSettings,
      });

      console.log(`✅ Notification setting updated: ${key} = ${value}`);
    } catch (error) {
      console.error('Error updating notification setting:', error);
      Alert.alert(
        'Error',
        'Failed to update notification settings. Please try again.',
        [{ text: 'OK' }]
      );
      // Revert the change
      setSettings(prev => ({ ...prev, [key]: !value }));
    } finally {
      setLoading(false);
    }
  };

  const resetToDefaults = () => {
    Alert.alert(
      'Reset Settings',
      'Are you sure you want to reset all notification settings to default?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reset',
          style: 'destructive',
          onPress: async () => {
            const defaultSettings = {
              bookingCancellations: true,
              blockedDateAlerts: true,
              paymentReminders: true,
              systemAnnouncements: true,
              pushNotifications: true,
            };

            try {
              setLoading(true);
              setSettings(defaultSettings);
              
              if (currentUser?.id) {
                await firebaseService.updateUserProfile({
                  notificationSettings: defaultSettings,
                });
              }
            } catch (error) {
              console.error('Error resetting settings:', error);
              Alert.alert('Error', 'Failed to reset settings. Please try again.');
            } finally {
              setLoading(false);
            }
          },
        },
      ]
    );
  };

  const SettingRow: React.FC<{
    title: string;
    description: string;
    icon: string;
    value: boolean;
    onValueChange: (value: boolean) => void;
    disabled?: boolean;
  }> = ({ title, description, icon, value, onValueChange, disabled = false }) => (
    <View style={[styles.settingRow, isDarkMode && styles.settingRowDark]}>
      <View style={styles.settingLeft}>
        <View style={[
          styles.iconContainer,
          isDarkMode && styles.iconContainerDark,
          { backgroundColor: value ? '#10B981' : '#6B7280' }
        ]}>
          <Icon name={icon} size={20} color="#FFFFFF" />
        </View>
        <View style={styles.settingText}>
          <Text style={[styles.settingTitle, isDarkMode && styles.settingTitleDark]}>
            {title}
          </Text>
          <Text style={[styles.settingDescription, isDarkMode && styles.settingDescriptionDark]}>
            {description}
          </Text>
        </View>
      </View>
      <Switch
        value={value}
        onValueChange={onValueChange}
        disabled={disabled || loading}
        trackColor={{ false: '#E5E7EB', true: '#10B981' }}
        thumbColor={value ? '#FFFFFF' : '#F3F4F6'}
      />
    </View>
  );

  const styles = StyleSheet.create({
    container: {
      backgroundColor: isDarkMode ? '#1F2937' : '#FFFFFF',
      borderRadius: 12,
      padding: 16,
      marginVertical: 8,
      marginHorizontal: 16,
      shadowColor: '#000',
      shadowOffset: {
        width: 0,
        height: 2,
      },
      shadowOpacity: 0.1,
      shadowRadius: 3.84,
      elevation: 5,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 20,
    },
    headerIcon: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: '#3B82F6',
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 12,
    },
    headerTitle: {
      fontSize: 18,
      fontWeight: '600',
      color: isDarkMode ? '#F9FAFB' : '#111827',
    },
    settingRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: 12,
      borderBottomWidth: 1,
      borderBottomColor: '#E5E7EB',
    },
    settingRowDark: {
      borderBottomColor: '#374151',
    },
    settingLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      flex: 1,
    },
    iconContainer: {
      width: 36,
      height: 36,
      borderRadius: 18,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 12,
    },
    iconContainerDark: {
      backgroundColor: '#374151',
    },
    settingText: {
      flex: 1,
    },
    settingTitle: {
      fontSize: 16,
      fontWeight: '500',
      color: isDarkMode ? '#F9FAFB' : '#111827',
      marginBottom: 2,
    },
    settingDescription: {
      fontSize: 14,
      color: isDarkMode ? '#9CA3AF' : '#6B7280',
      lineHeight: 18,
    },
    resetButton: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: '#EF4444',
      borderRadius: 8,
      paddingVertical: 12,
      paddingHorizontal: 16,
      marginTop: 16,
    },
    resetButtonText: {
      color: '#FFFFFF',
      fontSize: 14,
      fontWeight: '500',
      marginLeft: 8,
    },
  });

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.headerIcon}>
          <Icon name="notifications" size={20} color="#FFFFFF" />
        </View>
        <Text style={styles.headerTitle}>Notification Settings</Text>
      </View>

      <SettingRow
        title="Booking Cancellations"
        description="Get notified when your bookings are cancelled due to blocked dates"
        icon="cancel"
        value={settings.bookingCancellations}
        onValueChange={(value) => updateSetting('bookingCancellations', value)}
      />

      <SettingRow
        title="Blocked Date Alerts"
        description="Receive alerts when dates you're interested in get blocked"
        icon="block"
        value={settings.blockedDateAlerts}
        onValueChange={(value) => updateSetting('blockedDateAlerts', value)}
      />

      <SettingRow
        title="Payment Reminders"
        description="Get reminders about pending payments for your bookings"
        icon="payment"
        value={settings.paymentReminders}
        onValueChange={(value) => updateSetting('paymentReminders', value)}
      />

      <SettingRow
        title="System Announcements"
        description="Receive important system updates and announcements"
        icon="campaign"
        value={settings.systemAnnouncements}
        onValueChange={(value) => updateSetting('systemAnnouncements', value)}
      />

      <SettingRow
        title="Push Notifications"
        description="Enable push notifications for all notification types"
        icon="notifications-active"
        value={settings.pushNotifications}
        onValueChange={(value) => updateSetting('pushNotifications', value)}
      />

      <TouchableOpacity
        style={styles.resetButton}
        onPress={resetToDefaults}
        disabled={loading}
      >
        <Icon name="refresh" size={16} color="#FFFFFF" />
        <Text style={styles.resetButtonText}>Reset to Defaults</Text>
      </TouchableOpacity>
    </View>
  );
};

export default NotificationSettings;





