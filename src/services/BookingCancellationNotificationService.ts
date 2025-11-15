// Alert import removed - using custom popup notification system instead
import { db, COLLECTIONS } from '../config/firebase';
import { 
  collection, 
  query, 
  where, 
  onSnapshot, 
  doc,
  updateDoc,
  serverTimestamp,
  orderBy,
  limit,
  Timestamp,
  getDocs
} from 'firebase/firestore';
import { safeTimestampToDate } from '../utils/timestampUtils';
import NotificationService, { FirestoreNotification } from './NotificationService';

export interface BookingCancellationData {
  bookingId: string;
  userId: string;
  gymId: string;
  gymName: string;
  barangay: string;
  date: string;
  startTime: string;
  endTime: string;
  reason: string;
  cancelledBy: string;
  cancelledByEmail: string;
  cancelledAt: Date;
  refundAmount?: number;
  refundStatus?: 'pending' | 'processed' | 'failed';
}

export interface BlockedDateNotification {
  id: string;
  userId: string;
  bookingId: string;
  gymId: string;
  gymName: string;
  barangay: string;
  blockedDate: string;
  reason: string;
  blockedBy: string;
  blockedByEmail: string;
  createdAt: Date;
  isRead: boolean;
  isVisible: boolean;
  notificationType: 'booking_cancelled' | 'date_blocked';
  priority: 'high' | 'urgent';
}

class BookingCancellationNotificationService {
  private static instance: BookingCancellationNotificationService;
  private notificationService: NotificationService;
  private activeListeners: Map<string, () => void> = new Map();
  private currentUserId: string | null = null;

  private constructor() {
    this.notificationService = NotificationService.getInstance();
  }

  public static getInstance(): BookingCancellationNotificationService {
    if (!BookingCancellationNotificationService.instance) {
      BookingCancellationNotificationService.instance = new BookingCancellationNotificationService();
    }
    return BookingCancellationNotificationService.instance;
  }

  /**
   * Initialize the service with current user
   */
  public initialize(userId: string): void {
    this.currentUserId = userId;
    this.setupRealtimeListeners();
  }

  /**
   * Clean up listeners when user logs out
   */
  public cleanup(): void {
    this.activeListeners.forEach(unsubscribe => unsubscribe());
    this.activeListeners.clear();
    this.currentUserId = null;
  }

  /**
   * Set up real-time listeners for blocked dates and booking cancellations
   */
  private setupRealtimeListeners(): void {
    if (!this.currentUserId) return;

    console.log('🔄 Setting up booking cancellation notification listeners for user:', this.currentUserId);

    // Listen for blocked dates that affect user's bookings
    this.setupBlockedDateListener();
    
    // Listen for booking status changes (cancelled due to blocked dates)
    this.setupBookingStatusListener();
  }

  /**
   * Listen for blocked dates that might affect user's bookings
   */
  private setupBlockedDateListener(): void {
    if (!this.currentUserId) return;

    // Get all gyms to listen for blocked dates
    const gymsRef = collection(db, COLLECTIONS.GYMS);
    const unsubscribe = onSnapshot(gymsRef, async (gymsSnapshot) => {
      try {
        for (const gymDoc of gymsSnapshot.docs) {
          const gymId = gymDoc.id;
          const gymData = gymDoc.data();
          
          // Listen for blocked dates in this gym
          const blockedDatesRef = collection(db, COLLECTIONS.GYMS, gymId, 'blockedDates');
          const blockedDatesQuery = query(
            blockedDatesRef,
            orderBy('createdAt', 'desc'),
            limit(10)
          );

          const unsubscribeBlockedDates = onSnapshot(blockedDatesQuery, async (blockedDatesSnapshot) => {
            try {
              // Check if any of the user's bookings are affected by these blocked dates
              await this.checkAffectedBookings(gymId, gymData, blockedDatesSnapshot.docs);
            } catch (error) {
              console.error('Error checking affected bookings:', error);
            }
          });

          // Store the unsubscribe function
          this.activeListeners.set(`blockedDates_${gymId}`, unsubscribeBlockedDates);
        }
      } catch (error) {
        console.error('Error setting up blocked date listener:', error);
      }
    });

    this.activeListeners.set('gyms', unsubscribe);
  }

  /**
   * Listen for booking status changes
   */
  private setupBookingStatusListener(): void {
    if (!this.currentUserId) return;

    const bookingsRef = collection(db, COLLECTIONS.BOOKINGS);
    const userBookingsQuery = query(
      bookingsRef,
      where('userId', '==', this.currentUserId),
      where('status', 'in', ['pending', 'pending_approval', 'confirmed', 'pending_payment', 'pending_cash_payment'])
    );

    const unsubscribe = onSnapshot(userBookingsQuery, async (snapshot) => {
      try {
        snapshot.docChanges().forEach(async (change) => {
          if (change.type === 'modified') {
            const oldData = change.doc.metadata.fromCache ? null : change.doc.data();
            const newData = change.doc.data();
            
            // Check if booking was cancelled due to blocked date
            if (newData.status === 'cancelled' && oldData?.status !== 'cancelled') {
              await this.handleBookingCancellation(change.doc.id, newData);
            }
          }
        });
      } catch (error) {
        console.error('Error processing booking status changes:', error);
      }
    });

    this.activeListeners.set('userBookings', unsubscribe);
  }

