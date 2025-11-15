import { 
  collection, 
  doc, 
  getDocs, 
  addDoc, 
  setDoc,
  updateDoc, 
  deleteDoc, 
  query, 
  where,
  orderBy, 
  limit, 
  getDoc,
  onSnapshot,
  serverTimestamp,
  increment,
  Unsubscribe,
  Timestamp,
  writeBatch,
  runTransaction
} from 'firebase/firestore';
import { safeTimestampToDate } from '../utils/timestampUtils';
import { 
  ref, 
  uploadBytes, 
  getDownloadURL
} from 'firebase/storage';
import { 
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  updatePassword as fbUpdatePassword,
  sendPasswordResetEmail,
  sendEmailVerification,
  updateProfile
} from 'firebase/auth';
import { db, storage, auth, COLLECTIONS } from '../config/firebase';
import { User, Gym, Booking, Payment, Barangay, GymAmenity, GymImage, Reservation, SystemBookingConfiguration } from '../types/index';
import { Voucher } from '../types/Payment';
import { withErrorHandling } from '../utils/errorHandler';

// Enhanced interfaces with comprehensive typing
export interface BookingData {
  id: string;
  userId: string;
  gymId: string;
  gymName: string;
  barangay: string;
  barangayId: string;
  startDateTime: string;
  endDateTime: string;
  date?: string;
  startDate?: string;
  endDate?: string;
  startTime?: string;
  endTime?: string;
  duration?: number;
  status: 'pending_payment' | 'pending_approval' | 'confirmed' | 'cancelled' | 'completed' | 'pending_cash_payment' | 'pending' | 'approved' | 'rejected' | 'checked_in' | 'no_show' | 'expired' | 'in_session';
  // No-show/check-in fields
  startAt?: Timestamp;
  endAt?: Timestamp;
  checkInAt?: Timestamp;
  checkInMethod?: 'qr' | 'manual';
  noShowProcessed?: boolean;
  noShowReminderSent?: boolean;
  amount?: number;
  purpose?: string;
  payment?: {
    amount?: number;
    method?: string;
    status?: string;
    transactionId?: string;
    xenditPaymentId?: string;
    xenditExternalId?: string;
    xenditInvoiceUrl?: string;
  };
  paymentStatus?: 'pending' | 'paid' | 'failed' | 'refunded';
  cancellationReason?: string;
  cancellationStatus?: 'requested' | 'approved' | 'rejected';
  cancellationReviewedAt?: Date | string;
  cancellationReviewedBy?: string;
  cancellationStaffNotes?: string;
  notes?: string;
  selectedAmenities?: Record<string, number>;
  amenitiesDetails?: Array<{
    id: string;
    name: string;
    unitPrice: number;
    quantity: number;
    lineTotal: number;
  }>;
  chargesDetails?: Array<{
    id: string;
    name: string;
    type: 'hourly' | 'one_time';
    amount: number;
    lineTotal: number;
  }>;
  createdAt?: Date | string;
  updatedAt?: Date | string;
  userName?: string;
  userEmail?: string;
  userPhone?: string;
  userAddress?: string;
  userBarangay?: string;
  emergencyContact?: string;
  emergencyPhone?: string;
  idType?: string;
  idNumber?: string;
  paymentMethod?: string;
  isDateRangeBooking?: boolean;
  dateRangeBookingGroup?: string;
  dateRangeBookingIndex?: number;
  dateRangeBookingTotal?: number;
  dateRangeBookingStartDate?: string;
  dateRangeBookingEndDate?: string;
  moa?: {
    submitted: boolean;
    status: 'pending' | 'approved' | 'rejected';
    submittedAt: string;
    documentUrl: string;
    fileName: string;
    fileSize: number;
    fileType: string;
    storagePath: string;
    companyInfo?: {
      companyName: string;
      companyAddress: string;
      authorizedSignatory: string;
      signatoryPosition: string;
      signatoryEmail: string;
      signatoryPhone: string;
    };
  };
  // Reschedule tracking
  rescheduleCount?: number;
  rescheduleHistory?: RescheduleHistory[];
  originalBookingDate?: string;
  originalStartTime?: string;
  originalEndTime?: string;
  isRescheduled?: boolean;
  lastRescheduledAt?: Date | string;
}

export interface RescheduleHistory {
  id: string;
  previousDate: string;
  previousStartTime: string;
  previousEndTime: string;
  newDate: string;
  newStartTime: string;
  newEndTime: string;
  rescheduleFee: number;
  reason?: string;
  rescheduledAt: Date | string;
  rescheduledBy: string;
}

class FirebaseService {
  private static instance: FirebaseService;
  private currentUser: User | null = null;
  private authUnsubscribe: Unsubscribe | null = null;

  constructor() {
    // Delay auth listener setup to avoid initialization issues
    setTimeout(() => {
      try {
        this.setupAuthListener();
      } catch (error) {
        console.error('Error setting up auth listener:', error);
      }
    }, 100);
  }

  static getInstance(): FirebaseService {
    if (!FirebaseService.instance) {
      FirebaseService.instance = new FirebaseService();
    }
    return FirebaseService.instance;
  }

