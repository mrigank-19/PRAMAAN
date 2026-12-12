-- Scores are now only produced once identity and all four core sources (bank, GST, invoices, shipping) are in. Remove scores that were computed earlier
-- for businesses that are still missing those (they would show up in the admin list and analytics). Scores are derived
-- data: they are recomputed from the records as soon as a business finishes verification.
DELETE FROM scores sc
USING smes s
WHERE s.id = sc.sme_id AND NOT sc.excluded
  AND (
        s.identity_verified_at IS NULL
        OR COALESCE(btrim(s.business_name), '') = '' OR COALESCE(btrim(s.industry), '') = ''
        OR COALESCE(btrim(s.gstin), '') = '' OR COALESCE(btrim(s.address), '') = ''
        OR s.years_in_operation IS NULL
        OR (SELECT count(*) FROM data_sources d WHERE d.sme_id = s.id AND d.status = 'connected'
              AND d.source_type IN ('bank', 'gst', 'invoices', 'shipping')) < 4
      );
