// User Types
export interface User {
  id: string;
  uid?: string;
  email: string;
  name: string;
  role: 'admin' | 'personal' | 'barangay_clerk' | 'barangay_staff' | 'barangay staff' | 'company' | 'resident' | 'visitor';
  status: 'active' | 'inactive' | 'suspended';
  phone: string;
  address?: string;
  barangay?: string;
  city?: string;
  province?: string;
  firstName?: string;
  lastName?: string;
  barangayName?: string;
  barangayId?: string;
  assignedGym?: string;
  assignedGyms?: string[];
  permissions?: string[];
  // No-show policy fields
  noShowCount?: number;
  suspendedAt?: Date | string | null;
  suspensionReason?: string;
  fcmTokens?: string[];
  // Company-specific fields
  companyName?: string;
  representativeName?: string;
  companyAddress?: string;
  companyPhone?: string;
  companyEmail?: string;
  businessRegistrationNumber?: string;
  // Personal user fields
  dateOfBirth?: string;
  gender?: 'male' | 'female' | 'other';
  emergencyContact?: {
    name: string;
    phone: string;
    relationship: string;
  };
  // Common fields
  totalBookings?: number;
  lastActive?: Date | string | null;
  createdAt?: Date | string | null;
  updatedAt?: Date | string | null;
  lastLogin?: Date | string | null;
  // Verification status
  isEmailVerified?: boolean;
  isPhoneVerified?: boolean;
  // Password change requirement
  passwordChangeRequired?: boolean;
}

// Authentication Types
export interface AuthContextType {
  currentUser: User | null;
  user: User | null; // Alias for backward compatibility
  login: (email: string, password: string) => Promise<User>;
  register: (userData: {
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
  }) => Promise<User>;
  logout: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  updateUserProfile: (updates: Partial<User>) => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  deleteAccount: () => Promise<void>;
  loading: boolean;
  isAuthenticated: boolean;
  authBlocked: boolean;
  resetAuthBlock: () => void;
}

