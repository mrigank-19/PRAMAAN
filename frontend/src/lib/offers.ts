import { api } from "./api";

export interface Offer {
  lender: { id: string; name: string; lenderType: string };
  indicativeAmount: number;
  interestRate: number;
}

// Made-up indicative offers from the seeded lenders; no real lender integration.
export const fetchOffers = () => api<Offer[]>("/api/offers");
