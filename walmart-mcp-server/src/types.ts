/**
 * Type definitions for Home Depot MCP Server
 */

export interface Product {
  id: string;
  name: string;
  url: string;
  basePrice: number; // Price without tax/shipping
}

export interface SessionData {
  sessionId: string;
  status: 'initializing' | 'awaiting_payment' | 'processing_payment' | 'completing_checkout' | 'completed' | 'failed';
  product: Product;
  quantity: number;
  storeDetails?: {
    subtotal: number;
    tax: number;
    shipping: number;
    total: number;
  };
  cryptorefillsDetails?: {
    giftCardAmount: number;
    paymentAddress: string;
    email: string;
  };
  giftCardDetails?: {
    cardNumber: string;
    pin: string;
    balance: number;
  };
  orderConfirmation?: {
    orderId: string;
    trackingNumber?: string;
  };
  createdAt: Date;
  updatedAt: Date;
  error?: string;
}

export interface ShippingInfo {
  name: string;
  address: string;
  city: string;
  state: string;
  zipCode: string;
  phone?: string;
}

export interface InitializePurchaseResult {
  sessionId: string;
  totalPrice: number;
  paymentAddress: string;
  orderDetails: {
    product: Product;
    quantity: number;
    subtotal: number;
    tax: number;
    shipping: number;
    total: number;
  };
}

export interface ConfirmPaymentResult {
  giftCardNumber: string;
  giftCardPin: string;
  balance: number;
}

export interface CompleteCheckoutResult {
  orderId: string;
  trackingInfo?: string;
  confirmation: {
    product: string;
    total: number;
    shippingAddress: string;
  };
}
