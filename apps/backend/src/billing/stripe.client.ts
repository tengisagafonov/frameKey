import Stripe from "stripe";

/**
 * The narrow slice of Stripe the app uses, behind a DI token so tests can
 * substitute a fake without touching the network.
 */
export interface StripeCheckout {
  checkout: {
    sessions: {
      create(
        params: Stripe.Checkout.SessionCreateParams,
      ): Promise<Stripe.Checkout.Session>;
      retrieve(id: string): Promise<Stripe.Checkout.Session>;
    };
  };
}

export const STRIPE_CLIENT = Symbol("STRIPE_CLIENT");

/** Null when unconfigured: billing endpoints answer 503, the rest of the app runs. */
export function stripeFromEnv(): StripeCheckout | null {
  const key = process.env.STRIPE_SECRET_KEY;
  return key ? new Stripe(key) : null;
}
