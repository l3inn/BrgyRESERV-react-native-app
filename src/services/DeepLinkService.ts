import { Linking, AppState } from 'react-native';
import { firebaseService } from './FirebaseService';
import { xenditService } from './XenditService';
import AsyncStorage from '@react-native-async-storage/async-storage';

export interface DeepLinkData {
  path: string;
  bookingId?: string;
  params?: Record<string, string>;
}

class DeepLinkService {
  private static instance: DeepLinkService;
  private navigationRef: any = null;
  private appStateSubscription: any = null;
  private pendingPaymentSuccess: string | null = null;
  private isCheckingPayments: boolean = false;

  constructor() {
    console.log('🔗 DeepLinkService initialized');
  }

  static getInstance(): DeepLinkService {
    if (!DeepLinkService.instance) {
      DeepLinkService.instance = new DeepLinkService();
    }
    return DeepLinkService.instance;
  }

  /**
   * Set navigation reference for deep link handling
   */
  setNavigationRef(ref: any) {
    this.navigationRef = ref;
    console.log('🔗 Navigation ref set for deep links');
  }

  /**
   * Parse deep link URL
   */
  parseDeepLink(url: string): DeepLinkData | null {
    try {
      console.log('🔗 Parsing deep link:', url);
      console.log('🔗 URL type:', typeof url);
      console.log('🔗 URL length:', url?.length);
      console.log('🔗 URL starts with brgyresrv://', url?.startsWith('brgyresrv://'));
      
      if (!url || typeof url !== 'string') {
        console.log('❌ Invalid URL provided:', url);
        return null;
      }
      
      if (url.startsWith('brgyresrv://')) {
        const urlWithoutScheme = url.replace('brgyresrv://', '');
        console.log('🔗 URL without scheme:', urlWithoutScheme);
        
        const [path, queryString] = urlWithoutScheme.split('?');
        console.log('🔗 Path:', path);
        console.log('🔗 Query string:', queryString);
        
        const params: Record<string, string> = {};
        if (queryString) {
          const paramPairs = queryString.split('&');
          console.log('🔗 Parameter pairs:', paramPairs);
          
          for (const param of paramPairs) {
            const [key, value] = param.split('=');
            console.log('🔗 Processing param:', { key, value });
            if (key && value) {
              params[key] = decodeURIComponent(value);
            }
          }
        }
        
        const result: DeepLinkData = {
          path,
          params
        };
        
        if (params.booking_id) {
          result.bookingId = params.booking_id;
        }
        
        console.log('🔗 Parsed deep link result:', result);
        console.log('🔗 Booking ID extracted:', result.bookingId);
        return result;
      }
      
      console.log('❌ URL does not start with brgyresrv://');
      return null;
    } catch (error) {
      console.error('❌ Error parsing deep link:', error);
      console.error('❌ Error stack:', (error as Error).stack);
      return null;
    }
  }

  /**
   * Handle deep link navigation
   */
  async handleDeepLink(url: string): Promise<boolean> {
    try {
      console.log('🔗 ===== DEEP LINK HANDLER START =====');
      console.log('🔗 Handling deep link:', url);
      console.log('🔗 Current navigation ref:', !!this.navigationRef);
      
      const deepLinkData = this.parseDeepLink(url);
      if (!deepLinkData) {
        console.log('⚠️ No deep link data parsed - stopping');
        return false;
      }

      const { path, bookingId, params } = deepLinkData;
      console.log('🔗 Extracted data:', { path, bookingId, params });
      
      // If navigation ref is not ready, wait for it
      if (!this.navigationRef) {
        console.log('⚠️ Navigation ref not ready, waiting...');
        await this.waitForNavigationRef();
      }

      if (!this.navigationRef) {
        console.log('❌ Navigation ref still not available after waiting - stopping');
        return false;
      }
      
      console.log('🔗 Navigation ref is ready, proceeding with navigation');
      
      switch (path) {
        case 'payment-success':
          if (bookingId) {
            console.log('✅ Payment success deep link for booking:', bookingId);
            await this.handlePaymentSuccess(bookingId, params || {});
            return true;
          } else {
            console.log('❌ No booking ID found for payment success');
          }
          break;
          
        case 'payment-failed':
          if (bookingId) {
            console.log('❌ Payment failed deep link for booking:', bookingId);
            await this.handlePaymentFailed(bookingId, params || {});
            return true;
          } else {
            console.log('❌ No booking ID found for payment failure');
          }
          break;
          
        default:
          console.log('⚠️ Unknown deep link path:', path);
          return false;
      }
      
      console.log('🔗 ===== DEEP LINK HANDLER END (NO MATCH) =====');
      return false;
    } catch (error) {
      console.error('❌ Error handling deep link:', error);
      console.error('❌ Error stack:', (error as Error).stack);
      return false;
    }
  }

