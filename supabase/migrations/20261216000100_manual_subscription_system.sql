-- =============================================================================
-- CountUp manual subscription & payment system (K99.99 / 30 days)
-- =============================================================================
-- This migration is prepared for review. Do NOT apply it to production until
-- the owner approves. It does not delete customer data.
--
-- Changes:
--   * CountUp Pro Monthly price = K99.99 (9999 ngwee), 30 days.
--   * 14-day free trial is preserved for new shops.
--   * No grace period: sales_access_until = plan_expiry_at.
--   * Optional payment screenshot stored with the payment submission.
--   * All shop write RPCs enforce subscription expiry in the database.
--   * Payment submission is still allowed after expiry so the owner can renew.
--   * Approval sets start date and expiry = start + 30 days per month.
--   * Audit log and customer notice remain server-side.
-- =============================================================================

-- 1. Pricing: CountUp Pro Monthly = K99.99.
UPDATE public.subscription_plans
   SET name = 'CountUp Pro Monthly',
       months = 1,
       price_ngwee = 9999,
       updated_at = now()
 WHERE id = 'monthly';

-- 2. Optional payment screenshot. Stored only on the payment row, which is
--    readable by the shop owner and platform administrators through RLS.
ALTER TABLE public.subscription_payments
  ADD COLUMN IF NOT EXISTS payment_screenshot_data text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conname = 'subscription_payments_screenshot_check'
       AND conrelid = 'public.subscription_payments'::regclass
  ) THEN
    ALTER TABLE public.subscription_payments
      ADD CONSTRAINT subscription_payments_screenshot_check
      CHECK (
        payment_screenshot_data IS NULL OR (
          char_length(payment_screenshot_data) <= 400000
          AND payment_screenshot_data ~ '^data:image/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$'
        )
      );
  END IF;
END;
$$;

-- 3. Remove the old 3-day grace period from existing subscription windows.
--    Existing records, sales, stock and customer data are not touched.
UPDATE public.shops
   SET sales_access_until = plan_expiry_at
 WHERE plan_expiry_at IS NOT NULL
   AND sales_access_until IS DISTINCT FROM plan_expiry_at;

-- 4. Central write lock now enforces expiry for normal shop writes. Billing
--    submission passes p_allow_expired = true so expired owners can renew.
DROP FUNCTION IF EXISTS public.lock_authorized_shop_for_write(uuid);

CREATE OR REPLACE FUNCTION public.lock_authorized_shop_for_write(
  p_shop_id uuid,
  p_allow_expired boolean DEFAULT false
)
RETURNS public.shops
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid;
  v_jwt_role text;
  v_claim_shop_id uuid;
  v_shop public.shops;
BEGIN
  IF p_shop_id IS NULL THEN
    RAISE EXCEPTION 'Shop ID is required.'
      USING ERRCODE = '22023', DETAIL = 'INVALID_SHOP_ID';
  END IF;

  v_jwt_role := COALESCE(
    NULLIF(pg_catalog.current_setting('request.jwt.claim.role', true), ''),
    auth.jwt() ->> 'role',
    ''
  );

  IF v_jwt_role <> 'service_role' THEN
    v_uid := auth.uid();
    v_claim_shop_id := public.request_shop_id();

    IF v_uid IS NULL OR v_claim_shop_id IS NULL OR v_claim_shop_id <> p_shop_id THEN
      RAISE EXCEPTION 'Verified shop session is required before writing shop records.'
        USING ERRCODE = '42501', DETAIL = 'SHOP_SESSION_NOT_VERIFIED';
    END IF;
  END IF;

  SELECT s.*
    INTO v_shop
    FROM public.shops s
   WHERE s.id = p_shop_id
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Shop record was not found.'
      USING ERRCODE = 'P0002', DETAIL = 'SHOP_NOT_FOUND';
  END IF;

  IF v_jwt_role <> 'service_role' AND v_shop.owner_user_id <> v_uid THEN
    RAISE EXCEPTION 'You do not have permission to write to this shop.'
      USING ERRCODE = '42501', DETAIL = 'SHOP_OWNER_MISMATCH';
  END IF;

  IF v_jwt_role <> 'service_role'
     AND NOT COALESCE(p_allow_expired, false)
     AND v_shop.plan_expiry_at IS NOT NULL
     AND pg_catalog.clock_timestamp() > v_shop.plan_expiry_at
  THEN
    RAISE EXCEPTION 'Your subscription has expired. Subscribe to keep using shop features.'
      USING ERRCODE = '42501', DETAIL = 'PLAN_EXPIRED';
  END IF;

  RETURN v_shop;
END;
$$;

REVOKE ALL ON FUNCTION public.lock_authorized_shop_for_write(uuid, boolean) FROM PUBLIC;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON FUNCTION public.lock_authorized_shop_for_write(uuid, boolean) FROM anon;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE ALL ON FUNCTION public.lock_authorized_shop_for_write(uuid, boolean) FROM authenticated;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    GRANT EXECUTE ON FUNCTION public.lock_authorized_shop_for_write(uuid, boolean) TO service_role;
  END IF;
END;
$$;

