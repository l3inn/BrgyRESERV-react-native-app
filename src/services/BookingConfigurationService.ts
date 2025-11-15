import { SystemBookingConfiguration, User } from '../types/index';
import { firebaseService, BookingData } from './FirebaseService';

export interface BookingValidationResult {
  isValid: boolean;
  errors: string[];
  warnings: string[];
}

export interface CancellationFeeResult {
  canCancel: boolean;
  feePercentage: number;
  feeAmount: number;
  refundAmount: number;
  reason?: string;
}

export interface AdvanceBookingValidation {
  canBook: boolean;
  maxDate: Date;
  minDate: Date;
  reason?: string;
}

export interface ConcurrentBookingValidation {
  canBook: boolean;
  currentActive: number;
  currentPending: number;
  maxActive: number;
  maxPending: number;
  reason?: string;
}

export interface RescheduleValidation {
  canReschedule: boolean;
  remainingReschedules: number;
  minHoursBefore: number;
  fee: number;
  reason?: string;
}

export class BookingConfigurationService {
  private static instance: BookingConfigurationService;
  private systemConfig: SystemBookingConfiguration | null = null;
  private configLoaded: boolean = false;

  private constructor() {}

  static getInstance(): BookingConfigurationService {
    if (!BookingConfigurationService.instance) {
      BookingConfigurationService.instance = new BookingConfigurationService();
    }
    return BookingConfigurationService.instance;
  }

  /**
   * Load system booking configuration
   */
  async loadConfiguration(): Promise<void> {
    if (this.configLoaded) return;

    try {
      console.log('🔄 Loading system booking configuration...');
      this.systemConfig = await firebaseService.getSystemBookingConfiguration();
      if (!this.systemConfig) {
        console.log('⚠️ No system config found, using defaults');
        this.systemConfig = firebaseService.getDefaultBookingConfiguration();
      }
      this.configLoaded = true;
      console.log('✅ Booking configuration loaded successfully');
    } catch (error) {
      console.error('❌ Error loading booking configuration:', error);
      console.log('🔄 Falling back to default configuration');
      this.systemConfig = firebaseService.getDefaultBookingConfiguration();
      this.configLoaded = true;
    }
  }

  /**
   * Get current system configuration
   */
  getConfiguration(): SystemBookingConfiguration {
    if (!this.systemConfig) {
      return firebaseService.getDefaultBookingConfiguration();
    }
    return this.systemConfig;
  }

  /**
   * Validate advance booking limits
   */
  async validateAdvanceBooking(selectedDate: string): Promise<AdvanceBookingValidation> {
    await this.loadConfiguration();
    const config = this.getConfiguration();

    if (!config.advanceBooking.enabled) {
      return {
        canBook: true,
        maxDate: new Date(),
        minDate: new Date(),
        reason: 'Advance booking validation disabled'
      };
    }

    const today = new Date();
    const selectedDateObj = new Date(selectedDate);
    
    // Calculate maximum advance date
    const maxDate = new Date(today);
    maxDate.setMonth(maxDate.getMonth() + config.advanceBooking.maxAdvanceMonths);
    
    // Calculate minimum advance date
    const minDate = new Date(today);
    minDate.setHours(minDate.getHours() + config.advanceBooking.minAdvanceHours);

    // Check if same-day booking is allowed
    const isSameDay = selectedDateObj.toDateString() === today.toDateString();
    if (isSameDay && !config.advanceBooking.allowSameDayBooking) {
      return {
        canBook: false,
        maxDate,
        minDate,
        reason: 'Same-day booking is not allowed'
      };
    }

    // Check if date is within advance booking window
    if (selectedDateObj > maxDate) {
      return {
        canBook: false,
        maxDate,
        minDate,
        reason: `Cannot book more than ${config.advanceBooking.maxAdvanceMonths} months in advance`
      };
    }

    // Check minimum advance hours (only for future dates)
    if (selectedDateObj > today && selectedDateObj < minDate) {
      return {
        canBook: false,
        maxDate,
        minDate,
        reason: `Must book at least ${config.advanceBooking.minAdvanceHours} hours in advance`
      };
    }

    return {
      canBook: true,
      maxDate,
      minDate
    };
  }

  /**
   * Validate booking duration
   */
  async validateBookingDuration(duration: number): Promise<BookingValidationResult> {
    await this.loadConfiguration();
    const config = this.getConfiguration();
    const errors: string[] = [];
    const warnings: string[] = [];

    if (duration < config.bookingDuration.minDurationHours) {
      errors.push(`Minimum booking duration is ${config.bookingDuration.minDurationHours} hours`);
    }

    if (duration > config.bookingDuration.maxDurationHours) {
      errors.push(`Maximum booking duration is ${config.bookingDuration.maxDurationHours} hours`);
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings
    };
  }

