import { api } from "./api";

export interface DataSource {
  sourceType: string;
  status: "not_connected" | "pending" | "connected";
  connectedAt: string | null;
  lastSyncedAt?: string | null;
}

export const fetchDataSources = () => api<DataSource[]>("/api/data-sources");

export const connectSource = (sourceType: string) =>
  api<DataSource[]>(`/api/data-sources/${sourceType}/connect`, { method: "POST" });