// Booking Types
export interface Booking {
  id: string;
  userId: string;
  gymId: string;
  gymName: string;
  barangay: string;
  date: string;
  startDate?: string;
  endDate?: string;
  startTime: string;
  endTime: string;
  status: 'pending' | 'confirmed' | 'cancelled' | 'completed' | 'approved' | 'rejected' | 'checked_in' | 'no_show' | 'in_session';
  amount: number;
  user?: string;
  facility?: string;
  createdAt?: Date | string;
  updatedAt?: Date | string;
  // No-show/check-in fields
  startAt?: Date | string;
  endAt?: Date | string;
  checkInAt?: Date | string;
  checkInMethod?: 'qr' | 'manual';
  noShowProcessed?: boolean;
  noShowReminderSent?: boolean;
  // MOA fields
  moa?: MOADocument;
  // Company booking fields
  isCompanyBooking?: boolean;
  companyName?: string;
  companyAddress?: string;
  authorizedSignatory?: string;
  signatoryPosition?: string;
  signatoryEmail?: string;
  signatoryPhone?: string;
  // Date range booking fields
  isDateRangeBooking?: boolean;
  dateRangeBookingGroup?: string;
  dateRangeBookingIndex?: number;
  dateRangeBookingTotal?: number;
  dateRangeBookingStartDate?: string;
  dateRangeBookingEndDate?: string;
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

// MOA (Memorandum of Agreement) Types
export interface MOADocument {
  id: string;
  bookingId: string;
  userId: string;
  gymId: string;
  status: 'pending' | 'approved' | 'rejected' | 'expired';
  documentUrl?: string; // URL to uploaded MOA document
  templateUrl?: string; // URL to MOA template
  companyName: string;
  companyAddress: string;
  authorizedSignatory: string;
  signatoryPosition: string;
  signatoryEmail: string;
  signatoryPhone: string;
  contractStartDate: string;
  contractEndDate: string;
  termsAndConditions: string;
  specialRequirements?: string;
  submittedAt: Date | string;
  reviewedAt?: Date | string;
  reviewedBy?: string;
  rejectionReason?: string;
  notes?: string;
}

// Gym Types
export interface OperatingHours {
  [key: string]: {
    isOpen: boolean;
    open?: string;
    close?: string;
    openTime?: string;
    closeTime?: string;
    notes?: string;
  };
}

// Gym Amenity Interface
export interface GymAmenity {
  id: string;
  name: string;
  description: string;
  category: string;
  price: number;
  stockCount: number;
  isAvailable: boolean;
  isRequired: boolean;
  applicableBookingTypes: ('daily' | 'weekly' | 'monthly')[];
  createdAt?: Date;
  updatedAt?: Date;
}

// Gym Image Interface
export interface GymImage {
  id: string;
  url: string;
  name: string;
  uploadedAt: Date;
  isPrimary?: boolean;
}

export interface Gym {
  id: string;
  gymId: string;
  name: string;
  barangayId: string;
  barangay: string;
  description: string;
  latitude: number;
  longitude: number;
  address: string;
  pricePerHour: number;
  courtType: string;
  status: 'available' | 'maintenance' | 'closed' | 'unavailable' | 'emergency';
  amenities: string[];
  operatingHours: OperatingHours;
  imageUrl?: string;
  imagePath?: string;
  images?: GymImage[]; // Multiple images support
  capacity?: number;
  isVisible?: boolean;
  // Night rate configuration
  nightRateEnabled?: boolean;
  nightRate?: number;
  nightStart?: string; // e.g. "18:00"
  nightEnd?: string;   // e.g. "06:00"
  // Weekly booking configuration
  weeklyBookingEnabled?: boolean;
  weeklyBookingDuration?: number; // number of weeks (default: 4)
  weeklyBookingDiscount?: number; // percentage discount for weekly bookings
  // MOA requirements
  requireMOAForWeekly?: boolean; // require MOA for weekly bookings
  requireMOAForMonthly?: boolean; // require MOA for monthly bookings
  moaTemplateUrl?: string; // URL to MOA template document
  createdAt?: Date | string;
  updatedAt?: Date | string;
  // Additional detailed fields
  hectares?: number;
  totalArea?: number; // in square meters
  parkingSpaces?: number;
  restrooms?: number;
  changingRooms?: number;
  storageRooms?: number;
  lightingType?: 'LED' | 'Fluorescent' | 'Halogen' | 'Natural' | 'Mixed';
  flooringType?: 'Concrete' | 'Wood' | 'Rubber' | 'Vinyl' | 'Tiles' | 'Grass' | 'Mixed';
  roofType?: 'Concrete' | 'Metal' | 'Tiles' | 'Thatch' | 'Mixed';
  accessibility?: boolean;
  airConditioning?: boolean;
  soundSystem?: boolean;
  wifiAvailable?: boolean;
  securityFeatures?: string[];
  emergencyExits?: number;
  fireExtinguishers?: number;
  firstAidKit?: boolean;
  contactPerson?: string;
  contactNumber?: string;
  email?: string;
  establishedYear?: number;
  lastRenovation?: number;
  specialFeatures?: string[];
  rulesAndRegulations?: string[];
  bookingRequirements?: string[];
}

// Barangay Types
export interface Barangay {
  id: string;
  name: string;
  code: string;
  description: string;
  address: string;
  contactNumber: string;
  email: string;
  captain: string;
  population?: number;
  status?: 'active' | 'inactive';
  gymnasiumCount: number;
  userCount: number;
  bookingCount: number;
  createdAt?: Date | string;
  updatedAt?: Date | string;
}

// Payment Types
export interface Payment {
  id: string;
  bookingId: string;
  userId: string;
  amount: number;
  method: 'cash' | 'gcash' | 'bank_transfer' | 'card';
  status: 'pending' | 'completed' | 'paid' | 'failed' | 'refunded';
  transactionId?: string;
  date: string;
  gymId?: string;
  gymName?: string;
  barangay?: string;
  createdAt?: Date | string;
  updatedAt?: Date | string;
}

// Blocked Date Request Types
export interface BlockedDateRequest {
  id: string;
  bookingId: string;
  userId: string;
  gymId: string;
  gymName: string;
  barangay?: string;
  barangayId?: string;
  blockedDateId: string;
  blockedDate: string;
  blockedReason: string;
  
