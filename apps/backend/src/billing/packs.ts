export type PackKey = "starter" | "standard" | "agency";

export interface CreditPack {
  key: PackKey;
  name: string;
  credits: number;
  priceEur: number;
}

/** Mirrors the products created by scripts/stripe-setup.mjs. */
export const CREDIT_PACKS: CreditPack[] = [
  { key: "starter", name: "Starter", credits: 5, priceEur: 19 },
  { key: "standard", name: "Standard", credits: 20, priceEur: 59 },
  { key: "agency", name: "Agency", credits: 50, priceEur: 119 },
];

export function packByKey(key: string): CreditPack | undefined {
  return CREDIT_PACKS.find((p) => p.key === key);
}

export function priceIdFor(key: PackKey): string | undefined {
  return process.env[`STRIPE_PRICE_${key.toUpperCase()}`];
}
