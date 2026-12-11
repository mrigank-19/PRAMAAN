// Matches data-gen/output/industry_macro.json. Keep these in sync — the
// scoring service looks up the macro adjustment by this exact industry name.
export const INDUSTRIES = ["textiles", "trading", "manufacturing", "retail", "services"] as const;

export type Industry = (typeof INDUSTRIES)[number];
