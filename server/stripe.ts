import Stripe from "stripe";
import { ENV } from "./_core/env";

let stripeInstance: Stripe | null = null;

export function getStripeClient(): Stripe {
  if (!stripeInstance) {
    const apiKey = process.env.STRIPE_SECRET_KEY || "";
    if (!apiKey) {
      throw new Error("Stripe API key not configured");
    }
    stripeInstance = new Stripe(apiKey, {
      apiVersion: "2025-09-30.clover",
    });
  }
  return stripeInstance;
}

/**
 * Create a payment intent for credit purchase
 */
export async function createPaymentIntent(
  amount: number,
  userId: number,
  metadata?: Record<string, string>
): Promise<Stripe.PaymentIntent> {
  const stripe = getStripeClient();
  
  return await stripe.paymentIntents.create({
    amount, // Amount in cents
    currency: "usd",
    metadata: {
      userId: userId.toString(),
      ...metadata,
    },
    automatic_payment_methods: {
      enabled: true,
    },
  });
}

/**
 * Confirm a payment intent
 */
export async function confirmPayment(
  paymentIntentId: string
): Promise<Stripe.PaymentIntent> {
  const stripe = getStripeClient();
  return await stripe.paymentIntents.retrieve(paymentIntentId);
}

/**
 * Create a checkout session for credit purchase
 */
export async function createCheckoutSession(
  amount: number,
  userId: number,
  successUrl: string,
  cancelUrl: string
): Promise<Stripe.Checkout.Session> {
  const stripe = getStripeClient();
  
  return await stripe.checkout.sessions.create({
    payment_method_types: ["card"],
    line_items: [
      {
        price_data: {
          currency: "usd",
          product_data: {
            name: "Créditos para Llamadas",
            description: `Recarga de $${(amount / 100).toFixed(2)} USD`,
          },
          unit_amount: amount,
        },
        quantity: 1,
      },
    ],
    mode: "payment",
    success_url: successUrl,
    cancel_url: cancelUrl,
    metadata: {
      userId: userId.toString(),
      creditAmount: amount.toString(),
    },
  });
}

/**
 * Get payment intent details
 */
export async function getPaymentIntent(
  paymentIntentId: string
): Promise<Stripe.PaymentIntent> {
  const stripe = getStripeClient();
  return await stripe.paymentIntents.retrieve(paymentIntentId);
}

