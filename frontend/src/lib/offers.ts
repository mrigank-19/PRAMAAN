import { api } from "./api";

export interface MatchReason {
  criterion: string;
  met: boolean;
  text: string;
}

export interface Offer {
  lender: { id: string; name: string; lenderType: string };
  eligible: boolean;
  matchPercent: number;
  indicativeAmount: number;
  interestRate: number;
  reasons: MatchReason[];
}

// Made-up lender criteria and terms; no real lender integration.
export const fetchOffers = () => api<Offer[]>("/api/offers");
// Every lender with a verdict, so a business can see why it does or doesn't fit.
export const fetchAllMatches = () => api<Offer[]>("/api/offers/all");
