// One-time (re-runnable) setup: creates the three credit-pack products and
// EUR prices in the Stripe account, keyed by price lookup_key so re-runs
// find the existing price instead of duplicating it.
import "dotenv/config";
import Stripe from "stripe";

const PACKS = [
  { key: "starter", name: "Starter — 5 credits", credits: 5, amount: 1900 },
  { key: "standard", name: "Standard — 20 credits", credits: 20, amount: 5900 },
  { key: "agency", name: "Agency — 50 credits", credits: 50, amount: 11900 },
];

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

for (const pack of PACKS) {
  const lookupKey = `framekey_${pack.key}`;
  const existing = await stripe.prices.list({
    lookup_keys: [lookupKey],
    limit: 1,
  });
  let price = existing.data[0];
  if (!price) {
    const product = await stripe.products.create({
      name: pack.name,
      metadata: { packKey: pack.key, credits: String(pack.credits) },
    });
    price = await stripe.prices.create({
      product: product.id,
      currency: "eur",
      unit_amount: pack.amount,
      lookup_key: lookupKey,
    });
  }
  console.log(`STRIPE_PRICE_${pack.key.toUpperCase()}=${price.id}`);
}