  /**
   * Validate concurrent booking limits
   */
  async validateConcurrentBookings(userId: string): Promise<ConcurrentBookingValidation> {
    await this.loadConfiguration();
    const config = this.getConfiguration();

    if (!config.concurrentBookings.enabled) {
      return {
        canBook: true,
        currentActive: 0,
        currentPending: 0,
        maxActive: 0,
        maxPending: 0
      };
    }

    try {
      // Get user's current bookings
      const userBookings = await firebaseService.getBookingsByUserId(userId);
      
      const activeBookings = userBookings.filter(booking => 
        booking.status === 'confirmed' || booking.status === 'approved'
      );
      
      const pendingBookings = userBookings.filter(booking => 
        booking.status === 'pending' || booking.status === 'pending_approval' || booking.status === 'pending_payment'
      );

      const canBook = 
        activeBookings.length < config.concurrentBookings.maxConcurrentBookings &&
        pendingBookings.length < config.concurrentBookings.maxPendingBookings;

      let reason: string | undefined;
      if (activeBookings.length >= config.concurrentBookings.maxConcurrentBookings) {
        reason = `Maximum ${config.concurrentBookings.maxConcurrentBookings} active bookings allowed`;
      } else if (pendingBookings.length >= config.concurrentBookings.maxPendingBookings) {
        reason = `Maximum ${config.concurrentBookings.maxPendingBookings} pending bookings allowed`;
      }

      return {
        canBook,
        currentActive: activeBookings.length,
        currentPending: pendingBookings.length,
        maxActive: config.concurrentBookings.maxConcurrentBookings,
        maxPending: config.concurrentBookings.maxPendingBookings,
        reason
      };
    } catch (error) {
      console.error('Error validating concurrent bookings:', error);
      return {
        canBook: false,
        currentActive: 0,
        currentPending: 0,
        maxActive: config.concurrentBookings.maxConcurrentBookings,
        maxPending: config.concurrentBookings.maxPendingBookings,
        reason: 'Error checking booking limits'
      };
    }
  }

  /**
   * Calculate cancellation fees based on time-based tiers
   */
  async calculateCancellationFee(
    booking: BookingData,
    cancellationTime: Date = new Date()
  ): Promise<CancellationFeeResult> {
    await this.loadConfiguration();
    const config = this.getConfiguration();

    if (!config.cancellationPolicy.enabled || !config.cancellationPolicy.allowCancellation) {
      return {
        canCancel: false,
        feePercentage: 0,
        feeAmount: 0,
        refundAmount: 0,
        reason: 'Cancellation is not allowed'
      };
    }

    // Get booking start time
    let bookingStartTime: Date;
    if (booking.startDateTime) {
      bookingStartTime = new Date(booking.startDateTime);
    } else if (booking.date && booking.startTime) {
      bookingStartTime = new Date(`${booking.date}T${booking.startTime}`);
    } else {
      return {
        canCancel: false,
        feePercentage: 0,
        feeAmount: 0,
        refundAmount: 0,
        reason: 'Invalid booking time information'
      };
    }

    // Calculate hours until booking
    const hoursUntilBooking = (bookingStartTime.getTime() - cancellationTime.getTime()) / (1000 * 60 * 60);

    // Determine fee percentage based on time tiers
    let feePercentage: number;
    if (hoursUntilBooking > 24) {
      feePercentage = config.cancellationPolicy.fees.moreThan24Hours;
    } else if (hoursUntilBooking > 12) {
      feePercentage = config.cancellationPolicy.fees.between12And24Hours;
    } else if (hoursUntilBooking > 6) {
      feePercentage = config.cancellationPolicy.fees.between6And12Hours;
    } else {
      feePercentage = config.cancellationPolicy.fees.lessThan6Hours;
    }

    const bookingAmount = booking.amount || 0;
    const feeAmount = (bookingAmount * feePercentage) / 100;
    const refundAmount = Math.max(0, bookingAmount - feeAmount);

    return {
      canCancel: true,
      feePercentage,
      feeAmount,
      refundAmount,
      reason: `Cancellation fee: ${feePercentage}% (${hoursUntilBooking.toFixed(1)} hours before booking)`
    };
  }

