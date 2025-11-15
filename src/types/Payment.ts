export interface PaymentMethod {
  id: string;
  name: string;
  description: string;
  icon: string; // Icon name for React Native
  type: 'online' | 'cash';
  processingTime: string;
  fees?: string;
  isRecommended?: boolean;
  isAvailable: boolean;
  unavailableReason?: string;
}

export interface Voucher {
  id: string;
  code: string;
  title?: string;
  description: string;
  type: 'percentage' | 'fixed';
  value: number;
  maxDiscount?: number;
  minAmount?: number;
  startDate: string;
  endDate: string;
  usageLimit?: number;
  usedCount?: number;
  isActive: boolean;
  gymId?: string;
  createdAt: string;
  updatedAt: string;
  // New user voucher specific fields
  isNewUserVoucher?: boolean;
  autoApplyToNewUsers?: boolean;
  newUserEligibilityDays?: number;
 }

export interface VoucherValidation {
  isValid: boolean;
  message?: string;
  voucher?: Voucher;
  discountAmount?: number;
}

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

export interface PaymentStepProps {
  selectedPaymentMethod: PaymentMethod | null;
  onMethodSelect: (method: PaymentMethod) => void;
  totalAmount: number;
  gymId: string;
  bookingAmount: number;
  appliedVoucher: Voucher | null;
  appliedDiscount: number;
  onVoucherApplied: (voucher: Voucher | null, discountAmount: number) => void;
  onPaymentSubmit: (paymentMethod: PaymentMethod) => void;
  isSubmitting: boolean;
  errors: Record<string, string>;
}
