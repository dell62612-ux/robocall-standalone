/**
 * Stripe webhook handler for payment confirmations
 */

import Stripe from "stripe";
import { getStripeClient } from "./stripe";
import { createPayment, updatePaymentStatus, getPaymentByStripeId } from "./db";

export async function handleStripeWebhook(body: string, signature: string): Promise<void> {
  const stripe = getStripeClient();
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  if (!webhookSecret) {
    console.warn("[Stripe Webhook] No webhook secret configured");
    return;
  }

  let event: Stripe.Event;

  try {
    event = stripe.webhooks.constructEvent(body, signature, webhookSecret);
  } catch (err: any) {
    console.error("[Stripe Webhook] Signature verification failed:", err.message);
    throw new Error(`Webhook signature verification failed: ${err.message}`);
  }

  console.log(`[Stripe Webhook] Received event: ${event.type}`);

  switch (event.type) {
    case "checkout.session.completed": {
      const session = event.data.object as Stripe.Checkout.Session;
      
      if (session.payment_status === "paid" && session.payment_intent) {
        const paymentIntentId = typeof session.payment_intent === "string" 
          ? session.payment_intent 
          : session.payment_intent.id;
        
        const userId = parseInt(session.metadata?.userId || "0");
        const amount = session.amount_total || 0;

        if (userId > 0) {
          // Check if payment already exists
          const existingPayment = await getPaymentByStripeId(paymentIntentId);
          
          if (existingPayment) {
            // Update existing payment
            await updatePaymentStatus(existingPayment.id, "succeeded");
            console.log(`[Stripe Webhook] Updated payment ${existingPayment.id} to succeeded`);
          } else {
            // Create new payment record
            await createPayment({
              userId,
              stripePaymentIntentId: paymentIntentId,
              stripeCheckoutSessionId: session.id,
              amount,
              status: "succeeded",
              description: `Recarga de $${(amount / 100).toFixed(2)} USD`,
              metadata: session.metadata,
            });
            console.log(`[Stripe Webhook] Created payment record for user ${userId}`);
          }
        }
      }
      break;
    }

    case "payment_intent.succeeded": {
      const paymentIntent = event.data.object as Stripe.PaymentIntent;
      
      // Update payment status
      const existingPayment = await getPaymentByStripeId(paymentIntent.id);
      if (existingPayment) {
        await updatePaymentStatus(existingPayment.id, "succeeded");
        console.log(`[Stripe Webhook] Payment ${existingPayment.id} succeeded`);
      }
      break;
    }

    case "payment_intent.payment_failed": {
      const paymentIntent = event.data.object as Stripe.PaymentIntent;
      
      // Update payment status
      const existingPayment = await getPaymentByStripeId(paymentIntent.id);
      if (existingPayment) {
        await updatePaymentStatus(existingPayment.id, "failed");
        console.log(`[Stripe Webhook] Payment ${existingPayment.id} failed`);
      }
      break;
    }

    case "payment_intent.canceled": {
      const paymentIntent = event.data.object as Stripe.PaymentIntent;
      
      // Update payment status
      const existingPayment = await getPaymentByStripeId(paymentIntent.id);
      if (existingPayment) {
        await updatePaymentStatus(existingPayment.id, "cancelled");
        console.log(`[Stripe Webhook] Payment ${existingPayment.id} cancelled`);
      }
      break;
    }

    default:
      console.log(`[Stripe Webhook] Unhandled event type: ${event.type}`);
  }
}

