-- Lender criteria: lenders say who they want to lend to, the platform ranks matches.
ALTER TABLE lenders ADD COLUMN industries TEXT[];                 -- NULL = any industry
ALTER TABLE lenders ADD COLUMN min_loan_amount NUMERIC(14,2) NOT NULL DEFAULT 0;
ALTER TABLE lenders ADD COLUMN min_years_in_operation INT NOT NULL DEFAULT 0;
ALTER TABLE lenders ADD COLUMN min_monthly_revenue NUMERIC(14,2) NOT NULL DEFAULT 0;
ALTER TABLE lenders ADD COLUMN max_flagged_pct NUMERIC(5,2) NOT NULL DEFAULT 100;  -- share of checks flagged
ALTER TABLE lenders ADD COLUMN base_rate NUMERIC(5,2) NOT NULL DEFAULT 12;
ALTER TABLE lenders ADD COLUMN rate_spread NUMERIC(5,2) NOT NULL DEFAULT 1;

-- Existing databases already hold the six demo lenders: give them criteria too.
UPDATE lenders SET min_score = 65, industries = ARRAY['textiles','manufacturing'], min_loan_amount = 200000, max_loan_amount = 2000000, min_years_in_operation = 3, min_monthly_revenue = 300000, max_flagged_pct = 5, base_rate = 9.5, rate_spread = 0.8 WHERE name = 'Northbridge Bank';
UPDATE lenders SET min_score = 55, industries = NULL, min_loan_amount = 100000, max_loan_amount = 1000000, min_years_in_operation = 1, min_monthly_revenue = 100000, max_flagged_pct = 10, base_rate = 11.0, rate_spread = 1.2 WHERE name = 'Vertex NBFC';
UPDATE lenders SET min_score = 70, industries = NULL, min_loan_amount = 1000000, max_loan_amount = 5000000, min_years_in_operation = 5, min_monthly_revenue = 800000, max_flagged_pct = 3, base_rate = 9.0, rate_spread = 0.6 WHERE name = 'Capital Trust Bank';
UPDATE lenders SET min_score = 50, industries = ARRAY['trading','retail'], min_loan_amount = 100000, max_loan_amount = 1500000, min_years_in_operation = 1, min_monthly_revenue = 150000, max_flagged_pct = 12, base_rate = 12.0, rate_spread = 1.4 WHERE name = 'Swift Finance NBFC';
UPDATE lenders SET min_score = 60, industries = ARRAY['manufacturing','textiles'], min_loan_amount = 500000, max_loan_amount = 3000000, min_years_in_operation = 3, min_monthly_revenue = 400000, max_flagged_pct = 4, base_rate = 9.8, rate_spread = 0.8 WHERE name = 'Anchor Commercial Bank';
UPDATE lenders SET min_score = 45, industries = ARRAY['services','retail'], min_loan_amount = 50000, max_loan_amount = 800000, min_years_in_operation = 0, min_monthly_revenue = 50000, max_flagged_pct = 15, base_rate = 11.5, rate_spread = 1.3 WHERE name = 'Horizon Credit NBFC';