  /**
   * Wait for navigation reference to become available
   */
  private async waitForNavigationRef(): Promise<void> {
    return new Promise((resolve) => {
      const checkNavigationRef = () => {
        if (this.navigationRef) {
          console.log('✅ Navigation ref is now available');
          resolve();
        } else {
          console.log('⏳ Still waiting for navigation ref...');
          setTimeout(checkNavigationRef, 500);
        }
      };
      checkNavigationRef();
    });
  }

  /**
   * Handle payment success deep link
   */
  private async handlePaymentSuccess(bookingId: string, params: Record<string, string>) {
    try {
      console.log('✅ Processing payment success for booking:', bookingId);
      
      // Get booking details
      const booking = await firebaseService.getBooking(bookingId);
      if (!booking) {
        console.error('❌ Booking not found:', bookingId);
        // Still try to navigate with minimal data
        this.navigationRef?.navigate('PaymentSuccess', {
          bookingId: bookingId,
          paymentAmount: 0,
          paymentMethod: 'Online Payment',
          gymName: 'Gymnasium',
          bookingDate: '',
          bookingTime: ''
        });
        return;
      }

      // Get gym details
      const gym = await firebaseService.getGym(booking.gymId);
      if (!gym) {
        console.error('❌ Gym not found for booking:', bookingId);
        // Still try to navigate with booking data
        this.navigationRef?.navigate('PaymentSuccess', {
          bookingId: bookingId,
          paymentAmount: booking.amount || 0,
          paymentMethod: booking.payment?.method || 'Online Payment',
          gymName: 'Gymnasium',
          bookingDate: booking.date || booking.startDateTime?.split('T')[0] || '',
          bookingTime: booking.startTime && booking.endTime 
            ? `${booking.startTime} - ${booking.endTime}`
            : booking.startDateTime && booking.endDateTime
            ? `${new Date(booking.startDateTime).toLocaleTimeString()} - ${new Date(booking.endDateTime).toLocaleTimeString()}`
            : ''
        });
        return;
      }

      // Navigate to PaymentSuccessScreen
      this.navigationRef?.navigate('PaymentSuccess', {
        bookingId: bookingId,
        paymentAmount: booking.amount || 0,
        paymentMethod: booking.payment?.method || 'Online Payment',
        gymName: gym.name || 'Gymnasium',
        bookingDate: booking.date || booking.startDateTime?.split('T')[0] || '',
        bookingTime: booking.startTime && booking.endTime 
          ? `${booking.startTime} - ${booking.endTime}`
          : booking.startDateTime && booking.endDateTime
          ? `${new Date(booking.startDateTime).toLocaleTimeString()} - ${new Date(booking.endDateTime).toLocaleTimeString()}`
          : ''
      });
      
      console.log('✅ Successfully navigated to PaymentSuccessScreen');
    } catch (error) {
      console.error('❌ Error handling payment success:', error);
      // Fallback navigation with minimal data
      try {
        this.navigationRef?.navigate('PaymentSuccess', {
          bookingId: bookingId,
          paymentAmount: 0,
          paymentMethod: 'Online Payment',
          gymName: 'Gymnasium',
          bookingDate: '',
          bookingTime: ''
        });
        console.log('✅ Fallback navigation successful');
      } catch (fallbackError) {
        console.error('❌ Fallback navigation also failed:', fallbackError);
      }
    }
  }

  /**
   * Handle payment failed deep link
   */
  private async handlePaymentFailed(bookingId: string, params: Record<string, string>) {
    try {
      console.log('❌ Processing payment failure for booking:', bookingId);
      
      // Navigate back to booking form or show error
      this.navigationRef?.navigate('BookingForm', {
        bookingId: bookingId,
        paymentFailed: true
      });
      
      console.log('❌ Navigated back to booking form due to payment failure');
    } catch (error) {
      console.error('❌ Error handling payment failure:', error);
    }
  }

