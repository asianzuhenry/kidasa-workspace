import { ApiError } from '../../utils/ApiError';

/**
 * Payment integration point. v1 only ships the manual provider: orders are created
 * unpaid and staff mark them paid after verifying the payment outside the system.
 * Online providers implement this interface and register themselves below.
 */
export interface ChargeRequest {
  orderNumber: string;
  amount: number;
  currency: string;
  customer: { name: string; email: string; phone: string };
}

export interface ChargeResult {
  status: 'unpaid' | 'pending';
  reference?: string;
  instructions?: string;
}

export interface VerifyResult {
  verified: boolean;
  reference: string;
}

export interface PaymentProvider {
  key: string;
  createCharge(req: ChargeRequest): Promise<ChargeResult>;
  verifyPayment(reference: string): Promise<VerifyResult>;
  handleWebhook?(payload: unknown, signature?: string): Promise<VerifyResult | null>;
}

class ManualPaymentProvider implements PaymentProvider {
  key = 'manual';
  async createCharge(): Promise<ChargeResult> {
    return {
      status: 'unpaid',
      instructions:
        'We will contact you to agree on payment. Your order is only marked as paid after payment is verified.',
    };
  }
  async verifyPayment(reference: string): Promise<VerifyResult> {
    // Manual verification is performed by staff; nothing is verified automatically.
    return { verified: false, reference };
  }
}

function notImplemented(key: string): PaymentProvider {
  const fail = () => {
    throw new ApiError(501, `${key} payments are not enabled yet`, 'NOT_IMPLEMENTED');
  };
  return { key, createCharge: async () => fail(), verifyPayment: async () => fail() };
}

const providers: Record<string, PaymentProvider> = {
  manual: new ManualPaymentProvider(),
  mtn_momo: notImplemented('mtn_momo'),
  airtel_money: notImplemented('airtel_money'),
  card: notImplemented('card'),
};

export function getPaymentProvider(key = 'manual'): PaymentProvider {
  const provider = providers[key];
  if (!provider) throw ApiError.badRequest(`Unknown payment method: ${key}`);
  return provider;
}

export const PAYMENT_METHODS = Object.keys(providers);
