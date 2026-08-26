import { apiGet, apiSend } from "./api";

export interface CreditPack {
  key: string;
  name: string;
  credits: number;
  priceEur: number;
}

export interface BillingOverview {
  credits: number;
  packs: CreditPack[];
}

export function fetchBilling(): Promise<BillingOverview> {
  return apiGet<BillingOverview>("/billing");
}

export function startCheckout(pack: string): Promise<{ url: string }> {
  return apiSend<{ url: string }>("POST", "/billing/checkout", { pack });
}

export function confirmCheckout(sessionId: string): Promise<{ credits: number }> {
  return apiSend<{ credits: number }>("POST", "/billing/confirm", { sessionId });
}
