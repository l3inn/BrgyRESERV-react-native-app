import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { User, AuthContextType } from '../types';
import { firebaseService } from '../services/FirebaseService';
import { handleAuthError } from '../utils/errorHandler';
import BookingCancellationNotificationService from '../services/BookingCancellationNotificationService';
import NotificationService from '../services/NotificationService';
import { db, COLLECTIONS } from '../config/firebase';
import { doc, getDoc } from 'firebase/firestore';

const AuthContext = createContext<AuthContextType | undefined>(undefined);

interface AuthProviderProps {
  children: ReactNode;
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [authBlocked, setAuthBlocked] = useState(false);

  useEffect(() => {
    // Set initial user from Firebase service with error handling
    const checkAuthState = async () => {
      try {
        const user = firebaseService.getCurrentUser();
        setCurrentUser(user);
        
        // Initialize notification services if user is logged in
        if (user?.id) {
          try {
            console.log('📱 Initializing NotificationService...');
            
            // Initialize main NotificationService for FCM push notifications
            const mainNotificationService = NotificationService.getInstance();
            await mainNotificationService.initialize();
            console.log('📱 NotificationService initialized');
            
            // Save FCM token to database
            console.log('💾 Saving FCM token for user:', user.id);
            await mainNotificationService.saveTokenToDatabase(user.id);
            console.log('✅ FCM token saved successfully');
            
            // Verify token was saved
            const userDocRef = doc(db, COLLECTIONS.USERS, user.id);
            const userDoc = await getDoc(userDocRef);
            const userData = userDoc.data();
            console.log('🔍 FCM Token in Firestore:', userData?.fcmToken ? 'EXISTS ✅' : 'MISSING ❌');
            if (userData?.fcmToken) {
              console.log('🎫 Token preview:', userData.fcmToken.substring(0, 50) + '...');
            }
            
            // Initialize BookingCancellationNotificationService for booking-specific notifications
            const bookingNotificationService = BookingCancellationNotificationService.getInstance();
            bookingNotificationService.initialize(user.id);
            console.log('✅ BookingCancellationNotificationService initialized');
          } catch (notifError) {
            console.error('❌ Error initializing notification services:', notifError);
          }
        }
      } catch (error) {
        console.error('Error getting current user:', error);
        setCurrentUser(null);
      } finally {
        // Add delay to prevent white screen flash
        setTimeout(() => {
          setLoading(false);
        }, 800);
      }
    };

    checkAuthState();
  }, []);

  // Cleanup notification services when component unmounts
  useEffect(() => {
    return () => {
      const bookingNotificationService = BookingCancellationNotificationService.getInstance();
      bookingNotificationService.cleanup();
      console.log('Notification services cleaned up');
    };
  }, []);

  const login = async (email: string, password: string): Promise<User> => {
    try {
      console.log('AuthContext: Starting login for:', email);
      const user = await firebaseService.login(email, password);
      console.log('AuthContext: Login successful, user:', user);
      setCurrentUser(user);
      setAuthBlocked(false);
      
      // Initialize main NotificationService for FCM push notifications
      const mainNotificationService = NotificationService.getInstance();
      await mainNotificationService.initialize();
      await mainNotificationService.saveTokenToDatabase(user.id);
      console.log('Main NotificationService initialized and token saved');
      
      // Initialize BookingCancellationNotificationService for booking-specific notifications
      const bookingNotificationService = BookingCancellationNotificationService.getInstance();
      bookingNotificationService.initialize(user.id);
      console.log('BookingCancellationNotificationService initialized');
      
      return user;
    } catch (error: any) {
      console.log('AuthContext: Login error caught:', error);
      // Don't use handleAuthError to prevent white screen - just throw the original error
      throw error;
    }
  };

  const register = async (userData: {
    email: string;
    password: string;
    firstName: string;
    lastName: string;
    phone: string;
    role: 'personal' | 'company' | 'barangay_staff';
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
  }): Promise<User> => {
    try {
      const user = await firebaseService.register(userData);
      setCurrentUser(user);
      setAuthBlocked(false);
      return user;
    } catch (error: any) {
      console.error('Registration error:', error);
      throw new Error(handleAuthError(error));
    }
  };

  const logout = async (): Promise<void> => {
    try {
      setLoading(true);
      
      // Cleanup notification services before logout
      const bookingNotificationService = BookingCancellationNotificationService.getInstance();
      bookingNotificationService.cleanup();
      console.log('Notification services cleaned up on logout');
      
      await firebaseService.logout();
      setCurrentUser(null);
    } catch (error) {
      console.error('Logout error:', error);
      throw error;
    } finally {
      setLoading(false);
    }
  };

  const resetPassword = async (email: string): Promise<void> => {
    try {
      setLoading(true);
      await firebaseService.resetPassword(email);
    } catch (error) {
      console.error('Password reset error:', error);
      throw error;
    } finally {
      setLoading(false);
    }
  };

  const updateUserProfile = async (updates: Partial<User>): Promise<void> => {
    try {
      setLoading(true);
      await firebaseService.updateUserProfile(updates);
      if (currentUser) {
        setCurrentUser({ ...currentUser, ...updates });
      }
    } catch (error) {
      console.error('Update profile error:', error);
      throw error;
    } finally {
      setLoading(false);
    }
  };

  const changePassword = async (currentPassword: string, newPassword: string): Promise<void> => {
    try {
      setLoading(true);
      await firebaseService.changePassword(currentPassword, newPassword);
    } catch (error) {
      console.error('Change password error:', error);
      throw error;
    } finally {
      setLoading(false);
    }
  };

  const deleteAccount = async (): Promise<void> => {
    try {
      setLoading(true);
      await firebaseService.deleteAccount();
      setCurrentUser(null);
    } catch (error) {
      console.error('Delete account error:', error);
      throw error;
    } finally {
      setLoading(false);
    }
  };

  const resetAuthBlock = () => {
    setAuthBlocked(false);
  };

  const value: AuthContextType = {
    currentUser,
    user: currentUser, // Alias for backward compatibility
    login,
    register,
    logout,
    resetPassword,
    updateUserProfile,
    changePassword,
    deleteAccount,
    loading,
    isAuthenticated: !!currentUser,
    authBlocked,
    resetAuthBlock
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