  /**
   * Initialize deep link listeners
   */
  initialize() {
    console.log('🔗 ===== INITIALIZING DEEP LINK SERVICE =====');
    
    // Handle deep link when app is already running
    const handleInitialURL = async () => {
      try {
        console.log('🔗 Checking for initial URL...');
        const initialUrl = await Linking.getInitialURL();
        console.log('🔗 Initial URL result:', initialUrl);
        
        if (initialUrl) {
          console.log('🔗 Initial URL detected:', initialUrl);
          console.log('🔗 Scheduling initial URL handling in 5 seconds...');
          // Increased delay to ensure navigation is ready
          setTimeout(() => {
            console.log('🔗 Processing initial URL now...');
            this.handleDeepLink(initialUrl);
          }, 5000);
        } else {
          console.log('🔗 No initial URL found');
        }
      } catch (error) {
        console.error('❌ Error getting initial URL:', error);
        console.error('❌ Error stack:', (error as Error).stack);
      }
    };

    // Handle deep link when app is opened from background
    const handleURL = (event: { url: string }) => {
      console.log('🔗 ===== URL EVENT RECEIVED =====');
      console.log('🔗 URL event received:', event.url);
      console.log('🔗 Event type:', typeof event.url);
      console.log('🔗 Event timestamp:', new Date().toISOString());
      console.log('🔗 Scheduling URL handling in 2 seconds...');
      
      // Increased delay to ensure app state is ready
      setTimeout(() => {
        console.log('🔗 Processing URL event now...');
        this.handleDeepLink(event.url);
      }, 2000);
    };

    // Set up listeners
    console.log('🔗 Setting up URL event listener...');
    const subscription = Linking.addEventListener('url', handleURL);
    console.log('🔗 URL event listener set up successfully');
    
    // Check for initial URL
    handleInitialURL();

    // Also set up a periodic check for navigation readiness
    const checkNavigationReady = setInterval(() => {
      if (this.navigationRef) {
        console.log('🔗 Navigation ref is now available');
        clearInterval(checkNavigationReady);
      } else {
        console.log('🔗 Still waiting for navigation ref...');
      }
    }, 1000);

    // Set up app state listener for fallback mechanism
    console.log('🔗 Setting up app state listener...');
    this.appStateSubscription = AppState.addEventListener('change', this.handleAppStateChange);
    console.log('🔗 App state listener set up successfully');

    // Check for pending payment success on initialization
    setTimeout(() => {
      this.checkPendingPaymentSuccess();
    }, 2000);

    return () => {
      console.log('🔗 Cleaning up deep link listeners...');
      subscription?.remove();
      clearInterval(checkNavigationReady);
      this.appStateSubscription?.remove();
    };
  }

  /**
   * Test deep link functionality (for debugging)
   */
  testDeepLink(bookingId: string = 'test-booking-123') {
    console.log('🧪 Testing deep link with booking ID:', bookingId);
    const testUrl = `brgyresrv://payment-success?booking_id=${bookingId}`;
    this.handleDeepLink(testUrl);
  }

  /**
   * Get current service state (for debugging)
   */
  getServiceState() {
    return {
      hasNavigationRef: !!this.navigationRef,
      navigationRefType: typeof this.navigationRef,
      serviceInitialized: true
    };
  }

  /**
   * Force navigation to PaymentSuccessScreen (for debugging)
   */
  forceNavigateToPaymentSuccess(bookingId: string = 'test-booking-123') {
    console.log('🧪 Force navigating to PaymentSuccessScreen with booking ID:', bookingId);
    
    if (!this.navigationRef) {
      console.log('❌ No navigation ref available for force navigation');
      return false;
    }

    try {
      this.navigationRef.navigate('PaymentSuccess', {
        bookingId: bookingId,
        paymentAmount: 100,
        paymentMethod: 'Test Payment',
        gymName: 'Test Gym',
        bookingDate: new Date().toISOString().split('T')[0],
        bookingTime: '10:00 - 12:00'
      });
      console.log('✅ Force navigation successful');
      return true;
    } catch (error) {
      console.error('❌ Force navigation failed:', error);
      return false;
    }
  }

  /**
   * Set pending payment success (fallback mechanism)
   */
  async setPendingPaymentSuccess(bookingId: string) {
    try {
      console.log('🔗 Setting pending payment success for booking:', bookingId);
      this.pendingPaymentSuccess = bookingId;
      await AsyncStorage.setItem('pending_payment_success', bookingId);
      console.log('✅ Pending payment success set');
    } catch (error) {
      console.error('❌ Error setting pending payment success:', error);
    }
  }

