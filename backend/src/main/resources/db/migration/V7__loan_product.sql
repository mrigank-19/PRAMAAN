-- Which of the lender's products an application was for (e.g. working_capital). Null for older rows.
ALTER TABLE loans ADD COLUMN IF NOT EXISTS product TEXT;
