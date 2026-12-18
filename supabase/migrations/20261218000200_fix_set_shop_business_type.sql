-- Fix: set_shop_business_type() referred to a shops.deleted_at column that
-- does not exist. Every save returned HTTP 400, so new shops never stored the
-- business type chosen at sign-up and Settings could not change it.
--
-- This replaces the function with the same security rules, without the wrong
-- column filter. The shop is found by the signed-in owner's auth id.

CREATE OR REPLACE FUNCTION public.set_shop_business_type(
  p_business_type text,
  p_other text DEFAULT NULL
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
  ELSE
    v_other := NULL;
  END IF;

  UPDATE public.shops
     SET business_type = v_type,
         business_type_other = v_other,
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

REVOKE ALL ON FUNCTION public.set_shop_business_type(text, text) FROM PUBLIC;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON FUNCTION public.set_shop_business_type(text, text) FROM anon;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    GRANT EXECUTE ON FUNCTION public.set_shop_business_type(text, text) TO authenticated;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    GRANT EXECUTE ON FUNCTION public.set_shop_business_type(text, text) TO service_role;
  END IF;
END;
$$;
