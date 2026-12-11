import { api } from "./api";
import type { LoanRow } from "./adminAnalytics";

export type MyLoan = LoanRow;

export const fetchMyLoans = () => api<MyLoan[]>("/api/loans");
export const applyForLoan = (lenderId: string, amount: number, tenorMonths = 12) =>
  api<MyLoan>("/api/loans", { method: "POST", body: { lenderId, amount, tenorMonths } });
