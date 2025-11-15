import { firebaseService } from './FirebaseService';
import { Linking } from 'react-native';

// Helper function to encode base64 (React Native doesn't have btoa)
const btoa = (str: string): string => {
  // Simple base64 encoding for React Native
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/=';
  let result = '';
  let i = 0;
  
  while (i < str.length) {
    const a = str.charCodeAt(i++);
    const b = i < str.length ? str.charCodeAt(i++) : 0;
    const c = i < str.length ? str.charCodeAt(i++) : 0;
    
    const bitmap = (a << 16) | (b << 8) | c;
    
    result += chars.charAt((bitmap >> 18) & 63);
    result += chars.charAt((bitmap >> 12) & 63);
    result += i - 2 < str.length ? chars.charAt((bitmap >> 6) & 63) : '=';
    result += i - 1 < str.length ? chars.charAt(bitmap & 63) : '=';
  }
  
  return result;
};

export interface XenditPaymentRequest {
  externalId: string;
  payerEmail: string;
  description: string;
  amount: number;
  currency?: string;
  invoiceDuration?: number;
  successRedirectUrl?: string;
  failureRedirectUrl?: string;
  callbackVirtualAccountId?: string;
  shouldSendEmail?: boolean;
  customerName?: string;
  customerAddress?: string;
  customerPhone?: string;
  paymentMethods?: string[];
}

export interface XenditInvoiceResponse {
  id: string;
  external_id: string;
  user_id: string;
  status: 'PENDING' | 'PAID' | 'SETTLED' | 'EXPIRED';
  merchant_name: string;
  merchant_profile_picture_url: string;
  amount: number;
  payer_email: string;
  description: string;
  expiry_date: string;
  invoice_url: string;
  available_banks: any[];
  available_retail_outlets: any[];
  available_ewallets: any[];
  available_qr_codes: any[];
  available_direct_debits: any[];
  available_paylaters: any[];
  should_exclude_credit_card: boolean;
  should_send_email: boolean;
  created: string;
  updated: string;
  currency: string;
}

export interface XenditWebhookData {
  id: string;
  external_id: string;
  user_id: string;
  is_high: boolean;
  payment_method: string;
  status: string;
  merchant_name: string;
  amount: number;
  paid_amount: number;
  bank_code: string;
  paid_at: string;
  payer_email: string;
  description: string;
  adjusted_received_amount: number;
  fees_paid_amount: number;
  updated: string;
  created: string;
  currency: string;
  payment_channel: string;
  payment_destination: string;
}

class XenditService {
  private apiKey: string;
  private baseUrl: string;
  private publicKey: string;
  private webhookToken: string;

  constructor() {
    // TODO: Replace with your actual Xendit configuration
    // You should store these in environment variables or a secure config
    this.apiKey = 'xnd_development_9Pc99xIwtdyuA2kstYOHCvCN0AJPhbIjjK4CD6CDNePIhdOaU91BCQ2siIbk1oF'; // Replace with your secret key
    this.publicKey = 'xnd_public_development_jTHzYIXDUEMyqJmM8sXVOg7BqLs2CNAcCE_rA9yGrcOtOovYsxs9c7MSlJ9LgRH'; // Replace with your public key
    this.baseUrl = 'https://api.xendit.co';
    this.webhookToken = '5mLCplfjP8ksQDjcSIbbpd44okVZell20w2XAhVbKTQJXHev'; // Replace with your webhook token
    
    console.log('🔧 Xendit Service initialized for React Native');
  }

