import { api } from "./api";

export interface Criterion {
  criterion: string;
  met: boolean;
  text: string;
}

export interface MarketOffer {
  id: string;
  lender: { id: string; name: string; lenderType: string };
  product: string;
  type: "working_capital" | "term_loan" | "invoice_discounting" | "equipment_finance";
  typeLabel: string;
  name: string;
  amount: number;
  interestRate: number;
  rateType: string;
  tenureMonths: number;
  monthlyEmi: number | null;
  repayment: string;
  processingFeePct: number;
  processingFee: number;
  collateral: string;
  matchPercent: number;
  label: string;
  criteria: Criterion[];
}

export interface MarketApplication {
  lenderId: string;
  lenderName: string;
  product: string | null;
  status: string;
  amount: number;
  appliedAt: string;
}

export interface Marketplace {
  status: "ready" | "incomplete" | "on_hold";
  progress: { completed: number; total: number; isComplete: boolean };
  hasPassport: boolean;
  offers: MarketOffer[];
  otherLenders: { lender: { id: string; name: string; lenderType: string }; matchPercent: number; criteria: Criterion[] }[];
  applications: MarketApplication[];
}

export const fetchMarketplace = () => api<Marketplace>("/api/marketplace");

export const applyForOffer = (o: MarketOffer) =>
  api<unknown>("/api/loans", {
    method: "POST",
    body: { lenderId: o.lender.id, amount: o.amount, tenorMonths: o.tenureMonths, product: o.product },
  });

export const APPLICATION_LABEL: Record<string, string> = {
  applied: "Sent to lender",
  approved: "Approved by lender",
  rejected: "Declined by lender",
  disbursed: "Paid out",
  closed: "Repaid",
  defaulted: "Overdue",
};