  /**
   * Validate reschedule policy
   */
  async validateReschedule(
    booking: BookingData,
    newDateTime: Date,
    currentReschedules: number = 0
  ): Promise<RescheduleValidation> {
    await this.loadConfiguration();
    const config = this.getConfiguration();

    if (!config.reschedulePolicy.enabled || !config.reschedulePolicy.allowReschedule) {
      return {
        canReschedule: false,
        remainingReschedules: 0,
        minHoursBefore: 0,
        fee: 0,
        reason: 'Rescheduling is not allowed'
      };
    }

    // Check if max reschedules reached
    if (currentReschedules >= config.reschedulePolicy.maxReschedules) {
      return {
        canReschedule: false,
        remainingReschedules: 0,
        minHoursBefore: config.reschedulePolicy.minHoursBeforeReschedule,
        fee: config.reschedulePolicy.rescheduleFee,
        reason: `Maximum ${config.reschedulePolicy.maxReschedules} reschedules allowed`
      };
    }

    // Check minimum hours before reschedule
    const now = new Date();
    const hoursUntilBooking = (newDateTime.getTime() - now.getTime()) / (1000 * 60 * 60);
    
    if (hoursUntilBooking < config.reschedulePolicy.minHoursBeforeReschedule) {
      return {
        canReschedule: false,
        remainingReschedules: config.reschedulePolicy.maxReschedules - currentReschedules,
        minHoursBefore: config.reschedulePolicy.minHoursBeforeReschedule,
        fee: config.reschedulePolicy.rescheduleFee,
        reason: `Must reschedule at least ${config.reschedulePolicy.minHoursBeforeReschedule} hours before booking`
      };
    }

    return {
      canReschedule: true,
      remainingReschedules: config.reschedulePolicy.maxReschedules - currentReschedules,
      minHoursBefore: config.reschedulePolicy.minHoursBeforeReschedule,
      fee: config.reschedulePolicy.rescheduleFee
    };
  }

  /**
   * Validate payment settings
   */
  async validatePaymentSettings(bookingAmount: number): Promise<{
    requiresImmediatePayment: boolean;
    allowsPartialPayment: boolean;
    partialPaymentAmount: number;
    paymentDueDate: Date;
  }> {
    await this.loadConfiguration();
    const config = this.getConfiguration();

    const paymentDueDate = new Date();
    paymentDueDate.setHours(paymentDueDate.getHours() + config.paymentSettings.paymentDueHours);

    const partialPaymentAmount = config.paymentSettings.allowDownPayment
      ? (bookingAmount * config.paymentSettings.downPaymentPercentage) / 100
      : bookingAmount;

    return {
      requiresImmediatePayment: config.paymentSettings.requireImmediatePayment,
      allowsPartialPayment: config.paymentSettings.allowDownPayment,
      partialPaymentAmount,
      paymentDueDate
    };
  }

  /**
   * Get buffer time between bookings
   */
  async getBufferTime(): Promise<number> {
    await this.loadConfiguration();
    const config = this.getConfiguration();
    return config.bookingDuration.bufferTimeMins;
  }

  /**
   * Check if user is blocked due to no-show policy
   */
  async isUserBlocked(userId: string): Promise<{
    isBlocked: boolean;
    blockReason?: string;
    blockUntil?: Date;
  }> {
    await this.loadConfiguration();
    const config = this.getConfiguration();

    if (!config.noShowPolicy.enabled || !config.noShowPolicy.blockFutureBookings) {
      return { isBlocked: false };
    }

    // This would need to be implemented based on your no-show tracking system
    // For now, return not blocked
    return { isBlocked: false };
  }

  /**
   * Get refund policy information
   */
  async getRefundPolicy(): Promise<{
    processingDays: number;
    refundMethod: 'full' | 'partial' | 'none';
    autoRefund: boolean;
  }> {
    await this.loadConfiguration();
    const config = this.getConfiguration();

    return {
      processingDays: config.refundPolicy.processingDays,
      refundMethod: config.refundPolicy.refundMethod,
      autoRefund: config.refundPolicy.autoRefund
    };
  }

  /**
   * Comprehensive booking validation
   */
  async validateBooking(
    userId: string,
    selectedDate: string,
    duration: number,
    bookingAmount: number
  ): Promise<BookingValidationResult> {
    const errors: string[] = [];
    const warnings: string[] = [];

    try {
      // Validate advance booking
      const advanceValidation = await this.validateAdvanceBooking(selectedDate);
      if (!advanceValidation.canBook) {
        errors.push(advanceValidation.reason || 'Invalid booking date');
      }

      // Validate duration
      const durationValidation = await this.validateBookingDuration(duration);
      errors.push(...durationValidation.errors);
      warnings.push(...durationValidation.warnings);

      // Validate concurrent bookings
      const concurrentValidation = await this.validateConcurrentBookings(userId);
      if (!concurrentValidation.canBook) {
        errors.push(concurrentValidation.reason || 'Booking limit exceeded');
      }

      // Check if user is blocked
      const blockStatus = await this.isUserBlocked(userId);
      if (blockStatus.isBlocked) {
        errors.push(blockStatus.blockReason || 'User is blocked from making bookings');
      }

      return {
        isValid: errors.length === 0,
        errors,
        warnings
      };
    } catch (error) {
      console.error('Error validating booking:', error);
      return {
        isValid: false,
        errors: ['Error validating booking. Please try again.'],
        warnings: []
      };
    }
  }
}

export const bookingConfigService = BookingConfigurationService.getInstance();
export default bookingConfigService;