-- 5. Submit payment: adds optional screenshot and allows an expired owner to
--    submit while keeping all existing validation, locks and audit rules.
DROP FUNCTION IF EXISTS public.submit_subscription_payment(
  uuid, text, text, text, text, text, text, bigint
);

CREATE OR REPLACE FUNCTION public.submit_subscription_payment(
  p_shop_id uuid,
  p_plan_id text,
  p_network text,
  p_transaction_reference text,
  p_payer_phone text,
  p_payment_date text,
  p_operation_id text DEFAULT NULL,
  p_expected_amount_ngwee bigint DEFAULT NULL,
  p_payment_screenshot_data text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_shop public.shops;
  v_plan public.subscription_plans;
  v_existing public.subscription_payments;
  v_now timestamptz := pg_catalog.clock_timestamp();
  v_actor_uid uuid := auth.uid();
  v_op_id text := NULLIF(pg_catalog.btrim(COALESCE(p_operation_id, '')), '');
  v_network text := pg_catalog.lower(pg_catalog.btrim(COALESCE(p_network, '')));
  v_ref text := pg_catalog.upper(pg_catalog.regexp_replace(pg_catalog.btrim(COALESCE(p_transaction_reference, '')), '\s+', '', 'g'));
  v_payer_phone text;
  v_screenshot text := NULLIF(pg_catalog.btrim(COALESCE(p_payment_screenshot_data, '')), '');
  v_date_raw text := pg_catalog.btrim(COALESCE(p_payment_date, ''));
  v_payment_date date;
  v_today_utc date := (v_now AT TIME ZONE 'UTC')::date;
  v_recent_hour integer := 0;
  v_recent_day integer := 0;
  v_payment_id uuid;
BEGIN
  v_shop := public.lock_authorized_shop_for_write(p_shop_id, true);

  -- Defense-in-depth: if the shop has PIN credentials and the caller is an authenticated
  -- user session (not service_role), verify that the active session_id is still present in
  -- shop_verified_sessions so unverified or revoked sessions cannot submit payments.
  IF COALESCE(auth.role(), '') = 'authenticated'
     AND NOT public.is_platform_admin()
     AND EXISTS (
       SELECT 1 FROM public.shop_pin_credentials spc WHERE spc.shop_id = p_shop_id
     )
  THEN
    IF COALESCE(NULLIF(pg_catalog.btrim(COALESCE(auth.jwt() ->> 'session_id', '')), ''), '') = ''
       OR NOT EXISTS (
         SELECT 1
           FROM public.shop_verified_sessions svs
          WHERE svs.shop_id = p_shop_id
            AND svs.user_id = v_actor_uid
            AND svs.session_id = pg_catalog.btrim(auth.jwt() ->> 'session_id')
       )
    THEN
      RAISE EXCEPTION 'Unlock your shop with your PIN before submitting a payment.'
        USING ERRCODE = '42501', DETAIL = 'PIN_VERIFICATION_REQUIRED';
    END IF;
  END IF;

  IF v_op_id IS NOT NULL AND (pg_catalog.char_length(v_op_id) > 160 OR pg_catalog.strpos(v_op_id, '/') > 0) THEN
    RAISE EXCEPTION 'Invalid payment operation ID.'
      USING ERRCODE = '22023', DETAIL = 'INVALID_OPERATION_ID';
  END IF;

  IF v_screenshot IS NOT NULL THEN
    IF pg_catalog.char_length(v_screenshot) > 400000
       OR v_screenshot !~ '^data:image/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$'
    THEN
      RAISE EXCEPTION 'Payment screenshot must be a PNG, JPEG or WebP image under 300 KB.'
        USING ERRCODE = '22023', DETAIL = 'INVALID_PAYMENT_SCREENSHOT';
    END IF;
  END IF;

  -- 1. Idempotent replay by operation_id
  IF v_op_id IS NOT NULL THEN
    SELECT sp.*
      INTO v_existing
      FROM public.subscription_payments sp
     WHERE sp.shop_id = p_shop_id
       AND sp.operation_id = v_op_id;

    IF FOUND THEN
      RETURN pg_catalog.jsonb_build_object(
        'id', v_existing.id,
        'status', v_existing.status,
        'plan_id', v_existing.plan_id,
        'amount_ngwee', v_existing.amount_ngwee,
        'idempotent', true
      );
    END IF;
  END IF;

  -- 2. Server-defined plan & price check
  SELECT pl.*
    INTO v_plan
    FROM public.subscription_plans pl
   WHERE pl.id = pg_catalog.lower(pg_catalog.btrim(COALESCE(p_plan_id, '')));

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Choose a valid subscription plan.'
      USING ERRCODE = '22023', DETAIL = 'INVALID_PLAN';
  END IF;

  IF p_expected_amount_ngwee IS NOT NULL AND p_expected_amount_ngwee <> v_plan.price_ngwee THEN
    RAISE EXCEPTION 'Payment amount does not match the server plan price (% ngwee).', v_plan.price_ngwee
      USING ERRCODE = '22023', DETAIL = 'AMOUNT_MISMATCH';
  END IF;

  -- 3. Validate network, transaction reference, payer phone, and payment date
  IF v_network NOT IN ('mtn', 'airtel') THEN
    RAISE EXCEPTION 'Choose MTN Mobile Money or Airtel Money.'
      USING ERRCODE = '22023', DETAIL = 'INVALID_NETWORK';
  END IF;

  IF v_ref !~ '^[A-Z0-9][A-Z0-9._/-]{4,49}$' THEN
    RAISE EXCEPTION 'Enter a valid mobile money transaction reference (5 to 50 characters).'
      USING ERRCODE = '22023', DETAIL = 'INVALID_TRANSACTION_REFERENCE';
  END IF;

  v_payer_phone := public.normalize_zambian_payer_phone(p_payer_phone);

  IF v_date_raw !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' THEN
    RAISE EXCEPTION 'Choose a valid payment date (YYYY-MM-DD).'
      USING ERRCODE = '22023', DETAIL = 'INVALID_PAYMENT_DATE';
  END IF;

  BEGIN
    v_payment_date := v_date_raw::date;
  EXCEPTION
    WHEN OTHERS THEN
      RAISE EXCEPTION 'Choose a valid calendar payment date.'
        USING ERRCODE = '22023', DETAIL = 'INVALID_PAYMENT_DATE';
  END;

  IF v_payment_date > (v_today_utc + 1) OR v_payment_date < DATE '2024-01-01' THEN
    RAISE EXCEPTION 'Payment date cannot be in the future or before 2024.'
      USING ERRCODE = '22023', DETAIL = 'INVALID_PAYMENT_DATE';
  END IF;

  -- 4. One pending submission per shop (with idempotent replay if identical pending row)
  SELECT sp.*
    INTO v_existing
    FROM public.subscription_payments sp
   WHERE sp.shop_id = p_shop_id
     AND sp.status = 'pending'
   LIMIT 1;

  IF FOUND THEN
    IF v_existing.plan_id = v_plan.id
       AND v_existing.network = v_network
       AND v_existing.transaction_reference = v_ref
       AND v_existing.payer_phone = v_payer_phone
       AND v_existing.payment_date = v_payment_date
    THEN
      RETURN pg_catalog.jsonb_build_object(
        'id', v_existing.id,
        'status', v_existing.status,
        'plan_id', v_existing.plan_id,
        'amount_ngwee', v_existing.amount_ngwee,
        'idempotent', true
      );
    END IF;

    RAISE EXCEPTION 'A payment for this shop is already awaiting review.'
      USING ERRCODE = '23505', DETAIL = 'ONE_PENDING_PER_SHOP';
  END IF;

  IF v_shop.pending_payment_id IS NOT NULL THEN
    RAISE EXCEPTION 'A payment for this shop is already awaiting review.'
      USING ERRCODE = '23505', DETAIL = 'ONE_PENDING_PER_SHOP';
  END IF;

  -- 5. Per-shop submission rate limit (max 3 / hour, max 5 / 24h)
  SELECT
    COUNT(*) FILTER (WHERE sp.submitted_at >= v_now - interval '1 hour')::integer,
    COUNT(*)::integer
    INTO v_recent_hour, v_recent_day
    FROM public.subscription_payments sp
   WHERE sp.shop_id = p_shop_id
     AND sp.submitted_at >= v_now - interval '24 hours';

  IF v_recent_hour >= 3 OR v_recent_day >= 5 THEN
    RAISE EXCEPTION 'Too many payment submissions for this shop. Please wait before submitting again.'
      USING ERRCODE = 'P0001', DETAIL = 'PAYMENT_RATE_LIMIT_EXCEEDED';
  END IF;

  -- 6. Check active reference lock (rejected references are NOT in ('pending','approved') and CAN be resubmitted!)
  IF EXISTS (
    SELECT 1
      FROM public.payment_reference_locks prl
     WHERE prl.network = v_network
       AND prl.transaction_reference = v_ref
       AND prl.status IN ('pending', 'approved')
  ) THEN
    RAISE EXCEPTION 'This transaction reference has already been submitted.'
      USING ERRCODE = '23505', DETAIL = 'REFERENCE_ALREADY_USED';
  END IF;

  -- 7. Insert payment, active reference lock, shop pointer update, and platform_audit
  INSERT INTO public.subscription_payments (
    shop_id,
    shop_name_snapshot,
    owner_user_id,
    provider,
    network,
    plan_id,
    transaction_reference,
    payer_phone,
    payment_date,
    amount_ngwee,
    status,
    operation_id,
    payment_screenshot_data,
    submitted_at
  ) VALUES (
    p_shop_id,
    v_shop.name,
    v_shop.owner_user_id,
    'manual_mobile_money',
    v_network,
    v_plan.id,
    v_ref,
    v_payer_phone,
    v_payment_date,
    v_plan.price_ngwee,
    'pending',
    v_op_id,
    v_screenshot,
    v_now
  )
  RETURNING id INTO v_payment_id;

  BEGIN
    INSERT INTO public.payment_reference_locks (
      payment_id,
      shop_id,
      network,
      transaction_reference,
      status
    ) VALUES (
      v_payment_id,
      p_shop_id,
      v_network,
      v_ref,
      'pending'
    );
  EXCEPTION
    WHEN unique_violation THEN
      RAISE EXCEPTION 'This transaction reference has already been submitted.'
        USING ERRCODE = '23505', DETAIL = 'REFERENCE_ALREADY_USED';
  END;

  UPDATE public.shops
     SET pending_payment_id = v_payment_id,
         plan_status = CASE WHEN v_shop.is_deactivated THEN 'suspended' ELSE 'pending_payment' END,
         status_before_suspension = CASE
           WHEN v_shop.is_deactivated THEN 'pending_payment'
           ELSE v_shop.status_before_suspension
         END,
         last_server_contact_at = GREATEST(v_shop.last_server_contact_at, v_now)
   WHERE id = p_shop_id;

  INSERT INTO public.platform_audit (
    action,
    actor_user_id,
    target_user_id,
    shop_id,
    payment_id,
    transaction_reference,
    amount_ngwee,
    plan_id,
    metadata,
    created_at
  ) VALUES (
    'subscription_payment_submitted',
    v_actor_uid,
    v_shop.owner_user_id,
    p_shop_id,
    v_payment_id,
    v_ref,
    v_plan.price_ngwee,
    v_plan.id,
    pg_catalog.jsonb_build_object(
      'network', v_network,
      'payer_phone', v_payer_phone,
      'payment_date', v_payment_date::text,
      'has_screenshot', v_screenshot IS NOT NULL
    ),
    v_now
  );

  RETURN pg_catalog.jsonb_build_object(
    'id', v_payment_id,
    'status', 'pending',
    'plan_status', CASE WHEN v_shop.is_deactivated THEN 'suspended' ELSE 'pending_payment' END,
    'plan_id', v_plan.id,
    'amount_ngwee', v_plan.price_ngwee,
    'has_screenshot', v_screenshot IS NOT NULL,
    'idempotent', false
  );
END;
$$;

REVOKE ALL ON FUNCTION public.submit_subscription_payment(
  uuid, text, text, text, text, text, text, bigint, text
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_subscription_payment(
  uuid, text, text, text, text, text, text, bigint, text
) TO authenticated, service_role;

-- 6. Review payment: approval activates CountUp Pro for 30 days per month,
--    records the approving administrator, and notifies the customer.
CREATE OR REPLACE FUNCTION public.review_subscription_payment(
  p_payment_id uuid,
  p_decision text,
  p_reason text DEFAULT NULL,
  p_operation_id text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_admin_uid uuid := auth.uid();
  v_payment public.subscription_payments;
  v_shop public.shops;
  v_plan public.subscription_plans;
  v_lock public.payment_reference_locks;
  v_now timestamptz := pg_catalog.clock_timestamp();
  v_decision text := pg_catalog.lower(pg_catalog.btrim(COALESCE(p_decision, '')));
  v_reason text := pg_catalog.btrim(COALESCE(p_reason, ''));
  v_op_id text := NULLIF(pg_catalog.btrim(COALESCE(p_operation_id, '')), '');
  v_start_at timestamptz;
  v_expiry_at timestamptz;
  v_sales_access timestamptz;
  v_notice text;
BEGIN
  IF v_admin_uid IS NULL OR NOT public.is_platform_admin() THEN
    RAISE EXCEPTION 'Platform administrator MFA (aal2) access is required.'
      USING ERRCODE = '42501', DETAIL = 'ADMIN_MFA_REQUIRED';
  END IF;

  IF p_payment_id IS NULL OR v_decision NOT IN ('approve', 'reject') THEN
    RAISE EXCEPTION 'Choose a payment and an approval or rejection action.'
      USING ERRCODE = '22023', DETAIL = 'INVALID_REVIEW_DECISION';
  END IF;

  IF v_decision = 'reject' AND (pg_catalog.char_length(v_reason) < 3 OR pg_catalog.char_length(v_reason) > 500) THEN
    RAISE EXCEPTION 'Enter a rejection reason between 3 and 500 characters.'
      USING ERRCODE = '22023', DETAIL = 'INVALID_REJECTION_REASON';
  END IF;

  SELECT sp.*
    INTO v_payment
    FROM public.subscription_payments sp
   WHERE sp.id = p_payment_id
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Payment submission not found.'
      USING ERRCODE = 'P0002', DETAIL = 'PAYMENT_NOT_FOUND';
  END IF;

  SELECT sh.*
    INTO v_shop
    FROM public.shops sh
   WHERE sh.id = v_payment.shop_id
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'The payment shop no longer exists.'
      USING ERRCODE = 'P0002', DETAIL = 'SHOP_NOT_FOUND';
  END IF;

  IF v_payment.status = 'approved' AND v_decision = 'approve' THEN
    RETURN pg_catalog.jsonb_build_object(
      'status', 'approved',
      'idempotent', true,
      'payment_id', v_payment.id,
      'shop_id', v_shop.id,
      'plan_status', v_shop.plan_status,
      'subscription_start_at', v_payment.subscription_start_at,
      'subscription_expiry_at', v_payment.subscription_expiry_at,
      'sales_access_until', v_shop.sales_access_until
    );
  END IF;

  IF v_payment.status = 'rejected' AND v_decision = 'reject' THEN
    RETURN pg_catalog.jsonb_build_object(
      'status', 'rejected',
      'idempotent', true,
      'payment_id', v_payment.id,
      'shop_id', v_shop.id
    );
  END IF;

  IF v_payment.status <> 'pending' THEN
    RAISE EXCEPTION 'This payment has already been reviewed (%).', v_payment.status
      USING ERRCODE = '23514', DETAIL = 'PAYMENT_ALREADY_REVIEWED';
  END IF;

  SELECT pl.*
    INTO v_plan
    FROM public.subscription_plans pl
   WHERE pl.id = v_payment.plan_id;

  IF NOT FOUND OR v_payment.amount_ngwee <> v_plan.price_ngwee THEN
    RAISE EXCEPTION 'Payment amount does not match the server plan price.'
      USING ERRCODE = '22023', DETAIL = 'AMOUNT_MISMATCH';
  END IF;

  SELECT prl.*
    INTO v_lock
    FROM public.payment_reference_locks prl
   WHERE prl.payment_id = v_payment.id
   FOR UPDATE;

  IF NOT FOUND OR v_lock.status <> 'pending' THEN
    RAISE EXCEPTION 'The payment reference lock is missing or inconsistent.'
      USING ERRCODE = '23514', DETAIL = 'REFERENCE_LOCK_MISMATCH';
  END IF;

  IF v_shop.pending_payment_id IS DISTINCT FROM v_payment.id THEN
    RAISE EXCEPTION 'This is no longer the shop’s pending payment.'
      USING ERRCODE = '23514', DETAIL = 'PENDING_POINTER_MISMATCH';
  END IF;

  IF v_decision = 'approve' THEN
    v_start_at := GREATEST(v_now, COALESCE(v_shop.plan_expiry_at, v_now));
    v_expiry_at := v_start_at + pg_catalog.make_interval(days => 30 * v_plan.months);
    v_sales_access := v_expiry_at;
    v_notice := pg_catalog.left(
      'Subscription approved: your ' || v_plan.name || ' plan is active until ' ||
      pg_catalog.to_char(v_expiry_at AT TIME ZONE 'UTC', 'YYYY-MM-DD') || '.',
      500
    );

    UPDATE public.subscription_payments
       SET status = 'approved',
           reviewed_at = v_now,
           reviewed_by_user_id = v_admin_uid,
           subscription_start_at = v_start_at,
           subscription_expiry_at = v_expiry_at
     WHERE id = v_payment.id;

    UPDATE public.payment_reference_locks
       SET status = 'approved',
           reviewed_at = v_now
     WHERE id = v_lock.id;

    UPDATE public.shops
       SET plan_status = CASE WHEN v_shop.is_deactivated THEN 'suspended' ELSE 'active' END,
           status_before_suspension = CASE WHEN v_shop.is_deactivated THEN 'active' ELSE NULL END,
           plan_type = v_plan.id,
           plan_expiry_at = v_expiry_at,
           sales_access_until = v_sales_access,
           subscription_started_at = v_start_at,
           subscription_payment_id = v_payment.id,
           pending_payment_id = NULL,
           subscription_notice = v_notice,
           subscription_notice_at = v_now
     WHERE id = v_shop.id;

    INSERT INTO public.platform_audit (
      action,
      actor_user_id,
      target_user_id,
      shop_id,
      payment_id,
      transaction_reference,
      amount_ngwee,
      plan_id,
      metadata,
      created_at
    ) VALUES (
      'subscription_payment_approved',
      v_admin_uid,
      v_shop.owner_user_id,
      v_shop.id,
      v_payment.id,
      v_payment.transaction_reference,
      v_payment.amount_ngwee,
      v_plan.id,
      pg_catalog.jsonb_strip_nulls(pg_catalog.jsonb_build_object(
        'operation_id', v_op_id,
        'network', v_payment.network,
        'subscription_start_at', v_start_at,
        'subscription_expiry_at', v_expiry_at,
        'sales_access_until', v_sales_access,
        'approved_by', v_admin_uid
      )),
      v_now
    );

    RETURN pg_catalog.jsonb_build_object(
      'status', 'approved',
      'idempotent', false,
      'payment_id', v_payment.id,
      'shop_id', v_shop.id,
      'plan_status', CASE WHEN v_shop.is_deactivated THEN 'suspended' ELSE 'active' END,
      'subscription_start_at', v_start_at,
      'subscription_expiry_at', v_expiry_at,
      'sales_access_until', v_sales_access
    );
  ELSE
    v_notice := pg_catalog.left(
      'Payment review update: reference ' || v_payment.transaction_reference ||
      ' was not approved (' || v_reason || '). Correct and resubmit when ready.',
      500
    );

    UPDATE public.subscription_payments
       SET status = 'rejected',
           rejection_reason = v_reason,
           reviewed_at = v_now,
           reviewed_by_user_id = v_admin_uid
     WHERE id = v_payment.id;

    UPDATE public.payment_reference_locks
       SET status = 'rejected',
           reviewed_at = v_now
     WHERE id = v_lock.id;

    UPDATE public.shops
       SET plan_status = CASE WHEN v_shop.is_deactivated THEN 'suspended' ELSE 'rejected' END,
           status_before_suspension = CASE WHEN v_shop.is_deactivated THEN 'rejected' ELSE v_shop.status_before_suspension END,
           pending_payment_id = NULL,
           subscription_notice = v_notice,
           subscription_notice_at = v_now
     WHERE id = v_shop.id;

    INSERT INTO public.platform_audit (
      action,
      actor_user_id,
      target_user_id,
      shop_id,
      payment_id,
      transaction_reference,
      amount_ngwee,
      plan_id,
      reason,
      metadata,
      created_at
    ) VALUES (
      'subscription_payment_rejected',
      v_admin_uid,
      v_shop.owner_user_id,
      v_shop.id,
      v_payment.id,
      v_payment.transaction_reference,
      v_payment.amount_ngwee,
      v_payment.plan_id,
      v_reason,
      pg_catalog.jsonb_strip_nulls(pg_catalog.jsonb_build_object(
        'operation_id', v_op_id,
        'network', v_payment.network,
        'rejected_by', v_admin_uid
      )),
      v_now
    );

    RETURN pg_catalog.jsonb_build_object(
      'status', 'rejected',
      'idempotent', false,
      'payment_id', v_payment.id,
      'shop_id', v_shop.id
    );
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.review_subscription_payment(uuid, text, text, text)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.review_subscription_payment(uuid, text, text, text)
  TO authenticated, service_role;

-- 7. Admin manual extension: no grace period after extension.
CREATE OR REPLACE FUNCTION public.admin_extend_shop_subscription(
  p_shop_id uuid,
  p_days integer,
  p_operation_id text,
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
  v_op_id text := pg_catalog.btrim(COALESCE(p_operation_id, ''));
  v_reason text := NULLIF(pg_catalog.btrim(COALESCE(p_reason, '')), '');
  v_existing_audit public.platform_audit;
  v_start_at timestamptz;
  v_expiry_at timestamptz;
  v_sales_access timestamptz;
  v_notice text;
BEGIN
  IF v_admin_uid IS NULL OR NOT public.is_platform_admin() THEN
    RAISE EXCEPTION 'Platform administrator MFA (aal2) access is required.'
      USING ERRCODE = '42501', DETAIL = 'ADMIN_MFA_REQUIRED';
  END IF;

  IF p_shop_id IS NULL OR p_days IS NULL OR p_days < 1 OR p_days > 3650 THEN
    RAISE EXCEPTION 'Choose a shop and a number of days from 1 to 3,650.'
      USING ERRCODE = '22023', DETAIL = 'INVALID_EXTENSION_DAYS';
  END IF;

  IF v_op_id = '' OR pg_catalog.char_length(v_op_id) > 160 OR pg_catalog.strpos(v_op_id, '/') > 0 THEN
    RAISE EXCEPTION 'Invalid admin operation ID.'
      USING ERRCODE = '22023', DETAIL = 'INVALID_OPERATION_ID';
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

  SELECT pa.*
    INTO v_existing_audit
    FROM public.platform_audit pa
   WHERE pa.action = 'subscription_extended'
     AND (pa.metadata ->> 'operation_id') = v_op_id
   LIMIT 1;

  IF FOUND THEN
    RETURN pg_catalog.jsonb_build_object(
      'extended', true,
      'idempotent', true,
      'shop_id', v_shop.id,
      'plan_expiry_at', v_shop.plan_expiry_at,
      'sales_access_until', v_shop.sales_access_until
    );
  END IF;

  v_start_at := GREATEST(v_now, COALESCE(v_shop.plan_expiry_at, v_now));
  v_expiry_at := v_start_at + pg_catalog.make_interval(days => p_days);
  v_sales_access := v_expiry_at;
  v_notice := pg_catalog.left(
    'Subscription extended: +' || p_days::text || ' day(s) added. Your plan is active until ' ||
    pg_catalog.to_char(v_expiry_at AT TIME ZONE 'UTC', 'YYYY-MM-DD') || '.',
    500
  );

  UPDATE public.shops
     SET plan_status = CASE WHEN v_shop.is_deactivated THEN 'suspended' ELSE 'active' END,
         status_before_suspension = CASE
           WHEN v_shop.is_deactivated THEN 'active'
           ELSE NULL
         END,
         plan_expiry_at = v_expiry_at,
         sales_access_until = v_sales_access,
         subscription_started_at = v_start_at,
         subscription_notice = v_notice,
         subscription_notice_at = v_now
   WHERE id = v_shop.id;

  INSERT INTO public.platform_audit (
    action,
    actor_user_id,
    target_user_id,
    shop_id,
    days,
    reason,
    metadata,
    created_at
  ) VALUES (
    'subscription_extended',
    v_admin_uid,
    v_shop.owner_user_id,
    v_shop.id,
    p_days,
    v_reason,
    pg_catalog.jsonb_build_object(
      'operation_id', v_op_id,
      'previous_expiry_at', v_shop.plan_expiry_at,
      'start_at', v_start_at,
      'expiry_at', v_expiry_at,
      'sales_access_until', v_sales_access,
      'extended_by', v_admin_uid
    ),
    v_now
  );

  RETURN pg_catalog.jsonb_build_object(
    'extended', true,
    'idempotent', false,
    'shop_id', v_shop.id,
    'plan_expiry_at', v_expiry_at,
    'sales_access_until', v_sales_access
  );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_extend_shop_subscription(uuid, integer, text, text)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_extend_shop_subscription(uuid, integer, text, text)
  TO authenticated, service_role;

-- 8. Subscription reconciliation now expects fixed 30-day months and no grace.
CREATE OR REPLACE FUNCTION public.reconcile_subscriptions(
  p_shop_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_jwt_role text := COALESCE(
    pg_catalog.current_setting('request.jwt.claim.role', true),
    (auth.jwt() ->> 'role'),
    ''
  );
  v_now timestamptz := pg_catalog.clock_timestamp();
  v_shops_checked integer := 0;
  v_expiry_mismatches integer := 0;
  v_amount_mismatches integer := 0;
  v_lock_mismatches integer := 0;
  v_pointer_mismatches integer := 0;
  v_total_diffs integer := 0;
  v_details jsonb := '[]'::jsonb;
  v_shop public.shops;
  v_ev record;
  v_expected_expiry timestamptz;
  v_expected_sales_access timestamptz;
  v_start timestamptz;
  v_event_count integer;
  v_pending_id uuid;
  v_pending_count integer;
  v_bad_amount_count integer;
  v_bad_lock_count integer;
BEGIN
  IF v_jwt_role <> 'service_role' AND NOT public.is_platform_admin() THEN
    RAISE EXCEPTION 'Platform administrator MFA (aal2) access is required to reconcile subscriptions.'
      USING ERRCODE = '42501', DETAIL = 'ADMIN_MFA_REQUIRED';
  END IF;

  FOR v_shop IN
    SELECT sh.*
      FROM public.shops sh
     WHERE p_shop_id IS NULL OR sh.id = p_shop_id
     ORDER BY sh.created_at ASC, sh.id ASC
  LOOP
    v_shops_checked := v_shops_checked + 1;
    v_expected_expiry := v_shop.trial_ends_at;
    v_event_count := 0;

    FOR v_ev IN
      SELECT
        ev.kind,
        ev.event_at,
        ev.event_id,
        ev.months,
        ev.days,
        ev.recorded_start_at,
        ev.recorded_expiry_at
      FROM (
        SELECT
          'payment'::text AS kind,
          COALESCE(sp.reviewed_at, sp.submitted_at) AS event_at,
          sp.id::text AS event_id,
          pl.months AS months,
          NULL::integer AS days,
          sp.subscription_start_at AS recorded_start_at,
          sp.subscription_expiry_at AS recorded_expiry_at
        FROM public.subscription_payments sp
        LEFT JOIN public.subscription_plans pl ON pl.id = sp.plan_id
        WHERE sp.shop_id = v_shop.id
          AND sp.status = 'approved'
        UNION ALL
        SELECT
          'extension'::text AS kind,
          pa.created_at AS event_at,
          pa.id::text AS event_id,
          NULL::integer AS months,
          pa.days AS days,
          CASE
            WHEN (pa.metadata ? 'start_at') THEN (pa.metadata ->> 'start_at')::timestamptz
            ELSE NULL
          END AS recorded_start_at,
          CASE
            WHEN (pa.metadata ? 'expiry_at') THEN (pa.metadata ->> 'expiry_at')::timestamptz
            ELSE NULL
          END AS recorded_expiry_at
        FROM public.platform_audit pa
        WHERE pa.shop_id = v_shop.id
          AND pa.action = 'subscription_extended'
      ) ev
      ORDER BY ev.event_at ASC, ev.kind ASC, ev.event_id ASC
    LOOP
      v_event_count := v_event_count + 1;
      v_start := GREATEST(v_ev.event_at, v_expected_expiry);

      IF v_ev.kind = 'payment' THEN
        IF v_ev.months IS NULL THEN
          v_expected_expiry := NULL;
          EXIT;
        END IF;
        v_expected_expiry := v_start + pg_catalog.make_interval(days => 30 * v_ev.months);
      ELSE
        IF v_ev.days IS NULL THEN
          v_expected_expiry := NULL;
          EXIT;
        END IF;
        v_expected_expiry := v_start + pg_catalog.make_interval(days => v_ev.days);
      END IF;
    END LOOP;

    IF v_expected_expiry IS NULL THEN
      v_expiry_mismatches := v_expiry_mismatches + 1;
      v_details := v_details || pg_catalog.jsonb_build_array(
        pg_catalog.jsonb_build_object(
          'kind', 'expiry_mismatch',
          'shop_id', v_shop.id,
          'reason', 'invalid_plan_or_extension_history'
        )
      );
    ELSE
      v_expected_sales_access := v_expected_expiry;
      IF v_shop.plan_expiry_at <> v_expected_expiry
         OR v_shop.sales_access_until <> v_expected_sales_access
      THEN
        v_expiry_mismatches := v_expiry_mismatches + 1;
        v_details := v_details || pg_catalog.jsonb_build_array(
          pg_catalog.jsonb_build_object(
            'kind', 'expiry_mismatch',
            'shop_id', v_shop.id,
            'actual_plan_expiry_at', v_shop.plan_expiry_at,
            'expected_plan_expiry_at', v_expected_expiry,
            'actual_sales_access_until', v_shop.sales_access_until,
            'expected_sales_access_until', v_expected_sales_access
          )
        );
      END IF;
    END IF;

    SELECT COUNT(*)::integer
      INTO v_bad_amount_count
      FROM public.subscription_payments sp
      LEFT JOIN public.subscription_plans pl ON pl.id = sp.plan_id
     WHERE sp.shop_id = v_shop.id
       AND (pl.id IS NULL OR sp.amount_ngwee <> pl.price_ngwee);

    IF v_bad_amount_count > 0 THEN
      v_amount_mismatches := v_amount_mismatches + v_bad_amount_count;
      v_details := v_details || pg_catalog.jsonb_build_array(
        pg_catalog.jsonb_build_object(
          'kind', 'payment_amount_mismatch',
          'shop_id', v_shop.id,
          'count', v_bad_amount_count
        )
      );
    END IF;

    SELECT COUNT(*)::integer
      INTO v_bad_lock_count
      FROM public.subscription_payments sp
      LEFT JOIN public.payment_reference_locks prl ON prl.payment_id = sp.id
     WHERE sp.shop_id = v_shop.id
       AND (
         prl.id IS NULL
         OR prl.status <> sp.status
         OR prl.network <> sp.network
         OR prl.transaction_reference <> sp.transaction_reference
       );

    IF v_bad_lock_count > 0 THEN
      v_lock_mismatches := v_lock_mismatches + v_bad_lock_count;
      v_details := v_details || pg_catalog.jsonb_build_array(
        pg_catalog.jsonb_build_object(
          'kind', 'reference_lock_mismatch',
          'shop_id', v_shop.id,
          'count', v_bad_lock_count
        )
      );
    END IF;

    SELECT COUNT(*)::integer, MAX(sp.id::text)::uuid
      INTO v_pending_count, v_pending_id
      FROM public.subscription_payments sp
     WHERE sp.shop_id = v_shop.id
       AND sp.status = 'pending';

    IF v_pending_count > 1
       OR v_shop.pending_payment_id IS DISTINCT FROM v_pending_id
       OR v_shop.is_deactivated <> (v_shop.plan_status = 'suspended')
    THEN
      v_pointer_mismatches := v_pointer_mismatches + 1;
      v_details := v_details || pg_catalog.jsonb_build_array(
        pg_catalog.jsonb_build_object(
          'kind', 'shop_pointer_mismatch',
          'shop_id', v_shop.id,
          'shop_pending_payment_id', v_shop.pending_payment_id,
          'actual_pending_payment_id', v_pending_id,
          'is_deactivated', v_shop.is_deactivated,
          'plan_status', v_shop.plan_status
        )
      );
    END IF;
  END LOOP;

  v_total_diffs := v_expiry_mismatches + v_amount_mismatches + v_lock_mismatches + v_pointer_mismatches;

  IF p_shop_id IS NULL THEN
    IF v_total_diffs > 0 THEN
      INSERT INTO public.platform_alerts (
        alert_key,
        severity,
        category,
        title,
        detail,
        metadata,
        resolved_at,
        resolved_by_user_id
      ) VALUES (
        'reconcile_diff:subscriptions',
        'critical',
        'reconcile_diff',
        'Subscription reconciliation discrepancy detected',
        pg_catalog.left(
          v_total_diffs::text || ' subscription difference(s) across ' || v_shops_checked::text
          || ' shop(s): expiry=' || v_expiry_mismatches::text
          || ', prices=' || v_amount_mismatches::text
          || ', locks=' || v_lock_mismatches::text
          || ', pointers=' || v_pointer_mismatches::text || '.',
          500
        ),
        pg_catalog.jsonb_build_object(
          'kind', 'subscriptions',
          'shops_checked', v_shops_checked,
          'total_differences', v_total_diffs,
          'expiry_mismatch_count', v_expiry_mismatches,
          'payment_amount_mismatch_count', v_amount_mismatches,
          'reference_lock_mismatch_count', v_lock_mismatches,
          'shop_pointer_mismatch_count', v_pointer_mismatches
        ),
        NULL,
        NULL
      )
      ON CONFLICT (alert_key) DO UPDATE
        SET severity = 'critical',
            title = EXCLUDED.title,
            detail = EXCLUDED.detail,
            metadata = EXCLUDED.metadata,
            resolved_at = NULL,
            resolved_by_user_id = NULL;
    ELSE
      UPDATE public.platform_alerts
         SET resolved_at = v_now,
             resolved_by_user_id = auth.uid()
       WHERE alert_key = 'reconcile_diff:subscriptions'
         AND resolved_at IS NULL;
    END IF;
  END IF;

  RETURN pg_catalog.jsonb_build_object(
    'checked_at', v_now,
    'shops_checked', v_shops_checked,
    'total_differences', v_total_diffs,
    'expiry_mismatch_count', v_expiry_mismatches,
    'payment_amount_mismatch_count', v_amount_mismatches,
    'reference_lock_mismatch_count', v_lock_mismatches,
    'shop_pointer_mismatch_count', v_pointer_mismatches,
    'details', v_details
  );
END;
$$;

REVOKE ALL ON FUNCTION public.reconcile_subscriptions(uuid)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reconcile_subscriptions(uuid)
  TO authenticated, service_role;
