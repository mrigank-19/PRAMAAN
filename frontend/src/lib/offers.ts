// Made-up lender offers for the demo — per the agreed decision, these show
// real bank/NBFC names for realism with no actual lender integration.
import lendersData from "../data/lenders.json";

export interface Lender {
  id: string;
  name: string;
  lender_type: string;
  min_score: number | null;
  industry_preference: string | null;
  max_loan_amount: number;
}

export interface Offer {
  lender: Lender;
  indicativeAmount: number;
  interestRate: number;
}

const LENDERS = lendersData as Lender[];

function interestRateFor(netScore: number): number {
  // Higher score -> lower indicative rate. Clamped to a believable range.
  const rate = 18 - (netScore - 40) * 0.12;
  return Math.max(9, Math.min(20, Math.round(rate * 10) / 10));
}

export function matchOffers(industry: string, netScore: number): Offer[] {
  if (netScore < 0) return []; // excluded/fraud-flagged businesses get no offers

  const eligible = LENDERS.filter((l) => {
    const meetsScore = l.min_score === null || netScore >= l.min_score;
    const meetsIndustry = !l.industry_preference || l.industry_preference === industry;
    return meetsScore && meetsIndustry;
  });

  // Lenders with an industry match, or no preference, are treated as more
  // interested — shown first, then by how much headroom the score gives.
  const ranked = eligible
    .map((lender) => {
      const headroom = netScore - (lender.min_score ?? 0);
      const indicativeAmount = Math.min(
        lender.max_loan_amount,
        Math.round((netScore / 100) * lender.max_loan_amount * 0.8)
      );
      return { lender, headroom, indicativeAmount, interestRate: interestRateFor(netScore) };
    })
    .sort((a, b) => b.headroom - a.headroom)
    .slice(0, 3)
    .map(({ lender, indicativeAmount, interestRate }) => ({ lender, indicativeAmount, interestRate }));

  return ranked;
}
