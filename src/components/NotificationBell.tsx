import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation } from '@react-navigation/native';
import { useAuth } from '../context/AuthContext';
import NotificationService from '../services/NotificationService';

interface NotificationBellProps {
  size?: number;
  color?: string;
  showBadge?: boolean;
}

const NotificationBell: React.FC<NotificationBellProps> = ({
  size = 24,
  color = 'white',
  showBadge = true,
}) => {
  const navigation = useNavigation();
  const { currentUser } = useAuth();
  const [unreadCount, setUnreadCount] = useState(0);
  const [badgeAnimation] = useState(new Animated.Value(1));

  useEffect(() => {
    // Use the same user ID approach as NotificationScreen
    const userId = currentUser?.id;
    if (!userId || !showBadge) {
      console.log('🔔 NotificationBell: No user ID or badge disabled, setting count to 0');
      console.log('🔔 NotificationBell: currentUser:', currentUser);
      setUnreadCount(0);
      return;
    }

    console.log('🔔 NotificationBell: Setting up unread count listener for user:', userId);
    console.log('🔔 NotificationBell: currentUser object:', {
      id: currentUser.id,
      uid: currentUser.uid,
      email: currentUser.email,
      name: currentUser.name
    });
    
    const notificationService = NotificationService.getInstance();
    
    // Run test to debug notification count
    notificationService.testNotificationCount(userId);
    
    // Use the same approach as NotificationScreen - get all notifications and filter client-side
    const unsubscribe = notificationService.subscribeToUserNotifications(
      userId,
      (notificationList) => {
        // Filter out hidden notifications and count unread ones
        const visibleNotifications = notificationList.filter(n => n.isVisible);
        const unreadCount = visibleNotifications.filter(n => !n.isRead).length;
        
        console.log('🔔 NotificationBell: Total notifications:', notificationList.length);
        console.log('🔔 NotificationBell: Visible notifications:', visibleNotifications.length);
        console.log('🔔 NotificationBell: Unread count:', unreadCount);
        
        setUnreadCount(unreadCount);

        // Animate badge when new notifications arrive
        if (unreadCount > 0) {
          Animated.sequence([
            Animated.timing(badgeAnimation, {
              toValue: 1.2,
              duration: 150,
              useNativeDriver: true,
            }),
            Animated.timing(badgeAnimation, {
              toValue: 1,
              duration: 150,
              useNativeDriver: true,
            }),
          ]).start();
        }
      }
    );

    return () => {
      console.log('🔔 NotificationBell: Cleaning up unread count listener');
      unsubscribe();
    };
  }, [currentUser, showBadge, badgeAnimation]);

  const handlePress = () => {
    navigation.navigate('Notifications' as never);
  };

  return (
    <TouchableOpacity
      style={styles.container}
      onPress={handlePress}
      hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
    >
      <Icon name="notifications" size={size} color={color} />
      {showBadge && unreadCount > 0 && (
        <Animated.View
          style={[
            styles.badge,
            {
              transform: [{ scale: badgeAnimation }],
            },
          ]}
        >
          <Text style={styles.badgeText}>
            {unreadCount > 99 ? '99+' : unreadCount.toString()}
          </Text>
        </Animated.View>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'relative',
    padding: 4,
  },
  badge: {
    position: 'absolute',
    top: -2,
    right: -2,
    backgroundColor: '#EF4444',
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: 'bold',
    textAlign: 'center',
  },
});

export default NotificationBell;
