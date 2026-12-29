-- 0009: align seeded plan price and subscription defaults with the live app.
--
-- Migration 0001 seeded the monthly plan at 9900 ngwee (K99.00) and
-- system_config trial/warning/grace at 30/5/3 days, mirroring an early
-- frontend draft. The live frontend + Supabase system
-- (shared/subscriptionPlans.ts, src/config/plans.ts,
-- supabase/migrations/20261216000100_manual_subscription_system.sql) settled
-- on K99.99/month, a 14-day trial, 7-day expiry warning and no grace period.
-- This migration only updates those seed values; nothing else changes.

UPDATE plans
   SET price_ngwee = 9999
 WHERE plan_id = 'monthly';

UPDATE system_config SET value = '14'::jsonb WHERE key = 'trial_duration_days';
UPDATE system_config SET value = '7'::jsonb WHERE key = 'expiry_warning_days';
UPDATE system_config SET value = '0'::jsonb WHERE key = 'grace_period_days';