  /**
   * Check for pending payment success (fallback mechanism)
   */
  async checkPendingPaymentSuccess() {
    try {
      console.log('🔗 Checking for pending payment success...');
      const pendingBookingId = await AsyncStorage.getItem('pending_payment_success');
      
      if (pendingBookingId) {
        console.log('🔗 Found pending payment success for booking:', pendingBookingId);
        
        // Clear the pending state
        await AsyncStorage.removeItem('pending_payment_success');
        this.pendingPaymentSuccess = null;
        
        // Navigate to payment success
        if (this.navigationRef) {
          console.log('🔗 Navigating to payment success screen...');
          await this.handlePaymentSuccess(pendingBookingId, {});
          return true;
        } else {
          console.log('⚠️ Navigation ref not available, will retry later');
          // Set it back as pending
          this.pendingPaymentSuccess = pendingBookingId;
          await AsyncStorage.setItem('pending_payment_success', pendingBookingId);
        }
      } else {
        console.log('🔗 No pending payment success found');
      }
      
      return false;
    } catch (error) {
      console.error('❌ Error checking pending payment success:', error);
      return false;
    }
  }

  /**
   * Handle app state changes (fallback mechanism)
   */
  private handleAppStateChange = async (nextAppState: string) => {
    console.log('🔗 App state changed to:', nextAppState);
    
    if (nextAppState === 'active') {
      console.log('🔗 App became active, checking for pending payment success...');
      // Small delay to ensure app is fully active
      setTimeout(() => {
        this.checkPendingPaymentSuccess();
      }, 1000);
      
      // Also check for pending Xendit payments
      setTimeout(() => {
        this.checkPendingXenditPayments();
      }, 2000);
    }
  }
  
  /**
   * Check for pending Xendit payments and verify their status
   */
  private async checkPendingXenditPayments() {
    // Prevent multiple simultaneous checks
    if (this.isCheckingPayments) {
      console.log('⏳ Payment check already in progress, skipping...');
      return;
    }
    
    this.isCheckingPayments = true;
    console.log('💳 Checking for pending Xendit payments...');
    
    try {
      // Get current user's bookings to check for pending payments
      const currentUser = firebaseService.getCurrentUser();
      if (!currentUser) {
        console.log('⚠️ No current user, skipping payment check');
        return;
      }
      
      const bookings = await firebaseService.getBookingsByUserId(currentUser.uid || '');
      const pendingPayments = bookings.filter((booking: any) => 
        booking.payment?.status === 'pending' && 
        booking.payment?.method === 'xendit'
      );
      
      console.log(`💳 Found ${pendingPayments.length} pending payments to check`);
      
      if (pendingPayments.length === 0) {
        console.log('💳 No pending payments found');
        return;
      }
      
      // Check payment status for each pending payment
      for (const booking of pendingPayments) {
        if (booking.payment?.xenditPaymentId) {
          try {
            console.log(`🔍 Checking payment status for booking ${booking.id}...`);
            const invoice = await xenditService.getInvoice(booking.payment.xenditPaymentId);
            
            console.log(`📋 Payment status for booking ${booking.id}:`, invoice.status);
            
            if (invoice.status === 'PAID') {
              // Update booking status to confirmed
              await firebaseService.updateBooking(booking.id, {
                payment: {
                  ...booking.payment,
                  status: 'completed'
                },
                paymentStatus: 'paid',
                status: 'confirmed',
                updatedAt: new Date()
              });
              
              console.log('✅ Payment completed successfully for booking:', booking.id);
              
              // Navigate to payment success screen if navigation is available
              if (this.navigationRef) {
                try {
                  console.log('🔄 Navigating to PaymentSuccess screen...');
                  this.navigationRef.navigate('PaymentSuccess', {
                    bookingId: booking.id,
                    paymentAmount: booking.amount || 0,
                    paymentMethod: booking.payment?.method || 'Online Payment',
                    gymName: booking.gymName || 'Gymnasium',
                    bookingDate: booking.date,
                    bookingTime: `${booking.startTime || ''} - ${booking.endTime || ''}`
                  });
                } catch (navError) {
                  console.error('❌ Error navigating to PaymentSuccess:', navError);
                }
              } else {
                console.log('⚠️ Navigation ref not available, payment will be shown on next screen');
              }
            } else if (invoice.status === 'EXPIRED') {
              // Update booking status to failed
              await firebaseService.updateBooking(booking.id, {
                payment: {
                  ...booking.payment,
                  status: 'failed'
                },
                paymentStatus: 'failed',
                status: 'cancelled',
                updatedAt: new Date()
              });
              
              console.log('❌ Payment expired for booking:', booking.id);
            } else if (invoice.status === 'PENDING') {
              console.log('⏳ Payment still pending for booking:', booking.id);
            }
          } catch (error) {
            console.error('❌ Error checking payment status for booking', booking.id, ':', error);
          }
        }
      }
    } catch (error) {
      console.error('❌ Error checking pending payments:', error);
    } finally {
      this.isCheckingPayments = false;
    }
  }
}

export const deepLinkService = DeepLinkService.getInstance();
export default DeepLinkService;
