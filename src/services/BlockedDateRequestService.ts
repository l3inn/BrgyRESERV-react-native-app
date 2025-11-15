import { 
  collection, 
  addDoc, 
  query, 
  where, 
  getDocs, 
  doc, 
  getDoc,
  updateDoc,
  serverTimestamp 
} from 'firebase/firestore';
import { db } from '../config/firebase';
import { BlockedDateRequest } from '../types';

const COLLECTIONS = {
  BLOCKED_DATE_REQUESTS: 'blocked_date_requests',
  BOOKINGS: 'bookings',
  USERS: 'users',
};

class BlockedDateRequestService {
  private static instance: BlockedDateRequestService;

  private constructor() {}

  public static getInstance(): BlockedDateRequestService {
    if (!BlockedDateRequestService.instance) {
      BlockedDateRequestService.instance = new BlockedDateRequestService();
    }
    return BlockedDateRequestService.instance;
  }

  /**
   * Create a refund request for a blocked date
   */
  async createRefundRequest(
    bookingId: string,
    userId: string,
    bookingData: {
      gymId: string;
      gymName: string;
      barangay?: string;
      barangayId?: string;
      date: string;
      startTime: string;
      endTime?: string;
      amount: number;
    },
    blockedDateInfo: {
      blockedDateId: string;
      blockedDate: string;
      blockedReason: string;
    },
    userName: string,
    userEmail: string
  ): Promise<string> {
    try {
      const requestData: Omit<BlockedDateRequest, 'id'> = {
        bookingId,
        userId,
        gymId: bookingData.gymId,
        gymName: bookingData.gymName,
        barangay: bookingData.barangay,
        barangayId: bookingData.barangayId,
        blockedDateId: blockedDateInfo.blockedDateId,
        blockedDate: blockedDateInfo.blockedDate,
        blockedReason: blockedDateInfo.blockedReason,
        originalDate: bookingData.date,
        originalTime: bookingData.startTime,
        originalEndTime: bookingData.endTime,
        amount: bookingData.amount,
        userName,
        userEmail,
        requestType: 'refund',
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      const docRef = await addDoc(
        collection(db, COLLECTIONS.BLOCKED_DATE_REQUESTS),
        requestData
      );

      console.log('✅ Refund request created:', docRef.id);
      return docRef.id;
    } catch (error) {
      console.error('❌ Error creating refund request:', error);
      throw error;
    }
  }

  /**
   * Create a reschedule request for a blocked date
   */
  async createRescheduleRequest(
    bookingId: string,
    userId: string,
    bookingData: {
      gymId: string;
      gymName: string;
      barangay?: string;
      barangayId?: string;
      date: string;
      startTime: string;
      endTime?: string;
      amount: number;
    },
    blockedDateInfo: {
      blockedDateId: string;
      blockedDate: string;
      blockedReason: string;
    },
    newSchedule: {
      date: string;
      startTime: string;
      endTime?: string;
    },
    userName: string,
    userEmail: string
  ): Promise<string> {
    try {
      const requestData: Omit<BlockedDateRequest, 'id'> = {
        bookingId,
        userId,
        gymId: bookingData.gymId,
        gymName: bookingData.gymName,
        barangay: bookingData.barangay,
        barangayId: bookingData.barangayId,
        blockedDateId: blockedDateInfo.blockedDateId,
        blockedDate: blockedDateInfo.blockedDate,
        blockedReason: blockedDateInfo.blockedReason,
        originalDate: bookingData.date,
        originalTime: bookingData.startTime,
        originalEndTime: bookingData.endTime,
        amount: bookingData.amount,
        userName,
        userEmail,
        requestType: 'reschedule',
        status: 'pending',
        requestedNewDate: newSchedule.date,
        requestedNewTime: newSchedule.startTime,
        requestedNewEndTime: newSchedule.endTime,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      const docRef = await addDoc(
        collection(db, COLLECTIONS.BLOCKED_DATE_REQUESTS),
        requestData
      );

      console.log('✅ Reschedule request created:', docRef.id);
      return docRef.id;
    } catch (error) {
      console.error('❌ Error creating reschedule request:', error);
      throw error;
    }
  }

  /**
   * Get all requests for a specific user
   */
  async getUserRequests(userId: string): Promise<BlockedDateRequest[]> {
    try {
      const q = query(
        collection(db, COLLECTIONS.BLOCKED_DATE_REQUESTS),
        where('userId', '==', userId)
      );

      const snapshot = await getDocs(q);
      return snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
      } as BlockedDateRequest));
    } catch (error) {
      console.error('❌ Error getting user requests:', error);
      return [];
    }
  }

  /**
   * Get a specific request by ID
   */
  async getRequest(requestId: string): Promise<BlockedDateRequest | null> {
    try {
      const docRef = doc(db, COLLECTIONS.BLOCKED_DATE_REQUESTS, requestId);
      const docSnap = await getDoc(docRef);

      if (docSnap.exists()) {
        return {
          id: docSnap.id,
          ...docSnap.data(),
        } as BlockedDateRequest;
      }

      return null;
    } catch (error) {
      console.error('❌ Error getting request:', error);
      return null;
    }
  }

  /**
   * Check if a booking already has a pending request
   */
  async hasPendingRequest(bookingId: string): Promise<boolean> {
    try {
      const q = query(
        collection(db, COLLECTIONS.BLOCKED_DATE_REQUESTS),
        where('bookingId', '==', bookingId),
        where('status', '==', 'pending')
      );

      const snapshot = await getDocs(q);
      return !snapshot.empty;
    } catch (error) {
      console.error('❌ Error checking pending request:', error);
      return false;
    }
  }
}

export const blockedDateRequestService = BlockedDateRequestService.getInstance();
export default blockedDateRequestService;

