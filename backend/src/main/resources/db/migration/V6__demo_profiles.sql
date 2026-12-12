-- Realistic names and addresses for the three demo businesses, so the new passport card reads well.
-- Only touches the demo rows; an empty database is filled by SeedLoader with the same values.
UPDATE smes SET address = 'Plot 14, MIDC Bhiwandi, Thane, Maharashtra'
 WHERE business_name = 'Sunrise Textiles' AND address = 'Demo address, India';
UPDATE smes SET address = '22 Chandni Chowk, New Delhi, Delhi'
 WHERE business_name = 'Apex Traders' AND address = 'Demo address, India';
UPDATE smes SET address = '4th Floor, HSR Layout, Bengaluru, Karnataka'
 WHERE business_name = 'New Venture Co' AND address = 'Demo address, India';

UPDATE users SET full_name = 'Ravi Kumar' WHERE full_name = 'Sunrise Owner';
UPDATE users SET full_name = 'Vikram Mehta' WHERE full_name = 'Apex Owner';
UPDATE users SET full_name = 'Ananya Rao' WHERE full_name = 'New Venture Owner';