  /**
   * Check if user's bookings are affected by blocked dates
   */
  private async checkAffectedBookings(gymId: string, gymData: any, blockedDatesDocs: any[]): Promise<void> {
    if (!this.currentUserId || blockedDatesDocs.length === 0) return;

    try {
      // Get user's active bookings for this gym
      const bookingsRef = collection(db, COLLECTIONS.BOOKINGS);
      const userBookingsQuery = query(
        bookingsRef,
        where('userId', '==', this.currentUserId),
        where('gymId', '==', gymId),
        where('status', 'in', ['pending', 'pending_approval', 'confirmed', 'pending_payment', 'pending_cash_payment'])
      );

      const bookingsSnapshot = await getDocs(userBookingsQuery);
      
      for (const bookingDoc of bookingsSnapshot.docs) {
        const bookingData = bookingDoc.data();
        const bookingDate = bookingData.date || bookingData.startDate;
        
        // Check if this booking date is blocked
        const isBlocked = blockedDatesDocs.some(blockedDoc => {
          const blockedData = blockedDoc.data();
          return blockedData.date === bookingDate;
        });

        if (isBlocked) {
          const blockedDateData = blockedDatesDocs.find(blockedDoc => {
            const blockedData = blockedDoc.data();
            return blockedData.date === bookingDate;
          });

          if (blockedDateData) {
            await this.handleDateBlockedNotification(
              bookingDoc.id,
              bookingData,
              gymData,
              blockedDateData.data(),
              blockedDateData.id
            );
          }
        }
      }
    } catch (error) {
      console.error('Error checking affected bookings:', error);
    }
  }

  /**
   * Handle notification when a date is blocked
   */
  private async handleDateBlockedNotification(
    bookingId: string,
    bookingData: any,
    gymData: any,
    blockedDateData: any,
    blockedDateId: string
  ): Promise<void> {
    try {
      const notificationData: BlockedDateNotification = {
        id: `blocked_${blockedDateId}_${bookingId}`,
        userId: this.currentUserId!,
        bookingId,
        gymId: bookingData.gymId,
        gymName: gymData.name || bookingData.gymName,
        barangay: gymData.barangay || bookingData.barangay,
        blockedDate: blockedDateData.date,
        reason: blockedDateData.reason || 'Emergency maintenance',
        blockedBy: blockedDateData.blockedBy || 'Admin',
        blockedByEmail: blockedDateData.blockedByEmail || 'admin@system.com',
        createdAt: new Date(),
        isRead: false,
        isVisible: true,
        notificationType: 'date_blocked',
        priority: 'urgent'
      };

      // Create Firestore notification
      await this.createFirestoreNotification(notificationData);

      // Show immediate alert
      this.showBlockedDateAlert(notificationData);

      console.log('📢 Blocked date notification created:', notificationData);
    } catch (error) {
      console.error('Error handling blocked date notification:', error);
    }
  }

  /**
   * Handle booking cancellation notification
   */
  private async handleBookingCancellation(bookingId: string, bookingData: any): Promise<void> {
    try {
      // Check if cancellation reason indicates it was due to blocked date
      const cancellationReason = bookingData.cancellationReason || '';
      const isBlockedDateCancellation = cancellationReason.toLowerCase().includes('blocked') ||
                                       cancellationReason.toLowerCase().includes('emergency') ||
                                       cancellationReason.toLowerCase().includes('maintenance');

      if (isBlockedDateCancellation) {
        const notificationData: BlockedDateNotification = {
          id: `cancelled_${bookingId}`,
          userId: this.currentUserId!,
          bookingId,
          gymId: bookingData.gymId,
          gymName: bookingData.gymName,
          barangay: bookingData.barangay,
          blockedDate: bookingData.date || bookingData.startDate,
          reason: cancellationReason,
          blockedBy: bookingData.cancelledBy || 'Admin',
          blockedByEmail: bookingData.cancelledByEmail || 'admin@system.com',
          createdAt: new Date(),
          isRead: false,
          isVisible: true,
          notificationType: 'booking_cancelled',
          priority: 'urgent'
        };

        // Create Firestore notification
        await this.createFirestoreNotification(notificationData);

        // Show immediate alert
        this.showCancellationAlert(notificationData);

        console.log('📢 Booking cancellation notification created:', notificationData);
      }
    } catch (error) {
      console.error('Error handling booking cancellation notification:', error);
    }
  }

