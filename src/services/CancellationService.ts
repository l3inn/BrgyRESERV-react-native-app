import { db } from '../config/firebase';
import { collection, addDoc, serverTimestamp, doc, updateDoc, getDoc, query, where, getDocs } from 'firebase/firestore';
import { firebaseService, BookingData } from './FirebaseService';
import { bookingConfigService } from './BookingConfigurationService';

export interface CancellationRequest {
  id?: string;
  bookingId: string;
  userId: string;
  gymId: string;
  gymName: string;
  barangay: string;
  userName?: string;
  userEmail?: string;
  reason: string;
  bookingDate: string;
  bookingTime: string;
  bookingAmount: number;
  status: 'pending' | 'approved' | 'rejected';
  feeAmount: number;
  refundAmount: number;
  requestDate?: any;
  createdAt?: any;
  updatedAt?: any;
  processedBy?: string;
  processedAt?: any;
  staffNotes?: string;
}

export interface CancellationResult {
  success: boolean;
  message: string;
  type: 'auto_cancelled' | 'request_submitted';
  feeAmount?: number;
  refundAmount?: number;
}

class CancellationService {
  private static instance: CancellationService;

  public static getInstance(): CancellationService {
    if (!CancellationService.instance) {
      CancellationService.instance = new CancellationService();
    }
    return CancellationService.instance;
  }

  /**
   * Cancel a booking
   * - Auto-cancels if payment is pending or cash on site (no payment made yet)
   * - Creates a cancellation request if payment was made
   */
  async cancelBooking(
    booking: BookingData,
    reason: string,
    userId: string,
    userEmail: string,
    userName?: string
  ): Promise<CancellationResult> {
    try {
      // Check payment status
      const isPaid = 
        booking.paymentStatus === 'paid' || 
        booking.payment?.status === 'paid' ||
        booking.payment?.status === 'success';

      const isPending = 
        booking.paymentStatus === 'pending' || 
        booking.payment?.status === 'pending' ||
        !booking.paymentStatus;

      const isCashOnSite = booking.payment?.method === 'cash_on_site';

      // Auto-cancel if payment is pending or cash on site (no payment made)
      if (isPending || isCashOnSite) {
        return await this.autoCancelBooking(booking, reason);
      }

      // If payment was made, create a cancellation request
      if (isPaid) {
        return await this.createCancellationRequest(booking, reason, userId, userEmail, userName);
      }

      // Default: create cancellation request for safety
      return await this.createCancellationRequest(booking, reason, userId, userEmail, userName);
    } catch (error) {
      console.error('Error cancelling booking:', error);
      return {
        success: false,
        message: 'Failed to cancel booking. Please try again.',
        type: 'auto_cancelled',
      };
    }
  }