  // Booking details
  originalDate: string;
  originalTime: string;
  originalEndTime?: string;
  amount: number;
  
  // User details
  userName: string;
  userEmail: string;
  
  // Request details
  requestType: 'refund' | 'reschedule';
  status: 'pending' | 'approved' | 'rejected';
  
  // For reschedule requests
  requestedNewDate?: string;
  requestedNewTime?: string;
  requestedNewEndTime?: string;
  
  // Admin action
  processedBy?: string;
  processedAt?: Date | string;
  adminNotes?: string;
  
  createdAt: Date | string;
  updatedAt: Date | string;
}

// Navigation Types
export interface NavigationItem {
  name: string;
  href: string;
  icon: string; // Icon name for react-native-vector-icons
}

// Reservation Types
export interface Reservation {
  id: string;
  userId: string;
  gymId: string;
  gymName: string;
  barangay: string;
  barangayId: string;
  date: string;
  timeSlot: string;
  startTime: string;
  endTime: string;
  status: 'reserved_pending_payment' | 'reserved_partial_paid' | 'confirmed' | 'expired' | 'cancelled';
  totalCost: number;
  reservationFee: number;
  paidAmount: number;
  remainingAmount: number;
  paymentOption: 'later' | 'now';
  duration: number; // in hours
  purpose?: string;
  notes?: string;
  // User information
  userName?: string;
  userEmail?: string;
  userPhone?: string;
  userAddress?: string;
  // Timestamps
  createdAt: Date | string;
  updatedAt: Date | string;
  expiresAt: Date | string; // 24 hours from creation
  confirmedAt?: Date | string;
  // Payment information
  payment?: {
    reservationFeePaid?: boolean;
    reservationFeeAmount?: number;
    reservationFeeMethod?: string;
    reservationFeeTransactionId?: string;
    fullPaymentPaid?: boolean;
    fullPaymentAmount?: number;
    fullPaymentMethod?: string;
    fullPaymentTransactionId?: string;
  };
  // Cancellation
  cancellationReason?: string;
  cancelledAt?: Date | string;
  cancelledBy?: string; // userId who cancelled
}

// Status Types
export type BookingStatus = 'pending' | 'confirmed' | 'cancelled' | 'completed';
export type PaymentStatus = 'pending' | 'paid' | 'failed' | 'refunded';
export type ReservationStatus = 'reserved_pending_payment' | 'reserved_partial_paid' | 'confirmed' | 'expired' | 'cancelled';
export type UserRole = 'admin' | 'barangay_staff' | 'barangay_clerk' | 'barangay staff' | 'resident';
export type GymStatus = 'available' | 'maintenance' | 'closed' | 'unavailable';

// Chat Types
export interface ChatMessage {
  id: string;
  chatId: string;
  senderId: string;
  senderName: string;
  senderRole: 'personal' | 'barangay_staff' | 'barangay_clerk' | 'admin';
  content: string;
  messageType: 'text' | 'image' | 'file' | 'system';
  timestamp: Date | string;
  isRead: boolean;
  attachments?: ChatAttachment[];
  replyTo?: string;
  // Delete-related fields
  isDeleted?: boolean;
  deletedAt?: Date | string;
  deletedBy?: string;
  deletedFor?: string[]; // Array of user IDs who shouldn't see this message
  deletedForEveryone?: boolean; // If true, deleted for everyone; if false, only for sender
}

export interface ChatAttachment {
  id: string;
  fileName: string;
  fileUrl: string;
  fileType: string;
  fileSize: number;
}

export interface Chat {
  id: string;
  participants: ChatParticipant[];
  lastMessage?: ChatMessage;
  lastMessageAt: Date | string;
  isActive: boolean;
  createdAt: Date | string;
  updatedAt: Date | string;
  unreadCount: number;
  chatType: 'support' | 'general' | 'booking';
  subject?: string;
  priority: 'low' | 'medium' | 'high';
  topicId?: string;
  topicName?: string;
}

export interface ChatParticipant {
  userId: string;
  userName: string;
  userEmail: string;
  userRole: 'personal' | 'barangay_staff' | 'barangay_clerk' | 'admin';
  isOnline: boolean;
  lastSeen?: Date | string;
  avatar?: string;
}

// Chat Topic
export interface ChatTopic {
  id: string;
  name: string;
  description: string;
  icon: string;
  isDefault: boolean;
  isActive: boolean;
  order: number;
  createdAt: Date | string;
  createdBy?: string;
}

// Chat Configuration
export interface ChatConfiguration {
  id: string;
  personalUserCooldown: number;
  staffUserCooldown: number;
  maxMessagesPerHour: number;
  autoMergeEnabled: boolean;
  autoMergeWindowSeconds: number;
  topicBasedChatEnabled: boolean;
  updatedAt: Date | string;
  updatedBy: string;
}

// Message Rate Limit Tracker
export interface UserMessageRateLimit {
  userId: string;
  chatId: string;
  messageTimestamps: (Date | string)[];
  lastMessageAt: Date | string;
  hourlyMessageCount: number;
}

// Notification Types
export interface Notification {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: 'booking' | 'payment' | 'system' | 'warning' | 'info';
  priority: 'low' | 'medium' | 'high' | 'urgent';
  isRead: boolean;
  isVisible: boolean;
  createdAt: Date | string;
  updatedAt?: Date | string;
  actionUrl?: string;
  actionText?: string;
  data?: any;
}

// Theme Types
export type Theme = 'light' | 'dark';

// App Context Types
export interface AppContextType {
  currentUser: User | null;
  setCurrentUser: (user: User | null) => void;
  darkMode: boolean;
  isDarkMode: boolean; // Alias for backward compatibility
  toggleDarkMode: () => void;
  setDarkMode: (darkMode: boolean) => void;
  loading: boolean;
  setLoading: (loading: boolean) => void;
}

// System Booking Configuration Types
export interface SystemBookingConfiguration {
  id: string;
  
