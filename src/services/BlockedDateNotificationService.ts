import { Alert } from 'react-native';
import { firebaseService } from './FirebaseService';
import { useAuth } from '../context/AuthContext';

export interface BlockedDateNotification {
  id: string;
  gymId: string;
  gymName: string;
  date: string;
  reason: string;
  blockedBy: string;
  createdAt: Date;
}

export interface BlockedDateInfo {
  id: string;
  date: string;
  reason: string;
  blockedBy: string;
  startTime?: string; // Optional: if provided, blocks from this time onwards. If not provided, blocks entire day.
  createdAt?: Date;
}

class BlockedDateNotificationService {
  private static instance: BlockedDateNotificationService;
  private blockedDatesSubscriptions: Map<string, any> = new Map();
  private notificationCallbacks: Set<(notification: BlockedDateNotification) => void> = new Set();
  private blockedDatesModalCallback: ((blockedDates: BlockedDateInfo[], gymName: string) => void) | null = null;

  static getInstance(): BlockedDateNotificationService {
    if (!BlockedDateNotificationService.instance) {
      BlockedDateNotificationService.instance = new BlockedDateNotificationService();
    }
    return BlockedDateNotificationService.instance;
  }

  /**
   * Subscribe to blocked dates for a specific gym
   */
  subscribeToBlockedDates(gymId: string, gymName: string): void {
    console.log('🔔 Subscribing to blocked dates for gym:', gymId, gymName);

    // Unsubscribe from existing subscription if any
    if (this.blockedDatesSubscriptions.has(gymId)) {
      this.blockedDatesSubscriptions.get(gymId)();
      this.blockedDatesSubscriptions.delete(gymId);
    }

    // Subscribe to blocked dates changes
    const unsubscribe = firebaseService.subscribeToBlockedDates(gymId, (blockedDates) => {
      console.log('🔔 Blocked dates updated for gym:', gymId, 'Count:', blockedDates.length);
      
      // Check for new blocked dates and notify
      blockedDates.forEach((blockedDate) => {
        this.handleBlockedDateNotification(blockedDate, gymName);
      });
    });

    this.blockedDatesSubscriptions.set(gymId, unsubscribe);
  }

  /**
   * Unsubscribe from blocked dates for a specific gym
   */
  unsubscribeFromBlockedDates(gymId: string): void {
    if (this.blockedDatesSubscriptions.has(gymId)) {
      this.blockedDatesSubscriptions.get(gymId)();
      this.blockedDatesSubscriptions.delete(gymId);
      console.log('🔔 Unsubscribed from blocked dates for gym:', gymId);
    }
  }

  /**
   * Unsubscribe from all blocked dates
   */
  unsubscribeFromAllBlockedDates(): void {
    this.blockedDatesSubscriptions.forEach((unsubscribe, gymId) => {
      unsubscribe();
      console.log('🔔 Unsubscribed from blocked dates for gym:', gymId);
    });
    this.blockedDatesSubscriptions.clear();
  }

  /**
   * Handle blocked date notification
   */
  private handleBlockedDateNotification(blockedDate: any, gymName: string): void {
    const notification: BlockedDateNotification = {
      id: blockedDate.id,
      gymId: blockedDate.gymId,
      gymName: gymName,
      date: blockedDate.date,
      reason: blockedDate.reason,
      blockedBy: blockedDate.blockedBy,
      createdAt: blockedDate.createdAt
    };

    // Notify all registered callbacks
    this.notificationCallbacks.forEach(callback => {
      try {
        callback(notification);
      } catch (error) {
        console.error('Error in blocked date notification callback:', error);
      }
    });
  }

  /**
   * Register a callback for blocked date notifications
   */
  onBlockedDateNotification(callback: (notification: BlockedDateNotification) => void): () => void {
    this.notificationCallbacks.add(callback);
    
    // Return unsubscribe function
    return () => {
      this.notificationCallbacks.delete(callback);
    };
  }

  /**
   * Show blocked date alert to user
   */
  showBlockedDateAlert(notification: BlockedDateNotification): void {
    const date = new Date(notification.date);
    const formattedDate = date.toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });

    Alert.alert(
      '🚫 Gymnasium Unavailable',
      `The ${notification.gymName} gymnasium is temporarily unavailable on ${formattedDate}.\n\nReason: ${notification.reason}\n\nBlocked by: ${notification.blockedBy}`,
      [
        {
          text: 'OK',
          style: 'default'
        }
      ],
      { cancelable: true }
    );
  }

  /**
   * Register callback for showing blocked dates modal
   */
  onShowBlockedDatesModal(callback: (blockedDates: BlockedDateInfo[], gymName: string) => void): void {
    this.blockedDatesModalCallback = callback;
  }

  /**
   * Get all blocked dates for a gym
   */
  async getAllBlockedDates(gymId: string): Promise<BlockedDateInfo[]> {
    try {
      const blockedDates = await firebaseService.getBlockedDates(gymId);
      return blockedDates.map(bd => ({
        id: bd.id,
        date: bd.date,
        reason: bd.reason || 'No reason provided',
        blockedBy: bd.blockedBy || 'Admin',
        createdAt: bd.createdAt,
      }));
    } catch (error) {
      console.error('Error getting all blocked dates:', error);
      return [];
    }
  }

  /**
   * Show all blocked dates in a modal instead of individual alerts
   */
  async showAllBlockedDates(gymId: string, gymName: string): Promise<void> {
    try {
      const blockedDates = await this.getAllBlockedDates(gymId);
      
      if (blockedDates.length > 0 && this.blockedDatesModalCallback) {
        this.blockedDatesModalCallback(blockedDates, gymName);
      }
    } catch (error) {
      console.error('Error showing all blocked dates:', error);
    }
  }

  /**
   * Check if a date is blocked and show notification if needed
   */
  async checkAndNotifyBlockedDate(gymId: string, gymName: string, date: string): Promise<boolean> {
    try {
      const isBlocked = await firebaseService.isDateBlocked(gymId, date);
      
      if (isBlocked) {
        // Get all blocked dates and show them in one modal
        await this.showAllBlockedDates(gymId, gymName);
        return true;
      }
      
      return false;
    } catch (error) {
      console.error('Error checking blocked date:', error);
      return false;
    }
  }

  /**
   * Create a notification for blocked date
   */
  async createBlockedDateNotification(
    userId: string,
    gymId: string,
    gymName: string,
    date: string,
    reason: string,
    blockedBy: string
  ): Promise<void> {
    try {
      await firebaseService.createNotification({
        userId,
        title: '🚫 Gymnasium Unavailable',
        message: `${gymName} is unavailable on ${new Date(date).toLocaleDateString()}. Reason: ${reason}`,
        type: 'warning',
        priority: 'high',
        data: {
          gymId,
          gymName,
          date,
          reason,
          blockedBy,
          type: 'blocked_date'
        }
      });
    } catch (error) {
      console.error('Error creating blocked date notification:', error);
    }
  }

  /**
   * Cleanup method
   */
  cleanup(): void {
    this.unsubscribeFromAllBlockedDates();
    this.notificationCallbacks.clear();
  }
}

export const blockedDateNotificationService = BlockedDateNotificationService.getInstance();
export default blockedDateNotificationService;

