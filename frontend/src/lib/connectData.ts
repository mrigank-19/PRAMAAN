// Lets the demo persona's data-source statuses be changed in the UI
// (clicking "Connect") without mutating the bundled fixtures. Overrides
// live in localStorage, keyed by sme + source. Swapped for real backend
// calls once Connect Data talks to Spring Boot.

import { DataSourceStatus, getDataSourcesFor } from "./verification";

const OVERRIDE_KEY = "cb_data_source_overrides";

type OverrideMap = Record<string, "connected">; // key = `${smeId}:${sourceType}`

function readOverrides(): OverrideMap {
  const raw = localStorage.getItem(OVERRIDE_KEY);
  return raw ? (JSON.parse(raw) as OverrideMap) : {};
}

export function connectSource(smeId: string, sourceType: string): void {
  const overrides = readOverrides();
  overrides[`${smeId}:${sourceType}`] = "connected";
  localStorage.setItem(OVERRIDE_KEY, JSON.stringify(overrides));
}

export function getEffectiveDataSources(smeId: string): DataSourceStatus[] {
  const overrides = readOverrides();
  return getDataSourcesFor(smeId).map((d) => {
    const override = overrides[`${smeId}:${d.source_type}`];
    return override ? { ...d, status: override, connected_at: d.connected_at ?? new Date().toISOString() } : d;
  });
}
