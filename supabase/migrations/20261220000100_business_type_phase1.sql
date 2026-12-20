-- Phase 1: focused business categories and the "Other" sales mode.
--
-- Nothing is deleted or rewritten here. The eight product categories and
-- "Other" are the choices shown by the app. The old restaurant and salon ids
-- stay allowed in the database so saved shops and older app versions keep
-- working. "Other" shops also store what they mainly sell: products, services
-- or both.
--
-- This migration matches the live database state and is safe to run again.

-- 1. Column for the "Other" sales mode (additive, empty for all other types).
ALTER TABLE public.shops
  ADD COLUMN IF NOT EXISTS business_type_sales_mode text;

ALTER TABLE public.shops
  DROP CONSTRAINT IF EXISTS shops_business_type_sales_mode_valid;
ALTER TABLE public.shops
  ADD CONSTRAINT shops_business_type_sales_mode_valid CHECK (
    (
      business_type = 'other'
      AND business_type_sales_mode IN ('products', 'services', 'both')
    )
    OR (
      business_type <> 'other'
      AND business_type_sales_mode IS NULL
    )
  );

-- 2. Keep the new setting out of direct client writes.
CREATE OR REPLACE FUNCTION public.protect_shop_privileged_columns()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF current_user IN ('anon', 'authenticated') THEN
    IF NEW.id IS DISTINCT FROM OLD.id
      OR NEW.owner_user_id IS DISTINCT FROM OLD.owner_user_id
      OR NEW.owner_phone IS DISTINCT FROM OLD.owner_phone
      OR NEW.owner_email IS DISTINCT FROM OLD.owner_email
      OR NEW.business_type IS DISTINCT FROM OLD.business_type
      OR NEW.business_type_other IS DISTINCT FROM OLD.business_type_other
      OR NEW.business_type_sales_mode IS DISTINCT FROM OLD.business_type_sales_mode
      OR NEW.business_type_confirmed IS DISTINCT FROM OLD.business_type_confirmed
      OR NEW.business_type_updated_at IS DISTINCT FROM OLD.business_type_updated_at
      OR NEW.plan_status IS DISTINCT FROM OLD.plan_status
      OR NEW.plan_type IS DISTINCT FROM OLD.plan_type
      OR NEW.trial_ends_at IS DISTINCT FROM OLD.trial_ends_at
      OR NEW.plan_expiry_at IS DISTINCT FROM OLD.plan_expiry_at
      OR NEW.sales_access_until IS DISTINCT FROM OLD.sales_access_until
      OR NEW.pending_payment_id IS DISTINCT FROM OLD.pending_payment_id
      OR NEW.subscription_started_at IS DISTINCT FROM OLD.subscription_started_at
      OR NEW.subscription_payment_id IS DISTINCT FROM OLD.subscription_payment_id
      OR NEW.status_before_suspension IS DISTINCT FROM OLD.status_before_suspension
      OR NEW.is_deactivated IS DISTINCT FROM OLD.is_deactivated
      OR NEW.currency IS DISTINCT FROM OLD.currency
      OR NEW.last_server_contact_at IS DISTINCT FROM OLD.last_server_contact_at
      OR NEW.security_notice IS DISTINCT FROM OLD.security_notice
      OR NEW.security_notice_at IS DISTINCT FROM OLD.security_notice_at
      OR NEW.subscription_notice IS DISTINCT FROM OLD.subscription_notice
      OR NEW.subscription_notice_at IS DISTINCT FROM OLD.subscription_notice_at
      OR NEW.created_at IS DISTINCT FROM OLD.created_at
    THEN
      RAISE EXCEPTION 'Insufficient privilege to modify protected shop fields.'
        USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.protect_shop_privileged_columns() FROM PUBLIC;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON FUNCTION public.protect_shop_privileged_columns() FROM anon;
  END IF;
END;
$$;

-- 3. Owner-only save of the business type and the "Other" sales mode.
--    The full list of type ids stays accepted for saved shops.
DROP FUNCTION IF EXISTS public.set_shop_business_type(text, text);

CREATE OR REPLACE FUNCTION public.set_shop_business_type(
  p_business_type text,
  p_other text DEFAULT NULL,
  p_sales_mode text DEFAULT NULL
)
RETURNS public.shops
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid;
  v_type text := pg_catalog.btrim(COALESCE(p_business_type, ''));
  v_other text := NULLIF(pg_catalog.btrim(COALESCE(p_other, '')), '');
  v_mode text := NULLIF(pg_catalog.btrim(COALESCE(p_sales_mode, '')), '');
  v_shop public.shops;
BEGIN
  v_uid := auth.uid();
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Sign in to change the business type.'
      USING ERRCODE = '42501', DETAIL = 'NOT_AUTHENTICATED';
  END IF;

  IF v_type NOT IN (
    'general_retail',
    'phone_electronics',
    'hardware_building',
    'grocery_supermarket',
    'automotive_spare_parts',
    'restaurant_takeaway',
    'salon_barbershop',
    'wholesale_distribution',
    'clothing_boutique',
    'pharmacy',
    'other'
  ) THEN
    RAISE EXCEPTION 'Choose a valid business type.'
      USING ERRCODE = '22023', DETAIL = 'INVALID_BUSINESS_TYPE';
  END IF;

  IF v_type = 'other' THEN
    IF v_other IS NULL OR char_length(v_other) > 80 THEN
      RAISE EXCEPTION 'Tell us what kind of business you operate.'
        USING ERRCODE = '22023', DETAIL = 'INVALID_BUSINESS_TYPE_OTHER';
    END IF;
    IF v_mode IS NULL THEN
      v_mode := 'both';
    ELSIF v_mode NOT IN ('products', 'services', 'both') THEN
      RAISE EXCEPTION 'Choose whether you mainly sell products, services or both.'
        USING ERRCODE = '22023', DETAIL = 'INVALID_SALES_MODE';
    END IF;
  ELSE
    v_other := NULL;
    v_mode := NULL;
  END IF;

  UPDATE public.shops
     SET business_type = v_type,
         business_type_other = v_other,
         business_type_sales_mode = v_mode,
         business_type_confirmed = true,
         business_type_updated_at = pg_catalog.now()
   WHERE owner_user_id = v_uid
   RETURNING * INTO v_shop;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Shop not found or not owned by caller.'
      USING ERRCODE = '42501', DETAIL = 'SHOP_OWNER_MISMATCH';
  END IF;

  RETURN v_shop;
END;
$$;

REVOKE ALL ON FUNCTION public.set_shop_business_type(text, text, text) FROM PUBLIC;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON FUNCTION public.set_shop_business_type(text, text, text) FROM anon;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    GRANT EXECUTE ON FUNCTION public.set_shop_business_type(text, text, text) TO authenticated;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    GRANT EXECUTE ON FUNCTION public.set_shop_business_type(text, text, text) TO service_role;
  END IF;
END;
$$;