  // Advance Booking Settings
  advanceBooking: {
    enabled: boolean;
    maxAdvanceMonths: number; // Max months to book in advance
    minAdvanceHours: number; // Minimum hours before booking starts
    allowSameDayBooking: boolean;
  };
  
  // Booking Duration Settings
  bookingDuration: {
    minDurationHours: number;
    maxDurationHours: number;
    bufferTimeMins: number; // Buffer between bookings
  };
  
  // Concurrent Booking Settings
  concurrentBookings: {
    enabled: boolean;
    maxConcurrentBookings: number; // Per user
    maxPendingBookings: number;
  };
  
  // Cancellation Policy (Time-based tiers)
  cancellationPolicy: {
    enabled: boolean;
    allowCancellation: boolean;
    fees: {
      moreThan24Hours: number; // Percentage
      between12And24Hours: number; // Percentage
      between6And12Hours: number; // Percentage
      lessThan6Hours: number; // Percentage
    };
  };
  
  // Refund Policy
  refundPolicy: {
    enabled: boolean;
    processingDays: number;
    refundMethod: 'full' | 'partial' | 'none';
    autoRefund: boolean;
  };
  
  // Reschedule Policy
  reschedulePolicy: {
    enabled: boolean;
    allowReschedule: boolean;
    maxReschedules: number; // Per booking
    minHoursBeforeReschedule: number;
    rescheduleFee: number; // Fixed amount or 0
  };
  
  // No-Show Policy
  noShowPolicy: {
    enabled: boolean;
    penaltyType: 'percentage' | 'fixed' | 'none';
    penaltyAmount: number;
    markAsNoShowAfterMins: number;
    blockFutureBookings: boolean;
    blockDurationDays: number;
  };
  
  // Payment Settings
  paymentSettings: {
    requireImmediatePayment: boolean;
    allowDownPayment: boolean;
    downPaymentPercentage: number;
    paymentDueHours: number;
    enabledPaymentMethods: string[];
    defaultPaymentType: 'down_payment' | 'full_payment';
    allowUserPaymentTypeChoice: boolean;
  };
  
  createdAt?: Date;
  updatedAt?: Date;
  updatedBy?: string;
}

