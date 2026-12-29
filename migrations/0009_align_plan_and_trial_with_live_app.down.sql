-- Rollback 0009: restore the original 0001 seed values.

UPDATE plans
   SET price_ngwee = 9900
 WHERE plan_id = 'monthly';

UPDATE system_config SET value = '30'::jsonb WHERE key = 'trial_duration_days';
UPDATE system_config SET value = '5'::jsonb WHERE key = 'expiry_warning_days';
UPDATE system_config SET value = '3'::jsonb WHERE key = 'grace_period_days';
