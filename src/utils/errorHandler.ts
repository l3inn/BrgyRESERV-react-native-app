// Error handling utilities for the React Native app

export interface AppError {
  code: string;
  message: string;
  details?: any;
  timestamp: Date;
}

export class ErrorHandler {
  private static instance: ErrorHandler;

  static getInstance(): ErrorHandler {
    if (!ErrorHandler.instance) {
      ErrorHandler.instance = new ErrorHandler();
    }
    return ErrorHandler.instance;
  }

  // Firebase Auth error codes mapping
  private authErrorMessages: { [key: string]: string } = {
    'auth/user-not-found': 'Email and password are incorrect',
    'auth/wrong-password': 'Email and password are incorrect',
    'auth/invalid-email': 'Please enter a valid email address',
    'auth/user-disabled': 'This account has been disabled. Please contact support',
    'auth/too-many-requests': 'Too many failed attempts. Please try again later',
    'auth/email-already-in-use': 'An account with this email already exists',
    'auth/weak-password': 'Password should be at least 6 characters',
    'auth/operation-not-allowed': 'Email/password accounts are not enabled',
    'auth/invalid-credential': 'Email and password are incorrect',
    'auth/account-exists-with-different-credential': 'An account already exists with the same email address but different sign-in credentials',
    'auth/requires-recent-login': 'This operation requires recent authentication. Please log in again',
    'auth/network-request-failed': 'Network error. Please check your internet connection',
    'auth/timeout': 'Request timed out. Please try again',
  };

  // Firestore error codes mapping
  private firestoreErrorMessages: { [key: string]: string } = {
    'permission-denied': 'You do not have permission to perform this action',
    'not-found': 'The requested resource was not found',
    'already-exists': 'A resource with this identifier already exists',
    'failed-precondition': 'The operation failed due to a precondition',
    'aborted': 'The operation was aborted',
    'out-of-range': 'The operation was attempted past the valid range',
    'unimplemented': 'The operation is not implemented or not supported',
    'internal': 'Internal server error. Please try again later',
    'unavailable': 'The service is currently unavailable',
    'data-loss': 'Unrecoverable data loss or corruption',
    'unauthenticated': 'You must be logged in to perform this action',
  };

  // Network error messages
  private networkErrorMessages: { [key: string]: string } = {
    'NETWORK_ERROR': 'Network error. Please check your internet connection',
    'TIMEOUT': 'Request timed out. Please try again',
    'CONNECTION_REFUSED': 'Unable to connect to the server',
    'DNS_ERROR': 'Unable to resolve server address',
  };

  // Parse and format error messages
  parseError(error: any): AppError {
    const timestamp = new Date();
    
    // Handle Firebase Auth errors
    if (error?.code && error.code.startsWith('auth/')) {
      return {
        code: error.code,
        message: this.authErrorMessages[error.code] || error.message || 'Authentication error occurred',
        details: error,
        timestamp
      };
    }

    // Handle Firestore errors
    if (error?.code && error.code.startsWith('firestore/')) {
      return {
        code: error.code,
        message: this.firestoreErrorMessages[error.code] || error.message || 'Database error occurred',
        details: error,
        timestamp
      };
    }

    // Handle network errors
    if (error?.message) {
      const message = error.message.toLowerCase();
      if (message.includes('network') || message.includes('connection')) {
        return {
          code: 'NETWORK_ERROR',
          message: this.networkErrorMessages.NETWORK_ERROR,
          details: error,
          timestamp
        };
      }
      if (message.includes('timeout')) {
        return {
          code: 'TIMEOUT',
          message: this.networkErrorMessages.TIMEOUT,
          details: error,
          timestamp
        };
      }
    }

    // Handle generic errors
    return {
      code: 'UNKNOWN_ERROR',
      message: error?.message || 'An unexpected error occurred',
      details: error,
      timestamp
    };
  }

  // Get user-friendly error message
  getUserFriendlyMessage(error: any): string {
    const parsedError = this.parseError(error);
    return parsedError.message;
  }

  // Log error for debugging
  logError(error: any, context?: string): void {
    const parsedError = this.parseError(error);
    console.error(`[${context || 'ErrorHandler'}] ${parsedError.code}: ${parsedError.message}`, {
      error: parsedError.details,
      timestamp: parsedError.timestamp,
      context
    });
  }

  // Check if error is retryable
  isRetryableError(error: any): boolean {
    const parsedError = this.parseError(error);
    const retryableCodes = [
      'auth/too-many-requests',
      'auth/network-request-failed',
      'auth/timeout',
      'firestore/unavailable',
      'firestore/internal',
      'NETWORK_ERROR',
      'TIMEOUT'
    ];
    return retryableCodes.includes(parsedError.code);
  }

  // Get retry delay based on error type
  getRetryDelay(error: any): number {
    const parsedError = this.parseError(error);
    
    switch (parsedError.code) {
      case 'auth/too-many-requests':
        return 30000; // 30 seconds
      case 'auth/network-request-failed':
      case 'NETWORK_ERROR':
        return 5000; // 5 seconds
      case 'auth/timeout':
      case 'TIMEOUT':
        return 10000; // 10 seconds
      case 'firestore/unavailable':
        return 15000; // 15 seconds
      default:
        return 3000; // 3 seconds
    }
  }
}

// Export singleton instance
export const errorHandler = ErrorHandler.getInstance();

// Utility functions for common error scenarios
export const handleAuthError = (error: any): string => {
  return errorHandler.getUserFriendlyMessage(error);
};

export const handleDatabaseError = (error: any): string => {
  return errorHandler.getUserFriendlyMessage(error);
};

export const handleNetworkError = (error: any): string => {
  return errorHandler.getUserFriendlyMessage(error);
};

// Validation error handler
export const handleValidationError = (field: string, message: string): string => {
  return `${field}: ${message}`;
};

// Form validation utilities
export const validateEmail = (email: string): string | null => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!email) return 'Email is required';
  if (!emailRegex.test(email)) return 'Please enter a valid email address';
  return null;
};

export const validatePassword = (password: string): string | null => {
  if (!password) return 'Password is required';
  if (password.length < 6) return 'Password must be at least 6 characters long';
  return null;
};

export const validatePhone = (phone: string): string | null => {
  const phoneRegex = /^[\+]?[1-9][\d]{0,15}$/;
  if (!phone) return 'Phone number is required';
  if (!phoneRegex.test(phone.replace(/\s/g, ''))) return 'Please enter a valid phone number';
  return null;
};

export const validateRequired = (value: string, fieldName: string): string | null => {
  if (!value || value.trim() === '') return `${fieldName} is required`;
  return null;
};

// Async operation wrapper with error handling
export const withErrorHandling = async <T>(
  operation: () => Promise<T>,
  context?: string
): Promise<T> => {
  try {
    return await operation();
  } catch (error) {
    errorHandler.logError(error, context);
    throw errorHandler.parseError(error);
  }
};

// Retry mechanism for failed operations
export const withRetry = async <T>(
  operation: () => Promise<T>,
  maxRetries: number = 3,
  context?: string
): Promise<T> => {
  let lastError: any;
  
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      
      if (!errorHandler.isRetryableError(error) || attempt === maxRetries) {
        errorHandler.logError(error, `${context} (attempt ${attempt})`);
        throw errorHandler.parseError(error);
      }
      
      const delay = errorHandler.getRetryDelay(error);
      console.log(`Retrying ${context} in ${delay}ms (attempt ${attempt}/${maxRetries})`);
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }
  
  throw errorHandler.parseError(lastError);
};
