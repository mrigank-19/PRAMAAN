// Talks to the Python scoring service (scoring/main.py). That service must
// be running locally (uvicorn main:app --reload --port 8000) for this to
// return real data — there's no fallback score computed in the browser,
// since the whole point is that the score comes from the trained model.

const API_BASE = import.meta.env.VITE_SCORING_API_URL ?? "http://localhost:8000";

export interface FactorReason {
  factor: string;
  contribution: number;
  detail: string;
}

export interface MacroReason {
  label: string;
  points: number;
  note: string;
}

export interface ScoreResult {
  sme_id: string;
  business_name: string;
  industry: string;
  base_score: number;
  macro_adjustment: number;
  net_score: number;
  reasons: FactorReason[];
  macro_reasons: MacroReason[];
  excluded: boolean;
  exclusion_reason: string | null;
}

export class ScoringServiceError extends Error {}

export async function fetchScore(smeId: string): Promise<ScoreResult> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE}/score/${smeId}`);
  } catch {
    throw new ScoringServiceError(
      `Couldn't reach the scoring service at ${API_BASE}. Make sure it's running: ` +
        `cd scoring && uvicorn main:app --reload --port 8000`
    );
  }
  if (!res.ok) {
    throw new ScoringServiceError(`Scoring service returned an error (HTTP ${res.status}).`);
  }
  return (await res.json()) as ScoreResult;
}
