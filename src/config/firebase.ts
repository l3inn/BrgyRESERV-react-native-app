import { initializeApp, FirebaseOptions } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { getAuth } from 'firebase/auth';
import { getStorage } from 'firebase/storage';

// Firebase configuration
const firebaseDevConfig: FirebaseOptions = {
  apiKey: "AIzaSyASphcXnftnW7MezGmKsMChGFQdTWjWTy4",
  authDomain: "barangay-booking-system.firebaseapp.com",
  databaseURL: "https://barangay-booking-system-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "barangay-booking-system",
  storageBucket: "barangay-booking-system.firebasestorage.app",
  messagingSenderId: "812082105559",
  appId: "1:812082105559:web:ddaf863eaa99d26ba57492",
  measurementId: "G-3VB5YJV8DN"
};

// Initialize Firebase
const app = initializeApp(firebaseDevConfig);

// Initialize Firebase services
export const db = getFirestore(app);
export const auth = getAuth(app);
export const storage = getStorage(app);

// Collection names
export const COLLECTIONS = {
  USERS: 'users',
  GYMS: 'gyms',
  BOOKINGS: 'bookings',
  PAYMENTS: 'payments',
  BARANGAYS: 'barangays',
  AUDIT_LOGS: 'auditLogs',
  VOUCHERS: 'vouchers',
  // Chat collections
  CHATS: 'chats',
  // NOTE: Firestore collection is named `chat_messages` (matches console screenshot)
  CHAT_MESSAGES: 'chat_messages',
  CHAT_TOPICS: 'chat_topics',
  CHAT_CONFIGURATION: 'chat_configuration',
  NOTIFICATIONS: 'notifications',
  FAVORITES: 'favorites',
  AMENITIES: 'amenities',
  OPERATING_HOURS: 'operatingHours',
  GYM_CONFIGURATION: 'gymConfiguration',
  CHARGES: 'charges',
  BLOCKED_DATES: 'blockedDates',
  RESERVATIONS: 'reservations',
  SETTINGS: 'settings'
};

export default app;

