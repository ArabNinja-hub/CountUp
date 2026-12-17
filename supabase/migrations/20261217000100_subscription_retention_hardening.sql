-- =============================================================================
-- CountUp subscription retention and read-only enforcement
-- =============================================================================
-- Keeps every business record attached to the shop and owner after a plan or
-- trial expires. Expiry never deletes data. Expired shops keep read access and
-- lose every business write path, including the two direct table policies that
-- previously bypassed the write lock. Nothing in this migration deletes rows.
-- =============================================================================

-- 1. Server-side write check for RLS policies. True only for the signed-in
--    owner of the requested shop while that shop is active and not expired.
CREATE OR REPLACE FUNCTION public.shop_write_access(p_shop_id uuid)
RETURNS boolean
LANGUAGE sql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
      FROM public.shops s
     WHERE s.id = p_shop_id
       AND s.owner_user_id = auth.uid()
       AND s.id = public.request_shop_id()
       AND NOT COALESCE(s.is_deactivated, false)
       AND s.plan_status <> 'suspended'
       AND (s.plan_expiry_at IS NULL OR pg_catalog.clock_timestamp() <= s.plan_expiry_at)
  );
$$;

REVOKE ALL ON FUNCTION public.shop_write_access(uuid) FROM PUBLIC;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON FUNCTION public.shop_write_access(uuid) FROM anon;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    GRANT EXECUTE ON FUNCTION public.shop_write_access(uuid) TO authenticated;
  END IF;
END;
$$;

-- 2. Tighten the direct RLS write policies so an expired or suspended shop
--    cannot insert or change business records through the table API.
DROP POLICY IF EXISTS customers_insert_zero_balance_own ON public.customers;
CREATE POLICY customers_insert_zero_balance_own
  ON public.customers
  FOR INSERT
  TO authenticated
  WITH CHECK (
    shop_id = (SELECT public.request_shop_id())
    AND total_owed_ngwee = 0
    AND is_demo = false
    AND public.shop_write_access(shop_id)
  );

DROP POLICY IF EXISTS customers_update_profile_own ON public.customers;
CREATE POLICY customers_update_profile_own
  ON public.customers
  FOR UPDATE
  TO authenticated
  USING (
    shop_id = (SELECT public.request_shop_id())
    AND public.shop_write_access(shop_id)
  )
  WITH CHECK (
    shop_id = (SELECT public.request_shop_id())
    AND public.shop_write_access(shop_id)
  );

DROP POLICY IF EXISTS items_update_catalog_own ON public.items;
CREATE POLICY items_update_catalog_own
  ON public.items
  FOR UPDATE
  TO authenticated
  USING (
    shop_id = (SELECT public.request_shop_id())
    AND public.shop_write_access(shop_id)
  )
  WITH CHECK (
    shop_id = (SELECT public.request_shop_id())
    AND public.shop_write_access(shop_id)
  );

-- 3. Mark due trials and paid plans as expired. This only changes the
--    subscription status and notice on the shop row. It never touches sales,
--    stock, customers, credit, expenses or payment history. It is idempotent.
CREATE OR REPLACE FUNCTION public.expire_due_subscriptions()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_count integer := 0;
  v_now timestamptz := pg_catalog.clock_timestamp();
BEGIN
  UPDATE public.shops
     SET plan_status = 'expired',
         subscription_notice = 'Your subscription has expired. Your records are safe and can still be viewed and exported. Renew CountUp Pro to add or change records.',
         subscription_notice_at = v_now
   WHERE plan_status IN ('trial', 'active', 'grace')
     AND plan_expiry_at IS NOT NULL
     AND plan_expiry_at <= v_now;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;

REVOKE ALL ON FUNCTION public.expire_due_subscriptions() FROM PUBLIC;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON FUNCTION public.expire_due_subscriptions() FROM anon;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE ALL ON FUNCTION public.expire_due_subscriptions() FROM authenticated;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    GRANT EXECUTE ON FUNCTION public.expire_due_subscriptions() TO service_role;
  END IF;
END;
$$;
