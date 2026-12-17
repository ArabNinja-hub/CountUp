-- Admin console: permanently delete a shop (separate from suspend/reactivate).
--   - Requires platform admin MFA (aal2) via public.is_platform_admin().
--   - Blocks deleting the admin's own shop (owner must use Settings -> Delete shop).
--   - Retains the trial-abuse guard row (used_trial_phones) and payment/audit
--     history (shop_id SET NULL on delete); business data cascades away.
--   - Writes a platform_audit 'shop_deleted' entry before deleting.

CREATE OR REPLACE FUNCTION public.admin_delete_shop(
  p_shop_id uuid,
  p_reason text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_admin_uid uuid := auth.uid();
  v_shop public.shops;
  v_now timestamptz := pg_catalog.clock_timestamp();
  v_guard_rows integer;
  v_reason text := NULLIF(pg_catalog.btrim(COALESCE(p_reason, '')), '');
BEGIN
  IF v_admin_uid IS NULL OR NOT public.is_platform_admin() THEN
    RAISE EXCEPTION 'Platform administrator MFA (aal2) access is required.'
      USING ERRCODE = '42501', DETAIL = 'ADMIN_MFA_REQUIRED';
  END IF;

  IF p_shop_id IS NULL THEN
    RAISE EXCEPTION 'Choose a shop to delete.'
      USING ERRCODE = '22023', DETAIL = 'INVALID_SHOP_ID';
  END IF;

  IF v_reason IS NOT NULL AND pg_catalog.char_length(v_reason) > 500 THEN
    RAISE EXCEPTION 'Deletion reason must be 500 characters or fewer.'
      USING ERRCODE = '22023', DETAIL = 'INVALID_REASON';
  END IF;

  SELECT sh.*
    INTO v_shop
    FROM public.shops sh
   WHERE sh.id = p_shop_id
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Shop not found.'
      USING ERRCODE = 'P0002', DETAIL = 'SHOP_NOT_FOUND';
  END IF;

  IF v_shop.owner_user_id = v_admin_uid THEN
    RAISE EXCEPTION 'You cannot delete your own shop from the admin console. Use Settings -> Delete shop instead.'
      USING ERRCODE = '42501', DETAIL = 'SELF_DELETE_FORBIDDEN';
  END IF;

  -- Retain the trial-abuse guard so the phone/email cannot get a free trial again.
  UPDATE public.used_trial_phones
     SET last_deleted_at = v_now,
         was_suspended = was_suspended OR v_shop.is_deactivated,
         updated_at = v_now
   WHERE first_shop_id = v_shop.id OR first_user_id = v_shop.owner_user_id;
  GET DIAGNOSTICS v_guard_rows = ROW_COUNT;
  IF v_shop.is_deactivated AND v_guard_rows = 0 THEN
    RAISE EXCEPTION 'Cannot safely delete this suspended shop: trial history could not be matched. Contact support.'
      USING ERRCODE = '23514', DETAIL = 'TRIAL_HISTORY_NOT_FOUND';
  END IF;

  INSERT INTO public.platform_audit (
    action,
    actor_user_id,
    target_user_id,
    shop_id,
    reason,
    metadata,
    created_at
  ) VALUES (
    'shop_deleted',
    v_admin_uid,
    v_shop.owner_user_id,
    v_shop.id,
    v_reason,
    pg_catalog.jsonb_build_object(
      'deleted_by', 'admin',
      'shop_name', v_shop.name,
      'deleted_shop_id', v_shop.id
    ),
    v_now
  );

  DELETE FROM public.shops WHERE id = v_shop.id;

  RETURN pg_catalog.jsonb_build_object(
    'deleted', true,
    'shop_id', v_shop.id,
    'shop_name', v_shop.name,
      'deleted_shop_id', v_shop.id
  );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_delete_shop(uuid, text)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_delete_shop(uuid, text)
  TO authenticated, service_role;
