import { api } from "./api";

export interface SharingLender {
  id: string;
  name: string;
  lenderType: string;
  minScore: number | null;
  industryPreference: string | null;
  maxLoanAmount: number;
  shared: boolean;
}

export const fetchSharing = () => api<SharingLender[]>("/api/sharing");
export const shareWithLender = (id: string) => api<SharingLender[]>(`/api/sharing/${id}`, { method: "POST" });
export const revokeLender = (id: string) => api<SharingLender[]>(`/api/sharing/${id}`, { method: "DELETE" });