  /**
   * Create notification in Firestore
   */
  private async createFirestoreNotification(notificationData: BlockedDateNotification): Promise<void> {
    try {
      const firestoreNotification: Omit<FirestoreNotification, 'id'> = {
        userId: notificationData.userId,
        title: notificationData.notificationType === 'booking_cancelled' 
          ? 'Booking Cancelled Due to Blocked Date'
          : 'Date Blocked - Booking Affected',
        message: this.generateNotificationMessage(notificationData),
        type: 'warning',
        isRead: false,
        isVisible: true,
        createdAt: new Date(),
        updatedAt: new Date(),
        data: {
          bookingId: notificationData.bookingId,
          gymId: notificationData.gymId,
          gymName: notificationData.gymName,
          barangay: notificationData.barangay,
          blockedDate: notificationData.blockedDate,
          reason: notificationData.reason,
          notificationType: notificationData.notificationType
        },
        priority: notificationData.priority,
        actionUrl: `/booking/${notificationData.bookingId}`
      };

      await this.notificationService.createNotification(firestoreNotification);
    } catch (error) {
      console.error('Error creating Firestore notification:', error);
    }
  }

  /**
   * Generate notification message
   */
  private generateNotificationMessage(notificationData: BlockedDateNotification): string {
    if (notificationData.notificationType === 'booking_cancelled') {
      return `Your booking at ${notificationData.gymName} on ${this.formatDate(notificationData.blockedDate)} has been cancelled due to: ${notificationData.reason}. Please contact support for refund information.`;
    } else {
      return `The date ${this.formatDate(notificationData.blockedDate)} at ${notificationData.gymName} has been blocked due to: ${notificationData.reason}. Your booking may be affected.`;
    }
  }

  /**
   * Show immediate alert for blocked date
   * REMOVED: Alert.alert() - Now using custom popup notification system
   * The Firestore notification created above will be picked up by useCustomPopupNotifications hook
   * and displayed as a custom popup at the top of the screen
   */
  private showBlockedDateAlert(notificationData: BlockedDateNotification): void {
    // The custom popup notification system will handle this via:
    // 1. Firestore notification created in createFirestoreNotification()
    // 2. useCustomPopupNotifications hook in HomeScreen
    // 3. CustomNotificationPopup component displays at top of screen
    console.log('📢 Blocked date notification will be shown via custom popup system');
  }

  /**
   * Show immediate alert for booking cancellation
   * REMOVED: Alert.alert() - Now using custom popup notification system
   * The Firestore notification created above will be picked up by useCustomPopupNotifications hook
   * and displayed as a custom popup at the top of the screen
   */
  private showCancellationAlert(notificationData: BlockedDateNotification): void {
    // The custom popup notification system will handle this via:
    // 1. Firestore notification created in createFirestoreNotification()
    // 2. useCustomPopupNotifications hook in HomeScreen
    // 3. CustomNotificationPopup component displays at top of screen
    console.log('📢 Booking cancellation notification will be shown via custom popup system');
  }

  /**
   * Format date for display
   */
  private formatDate(dateString: string): string {
    try {
      const date = new Date(dateString);
      return date.toLocaleDateString('en-US', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      });
    } catch (error) {
      return dateString;
    }
  }

  /**
   * Manually check for blocked dates affecting user's bookings
   */
  public async checkUserBookingsForBlockedDates(): Promise<void> {
    if (!this.currentUserId) return;

    try {
      console.log('🔍 Manually checking user bookings for blocked dates...');
      
      // Get all user's active bookings
      const bookingsRef = collection(db, COLLECTIONS.BOOKINGS);
      const userBookingsQuery = query(
        bookingsRef,
        where('userId', '==', this.currentUserId),
        where('status', 'in', ['pending', 'pending_approval', 'confirmed', 'pending_payment', 'pending_cash_payment'])
      );

      const bookingsSnapshot = await getDocs(userBookingsQuery);
      
      for (const bookingDoc of bookingsSnapshot.docs) {
        const bookingData = bookingDoc.data();
        const gymId = bookingData.gymId;
        const bookingDate = bookingData.date || bookingData.startDate;

        // Check if this date is blocked
        const isBlocked = await this.isDateBlocked(gymId, bookingDate);
        
        if (isBlocked) {
          console.log(`⚠️ Found blocked date affecting booking ${bookingDoc.id}`);
          // This will trigger the notification system
        }
      }
    } catch (error) {
      console.error('Error checking user bookings for blocked dates:', error);
    }
  }

  /**
   * Check if a specific date is blocked for a gym
   */
  private async isDateBlocked(gymId: string, date: string): Promise<boolean> {
    try {
      const blockedDatesRef = collection(db, COLLECTIONS.GYMS, gymId, 'blockedDates');
      const blockedDatesQuery = query(
        blockedDatesRef,
        where('date', '==', date)
      );

      const snapshot = await getDocs(blockedDatesQuery);
      return !snapshot.empty;
    } catch (error) {
      console.error('Error checking if date is blocked:', error);
      return false;
    }
  }
}

export default BookingCancellationNotificationService;
