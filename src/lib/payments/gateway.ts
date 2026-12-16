/**
 * Online payment gateway extension point.
 *
 * Today all payments are recorded manually by staff (cash, GCash, Maya,
 * bank transfer via the shop's QR codes). To integrate a gateway later
 * (e.g. PayMongo, Xendit, Maya Checkout):
 *
 *   1. Add the provider to the `PaymentProvider` enum in prisma/schema.prisma.
 *   2. Implement `PaymentGateway` below.
 *   3. Register it in `GATEWAYS`.
 *   4. Add a route handler for the provider webhook that calls
 *      `verifyWebhook`, then records a Payment with status SUCCEEDED and the
 *      provider transaction id in `providerRef` (see recordPayment()).
 *
 * Payments must only be marked SUCCEEDED from a verified provider webhook,
 * never from a client redirect.
 */
export interface CheckoutSession {
  provider: string;
  providerRef: string;
  redirectUrl: string;
}

export interface WebhookPaymentEvent {
  providerRef: string;
  orderReference: string;
  amount: number;
  status: "SUCCEEDED" | "FAILED";
}

export interface PaymentGateway {
  readonly id: string;
  isConfigured(): boolean;
  createCheckout(input: { orderReference: string; amount: number; description: string; returnUrl: string }): Promise<CheckoutSession>;
  verifyWebhook(request: Request): Promise<WebhookPaymentEvent | null>;
}

/** No online gateway is enabled. */
export const GATEWAYS: PaymentGateway[] = [];

export function getEnabledGateway(): PaymentGateway | null {
  return GATEWAYS.find((g) => g.isConfigured()) ?? null;
}
