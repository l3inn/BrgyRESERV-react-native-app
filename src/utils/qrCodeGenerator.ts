import { BookingData } from '../services/FirebaseService';

export interface QRCodeData {
  bookingId: string;
  userId: string;
  gymId: string;
  date: string;
  timestamp: number;
}

/**
 * Generates QR code data for a booking
 * @param booking - The booking data
 * @returns QR code data object
 */
export const generateQRCodeData = (booking: BookingData): QRCodeData => {
  const bookingDate = booking.date || booking.startDate || new Date().toISOString().split('T')[0];
  
  return {
    bookingId: booking.id,
    userId: booking.userId,
    gymId: booking.gymId,
    date: bookingDate,
    timestamp: Date.now(),
  };
};

/**
 * Converts QR code data to JSON string for encoding
 * @param qrData - The QR code data
 * @returns JSON string
 */
export const qrDataToJson = (qrData: QRCodeData): string => {
  return JSON.stringify(qrData);
};

/**
 * Parses JSON string back to QR code data
 * @param jsonString - The JSON string
 * @returns QR code data object
 */
export const jsonToQrData = (jsonString: string): QRCodeData | null => {
  try {
    const parsed = JSON.parse(jsonString);
    
    // Validate required fields
    if (!parsed.bookingId || !parsed.userId || !parsed.gymId || !parsed.date) {
      return null;
    }
    
    return parsed as QRCodeData;
  } catch (error) {
    console.error('Error parsing QR code data:', error);
    return null;
  }
};

/**
 * Validates QR code data structure
 * @param qrData - The QR code data to validate
 * @returns boolean indicating if data is valid
 */
export const validateQRCodeData = (qrData: any): qrData is QRCodeData => {
  return (
    qrData &&
    typeof qrData.bookingId === 'string' &&
    typeof qrData.userId === 'string' &&
    typeof qrData.gymId === 'string' &&
    typeof qrData.date === 'string' &&
    typeof qrData.timestamp === 'number'
  );
};

/**
 * Checks if QR code is expired (older than 24 hours)
 * @param qrData - The QR code data
 * @returns boolean indicating if QR code is expired
 */
export const isQRCodeExpired = (qrData: QRCodeData): boolean => {
  const now = Date.now();
  const twentyFourHours = 24 * 60 * 60 * 1000; // 24 hours in milliseconds
  return (now - qrData.timestamp) > twentyFourHours;
};

/**
 * Generates a complete QR code string for a booking
 * @param booking - The booking data
 * @returns JSON string ready for QR code generation
 */
export const generateBookingQRCode = (booking: BookingData): string => {
  const qrData = generateQRCodeData(booking);
  return qrDataToJson(qrData);
};

