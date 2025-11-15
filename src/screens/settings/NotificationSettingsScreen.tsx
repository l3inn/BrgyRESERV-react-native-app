import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Switch,
  TouchableOpacity,
  Alert,
  Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNotificationContext } from '../../contexts/NotificationContext';
import { useAuth } from '../../context/AuthContext';

interface NotificationSettings {
  bookingNotifications: boolean;
  paymentNotifications: boolean;
  announcementNotifications: boolean;
  reminderNotifications: boolean;
  promotionalNotifications: boolean;
}

const NotificationSettingsScreen: React.FC = () => {
  const { user } = useAuth();
  const {
    isInitialized,
    fcmToken,
    areNotificationsEnabled,
    saveTokenToDatabase,
    subscribeToTopic,
    unsubscribeFromTopic,
    showSuccess,
    showError,
  } = useNotificationContext();

  const [settings, setSettings] = useState<NotificationSettings>({
    bookingNotifications: true,
    paymentNotifications: true,
    announcementNotifications: true,
    reminderNotifications: true,
    promotionalNotifications: false,
  });

  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (user && fcmToken) {
      saveTokenToDatabase(user.id);
    }
  }, [user, fcmToken, saveTokenToDatabase]);

  const handleSettingChange = async (
    setting: keyof NotificationSettings,
    value: boolean
  ) => {
    if (!user) {
      showError('Error', 'Please log in to change notification settings');
      return;
    }

    setIsLoading(true);
    try {
      const newSettings = { ...settings, [setting]: value };
      setSettings(newSettings);

      // Subscribe/unsubscribe to topics based on settings
      const topic = getTopicForSetting(setting);
      if (topic) {
        if (value) {
          await subscribeToTopic(topic);
        } else {
          await unsubscribeFromTopic(topic);
        }
      }

      showSuccess('Success', 'Notification settings updated');
    } catch (error) {
      console.error('Error updating notification settings:', error);
      showError('Error', 'Failed to update notification settings');
      // Revert the setting
      setSettings(prev => ({ ...prev, [setting]: !value }));
    } finally {
      setIsLoading(false);
    }
  };

  const getTopicForSetting = (setting: keyof NotificationSettings): string | null => {
    if (!user) return null;

    const baseTopic = `user_${user.id}`;
    
    switch (setting) {
      case 'bookingNotifications':
        return `${baseTopic}_bookings`;
      case 'paymentNotifications':
        return `${baseTopic}_payments`;
      case 'announcementNotifications':
        return `${baseTopic}_announcements`;
      case 'reminderNotifications':
        return `${baseTopic}_reminders`;
      case 'promotionalNotifications':
        return `${baseTopic}_promotions`;
      default:
        return null;
    }
  };

  const handleOpenSettings = () => {
    Alert.alert(
      'Notification Settings',
      'To enable notifications, please go to your device settings and allow notifications for this app.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Open Settings', onPress: () => Linking.openSettings() },
      ]
    );
  };

  const handleTestNotification = () => {
    showSuccess('Test Notification', 'This is a test notification to verify that notifications are working properly.');
  };

  const renderSettingItem = (
    title: string,
    description: string,
    setting: keyof NotificationSettings,
    icon: string
  ) => (
    <View style={styles.settingItem}>
      <View style={styles.settingLeft}>
        <Icon name={icon} size={24} color="#3B82F6" style={styles.settingIcon} />
        <View style={styles.settingText}>
          <Text style={styles.settingTitle}>{title}</Text>
          <Text style={styles.settingDescription}>{description}</Text>
        </View>
      </View>
      <Switch
        value={settings[setting]}
        onValueChange={(value) => handleSettingChange(setting, value)}
        disabled={isLoading || !areNotificationsEnabled}
        trackColor={{ false: '#E5E7EB', true: '#3B82F6' }}
        thumbColor={settings[setting] ? '#FFFFFF' : '#F3F4F6'}
      />
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={styles.title}>Notification Settings</Text>
          <Text style={styles.subtitle}>
            Manage your notification preferences
          </Text>
        </View>

        {/* Notification Status */}
        <View style={styles.statusCard}>
          <View style={styles.statusHeader}>
            <Icon
              name={areNotificationsEnabled ? 'notifications' : 'notifications-off'}
              size={24}
              color={areNotificationsEnabled ? '#10B981' : '#EF4444'}
            />
            <Text style={styles.statusTitle}>
              {areNotificationsEnabled ? 'Notifications Enabled' : 'Notifications Disabled'}
            </Text>
          </View>
          <Text style={styles.statusDescription}>
            {areNotificationsEnabled
              ? 'You will receive notifications based on your preferences below.'
              : 'Enable notifications in your device settings to receive updates.'}
          </Text>
          {!areNotificationsEnabled && (
            <TouchableOpacity style={styles.settingsButton} onPress={handleOpenSettings}>
              <Text style={styles.settingsButtonText}>Open Device Settings</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* FCM Token Info */}
        {__DEV__ && fcmToken && (
          <View style={styles.debugCard}>
            <Text style={styles.debugTitle}>Debug Info</Text>
            <Text style={styles.debugText}>FCM Token: {fcmToken.substring(0, 50)}...</Text>
            <Text style={styles.debugText}>Initialized: {isInitialized ? 'Yes' : 'No'}</Text>
          </View>
        )}

        {/* Notification Types */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Notification Types</Text>
          
          {renderSettingItem(
            'Booking Notifications',
            'Get notified about booking confirmations, cancellations, and updates',
            'bookingNotifications',
            'event'
          )}

          {renderSettingItem(
            'Payment Notifications',
            'Receive updates about payment status and transactions',
            'paymentNotifications',
            'payment'
          )}

          {renderSettingItem(
            'Announcement Notifications',
            'Stay informed about important announcements from your barangay',
            'announcementNotifications',
            'campaign'
          )}

          {renderSettingItem(
            'Reminder Notifications',
            'Get reminded about upcoming bookings and events',
            'reminderNotifications',
            'schedule'
          )}

          {renderSettingItem(
            'Promotional Notifications',
            'Receive special offers and promotional content',
            'promotionalNotifications',
            'local-offer'
          )}
        </View>

        {/* Test Notification */}
        <View style={styles.section}>
          <TouchableOpacity style={styles.testButton} onPress={handleTestNotification}>
            <Icon name="notifications-active" size={20} color="#FFFFFF" />
            <Text style={styles.testButtonText}>Test Notification</Text>
          </TouchableOpacity>
        </View>

        {/* Help Section */}
        <View style={styles.helpSection}>
          <Text style={styles.helpTitle}>Need Help?</Text>
          <Text style={styles.helpText}>
            If you're not receiving notifications, make sure to:
          </Text>
          <Text style={styles.helpBullet}>• Enable notifications in your device settings</Text>
          <Text style={styles.helpBullet}>• Check that the app has notification permissions</Text>
          <Text style={styles.helpBullet}>• Ensure you have a stable internet connection</Text>
          <Text style={styles.helpBullet}>• Restart the app if notifications stop working</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  scrollView: {
    flex: 1,
  },
  header: {
    padding: 20,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 16,
    color: '#6B7280',
  },
  statusCard: {
    margin: 16,
    padding: 16,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  statusHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  statusTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1F2937',
    marginLeft: 12,
  },
  statusDescription: {
    fontSize: 14,
    color: '#6B7280',
    lineHeight: 20,
  },
  settingsButton: {
    marginTop: 12,
    padding: 12,
    backgroundColor: '#3B82F6',
    borderRadius: 8,
    alignItems: 'center',
  },
  settingsButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  debugCard: {
    margin: 16,
    marginTop: 0,
    padding: 16,
    backgroundColor: '#FEF3C7',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#F59E0B',
  },
  debugTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#92400E',
    marginBottom: 8,
  },
  debugText: {
    fontSize: 12,
    color: '#92400E',
    fontFamily: 'monospace',
  },
  section: {
    margin: 16,
    marginTop: 0,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 16,
  },
  settingItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  settingLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  settingIcon: {
    marginRight: 12,
  },
  settingText: {
    flex: 1,
  },
  settingTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 2,
  },
  settingDescription: {
    fontSize: 14,
    color: '#6B7280',
    lineHeight: 18,
  },
  testButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    backgroundColor: '#3B82F6',
    borderRadius: 12,
    marginBottom: 16,
  },
  testButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
  },
  helpSection: {
    margin: 16,
    marginTop: 0,
    padding: 16,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  helpTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 8,
  },
  helpText: {
    fontSize: 14,
    color: '#6B7280',
    marginBottom: 8,
  },
  helpBullet: {
    fontSize: 14,
    color: '#6B7280',
    marginLeft: 8,
    marginBottom: 4,
  },
});

export default NotificationSettingsScreen;
