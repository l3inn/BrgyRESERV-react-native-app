import { firebaseService } from './FirebaseService';

/**
 * Service to handle automatic completion of expired bookings and in-session bookings
 * This ensures that amenity stock is restored when rental periods end
 * 
 * This service runs periodically to check for bookings that have passed their endTime
 * and automatically:
 * 1. Restore the amenity quantities that were borrowed
 * 2. Mark the booking as 'completed'
 * 
 * Also handles in-session bookings - automatically completes them when end time is reached
 */
class BookingCompletionService {
  private completionInterval: ReturnType<typeof setInterval> | null = null;
  private readonly CHECK_INTERVAL = 5 * 60 * 1000; // Check every 5 minutes

  /**
   * Start the automatic booking completion service
   * This will check for expired and in-session bookings every 5 minutes
   */
  start(): void {
    if (this.completionInterval) {
      console.log('📋 Booking completion service is already running');
      return;
    }

    console.log('🚀 Starting automatic booking completion service');
    
    // Run immediately on start
    this.checkAndCompleteBookings();
    
    // Then run every 5 minutes
    this.completionInterval = setInterval(() => {
      this.checkAndCompleteBookings();
    }, this.CHECK_INTERVAL);
  }

  /**
   * Stop the automatic booking completion service
   */
  stop(): void {
    if (this.completionInterval) {
      clearInterval(this.completionInterval);
      this.completionInterval = null;
      console.log('🛑 Stopped automatic booking completion service');
    }
  }

  /**
   * Check and complete both expired bookings and in-session bookings that have passed end time
   * This can be called manually if needed
   */
  async checkAndCompleteBookings(): Promise<void> {
    try {
      // Complete in-session bookings that have passed their end time
      await firebaseService.completeInSessionBookings();
      // Complete expired bookings (confirmed/approved that passed end time)
      await firebaseService.completeExpiredBookings();
    } catch (error) {
      console.error('❌ Error in booking completion service:', error);
    }
  }

  /**
   * Manually check and complete expired bookings (backward compatibility)
   * @deprecated Use checkAndCompleteBookings instead
   */
  async checkAndCompleteExpiredBookings(): Promise<void> {
    await this.checkAndCompleteBookings();
  }

  /**
   * Check if the service is currently running
   */
  isRunning(): boolean {
    return this.completionInterval !== null;
  }
}

// Export singleton instance
export const bookingCompletionService = new BookingCompletionService();