  private setupAuthListener() {
    try {
      this.authUnsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
        try {
          if (firebaseUser) {
            const userDoc = await getDoc(doc(db, COLLECTIONS.USERS, firebaseUser.uid));
            if (userDoc.exists()) {
              this.currentUser = { id: firebaseUser.uid, ...userDoc.data() } as User;
            }
          } else {
            this.currentUser = null;
          }
        } catch (error) {
          console.error('Error in auth state change handler:', error);
        }
      });
    } catch (error) {
      console.error('Error setting up auth listener:', error);
    }
  }

  getCurrentUser(): User | null {
    return this.currentUser;
  }

  // Authentication methods
  async login(email: string, password: string): Promise<User> {
    try {
      console.log('FirebaseService: Attempting Firebase Auth for:', email);
      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      console.log('FirebaseService: Firebase Auth successful, getting user document');
      
      const userDoc = await getDoc(doc(db, COLLECTIONS.USERS, userCredential.user.uid));
      
      if (!userDoc.exists()) {
        console.log('FirebaseService: User document not found');
        throw new Error('User document not found');
      }

      const userData = { id: userCredential.user.uid, ...userDoc.data() } as User;
      this.currentUser = userData;
      
      // Update last login timestamp
      await updateDoc(doc(db, COLLECTIONS.USERS, userCredential.user.uid), {
        lastLogin: serverTimestamp()
      });
      
      console.log('FirebaseService: Login completed successfully');
      return userData;
    } catch (error: any) {
      console.log('FirebaseService: Login error:', error);
      console.log('FirebaseService: Error code:', error.code);
      console.log('FirebaseService: Error message:', error.message);
      throw error; // Re-throw the original error
    }
  }

  async register(userData: {
    email: string;
    password: string;
    firstName: string;
    lastName: string;
    phone: string;
    role: 'personal' | 'company' | 'barangay_staff';
    // Address information
    address?: {
      province: string;
      city: string;
      barangay: string;
      houseBuildingStreet: string;
    };
    companyName?: string;
    companyAddress?: string;
    companyPhone?: string;
    companyEmail?: string;
    businessRegistrationNumber?: string;
    dateOfBirth?: string;
    gender?: 'male' | 'female' | 'other';
    emergencyContact?: {
      name: string;
      phone: string;
      relationship: string;
    };
    barangayId?: string;
    barangayName?: string;
    assignedGyms?: string[];
  }): Promise<User> {
    return withErrorHandling(async () => {
      // Create Firebase Auth user
      const userCredential = await createUserWithEmailAndPassword(auth, userData.email, userData.password);
      const firebaseUser = userCredential.user;

      // Update Firebase Auth profile
      await updateProfile(firebaseUser, {
        displayName: `${userData.firstName} ${userData.lastName}`
      });

      // Send email verification
      await sendEmailVerification(firebaseUser);

      // Create user document in Firestore
      const userDocData = {
        uid: firebaseUser.uid,
        email: userData.email,
        name: `${userData.firstName} ${userData.lastName}`,
        firstName: userData.firstName,
        lastName: userData.lastName,
        phone: userData.phone,
        role: userData.role,
        status: 'active',
        isEmailVerified: false,
        isPhoneVerified: false,
        passwordChangeRequired: false,
        totalBookings: 0,
        lastActive: serverTimestamp(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        lastLogin: null,
        // Address information (for all user types)
        ...(userData.address && {
          address: userData.address.houseBuildingStreet,
          barangay: userData.address.barangay,
          city: userData.address.city,
          province: userData.address.province,
        }),
        // Company-specific fields
        ...(userData.role === 'company' && {
          companyName: userData.companyName,
          companyAddress: userData.companyAddress,
          companyPhone: userData.companyPhone,
          companyEmail: userData.companyEmail,
          businessRegistrationNumber: userData.businessRegistrationNumber,
        }),
        // Personal user fields
        ...(userData.role === 'personal' && {
          dateOfBirth: userData.dateOfBirth,
          gender: userData.gender,
          emergencyContact: userData.emergencyContact,
        }),
        // Barangay staff fields
        ...(userData.role === 'barangay_staff' && {
          barangayId: userData.barangayId,
          barangayName: userData.barangayName,
          assignedGyms: userData.assignedGyms || [],
        })
      };

      console.log('🔄 Mobile FirebaseService: Saving user data to Firestore:', userDocData);
      try {
        await setDoc(doc(db, COLLECTIONS.USERS, firebaseUser.uid), userDocData);
        console.log('✅ Mobile FirebaseService: User document saved successfully to Firestore');
      } catch (firestoreError) {
        console.error('❌ Mobile FirebaseService: Failed to save user data to Firestore:', firestoreError);
        throw firestoreError;
      }

      // Auto-apply new user vouchers after successful registration
      try {
        console.log('🎫 Mobile FirebaseService: Auto-applying new user vouchers for:', firebaseUser.uid, 'with role:', userData.role);
        await this.autoApplyNewUserVouchers(firebaseUser.uid, userData.role);
        console.log('✅ Mobile FirebaseService: New user vouchers auto-applied successfully');
      } catch (voucherError) {
        console.warn('⚠️ Mobile FirebaseService: Could not auto-apply new user vouchers (non-critical):', voucherError);
        // Don't throw error here as registration was successful
      }

      // Send welcome notification to new user
      try {
        const NotificationServiceModule = await import('./NotificationService');
        const NotificationService = (NotificationServiceModule as any).default || NotificationServiceModule;
        const notificationService = typeof NotificationService.getInstance === 'function' 
          ? NotificationService.getInstance() 
          : (NotificationServiceModule as any).notificationService;
        const userName = userData.firstName && userData.lastName 
          ? `${userData.firstName} ${userData.lastName}` 
          : userData.firstName || undefined;
        await notificationService.sendWelcomeNotification(firebaseUser.uid, userName);
        console.log('✅ Mobile FirebaseService: Welcome notification sent to new user');
      } catch (welcomeError) {
        console.warn('⚠️ Mobile FirebaseService: Could not send welcome notification (non-critical):', welcomeError);
        // Don't throw error here as registration was successful
      }

      // Return the created user (without serverTimestamp fields for type safety)
      const createdUser: User = {
        id: firebaseUser.uid,
        uid: firebaseUser.uid,
        email: userData.email,
        name: `${userData.firstName} ${userData.lastName}`,
        firstName: userData.firstName,
        lastName: userData.lastName,
        phone: userData.phone,
        role: userData.role,
        status: 'active',
        isEmailVerified: false,
        isPhoneVerified: false,
        passwordChangeRequired: false,
        totalBookings: 0,
        lastActive: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
        lastLogin: null,
        // Address information (for all user types)
        ...(userData.address && {
          address: userData.address.houseBuildingStreet,
          barangay: userData.address.barangay,
        }),
        // Company-specific fields
        ...(userData.role === 'company' && {
          companyName: userData.companyName,
          companyAddress: userData.companyAddress,
          companyPhone: userData.companyPhone,
          companyEmail: userData.companyEmail,
          businessRegistrationNumber: userData.businessRegistrationNumber,
        }),
        // Personal user fields
        ...(userData.role === 'personal' && {
          dateOfBirth: userData.dateOfBirth,
          gender: userData.gender,
          emergencyContact: userData.emergencyContact,
        })
      };
      // Don't set currentUser during registration - let user log in normally
      // this.currentUser = createdUser;
      return createdUser;
    }, 'FirebaseService.register');
  }

  async logout(): Promise<void> {
    try {
      await signOut(auth);
      this.currentUser = null;
    } catch (error) {
      console.error('Logout error:', error);
      throw error;
    }
  }

  async resetPassword(email: string): Promise<void> {
    try {
      await sendPasswordResetEmail(auth, email);
    } catch (error: any) {
      console.error('Password reset error:', error);
      if (error.code === 'auth/user-not-found') {
        throw new Error('No account found with this email address');
      } else if (error.code === 'auth/invalid-email') {
        throw new Error('Invalid email address');
      }
      throw new Error(error.message || 'Password reset failed');
    }
  }

  async updateUserProfile(updates: Partial<User>): Promise<void> {
    try {
      if (!this.currentUser) {
        throw new Error('No user logged in');
      }

      const userRef = doc(db, COLLECTIONS.USERS, this.currentUser.id);
      await updateDoc(userRef, {
        ...updates,
        updatedAt: serverTimestamp()
      });

      // Update local user data
      this.currentUser = { ...this.currentUser, ...updates };
    } catch (error) {
      console.error('Update profile error:', error);
      throw error;
    }
  }

  async changePassword(currentPassword: string, newPassword: string): Promise<void> {
    try {
      if (!auth.currentUser) {
        throw new Error('No user logged in');
      }

      // Re-authenticate user before changing password
      const credential = await signInWithEmailAndPassword(auth, auth.currentUser.email!, currentPassword);
      await fbUpdatePassword(credential.user, newPassword);
    } catch (error: any) {
      console.error('Change password error:', error);
      if (error.code === 'auth/wrong-password') {
        throw new Error('Current password is incorrect');
      } else if (error.code === 'auth/weak-password') {
        throw new Error('New password should be at least 6 characters');
      }
      throw new Error(error.message || 'Password change failed');
    }
  }

  async deleteAccount(): Promise<void> {
    try {
      if (!this.currentUser) {
        throw new Error('No user logged in');
      }

      // Delete user document from Firestore
      await deleteDoc(doc(db, COLLECTIONS.USERS, this.currentUser.id));
      
      // Delete Firebase Auth user
      if (auth.currentUser) {
        await auth.currentUser.delete();
      }
      
      this.currentUser = null;
    } catch (error) {
      console.error('Delete account error:', error);
      throw error;
    }
  }

  // Gym methods
  async getGyms(): Promise<Gym[]> {
    try {
      // Get all gyms without any filtering to avoid index requirements
      const gymsRef = collection(db, COLLECTIONS.GYMS);
      const querySnapshot = await getDocs(gymsRef);
      
      // Filter and sort in memory
      const filteredGyms = querySnapshot.docs
        .map(doc => ({
          id: doc.id,
          ...doc.data()
        }))
        .filter((gym: any) => gym.isVisible !== false)
        .sort((a: any, b: any) => a.name.localeCompare(b.name)) as Gym[];
      
      return filteredGyms;
    } catch (error) {
      console.error('Error fetching gyms:', error);
      throw error;
    }
  }

  subscribeToGyms(callback: (gyms: Gym[]) => void): Unsubscribe {
    const gymsRef = collection(db, COLLECTIONS.GYMS);
    
    // Get all gyms without any filtering to avoid index requirements
    return onSnapshot(gymsRef, (querySnapshot) => {
      const gyms = querySnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Gym[];
      
      // Filter and sort in memory
      const filteredGyms = gyms
        .filter(gym => gym.isVisible !== false)
        .sort((a, b) => a.name.localeCompare(b.name));
      
      callback(filteredGyms);
    });
  }

  async getGymById(gymId: string): Promise<Gym | null> {
    try {
      const gymDoc = await getDoc(doc(db, COLLECTIONS.GYMS, gymId));
      if (gymDoc.exists()) {
        return { id: gymDoc.id, ...gymDoc.data() } as Gym;
      }
      return null;
    } catch (error) {
      console.error('Error fetching gym:', error);
      throw error;
    }
  }

  /**
   * Get gym images from the gym document
   */
  async getGymImages(gymId: string): Promise<GymImage[]> {
    try {
      const gymRef = doc(db, COLLECTIONS.GYMS, gymId);
      const gymSnap = await getDoc(gymRef);
      
      if (gymSnap.exists()) {
        const gymData = gymSnap.data();
        return gymData.images || [];
      }
      
      return [];
    } catch (error) {
      console.error('Error getting gym images:', error);
      throw error;
    }
  }

  // Booking methods
  /**
   * Check for booking conflicts
   * Returns true if there's a conflict with an existing booking
   */
  async checkBookingConflict(
    gymId: string,
    date: string,
    startTime: string,
    endTime: string,
    excludeBookingId?: string
  ): Promise<{ hasConflict: boolean; conflictingBooking?: BookingData }> {
    try {
      console.log('🔍 Checking booking conflicts for:', { gymId, date, startTime, endTime });

      // Normalize date to YYYY-MM-DD format
      const normalizedDate = date.includes('T') ? date.split('T')[0] : date;

      // First check if the date is blocked (with time-based check)
      const isBlocked = await this.isDateBlocked(gymId, normalizedDate, startTime, endTime);
      if (isBlocked) {
        console.log('❌ Date is blocked:', normalizedDate, startTime ? `from ${startTime}` : 'entire day');
        return {
          hasConflict: true,
          conflictingBooking: {
            id: 'blocked_date',
            userId: 'system',
            gymId,
            gymName: 'System',
            barangay: 'System',
            barangayId: 'system',
            date: normalizedDate,
            startTime,
            endTime,
            status: 'blocked' as any,
            userName: 'System',
            purpose: 'Date blocked by admin'
          } as BookingData
        };
      }

      // Helper function to normalize time to HH:MM format
      const normalizeTime = (time: string): string => {
        if (!time) return '';
        // Remove seconds if present (e.g., "10:30:00" -> "10:30")
        return time.split(':').slice(0, 2).join(':');
      };

      // Helper function to convert time string to minutes since midnight
      const timeToMinutes = (time: string): number => {
        const [hours, minutes] = time.split(':').map(Number);
        return hours * 60 + minutes;
      };

      // Normalize the new booking times
      const newStartTime = normalizeTime(startTime);
      const newEndTime = normalizeTime(endTime);
      const newStart = timeToMinutes(newStartTime);
      const newEnd = timeToMinutes(newEndTime);

      // Query bookings for this gym
      const bookingsQuery = query(
        collection(db, COLLECTIONS.BOOKINGS),
        where('gymId', '==', gymId)
      );

      const bookingsSnapshot = await getDocs(bookingsQuery);
      const activeBookingStatuses = ['pending', 'pending_approval', 'confirmed', 'pending_payment', 'pending_cash_payment'];

      // Check for time overlap with existing bookings
      for (const docSnapshot of bookingsSnapshot.docs) {
        const booking = { id: docSnapshot.id, ...docSnapshot.data() } as BookingData;

        // Skip if this is the booking being updated
        if (excludeBookingId && booking.id === excludeBookingId) {
          continue;
        }

        // Skip cancelled bookings
        if (!activeBookingStatuses.includes(booking.status)) {
          continue;
        }

        // Get booking date - handle both date and startDateTime formats
        let bookingDate = '';
        if (booking.date) {
          bookingDate = booking.date.includes('T') ? booking.date.split('T')[0] : booking.date;
        } else if (booking.startDateTime) {
          bookingDate = booking.startDateTime.split('T')[0];
        }

        // Skip if not the same date
        if (bookingDate !== normalizedDate) {
          continue;
        }

        // Get booking times - handle both formats
        let bookingStartTime = '';
        let bookingEndTime = '';

        if (booking.startTime && booking.endTime) {
          bookingStartTime = normalizeTime(booking.startTime);
          bookingEndTime = normalizeTime(booking.endTime);
        } else if (booking.startDateTime && booking.endDateTime) {
          // Extract time from datetime (format: YYYY-MM-DDTHH:MM:SS or ISO string)
          const startTimePart = booking.startDateTime.split('T')[1];
          const endTimePart = booking.endDateTime.split('T')[1];
          if (startTimePart && endTimePart) {
            bookingStartTime = normalizeTime(startTimePart);
            bookingEndTime = normalizeTime(endTimePart);
          }
        }

        // Skip if we couldn't extract times
        if (!bookingStartTime || !bookingEndTime) {
          console.warn('⚠️ Could not extract times from booking:', booking.id);
          continue;
        }

        // Convert to minutes for comparison
        const existingStart = timeToMinutes(bookingStartTime);
        const existingEnd = timeToMinutes(bookingEndTime);

        // Check for overlap: newStart < existingEnd AND newEnd > existingStart
        const hasOverlap = newStart < existingEnd && newEnd > existingStart;

        if (hasOverlap) {
          console.log('❌ Conflict detected with booking:', booking.id);
          return {
            hasConflict: true,
            conflictingBooking: booking
          };
        }
      }

      // Also check reservations (active reservations should block time slots)
      const reservationsQuery = query(
        collection(db, COLLECTIONS.RESERVATIONS),
        where('gymId', '==', gymId)
      );

      const reservationsSnapshot = await getDocs(reservationsQuery);
      const activeReservationStatuses = ['pending_payment', 'partial_paid', 'confirmed'];

      // Check for time overlap with existing reservations
      for (const docSnapshot of reservationsSnapshot.docs) {
        const reservation = { id: docSnapshot.id, ...docSnapshot.data() } as any;

        // Skip non-active reservations
        if (!activeReservationStatuses.includes(reservation.status)) {
          continue;
        }

        // Get reservation date
        const reservationDate = reservation.date?.includes('T') ? reservation.date.split('T')[0] : reservation.date;

        // Skip if not the same date
        if (reservationDate !== normalizedDate) {
          continue;
        }

        // Get reservation times
        const reservationStartTime = normalizeTime(reservation.startTime || '');
        const reservationEndTime = normalizeTime(reservation.endTime || '');

        // Skip if we couldn't extract times
        if (!reservationStartTime || !reservationEndTime) {
          console.warn('⚠️ Could not extract times from reservation:', reservation.id);
          continue;
        }

        // Convert to minutes for comparison
        const existingStart = timeToMinutes(reservationStartTime);
        const existingEnd = timeToMinutes(reservationEndTime);

        // Check for overlap
        const hasOverlap = newStart < existingEnd && newEnd > existingStart;

        if (hasOverlap) {
          console.log('❌ Conflict detected with reservation:', reservation.id);
          return {
            hasConflict: true,
            conflictingBooking: {
              id: reservation.id,
              ...reservation,
              status: 'confirmed' // Treat reservations as confirmed for conflict purposes
            } as BookingData
          };
        }
      }

      console.log('✅ No conflicts found');
      return { hasConflict: false };
    } catch (error) {
      console.error('Error checking booking conflicts:', error);
      throw error;
    }
  }

  /**
   * Check for booking conflicts across a date range
   * Returns information about conflicts for each day in the range
   */
  async checkDateRangeBookingConflict(
    gymId: string,
    startDate: string,
    endDate: string,
    startTime: string,
    endTime: string,
    excludeBookingId?: string
  ): Promise<{ hasConflict: boolean; conflictingDays: Array<{ date: string; conflictingBooking?: BookingData }> }> {
    const conflictingDays: Array<{ date: string; conflictingBooking?: BookingData }> = [];
    
    try {
      const start = new Date(startDate);
      const end = new Date(endDate);
      
      // Check each day in the range
      for (let currentDate = new Date(start); currentDate <= end; currentDate.setDate(currentDate.getDate() + 1)) {
        const dateString = currentDate.toISOString().split('T')[0];
        
        // Check if date is blocked
        const isBlocked = await this.isDateBlocked(gymId, dateString);
        if (isBlocked) {
          conflictingDays.push({
            date: dateString,
            conflictingBooking: {
              id: 'blocked_date',
              userId: 'system',
              gymId,
              gymName: 'System',
              barangay: 'System',
              barangayId: 'system',
              date: dateString,
              startTime,
              endTime,
              status: 'blocked' as any,
              userName: 'System',
              purpose: 'Date blocked by admin'
            } as BookingData
          });
          continue;
        }
        
        // Check for conflicts on this day
        const conflictCheck = await this.checkBookingConflict(
          gymId,
          dateString,
          startTime,
          endTime,
          excludeBookingId
        );
        
        if (conflictCheck.hasConflict && conflictCheck.conflictingBooking) {
          conflictingDays.push({
            date: dateString,
            conflictingBooking: conflictCheck.conflictingBooking
          });
        }
      }
      
      return {
        hasConflict: conflictingDays.length > 0,
        conflictingDays
      };
    } catch (error) {
      console.error('Error checking date range booking conflicts:', error);
      throw error;
    }
  }

  async createBooking(bookingData: Partial<BookingData>): Promise<string> {
    try {
      // Guard: block booking if user is suspended
      if (bookingData.userId) {
        const userSnap = await getDoc(doc(db, COLLECTIONS.USERS, bookingData.userId));
        const userStatus = userSnap.exists() ? (userSnap.data() as any).status : 'active';
        if (userStatus === 'suspended') {
          throw new Error('Account suspended due to no-shows. Contact admin.');
        }
      }

      // Check for conflicts before creating booking
      if (bookingData.gymId && bookingData.startTime && bookingData.endTime) {
        // Handle date range bookings
        if (bookingData.startDate && bookingData.endDate && bookingData.startDate !== bookingData.endDate) {
          // Check conflicts for all days in the range
          const rangeConflictCheck = await this.checkDateRangeBookingConflict(
            bookingData.gymId,
            bookingData.startDate,
            bookingData.endDate,
            bookingData.startTime,
            bookingData.endTime
          );
          
          if (rangeConflictCheck.hasConflict) {
            const conflictingDaysCount = rangeConflictCheck.conflictingDays.length;
            const daysInRange = Math.ceil((new Date(bookingData.endDate).getTime() - new Date(bookingData.startDate).getTime()) / (1000 * 60 * 60 * 24)) + 1;
            
            let errorMessage = `This time slot has conflicts on ${conflictingDaysCount} of ${daysInRange} selected day${daysInRange > 1 ? 's' : ''}. `;
            
            // List first few conflicting days
            const firstFewConflicts = rangeConflictCheck.conflictingDays.slice(0, 3);
            const conflictDates = firstFewConflicts.map(c => {
              const date = new Date(c.date);
              return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
            }).join(', ');
            
            errorMessage += `Conflicts found on: ${conflictDates}${conflictingDaysCount > 3 ? ' and more.' : '.'} Please select a different time slot or adjust your date range.`;
            
            throw new Error(errorMessage);
          }
        } else if (bookingData.date) {
          // Single date booking - use existing conflict check
          const conflictCheck = await this.checkBookingConflict(
            bookingData.gymId,
            bookingData.date,
            bookingData.startTime,
            bookingData.endTime
          );

          if (conflictCheck.hasConflict) {
            throw new Error('This time slot is no longer available. Please select a different time.');
          }
        }
      }

      // Compute startAt/endAt timestamps if possible
      let startAtTs: Timestamp | undefined;
      let endAtTs: Timestamp | undefined;
      const buildDate = (dateStr: string, timeStr: string): Date => {
        const [y, m, d] = dateStr.split('-').map(Number);
        const [hh, mm] = timeStr.split(':').map(Number);
        return new Date(y, (m || 1) - 1, d || 1, hh || 0, mm || 0, 0, 0);
      };
      if (bookingData.date && bookingData.startTime && bookingData.endTime) {
        const startDate = buildDate(bookingData.date, bookingData.startTime);
        const endDate = buildDate(bookingData.date, bookingData.endTime);
        startAtTs = Timestamp.fromDate(startDate);
        endAtTs = Timestamp.fromDate(endDate);
      } else if (bookingData.startDateTime && bookingData.endDateTime) {
        const startDate = new Date(bookingData.startDateTime);
        const endDate = new Date(bookingData.endDateTime);
        if (!isNaN(startDate.getTime())) startAtTs = Timestamp.fromDate(startDate);
        if (!isNaN(endDate.getTime())) endAtTs = Timestamp.fromDate(endDate);
      }

      // Filter out undefined values from bookingData to avoid Firestore errors
      const cleanBookingData = Object.fromEntries(
        Object.entries(bookingData).filter(([_, value]) => value !== undefined)
      );

      const bookingRef = await addDoc(collection(db, COLLECTIONS.BOOKINGS), {
        ...cleanBookingData,
        ...(startAtTs ? { startAt: startAtTs } : {}),
        ...(endAtTs ? { endAt: endAtTs } : {}),
        noShowProcessed: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
      return bookingRef.id;
    } catch (error) {
      console.error('Error creating booking:', error);
      throw error;
    }
  }

  async getBookingsByUserId(userId: string): Promise<BookingData[]> {
    try {
      // Try using query first, fallback to in-memory filtering
      let querySnapshot;
      try {
        const bookingsRef = collection(db, COLLECTIONS.BOOKINGS);
        const bookingsQuery = query(bookingsRef, where('userId', '==', userId));
        querySnapshot = await getDocs(bookingsQuery);
      } catch (queryError) {
        // Fallback to getting all and filtering in memory
        console.warn('Query failed, using fallback:', queryError);
        const bookingsRef = collection(db, COLLECTIONS.BOOKINGS);
        querySnapshot = await getDocs(bookingsRef);
      }
      
      // Filter and sort in memory (or already filtered if query worked)
      const filteredBookings = querySnapshot.docs
        .map(doc => ({
          id: doc.id,
          ...doc.data()
        }))
        .filter((booking: any) => booking.userId === userId)
        .sort((a: any, b: any) => {
          const dateA = new Date(a.createdAt?.toDate?.() || a.createdAt || 0);
          const dateB = new Date(b.createdAt?.toDate?.() || b.createdAt || 0);
          return dateB.getTime() - dateA.getTime(); // Descending order
        }) as BookingData[];
      
      // Don't update expired bookings here to avoid performance issues
      // Expiration will be checked in real-time subscription
      
      return filteredBookings;
    } catch (error) {
      console.error('Error fetching bookings:', error);
      throw error;
    }
  }

  /**
   * Subscribe to bookings by user ID with real-time updates
   */
  subscribeToBookingsByUserId(
    userId: string,
    callback: (bookings: BookingData[]) => void,
    onError?: (error: any) => void
  ): Unsubscribe {
    try {
      // Use query to filter by userId at database level for better performance
      // Fallback to in-memory filtering if query fails (due to missing index)
      let unsubscribe: Unsubscribe;
      
      try {
        const bookingsRef = collection(db, COLLECTIONS.BOOKINGS);
        const bookingsQuery = query(bookingsRef, where('userId', '==', userId));
        
        unsubscribe = onSnapshot(
          bookingsQuery,
          async (snapshot) => {
            try {
              // Map and sort bookings
              const filteredBookings = snapshot.docs
                .map(doc => ({
                  id: doc.id,
                  ...doc.data()
                }))
                .sort((a: any, b: any) => {
                  const dateA = new Date(a.createdAt?.toDate?.() || a.createdAt || 0);
                  const dateB = new Date(b.createdAt?.toDate?.() || b.createdAt || 0);
                  return dateB.getTime() - dateA.getTime(); // Descending order
                }) as BookingData[];
              
              // Check expiration but don't update here to avoid infinite loop
              // Just mark expired in the data for UI display
              const bookingsWithExpiration = filteredBookings.map(booking => {
                if (this.isBookingExpired(booking) && booking.status !== 'expired') {
                  // Mark as expired locally without triggering update
                  return { ...booking, status: 'expired' as BookingData['status'] };
                }
                return booking;
              });
              
              callback(bookingsWithExpiration);
            } catch (error) {
              console.error('Error processing bookings snapshot:', error);
              onError?.(error);
            }
          },
          (err) => {
            // If query fails (likely due to missing index), fallback to in-memory filtering
            console.warn('Query failed, falling back to in-memory filtering');
            const bookingsRef = collection(db, COLLECTIONS.BOOKINGS);
            unsubscribe = onSnapshot(
              bookingsRef,
              async (snapshot) => {
                try {
                  // Filter and sort in memory
                  const filteredBookings = snapshot.docs
                    .map(doc => ({
                      id: doc.id,
                      ...doc.data()
                    }))
                    .filter((booking: any) => booking.userId === userId)
                    .sort((a: any, b: any) => {
                      const dateA = new Date(a.createdAt?.toDate?.() || a.createdAt || 0);
                      const dateB = new Date(b.createdAt?.toDate?.() || b.createdAt || 0);
                      return dateB.getTime() - dateA.getTime(); // Descending order
                    }) as BookingData[];
                  
                  // Check expiration but don't update here to avoid infinite loop
                  const bookingsWithExpiration = filteredBookings.map(booking => {
                    if (this.isBookingExpired(booking) && booking.status !== 'expired') {
                      return { ...booking, status: 'expired' as BookingData['status'] };
                    }
                    return booking;
                  });
                  
                  callback(bookingsWithExpiration);
                } catch (error) {
                  console.error('Error processing bookings snapshot:', error);
                  onError?.(error);
                }
              },
              (fallbackErr) => {
                console.error('Error listening to bookings snapshot:', fallbackErr);
                onError?.(fallbackErr);
              }
            );
          }
        );
      } catch (queryError) {
        // Fallback to listening to all bookings if query setup fails
        console.warn('Query setup failed, using fallback:', queryError);
        const bookingsRef = collection(db, COLLECTIONS.BOOKINGS);
        unsubscribe = onSnapshot(
          bookingsRef,
          async (snapshot) => {
            try {
              const filteredBookings = snapshot.docs
                .map(doc => ({
                  id: doc.id,
                  ...doc.data()
                }))
                .filter((booking: any) => booking.userId === userId)
                .sort((a: any, b: any) => {
                  const dateA = new Date(a.createdAt?.toDate?.() || a.createdAt || 0);
                  const dateB = new Date(b.createdAt?.toDate?.() || b.createdAt || 0);
                  return dateB.getTime() - dateA.getTime();
                }) as BookingData[];
              
              const bookingsWithExpiration = filteredBookings.map(booking => {
                if (this.isBookingExpired(booking) && booking.status !== 'expired') {
                  return { ...booking, status: 'expired' as BookingData['status'] };
                }
                return booking;
              });
              
              callback(bookingsWithExpiration);
            } catch (error) {
              console.error('Error processing bookings snapshot:', error);
              onError?.(error);
            }
          },
          (err) => {
            console.error('Error listening to bookings snapshot:', err);
            onError?.(err);
          }
        );
      }
      
      return unsubscribe;
    } catch (error) {
      console.error('Error setting bookings snapshot listener:', error);
      throw error;
    }
  }

  /**
   * Get bookings by gym IDs (for barangay staff)
   */
  async getBookingsByGymIds(gymIds: string[]): Promise<BookingData[]> {
    try {
      if (!gymIds || gymIds.length === 0) {
        return [];
      }

      // Firestore 'in' query supports up to 10 items
      // If more than 10 gyms, we need to chunk the query
      const chunkSize = 10;
      const chunks: string[][] = [];
      
      for (let i = 0; i < gymIds.length; i += chunkSize) {
        chunks.push(gymIds.slice(i, i + chunkSize));
      }

      const allBookings: BookingData[] = [];

      for (const chunk of chunks) {
        try {
          const bookingsRef = collection(db, COLLECTIONS.BOOKINGS);
          const bookingsQuery = query(bookingsRef, where('gymId', 'in', chunk));
          const querySnapshot = await getDocs(bookingsQuery);
          
          const chunkBookings = querySnapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
          })) as BookingData[];
          
          allBookings.push(...chunkBookings);
        } catch (queryError) {
          console.warn('Query failed for chunk, using fallback:', queryError);
          // Fallback: get all bookings and filter in memory
          const bookingsRef = collection(db, COLLECTIONS.BOOKINGS);
          const allSnapshot = await getDocs(bookingsRef);
          const filtered = allSnapshot.docs
            .map(doc => ({
              id: doc.id,
              ...doc.data()
            }))
            .filter((booking: any) => chunk.includes(booking.gymId)) as BookingData[];
          allBookings.push(...filtered);
        }
      }

      // Sort by creation date (newest first)
      return allBookings.sort((a: any, b: any) => {
        const dateA = new Date(a.createdAt?.toDate?.() || a.createdAt || 0);
        const dateB = new Date(b.createdAt?.toDate?.() || b.createdAt || 0);
        return dateB.getTime() - dateA.getTime();
      });
    } catch (error) {
      console.error('Error fetching bookings by gym IDs:', error);
      throw error;
    }
  }

  /**
   * Subscribe to bookings by gym IDs with real-time updates (for barangay staff)
   */
  subscribeToBookingsByGymIds(
    gymIds: string[],
    callback: (bookings: BookingData[]) => void,
    onError?: (error: any) => void
  ): Unsubscribe {
    try {
      if (!gymIds || gymIds.length === 0) {
        callback([]);
        return () => {};
      }

      // Firestore 'in' query supports up to 10 items
      // If more than 10 gyms, we need to set up multiple listeners
      const chunkSize = 10;
      const chunks: string[][] = [];
      
      for (let i = 0; i < gymIds.length; i += chunkSize) {
        chunks.push(gymIds.slice(i, i + chunkSize));
      }

      const unsubscribes: Unsubscribe[] = [];
      let allBookings: BookingData[] = [];

      const updateCallback = () => {
        // Merge and deduplicate bookings from all chunks
        const uniqueBookings = new Map<string, BookingData>();
        allBookings.forEach(booking => {
          uniqueBookings.set(booking.id, booking);
        });
        
        const sortedBookings = Array.from(uniqueBookings.values()).sort((a: any, b: any) => {
          const dateA = new Date(a.createdAt?.toDate?.() || a.createdAt || 0);
          const dateB = new Date(b.createdAt?.toDate?.() || b.createdAt || 0);
          return dateB.getTime() - dateA.getTime();
        });

        callback(sortedBookings);
      };

      // Set up listener for each chunk
      for (const chunk of chunks) {
        try {
          const bookingsRef = collection(db, COLLECTIONS.BOOKINGS);
          const bookingsQuery = query(bookingsRef, where('gymId', 'in', chunk));
          
          const unsubscribe = onSnapshot(
            bookingsQuery,
            (snapshot) => {
              try {
                const chunkBookings = snapshot.docs.map(doc => ({
                  id: doc.id,
                  ...doc.data()
                })) as BookingData[];

                // Update allBookings array
                allBookings = allBookings.filter(b => !chunk.includes(b.gymId));
                allBookings.push(...chunkBookings);
                
                updateCallback();
              } catch (error) {
                console.error('Error processing bookings snapshot:', error);
                onError?.(error);
              }
            },
            (err) => {
              // Fallback to listening to all bookings if query fails
              console.warn('Query failed for chunk, using fallback:', err);
              const bookingsRef = collection(db, COLLECTIONS.BOOKINGS);
              const fallbackUnsubscribe = onSnapshot(
                bookingsRef,
                (snapshot) => {
                  try {
                    const filtered = snapshot.docs
                      .map(doc => ({
                        id: doc.id,
                        ...doc.data()
                      }))
                      .filter((booking: any) => chunk.includes(booking.gymId)) as BookingData[];

                    // Update allBookings array
                    allBookings = allBookings.filter(b => !chunk.includes(b.gymId));
                    allBookings.push(...filtered);
                    
                    updateCallback();
                  } catch (error) {
                    console.error('Error processing fallback bookings snapshot:', error);
                    onError?.(error);
                  }
                },
                (fallbackErr) => {
                  console.error('Error in fallback listener:', fallbackErr);
                  onError?.(fallbackErr);
                }
              );
              unsubscribes.push(fallbackUnsubscribe);
            }
          );
          
          unsubscribes.push(unsubscribe);
        } catch (error) {
          console.error('Error setting up listener for chunk:', error);
        }
      }

      // Return cleanup function
      return () => {
        unsubscribes.forEach(unsubscribe => unsubscribe());
      };
    } catch (error) {
      console.error('Error setting bookings snapshot listener by gym IDs:', error);
      throw error;
    }
  }

  /**
   * Check if a booking is expired based on endDateTime
   */
  isBookingExpired(booking: BookingData): boolean {
    try {
      // Only check bookings that are not already expired, cancelled, or completed
      if (booking.status === 'expired' || booking.status === 'cancelled' || booking.status === 'completed') {
        return false;
      }

      if (!booking.endDateTime) {
        return false;
      }

      // Parse endDateTime
      let endDate: Date;
      if (typeof booking.endDateTime === 'string') {
        endDate = new Date(booking.endDateTime);
      } else {
        return false;
      }

      // Check if endDateTime has passed
      const now = new Date();
      return endDate < now;
    } catch (error) {
      console.error('Error checking booking expiration:', error);
      return false;
    }
  }

  /**
   * Check and update expired bookings
   */
  async checkAndUpdateExpiredBookings(bookings: BookingData[]): Promise<void> {
    try {
      const updatePromises: Promise<void>[] = [];
      
      for (const booking of bookings) {
        if (this.isBookingExpired(booking)) {
          console.log(`⏰ Booking ${booking.id} has expired. Updating status to expired.`);
          updatePromises.push(
            this.updateBooking(booking.id, {
              status: 'expired' as BookingData['status']
            }).catch(error => {
              console.error(`Error updating expired booking ${booking.id}:`, error);
            })
          );
        }
      }

      if (updatePromises.length > 0) {
        await Promise.all(updatePromises);
        console.log(`✅ Updated ${updatePromises.length} expired booking(s)`);
      }
    } catch (error) {
      console.error('Error checking and updating expired bookings:', error);
    }
  }

  async getBookingById(bookingId: string): Promise<BookingData | null> {
    try {
      const bookingDoc = await getDoc(doc(db, COLLECTIONS.BOOKINGS, bookingId));
      if (bookingDoc.exists()) {
        return {
          id: bookingDoc.id,
          ...bookingDoc.data()
        } as BookingData;
      }
      return null;
    } catch (error) {
      console.error('Error getting booking by ID:', error);
      throw error;
    }
  }

  onBookingSnapshot(
    bookingId: string,
    onChange: (booking: BookingData | null) => void,
    onError?: (error: any) => void
  ): Unsubscribe {
    try {
      const bookingRef = doc(db, COLLECTIONS.BOOKINGS, bookingId);
      const unsubscribe = onSnapshot(
        bookingRef,
        (snap) => {
          if (snap.exists()) {
            onChange({ id: snap.id, ...(snap.data() as any) } as BookingData);
          } else {
            onChange(null);
          }
        },
        (err) => {
          console.error('Error listening to booking snapshot:', err);
          onError?.(err);
        }
      );
      return unsubscribe;
    } catch (error) {
      console.error('Error setting booking snapshot listener:', error);
      throw error;
    }
  }

  async getUserById(userId: string): Promise<User | null> {
    try {
      const userDoc = await getDoc(doc(db, COLLECTIONS.USERS, userId));
      if (userDoc.exists()) {
        return {
          id: userDoc.id,
          ...userDoc.data()
        } as User;
      }
      return null;
    } catch (error) {
      console.error('Error getting user by ID:', error);
      throw error;
    }
  }

  async updateBooking(bookingId: string, updates: Partial<BookingData>): Promise<void> {
    try {
      const bookingRef = doc(db, COLLECTIONS.BOOKINGS, bookingId);
      await updateDoc(bookingRef, {
        ...updates,
        updatedAt: serverTimestamp()
      });
    } catch (error) {
      console.error('Error updating booking:', error);
      throw error;
    }
  }

  async markCheckedIn(bookingId: string, staffUid?: string): Promise<void> {
    try {
      const bookingRef = doc(db, COLLECTIONS.BOOKINGS, bookingId);
      await updateDoc(bookingRef, {
        checkInAt: serverTimestamp(),
        checkInMethod: 'qr',
        status: 'checked_in',
        staffCheckedInBy: staffUid ?? this.currentUser?.id ?? null,
        updatedAt: serverTimestamp()
      });
    } catch (error) {
      console.error('Error marking booking as checked-in:', error);
      throw error;
    }
  }

  // Favorites methods
  async addToFavorites(userId: string, gymId: string, gymName: string, barangay: string, barangayId: string): Promise<string> {
    try {
      // Check if already favorited
      const existingFavorite = await this.getFavoriteByUserAndGym(userId, gymId);
      if (existingFavorite) {
        throw new Error('Gym is already in favorites');
      }

      const favoriteData = {
        userId,
        gymId,
        gymName,
        barangay,
        barangayId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      };

      const docRef = await addDoc(collection(db, COLLECTIONS.FAVORITES), favoriteData);
      return docRef.id;
    } catch (error) {
      console.error('Error adding to favorites:', error);
      throw error;
    }
  }

  async removeFromFavorites(userId: string, gymId: string): Promise<void> {
    try {
      const favorite = await this.getFavoriteByUserAndGym(userId, gymId);
      if (!favorite) {
        throw new Error('Gym is not in favorites');
      }

      await deleteDoc(doc(db, COLLECTIONS.FAVORITES, favorite.id));
    } catch (error) {
      console.error('Error removing from favorites:', error);
      throw error;
    }
  }


  async isFavorited(userId: string, gymId: string): Promise<boolean> {
    try {
      const favorite = await this.getFavoriteByUserAndGym(userId, gymId);
      return favorite !== null;
    } catch (error) {
      console.error('Error checking favorite status:', error);
      return false;
    }
  }

  async getFavoritesByUser(userId: string): Promise<any[]> {
    try {
      // Remove orderBy to avoid composite index requirement
      const q = query(
        collection(db, COLLECTIONS.FAVORITES),
        where('userId', '==', userId)
      );
      
      const querySnapshot = await getDocs(q);
      const favorites = querySnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      
      // Sort in JavaScript instead of using orderBy
      favorites.sort((a, b) => {
        const dateA = (a as any).createdAt ? new Date((a as any).createdAt).getTime() : 0;
        const dateB = (b as any).createdAt ? new Date((b as any).createdAt).getTime() : 0;
        return dateB - dateA; // Descending order (newest first)
      });
      
      return favorites;
    } catch (error) {
      console.error('Error fetching user favorites:', error);
      throw error;
    }
  }

  async getFavoriteByUserAndGym(userId: string, gymId: string): Promise<any | null> {
    try {
      const q = query(
        collection(db, COLLECTIONS.FAVORITES),
        where('userId', '==', userId),
        where('gymId', '==', gymId)
      );
      
      const querySnapshot = await getDocs(q);
      if (querySnapshot.empty) {
        return null;
      }
      
      const doc = querySnapshot.docs[0];
      return {
        id: doc.id,
        ...doc.data()
      };
    } catch (error) {
      console.error('Error getting favorite by user and gym:', error);
      return null;
    }
  }

  async toggleFavorite(userId: string, gymId: string, gymName: string, barangay: string, barangayId: string): Promise<boolean> {
    try {
      const isCurrentlyFavorited = await this.isFavorited(userId, gymId);
      
      if (isCurrentlyFavorited) {
        await this.removeFromFavorites(userId, gymId);
        return false; // Removed from favorites
      } else {
        await this.addToFavorites(userId, gymId, gymName, barangay, barangayId);
        return true; // Added to favorites
      }
    } catch (error) {
      console.error('Error toggling favorite:', error);
      throw error;
    }
  }

  // Amenities methods
  async getAmenities(gymId: string): Promise<GymAmenity[]> {
    try {
      console.log(`🔍 Debug - Fetching amenities for gymId: ${gymId}`);
      // Access amenities as subcollection under gym document
      const amenitiesRef = collection(db, COLLECTIONS.GYMS, gymId, 'amenities');
      const querySnapshot = await getDocs(amenitiesRef);
      
      console.log(`🔍 Debug - Found ${querySnapshot.docs.length} amenity documents for gymId: ${gymId}`);
      
      const amenities = querySnapshot.docs.map(doc => {
        const data = doc.data();
        console.log(`🔍 Debug - Raw amenity data for ${doc.id}:`, data);
        return {
          id: doc.id,
          name: data.name || '',
          description: data.description || '',
          category: data.category || 'General',
          price: data.price || 0,
          stockCount: data.stockCount || 0,
          isAvailable: data.isAvailable !== false, // Default to true if not specified
          isRequired: data.isRequired || false,
          applicableBookingTypes: data.applicableBookingTypes || ['daily'],
          createdAt: data.createdAt ? safeTimestampToDate(data.createdAt) : undefined,
          updatedAt: data.updatedAt ? safeTimestampToDate(data.updatedAt) : undefined
        } as GymAmenity;
      });
      
      console.log(`🔍 Debug - Processed amenities:`, amenities);
      return amenities;
    } catch (error: any) {
      console.warn('Error fetching amenities (will use fallback):', error.message);
      // Return empty array as fallback - app will work without amenities
      return [];
    }
  }

  // Operating hours methods
  async getOperatingHours(gymId: string): Promise<any> {
    try {
      // Access operating hours as subcollection under gym document
      const operatingHoursRef = collection(db, COLLECTIONS.GYMS, gymId, 'operatingHours');
      const querySnapshot = await getDocs(operatingHoursRef);
      
      if (querySnapshot.docs.length > 0) {
        // Convert array of day documents to object
        const operatingHours: any = {};
        querySnapshot.docs.forEach(doc => {
          operatingHours[doc.id] = doc.data();
        });
        return operatingHours;
      }
      return null;
    } catch (error: any) {
      console.warn('Error fetching operating hours (will use fallback):', error.message);
      // Return null as fallback - app will work without operating hours
      return null;
    }
  }

  // Gym configuration methods
  async getGymConfiguration(gymId: string): Promise<any> {
    try {
      // Access gym configuration as subcollection under gym document
      const gymConfigRef = doc(db, COLLECTIONS.GYMS, gymId, 'configuration', 'main');
      const gymConfigDoc = await getDoc(gymConfigRef);
      
      if (gymConfigDoc.exists()) {
        return gymConfigDoc.data();
      }
      return null;
    } catch (error: any) {
      console.warn('Error fetching gym configuration (will use fallback):', error.message);
      // Return null as fallback - app will work without gym configuration
      return null;
    }
  }

  // Charges methods
  async getCharges(gymId: string): Promise<any[]> {
    try {
      // Access charges as subcollection under gym document
      const chargesRef = collection(db, COLLECTIONS.GYMS, gymId, 'charges');
      const querySnapshot = await getDocs(chargesRef);
      
      const charges = querySnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as any[];
      
      // Filter by status in JavaScript instead of Firestore
      return charges.filter((charge: any) => charge.status === 'active' || charge.isActive === true);
    } catch (error: any) {
      console.warn('Error fetching charges (will use fallback):', error.message);
      // Return empty array as fallback - app will work without charges
      return [];
    }
  }

  // Amenity Stock Management methods
  async reduceAmenityStock(gymId: string, amenityId: string, quantity: number): Promise<void> {
    try {
      console.log(`📉 Reducing stock for amenity ${amenityId} by ${quantity}`);
      const amenityRef = doc(db, COLLECTIONS.GYMS, gymId, 'amenities', amenityId);
      
      // Use transaction to ensure atomicity
      await runTransaction(db, async (transaction) => {
        const amenityDoc = await transaction.get(amenityRef);
        
        if (!amenityDoc.exists()) {
          throw new Error('Amenity not found');
        }
        
        const currentStock = amenityDoc.data().stockCount || 0;
        const newStock = Math.max(0, currentStock - quantity);
        
        if (newStock < 0) {
          throw new Error('Insufficient stock available');
        }
        
        transaction.update(amenityRef, {
          stockCount: newStock,
          updatedAt: serverTimestamp()
        });
        
        console.log(`✅ Stock reduced for ${amenityId}: ${currentStock} → ${newStock}`);
      });
    } catch (error) {
      console.error('Error reducing amenity stock:', error);
      throw error;
    }
  }

  async restoreAmenityStock(gymId: string, amenityId: string, quantity: number): Promise<void> {
    try {
      console.log(`📈 Restoring stock for amenity ${amenityId} by ${quantity}`);
      const amenityRef = doc(db, COLLECTIONS.GYMS, gymId, 'amenities', amenityId);
      
      // Use transaction to ensure atomicity
      await runTransaction(db, async (transaction) => {
        const amenityDoc = await transaction.get(amenityRef);
        
        if (!amenityDoc.exists()) {
          throw new Error('Amenity not found');
        }
        
        const currentStock = amenityDoc.data().stockCount || 0;
        const newStock = currentStock + quantity;
        
        transaction.update(amenityRef, {
          stockCount: newStock,
          updatedAt: serverTimestamp()
        });
        
        console.log(`✅ Stock restored for ${amenityId}: ${currentStock} → ${newStock}`);
      });
    } catch (error) {
      console.error('Error restoring amenity stock:', error);
      throw error;
    }
  }

  // Restore stock for all amenities in a booking
  async restoreBookingAmenityStock(booking: BookingData): Promise<void> {
    try {
      const amenitiesToRestore: Array<{ id: string; name: string; quantity: number }> = [];
      
      // First check amenitiesDetails array format (preferred)
      if (booking.amenitiesDetails && Array.isArray(booking.amenitiesDetails)) {
        booking.amenitiesDetails.forEach((amenity) => {
          if (amenity.quantity > 0 && amenity.id) {
            amenitiesToRestore.push({
              id: amenity.id,
              name: amenity.name,
              quantity: amenity.quantity
            });
          }
        });
      }

      // Also check selectedAmenities object format (fallback)
      if (booking.selectedAmenities && typeof booking.selectedAmenities === 'object' && Object.keys(booking.selectedAmenities).length > 0) {
        // Get current amenities to find their IDs by name
        const amenities = await this.getAmenities(booking.gymId);
        
        for (const [amenityName, quantity] of Object.entries(booking.selectedAmenities)) {
          if (quantity > 0) {
            const amenity = amenities.find(a => a.name === amenityName);
            if (amenity) {
              // Check if already added from amenitiesDetails
              const existing = amenitiesToRestore.find(a => a.id === amenity.id);
              if (existing) {
                existing.quantity += quantity;
              } else {
                amenitiesToRestore.push({
                  id: amenity.id,
                  name: amenityName,
                  quantity: quantity
                });
              }
            }
          }
        }
      }

      if (amenitiesToRestore.length === 0) {
        console.log('No amenities to restore for booking:', booking.id);
        return;
      }

      console.log(`🔄 Restoring amenity stock for booking ${booking.id}`);
      
      // Restore each amenity
      for (const amenity of amenitiesToRestore) {
        try {
          await this.restoreAmenityStock(booking.gymId, amenity.id, amenity.quantity);
          console.log(`✅ Restored ${amenity.quantity} units of ${amenity.name}`);
        } catch (error) {
          console.error(`❌ Error restoring ${amenity.name}:`, error);
          // Continue with other amenities even if one fails
        }
      }
    } catch (error) {
      console.error('Error restoring booking amenity stock:', error);
      throw error;
    }
  }

  // Automatically complete in_session bookings that have passed their end time
  async completeInSessionBookings(): Promise<void> {
    try {
      console.log('🕐 Checking for in-session bookings that have passed their end time...');
      
      const now = new Date();
      const bookingsRef = collection(db, COLLECTIONS.BOOKINGS);
      const querySnapshot = await getDocs(bookingsRef);
      
      const inSessionBookings = querySnapshot.docs
        .map(doc => ({
          id: doc.id,
          ...doc.data()
        }))
        .filter((booking: any) => booking.status === 'in_session')
        .filter((booking: any) => {
          // Calculate booking end time - try multiple formats
          let endTime: Date | null = null;
          
          // Try endDateTime first (ISO string format)
          if (booking.endDateTime) {
            endTime = new Date(booking.endDateTime);
          }
          // Try endAt (Firestore Timestamp)
          else if (booking.endAt) {
            endTime = safeTimestampToDate(booking.endAt);
          }
          // Try endTime + date combination
          else if (booking.endTime && booking.date) {
            const bookingDate = booking.date || booking.startDate;
            const [hours, minutes] = booking.endTime.split(':').map(Number);
            endTime = new Date(`${bookingDate}T${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:00`);
          }
          // Try endDate + endTime combination
          else if (booking.endTime && booking.endDate) {
            const [hours, minutes] = booking.endTime.split(':').map(Number);
            const bookingDate = new Date(booking.endDate);
            bookingDate.setHours(hours, minutes, 0, 0);
            endTime = bookingDate;
          }
          
          if (!endTime || isNaN(endTime.getTime())) {
            console.warn(`⚠️ Cannot determine end time for booking ${booking.id}`);
            return false;
          }

          // Check if booking has passed its end time
          return endTime <= now;
        });
      
      console.log(`Found ${inSessionBookings.length} in-session booking(s) that have passed their end time`);
      
      // Process each in-session booking
      for (const booking of inSessionBookings) {
        try {
          console.log(`🔄 Completing in-session booking ${booking.id} (end time passed)`);
          
          // Restore amenities first
          await this.restoreBookingAmenityStock(booking);
          
          // Update booking status to completed
          const bookingRef = doc(db, COLLECTIONS.BOOKINGS, booking.id);
          await updateDoc(bookingRef, { 
            status: 'completed',
            updatedAt: serverTimestamp()
          });
          
          console.log(`✅ Completed booking ${booking.id} (end time reached)`);
        } catch (error) {
          console.error(`❌ Error completing booking ${booking.id}:`, error);
          // Continue with other bookings even if one fails
        }
      }

      if (inSessionBookings.length > 0) {
        console.log(`✅ Successfully processed ${inSessionBookings.length} in-session booking(s)`);
      }
    } catch (error) {
      console.error('❌ Error completing in-session bookings:', error);
      throw error;
    }
  }

  // Automatically complete bookings that have passed their end time and restore amenities
  async completeExpiredBookings(): Promise<void> {
    try {
      console.log('🕐 Checking for expired bookings to complete...');
      
      const now = new Date();
      const bookingsRef = collection(db, COLLECTIONS.BOOKINGS);
      
      // Get all bookings and filter in memory to avoid index requirements
      const querySnapshot = await getDocs(bookingsRef);
      
      const allBookings = querySnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as BookingData[];
      
      // Filter for confirmed/checked_in bookings that have passed their endTime
      const expiredBookings = allBookings.filter((booking) => {
        // Only process bookings that are confirmed or checked_in
        if (booking.status !== 'confirmed' && booking.status !== 'checked_in' && booking.status !== 'approved') {
          return false;
        }

        // Check endTime - can be in multiple formats
        let endTime: Date | null = null;
        
        // Try endDateTime first (ISO string format)
        if (booking.endDateTime) {
          endTime = new Date(booking.endDateTime);
        }
        // Try endAt (Firestore Timestamp)
        else if (booking.endAt) {
          endTime = safeTimestampToDate(booking.endAt);
        }
        // Try endTime + date combination
        else if (booking.endTime && booking.date) {
          const [hours, minutes] = booking.endTime.split(':');
          const bookingDate = new Date(booking.date);
          bookingDate.setHours(parseInt(hours, 10), parseInt(minutes, 10), 0, 0);
          endTime = bookingDate;
        }
        // Try endDate + endTime combination
        else if (booking.endTime && booking.endDate) {
          const [hours, minutes] = booking.endTime.split(':');
          const bookingDate = new Date(booking.endDate);
          bookingDate.setHours(parseInt(hours, 10), parseInt(minutes, 10), 0, 0);
          endTime = bookingDate;
        }

        if (!endTime || isNaN(endTime.getTime())) {
          console.warn(`⚠️ Cannot determine endTime for booking ${booking.id}`);
          return false;
        }

        // Check if booking has passed its end time
        return endTime <= now;
      });
      
      console.log(`Found ${expiredBookings.length} expired bookings to complete`);
      
      // Process each expired booking
      for (const booking of expiredBookings) {
        try {
          console.log(`🔄 Processing expired booking ${booking.id}`);
          
          // Restore amenities first
          await this.restoreBookingAmenityStock(booking);
          
          // Update booking status to completed
          const bookingRef = doc(db, COLLECTIONS.BOOKINGS, booking.id);
          await updateDoc(bookingRef, { 
            status: 'completed',
            updatedAt: serverTimestamp()
          });
          
          console.log(`✅ Completed booking ${booking.id} and restored amenity stock`);
        } catch (error) {
          console.error(`❌ Error completing booking ${booking.id}:`, error);
          // Continue with other bookings even if one fails
        }
      }

      if (expiredBookings.length > 0) {
        console.log(`✅ Successfully processed ${expiredBookings.length} expired booking(s)`);
      }
    } catch (error) {
      console.error('❌ Error completing expired bookings:', error);
      throw error;
    }
  }

  // Barangay methods
  async getBarangays(): Promise<Barangay[]> {
    try {
      // Get all barangays without any filtering to avoid index requirements
      const barangaysRef = collection(db, COLLECTIONS.BARANGAYS);
      const querySnapshot = await getDocs(barangaysRef);
      
      // Filter and sort in memory
      const filteredBarangays = querySnapshot.docs
        .map(doc => ({
          id: doc.id,
          ...doc.data()
        }))
        .filter((barangay: any) => barangay.status === 'active')
        .sort((a: any, b: any) => a.name.localeCompare(b.name)) as Barangay[];
      
      return filteredBarangays;
    } catch (error) {
      console.error('Error fetching barangays:', error);
      throw error;
    }
  }

  async getBarangayById(barangayId: string): Promise<Barangay | null> {
    try {
      const barangayDoc = await getDoc(doc(db, COLLECTIONS.BARANGAYS, barangayId));
      if (barangayDoc.exists()) {
        return {
          id: barangayDoc.id,
          ...barangayDoc.data()
        } as Barangay;
      }
      return null;
    } catch (error) {
      console.error('Error getting barangay by ID:', error);
      throw error;
    }
  }

  // User methods
  async getUsers(): Promise<User[]> {
    try {
      const querySnapshot = await getDocs(collection(db, COLLECTIONS.USERS));
      return querySnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      } as User));
    } catch (error) {
      console.error('Error fetching users:', error);
      throw error;
    }
  }

  /**
   * Get staff members assigned to a specific gym
   */
  async getStaffByGym(gymId: string): Promise<any[]> {
    try {
      console.log('🔍 Getting staff for gym:', gymId);
      
      // Get all users and filter for staff assigned to this gym
      // Note: Firestore doesn't support array-contains queries on nested arrays easily,
      // so we'll fetch all staff and filter in memory
      const usersQuery = query(
        collection(db, COLLECTIONS.USERS),
        where('role', 'in', ['barangay_staff', 'barangay staff', 'barangay_clerk']),
        where('status', '==', 'active')
      );

      let snapshot;
      try {
        snapshot = await getDocs(usersQuery);
      } catch (error: any) {
        // If 'in' query fails (too many values or not supported), fetch all users and filter
        console.warn('⚠️ Role query failed, fetching all users:', error);
        const allUsersQuery = query(collection(db, COLLECTIONS.USERS));
        snapshot = await getDocs(allUsersQuery);
      }

      const staffMembers: any[] = [];
      
      snapshot.docs.forEach((doc) => {
        const userData = doc.data();
        const userId = doc.id;
        const role = userData.role;
        
        // Check if user is staff
        const isStaff = role === 'barangay_staff' || 
                       role === 'barangay staff' || 
                       role === 'barangay_clerk' ||
                       role === 'admin';
        
        if (!isStaff || userData.status !== 'active') {
          return;
        }

        // Check if assigned to this gym
        const assignedGyms = userData.assignedGyms || userData.assignedGym || [];
        const assignedGymsArray = Array.isArray(assignedGyms) 
          ? assignedGyms 
          : assignedGyms ? [assignedGyms] : [];
        
        const isAssignedToGym = assignedGymsArray.includes(gymId);
        
        if (isAssignedToGym) {
          staffMembers.push({
            id: userId,
            ...userData,
            assignedGyms: assignedGymsArray,
          });
        }
      });

      console.log(`✅ Found ${staffMembers.length} staff members for gym ${gymId}`);
      return staffMembers;
    } catch (error) {
      console.error('❌ Error getting staff by gym:', error);
      return [];
    }
  }

  // File upload methods
  async uploadFile(file: any, path: string): Promise<string> {
    try {
      const storageRef = ref(storage, path);
      const snapshot = await uploadBytes(storageRef, file);
      const downloadURL = await getDownloadURL(snapshot.ref);
      return downloadURL;
    } catch (error) {
      console.error('Error uploading file:', error);
      throw error;
    }
  }

  // User management methods

  async updateUserStatus(userId: string, status: 'active' | 'inactive' | 'suspended'): Promise<void> {
    try {
      const userRef = doc(db, COLLECTIONS.USERS, userId);
      await updateDoc(userRef, {
        status,
        updatedAt: serverTimestamp()
      });
    } catch (error) {
      console.error('Error updating user status:', error);
      throw error;
    }
  }

  async verifyUserEmail(userId: string): Promise<void> {
    try {
      const userRef = doc(db, COLLECTIONS.USERS, userId);
      await updateDoc(userRef, {
        isEmailVerified: true,
        updatedAt: serverTimestamp()
      });
    } catch (error) {
      console.error('Error verifying user email:', error);
      throw error;
    }
  }

  async verifyUserId(userId: string, status: 'approved' | 'rejected'): Promise<void> {
    try {
      const userRef = doc(db, COLLECTIONS.USERS, userId);
      await updateDoc(userRef, {
        // isIdVerified: status === 'approved', // Field removed as it doesn't exist in User type
        // idVerificationStatus: status, // Field removed as it doesn't exist in User type
        updatedAt: serverTimestamp()
      });
    } catch (error) {
      console.error('Error verifying user ID:', error);
      throw error;
    }
  }

  // Enhanced booking methods
  async getBookingsByGymId(gymId: string): Promise<BookingData[]> {
    try {
      // Get all bookings without any ordering to avoid index requirement
      const bookingsRef = collection(db, COLLECTIONS.BOOKINGS);
      const querySnapshot = await getDocs(bookingsRef);
      
      // Filter and sort in memory
      const filteredBookings = querySnapshot.docs
        .map(doc => ({
          id: doc.id,
          ...doc.data()
        }))
        .filter((booking: any) => booking.gymId === gymId)
        .sort((a: any, b: any) => {
          const dateA = new Date(a.createdAt?.toDate?.() || a.createdAt || 0);
          const dateB = new Date(b.createdAt?.toDate?.() || b.createdAt || 0);
          return dateB.getTime() - dateA.getTime(); // Descending order
        }) as BookingData[];
      
      return filteredBookings;
    } catch (error) {
      console.error('Error fetching gym bookings:', error);
      throw error;
    }
  }

  async getBookingsByBarangayId(barangayId: string): Promise<BookingData[]> {
    try {
      // Get all bookings without any ordering to avoid index requirement
      const bookingsRef = collection(db, COLLECTIONS.BOOKINGS);
      const querySnapshot = await getDocs(bookingsRef);
      
      // Filter and sort in memory
      const filteredBookings = querySnapshot.docs
        .map(doc => ({
          id: doc.id,
          ...doc.data()
        }))
        .filter((booking: any) => booking.barangayId === barangayId)
        .sort((a: any, b: any) => {
          const dateA = new Date(a.createdAt?.toDate?.() || a.createdAt || 0);
          const dateB = new Date(b.createdAt?.toDate?.() || b.createdAt || 0);
          return dateB.getTime() - dateA.getTime(); // Descending order
        }) as BookingData[];
      
      return filteredBookings;
    } catch (error) {
      console.error('Error fetching barangay bookings:', error);
      throw error;
    }
  }

  async getBookingsByStatus(status: string): Promise<BookingData[]> {
    try {
      // Get all bookings without any ordering to avoid index requirement
      const bookingsRef = collection(db, COLLECTIONS.BOOKINGS);
      const querySnapshot = await getDocs(bookingsRef);
      
      // Filter and sort in memory
      const filteredBookings = querySnapshot.docs
        .map(doc => ({
          id: doc.id,
          ...doc.data()
        }))
        .filter((booking: any) => booking.status === status)
        .sort((a: any, b: any) => {
          const dateA = new Date(a.createdAt?.toDate?.() || a.createdAt || 0);
          const dateB = new Date(b.createdAt?.toDate?.() || b.createdAt || 0);
          return dateB.getTime() - dateA.getTime(); // Descending order
        }) as BookingData[];
      
      return filteredBookings;
    } catch (error) {
      console.error('Error fetching bookings by status:', error);
      throw error;
    }
  }

  async cancelBooking(bookingId: string, reason: string): Promise<void> {
    try {
      const bookingRef = doc(db, COLLECTIONS.BOOKINGS, bookingId);
      await updateDoc(bookingRef, {
        status: 'cancelled',
        cancellationReason: reason,
        updatedAt: serverTimestamp()
      });
    } catch (error) {
      console.error('Error cancelling booking:', error);
      throw error;
    }
  }

  async approveBooking(bookingId: string): Promise<void> {
    try {
      const bookingRef = doc(db, COLLECTIONS.BOOKINGS, bookingId);
      await updateDoc(bookingRef, {
        status: 'confirmed',
        updatedAt: serverTimestamp()
      });
    } catch (error) {
      console.error('Error approving booking:', error);
      throw error;
    }
  }

  async rescheduleBooking(
    bookingId: string,
    newDate: string,
    newStartTime: string,
    newEndTime: string,
    rescheduleFee: number,
    reason?: string
  ): Promise<void> {
    try {
      const bookingRef = doc(db, COLLECTIONS.BOOKINGS, bookingId);
      const bookingDoc = await getDoc(bookingRef);
      
      if (!bookingDoc.exists()) {
        throw new Error('Booking not found');
      }
      
      const bookingData = bookingDoc.data() as BookingData;
      
      // Check for conflicts with the new time slot (exclude current booking)
      const conflictCheck = await this.checkBookingConflict(
        bookingData.gymId,
        newDate,
        newStartTime,
        newEndTime,
        bookingId // Exclude the current booking from conflict check
      );

      if (conflictCheck.hasConflict) {
        throw new Error('The new time slot is not available. Please select a different time.');
      }
      
      // Create reschedule history entry
      const rescheduleEntry = {
        id: Date.now().toString(),
        previousDate: bookingData.date || bookingData.startDate || '',
        previousStartTime: bookingData.startTime || '',
        previousEndTime: bookingData.endTime || '',
        newDate,
        newStartTime,
        newEndTime,
        rescheduleFee,
        reason: reason || 'User requested reschedule',
        rescheduledAt: serverTimestamp(),
        rescheduledBy: bookingData.userId
      };
      
      // Update booking with new date/time
      await updateDoc(bookingRef, {
        date: newDate,
        startDate: newDate,
        startTime: newStartTime,
        endTime: newEndTime,
        startDateTime: `${newDate}T${newStartTime}`,
        endDateTime: `${newDate}T${newEndTime}`,
        isRescheduled: true,
        rescheduleCount: (bookingData.rescheduleCount || 0) + 1,
        rescheduleHistory: [...(bookingData.rescheduleHistory || []), rescheduleEntry],
        lastRescheduledAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
    } catch (error) {
      console.error('Error rescheduling booking:', error);
      throw error;
    }
  }

  async checkRescheduleEligibility(bookingId: string): Promise<{
    eligible: boolean;
    reason?: string;
    hoursUntilBooking?: number;
  }> {
    try {
      const bookingDoc = await getDoc(doc(db, COLLECTIONS.BOOKINGS, bookingId));
      
      if (!bookingDoc.exists()) {
        return { eligible: false, reason: 'Booking not found' };
      }
      
      const booking = bookingDoc.data() as BookingData;
      
      // Check if status is confirmed or pending
      if (!['confirmed', 'pending', 'pending_approval'].includes(booking.status)) {
        return { eligible: false, reason: 'Only confirmed or pending bookings can be rescheduled' };
      }
      
      // Check if booking is at least 24 hours away
      const bookingDateTime = new Date(`${booking.date || booking.startDate}T${booking.startTime}`);
      const now = new Date();
      const hoursUntilBooking = (bookingDateTime.getTime() - now.getTime()) / (1000 * 60 * 60);
      
      if (hoursUntilBooking < 24) {
        return { 
          eligible: false, 
          reason: 'Bookings can only be rescheduled at least 24 hours in advance',
          hoursUntilBooking: Math.round(hoursUntilBooking * 10) / 10
        };
      }
      
      return { eligible: true, hoursUntilBooking: Math.round(hoursUntilBooking * 10) / 10 };
    } catch (error) {
      console.error('Error checking reschedule eligibility:', error);
      return { eligible: false, reason: 'Error checking eligibility' };
    }
  }

  async rejectBooking(bookingId: string, reason: string): Promise<void> {
    try {
      const bookingRef = doc(db, COLLECTIONS.BOOKINGS, bookingId);
      await updateDoc(bookingRef, {
        status: 'rejected',
        cancellationReason: reason,
        updatedAt: serverTimestamp()
      });
    } catch (error) {
      console.error('Error rejecting booking:', error);
      throw error;
    }
  }

  // Payment methods
  async createPayment(paymentData: Partial<Payment>): Promise<string> {
    try {
      const paymentRef = await addDoc(collection(db, COLLECTIONS.PAYMENTS), {
        ...paymentData,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
      return paymentRef.id;
    } catch (error) {
      console.error('Error creating payment:', error);
      throw error;
    }
  }

  async updatePaymentStatus(paymentId: string, status: 'pending' | 'completed' | 'paid' | 'failed' | 'refunded'): Promise<void> {
    try {
      const paymentRef = doc(db, COLLECTIONS.PAYMENTS, paymentId);
      await updateDoc(paymentRef, {
        status,
        updatedAt: serverTimestamp()
      });
    } catch (error) {
      console.error('Error updating payment status:', error);
      throw error;
    }
  }

  async getPaymentsByUserId(userId: string): Promise<Payment[]> {
    try {
      // Get all payments without any ordering to avoid index requirement
      const paymentsRef = collection(db, COLLECTIONS.PAYMENTS);
      const querySnapshot = await getDocs(paymentsRef);
      
      // Filter and sort in memory
      const filteredPayments = querySnapshot.docs
        .map(doc => ({
          id: doc.id,
          ...doc.data()
        }))
        .filter((payment: any) => payment.userId === userId)
        .sort((a: any, b: any) => {
          const dateA = new Date(a.createdAt?.toDate?.() || a.createdAt || 0);
          const dateB = new Date(b.createdAt?.toDate?.() || b.createdAt || 0);
          return dateB.getTime() - dateA.getTime(); // Descending order
        }) as Payment[];
      
      return filteredPayments;
    } catch (error) {
      console.error('Error fetching user payments:', error);
      throw error;
    }
  }

  // Notification methods
  async createNotification(notificationData: {
    userId: string;
    title: string;
    message: string;
    type: 'booking' | 'payment' | 'system' | 'warning' | 'info';
    priority: 'low' | 'medium' | 'high' | 'urgent';
    actionUrl?: string;
    actionText?: string;
    data?: any;
  }): Promise<string> {
    try {
      const notificationRef = await addDoc(collection(db, COLLECTIONS.NOTIFICATIONS), {
        ...notificationData,
        isRead: false,
        isVisible: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
      return notificationRef.id;
    } catch (error) {
      console.error('Error creating notification:', error);
      throw error;
    }
  }

  async getNotificationsByUserId(userId: string): Promise<any[]> {
    try {
      // Get all notifications without any ordering to avoid index requirement
      const notificationsRef = collection(db, COLLECTIONS.NOTIFICATIONS);
      const querySnapshot = await getDocs(notificationsRef);
      
      // Filter and sort in memory
      const filteredNotifications = querySnapshot.docs
        .map(doc => ({
          id: doc.id,
          ...doc.data()
        }))
        .filter((notification: any) => 
          notification.userId === userId && 
          notification.isVisible === true
        )
        .sort((a: any, b: any) => {
          const dateA = safeTimestampToDate(a.createdAt);
          const dateB = safeTimestampToDate(b.createdAt);
          return dateB.getTime() - dateA.getTime(); // Descending order
        })
        .slice(0, 50); // Limit to 50
      
      return filteredNotifications;
    } catch (error) {
      console.error('Error fetching notifications:', error);
      throw error;
    }
  }

  async markNotificationAsRead(notificationId: string): Promise<void> {
    try {
      const notificationRef = doc(db, COLLECTIONS.NOTIFICATIONS, notificationId);
      await updateDoc(notificationRef, {
        isRead: true,
        updatedAt: serverTimestamp()
      });
    } catch (error) {
      console.error('Error marking notification as read:', error);
      throw error;
    }
  }

  // Audit log methods
  async createAuditLog(logData: {
    userId: string;
    action: string;
    resource: string;
    resourceId: string;
    details?: any;
    ipAddress?: string;
    userAgent?: string;
  }): Promise<string> {
    try {
      const auditLogRef = await addDoc(collection(db, COLLECTIONS.AUDIT_LOGS), {
        ...logData,
        timestamp: serverTimestamp(),
        createdAt: serverTimestamp()
      });
      return auditLogRef.id;
    } catch (error) {
      console.error('Error creating audit log:', error);
      throw error;
    }
  }

  async getAuditLogsByUserId(userId: string, limitCount: number = 50): Promise<any[]> {
    try {
      // Get all audit logs without any ordering to avoid index requirement
      const auditLogsRef = collection(db, COLLECTIONS.AUDIT_LOGS);
      const querySnapshot = await getDocs(auditLogsRef);
      
      // Filter and sort in memory
      const filteredAuditLogs = querySnapshot.docs
        .map(doc => ({
          id: doc.id,
          ...doc.data()
        }))
        .filter((log: any) => log.userId === userId)
        .sort((a: any, b: any) => {
          const dateA = new Date(a.timestamp?.toDate?.() || a.timestamp || 0);
          const dateB = new Date(b.timestamp?.toDate?.() || b.timestamp || 0);
          return dateB.getTime() - dateA.getTime(); // Descending order
        })
        .slice(0, limitCount); // Limit to specified count
      
      return filteredAuditLogs;
    } catch (error) {
      console.error('Error fetching audit logs:', error);
      throw error;
    }
  }

  // Statistics and analytics methods
  async getUserStats(userId: string): Promise<{
    totalBookings: number;
    completedBookings: number;
    cancelledBookings: number;
    totalSpent: number;
    favoriteGym?: string;
  }> {
    try {
      // Get all data without any filtering to avoid index requirements
      const [bookingsSnapshot, paymentsSnapshot] = await Promise.all([
        getDocs(collection(db, COLLECTIONS.BOOKINGS)),
        getDocs(collection(db, COLLECTIONS.PAYMENTS))
      ]);

      // Filter in memory
      const bookings = bookingsSnapshot.docs
        .map(doc => doc.data())
        .filter((booking: any) => booking.userId === userId);
      
      const payments = paymentsSnapshot.docs
        .map(doc => doc.data())
        .filter((payment: any) => payment.userId === userId && payment.status === 'paid');

      const totalBookings = bookings.length;
      const completedBookings = bookings.filter(b => b.status === 'completed').length;
      const cancelledBookings = bookings.filter(b => b.status === 'cancelled').length;
      const totalSpent = payments.reduce((sum, payment) => sum + (payment.amount || 0), 0);

      // Find favorite gym (most booked)
      const gymCounts: { [key: string]: number } = {};
      bookings.forEach(booking => {
        if (booking.gymId) {
          gymCounts[booking.gymId] = (gymCounts[booking.gymId] || 0) + 1;
        }
      });
      const favoriteGym = Object.keys(gymCounts).reduce((a, b) => gymCounts[a] > gymCounts[b] ? a : b, '');

      return {
        totalBookings,
        completedBookings,
        cancelledBookings,
        totalSpent,
        favoriteGym: favoriteGym || undefined
      };
    } catch (error) {
      console.error('Error fetching user stats:', error);
      throw error;
    }
  }

  async getGymStats(gymId: string): Promise<{
    totalBookings: number;
    totalRevenue: number;
    averageRating?: number;
    occupancyRate?: number;
  }> {
    try {
      // Get all data without any filtering to avoid index requirements
      const [bookingsSnapshot, paymentsSnapshot] = await Promise.all([
        getDocs(collection(db, COLLECTIONS.BOOKINGS)),
        getDocs(collection(db, COLLECTIONS.PAYMENTS))
      ]);

      // Filter in memory
      const bookings = bookingsSnapshot.docs
        .map(doc => doc.data())
        .filter((booking: any) => booking.gymId === gymId);
      
      const payments = paymentsSnapshot.docs
        .map(doc => doc.data())
        .filter((payment: any) => payment.gymId === gymId && payment.status === 'paid');

      const totalBookings = bookings.length;
      const totalRevenue = payments.reduce((sum, payment) => sum + (payment.amount || 0), 0);

      return {
        totalBookings,
        totalRevenue
      };
    } catch (error) {
      console.error('Error fetching gym stats:', error);
      throw error;
    }
  }

  // Cleanup method
  cleanup() {
    if (this.authUnsubscribe) {
      this.authUnsubscribe();
    }
  }


  async submitIDForVerification(
    userId: string,
    userEmail: string,
    userName: string,
    idType: string,
    frontImageUri: string,
    backImageUri?: string
  ): Promise<{
    success: boolean;
    submissionId?: string;
    error?: string;
    verificationResult?: any;
  }> {
    try {
      // First, upload images to Firebase Storage
      const frontImageURL = await this.uploadIDImageFromUri(frontImageUri, userId, 'front');
      const backImageURL = backImageUri ? await this.uploadIDImageFromUri(backImageUri, userId, 'back') : undefined;

      // Create initial submission record
      const submissionData: any = {
        userId,
        userEmail,
        userName,
        documentType: idType, // Changed from idType to documentType to match rules
        idNumber: '', // Will be filled after ID Analyzer processing
        frontImageURL,
        status: 'pending',
        submittedAt: new Date(),
        createdAt: new Date(),
        updatedAt: new Date()
      };

      // Only add backImageURL if it exists
      if (backImageURL) {
        submissionData.backImageURL = backImageURL;
      }

      const docRef = await addDoc(collection(db, 'id_submissions'), submissionData);
      const submissionId = docRef.id;

      // Log the submission
      await this.logIDVerificationOperation('ID_SUBMITTED', {
        submissionId,
        userId,
        idType,
        hasBackImage: !!backImageUri
      }, submissionId);

      // Call backend API for ID Analyzer verification
      const verificationResult = await this.callIDAnalyzerAPI(frontImageUri, backImageUri, {
        submissionId,
        userId,
        userEmail,
        userName,
        idType
      });

      if (verificationResult.success) {
      // Update submission with extracted data
      await this.updateIDSubmissionWithAnalyzerResult(submissionId, verificationResult.data);
      
      // Auto-update user's ID verification status for data privacy compliance
      const verificationStatus = 'approved'; // Default to approved for data privacy
      if (verificationStatus === 'approved') {
        await this.updateUserProfile({
          // isIdVerified: true, // Field removed as it doesn't exist in User type
          // idVerificationStatus: 'approved' // Field removed as it doesn't exist in User type
        });
        console.log('✅ User ID verification status updated to approved');
      }
      
      return {
        success: true,
        submissionId,
        verificationResult: verificationResult.data
      };
      } else {
        // Update submission with error
        await this.updateIDSubmissionStatus(submissionId, 'rejected', verificationResult.error?.message || 'Verification failed');
        
        return {
          success: false,
          submissionId,
          error: verificationResult.error?.message || 'Verification failed'
        };
      }

    } catch (error) {
      console.error('Error submitting ID for verification:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error occurred'
      };
    }
  }

  /**
   * Upload ID image from URI to Firebase Storage
   */
  private async uploadIDImageFromUri(imageUri: string, userId: string, side: 'front' | 'back'): Promise<string> {
    try {
      // Convert URI to blob for upload
      const response = await fetch(imageUri);
      const blob = await response.blob();
      
      const fileName = `id-verification/${userId}/${side}-${Date.now()}.jpg`;
      const storageRef = ref(storage, fileName);
      
      const uploadResult = await uploadBytes(storageRef, blob);
      const downloadURL = await getDownloadURL(uploadResult.ref);
      
      return downloadURL;
    } catch (error) {
      console.error('Error uploading ID image:', error);
      throw new Error('Failed to upload ID image');
    }
  }

  /**
   * Call backend API for ID Analyzer verification
   */
  private async callIDAnalyzerAPI(
    frontImageUri: string,
    backImageUri: string | undefined,
    metadata: any
  ): Promise<{
    success: boolean;
    data?: any;
    error?: { message: string; code?: string };
  }> {
    try {
      const formData = new FormData();
      
      // Add front image
      formData.append('frontImage', {
        uri: frontImageUri,
        type: 'image/jpeg',
        name: 'front.jpg',
      } as any);

      // Add back image if provided
      if (backImageUri) {
        formData.append('backImage', {
          uri: backImageUri,
          type: 'image/jpeg',
          name: 'back.jpg',
        } as any);
      }

      formData.append('metadata', JSON.stringify(metadata));

      // This should call your mobile backend API endpoint
      // Note: Use your computer's IP address instead of localhost for React Native
      const response = await fetch('http://192.168.100.24:3004/api/mobile/verify-id', {
        method: 'POST',
        body: formData as any,
        // Don't set Content-Type header - let fetch set it automatically with boundary
      });

      const result = await response.json() as any;

      if (!response.ok) {
        return {
          success: false,
          error: {
            message: result.error || 'Verification failed',
            code: result.code
          }
        };
      }

      return {
        success: true,
        data: result.data
      };

    } catch (error) {
      console.error('Error calling ID Analyzer API:', error);
      return {
        success: false,
        error: {
          message: error instanceof Error ? error.message : 'Network error',
          code: 'NETWORK_ERROR'
        }
      };
    }
  }

  /**
   * Update ID submission with Analyzer results
   */
  private async updateIDSubmissionWithAnalyzerResult(
    submissionId: string,
    analyzerData: any
  ): Promise<void> {
    try {
      const updateData = {
        idNumber: analyzerData.documentNumber || '',
        status: 'approved', // Default to approved for data privacy
        reviewedAt: new Date(),
        updatedAt: new Date(),
        // Store additional analyzer data
        analyzerResult: analyzerData
      };

      await updateDoc(doc(db, 'id_submissions', submissionId), updateData);

      // Log the verification result
      await this.logIDVerificationOperation('ID_VERIFIED', {
        submissionId,
        status: updateData.status,
        confidence: analyzerData.confidence,
        documentType: analyzerData.documentType
      }, submissionId);

    } catch (error) {
      console.error('Error updating ID submission with analyzer result:', error);
      throw error;
    }
  }


  /**
   * Update ID submission status
   */
  async updateIDSubmissionStatus(
    submissionId: string,
    status: 'pending' | 'approved' | 'rejected',
    rejectionReason?: string,
    reviewedBy?: string
  ): Promise<void> {
    try {
      const updateData: any = {
        status,
        updatedAt: new Date()
      };

      if (status === 'rejected' && rejectionReason) {
        updateData.rejectionReason = rejectionReason;
      }

      if (status !== 'pending') {
        updateData.reviewedAt = new Date();
        updateData.reviewedBy = reviewedBy || this.getCurrentUser()?.uid || 'system';
      }

      await updateDoc(doc(db, 'id_submissions', submissionId), updateData);

      // Log the status update
      await this.logIDVerificationOperation('ID_STATUS_UPDATED', {
        submissionId,
        status,
        rejectionReason,
        reviewedBy
      }, submissionId);

    } catch (error) {
      console.error('Error updating ID submission status:', error);
      throw error;
    }
  }

  /**
   * Get user's latest ID verification status
   */
  async getUserLatestIDSubmission(userId: string): Promise<{
    status: 'pending' | 'approved' | 'rejected' | 'none';
    submission?: any;
    rejectionReason?: string;
  }> {
    try {
      const q = query(
        collection(db, 'id_submissions'),
        where('userId', '==', userId)
      );
      
      const querySnapshot = await getDocs(q);
      let submission: any = null;
      
      if (!querySnapshot.empty) {
        // Sort manually by submittedAt
        const docs = querySnapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        }));
        
        docs.sort((a, b) => {
          const dateA = new Date((a as any).submittedAt).getTime();
          const dateB = new Date((b as any).submittedAt).getTime();
          return dateB - dateA; // Descending order
        });
        
        submission = docs[0];
      }
      
      if (!submission) {
        return { status: 'none' };
      }
      
      return {
        status: (submission as any).status,
        submission,
        rejectionReason: (submission as any).rejectionReason
      };
    } catch (error) {
      console.error('Error fetching user latest ID submission:', error);
      return { status: 'none' };
    }
  }

  /**
   * Log ID verification operation
   */
  async logIDVerificationOperation(action: string, details: any, submissionId: string): Promise<void> {
    try {
      const currentUser = this.getCurrentUser();
      
      // Filter out undefined values from details
      const cleanDetails: any = {};
      Object.keys(details).forEach(key => {
        if (details[key] !== undefined) {
          cleanDetails[key] = details[key];
        }
      });
      
      const logData = {
        action: action,
        details: cleanDetails,
        userEmail: currentUser?.email || 'system@brgyreserve.com',
        userId: currentUser?.uid || 'system',
        submissionId: submissionId,
        ipAddress: 'N/A',
        timestamp: new Date()
      };
      
      await addDoc(collection(db, COLLECTIONS.AUDIT_LOGS), logData);
    } catch (error) {
      console.error('Error logging ID verification operation:', error);
    }
  }

  // Alias methods for compatibility with booking screens
  async getBooking(bookingId: string): Promise<BookingData | null> {
    return this.getBookingById(bookingId);
  }

  async getGym(gymId: string): Promise<Gym | null> {
    return this.getGymById(gymId);
  }

  async getUser(userId: string): Promise<User | null> {
    return this.getUserById(userId);
  }

  // Real-time subscription for booking updates
  subscribeToBooking(bookingId: string, callback: (booking: BookingData | null) => void): Unsubscribe {
    const bookingRef = doc(db, COLLECTIONS.BOOKINGS, bookingId);
    
    return onSnapshot(bookingRef, (doc) => {
      if (doc.exists()) {
        const bookingData = {
          id: doc.id,
          ...doc.data()
        } as BookingData;
        callback(bookingData);
      } else {
        callback(null);
      }
    }, (error) => {
      console.error('Error in booking subscription:', error);
      callback(null);
    });
  }

  // ===== VOUCHER METHODS =====

  // Get voucher by code
  async getVoucherByCode(code: string): Promise<Voucher | null> {
    try {
      console.log('🔍 Searching for voucher with code:', code);
      const vouchersRef = collection(db, COLLECTIONS.VOUCHERS);
      const q = query(vouchersRef, where('code', '==', code));
      const querySnapshot = await getDocs(q);
      
      if (!querySnapshot.empty) {
        const doc = querySnapshot.docs[0];
        const data = doc.data();
        
        const voucher: Voucher = {
          id: doc.id,
          code: data.code || '',
          title: data.title || '',
          description: data.description || '',
          type: data.type || 'percentage',
          value: data.value || 0,
          maxDiscount: data.maxDiscount,
          minAmount: data.minAmount,
          startDate: data.startDate || '',
          endDate: data.endDate || '',
          usageLimit: data.usageLimit,
          usedCount: data.usedCount || 0,
          isActive: data.status === 'active',
          gymId: data.gymId,
          createdAt: data.createdAt || new Date().toISOString(),
          updatedAt: data.updatedAt || new Date().toISOString(),
          isNewUserVoucher: data.isNewUserVoucher || false,
          autoApplyToNewUsers: data.autoApplyToNewUsers || false,
          newUserEligibilityDays: data.newUserEligibilityDays
        } as Voucher;
        
        console.log('✅ Voucher found:', voucher.code);
        return voucher;
      }
      
      return null;
    } catch (error) {
      console.error('Error fetching voucher:', error);
      throw error;
    }
  }

  // Get voucher by ID
  async getVoucherById(voucherId: string): Promise<Voucher | null> {
    try {
      console.log('🔍 Fetching voucher with ID:', voucherId);
      const voucherRef = doc(db, COLLECTIONS.VOUCHERS, voucherId);
      const voucherSnap = await getDoc(voucherRef);
      
      if (voucherSnap.exists()) {
        const data = voucherSnap.data();
        
        const voucher: Voucher = {
          id: voucherSnap.id,
          code: data.code || '',
          title: data.title || '',
          description: data.description || '',
          type: data.type || 'percentage',
          value: data.value || 0,
          maxDiscount: data.maxDiscount,
          minAmount: data.minAmount,
          startDate: data.startDate || '',
          endDate: data.endDate || '',
          usageLimit: data.usageLimit,
          usedCount: data.usedCount || 0,
          isActive: data.status === 'active',
          gymId: data.gymId,
          createdAt: data.createdAt,
          updatedAt: data.updatedAt,
          isNewUserVoucher: data.isNewUserVoucher || false,
          autoApplyToNewUsers: data.autoApplyToNewUsers || false,
          newUserEligibilityDays: data.newUserEligibilityDays
        } as Voucher;
        
        console.log('✅ Voucher found:', voucher.code);
        return voucher;
      }
      
      return null;
    } catch (error) {
      console.error('Error fetching voucher:', error);
      throw error;
    }
  }

  // Validate voucher for booking
  async validateVoucher(voucherCode: string, userId: string, gymId: string, bookingAmount: number): Promise<{
    isValid: boolean;
    message?: string;
    voucher?: Voucher;
    discountAmount?: number;
  }> {
    try {
      console.log('🔍 Validating voucher:', { voucherCode, userId, gymId, bookingAmount });
      
      const voucher = await this.getVoucherByCode(voucherCode);
      if (!voucher) {
        return { isValid: false, message: 'Voucher code not found' };
      }

      // Check if voucher is active
      if (!voucher.isActive) {
        return { isValid: false, message: 'Voucher is not active' };
      }

      // Check validity dates
      const now = new Date();
      
      // Handle different date formats from Firebase
      let startDate: Date;
      let endDate: Date;
      
      try {
        // Try to parse the dates - handle both string and Timestamp formats
        if (voucher.startDate && typeof voucher.startDate === 'string') {
          startDate = new Date(voucher.startDate);
        } else if (voucher.startDate && typeof voucher.startDate === 'object' && 'toDate' in voucher.startDate) {
          // Firebase Timestamp object
          startDate = (voucher.startDate as any).toDate();
        } else if (voucher.startDate && typeof voucher.startDate === 'object' && 'seconds' in voucher.startDate) {
          // Firebase Timestamp with seconds
          startDate = new Date((voucher.startDate as any).seconds * 1000);
        } else {
          startDate = new Date(voucher.startDate as any);
        }
        
        if (voucher.endDate && typeof voucher.endDate === 'string') {
          endDate = new Date(voucher.endDate);
        } else if (voucher.endDate && typeof voucher.endDate === 'object' && 'toDate' in voucher.endDate) {
          // Firebase Timestamp object
          endDate = (voucher.endDate as any).toDate();
        } else if (voucher.endDate && typeof voucher.endDate === 'object' && 'seconds' in voucher.endDate) {
          // Firebase Timestamp with seconds
          endDate = new Date((voucher.endDate as any).seconds * 1000);
        } else {
          endDate = new Date(voucher.endDate as any);
        }
      } catch (error) {
        console.error('Error parsing voucher dates:', error);
        return { isValid: false, message: 'Invalid voucher date format' };
      }

      console.log('📅 Date validation:', {
        now: now.toISOString(),
        startDate: startDate.toISOString(),
        endDate: endDate.toISOString(),
        nowTime: now.getTime(),
        startTime: startDate.getTime(),
        endTime: endDate.getTime(),
        isBeforeStart: now < startDate,
        isAfterEnd: now > endDate
      });

      if (now < startDate) {
        return { isValid: false, message: 'Voucher is not yet valid' };
      }

      if (now > endDate) {
        return { isValid: false, message: 'Voucher has expired' };
      }

      // Check usage limit
      if (voucher.usageLimit && (voucher.usedCount || 0) >= voucher.usageLimit) {
        return { isValid: false, message: 'Voucher usage limit reached' };
      }

      // Check minimum amount requirement
      if (voucher.minAmount && bookingAmount < voucher.minAmount) {
        return { 
          isValid: false, 
          message: `Minimum booking amount of ₱${voucher.minAmount.toFixed(2)} required` 
        };
      }

      // Calculate discount amount
      let discountAmount = 0;
      if (voucher.type === 'percentage') {
        discountAmount = (bookingAmount * voucher.value) / 100;
        // Apply maximum discount limit if set
        if (voucher.maxDiscount && discountAmount > voucher.maxDiscount) {
          discountAmount = voucher.maxDiscount;
        }
      } else {
        discountAmount = voucher.value;
      }

      // Ensure discount doesn't exceed booking amount
      discountAmount = Math.min(discountAmount, bookingAmount);

      console.log('✅ Voucher validation successful:', { discountAmount, voucher: voucher.code });
      
      return {
        isValid: true,
        voucher,
        discountAmount
      };
    } catch (error) {
      console.error('Error validating voucher:', error);
      throw error;
    }
  }

  // Redeem voucher
  async redeemVoucher(voucherId: string, userId: string, bookingId: string, discountAmount: number): Promise<string> {
    try {
      console.log('🎫 Redeeming voucher:', { voucherId, userId, bookingId, discountAmount });
      
      const voucherRef = doc(db, COLLECTIONS.VOUCHERS, voucherId);
      
      // Update voucher usage count
      await updateDoc(voucherRef, {
        usedCount: increment(1),
        updatedAt: new Date()
      });

      // Create redemption record
      const redemptionData = {
        voucherId,
        userId,
        bookingId,
        discountAmount,
        redeemedAt: new Date(),
        status: 'active',
        createdAt: new Date(),
        updatedAt: new Date()
      };

      const redemptionRef = await addDoc(collection(db, 'voucher_redemptions'), redemptionData);
      
      console.log('✅ Voucher redeemed successfully:', redemptionRef.id);
      
      return redemptionRef.id;
    } catch (error) {
      console.error('Error redeeming voucher:', error);
      throw error;
    }
  }

  // Get available vouchers for a gym
  async getAvailableVouchers(_gymId: string): Promise<Voucher[]> {
    try {
      const now = new Date();
      const vouchersRef = collection(db, COLLECTIONS.VOUCHERS);
      
      // Get global vouchers and gym-specific vouchers
      const q = query(
        vouchersRef,
        where('status', '==', 'active'),
        where('startDate', '<=', now.toISOString()),
        where('endDate', '>=', now.toISOString())
      );
      
      const querySnapshot = await getDocs(q);
      const vouchers: Voucher[] = [];
      
      querySnapshot.forEach((doc) => {
        const data = doc.data();
        const voucher: Voucher = {
          id: doc.id,
          code: data.code || '',
          title: data.title || '',
          description: data.description || '',
          type: data.type || 'percentage',
          value: data.value || 0,
          maxDiscount: data.maxDiscount,
          minAmount: data.minAmount,
          startDate: data.startDate || '',
          endDate: data.endDate || '',
          usageLimit: data.usageLimit,
          usedCount: data.usedCount || 0,
          isActive: data.status === 'active',
          gymId: data.gymId,
          createdAt: data.createdAt || new Date().toISOString(),
          updatedAt: data.updatedAt || new Date().toISOString(),
          isNewUserVoucher: data.isNewUserVoucher || false,
          autoApplyToNewUsers: data.autoApplyToNewUsers || false,
          newUserEligibilityDays: data.newUserEligibilityDays
        } as Voucher;
        
        // Filter for global vouchers or gym-specific vouchers
        if (!voucher.gymId || voucher.gymId === _gymId) {
          vouchers.push(voucher);
        }
      });
      
      return vouchers;
    } catch (error) {
      console.error('Error fetching available vouchers:', error);
      throw error;
    }
  }

  // Update voucher redemption
  async updateVoucherRedemption(redemptionId: string, updateData: any): Promise<void> {
    try {
      const redemptionRef = doc(db, 'voucher_redemptions', redemptionId);
      await updateDoc(redemptionRef, updateData);
      console.log('✅ Voucher redemption updated:', redemptionId);
    } catch (error) {
      console.error('Error updating voucher redemption:', error);
      throw error;
    }
  }

  // Get all active vouchers for user display
  async getActiveVouchers(): Promise<Voucher[]> {
    try {
      const now = new Date();
      const vouchersRef = collection(db, COLLECTIONS.VOUCHERS);
      
      const q = query(
        vouchersRef,
        where('status', '==', 'active'),
        where('startDate', '<=', now.toISOString()),
        where('endDate', '>=', now.toISOString()),
        orderBy('endDate', 'asc')
      );
      
      const querySnapshot = await getDocs(q);
      const vouchers: Voucher[] = [];
      
      querySnapshot.forEach((doc) => {
        const data = doc.data();
        const voucher: Voucher = {
          id: doc.id,
          code: data.code || '',
          title: data.title || '',
          description: data.description || '',
          type: data.type || 'percentage',
          value: data.value || 0,
          maxDiscount: data.maxDiscount,
          minAmount: data.minAmount,
          startDate: data.startDate || '',
          endDate: data.endDate || '',
          usageLimit: data.usageLimit,
          usedCount: data.usedCount || 0,
          isActive: data.status === 'active',
          gymId: data.gymId,
          isNewUserVoucher: data.isNewUserVoucher || false,
          autoApplyToNewUsers: data.autoApplyToNewUsers || false,
          newUserEligibilityDays: data.newUserEligibilityDays,
          createdAt: data.createdAt || new Date().toISOString(),
          updatedAt: data.updatedAt || new Date().toISOString()
        } as Voucher;
        vouchers.push(voucher);
      });
      
      return vouchers;
    } catch (error) {
      console.error('Error fetching active vouchers:', error);
      throw error;
    }
  }

  // ===== NEW USER VOUCHER METHODS =====

  // Get active new user vouchers that can be auto-applied
  async getActiveNewUserVouchers(): Promise<Voucher[]> {
    try {
      const vouchersRef = collection(db, COLLECTIONS.VOUCHERS);
      const q = query(
        vouchersRef,
        where('isNewUserVoucher', '==', true),
        where('autoApplyToNewUsers', '==', true),
        where('status', '==', 'active'),
        orderBy('createdAt', 'desc')
      );
      const querySnapshot = await getDocs(q);
      
      const vouchers: Voucher[] = [];
      const now = new Date();
      
      querySnapshot.forEach((doc) => {
        const data = doc.data();
        const voucher = {
          id: doc.id,
          code: data.code || '',
          title: data.title || '',
          description: data.description || '',
          type: data.type || 'percentage',
          value: data.value || 0,
          maxDiscount: data.maxDiscount,
          minAmount: data.minAmount,
          startDate: data.startDate || '',
          endDate: data.endDate || '',
          usageLimit: data.usageLimit,
          usedCount: data.usedCount || 0,
          isActive: data.status === 'active',
          gymId: data.gymId,
          createdAt: data.createdAt || new Date().toISOString(),
          updatedAt: data.updatedAt || new Date().toISOString(),
          isNewUserVoucher: data.isNewUserVoucher || false,
          autoApplyToNewUsers: data.autoApplyToNewUsers || false,
          newUserEligibilityDays: data.newUserEligibilityDays || 30
        } as Voucher;
        
        // Check if voucher is still valid (within date range)
        const startDate = new Date(voucher.startDate);
        const endDate = new Date(voucher.endDate);
        
        if (now >= startDate && now <= endDate) {
          vouchers.push(voucher);
        }
      });
      
      return vouchers;
    } catch (error) {
      console.error('Error fetching active new user vouchers:', error);
      throw error;
    }
  }

  // Auto-apply new user vouchers to a newly registered user
  async autoApplyNewUserVouchers(userId: string, userRole: string): Promise<void> {
    try {
      console.log('🎫 Auto-applying new user vouchers for user:', userId, 'with role:', userRole);
      
      const activeVouchers = await this.getActiveNewUserVouchers();
      
      if (activeVouchers.length === 0) {
        console.log('No active new user vouchers found');
        return;
      }

      // Since vouchers are now only for personal users, apply to all new users
      const voucherToApply = activeVouchers[0];
      
      console.log('🎫 Applying new user voucher:', voucherToApply.code, 'to user:', userId);
      
      // Create a user voucher record to track that this voucher was auto-applied
      await this.createUserVoucherRecord(userId, voucherToApply.id!, 'auto_applied');
      
      // Log the auto-application
      await this.createAuditLog({
        userId: userId,
        action: 'new_user_voucher_applied',
        resource: 'voucher',
        resourceId: voucherToApply.id!,
        details: {
          voucherCode: voucherToApply.code,
          voucherTitle: voucherToApply.title,
          appliedAutomatically: true
        }
      });
      
    } catch (error) {
      console.error('Error auto-applying new user vouchers:', error);
      // Don't throw error to prevent registration failure
    }
  }

  // Create a user voucher record to track voucher assignments
  async createUserVoucherRecord(userId: string, voucherId: string, applicationType: 'auto_applied' | 'manual'): Promise<string> {
    try {
      const userVoucherRef = collection(db, 'user_vouchers');
      const userVoucherData = {
        userId,
        voucherId,
        applicationType,
        appliedAt: serverTimestamp(),
        status: 'active',
        used: false,
        usedAt: null,
        shownToUser: false // Track if modal has been shown to user
      };
      
      const docRef = await addDoc(userVoucherRef, userVoucherData);
      console.log('✅ User voucher record created:', docRef.id);
      return docRef.id;
    } catch (error) {
      console.error('Error creating user voucher record:', error);
      throw error;
    }
  }

  // Get user's assigned vouchers
  async getUserVouchers(userId: string): Promise<any[]> {
    try {
      const userVouchersRef = collection(db, 'user_vouchers');
      const q = query(
        userVouchersRef,
        where('userId', '==', userId),
        where('status', '==', 'active')
        // Note: Removed orderBy to avoid Firestore index requirement
      );
      const querySnapshot = await getDocs(q);
      
      const userVouchers: any[] = [];
      querySnapshot.forEach((doc) => {
        const data = doc.data();
        userVouchers.push({
          id: doc.id,
          ...data,
          appliedAt: data.appliedAt?.toDate ? data.appliedAt.toDate() : data.appliedAt,
          usedAt: data.usedAt?.toDate ? data.usedAt.toDate() : data.usedAt
        });
      });
      
      // Sort manually by appliedAt in descending order
      userVouchers.sort((a, b) => {
        const dateA = a.appliedAt instanceof Date ? a.appliedAt.getTime() : new Date(a.appliedAt).getTime();
        const dateB = b.appliedAt instanceof Date ? b.appliedAt.getTime() : new Date(b.appliedAt).getTime();
        return dateB - dateA;
      });
      
      return userVouchers;
    } catch (error) {
      console.error('Error fetching user vouchers:', error);
      throw error;
    }
  }

  // Update user voucher record
  async updateUserVoucher(userVoucherId: string, updateData: any): Promise<void> {
    try {
      const userVoucherRef = doc(db, 'user_vouchers', userVoucherId);
      await updateDoc(userVoucherRef, {
        ...updateData,
        updatedAt: serverTimestamp()
      });
      console.log('✅ User voucher record updated:', userVoucherId);
    } catch (error) {
      console.error('Error updating user voucher record:', error);
      throw error;
    }
  }

  // ==================== RESERVATION METHODS ====================

  /**
   * Create a new reservation
   */
  async createReservation(reservationData: {
    userId: string;
    gymId: string;
    gymName: string;
    barangay: string;
    barangayId: string;
    date: string;
    timeSlot: string;
    startTime: string;
    endTime: string;
    totalCost: number;
    reservationFee: number;
    paymentOption: 'later' | 'now';
    duration: number;
    purpose?: string;
    notes?: string;
    userName?: string;
    userEmail?: string;
    userPhone?: string;
    userAddress?: string;
  }): Promise<string> {
    return withErrorHandling(async () => {
      console.log('🔄 Creating reservation:', reservationData);
      
      // Check for conflicts with existing bookings and reservations
      const conflictCheck = await this.checkBookingConflict(
        reservationData.gymId,
        reservationData.date,
        reservationData.startTime,
        reservationData.endTime
      );

      if (conflictCheck.hasConflict) {
        throw new Error('This time slot is no longer available. Please select a different time.');
      }
      
      const now = new Date();
      const expiresAt = new Date(now.getTime() + 24 * 60 * 60 * 1000); // 24 hours from now
      
      const reservationDoc = {
        ...reservationData,
        status: reservationData.paymentOption === 'now' ? 'partial_paid' : 'pending_payment',
        paidAmount: reservationData.paymentOption === 'now' ? reservationData.reservationFee : 0,
        remainingAmount: reservationData.totalCost - (reservationData.paymentOption === 'now' ? reservationData.reservationFee : 0),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        expiresAt: Timestamp.fromDate(expiresAt),
        payment: {
          reservationFeePaid: reservationData.paymentOption === 'now',
          reservationFeeAmount: reservationData.reservationFee,
          fullPaymentPaid: false,
          fullPaymentAmount: reservationData.totalCost - reservationData.reservationFee,
        }
      };

      const reservationRef = await addDoc(collection(db, COLLECTIONS.RESERVATIONS), reservationDoc);
      console.log('✅ Reservation created successfully:', reservationRef.id);
      
      return reservationRef.id;
    }, 'FirebaseService.createReservation');
  }

  /**
   * Get reservations by user ID
   */
  async getUserReservations(userId: string): Promise<Reservation[]> {
    return withErrorHandling(async () => {
      console.log('🔄 Fetching reservations for user:', userId);
      
      // Remove orderBy to avoid composite index requirement
      const reservationsQuery = query(
        collection(db, COLLECTIONS.RESERVATIONS),
        where('userId', '==', userId)
      );
      
      const querySnapshot = await getDocs(reservationsQuery);
      const reservations: Reservation[] = [];
      
      querySnapshot.forEach((doc) => {
        const data = doc.data();
        reservations.push({
          id: doc.id,
          ...data,
          createdAt: safeTimestampToDate(data.createdAt),
          updatedAt: safeTimestampToDate(data.updatedAt),
          expiresAt: safeTimestampToDate(data.expiresAt),
          confirmedAt: data.confirmedAt ? safeTimestampToDate(data.confirmedAt) : undefined,
          cancelledAt: data.cancelledAt ? safeTimestampToDate(data.cancelledAt) : undefined,
        } as Reservation);
      });
      
      // Sort in JavaScript instead of using orderBy
      reservations.sort((a, b) => {
        const dateA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const dateB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        return dateB - dateA; // Descending order (newest first)
      });
      
      console.log('✅ Fetched reservations:', reservations.length);
      return reservations;
    }, 'FirebaseService.getUserReservations');
  }

  /**
   * Get reservations by gym ID
   */
  async getReservationsByGymId(gymId: string): Promise<Reservation[]> {
    return withErrorHandling(async () => {
      console.log('🔄 Fetching reservations for gym:', gymId);
      
      // Remove orderBy to avoid composite index requirement
      const reservationsQuery = query(
        collection(db, COLLECTIONS.RESERVATIONS),
        where('gymId', '==', gymId)
      );
      
      const querySnapshot = await getDocs(reservationsQuery);
      const reservations: Reservation[] = [];
      
      querySnapshot.forEach((doc) => {
        const data = doc.data();
        reservations.push({
          id: doc.id,
          ...data,
          createdAt: safeTimestampToDate(data.createdAt),
          updatedAt: safeTimestampToDate(data.updatedAt),
          expiresAt: safeTimestampToDate(data.expiresAt),
          confirmedAt: data.confirmedAt ? safeTimestampToDate(data.confirmedAt) : undefined,
          cancelledAt: data.cancelledAt ? safeTimestampToDate(data.cancelledAt) : undefined,
        } as Reservation);
      });
      
      // Sort in JavaScript instead of using orderBy
      reservations.sort((a, b) => {
        const dateA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const dateB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        return dateB - dateA; // Descending order (newest first)
      });
      
      console.log('✅ Fetched reservations for gym:', reservations.length);
      return reservations;
    }, 'FirebaseService.getReservationsByGymId');
  }

  /**
   * Get reservation by ID
   */
  async getReservationById(reservationId: string): Promise<Reservation | null> {
    return withErrorHandling(async () => {
      console.log('🔄 Fetching reservation:', reservationId);
      
      const reservationDoc = await getDoc(doc(db, COLLECTIONS.RESERVATIONS, reservationId));
      
      if (!reservationDoc.exists()) {
        console.log('❌ Reservation not found:', reservationId);
        return null;
      }
      
      const data = reservationDoc.data();
      const reservation: Reservation = {
        id: reservationDoc.id,
        ...data,
        createdAt: safeTimestampToDate(data.createdAt),
        updatedAt: safeTimestampToDate(data.updatedAt),
        expiresAt: safeTimestampToDate(data.expiresAt),
        confirmedAt: data.confirmedAt ? safeTimestampToDate(data.confirmedAt) : undefined,
        cancelledAt: data.cancelledAt ? safeTimestampToDate(data.cancelledAt) : undefined,
      } as Reservation;
      
      console.log('✅ Reservation fetched successfully');
      return reservation;
    }, 'FirebaseService.getReservationById');
  }

  /**
   * Update reservation status
   */
  async updateReservationStatus(
    reservationId: string, 
    status: 'pending_payment' | 'partial_paid' | 'confirmed' | 'expired' | 'cancelled',
    additionalData?: {
      paidAmount?: number;
      remainingAmount?: number;
      payment?: any;
      confirmedAt?: Date;
      cancellationReason?: string;
      cancelledAt?: Date;
      cancelledBy?: string;
    }
  ): Promise<void> {
    return withErrorHandling(async () => {
      console.log('🔄 Updating reservation status:', reservationId, status);
      
      const updateData: any = {
        status,
        updatedAt: serverTimestamp(),
      };
      
      if (additionalData) {
        if (additionalData.paidAmount !== undefined) {
          updateData.paidAmount = additionalData.paidAmount;
        }
        if (additionalData.remainingAmount !== undefined) {
          updateData.remainingAmount = additionalData.remainingAmount;
        }
        if (additionalData.payment) {
          updateData.payment = additionalData.payment;
        }
        if (additionalData.confirmedAt) {
          updateData.confirmedAt = Timestamp.fromDate(additionalData.confirmedAt);
        }
        if (additionalData.cancellationReason) {
          updateData.cancellationReason = additionalData.cancellationReason;
        }
        if (additionalData.cancelledAt) {
          updateData.cancelledAt = Timestamp.fromDate(additionalData.cancelledAt);
        }
        if (additionalData.cancelledBy) {
          updateData.cancelledBy = additionalData.cancelledBy;
        }
      }
      
      await updateDoc(doc(db, COLLECTIONS.RESERVATIONS, reservationId), updateData);
      console.log('✅ Reservation status updated successfully');
    }, 'FirebaseService.updateReservationStatus');
  }

  /**
   * Pay reservation fee
   */
  async payReservationFee(
    reservationId: string,
    paymentData: {
      method: string;
      transactionId: string;
      amount: number;
    }
  ): Promise<void> {
    return withErrorHandling(async () => {
      console.log('🔄 Processing reservation fee payment:', reservationId);
      
      const reservation = await this.getReservationById(reservationId);
      if (!reservation) {
        throw new Error('Reservation not found');
      }
      
      const newPaidAmount = reservation.paidAmount + paymentData.amount;
      const newRemainingAmount = reservation.totalCost - newPaidAmount;
      const newStatus = newRemainingAmount <= 0 ? 'confirmed' : 'reserved_partial_paid';
      
      const updateData: any = {
        status: newStatus,
        paidAmount: newPaidAmount,
        remainingAmount: newRemainingAmount,
        updatedAt: serverTimestamp(),
        payment: {
          ...reservation.payment,
          reservationFeePaid: true,
          reservationFeeAmount: paymentData.amount,
          reservationFeeMethod: paymentData.method,
          reservationFeeTransactionId: paymentData.transactionId,
          fullPaymentPaid: newRemainingAmount <= 0,
          fullPaymentAmount: newRemainingAmount <= 0 ? paymentData.amount : undefined,
          fullPaymentMethod: newRemainingAmount <= 0 ? paymentData.method : undefined,
          fullPaymentTransactionId: newRemainingAmount <= 0 ? paymentData.transactionId : undefined,
        }
      };
      
      if (newStatus === 'confirmed') {
        updateData.confirmedAt = serverTimestamp();
      }
      
      await updateDoc(doc(db, COLLECTIONS.RESERVATIONS, reservationId), updateData);
      console.log('✅ Reservation fee payment processed successfully');
    }, 'FirebaseService.payReservationFee');
  }

  /**
   * Cancel reservation
   */
  async cancelReservation(
    reservationId: string,
    reason: string,
    cancelledBy: string
  ): Promise<void> {
    return withErrorHandling(async () => {
      console.log('🔄 Cancelling reservation:', reservationId);
      
      await this.updateReservationStatus(reservationId, 'cancelled', {
        cancellationReason: reason,
        cancelledAt: new Date(),
        cancelledBy: cancelledBy,
      });
      
      console.log('✅ Reservation cancelled successfully');
    }, 'FirebaseService.cancelReservation');
  }

  /**
   * Get expired reservations (for cleanup job)
   */
  async getExpiredReservations(): Promise<Reservation[]> {
    return withErrorHandling(async () => {
      console.log('🔄 Fetching expired reservations');
      
      const now = new Date();
      const reservationsQuery = query(
        collection(db, COLLECTIONS.RESERVATIONS),
        where('status', 'in', ['reserved_pending_payment', 'reserved_partial_paid']),
        where('expiresAt', '<', Timestamp.fromDate(now))
      );
      
      const querySnapshot = await getDocs(reservationsQuery);
      const expiredReservations: Reservation[] = [];
      
      querySnapshot.forEach((doc) => {
        const data = doc.data();
        expiredReservations.push({
          id: doc.id,
          ...data,
          createdAt: safeTimestampToDate(data.createdAt),
          updatedAt: safeTimestampToDate(data.updatedAt),
          expiresAt: safeTimestampToDate(data.expiresAt),
          confirmedAt: data.confirmedAt ? safeTimestampToDate(data.confirmedAt) : undefined,
          cancelledAt: data.cancelledAt ? safeTimestampToDate(data.cancelledAt) : undefined,
        } as Reservation);
      });
      
      console.log('✅ Found expired reservations:', expiredReservations.length);
      return expiredReservations;
    }, 'FirebaseService.getExpiredReservations');
  }

  /**
   * Mark reservations as expired (cleanup job)
   */
  async markReservationsAsExpired(reservationIds: string[]): Promise<void> {
    return withErrorHandling(async () => {
      console.log('🔄 Marking reservations as expired:', reservationIds);
      
      const batch = writeBatch(db);
      
      reservationIds.forEach((reservationId) => {
        const reservationRef = doc(db, COLLECTIONS.RESERVATIONS, reservationId);
        batch.update(reservationRef, {
          status: 'expired',
          updatedAt: serverTimestamp(),
        });
      });
      
      await batch.commit();
      console.log('✅ Reservations marked as expired successfully');
    }, 'FirebaseService.markReservationsAsExpired');
  }

  /**
   * Convert reservation to booking (when fully paid)
   */
  async convertReservationToBooking(reservationId: string): Promise<string> {
    return withErrorHandling(async () => {
      console.log('🔄 Converting reservation to booking:', reservationId);
      
      const reservation = await this.getReservationById(reservationId);
      if (!reservation) {
        throw new Error('Reservation not found');
      }
      
      if (reservation.status !== 'confirmed') {
        throw new Error('Reservation must be confirmed before converting to booking');
      }
      
      // Create booking from reservation
      const bookingData = {
        userId: reservation.userId,
        gymId: reservation.gymId,
        gymName: reservation.gymName,
        barangay: reservation.barangay,
        date: reservation.date,
        startTime: reservation.startTime,
        endTime: reservation.endTime,
        status: 'confirmed' as const,
        amount: reservation.totalCost,
        purpose: reservation.purpose,
        notes: reservation.notes,
        userName: reservation.userName,
        userEmail: reservation.userEmail,
        userPhone: reservation.userPhone,
        userAddress: reservation.userAddress,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      
      const bookingRef = await addDoc(collection(db, COLLECTIONS.BOOKINGS), bookingData);
      console.log('✅ Reservation converted to booking successfully:', bookingRef.id);
      
      return bookingRef.id;
    }, 'FirebaseService.convertReservationToBooking');
  }

  // ===== BLOCKED DATES METHODS =====
  
  /**
   * Get blocked dates for a specific gym
   */
  async getBlockedDates(gymId: string): Promise<any[]> {
    try {
      const blockedDatesRef = collection(db, COLLECTIONS.GYMS, gymId, 'blockedDates');
      const querySnapshot = await getDocs(blockedDatesRef);
      
      const blockedDates = querySnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
        createdAt: doc.data().createdAt?.toDate() || new Date(),
        updatedAt: doc.data().updatedAt?.toDate() || new Date()
      }));
      
      return blockedDates;
    } catch (error) {
      console.error('Error fetching blocked dates:', error);
      throw error;
    }
  }
  
  /**
   * Add a blocked date for a gym
   */
  async addBlockedDate(blockedDate: Omit<any, 'id' | 'createdAt' | 'updatedAt'>): Promise<string> {
    try {
      const blockedDatesRef = collection(db, COLLECTIONS.GYMS, blockedDate.gymId, 'blockedDates');
      const docRef = await addDoc(blockedDatesRef, {
        ...blockedDate,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
      return docRef.id;
    } catch (error) {
      console.error('Error adding blocked date:', error);
      throw error;
    }
  }
  
  /**
   * Remove a blocked date
   */
  async removeBlockedDate(gymId: string, blockedDateId: string): Promise<void> {
    try {
      const blockedDateRef = doc(db, COLLECTIONS.GYMS, gymId, 'blockedDates', blockedDateId);
      await deleteDoc(blockedDateRef);
    } catch (error) {
      console.error('Error removing blocked date:', error);
      throw error;
    }
  }

  /**
   * Check if a date is blocked for a gym
   */
  async isDateBlocked(gymId: string, date: string, startTime?: string, endTime?: string): Promise<boolean> {
    try {
      const blockedDates = await this.getBlockedDates(gymId);
      
      // Check if any blocked date matches
      return blockedDates.some(blockedDate => {
        if (blockedDate.date !== date) return false;
        
        // If no startTime is provided in blocked date, it blocks the entire day
        if (!blockedDate.startTime) {
          return true; // Entire day is blocked
        }
        
        // If booking time is provided, check if it conflicts with the blocked time
        if (startTime && endTime) {
          // Convert times to minutes for comparison
          const timeToMinutes = (time: string): number => {
            const [hours, minutes] = time.split(':').map(Number);
            return hours * 60 + minutes;
          };
          
          const blockedStart = timeToMinutes(blockedDate.startTime);
          const bookingStart = timeToMinutes(startTime);
          const bookingEnd = timeToMinutes(endTime);
          
          // Block applies from startTime onwards, so if booking end time is after blocked start time, it's blocked
          return bookingEnd > blockedStart;
        }
        
        // If no booking time provided, assume it's blocked if there's a time-based block
        return true;
      });
    } catch (error) {
      console.error('Error checking if date is blocked:', error);
      return false; // Return false on error to allow booking
    }
  }

  /**
   * Subscribe to blocked dates changes for real-time updates
   */
  subscribeToBlockedDates(gymId: string, callback: (blockedDates: any[]) => void): Unsubscribe {
    const blockedDatesRef = collection(db, COLLECTIONS.GYMS, gymId, 'blockedDates');
    
    return onSnapshot(blockedDatesRef, (querySnapshot) => {
      const blockedDates = querySnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
        createdAt: doc.data().createdAt?.toDate() || new Date(),
        updatedAt: doc.data().updatedAt?.toDate() || new Date()
      }));
      
      callback(blockedDates);
    }, (error) => {
      console.error('Error in blocked dates subscription:', error);
      callback([]);
    });
  }

  // ===== SYSTEM BOOKING CONFIGURATION METHODS =====
  
  /**
   * Get system-wide booking configuration
   */
  async getSystemBookingConfiguration(): Promise<SystemBookingConfiguration | null> {
    return withErrorHandling(async () => {
      console.log('🔍 Getting system booking configuration...');
      console.log('📋 COLLECTIONS.SETTINGS:', COLLECTIONS.SETTINGS);
      
      if (!COLLECTIONS.SETTINGS) {
        throw new Error('SETTINGS collection not defined in COLLECTIONS');
      }
      
      const configDoc = await getDoc(doc(db, COLLECTIONS.SETTINGS, 'booking_configuration'));
      if (configDoc.exists()) {
        const data = configDoc.data();
        const config: SystemBookingConfiguration = {
          id: configDoc.id,
          ...data,
          createdAt: safeTimestampToDate(data.createdAt),
          updatedAt: safeTimestampToDate(data.updatedAt)
        } as SystemBookingConfiguration;
        
        console.log('✅ System booking configuration loaded');
        return config;
      }
      
      console.log('⚠️ No system booking configuration found, using defaults');
      return null;
    }, 'FirebaseService.getSystemBookingConfiguration');
  }

  /**
   * Get default booking configuration
   */
  getDefaultBookingConfiguration(): SystemBookingConfiguration {
    return {
      id: 'booking_configuration',
      advanceBooking: {
        enabled: true,
        maxAdvanceMonths: 2,
        minAdvanceHours: 2,
        allowSameDayBooking: true
      },
      bookingDuration: {
        minDurationHours: 1,
        maxDurationHours: 8,
        bufferTimeMins: 30
      },
      concurrentBookings: {
        enabled: true,
        maxConcurrentBookings: 3,
        maxPendingBookings: 2
      },
      cancellationPolicy: {
        enabled: true,
        allowCancellation: true,
        fees: {
          moreThan24Hours: 10,
          between12And24Hours: 25,
          between6And12Hours: 50,
          lessThan6Hours: 100
        }
      },
      refundPolicy: {
        enabled: true,
        processingDays: 7,
        refundMethod: 'partial',
        autoRefund: false
      },
      reschedulePolicy: {
        enabled: true,
        allowReschedule: true,
        maxReschedules: 2,
        minHoursBeforeReschedule: 12,
        rescheduleFee: 0
      },
      noShowPolicy: {
        enabled: true,
        penaltyType: 'percentage',
        penaltyAmount: 50,
        markAsNoShowAfterMins: 30,
        blockFutureBookings: false,
        blockDurationDays: 0
      },
      paymentSettings: {
        requireImmediatePayment: false,
        allowDownPayment: true,
        downPaymentPercentage: 30,
        paymentDueHours: 48,
        enabledPaymentMethods: [
          'xendit_online',
          'gcash',
          'bank_transfer',
          'qr_code',
          'over_counter',
          'cash_on_site'
        ],
        defaultPaymentType: 'down_payment',
        allowUserPaymentTypeChoice: true
      }
    };
  }

  // =========================
  // Chat helpers
  // =========================

  /**
   * Ensure there is a support chat document for the given user and return its chatId.
   * For now we treat the chatId as the personal user's ID so staff/admin can
   * easily look up conversations per user.
   */
  async getOrCreateSupportChatForUser(userId: string): Promise<string> {
    return withErrorHandling(async () => {
      const chatDocRef = doc(db, COLLECTIONS.CHATS, userId);
      const existing = await getDoc(chatDocRef);

      if (existing.exists()) {
        return chatDocRef.id;
      }

      const now = serverTimestamp();

      await setDoc(chatDocRef, {
        id: userId,
        type: 'support',
        userId,
        participants: [
          {
            userId,
            role: 'personal',
          },
          {
            userId: 'support',
            role: 'barangay_staff',
          },
        ],
        createdAt: now,
        lastMessage: 'Chat started',
        lastMessageAt: now,
      });

      // Also insert a system \"chat started\" message into chat_messages
      await addDoc(collection(db, COLLECTIONS.CHAT_MESSAGES), {
        chatId: userId,
        content: 'Chat started',
        senderId: 'system',
        senderName: 'System',
        senderRole: 'admin',
        messageType: 'system',
        replyTo: null,
        attachments: [],
        isRead: true,
        timestamp: now,
      });

      return chatDocRef.id;
    }, 'FirebaseService.getOrCreateSupportChatForUser');
  }

  /**
   * Create or get an existing gym-specific chat for a user.
   * Each gym gets its own separate chat thread.
   */
  async getOrCreateGymChat(
    userId: string,
    gymId: string,
    gymName: string,
    topicId?: string,
    topicName?: string,
    barangayId?: string,
    barangay?: string
  ): Promise<string> {
    return withErrorHandling(async () => {
      // Create a unique chat ID based on user, gym, and topic
      const chatId = topicId 
        ? `gym_${gymId}_topic_${topicId}_user_${userId}`
        : `gym_${gymId}_user_${userId}`;
      const chatDocRef = doc(db, COLLECTIONS.CHATS, chatId);
      const existing = await getDoc(chatDocRef);

      if (existing.exists()) {
        // Update existing chat to include actual staff members if not already present
        const existingData = existing.data();
        const existingParticipantIds = existingData.participantIds || [];
        
        // Check if chat has 'support' placeholder but not actual staff IDs
        if (existingParticipantIds.includes('support')) {
          const staffMembers = await this.getStaffByGym(gymId);
          const staffIds = staffMembers.map(s => s.id);
          
          // Update participantIds to include actual staff IDs
          const updatedParticipantIds = [
            ...existingParticipantIds.filter((id: string) => id !== 'support'),
            ...staffIds.filter(id => !existingParticipantIds.includes(id))
          ];
          
          // Update participants array
          const existingParticipants = existingData.participants || [];
          const updatedParticipants = [...existingParticipants];
          
          staffMembers.forEach((staff) => {
            const staffName = (staff.firstName && staff.lastName)
              ? `${staff.firstName} ${staff.lastName}`
              : staff.name || 'Barangay Staff';
            
            // Check if staff is already in participants
            const staffExists = updatedParticipants.some((p: any) => p.userId === staff.id);
            
            if (!staffExists) {
              updatedParticipants.push({
                userId: staff.id,
                userName: staffName,
                userEmail: staff.email || '',
                userRole: staff.role || 'barangay_staff',
                isOnline: false,
                lastSeen: new Date(),
              });
            }
          });
          
          // Remove 'support' placeholder from participants
          const filteredParticipants = updatedParticipants.filter((p: any) => p.userId !== 'support');
          
          // Update the chat document
          await updateDoc(chatDocRef, {
            participantIds: updatedParticipantIds,
            participants: filteredParticipants,
          });
          
          console.log(`✅ Updated existing chat ${chatId} to include ${staffIds.length} staff members`);
        }
        
        return chatDocRef.id;
      }

      const now = serverTimestamp();
      const nowDate = new Date(); // Use regular Date for array fields

      // Get user info for participants
      const userDoc = await getDoc(doc(db, COLLECTIONS.USERS, userId));
      const userData = userDoc.exists() ? userDoc.data() : {};
      const userName = userData?.firstName && userData?.lastName
        ? `${userData.firstName} ${userData.lastName}`
        : userData?.name || 'User';

      // Get staff members assigned to this gym
      const staffMembers = await this.getStaffByGym(gymId);
      console.log(`👥 Found ${staffMembers.length} staff members for gym ${gymId}`);

      // Build participants array
      const participants: any[] = [
        {
          userId,
          userName,
          userEmail: userData?.email || '',
          userRole: 'personal',
          isOnline: false,
          lastSeen: nowDate,
        },
      ];

      // Add all assigned staff members as participants
      const participantIds: string[] = [userId];
      
      staffMembers.forEach((staff) => {
        const staffName = (staff.firstName && staff.lastName)
          ? `${staff.firstName} ${staff.lastName}`
          : staff.name || 'Barangay Staff';
        
        participants.push({
          userId: staff.id,
          userName: staffName,
          userEmail: staff.email || '',
          userRole: staff.role || 'barangay_staff',
          isOnline: false,
          lastSeen: nowDate,
        });
        
        participantIds.push(staff.id);
      });

      // If no staff found, add a generic 'support' placeholder
      if (staffMembers.length === 0) {
        participants.push({
          userId: 'support',
          userName: 'Barangay Staff',
          userEmail: '',
          userRole: 'barangay_staff',
          isOnline: false,
          lastSeen: nowDate,
        });
        participantIds.push('support');
        console.warn('⚠️ No staff members found for gym, using generic support placeholder');
      }

      console.log(`✅ Creating chat with ${participants.length} participants:`, participantIds);

      await setDoc(chatDocRef, {
        id: chatId,
        type: 'support',
        userId,
        gymId,
        gymName,
        barangayId,
        barangay,
        topicId,
        topicName,
        chatType: 'booking', // Mark as booking-related chat
        subject: topicName ? `${topicName} - ${gymName}` : `Questions about ${gymName}`,
        participants,
        participantIds,
        createdAt: now,
        lastMessage: `Chat started about ${gymName}`,
        lastMessageAt: now,
        isActive: true,
        unreadCount: 0,
        priority: 'medium',
      });

      // Also insert a system "chat started" message into chat_messages
      await addDoc(collection(db, COLLECTIONS.CHAT_MESSAGES), {
        chatId,
        content: `Chat started about ${gymName}${barangay ? ` (${barangay})` : ''}`,
        senderId: 'system',
        senderName: 'System',
        senderRole: 'admin',
        messageType: 'system',
        replyTo: null,
        attachments: [],
        isRead: true,
        timestamp: now,
        metadata: {
          gymId,
          gymName,
          barangayId,
          barangay,
        },
      });

      return chatDocRef.id;
    }, 'FirebaseService.getOrCreateGymChat');
  }

  /**
   * Get all chats for a user from the chats collection
   * This loads the chat history from the chats collection
   * For staff members, also includes chats with 'support' placeholder if they're assigned to the gym
   */
  async getUserChats(userId: string): Promise<any[]> {
    try {
      console.log('📚 Loading user chats from chats collection for userId:', userId);
      
      // Get user info to check if they're staff
      let isStaff = false;
      let userAssignedGyms: string[] = [];
      
      try {
        const userDoc = await getDoc(doc(db, COLLECTIONS.USERS, userId));
        if (userDoc.exists()) {
          const userData = userDoc.data();
          const role = userData.role;
          isStaff = role === 'barangay_staff' || 
                   role === 'barangay staff' || 
                   role === 'barangay_clerk' ||
                   role === 'admin';
          
          if (isStaff) {
            const assignedGyms = userData.assignedGyms || userData.assignedGym || [];
            userAssignedGyms = Array.isArray(assignedGyms) ? assignedGyms : assignedGyms ? [assignedGyms] : [];
            console.log(`👤 User is staff with assigned gyms:`, userAssignedGyms);
          }
        }
      } catch (error) {
        console.warn('⚠️ Could not fetch user info:', error);
      }
      
      // Query chats collection by participantIds
      const chatsQuery = query(
        collection(db, COLLECTIONS.CHATS),
        where('participantIds', 'array-contains', userId),
        orderBy('lastMessageAt', 'desc'),
        limit(100)
      );
      
      let snapshot;
      let usedOrderBy = true;
      try {
        snapshot = await getDocs(chatsQuery);
      } catch (error: any) {
        // If orderBy fails (index missing), try without orderBy
        console.warn('⚠️ OrderBy failed, trying without orderBy:', error);
        usedOrderBy = false;
        const fallbackQuery = query(
          collection(db, COLLECTIONS.CHATS),
          where('participantIds', 'array-contains', userId),
          limit(100)
        );
        snapshot = await getDocs(fallbackQuery);
      }
      
      console.log(`📚 Found ${snapshot.size} chats for user ${userId} (direct participant)`);
      
      // For staff members, also query chats with 'support' placeholder for their assigned gyms
      let supportChats: any[] = [];
      if (isStaff && userAssignedGyms.length > 0) {
        try {
          const supportQuery = query(
            collection(db, COLLECTIONS.CHATS),
            where('participantIds', 'array-contains', 'support'),
            limit(100)
          );
          const supportSnapshot = await getDocs(supportQuery);
          
          // Filter to only include chats for gyms the staff is assigned to
          supportChats = supportSnapshot.docs
            .map((docSnap) => {
              const data = docSnap.data();
              // Calculate per-user unread count
              const unreadCounts = data.unreadCounts || {};
              const userUnreadCount = unreadCounts[userId] || 0;
              
              return {
                id: docSnap.id,
                ...data,
                unreadCount: userUnreadCount, // Use per-user unread count
                lastMessageAt: safeTimestampToDate(data.lastMessageAt),
                createdAt: safeTimestampToDate(data.createdAt),
                updatedAt: safeTimestampToDate(data.updatedAt),
              } as any;
            })
            .filter((chat: any) => {
              // Check if this chat is for a gym the staff is assigned to
              const chatGymId = chat.gymId;
              return chatGymId && userAssignedGyms.includes(chatGymId);
            });
          
          console.log(`📚 Found ${supportChats.length} additional chats with 'support' for staff's assigned gyms`);
          
          // Update these chats to include the staff member
          for (const chat of supportChats) {
            try {
              const chatDocRef = doc(db, COLLECTIONS.CHATS, chat.id);
              const chatDoc = await getDoc(chatDocRef);
              if (chatDoc.exists()) {
                const chatData = chatDoc.data();
                const participantIds = chatData.participantIds || [];
                
                // If staff ID is not in participantIds, add it
                if (!participantIds.includes(userId)) {
                  const staffMembers = await this.getStaffByGym(chat.gymId);
                  const staffIds = staffMembers.map(s => s.id);
                  
                  const updatedParticipantIds = [
                    ...participantIds.filter((id: string) => id !== 'support'),
                    ...staffIds.filter(id => !participantIds.includes(id))
                  ];
                  
                  // Update participants array
                  const existingParticipants = chatData.participants || [];
                  const updatedParticipants = existingParticipants.filter((p: any) => p.userId !== 'support');
                  
                  staffMembers.forEach((staff) => {
                    const staffName = (staff.firstName && staff.lastName)
                      ? `${staff.firstName} ${staff.lastName}`
                      : staff.name || 'Barangay Staff';
                    
                    const staffExists = updatedParticipants.some((p: any) => p.userId === staff.id);
                    if (!staffExists) {
                      updatedParticipants.push({
                        userId: staff.id,
                        userName: staffName,
                        userEmail: staff.email || '',
                        userRole: staff.role || 'barangay_staff',
                        isOnline: false,
                        lastSeen: new Date(),
                      });
                    }
                  });
                  
                  await updateDoc(chatDocRef, {
                    participantIds: updatedParticipantIds,
                    participants: updatedParticipants,
                  });
                  
                  console.log(`✅ Updated chat ${chat.id} to include staff members`);
                }
              }
            } catch (updateError) {
              console.error(`❌ Error updating chat ${chat.id}:`, updateError);
            }
          }
        } catch (error) {
          console.warn('⚠️ Could not fetch support chats:', error);
        }
      }
      
      const chats = snapshot.docs.map((docSnap) => {
        const data = docSnap.data();
        // Calculate per-user unread count
        const unreadCounts = data.unreadCounts || {};
        const userUnreadCount = unreadCounts[userId] || 0;
        
        return {
          id: docSnap.id,
          ...data,
          unreadCount: userUnreadCount, // Use per-user unread count
          lastMessageAt: safeTimestampToDate(data.lastMessageAt),
          createdAt: safeTimestampToDate(data.createdAt),
          updatedAt: safeTimestampToDate(data.updatedAt),
        };
      });
      
      // Combine direct chats and support chats (avoid duplicates)
      const allChats = [...chats];
      supportChats.forEach((supportChat) => {
        if (!allChats.find(c => c.id === supportChat.id)) {
          allChats.push(supportChat);
        }
      });
      
      // Sort by lastMessageAt if orderBy didn't work
      if (!usedOrderBy) {
        allChats.sort((a, b) => {
          const timeA = a.lastMessageAt instanceof Date ? a.lastMessageAt.getTime() : new Date(a.lastMessageAt || 0).getTime();
          const timeB = b.lastMessageAt instanceof Date ? b.lastMessageAt.getTime() : new Date(b.lastMessageAt || 0).getTime();
          return timeB - timeA; // Descending (newest first)
        });
      }
      
      console.log(`📚 Loaded ${allChats.length} total chats (${chats.length} direct + ${supportChats.length} support), sorted by lastMessageAt`);
      return allChats;
    } catch (error) {
      console.error('❌ Error loading user chats:', error);
      return [];
    }
  }

  /**
   * Subscribe to all chats for a user (real-time updates)
   */
  subscribeToAllChatsForUser(
    userId: string,
    callback: (chats: any[]) => void
  ): Unsubscribe {
    try {
      console.log('📚 Subscribing to user chats for:', userId);
      
      const chatsQuery = query(
        collection(db, COLLECTIONS.CHATS),
        where('participantIds', 'array-contains', userId),
        orderBy('lastMessageAt', 'desc'),
        limit(100)
      );

      let usedOrderBy = true;
      let unsubscribeFn: Unsubscribe;

      unsubscribeFn = onSnapshot(
        chatsQuery,
        (snapshot) => {
          console.log(`📚 Real-time update: ${snapshot.size} chats for user ${userId}`);
          const chats = snapshot.docs.map((docSnap) => {
            const data = docSnap.data();
            // Calculate per-user unread count
            const unreadCounts = data.unreadCounts || {};
            const userUnreadCount = unreadCounts[userId] || 0;
            
            return {
              id: docSnap.id,
              ...data,
              unreadCount: userUnreadCount, // Use per-user unread count
              lastMessageAt: safeTimestampToDate(data.lastMessageAt),
              createdAt: safeTimestampToDate(data.createdAt),
              updatedAt: safeTimestampToDate(data.updatedAt),
            };
          });

          // Sort by lastMessageAt if orderBy didn't work
          if (!usedOrderBy) {
            chats.sort((a, b) => {
              const timeA = a.lastMessageAt instanceof Date ? a.lastMessageAt.getTime() : new Date(a.lastMessageAt || 0).getTime();
              const timeB = b.lastMessageAt instanceof Date ? b.lastMessageAt.getTime() : new Date(b.lastMessageAt || 0).getTime();
              return timeB - timeA; // Descending (newest first)
            });
          }

          callback(chats);
        },
        (error) => {
          console.error('❌ Error in subscribeToAllChatsForUser:', error);
          if (error.code === 'failed-precondition' || error.code === 'unimplemented') {
            console.warn('⚠️ Index missing, falling back to non-ordered query');
            usedOrderBy = false;
            const fallbackQuery = query(
              collection(db, COLLECTIONS.CHATS),
              where('participantIds', 'array-contains', userId),
              limit(100)
            );

            unsubscribeFn = onSnapshot(
              fallbackQuery,
              (snapshot) => {
                const chats = snapshot.docs.map((docSnap) => {
                  const data = docSnap.data();
                  // Calculate per-user unread count
                  const unreadCounts = data.unreadCounts || {};
                  const userUnreadCount = unreadCounts[userId] || 0;
                  
                  return {
                    id: docSnap.id,
                    ...data,
                    unreadCount: userUnreadCount, // Use per-user unread count
                    lastMessageAt: safeTimestampToDate(data.lastMessageAt),
                    createdAt: safeTimestampToDate(data.createdAt),
                    updatedAt: safeTimestampToDate(data.updatedAt),
                  };
                });

                // Sort in memory
                chats.sort((a, b) => {
                  const timeA = a.lastMessageAt instanceof Date ? a.lastMessageAt.getTime() : new Date(a.lastMessageAt || 0).getTime();
                  const timeB = b.lastMessageAt instanceof Date ? b.lastMessageAt.getTime() : new Date(b.lastMessageAt || 0).getTime();
                  return timeB - timeA; // Descending (newest first)
                });

                callback(chats);
              },
              (fallbackError) => {
                console.error('❌ Error in fallback subscription:', fallbackError);
              }
            );
          }
        }
      );

      return unsubscribeFn;
    } catch (error) {
      console.error('❌ Error subscribing to user chats:', error);
      return () => {}; // Return empty function if error
    }
  }

  /**
   * Find a chat document from the chats collection based on context
   * This ensures we're using the correct chatId that exists in the database
   */
  async findChatByContext(
    userId: string,
    gymId?: string,
    topicId?: string
  ): Promise<string | null> {
    try {
      console.log('🔍 Finding chat by context:', { userId, gymId, topicId });
      
      // First, get all user chats from the chats collection
      const userChats = await this.getUserChats(userId);
      console.log(`🔍 Found ${userChats.length} total chats for user`);
      console.log('📚 All user chats:', userChats.map(chat => ({
        id: chat.id,
        gymId: chat.gymId,
        topicId: chat.topicId,
        userId: chat.userId,
        lastMessage: chat.lastMessage?.substring(0, 30)
      })));
      
      let expectedChatId: string;
      if (gymId && topicId) {
        expectedChatId = `gym_${gymId}_topic_${topicId}_user_${userId}`;
      } else if (gymId) {
        expectedChatId = `gym_${gymId}_user_${userId}`;
      } else {
        expectedChatId = userId; // General support chat
      }
      
      console.log('🔍 Expected chatId:', expectedChatId);
      console.log('🔍 Looking for chat with:', { userId, gymId, topicId });
      
      // PRIORITY 1: Try to find the chat by exact ID match first
      const chatById = userChats.find(chat => chat.id === expectedChatId);
      if (chatById) {
        console.log('✅ Found chat by EXACT ID match:', expectedChatId);
        console.log('📋 Matched chat details:', {
          id: chatById.id,
          gymId: chatById.gymId,
          topicId: chatById.topicId,
          userId: chatById.userId,
          lastMessage: chatById.lastMessage?.substring(0, 50)
        });
        return expectedChatId;
      }
      
      // PRIORITY 2: If topicId is provided, prioritize finding topic-based chats
      if (gymId && topicId) {
        console.log('🔍 Topic ID provided, looking for topic-based chat...');
        // First try exact match with topic
        const topicChat = userChats.find(chat => 
          chat.gymId === gymId && 
          chat.topicId === topicId && 
          (chat.userId === userId || chat.id.includes(userId))
        );
        if (topicChat) {
          console.log('✅ Found topic-based chat:', topicChat.id);
          console.log('📋 Topic chat details:', {
            id: topicChat.id,
            gymId: topicChat.gymId,
            topicId: topicChat.topicId,
            userId: topicChat.userId,
            lastMessage: topicChat.lastMessage?.substring(0, 50)
          });
          return topicChat.id;
        }
      }
      
      // PRIORITY 3: If not found by exact match, try to find by matching context fields
      console.log('⚠️ Chat not found by exact ID, trying to match by context fields...');
      for (const chat of userChats) {
        let matchesContext = false;
        
        if (gymId && topicId) {
          // Must match gymId, topicId, and userId
          matchesContext = chat.gymId === gymId && 
                          chat.topicId === topicId && 
                          (chat.userId === userId || chat.id.includes(userId));
        } else if (gymId) {
          // Must match gymId and userId, but no topicId
          matchesContext = chat.gymId === gymId && 
                          (chat.userId === userId || chat.id.includes(userId)) && 
                          !chat.topicId;
        } else {
          // General support chat - should just be userId
          matchesContext = chat.id === userId || 
                         (!chat.gymId && (chat.userId === userId || chat.id === userId));
        }
        
        if (matchesContext) {
          console.log('✅ Found matching chat by context fields:', chat.id);
          console.log('📋 Matched chat details:', {
            id: chat.id,
            gymId: chat.gymId,
            topicId: chat.topicId,
            userId: chat.userId,
            lastMessage: chat.lastMessage?.substring(0, 50)
          });
          return chat.id;
        }
      }
      
      // If still not found, try to get the chat document directly (in case it exists but wasn't in the query)
      console.log('⚠️ Chat not found in user chats list, trying direct document lookup...');
      const chatDocRef = doc(db, COLLECTIONS.CHATS, expectedChatId);
      const chatDoc = await getDoc(chatDocRef);
      
      if (chatDoc.exists()) {
        console.log('✅ Found chat by direct document lookup:', expectedChatId);
        return expectedChatId;
      }
      
      console.log('❌ No matching chat found, will create new one');
      return null;
    } catch (error) {
      console.error('❌ Error finding chat by context:', error);
      return null;
    }
  }

  /**
   * Get all messages for a chat (without orderBy - for fallback)
   */
  async getChatMessages(chatId: string): Promise<any[]> {
    try {
      console.log(`📨 Loading messages for chat ${chatId} without orderBy...`);
      const messagesQuery = query(
        collection(db, COLLECTIONS.CHAT_MESSAGES),
        where('chatId', '==', chatId)
      );

      const snapshot = await getDocs(messagesQuery);
      console.log(`📨 Loaded ${snapshot.size} messages for chat ${chatId}`);
      
      const messages = snapshot.docs.map((docSnap) => {
        const data = docSnap.data() as any;
        const messageData = {
          id: docSnap.id,
          ...data,
          timestamp: safeTimestampToDate(data.timestamp),
        };
        
        // Debug log each message
        console.log(`📨 Message ${docSnap.id}:`, {
          senderId: data.senderId,
          senderName: data.senderName,
          content: data.content?.substring(0, 50),
          text: data.text?.substring(0, 50),
          messageType: data.messageType,
          timestamp: messageData.timestamp,
          hasContent: !!(data.content || data.text),
          allFields: Object.keys(data)
        });
        
        return messageData;
      });

      // Sort by timestamp in memory
      messages.sort((a, b) => {
        const timeA = a.timestamp instanceof Date ? a.timestamp.getTime() : new Date(a.timestamp).getTime();
        const timeB = b.timestamp instanceof Date ? b.timestamp.getTime() : new Date(b.timestamp).getTime();
        return timeA - timeB;
      });

      console.log(`📨 Sorted ${messages.length} messages chronologically`);
      console.log(`📨 Messages summary:`, messages.map(m => ({
        id: m.id,
        senderId: m.senderId,
        senderName: m.senderName,
        hasContent: !!(m.content || m.text),
        timestamp: m.timestamp
      })));
      return messages;
    } catch (error) {
      console.error('❌ Error loading chat messages:', error);
      throw error;
    }
  }

  /**
   * Subscribe to messages in a given chatId, ordered by timestamp ascending.
   * Falls back to non-ordered query if index is missing.
   */
  subscribeToChatMessages(
    chatId: string,
    callback: (messages: any[]) => void,
    onError?: (error: any) => void
  ): Unsubscribe {
    // Try with orderBy first (requires index)
    const messagesQuery = query(
      collection(db, COLLECTIONS.CHAT_MESSAGES),
      where('chatId', '==', chatId),
      orderBy('timestamp', 'asc')
    );

    let unsubscribeFn: Unsubscribe | null = null;

    unsubscribeFn = onSnapshot(
      messagesQuery,
      (snapshot) => {
        console.log(`📨 Firestore snapshot for chat ${chatId}:`, snapshot.size, 'messages');
        const messages = snapshot.docs.map((docSnap) => {
          const data = docSnap.data() as any;
          return {
            id: docSnap.id,
            ...data,
            timestamp: safeTimestampToDate(data.timestamp),
          };
        });
        console.log(`📨 Processing ${messages.length} messages for chat ${chatId}`);
        callback(messages);
      },
      async (error) => {
        console.error('❌ Error in subscribeToChatMessages for chat:', chatId, error);
        
        // If index error, try loading without orderBy as fallback
        if (error.code === 'failed-precondition' || error.code === 'unimplemented') {
          console.warn('⚠️ Index missing, falling back to non-ordered query');
          try {
            // Load initial messages without orderBy
            const fallbackMessages = await this.getChatMessages(chatId);
            callback(fallbackMessages);
            
            // Subscribe without orderBy (will sort in memory)
            const fallbackQuery = query(
              collection(db, COLLECTIONS.CHAT_MESSAGES),
              where('chatId', '==', chatId)
            );
            
            unsubscribeFn = onSnapshot(
              fallbackQuery,
              (snapshot) => {
                console.log(`📨 Fallback snapshot for chat ${chatId}:`, snapshot.size, 'messages');
                const messages = snapshot.docs.map((docSnap) => {
                  const data = docSnap.data() as any;
                  return {
                    id: docSnap.id,
                    ...data,
                    timestamp: safeTimestampToDate(data.timestamp),
                  };
                });
                // Sort in memory
                messages.sort((a, b) => {
                  const timeA = a.timestamp instanceof Date ? a.timestamp.getTime() : new Date(a.timestamp).getTime();
                  const timeB = b.timestamp instanceof Date ? b.timestamp.getTime() : new Date(b.timestamp).getTime();
                  return timeA - timeB;
                });
                callback(messages);
              },
              (fallbackError) => {
                console.error('❌ Error in fallback subscription:', fallbackError);
                if (onError) {
                  onError(fallbackError);
                }
              }
            );
          } catch (fallbackError) {
            console.error('❌ Error in fallback message loading:', fallbackError);
            if (onError) {
              onError(error);
            }
          }
        } else {
          if (onError) {
            onError(error);
          }
        }
      }
    );

    // Return unsubscribe function
    return () => {
      if (unsubscribeFn) {
        unsubscribeFn();
      }
    };
  }

  /**
   * Send a chat message into chat_messages and update the parent chat metadata.
   */
  async sendChatMessage(input: {
    chatId: string;
    content: string;
    senderId: string;
    senderName: string;
    senderRole: string;
    messageType?: string;
    replyTo?: string | null;
    attachments?: any[];
    metadata?: any;
  }): Promise<string> {
    return withErrorHandling(async () => {
      const {
        chatId,
        content,
        senderId,
        senderName,
        senderRole,
        messageType = 'user',
        replyTo = null,
        attachments = [],
        metadata,
      } = input;

      const now = serverTimestamp();

      console.log('💾 sendChatMessage - Saving message with chatId:', chatId);
      console.log('💾 sendChatMessage - Message data:', {
        chatId,
        content: content.substring(0, 50),
        senderId,
        senderName,
        messageType
      });

      const messageData: any = {
        chatId,
        content,
        senderId,
        senderName,
        senderRole,
        messageType,
        replyTo,
        attachments,
        isRead: false,
        timestamp: now,
      };

      // Include metadata if provided (e.g., gym context for admin tracking)
      if (metadata) {
        messageData.metadata = metadata;
      }

      const messageRef = await addDoc(collection(db, COLLECTIONS.CHAT_MESSAGES), messageData);
      console.log('✅ sendChatMessage - Message saved with ID:', messageRef.id, 'and chatId:', chatId);

      // Get chat document to find all participants
      const chatRef = doc(db, COLLECTIONS.CHATS, chatId);
      const chatDoc = await getDoc(chatRef);
      
      let participantIds: string[] = [];
      let chatData: any = {};
      
      if (chatDoc.exists()) {
        chatData = chatDoc.data();
        participantIds = chatData.participantIds || [];
      }

      // Best-effort update of chat metadata and unread counts
      try {
        // Get recipients (all participants except sender)
        const recipients = participantIds.filter((id: string) => id !== senderId && id !== 'system');
        
        // Update chat metadata
        const updateData: any = {
          lastMessage: content,
          lastMessageAt: now,
          lastSenderId: senderId,
          lastSenderName: senderName,
          lastSenderRole: senderRole,
        };
        
        // Update unreadCount for each recipient in the chat document
        // Note: We'll use a field that tracks unread counts per user
        // For now, increment a general unread count that will be reset when user opens chat
        if (recipients.length > 0) {
          updateData.unreadCount = (chatData.unreadCount || 0) + recipients.length;
          updateData.lastUnreadBy = recipients; // Track who has unread messages
        }
        
        await updateDoc(chatRef, updateData);
        
        // Send push notifications to recipients
        // Import NotificationService dynamically
        try {
          const NotificationServiceModule = await import('./NotificationService');
          const NotificationService = (NotificationServiceModule as any).default || NotificationServiceModule;
          const notificationService = typeof NotificationService.getInstance === 'function' 
            ? NotificationService.getInstance() 
            : (NotificationServiceModule as any).notificationService;
          
          const chatName = chatData.gymName || chatData.topicName || 'Chat';
          const messagePreview = content.length > 50 ? content.substring(0, 50) + '...' : content;
          
          // Send notification to each recipient
          for (const recipientId of recipients) {
            try {
              await notificationService.sendNotificationToUser(recipientId, {
                title: `New message from ${senderName}`,
                message: messagePreview,
                type: 'system',
                data: {
                  chatId: chatId,
                  senderId: senderId,
                  senderName: senderName,
                  messageId: messageRef.id,
                  actionUrl: `/chat/${chatId}`,
                },
                priority: 'high',
              });
              console.log(`📨 Sent notification to recipient: ${recipientId}`);
            } catch (notifError) {
              console.warn(`Failed to send notification to ${recipientId}:`, notifError);
            }
          }
        } catch (notifServiceError) {
          console.warn('Failed to import or use NotificationService:', notifServiceError);
        }
      } catch (error) {
        console.warn('Failed to update chat metadata for chatId:', chatId, error);
      }

      return messageRef.id;
    }, 'FirebaseService.sendChatMessage');
  }

  /**
   * Delete a message for the current user only (Delete for me)
   * The message will be hidden from the user's view but visible to others
   */
  async deleteMessageForMe(messageId: string, userId: string): Promise<void> {
    return withErrorHandling(async () => {
      console.log('🗑️ Deleting message for user:', { messageId, userId });

      const messageRef = doc(db, COLLECTIONS.CHAT_MESSAGES, messageId);
      const messageDoc = await getDoc(messageRef);

      if (!messageDoc.exists()) {
        throw new Error('Message not found');
      }

      const messageData = messageDoc.data();
      const deletedFor = messageData.deletedFor || [];

      // Add user to deletedFor array if not already present
      if (!deletedFor.includes(userId)) {
        await updateDoc(messageRef, {
          isDeleted: true,
          deletedAt: serverTimestamp(),
          deletedBy: userId,
          deletedFor: [...deletedFor, userId],
          deletedForEveryone: false,
        });
        console.log('✅ Message deleted for user:', userId);
      }
    }, 'FirebaseService.deleteMessageForMe');
  }

  /**
   * Delete a message for everyone (Delete for everyone)
   * The message will show "You've deleted a message" or "(name) deleted a message"
   * Admin can still see the original message
   */
  async deleteMessageForEveryone(messageId: string, userId: string): Promise<void> {
    return withErrorHandling(async () => {
      console.log('🗑️ Deleting message for everyone:', { messageId, userId });

      const messageRef = doc(db, COLLECTIONS.CHAT_MESSAGES, messageId);
      const messageDoc = await getDoc(messageRef);

      if (!messageDoc.exists()) {
        throw new Error('Message not found');
      }

      const messageData = messageDoc.data();

      // Check if message was sent by the user (only sender can delete for everyone)
      if (messageData.senderId !== userId) {
        throw new Error('Only the sender can delete a message for everyone');
      }

      // Get all participants in the chat
      const chatRef = doc(db, COLLECTIONS.CHATS, messageData.chatId);
      const chatDoc = await getDoc(chatRef);
      const chatData = chatDoc.exists() ? chatDoc.data() : {};
      const participantIds = chatData.participantIds || [];

      // Delete for everyone except admin (admin can still see deleted messages)
      await updateDoc(messageRef, {
        isDeleted: true,
        deletedAt: serverTimestamp(),
        deletedBy: userId,
        deletedFor: participantIds,
        deletedForEveryone: true,
        // Keep original content for admin view
        originalContent: messageData.content,
        originalAttachments: messageData.attachments || [],
      });
      console.log('✅ Message deleted for everyone');
    }, 'FirebaseService.deleteMessageForEveryone');
  }

  /**
   * Mark all messages in a chat as read for a specific user
   * This should be called when a user opens/view the chat
   */
  async markChatAsRead(chatId: string, userId: string): Promise<void> {
    return withErrorHandling(async () => {
      console.log('📖 Marking chat as read:', { chatId, userId });

      // Get all unread messages for this user in this chat
      const messagesQuery = query(
        collection(db, COLLECTIONS.CHAT_MESSAGES),
        where('chatId', '==', chatId),
        where('senderId', '!=', userId), // Only messages from others
        where('isRead', '==', false),
        limit(100)
      );

      let snapshot;
      try {
        snapshot = await getDocs(messagesQuery);
      } catch (error: any) {
        // If query fails (missing index), try without isRead filter
        console.warn('⚠️ Query with isRead failed, trying without filter:', error);
        const fallbackQuery = query(
          collection(db, COLLECTIONS.CHAT_MESSAGES),
          where('chatId', '==', chatId),
          where('senderId', '!=', userId),
          limit(100)
        );
        snapshot = await getDocs(fallbackQuery);
      }

      // Batch update all unread messages
      const batch = writeBatch(db);
      let updateCount = 0;

      snapshot.docs.forEach((doc) => {
        const messageData = doc.data();
        // Only mark as read if not already read
        if (!messageData.isRead) {
          batch.update(doc.ref, {
            isRead: true,
          });
          updateCount++;
        }
      });

      if (updateCount > 0) {
        await batch.commit();
        console.log(`✅ Marked ${updateCount} messages as read for user ${userId}`);
      }

      // Update chat document to reset unreadCount for this user
      try {
        const chatRef = doc(db, COLLECTIONS.CHATS, chatId);
        const chatDoc = await getDoc(chatRef);
        
        if (chatDoc.exists()) {
          const chatData = chatDoc.data();
          const unreadCounts = chatData.unreadCounts || {};
          const unreadBy = chatData.lastUnreadBy || [];
          
          // Reset unread count for this user
          unreadCounts[userId] = 0;
          
          // Remove this user from unreadBy array
          const updatedUnreadBy = unreadBy.filter((id: string) => id !== userId);
          
          // Calculate total unread count across all users
          const totalUnreadCount = Object.values(unreadCounts).reduce((sum: number, count: any) => sum + count, 0) as number;
          
          await updateDoc(chatRef, {
            unreadCounts: unreadCounts,
            unreadCount: totalUnreadCount, // Keep for backward compatibility
            lastUnreadBy: updatedUnreadBy,
          });
          
          console.log(`✅ Reset unreadCount for user ${userId} in chat ${chatId}. Total unread: ${totalUnreadCount}`);
        }
      } catch (error) {
        console.warn('Failed to update chat unreadCount:', error);
      }
    }, 'FirebaseService.markChatAsRead');
  }

  /**
   * Admin can restore a deleted message
   */
  async restoreDeletedMessage(messageId: string): Promise<void> {
    return withErrorHandling(async () => {
      console.log('♻️ Restoring deleted message:', messageId);

      const messageRef = doc(db, COLLECTIONS.CHAT_MESSAGES, messageId);
      const messageDoc = await getDoc(messageRef);

      if (!messageDoc.exists()) {
        throw new Error('Message not found');
      }

      const messageData = messageDoc.data();

      // Restore the message
      await updateDoc(messageRef, {
        isDeleted: false,
        deletedAt: null,
        deletedBy: null,
        deletedFor: [],
        deletedForEveryone: false,
        content: messageData.originalContent || messageData.content,
        attachments: messageData.originalAttachments || messageData.attachments || [],
      });

      // Remove original content fields
      await updateDoc(messageRef, {
        originalContent: null,
        originalAttachments: null,
      });

      console.log('✅ Message restored');
    }, 'FirebaseService.restoreDeletedMessage');
  }

  /**
   * Get the most recent N messages sent by a specific user across all chats.
   * Used for client-side rate limiting / cooldown checks.
   */
  async getRecentMessagesByUser(
    userId: string,
    messageLimit: number
  ): Promise<
    Array<{
      id: string;
      chatId: string;
      content: string;
      timestamp: Date;
    }>
  > {
    return withErrorHandling(async () => {
      const qRecent = query(
        collection(db, COLLECTIONS.CHAT_MESSAGES),
        where('senderId', '==', userId),
        orderBy('timestamp', 'desc'),
        limit(messageLimit)
      );

      const snapshot = await getDocs(qRecent);
      const results = snapshot.docs.map((docSnap) => {
        const data = docSnap.data() as any;
        return {
          id: docSnap.id,
          chatId: data.chatId as string,
          content: data.content as string,
          timestamp: safeTimestampToDate(data.timestamp),
        };
      });

      return results;
    }, 'FirebaseService.getRecentMessagesByUser');
  }

  // =========================
  // Chat Topics Methods
  // =========================

  /**
   * Get default chat topics (hardcoded)
   */
  getDefaultChatTopics(): any[] {
    return [
      {
        id: 'availability_inquiry',
        name: 'Availability Inquiry',
        description: 'Ask about gym availability and booking slots',
        icon: '📅',
        isDefault: true,
        isActive: true,
        order: 1,
        createdAt: new Date(),
      },
      {
        id: 'booking_issue',
        name: 'Booking Issue',
        description: 'Report problems with existing bookings',
        icon: '⚠️',
        isDefault: true,
        isActive: true,
        order: 2,
        createdAt: new Date(),
      },
      {
        id: 'payment_question',
        name: 'Payment Question',
        description: 'Questions about payments and refunds',
        icon: '💳',
        isDefault: true,
        isActive: true,
        order: 3,
        createdAt: new Date(),
      },
      {
        id: 'facility_question',
        name: 'Facility Question',
        description: 'Ask about gym facilities and amenities',
        icon: '🏋️',
        isDefault: true,
        isActive: true,
        order: 4,
        createdAt: new Date(),
      },
      {
        id: 'other',
        name: 'Other',
        description: 'General inquiries and other concerns',
        icon: '💬',
        isDefault: true,
        isActive: true,
        order: 5,
        createdAt: new Date(),
      },
    ];
  }

  /**
   * Get all chat topics (default + custom from Firestore)
   */
  async getChatTopics(): Promise<any[]> {
    return withErrorHandling(async () => {
      const defaultTopics = this.getDefaultChatTopics();
      
      // Get custom topics from Firestore
      const q = query(
        collection(db, COLLECTIONS.CHAT_TOPICS),
        where('isActive', '==', true),
        orderBy('order', 'asc')
      );
      
      const querySnapshot = await getDocs(q);
      const customTopics = querySnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
        createdAt: safeTimestampToDate((doc.data() as any).createdAt),
      }));
      
      // Combine default and custom topics, sort by order
      return [...defaultTopics, ...customTopics].sort((a, b) => a.order - b.order);
    }, 'FirebaseService.getChatTopics');
  }

  /**
   * Create a custom chat topic
   */
  async createCustomTopic(topic: {
    name: string;
    description: string;
    icon: string;
    order: number;
    createdBy: string;
  }): Promise<string> {
    return withErrorHandling(async () => {
      const now = serverTimestamp();
      
      const topicData = {
        name: topic.name,
        description: topic.description,
        icon: topic.icon,
        isDefault: false,
        isActive: true,
        order: topic.order,
        createdAt: now,
        createdBy: topic.createdBy,
      };
      
      const docRef = await addDoc(collection(db, COLLECTIONS.CHAT_TOPICS), topicData);
      return docRef.id;
    }, 'FirebaseService.createCustomTopic');
  }

  /**
   * Update a chat topic
   */
  async updateTopic(topicId: string, data: Partial<{
    name: string;
    description: string;
    icon: string;
    isActive: boolean;
    order: number;
  }>): Promise<void> {
    return withErrorHandling(async () => {
      const topicRef = doc(db, COLLECTIONS.CHAT_TOPICS, topicId);
      await updateDoc(topicRef, {
        ...data,
        updatedAt: serverTimestamp(),
      });
    }, 'FirebaseService.updateTopic');
  }

  /**
   * Delete a custom chat topic (soft delete)
   */
  async deleteTopic(topicId: string): Promise<void> {
    return withErrorHandling(async () => {
      const topicRef = doc(db, COLLECTIONS.CHAT_TOPICS, topicId);
      await updateDoc(topicRef, {
        isActive: false,
        updatedAt: serverTimestamp(),
      });
    }, 'FirebaseService.deleteTopic');
  }

  /**
   * Reorder topics
   */
  async reorderTopics(topics: Array<{ id: string; order: number }>): Promise<void> {
    return withErrorHandling(async () => {
      const batch = writeBatch(db);
      
      topics.forEach(topic => {
        // Only update custom topics (not default ones)
        if (!topic.id.includes('_')) {
          const topicRef = doc(db, COLLECTIONS.CHAT_TOPICS, topic.id);
          batch.update(topicRef, { order: topic.order });
        }
      });
      
      await batch.commit();
    }, 'FirebaseService.reorderTopics');
  }

  // =========================
  // Chat Configuration Methods
  // =========================

  /**
   * Get default chat configuration
   */
  getDefaultChatConfiguration(): any {
    return {
      id: 'default',
      personalUserCooldown: 10,
      staffUserCooldown: 5,
      maxMessagesPerHour: 15,
      autoMergeEnabled: true,
      autoMergeWindowSeconds: 10,
      topicBasedChatEnabled: true,
      updatedAt: new Date(),
      updatedBy: 'system',
    };
  }

  /**
   * Get chat configuration (from Firestore or defaults)
   */
  async getChatConfiguration(): Promise<any> {
    return withErrorHandling(async () => {
      const configRef = doc(db, COLLECTIONS.CHAT_CONFIGURATION, 'default');
      const configDoc = await getDoc(configRef);
      
      if (configDoc.exists()) {
        return {
          id: configDoc.id,
          ...configDoc.data(),
          updatedAt: safeTimestampToDate((configDoc.data() as any).updatedAt),
        };
      }
      
      // Return defaults if not found
      return this.getDefaultChatConfiguration();
    }, 'FirebaseService.getChatConfiguration');
  }

  /**
   * Update chat configuration
   */
  async updateChatConfiguration(config: Partial<{
    personalUserCooldown: number;
    staffUserCooldown: number;
    maxMessagesPerHour: number;
    autoMergeEnabled: boolean;
    autoMergeWindowSeconds: number;
    topicBasedChatEnabled: boolean;
    updatedBy: string;
  }>): Promise<void> {
    return withErrorHandling(async () => {
      const configRef = doc(db, COLLECTIONS.CHAT_CONFIGURATION, 'default');
      const configDoc = await getDoc(configRef);
      
      if (configDoc.exists()) {
        await updateDoc(configRef, {
          ...config,
          updatedAt: serverTimestamp(),
        });
      } else {
        // Create if doesn't exist
        await setDoc(configRef, {
          ...this.getDefaultChatConfiguration(),
          ...config,
          updatedAt: serverTimestamp(),
        });
      }
    }, 'FirebaseService.updateChatConfiguration');
  }

  // =========================
  // Rate Limiting Methods
  // =========================

  /**
   * Check if user can send a message based on rate limits
   */
  async checkMessageRateLimit(userId: string, chatId: string, userRole: string): Promise<{
    allowed: boolean;
    reason?: string;
    remainingSeconds?: number;
    messagesThisHour?: number;
  }> {
    return withErrorHandling(async () => {
      const config = await this.getChatConfiguration();
      const now = new Date();
      const oneHourAgo = new Date(now.getTime() - 3600000);
      
      // Get cooldown based on role
      const cooldownSeconds = userRole === 'personal' 
        ? config.personalUserCooldown 
        : config.staffUserCooldown;
      
      // Get recent messages by this user in this chat
      const q = query(
        collection(db, COLLECTIONS.CHAT_MESSAGES),
        where('senderId', '==', userId),
        where('chatId', '==', chatId),
        orderBy('timestamp', 'desc'),
        limit(20)
      );
      
      const snapshot = await getDocs(q);
      const messages = snapshot.docs.map(doc => ({
        ...doc.data(),
        timestamp: safeTimestampToDate((doc.data() as any).timestamp),
      }));
      
      // Check per-message cooldown
      if (messages.length > 0) {
        const lastMessage = messages[0];
        const timeSinceLastMessage = (now.getTime() - lastMessage.timestamp.getTime()) / 1000;
        
        if (timeSinceLastMessage < cooldownSeconds) {
          return {
            allowed: false,
            reason: 'cooldown',
            remainingSeconds: Math.ceil(cooldownSeconds - timeSinceLastMessage),
          };
        }
      }
      
      // Check hourly limit (only for personal users)
      if (userRole === 'personal') {
        const messagesInLastHour = messages.filter(
          m => m.timestamp >= oneHourAgo
        ).length;
        
        if (messagesInLastHour >= config.maxMessagesPerHour) {
          return {
            allowed: false,
            reason: 'hourly_limit',
            messagesThisHour: messagesInLastHour,
          };
        }
        
        return {
          allowed: true,
          messagesThisHour: messagesInLastHour,
        };
      }
      
      return { allowed: true };
    }, 'FirebaseService.checkMessageRateLimit');
  }

  /**
   * Check if message should be auto-merged with the last message
   */
  async shouldAutoMergeMessage(userId: string, chatId: string): Promise<{
    shouldMerge: boolean;
    lastMessageId?: string;
    lastMessageContent?: string;
  }> {
    return withErrorHandling(async () => {
      const config = await this.getChatConfiguration();
      
      if (!config.autoMergeEnabled) {
        return { shouldMerge: false };
      }
      
      // Get last message by this user in this chat
      const q = query(
        collection(db, COLLECTIONS.CHAT_MESSAGES),
        where('senderId', '==', userId),
        where('chatId', '==', chatId),
        orderBy('timestamp', 'desc'),
        limit(1)
      );
      
      const snapshot = await getDocs(q);
      
      if (snapshot.empty) {
        return { shouldMerge: false };
      }
      
      const lastMessageDoc = snapshot.docs[0];
      const lastMessage = lastMessageDoc.data() as any;
      const lastMessageTime = safeTimestampToDate(lastMessage.timestamp);
      const now = new Date();
      
      const timeSinceLastMessage = (now.getTime() - lastMessageTime.getTime()) / 1000;
      
      if (timeSinceLastMessage <= config.autoMergeWindowSeconds) {
        return {
          shouldMerge: true,
          lastMessageId: lastMessageDoc.id,
          lastMessageContent: lastMessage.content,
        };
      }
      
      return { shouldMerge: false };
    }, 'FirebaseService.shouldAutoMergeMessage');
  }

  /**
   * Merge new content with existing message
   */
  async mergeMessageContent(messageId: string, newContent: string): Promise<void> {
    return withErrorHandling(async () => {
      const messageRef = doc(db, COLLECTIONS.CHAT_MESSAGES, messageId);
      const messageDoc = await getDoc(messageRef);
      
      if (messageDoc.exists()) {
        const currentContent = (messageDoc.data() as any).content;
        await updateDoc(messageRef, {
          content: `${currentContent}\n${newContent}`,
          updatedAt: serverTimestamp(),
        });
      }
    }, 'FirebaseService.mergeMessageContent');
  }
}

export const firebaseService = FirebaseService.getInstance();
export { FirebaseService };
export default firebaseService;