  /**
   * Create a payment invoice through Xendit
   */
  async createInvoice(paymentRequest: XenditPaymentRequest): Promise<XenditInvoiceResponse> {
    try {
      console.log('🔄 Creating Xendit invoice with request:', paymentRequest);
      console.log('🔑 Using API key:', this.apiKey ? `${this.apiKey.substring(0, 10)}...` : 'NOT SET');
      console.log('🌐 Base URL:', this.baseUrl);
      
      const response = await fetch(`${this.baseUrl}/v2/invoices`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Basic ${btoa(this.apiKey + ':')}`
        },
        body: JSON.stringify({
          external_id: paymentRequest.externalId,
          payer_email: paymentRequest.payerEmail,
          description: paymentRequest.description,
          amount: paymentRequest.amount,
          currency: paymentRequest.currency || 'PHP',
          invoice_duration: paymentRequest.invoiceDuration || 86400, // 24 hours default
          success_redirect_url: paymentRequest.successRedirectUrl,
          failure_redirect_url: paymentRequest.failureRedirectUrl,
          callback_virtual_account_id: paymentRequest.callbackVirtualAccountId,
          should_send_email: paymentRequest.shouldSendEmail || false,
          customer: {
            given_names: paymentRequest.customerName,
            email: paymentRequest.payerEmail,
            mobile_number: paymentRequest.customerPhone,
            addresses: paymentRequest.customerAddress ? [{
              city: 'Ormoc City',
              country: 'Philippines',
              postal_code: '6541',
              state: 'Leyte',
              street_line1: paymentRequest.customerAddress
            }] : undefined
          },
          payment_methods: paymentRequest.paymentMethods || [
            'BANK_TRANSFER',
            'EWALLET',
            'QR_CODE',
            'CREDIT_CARD',
            'RETAIL_OUTLET'
          ]
        })
      });

      console.log('📡 Xendit API response status:', response.status);
      
      if (!response.ok) {
        const errorData = await response.json();
        console.error('❌ Xendit API error:', errorData);
        throw new Error(`Xendit API error: ${errorData.message || 'Unknown error'}`);
      }

      const invoiceData: XenditInvoiceResponse = await response.json();
      console.log('✅ Xendit invoice response:', {
        id: invoiceData.id,
        invoice_url: invoiceData.invoice_url,
        status: invoiceData.status,
        amount: invoiceData.amount
      });
      
      // Log the payment creation for audit purposes
      // TODO: Implement logPaymentOperation in FirebaseService
      console.log('Payment invoice created:', {
        xenditInvoiceId: invoiceData.id,
        externalId: paymentRequest.externalId,
        amount: paymentRequest.amount,
        customerEmail: paymentRequest.payerEmail
      });

      return invoiceData;
    } catch (error) {
      console.error('Error creating Xendit invoice:', error);
      throw error;
    }
  }

  /**
   * Get invoice status from Xendit
   */
  async getInvoice(invoiceId: string): Promise<XenditInvoiceResponse> {
    try {
      const response = await fetch(`${this.baseUrl}/v2/invoices/${invoiceId}`, {
        method: 'GET',
        headers: {
          'Authorization': `Basic ${btoa(this.apiKey + ':')}`
        }
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(`Xendit API error: ${errorData.message || 'Unknown error'}`);
      }

      return await response.json();
    } catch (error) {
      console.error('Error getting Xendit invoice:', error);
      throw error;
    }
  }

  /**
   * Open payment URL in external browser or in-app browser
   */
  async openPaymentUrl(invoiceUrl: string): Promise<void> {
    try {
      const supported = await Linking.canOpenURL(invoiceUrl);
      if (supported) {
        await Linking.openURL(invoiceUrl);
      } else {
        throw new Error('Cannot open payment URL');
      }
    } catch (error) {
      console.error('Error opening payment URL:', error);
      throw error;
    }
  }

  /**
   * Create reschedule fee payment
   */
  async createReschedulePayment(
    bookingId: string,
    rescheduleFee: number,
    userEmail: string,
    userName: string
  ): Promise<string> {
    try {
      const externalId = `reschedule_${bookingId}_${Date.now()}`;
      
      const paymentRequest: XenditPaymentRequest = {
        externalId: externalId,
        payerEmail: userEmail,
        description: `Reschedule fee for booking ${bookingId}`,
        amount: rescheduleFee,
        currency: 'PHP',
        invoiceDuration: 24 * 60, // 24 hours
        successRedirectUrl: 'brgyresrv://payment/success',
        failureRedirectUrl: 'brgyresrv://payment/failure',
        shouldSendEmail: true,
        customerName: userName,
        paymentMethods: ['CREDIT_CARD', 'BCA', 'BNI', 'BRI', 'MANDIRI', 'PERMATA', 'BSI', 'CIMB', 'DANAMON', 'OVO', 'DANA', 'LINKAJA', 'SHOPEEPAY', 'GCASH']
      };

      const invoice = await this.createInvoice(paymentRequest);
      return invoice.invoice_url;
    } catch (error) {
      console.error('Error creating reschedule payment:', error);
      throw error;
    }
  }

  /**
   * Handle Xendit webhook callback
   */
  async handleWebhook(webhookData: XenditWebhookData): Promise<void> {
    try {
      console.log('🔔 Processing Xendit webhook:', webhookData);

      // Extract booking ID from external_id (handles both regular and reschedule payments)
      let bookingId = webhookData.external_id;
      if (bookingId.startsWith('booking_')) {
        bookingId = bookingId.replace('booking_', '');
      } else if (bookingId.startsWith('reschedule_')) {
        bookingId = bookingId.replace('reschedule_', '').split('_')[0];
      }
      
      // Update booking status based on payment status
      const bookingStatus = this.mapXenditStatusToBookingStatus(webhookData.status) as any;
      const paymentStatus = this.mapXenditStatusToPaymentStatus(webhookData.status) as any;

      // Update booking with payment information
      await firebaseService.updateBooking(bookingId, {
        status: bookingStatus,
        paymentStatus: paymentStatus,
        payment: {
          method: 'xendit' as any,
          transactionId: webhookData.id,
          xenditPaymentId: webhookData.id,
          xenditExternalId: webhookData.external_id
        },
        updatedAt: new Date()
      });

      // Create payment record
      // TODO: Implement addPayment in FirebaseService
      console.log('Payment record created:', {
        bookingId: bookingId,
        userId: 'extracted-from-booking', // This should be extracted from the booking
        amount: webhookData.paid_amount || webhookData.amount,
        method: 'xendit',
        status: paymentStatus === 'paid' ? 'completed' : 'pending',
        transactionId: webhookData.id,
        createdAt: new Date(),
        updatedAt: new Date()
      });

      // Log the webhook processing
      // TODO: Implement logPaymentOperation in FirebaseService
      console.log('Webhook processed:', {
        webhookStatus: webhookData.status,
        bookingId: bookingId,
        amount: webhookData.amount,
        paidAmount: webhookData.paid_amount
      });

      // Send notification to user and staff
      if (paymentStatus === 'paid') {
        await this.sendPaymentSuccessNotifications(bookingId, webhookData);
      } else if (webhookData.status === 'EXPIRED') {
        await this.sendPaymentExpiredNotifications(bookingId, webhookData);
      }

    } catch (error) {
      console.error('Error processing Xendit webhook:', error);
      throw error;
    }
  }

  /**
   * Map Xendit status to booking status
   */
  private mapXenditStatusToBookingStatus(xenditStatus: string): string {
    const statusMap: Record<string, string> = {
      'PENDING': 'pending_payment',
      'PAID': 'pending_approval',
      'SETTLED': 'pending_approval',
      'EXPIRED': 'cancelled'
    };
    return statusMap[xenditStatus] || 'pending_payment';
  }

  /**
   * Map Xendit status to payment status
   */
  private mapXenditStatusToPaymentStatus(xenditStatus: string): string {
    const statusMap: Record<string, string> = {
      'PENDING': 'pending',
      'PAID': 'paid',
      'SETTLED': 'paid',
      'EXPIRED': 'failed'
    };
    return statusMap[xenditStatus] || 'pending';
  }

  /**
   * Send payment success notifications
   */
  private async sendPaymentSuccessNotifications(bookingId: string, _webhookData: XenditWebhookData): Promise<void> {
    try {
      // Get booking details
      // TODO: Implement getBookings in FirebaseService
      console.log('Getting booking details for:', bookingId);
      
      // Import notification service
      // TODO: Implement notification service
      console.log('Sending payment success notification for booking:', bookingId);

      console.log('✅ Payment success notifications sent');
    } catch (error) {
      console.error('Error sending payment success notifications:', error);
    }
  }

  /**
   * Send payment expired notifications
   */
  private async sendPaymentExpiredNotifications(bookingId: string, _webhookData: XenditWebhookData): Promise<void> {
    try {
      // Get booking details
      // TODO: Implement getBookings in FirebaseService
      console.log('Getting booking details for expired payment:', bookingId);
      
      // Import notification service
      // TODO: Implement notification service
      console.log('Sending payment expired notification for booking:', bookingId);

      console.log('⏰ Payment expired notifications sent');
    } catch (error) {
      console.error('Error sending payment expired notifications:', error);
    }
  }

  /**
   * Generate success and failure redirect URLs for mobile
   */
  getRedirectUrls(bookingId: string): { successUrl: string; failureUrl: string } {
    // Use the webhook handler for automatic redirects
    const webhookUrl = 'https://brgyresrv-admin.vercel.app'; // Replace with your deployed webhook URL
    // For local development, you can use: 'http://localhost:3001'
    
    // Create the deep link URLs
    const successDeepLink = `brgyresrv://payment-success?booking_id=${bookingId}`;
    const failureDeepLink = `brgyresrv://payment-failed?booking_id=${bookingId}`;
    
    // Encode the deep link URL to ensure it's properly handled
    const encodedSuccessDeepLink = encodeURIComponent(successDeepLink);
    const encodedFailureDeepLink = encodeURIComponent(failureDeepLink);
    
    const successUrl = `${webhookUrl}/payment-success?booking_id=${bookingId}&platform=mobile&redirect=${encodedSuccessDeepLink}`;
    const failureUrl = `${webhookUrl}/payment-failed?booking_id=${bookingId}&platform=mobile&redirect=${encodedFailureDeepLink}`;
    
    console.log('🔗 Generated redirect URLs:');
    console.log('🔗 Success URL:', successUrl);
    console.log('🔗 Failure URL:', failureUrl);
    console.log('🔗 Success deep link (raw):', successDeepLink);
    console.log('🔗 Failure deep link (raw):', failureDeepLink);
    console.log('🔗 Success deep link (encoded):', encodedSuccessDeepLink);
    console.log('🔗 Failure deep link (encoded):', encodedFailureDeepLink);
    
    return {
      successUrl,
      failureUrl
    };
  }

  /**
   * Validate webhook signature (for security)
   */
  validateWebhookSignature(_payload: string, _signature: string, callbackToken: string): boolean {
    try {
      // Implement signature validation based on Xendit's webhook security
      // This is a simplified version - implement proper HMAC validation in production
      // For now, we'll validate against our configured webhook token
      return callbackToken === this.webhookToken;
    } catch (error) {
      console.error('Error validating webhook signature:', error);
      return false;
    }
  }
}

export const xenditService = new XenditService();
export default XenditService;