  /**
   * Auto-cancel a booking (no payment made)
   */
  private async autoCancelBooking(
    booking: BookingData,
    reason: string
  ): Promise<CancellationResult> {
    try {
      // Update booking status to cancelled using Firestore directly
      const bookingRef = doc(db, 'bookings', booking.id);
      await updateDoc(bookingRef, {
        status: 'cancelled',
        cancellationReason: reason,
        cancelledAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      console.log('✅ Booking auto-cancelled (no payment made):', booking.id);

      return {
        success: true,
        message: 'Your booking has been cancelled successfully. No payment was processed.',
        type: 'auto_cancelled',
      };
    } catch (error) {
      console.error('Error auto-cancelling booking:', error);
      throw error;
    }
  }

  /**
   * Create a cancellation request (payment was made)
   */
  private async createCancellationRequest(
    booking: BookingData,
    reason: string,
    userId: string,
    userEmail: string,
    userName?: string
  ): Promise<CancellationResult> {
    try {
      // Calculate cancellation fees
      const feeResult = await bookingConfigService.calculateCancellationFee(booking);

      if (!feeResult.canCancel) {
        return {
          success: false,
          message: feeResult.reason || 'Cancellation is not allowed for this booking.',
          type: 'request_submitted',
        };
      }

      // Create cancellation request
      const requestData: CancellationRequest = {
        bookingId: booking.id,
        userId: userId,
        gymId: booking.gymId,
        gymName: booking.gymName,
        barangayId: booking.barangayId || '',
        barangay: booking.barangay || '',
        userName: userName || userEmail,
        userEmail: userEmail,
        reason: reason,
        bookingDate: booking.date || '',
        bookingTime: booking.startTime || '',
        bookingAmount: booking.amount || 0,
        status: 'pending',
        feeAmount: feeResult.feeAmount,
        refundAmount: feeResult.refundAmount,
        requestDate: serverTimestamp(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      // Save to Firestore
      const docRef = await addDoc(collection(db, 'cancellation_requests'), requestData);

      console.log('✅ Cancellation request created:', docRef.id);

      // Update booking with cancellation request info using Firestore directly
      const bookingRef = doc(db, 'bookings', booking.id);
      await updateDoc(bookingRef, {
        cancellationStatus: 'requested',
        cancellationReason: reason,
        cancellationRequestedAt: serverTimestamp(),
        cancellationRequestedBy: userId,
        updatedAt: serverTimestamp(),
      });

      const feeMessage = feeResult.feeAmount > 0
        ? `\n\nCancellation fee: ₱${feeResult.feeAmount.toFixed(2)} (${feeResult.feePercentage}%)\nRefund amount: ₱${feeResult.refundAmount.toFixed(2)}`
        : '\n\nNo cancellation fee will be charged.';

      return {
        success: true,
        message: `Your cancellation request has been submitted and is pending staff review.${feeMessage}`,
        type: 'request_submitted',
        feeAmount: feeResult.feeAmount,
        refundAmount: feeResult.refundAmount,
      };
    } catch (error) {
      console.error('Error creating cancellation request:', error);
      throw error;
    }
  }

  /**
   * Get user's cancellation requests
   */
  async getUserCancellationRequests(userId: string): Promise<CancellationRequest[]> {
    try {
      const q = query(
        collection(db, 'cancellation_requests'),
        where('userId', '==', userId)
      );

      const snapshot = await getDocs(q);
      const requests: CancellationRequest[] = [];

      snapshot.forEach((doc) => {
        const data = doc.data();
        requests.push({
          id: doc.id,
          ...data,
          requestDate: data.requestDate?.toDate?.() || data.requestDate,
          createdAt: data.createdAt?.toDate?.() || data.createdAt,
          updatedAt: data.updatedAt?.toDate?.() || data.updatedAt,
          processedAt: data.processedAt?.toDate?.() || data.processedAt,
        } as CancellationRequest);
      });

      return requests;
    } catch (error) {
      console.error('Error getting user cancellation requests:', error);
      return [];
    }
  }

  /**
   * Get a specific cancellation request
   */
  async getCancellationRequest(requestId: string): Promise<CancellationRequest | null> {
    try {
      const docRef = doc(db, 'cancellation_requests', requestId);
      const docSnap = await getDoc(docRef);

      if (!docSnap.exists()) {
        return null;
      }

      const data = docSnap.data();
      return {
        id: docSnap.id,
        ...data,
        requestDate: data.requestDate?.toDate?.() || data.requestDate,
        createdAt: data.createdAt?.toDate?.() || data.createdAt,
        updatedAt: data.updatedAt?.toDate?.() || data.updatedAt,
        processedAt: data.processedAt?.toDate?.() || data.processedAt,
      } as CancellationRequest;
    } catch (error) {
      console.error('Error getting cancellation request:', error);
      return null;
    }
  }

  /**
   * Format price with currency symbol
   */
  formatPrice(amount: number): string {
    return `₱${amount.toFixed(2)}`;
  }
}

export const cancellationService = CancellationService.getInstance();
