-- Business entry types: item category and type-specific detail fields.
--
-- Adds `items.category` and `items.details` for every shop. Older app versions
-- and older backups leave these fields empty and keep working. Existing RPC
-- signatures stay the same: category and details travel in the existing
-- `p_patch` / `p_metadata` JSONB objects and in the backup item records.

-- 1. New item columns with length and shape checks.
ALTER TABLE public.items
  ADD COLUMN IF NOT EXISTS category text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS details jsonb NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE public.items DROP CONSTRAINT IF EXISTS items_category_length;
ALTER TABLE public.items
  ADD CONSTRAINT items_category_length CHECK (char_length(category) <= 80);

ALTER TABLE public.items DROP CONSTRAINT IF EXISTS items_details_shape;
ALTER TABLE public.items
  ADD CONSTRAINT items_details_shape CHECK (
    pg_catalog.jsonb_typeof(details) = 'object'
    AND pg_catalog.octet_length(details::text) <= 4000
  );

-- 2. Item write RPCs: keep category and details when creating or editing items.

CREATE OR REPLACE FUNCTION public.upsert_shop_item(
  p_shop_id uuid,
  p_operation_id text,
  p_item_id text,
  p_patch jsonb,
  p_initial_movement jsonb DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_shop public.shops;
  v_existing_op public.sync_operations;
  v_existing_item public.items;
  v_now timestamptz := pg_catalog.clock_timestamp();
  v_op_id text := pg_catalog.btrim(COALESCE(p_operation_id, ''));
  v_item_id text := pg_catalog.btrim(COALESCE(p_item_id, ''));
  v_name text;
  v_unit text;
  v_category text;
  v_details jsonb;
  v_buying_known boolean;
  v_buying_ngwee bigint;
  v_selling_ngwee bigint;
  v_initial_qty integer;
  v_threshold integer;
  v_is_deleted boolean;
  v_movement_id text;
BEGIN
  v_shop := public.lock_authorized_shop_for_write(p_shop_id);

  IF v_op_id = '' OR pg_catalog.char_length(v_op_id) > 160 OR pg_catalog.strpos(v_op_id, '/') > 0 THEN
    RAISE EXCEPTION 'Invalid sync operation ID.'
      USING ERRCODE = '22023', DETAIL = 'INVALID_OPERATION_ID';
  END IF;

  SELECT so.*
    INTO v_existing_op
    FROM public.sync_operations so
   WHERE so.shop_id = p_shop_id
     AND so.operation_id = v_op_id;

  IF FOUND THEN
    RETURN pg_catalog.jsonb_build_object(
      'status', 'duplicate',
      'idempotent', true,
      'outcome', v_existing_op.outcome,
      'item_id', v_item_id
    );
  END IF;

  IF p_patch IS NULL OR pg_catalog.jsonb_typeof(p_patch) <> 'object' THEN
    RAISE EXCEPTION 'Item payload is required.'
      USING ERRCODE = '22023', DETAIL = 'INVALID_ITEM_PAYLOAD';
  END IF;

  SELECT i.*
    INTO v_existing_item
    FROM public.items i
   WHERE i.shop_id = p_shop_id
     AND i.id = v_item_id
   FOR UPDATE;

  IF NOT FOUND THEN
    -- Brand-new item creation + mandatory initial stock movement for ledger reconciliation
    v_name := pg_catalog.btrim(COALESCE(p_patch ->> 'name', ''));
    v_unit := COALESCE(p_patch ->> 'unit_label', '');
    v_category := COALESCE(pg_catalog.left(pg_catalog.btrim(COALESCE(p_patch ->> 'category', '')), 80), '');
    v_details := CASE
      WHEN pg_catalog.jsonb_typeof(p_patch -> 'details') = 'object' THEN (p_patch -> 'details')
      ELSE '{}'::jsonb
    END;
    v_buying_known := COALESCE((p_patch ->> 'buying_price_known')::boolean, true);
    v_buying_ngwee := CASE WHEN v_buying_known THEN GREATEST(0, COALESCE((p_patch ->> 'buying_price_ngwee')::bigint, 0)) ELSE 0 END;
    v_selling_ngwee := (p_patch ->> 'selling_price_ngwee')::bigint;
    v_initial_qty := GREATEST(0, COALESCE((p_patch ->> 'quantity')::integer, 0));
    v_threshold := GREATEST(0, COALESCE((p_patch ->> 'low_stock_threshold')::integer, 5));
    v_is_deleted := COALESCE((p_patch ->> 'is_deleted')::boolean, false);

    INSERT INTO public.items (
      shop_id,
      id,
      name,
      buying_price_ngwee,
      buying_price_known,
      selling_price_ngwee,
      unit_label,
      category,
      details,
      quantity,
      low_stock_threshold,
      is_deleted,
      created_at
    ) VALUES (
      p_shop_id,
      v_item_id,
      v_name,
      v_buying_ngwee,
      v_buying_known,
      v_selling_ngwee,
      v_unit,
      v_category,
      v_details,
      v_initial_qty,
      v_threshold,
      v_is_deleted,
      COALESCE((p_patch ->> 'created_at')::timestamptz, v_now)
    );

    v_movement_id := COALESCE(
      NULLIF(pg_catalog.btrim(COALESCE(p_initial_movement ->> 'id', '')), ''),
      'init_' || v_op_id
    );
    IF pg_catalog.char_length(v_movement_id) > 128 THEN
      v_movement_id := 'init_' || pg_catalog.md5(v_op_id);
    END IF;

    INSERT INTO public.stock_movements (
      shop_id,
      id,
      item_id,
      item_name,
      type,
      delta,
      previous_quantity,
      new_quantity,
      reason,
      created_at
    ) VALUES (
      p_shop_id,
      v_movement_id,
      v_item_id,
      v_name,
      'initial',
      v_initial_qty,
      0,
      v_initial_qty,
      COALESCE(NULLIF(pg_catalog.btrim(COALESCE(p_initial_movement ->> 'reason', '')), ''), 'Initial stock'),
      COALESCE((p_initial_movement ->> 'created_at')::timestamptz, v_now)
    );
  ELSE
    -- Existing item catalog metadata / archive update (never mutates quantity directly)
    v_name := CASE
      WHEN p_patch ? 'name' AND NULLIF(pg_catalog.btrim(p_patch ->> 'name'), '') IS NOT NULL
        THEN pg_catalog.btrim(p_patch ->> 'name')
      ELSE v_existing_item.name
    END;
    v_unit := CASE
      WHEN p_patch ? 'unit_label' THEN COALESCE(p_patch ->> 'unit_label', '')
      ELSE v_existing_item.unit_label
    END;
    v_category := CASE
      WHEN p_patch ? 'category'
        THEN COALESCE(pg_catalog.left(pg_catalog.btrim(COALESCE(p_patch ->> 'category', '')), 80), '')
      ELSE v_existing_item.category
    END;
    v_details := CASE
      WHEN p_patch ? 'details' AND pg_catalog.jsonb_typeof(p_patch -> 'details') = 'object'
        THEN (p_patch -> 'details')
      ELSE v_existing_item.details
    END;
    v_buying_known := CASE
      WHEN p_patch ? 'buying_price_known' AND pg_catalog.jsonb_typeof(p_patch -> 'buying_price_known') = 'boolean'
        THEN (p_patch ->> 'buying_price_known')::boolean
      ELSE v_existing_item.buying_price_known
    END;
    v_buying_ngwee := CASE
      WHEN NOT v_buying_known THEN 0
      WHEN p_patch ? 'buying_price_ngwee' AND pg_catalog.jsonb_typeof(p_patch -> 'buying_price_ngwee') = 'number'
        THEN GREATEST(0, (p_patch ->> 'buying_price_ngwee')::bigint)
      ELSE v_existing_item.buying_price_ngwee
    END;
    v_selling_ngwee := CASE
      WHEN p_patch ? 'selling_price_ngwee' AND pg_catalog.jsonb_typeof(p_patch -> 'selling_price_ngwee') = 'number'
        THEN (p_patch ->> 'selling_price_ngwee')::bigint
      ELSE v_existing_item.selling_price_ngwee
    END;
    v_threshold := CASE
      WHEN p_patch ? 'low_stock_threshold' AND pg_catalog.jsonb_typeof(p_patch -> 'low_stock_threshold') = 'number'
        THEN GREATEST(0, (p_patch ->> 'low_stock_threshold')::integer)
      ELSE v_existing_item.low_stock_threshold
    END;
    v_is_deleted := CASE
      WHEN p_patch ? 'is_deleted' AND pg_catalog.jsonb_typeof(p_patch -> 'is_deleted') = 'boolean'
        THEN (p_patch ->> 'is_deleted')::boolean
      ELSE v_existing_item.is_deleted
    END;

    UPDATE public.items
       SET name = v_name,
           unit_label = v_unit,
           category = v_category,
           details = v_details,
           buying_price_known = v_buying_known,
           buying_price_ngwee = v_buying_ngwee,
           selling_price_ngwee = v_selling_ngwee,
           low_stock_threshold = v_threshold,
           is_deleted = v_is_deleted
     WHERE shop_id = p_shop_id
       AND id = v_item_id;
  END IF;

  UPDATE public.shops
     SET last_server_contact_at = GREATEST(last_server_contact_at, v_now)
   WHERE id = p_shop_id;

  INSERT INTO public.sync_operations (
    shop_id,
    operation_id,
    operation_type,
    outcome,
    applied_at
  ) VALUES (
    p_shop_id,
    v_op_id,
    'item',
    'applied',
    v_now
  );

  RETURN pg_catalog.jsonb_build_object(
    'status', 'applied',
    'idempotent', false,
    'outcome', 'applied',
    'item_id', v_item_id
  );
END;
$$;


CREATE OR REPLACE FUNCTION public.apply_stock_count(
  p_shop_id uuid,
  p_operation_id text,
  p_item_id text,
  p_mode text,
  p_quantity integer,
  p_observed_quantity integer DEFAULT NULL,
  p_movement_id text DEFAULT NULL,
  p_movement_type text DEFAULT 'adjustment',
  p_reason text DEFAULT 'Stock adjustment',
  p_metadata jsonb DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_shop public.shops;
  v_existing_op public.sync_operations;
  v_item public.items;
  v_now timestamptz := pg_catalog.clock_timestamp();
  v_op_id text := pg_catalog.btrim(COALESCE(p_operation_id, ''));
  v_item_id text := pg_catalog.btrim(COALESCE(p_item_id, ''));
  v_mode text := pg_catalog.btrim(COALESCE(p_mode, ''));
  v_prev_qty integer;
  v_next_qty integer;
  v_delta integer;
  v_shortfall integer := 0;
  v_stale_set boolean := false;
  v_recount_needed boolean := false;
  v_requested_qty integer := NULL;
  v_movement_id text;
  v_conflict_id text;
  v_effective_name text;
  v_effective_unit text;
  v_effective_category text;
  v_effective_details jsonb;
  v_effective_buying_known boolean;
  v_effective_buying_ngwee bigint;
  v_effective_selling_ngwee bigint;
  v_effective_threshold integer;
BEGIN
  v_shop := public.lock_authorized_shop_for_write(p_shop_id);

  IF v_op_id = '' OR pg_catalog.char_length(v_op_id) > 160 OR pg_catalog.strpos(v_op_id, '/') > 0 THEN
    RAISE EXCEPTION 'Invalid sync operation ID.'
      USING ERRCODE = '22023', DETAIL = 'INVALID_OPERATION_ID';
  END IF;

  SELECT so.*
    INTO v_existing_op
    FROM public.sync_operations so
   WHERE so.shop_id = p_shop_id
     AND so.operation_id = v_op_id;

  IF FOUND THEN
    RETURN pg_catalog.jsonb_build_object(
      'status', 'duplicate',
      'idempotent', true,
      'outcome', v_existing_op.outcome,
      'item_id', v_item_id
    );
  END IF;

  IF v_mode NOT IN ('set', 'delta') OR p_quantity IS NULL THEN
    RAISE EXCEPTION 'Stock count mode must be set or delta with an integer quantity.'
      USING ERRCODE = '22023', DETAIL = 'INVALID_STOCK_COUNT_MODE';
  END IF;

  SELECT i.*
    INTO v_item
    FROM public.items i
   WHERE i.shop_id = p_shop_id
     AND i.id = v_item_id
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'That product is no longer in your stock book.'
      USING ERRCODE = 'P0002', DETAIL = 'ITEM_NOT_FOUND';
  END IF;

  v_effective_name := v_item.name;
  v_effective_unit := v_item.unit_label;
  v_effective_category := v_item.category;
  v_effective_details := v_item.details;
  v_effective_buying_known := v_item.buying_price_known;
  v_effective_buying_ngwee := v_item.buying_price_ngwee;
  v_effective_selling_ngwee := v_item.selling_price_ngwee;
  v_effective_threshold := v_item.low_stock_threshold;

  IF p_metadata IS NOT NULL AND pg_catalog.jsonb_typeof(p_metadata) = 'object' THEN
    IF p_metadata ? 'name' AND NULLIF(pg_catalog.btrim(p_metadata ->> 'name'), '') IS NOT NULL THEN
      v_effective_name := pg_catalog.btrim(p_metadata ->> 'name');
    END IF;
    IF p_metadata ? 'unit_label' THEN
      v_effective_unit := COALESCE(p_metadata ->> 'unit_label', '');
    END IF;
    IF p_metadata ? 'category' THEN
      v_effective_category := COALESCE(pg_catalog.left(pg_catalog.btrim(COALESCE(p_metadata ->> 'category', '')), 80), '');
    END IF;
    IF p_metadata ? 'details' AND pg_catalog.jsonb_typeof(p_metadata -> 'details') = 'object' THEN
      v_effective_details := (p_metadata -> 'details');
    END IF;
    IF p_metadata ? 'buying_price_known' AND pg_catalog.jsonb_typeof(p_metadata -> 'buying_price_known') = 'boolean' THEN
      v_effective_buying_known := (p_metadata ->> 'buying_price_known')::boolean;
    END IF;
    IF p_metadata ? 'buying_price_ngwee' AND pg_catalog.jsonb_typeof(p_metadata -> 'buying_price_ngwee') = 'number' THEN
      v_effective_buying_ngwee := GREATEST(0, (p_metadata ->> 'buying_price_ngwee')::bigint);
    END IF;
    IF NOT v_effective_buying_known THEN
      v_effective_buying_ngwee := 0;
    END IF;
    IF p_metadata ? 'selling_price_ngwee' AND pg_catalog.jsonb_typeof(p_metadata -> 'selling_price_ngwee') = 'number' THEN
      v_effective_selling_ngwee := (p_metadata ->> 'selling_price_ngwee')::bigint;
    END IF;
    IF p_metadata ? 'low_stock_threshold' AND pg_catalog.jsonb_typeof(p_metadata -> 'low_stock_threshold') = 'number' THEN
      v_effective_threshold := GREATEST(0, (p_metadata ->> 'low_stock_threshold')::integer);
    END IF;
  END IF;

  v_prev_qty := v_item.quantity;

  IF v_mode = 'set' THEN
    IF p_quantity < 0 THEN
      RAISE EXCEPTION 'Physical stock count cannot be negative.'
        USING ERRCODE = '22023', DETAIL = 'INVALID_QUANTITY';
    END IF;

    IF p_observed_quantity IS NOT NULL AND p_observed_quantity <> v_prev_qty THEN
      v_stale_set := true;
      v_next_qty := v_prev_qty;
      v_delta := 0;
      v_recount_needed := true;
      v_requested_qty := p_quantity;
    ELSE
      v_next_qty := p_quantity;
      v_delta := v_next_qty - v_prev_qty;
    END IF;
  ELSE
    IF v_prev_qty + p_quantity < 0 THEN
      v_next_qty := 0;
      v_delta := -v_prev_qty;
      v_shortfall := -(v_prev_qty + p_quantity);
      v_recount_needed := true;
      v_requested_qty := -p_quantity;
    ELSE
      v_next_qty := v_prev_qty + p_quantity;
      v_delta := p_quantity;
    END IF;
  END IF;

  UPDATE public.items
     SET name = v_effective_name,
         unit_label = v_effective_unit,
         category = v_effective_category,
         details = v_effective_details,
         buying_price_known = v_effective_buying_known,
         buying_price_ngwee = v_effective_buying_ngwee,
         selling_price_ngwee = v_effective_selling_ngwee,
         low_stock_threshold = v_effective_threshold,
         quantity = v_next_qty
   WHERE shop_id = p_shop_id
     AND id = v_item.id;

  v_movement_id := COALESCE(NULLIF(pg_catalog.btrim(COALESCE(p_movement_id, '')), ''), 'scmv_' || v_op_id);
  IF pg_catalog.char_length(v_movement_id) > 128 THEN
    v_movement_id := 'scmv_' || pg_catalog.md5(v_op_id);
  END IF;

  INSERT INTO public.stock_movements (
    shop_id,
    id,
    item_id,
    item_name,
    type,
    delta,
    previous_quantity,
    new_quantity,
    reason,
    requested_quantity,
    recount_needed,
    created_at
  ) VALUES (
    p_shop_id,
    v_movement_id,
    v_item.id,
    v_effective_name,
    CASE
      WHEN p_movement_type IN ('restock', 'adjustment') THEN p_movement_type
      ELSE 'adjustment'
    END,
    v_delta,
    v_prev_qty,
    v_next_qty,
    CASE
      WHEN v_stale_set THEN COALESCE(NULLIF(pg_catalog.btrim(p_reason), ''), 'Stock adjustment') || ' (count not applied: stock changed on another device)'
      WHEN v_shortfall > 0 THEN COALESCE(NULLIF(pg_catalog.btrim(p_reason), ''), 'Stock adjustment') || ' (stock conflict: recount needed)'
      ELSE COALESCE(NULLIF(pg_catalog.btrim(p_reason), ''), 'Stock adjustment')
    END,
    v_requested_qty,
    v_recount_needed,
    v_now
  );

  IF v_stale_set OR v_shortfall > 0 THEN
    v_conflict_id := v_op_id || '_0';
    IF pg_catalog.char_length(v_conflict_id) > 160 THEN
      v_conflict_id := 'sc_' || pg_catalog.md5(v_op_id);
    END IF;

    INSERT INTO public.stock_conflicts (
      shop_id,
      id,
      item_id,
      item_name,
      kind,
      observed,
      requested,
      available,
      shortfall,
      related_sale_id,
      resolved,
      created_at
    ) VALUES (
      p_shop_id,
      v_conflict_id,
      v_item.id,
      v_effective_name,
      CASE WHEN v_stale_set THEN 'recount' ELSE 'shortfall' END,
      CASE WHEN v_stale_set THEN p_observed_quantity ELSE NULL END,
      COALESCE(v_requested_qty, 0),
      v_prev_qty,
      CASE WHEN v_stale_set THEN 0 ELSE v_shortfall END,
      NULL,
      false,
      v_now
    );
  END IF;

  UPDATE public.shops
     SET last_server_contact_at = GREATEST(last_server_contact_at, v_now)
   WHERE id = p_shop_id;

  INSERT INTO public.sync_operations (
    shop_id,
    operation_id,
    operation_type,
    outcome,
    applied_at
  ) VALUES (
    p_shop_id,
    v_op_id,
    'stock_update',
    'applied',
    v_now
  );

  RETURN pg_catalog.jsonb_build_object(
    'status', 'applied',
    'idempotent', false,
    'outcome', 'applied',
    'item_id', v_item.id,
    'new_quantity', v_next_qty,
    'conflict_created', (v_stale_set OR v_shortfall > 0)
  );
END;
$$;

-- -----------------------------------------------------------------------------
-- 7. public.resolve_stock_conflict
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.resolve_stock_conflict(
  p_shop_id uuid,
  p_operation_id text,
  p_conflict_id text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_shop public.shops;
  v_existing_op public.sync_operations;
  v_now timestamptz := pg_catalog.clock_timestamp();
  v_op_id text := pg_catalog.btrim(COALESCE(p_operation_id, ''));
  v_conflict_id text := pg_catalog.btrim(COALESCE(p_conflict_id, ''));
BEGIN
  v_shop := public.lock_authorized_shop_for_write(p_shop_id);

  IF v_op_id = '' OR pg_catalog.char_length(v_op_id) > 160 OR pg_catalog.strpos(v_op_id, '/') > 0 THEN
    RAISE EXCEPTION 'Invalid sync operation ID.'
      USING ERRCODE = '22023', DETAIL = 'INVALID_OPERATION_ID';
  END IF;

  SELECT so.*
    INTO v_existing_op
    FROM public.sync_operations so
   WHERE so.shop_id = p_shop_id
     AND so.operation_id = v_op_id;

  IF FOUND THEN
    RETURN pg_catalog.jsonb_build_object(
      'status', 'duplicate',
      'idempotent', true,
      'outcome', v_existing_op.outcome,
      'conflict_id', v_conflict_id
    );
  END IF;

  UPDATE public.stock_conflicts
     SET resolved = true
   WHERE shop_id = p_shop_id
     AND id = v_conflict_id;

  UPDATE public.shops
     SET last_server_contact_at = GREATEST(last_server_contact_at, v_now)
   WHERE id = p_shop_id;

  INSERT INTO public.sync_operations (
    shop_id,
    operation_id,
    operation_type,
    outcome,
    applied_at
  ) VALUES (
    p_shop_id,
    v_op_id,
    'conflict_resolution',
    'resolved',
    v_now
  );

  RETURN pg_catalog.jsonb_build_object(
    'status', 'applied',
    'idempotent', false,
    'outcome', 'resolved',
    'conflict_id', v_conflict_id
  );
END;
$$;

-- -----------------------------------------------------------------------------
-- 8. Supporting Queue Write RPCs:
--    public.upsert_shop_item, public.upsert_shop_customer,
--    public.upsert_shop_expense, public.resolve_sync_conflict
-- -----------------------------------------------------------------------------


-- 3. Backup import: carry category and details through temp tables and commits.

CREATE OR REPLACE FUNCTION public.ensure_backup_temp_tables()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  CREATE TEMP TABLE IF NOT EXISTS pg_temp.tmp_backup_items (
    id text PRIMARY KEY,
    name text NOT NULL,
    unit_label text NOT NULL,
    category text NOT NULL DEFAULT '',
    details jsonb NOT NULL DEFAULT '{}'::jsonb,
    buying_price_ngwee bigint NOT NULL,
    buying_price_known boolean NOT NULL,
    selling_price_ngwee bigint NOT NULL,
    quantity integer NOT NULL,
    low_stock_threshold integer NOT NULL,
    is_deleted boolean NOT NULL,
    is_demo boolean NOT NULL,
    last_sold_at timestamptz,
    created_at timestamptz NOT NULL,
    updated_at timestamptz NOT NULL
  ) ON COMMIT DROP;

  CREATE TEMP TABLE IF NOT EXISTS pg_temp.tmp_backup_customers (
    id text PRIMARY KEY,
    name text NOT NULL,
    phone text NOT NULL,
    notes text NOT NULL,
    expected_owed_ngwee bigint,
    computed_owed_ngwee bigint NOT NULL DEFAULT 0,
    is_demo boolean NOT NULL,
    created_at timestamptz NOT NULL,
    updated_at timestamptz NOT NULL
  ) ON COMMIT DROP;

  CREATE TEMP TABLE IF NOT EXISTS pg_temp.tmp_backup_sales (
    id text PRIMARY KEY,
    items_count integer NOT NULL,
    total_amount_ngwee bigint NOT NULL,
    total_cost_ngwee bigint NOT NULL,
    profit_ngwee bigint NOT NULL,
    missing_cost_revenue_ngwee bigint NOT NULL,
    payment_type text NOT NULL,
    momo_operator text,
    customer_id text,
    customer_name text,
    customer_phone text,
    receipt_number text NOT NULL,
    payment_reference text,
    note text,
    local_date text,
    cash_tendered_ngwee bigint,
    change_given_ngwee bigint,
    is_deleted boolean NOT NULL,
    is_demo boolean NOT NULL,
    created_at timestamptz NOT NULL,
    updated_at timestamptz NOT NULL
  ) ON COMMIT DROP;

  CREATE TEMP TABLE IF NOT EXISTS pg_temp.tmp_backup_sale_lines (
    id text PRIMARY KEY,
    sale_id text NOT NULL,
    line_index integer NOT NULL,
    item_id text NOT NULL,
    item_name text NOT NULL,
    unit_label text NOT NULL,
    quantity integer NOT NULL,
    buying_price_ngwee bigint NOT NULL,
    buying_price_known boolean NOT NULL,
    selling_price_ngwee bigint NOT NULL,
    line_total_ngwee bigint NOT NULL,
    created_at timestamptz NOT NULL
  ) ON COMMIT DROP;

  CREATE TEMP TABLE IF NOT EXISTS pg_temp.tmp_backup_payments (
    id text PRIMARY KEY,
    customer_id text NOT NULL,
    customer_name text NOT NULL,
    amount_ngwee bigint NOT NULL,
    payment_method text NOT NULL,
    note text NOT NULL,
    local_date text,
    is_demo boolean NOT NULL,
    created_at timestamptz NOT NULL
  ) ON COMMIT DROP;

  CREATE TEMP TABLE IF NOT EXISTS pg_temp.tmp_backup_expenses (
    id text PRIMARY KEY,
    category text NOT NULL,
    amount_ngwee bigint NOT NULL,
    note text NOT NULL,
    is_deleted boolean NOT NULL,
    created_at timestamptz NOT NULL
  ) ON COMMIT DROP;

  CREATE TEMP TABLE IF NOT EXISTS pg_temp.tmp_backup_movements (
    id text PRIMARY KEY,
    item_id text NOT NULL,
    item_name text NOT NULL,
    type text NOT NULL,
    delta integer NOT NULL,
    previous_quantity integer NOT NULL,
    new_quantity integer NOT NULL,
    reason text NOT NULL,
    related_sale_id text,
    requested_quantity integer,
    recount_needed boolean NOT NULL,
    is_demo boolean NOT NULL,
    created_at timestamptz NOT NULL
  ) ON COMMIT DROP;

  TRUNCATE
    pg_temp.tmp_backup_items,
    pg_temp.tmp_backup_customers,
    pg_temp.tmp_backup_sales,
    pg_temp.tmp_backup_sale_lines,
    pg_temp.tmp_backup_payments,
    pg_temp.tmp_backup_expenses,
    pg_temp.tmp_backup_movements;
END;
$$;


CREATE OR REPLACE FUNCTION public.load_v2_json_arrays_into_temp_tables(
  p_items jsonb,
  p_archived_items jsonb,
  p_customers jsonb,
  p_sales jsonb,
  p_credit_payments jsonb,
  p_expenses jsonb,
  p_stock_movements jsonb
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  -- 1. Items + archivedItems
  IF EXISTS (
    SELECT 1
      FROM (
        SELECT elem FROM pg_catalog.jsonb_array_elements(COALESCE(p_items, '[]'::jsonb)) AS a(elem)
        UNION ALL
        SELECT elem FROM pg_catalog.jsonb_array_elements(COALESCE(p_archived_items, '[]'::jsonb)) AS b(elem)
      ) c
     WHERE pg_catalog.jsonb_typeof(c.elem) <> 'object'
        OR pg_catalog.btrim(COALESCE(c.elem ->> 'id', '')) !~ '^[A-Za-z0-9_:-]{1,120}$'
        OR pg_catalog.btrim(COALESCE(c.elem ->> 'name', '')) = ''
        OR pg_catalog.char_length(c.elem ->> 'name') > 200
  ) THEN
    RAISE EXCEPTION 'Invalid item record, ID, or name in backup.'
      USING ERRCODE = '22023', DETAIL = 'INVALID_ITEM_RECORD';
  END IF;

  BEGIN
    INSERT INTO pg_temp.tmp_backup_items (
      id, name, unit_label, category, details, buying_price_ngwee, buying_price_known,
      selling_price_ngwee, quantity, low_stock_threshold, is_deleted,
      is_demo, last_sold_at, created_at, updated_at
    )
    SELECT
      pg_catalog.btrim(c.elem ->> 'id'),
      pg_catalog.btrim(c.elem ->> 'name'),
      pg_catalog.left(COALESCE(c.elem ->> 'unitLabel', ''), 60),
      pg_catalog.left(pg_catalog.btrim(COALESCE(c.elem ->> 'category', '')), 80),
      CASE
        WHEN pg_catalog.jsonb_typeof(c.elem -> 'details') = 'object' THEN (c.elem -> 'details')
        ELSE '{}'::jsonb
      END,
      CASE
        WHEN CASE
          WHEN (c.elem ? 'buyingPriceKnown') AND pg_catalog.jsonb_typeof(c.elem -> 'buyingPriceKnown') = 'boolean'
            THEN (c.elem -> 'buyingPriceKnown')::boolean
          ELSE true
        END THEN public.parse_strict_kwacha_to_ngwee(COALESCE(c.elem -> 'buyingPrice', '0'::jsonb), 'items.buyingPrice', true)
        ELSE 0
      END,
      CASE
        WHEN (c.elem ? 'buyingPriceKnown') AND pg_catalog.jsonb_typeof(c.elem -> 'buyingPriceKnown') = 'boolean'
          THEN (c.elem -> 'buyingPriceKnown')::boolean
        ELSE true
      END,
      public.parse_strict_kwacha_to_ngwee(c.elem -> 'sellingPrice', 'items.sellingPrice', false),
      public.parse_strict_bounded_int(c.elem -> 'quantity', 'items.quantity', 0, 1000000),
      public.parse_strict_bounded_int(COALESCE(c.elem -> 'lowStockThreshold', '5'::jsonb), 'items.lowStockThreshold', 0, 1000000),
      c.is_arch OR COALESCE((c.elem -> 'isDeleted')::boolean, false),
      COALESCE((c.elem -> 'isDemo')::boolean, false),
      CASE WHEN NULLIF(c.elem ->> 'lastSoldAt', '') IS NOT NULL THEN (c.elem ->> 'lastSoldAt')::timestamptz ELSE NULL END,
      (c.elem ->> 'createdAt')::timestamptz,
      COALESCE((c.elem ->> 'updatedAt')::timestamptz, (c.elem ->> 'createdAt')::timestamptz)
    FROM (
      SELECT elem, false AS is_arch FROM pg_catalog.jsonb_array_elements(COALESCE(p_items, '[]'::jsonb)) AS a(elem)
      UNION ALL
      SELECT elem, true AS is_arch FROM pg_catalog.jsonb_array_elements(COALESCE(p_archived_items, '[]'::jsonb)) AS b(elem)
    ) c;
  EXCEPTION
    WHEN unique_violation THEN
      RAISE EXCEPTION 'Backup has duplicate item IDs.'
        USING ERRCODE = '22023', DETAIL = 'DUPLICATE_ID';
  END;

  -- 2. Customers
  IF EXISTS (
    SELECT 1
      FROM pg_catalog.jsonb_array_elements(COALESCE(p_customers, '[]'::jsonb)) AS t(elem)
     WHERE pg_catalog.jsonb_typeof(t.elem) <> 'object'
        OR pg_catalog.btrim(COALESCE(t.elem ->> 'id', '')) !~ '^[A-Za-z0-9_:-]{1,120}$'
        OR pg_catalog.btrim(COALESCE(t.elem ->> 'name', '')) = ''
        OR pg_catalog.char_length(t.elem ->> 'name') > 200
  ) THEN
    RAISE EXCEPTION 'Invalid customer record, ID, or name in backup.'
      USING ERRCODE = '22023', DETAIL = 'INVALID_CUSTOMER_RECORD';
  END IF;

  BEGIN
    INSERT INTO pg_temp.tmp_backup_customers (
      id, name, phone, notes, expected_owed_ngwee, computed_owed_ngwee,
      is_demo, created_at, updated_at
    )
    SELECT
      pg_catalog.btrim(t.elem ->> 'id'),
      pg_catalog.btrim(t.elem ->> 'name'),
      pg_catalog.left(COALESCE(t.elem ->> 'phone', ''), 40),
      pg_catalog.left(COALESCE(t.elem ->> 'notes', ''), 500),
      public.parse_strict_kwacha_to_ngwee(t.elem -> 'totalOwed', 'customers.totalOwed', true),
      0,
      COALESCE((t.elem -> 'isDemo')::boolean, false),
      (t.elem ->> 'createdAt')::timestamptz,
      COALESCE((t.elem ->> 'updatedAt')::timestamptz, (t.elem ->> 'createdAt')::timestamptz)
    FROM pg_catalog.jsonb_array_elements(COALESCE(p_customers, '[]'::jsonb)) AS t(elem);
  EXCEPTION
    WHEN unique_violation THEN
      RAISE EXCEPTION 'Backup has duplicate customer IDs.'
        USING ERRCODE = '22023', DETAIL = 'DUPLICATE_ID';
  END;

  -- 3. Sales + embedded sale lines
  IF EXISTS (
    SELECT 1
      FROM pg_catalog.jsonb_array_elements(COALESCE(p_sales, '[]'::jsonb)) AS t(elem)
     WHERE pg_catalog.jsonb_typeof(t.elem) <> 'object'
        OR pg_catalog.btrim(COALESCE(t.elem ->> 'id', '')) !~ '^[A-Za-z0-9_:-]{1,120}$'
        OR pg_catalog.jsonb_typeof(t.elem -> 'items') <> 'array'
        OR pg_catalog.jsonb_array_length(t.elem -> 'items') < 1
        OR pg_catalog.jsonb_array_length(t.elem -> 'items') > 160
        OR COALESCE(t.elem ->> 'paymentType', '') NOT IN ('cash', 'momo', 'credit')
        OR (
          NULLIF(pg_catalog.btrim(COALESCE(t.elem ->> 'momoOperator', '')), '') IS NOT NULL
          AND pg_catalog.btrim(t.elem ->> 'momoOperator') NOT IN ('airtel', 'mtn', 'zamtel')
        )
  ) THEN
    RAISE EXCEPTION 'Invalid sale record, line count, paymentType, or momoOperator in backup.'
      USING ERRCODE = '22023', DETAIL = 'INVALID_SALE_RECORD';
  END IF;

  BEGIN
    INSERT INTO pg_temp.tmp_backup_sales (
      id, items_count, total_amount_ngwee, total_cost_ngwee, profit_ngwee,
      missing_cost_revenue_ngwee, payment_type, momo_operator, customer_id,
      customer_name, customer_phone, receipt_number, payment_reference,
      note, local_date, cash_tendered_ngwee, change_given_ngwee,
      is_deleted, is_demo, created_at, updated_at
    )
    SELECT
      s.sale_id,
      s.items_count,
      s.total_ngwee,
      s.cost_ngwee,
      CASE
        WHEN s.declared_profit_ngwee IS NOT NULL THEN s.declared_profit_ngwee
        ELSE (s.total_ngwee - s.cost_ngwee - s.missing_ngwee)
      END,
      s.missing_ngwee,
      s.pay_type,
      CASE WHEN s.pay_type = 'momo' THEN s.momo_op ELSE NULL END,
      s.cust_id,
      NULLIF(pg_catalog.left(COALESCE(s.elem ->> 'customerName', ''), 200), ''),
      NULLIF(pg_catalog.left(COALESCE(s.elem ->> 'customerPhone', ''), 40), ''),
      pg_catalog.left(pg_catalog.btrim(COALESCE(NULLIF(s.elem ->> 'receiptNumber', ''), s.sale_id)), 120),
      NULLIF(pg_catalog.left(COALESCE(s.elem ->> 'paymentReference', ''), 120), ''),
      NULLIF(pg_catalog.left(COALESCE(s.elem ->> 'note', ''), 500), ''),
      NULLIF(pg_catalog.btrim(COALESCE(s.elem ->> 'localDate', '')), ''),
      s.cash_tendered,
      CASE WHEN s.cash_tendered IS NOT NULL THEN s.cash_tendered - s.total_ngwee ELSE NULL END,
      COALESCE((s.elem -> 'isDeleted')::boolean, false),
      COALESCE((s.elem -> 'isDemo')::boolean, false),
      s.created_at,
      s.created_at
    FROM (
      SELECT
        t.elem,
        pg_catalog.btrim(t.elem ->> 'id') AS sale_id,
        t.elem ->> 'paymentType' AS pay_type,
        NULLIF(pg_catalog.btrim(COALESCE(t.elem ->> 'momoOperator', '')), '') AS momo_op,
        NULLIF(pg_catalog.btrim(COALESCE(t.elem ->> 'customerId', '')), '') AS cust_id,
        public.parse_strict_bounded_int(t.elem -> 'itemsCount', 'sales.itemsCount', 1, 1000000) AS items_count,
        public.parse_strict_kwacha_to_ngwee(t.elem -> 'totalAmount', 'sales.totalAmount', false) AS total_ngwee,
        public.parse_strict_kwacha_to_ngwee(COALESCE(t.elem -> 'totalCost', '0'::jsonb), 'sales.totalCost', true) AS cost_ngwee,
        public.parse_strict_kwacha_to_ngwee(COALESCE(t.elem -> 'missingCostRevenue', '0'::jsonb), 'sales.missingCostRevenue', true) AS missing_ngwee,
        CASE
          WHEN (t.elem ? 'profit') AND (t.elem -> 'profit') IS NOT NULL AND pg_catalog.jsonb_typeof(t.elem -> 'profit') <> 'null'
            THEN public.parse_strict_signed_kwacha_to_ngwee(t.elem -> 'profit', 'sales.profit')
          ELSE NULL
        END AS declared_profit_ngwee,
        CASE
          WHEN (t.elem ? 'cashTendered') AND (t.elem -> 'cashTendered') IS NOT NULL AND pg_catalog.jsonb_typeof(t.elem -> 'cashTendered') <> 'null'
            THEN public.parse_strict_kwacha_to_ngwee(t.elem -> 'cashTendered', 'sales.cashTendered', false)
          ELSE NULL
        END AS cash_tendered,
        (t.elem ->> 'createdAt')::timestamptz AS created_at
      FROM pg_catalog.jsonb_array_elements(COALESCE(p_sales, '[]'::jsonb)) AS t(elem)
    ) s;
  EXCEPTION
    WHEN unique_violation THEN
      RAISE EXCEPTION 'Backup has duplicate sale IDs.'
        USING ERRCODE = '22023', DETAIL = 'DUPLICATE_ID';
  END;

  IF EXISTS (
    SELECT 1
      FROM pg_temp.tmp_backup_sales s
     WHERE s.cash_tendered_ngwee IS NOT NULL
       AND s.cash_tendered_ngwee < s.total_amount_ngwee
  ) THEN
    RAISE EXCEPTION 'A sale in backup has cashTendered less than totalAmount.'
      USING ERRCODE = '22023', DETAIL = 'INVALID_CASH_TENDERED';
  END IF;

  IF EXISTS (
    SELECT 1
      FROM pg_catalog.jsonb_array_elements(COALESCE(p_sales, '[]'::jsonb)) AS s(elem)
      CROSS JOIN LATERAL pg_catalog.jsonb_array_elements(s.elem -> 'items') AS l(elem)
     WHERE pg_catalog.jsonb_typeof(l.elem) <> 'object'
        OR (
          (l.elem ? 'total')
          AND (l.elem -> 'total') IS NOT NULL
          AND pg_catalog.jsonb_typeof(l.elem -> 'total') <> 'null'
          AND public.parse_strict_kwacha_to_ngwee(l.elem -> 'total', 'sale.items.total', false)
              <> (
                public.parse_strict_kwacha_to_ngwee(l.elem -> 'sellingPrice', 'sale.items.sellingPrice', false)
                * public.parse_strict_bounded_int(l.elem -> 'quantity', 'sale.items.quantity', 1, 1000000)
              )
        )
  ) THEN
    RAISE EXCEPTION 'A line item on a sale is invalid or its total does not match sellingPrice * quantity.'
      USING ERRCODE = '22023', DETAIL = 'SALE_LINE_TOTAL_MISMATCH';
  END IF;

  INSERT INTO pg_temp.tmp_backup_sale_lines (
    id, sale_id, line_index, item_id, item_name, unit_label,
    quantity, buying_price_ngwee, buying_price_known,
    selling_price_ngwee, line_total_ngwee, created_at
  )
  SELECT
    CASE
      WHEN pg_catalog.char_length(sl.sale_id || ':' || sl.idx::text) <= 160
        THEN sl.sale_id || ':' || sl.idx::text
      ELSE 'sl_' || pg_catalog.md5(sl.sale_id || ':' || sl.idx::text)
    END,
    sl.sale_id,
    sl.idx,
    sl.item_id,
    pg_catalog.left(pg_catalog.btrim(COALESCE(sl.line_elem ->> 'name', 'Item')), 200),
    pg_catalog.left(COALESCE(sl.line_elem ->> 'unitLabel', ''), 60),
    sl.qty,
    CASE WHEN sl.buying_known THEN sl.buying_ngwee ELSE 0 END,
    sl.buying_known,
    sl.selling_ngwee,
    sl.selling_ngwee * sl.qty,
    sl.created_at
  FROM (
    SELECT
      pg_catalog.btrim(s.elem ->> 'id') AS sale_id,
      (s.elem ->> 'createdAt')::timestamptz AS created_at,
      (l.ord - 1)::integer AS idx,
      l.elem AS line_elem,
      pg_catalog.btrim(COALESCE(l.elem ->> 'itemId', '')) AS item_id,
      public.parse_strict_bounded_int(l.elem -> 'quantity', 'sale.items.quantity', 1, 1000000) AS qty,
      public.parse_strict_kwacha_to_ngwee(l.elem -> 'sellingPrice', 'sale.items.sellingPrice', false) AS selling_ngwee,
      CASE
        WHEN (l.elem ? 'buyingPriceKnown') AND pg_catalog.jsonb_typeof(l.elem -> 'buyingPriceKnown') = 'boolean'
          THEN (l.elem -> 'buyingPriceKnown')::boolean
        ELSE true
      END AS buying_known,
      CASE
        WHEN CASE
          WHEN (l.elem ? 'buyingPriceKnown') AND pg_catalog.jsonb_typeof(l.elem -> 'buyingPriceKnown') = 'boolean'
            THEN (l.elem -> 'buyingPriceKnown')::boolean
          ELSE true
        END THEN public.parse_strict_kwacha_to_ngwee(COALESCE(l.elem -> 'buyingPrice', '0'::jsonb), 'sale.items.buyingPrice', true)
        ELSE 0
      END AS buying_ngwee
    FROM pg_catalog.jsonb_array_elements(COALESCE(p_sales, '[]'::jsonb)) AS s(elem)
    CROSS JOIN LATERAL pg_catalog.jsonb_array_elements(s.elem -> 'items') WITH ORDINALITY AS l(elem, ord)
  ) sl;

  -- 4. Credit payments
  IF EXISTS (
    SELECT 1
      FROM pg_catalog.jsonb_array_elements(COALESCE(p_credit_payments, '[]'::jsonb)) AS t(elem)
     WHERE pg_catalog.jsonb_typeof(t.elem) <> 'object'
        OR pg_catalog.btrim(COALESCE(t.elem ->> 'id', '')) !~ '^[A-Za-z0-9_:-]{1,120}$'
        OR COALESCE(t.elem ->> 'paymentMethod', 'cash') NOT IN ('cash', 'momo')
  ) THEN
    RAISE EXCEPTION 'Invalid creditPayment record, ID, or paymentMethod in backup.'
      USING ERRCODE = '22023', DETAIL = 'INVALID_PAYMENT_RECORD';
  END IF;

  BEGIN
    INSERT INTO pg_temp.tmp_backup_payments (
      id, customer_id, customer_name, amount_ngwee, payment_method,
      note, local_date, is_demo, created_at
    )
    SELECT
      pg_catalog.btrim(t.elem ->> 'id'),
      pg_catalog.btrim(COALESCE(t.elem ->> 'customerId', '')),
      pg_catalog.left(pg_catalog.btrim(COALESCE(t.elem ->> 'customerName', 'Customer')), 200),
      public.parse_strict_kwacha_to_ngwee(t.elem -> 'amount', 'creditPayments.amount', false),
      COALESCE(t.elem ->> 'paymentMethod', 'cash'),
      pg_catalog.left(COALESCE(t.elem ->> 'note', ''), 500),
      NULLIF(pg_catalog.btrim(COALESCE(t.elem ->> 'localDate', '')), ''),
      COALESCE((t.elem -> 'isDemo')::boolean, false),
      (t.elem ->> 'createdAt')::timestamptz
    FROM pg_catalog.jsonb_array_elements(COALESCE(p_credit_payments, '[]'::jsonb)) AS t(elem);
  EXCEPTION
    WHEN unique_violation THEN
      RAISE EXCEPTION 'Backup has duplicate creditPayment IDs.'
        USING ERRCODE = '22023', DETAIL = 'DUPLICATE_ID';
  END;

  -- Set-based customer credit balance computation (credit sales - repayments)
  WITH credit_totals AS (
    SELECT s.customer_id, SUM(s.total_amount_ngwee) AS credit_ngwee
      FROM pg_temp.tmp_backup_sales s
     WHERE s.payment_type = 'credit'
       AND NOT s.is_deleted
       AND s.customer_id IS NOT NULL
     GROUP BY s.customer_id
  ),
  repayment_totals AS (
    SELECT cp.customer_id, SUM(cp.amount_ngwee) AS repaid_ngwee
      FROM pg_temp.tmp_backup_payments cp
     GROUP BY cp.customer_id
  )
  UPDATE pg_temp.tmp_backup_customers c
     SET computed_owed_ngwee =
       COALESCE(agg.credit_ngwee, 0) - COALESCE(agg.repaid_ngwee, 0)
    FROM (
      SELECT c2.id, ct.credit_ngwee, rt.repaid_ngwee
        FROM pg_temp.tmp_backup_customers c2
        LEFT JOIN credit_totals ct ON ct.customer_id = c2.id
        LEFT JOIN repayment_totals rt ON rt.customer_id = c2.id
    ) agg
   WHERE c.id = agg.id;

  -- 5. Expenses
  IF EXISTS (
    SELECT 1
      FROM pg_catalog.jsonb_array_elements(COALESCE(p_expenses, '[]'::jsonb)) AS t(elem)
     WHERE pg_catalog.jsonb_typeof(t.elem) <> 'object'
        OR pg_catalog.btrim(COALESCE(t.elem ->> 'id', '')) !~ '^[A-Za-z0-9_:-]{1,120}$'
        OR COALESCE(t.elem ->> 'category', '') NOT IN ('rent', 'transport', 'restock', 'council_fee', 'helper_wage', 'other')
  ) THEN
    RAISE EXCEPTION 'Invalid expense record, ID, or category in backup.'
      USING ERRCODE = '22023', DETAIL = 'INVALID_EXPENSE_RECORD';
  END IF;

  BEGIN
    INSERT INTO pg_temp.tmp_backup_expenses (
      id, category, amount_ngwee, note, is_deleted, created_at
    )
    SELECT
      pg_catalog.btrim(t.elem ->> 'id'),
      t.elem ->> 'category',
      public.parse_strict_kwacha_to_ngwee(t.elem -> 'amount', 'expenses.amount', false),
      pg_catalog.left(COALESCE(t.elem ->> 'note', ''), 500),
      COALESCE((t.elem -> 'isDeleted')::boolean, false),
      (t.elem ->> 'createdAt')::timestamptz
    FROM pg_catalog.jsonb_array_elements(COALESCE(p_expenses, '[]'::jsonb)) AS t(elem);
  EXCEPTION
    WHEN unique_violation THEN
      RAISE EXCEPTION 'Backup has duplicate expense IDs.'
        USING ERRCODE = '22023', DETAIL = 'DUPLICATE_ID';
  END;

  -- 6. Stock movements
  IF EXISTS (
    SELECT 1
      FROM pg_catalog.jsonb_array_elements(COALESCE(p_stock_movements, '[]'::jsonb)) AS t(elem)
     WHERE pg_catalog.jsonb_typeof(t.elem) <> 'object'
        OR pg_catalog.btrim(COALESCE(t.elem ->> 'id', '')) !~ '^[A-Za-z0-9_:-]{1,120}$'
        OR COALESCE(t.elem ->> 'type', '') NOT IN ('initial', 'sale', 'restock', 'adjustment', 'void')
  ) THEN
    RAISE EXCEPTION 'Invalid stockMovement record, ID, or type in backup.'
      USING ERRCODE = '22023', DETAIL = 'INVALID_MOVEMENT_RECORD';
  END IF;

  BEGIN
    INSERT INTO pg_temp.tmp_backup_movements (
      id, item_id, item_name, type, delta, previous_quantity, new_quantity,
      reason, related_sale_id, requested_quantity, recount_needed, is_demo, created_at
    )
    SELECT
      pg_catalog.btrim(t.elem ->> 'id'),
      pg_catalog.btrim(COALESCE(t.elem ->> 'itemId', '')),
      pg_catalog.left(pg_catalog.btrim(COALESCE(t.elem ->> 'itemName', 'Item')), 200),
      t.elem ->> 'type',
      public.parse_strict_bounded_int(t.elem -> 'delta', 'stockMovements.delta', -1000000, 1000000),
      public.parse_strict_bounded_int(t.elem -> 'previousQuantity', 'stockMovements.previousQuantity', 0, 1000000),
      public.parse_strict_bounded_int(t.elem -> 'newQuantity', 'stockMovements.newQuantity', 0, 1000000),
      pg_catalog.left(COALESCE(t.elem ->> 'reason', ''), 500),
      NULLIF(pg_catalog.btrim(COALESCE(t.elem ->> 'relatedSaleId', '')), ''),
      CASE
        WHEN (t.elem ? 'requestedQuantity') AND (t.elem -> 'requestedQuantity') IS NOT NULL AND pg_catalog.jsonb_typeof(t.elem -> 'requestedQuantity') <> 'null'
          THEN public.parse_strict_bounded_int(t.elem -> 'requestedQuantity', 'stockMovements.requestedQuantity', 0, 1000000)
        ELSE NULL
      END,
      COALESCE((t.elem -> 'recountNeeded')::boolean, false),
      COALESCE((t.elem -> 'isDemo')::boolean, false),
      (t.elem ->> 'createdAt')::timestamptz
    FROM pg_catalog.jsonb_array_elements(COALESCE(p_stock_movements, '[]'::jsonb)) AS t(elem);
  EXCEPTION
    WHEN unique_violation THEN
      RAISE EXCEPTION 'Backup has duplicate stockMovement IDs.'
        USING ERRCODE = '22023', DETAIL = 'DUPLICATE_ID';
  END;
END;
$$;


CREATE OR REPLACE FUNCTION public.commit_populated_backup_temp_tables(
  p_shop_id uuid,
  p_actor_uid uuid,
  p_op_id text,
  p_effective_sha text,
  p_format text,
  p_source_shop_name text,
  p_dry_run boolean,
  p_allow_non_empty_shop boolean,
  p_already_imported boolean,
  p_shop_has_data boolean,
  p_sales_math_preverified boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_now timestamptz := pg_catalog.clock_timestamp();
  v_sha_marker_id text := 'backup_sha256:' || p_effective_sha;
  v_items_count integer;
  v_active_items_count integer;
  v_archived_items_count integer;
  v_sales_count integer;
  v_sale_lines_count integer;
  v_customers_count integer;
  v_expenses_count integer;
  v_payments_count integer;
  v_movements_count integer;
  v_primary_records integer;
  v_total_records integer;
  v_total_stock_value_ngwee bigint;
  v_total_owed_ngwee bigint;
  v_expected_sales_total_ngwee bigint;
  v_expected_sales_profit_ngwee bigint;
  v_expected_lines_total_ngwee bigint;
  v_expected_stock_units bigint;
  v_expected_movements_delta bigint;
  v_actual_sales_total_ngwee bigint;
  v_actual_sales_profit_ngwee bigint;
  v_actual_lines_total_ngwee bigint;
  v_actual_owed_ngwee bigint;
  v_actual_stock_units bigint;
  v_actual_movements_delta bigint;
  v_c1 integer := 0;
  v_c2 integer := 0;
  v_c3 integer := 0;
  v_c4 integer := 0;
  v_preview jsonb;
  v_recon jsonb;
BEGIN
  -- 1. Cross-collection reference & invariant validation
  IF EXISTS (
    SELECT 1
      FROM pg_temp.tmp_backup_sale_lines sl
     WHERE NOT EXISTS (SELECT 1 FROM pg_temp.tmp_backup_sales s WHERE s.id = sl.sale_id)
        OR NOT EXISTS (SELECT 1 FROM pg_temp.tmp_backup_items i WHERE i.id = sl.item_id)
  ) THEN
    RAISE EXCEPTION 'Backup has a sale line referring to a missing sale or product.'
      USING ERRCODE = '23503', DETAIL = 'MISMATCHED_REFERENCE';
  END IF;

  -- Skip redundant 30k-sale GROUP BY re-join when per-chunk sale math was already verified
  IF NOT COALESCE(p_sales_math_preverified, false) THEN
    IF EXISTS (
      SELECT 1
        FROM pg_temp.tmp_backup_sales s
        LEFT JOIN pg_temp.tmp_backup_sale_lines sl ON sl.sale_id = s.id
       GROUP BY s.id, s.items_count, s.total_amount_ngwee, s.total_cost_ngwee, s.missing_cost_revenue_ngwee, s.profit_ngwee
      HAVING COUNT(sl.id) = 0
          OR s.items_count <> COALESCE(SUM(sl.quantity), 0)
          OR s.total_amount_ngwee <> COALESCE(SUM(sl.line_total_ngwee), 0)
          OR s.total_cost_ngwee <> COALESCE(SUM(CASE WHEN sl.buying_price_known THEN sl.buying_price_ngwee * sl.quantity ELSE 0 END), 0)
          OR s.missing_cost_revenue_ngwee <> COALESCE(SUM(CASE WHEN NOT sl.buying_price_known THEN sl.line_total_ngwee ELSE 0 END), 0)
          OR s.profit_ngwee <> (s.total_amount_ngwee - s.total_cost_ngwee - s.missing_cost_revenue_ngwee)
    ) THEN
      RAISE EXCEPTION 'One or more receipts in the backup have totals or profit that do not match their items.'
        USING ERRCODE = '22023', DETAIL = 'SALE_MATH_MISMATCH';
    END IF;
  END IF;

  IF EXISTS (
    SELECT 1
      FROM pg_temp.tmp_backup_sales s
     WHERE s.payment_type = 'credit'
       AND (s.customer_id IS NULL OR NOT EXISTS (SELECT 1 FROM pg_temp.tmp_backup_customers c WHERE c.id = s.customer_id))
  ) THEN
    RAISE EXCEPTION 'A credit sale in the backup refers to a missing customer.'
      USING ERRCODE = '23503', DETAIL = 'MISMATCHED_REFERENCE';
  END IF;

  IF EXISTS (
    SELECT 1
      FROM pg_temp.tmp_backup_payments cp
     WHERE NOT EXISTS (SELECT 1 FROM pg_temp.tmp_backup_customers c WHERE c.id = cp.customer_id)
  ) THEN
    RAISE EXCEPTION 'A credit repayment in the backup refers to a missing customer.'
      USING ERRCODE = '23503', DETAIL = 'MISMATCHED_REFERENCE';
  END IF;

  IF EXISTS (
    SELECT 1
      FROM pg_temp.tmp_backup_customers c
     WHERE c.computed_owed_ngwee < 0
        OR (c.expected_owed_ngwee IS NOT NULL AND c.expected_owed_ngwee <> c.computed_owed_ngwee)
  ) THEN
    RAISE EXCEPTION 'A customer credit balance in the backup is negative or does not match credit sales minus repayments.'
      USING ERRCODE = '23514', DETAIL = 'CREDIT_LEDGER_MISMATCH';
  END IF;

  IF EXISTS (
    SELECT 1
      FROM pg_temp.tmp_backup_movements m
     WHERE NOT EXISTS (SELECT 1 FROM pg_temp.tmp_backup_items i WHERE i.id = m.item_id)
        OR (m.related_sale_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pg_temp.tmp_backup_sales s WHERE s.id = m.related_sale_id))
  ) THEN
    RAISE EXCEPTION 'Backup has a stock movement referring to a missing product or sale.'
      USING ERRCODE = '23503', DETAIL = 'MISMATCHED_REFERENCE';
  END IF;

  IF EXISTS (
    SELECT 1
      FROM pg_temp.tmp_backup_movements m
     WHERE GREATEST(0, m.previous_quantity + m.delta) <> m.new_quantity
  ) THEN
    RAISE EXCEPTION 'Backup has an inconsistent stock movement (previous + delta <> new).'
      USING ERRCODE = '23514', DETAIL = 'STOCK_MOVEMENT_MISMATCH';
  END IF;

  -- Set-based check & synthesis of deterministic opening stock movements
  WITH movement_sums AS (
    SELECT
      m.item_id,
      SUM(m.delta)::bigint AS sum_delta,
      BOOL_OR(m.type = 'initial') AS has_initial
    FROM pg_temp.tmp_backup_movements m
    GROUP BY m.item_id
  )
  SELECT COUNT(*)::integer
    INTO v_c4
    FROM pg_temp.tmp_backup_items i
    LEFT JOIN movement_sums ms ON ms.item_id = i.id
   WHERE COALESCE(ms.sum_delta, 0) <> i.quantity
     AND (
       COALESCE(ms.has_initial, false)
       OR (i.quantity - COALESCE(ms.sum_delta, 0)) < 0
     );

  IF v_c4 > 0 THEN
    RAISE EXCEPTION 'Stock movement history for one or more products does not match their quantity.'
      USING ERRCODE = '23514', DETAIL = 'STOCK_LEDGER_MISMATCH';
  END IF;

  WITH movement_sums AS (
    SELECT m.item_id, SUM(m.delta)::integer AS sum_delta
      FROM pg_temp.tmp_backup_movements m
     GROUP BY m.item_id
  )
  INSERT INTO pg_temp.tmp_backup_movements (
    id, item_id, item_name, type, delta, previous_quantity, new_quantity,
    reason, related_sale_id, requested_quantity, recount_needed, is_demo, created_at
  )
  SELECT
    CASE
      WHEN pg_catalog.char_length(i.id || ':opening') <= 128 THEN i.id || ':opening'
      ELSE 'open_' || pg_catalog.md5(i.id)
    END,
    i.id,
    i.name,
    'initial',
    (i.quantity - COALESCE(ms.sum_delta, 0))::integer,
    0,
    (i.quantity - COALESCE(ms.sum_delta, 0))::integer,
    'Opening stock from backup restore',
    NULL,
    NULL,
    false,
    i.is_demo,
    i.created_at
  FROM pg_temp.tmp_backup_items i
  LEFT JOIN movement_sums ms ON ms.item_id = i.id
  WHERE COALESCE(ms.sum_delta, 0) <> i.quantity;

  -- 2. Enforce record caps (50,000 primary / 200,000 total rows)
  SELECT
    (SELECT COUNT(*)::integer FROM pg_temp.tmp_backup_items),
    (SELECT COUNT(*)::integer FROM pg_temp.tmp_backup_items WHERE NOT is_deleted),
    (SELECT COUNT(*)::integer FROM pg_temp.tmp_backup_items WHERE is_deleted),
    (SELECT COUNT(*)::integer FROM pg_temp.tmp_backup_sales),
    (SELECT COUNT(*)::integer FROM pg_temp.tmp_backup_sale_lines),
    (SELECT COUNT(*)::integer FROM pg_temp.tmp_backup_customers),
    (SELECT COUNT(*)::integer FROM pg_temp.tmp_backup_expenses),
    (SELECT COUNT(*)::integer FROM pg_temp.tmp_backup_payments),
    (SELECT COUNT(*)::integer FROM pg_temp.tmp_backup_movements),
    COALESCE((SELECT SUM(quantity::bigint * selling_price_ngwee) FROM pg_temp.tmp_backup_items WHERE NOT is_deleted), 0)::bigint,
    COALESCE((SELECT SUM(computed_owed_ngwee) FROM pg_temp.tmp_backup_customers), 0)::bigint
  INTO
    v_items_count,
    v_active_items_count,
    v_archived_items_count,
    v_sales_count,
    v_sale_lines_count,
    v_customers_count,
    v_expenses_count,
    v_payments_count,
    v_movements_count,
    v_total_stock_value_ngwee,
    v_total_owed_ngwee;

  v_primary_records :=
    v_items_count + v_sales_count + v_customers_count + v_expenses_count + v_payments_count;
  v_total_records :=
    v_primary_records + v_sale_lines_count + v_movements_count;

  IF v_primary_records > 50000 OR v_total_records > 200000 THEN
    RAISE EXCEPTION 'Backup contains % primary records (% total rows including sale lines and stock movements), exceeding the 50,000 primary / 200,000 total restore limit.',
      v_primary_records, v_total_records
      USING ERRCODE = '22023', DETAIL = 'RECORD_LIMIT_EXCEEDED';
  END IF;

  v_preview := pg_catalog.jsonb_build_object(
    'format', p_format,
    'source_shop_name', p_source_shop_name,
    'items_count', v_items_count,
    'active_items_count', v_active_items_count,
    'archived_items_count', v_archived_items_count,
    'sales_count', v_sales_count,
    'sale_lines_count', v_sale_lines_count,
    'customers_count', v_customers_count,
    'expenses_count', v_expenses_count,
    'credit_payments_count', v_payments_count,
    'stock_movements_count', v_movements_count,
    'primary_records_count', v_primary_records,
    'total_records_count', v_total_records,
    'total_stock_value_ngwee', v_total_stock_value_ngwee,
    'total_owed_ngwee', v_total_owed_ngwee
  );

  IF COALESCE(p_dry_run, true) THEN
    RETURN pg_catalog.jsonb_build_object(
      'status', 'preview',
      'dry_run', true,
      'idempotent', p_already_imported,
      'already_imported', p_already_imported,
      'shop_has_existing_data', p_shop_has_data,
      'file_sha256', p_effective_sha,
      'preview', v_preview
    );
  END IF;

  IF p_already_imported THEN
    RETURN pg_catalog.jsonb_build_object(
      'status', 'duplicate',
      'dry_run', false,
      'idempotent', true,
      'already_imported', true,
      'shop_has_existing_data', p_shop_has_data,
      'file_sha256', p_effective_sha,
      'preview', v_preview
    );
  END IF;

  IF p_shop_has_data AND NOT COALESCE(p_allow_non_empty_shop, false) THEN
    RAISE EXCEPTION 'This shop already has records. Restore is only allowed into a new or empty shop unless you explicitly choose to merge into an existing shop.'
      USING ERRCODE = '23514', DETAIL = 'SHOP_NOT_EMPTY';
  END IF;

  IF p_shop_has_data THEN
    IF EXISTS (SELECT 1 FROM pg_temp.tmp_backup_items t JOIN public.items x ON x.shop_id = p_shop_id AND x.id = t.id)
       OR EXISTS (SELECT 1 FROM pg_temp.tmp_backup_customers t JOIN public.customers x ON x.shop_id = p_shop_id AND x.id = t.id)
       OR EXISTS (SELECT 1 FROM pg_temp.tmp_backup_sales t JOIN public.sales x ON x.shop_id = p_shop_id AND x.id = t.id)
       OR EXISTS (SELECT 1 FROM pg_temp.tmp_backup_payments t JOIN public.credit_payments x ON x.shop_id = p_shop_id AND x.id = t.id)
       OR EXISTS (SELECT 1 FROM pg_temp.tmp_backup_expenses t JOIN public.expenses x ON x.shop_id = p_shop_id AND x.id = t.id)
       OR EXISTS (SELECT 1 FROM pg_temp.tmp_backup_movements t JOIN public.stock_movements x ON x.shop_id = p_shop_id AND x.id = t.id)
    THEN
      RAISE EXCEPTION 'Some records in this backup already exist in this shop. Nothing was imported.'
        USING ERRCODE = '23505', DETAIL = 'RECORD_ID_CONFLICT';
    END IF;
  END IF;

  -- Capture expected aggregate sums from pre-reconciled temp tables
  SELECT
    COALESCE((SELECT SUM(total_amount_ngwee) FROM pg_temp.tmp_backup_sales), 0)::bigint,
    COALESCE((SELECT SUM(profit_ngwee) FROM pg_temp.tmp_backup_sales), 0)::bigint,
    COALESCE((SELECT SUM(line_total_ngwee) FROM pg_temp.tmp_backup_sale_lines), 0)::bigint,
    COALESCE((SELECT SUM(quantity::bigint) FROM pg_temp.tmp_backup_items), 0)::bigint,
    COALESCE((SELECT SUM(delta::bigint) FROM pg_temp.tmp_backup_movements), 0)::bigint
  INTO
    v_expected_sales_total_ngwee,
    v_expected_sales_profit_ngwee,
    v_expected_lines_total_ngwee,
    v_expected_stock_units,
    v_expected_movements_delta;

  INSERT INTO public.items (
    shop_id, id, name, unit_label, category, details, buying_price_ngwee, buying_price_known,
    selling_price_ngwee, quantity, low_stock_threshold, is_deleted,
    is_demo, last_sold_at, created_at, updated_at
  )
  SELECT
    p_shop_id, id, name, unit_label, category, details, buying_price_ngwee, buying_price_known,
    selling_price_ngwee, quantity, low_stock_threshold, is_deleted,
    is_demo, last_sold_at, created_at, updated_at
  FROM pg_temp.tmp_backup_items;

  INSERT INTO public.customers (
    shop_id, id, name, phone, notes, total_owed_ngwee,
    is_demo, created_at, updated_at
  )
  SELECT
    p_shop_id, id, name, phone, notes, computed_owed_ngwee,
    is_demo, created_at, updated_at
  FROM pg_temp.tmp_backup_customers;

  INSERT INTO public.sales (
    shop_id, id, items_count, total_amount_ngwee, total_cost_ngwee, profit_ngwee,
    missing_cost_revenue_ngwee, payment_type, momo_operator, customer_id,
    customer_name, customer_phone, receipt_number, payment_reference,
    note, local_date, cash_tendered_ngwee, change_given_ngwee,
    is_deleted, is_demo, created_at, updated_at
  )
  SELECT
    p_shop_id, id, items_count, total_amount_ngwee, total_cost_ngwee, profit_ngwee,
    missing_cost_revenue_ngwee, payment_type, momo_operator, customer_id,
    customer_name, customer_phone, receipt_number, payment_reference,
    note, local_date, cash_tendered_ngwee, change_given_ngwee,
    is_deleted, is_demo, created_at, updated_at
  FROM pg_temp.tmp_backup_sales;

  INSERT INTO public.sale_lines (
    shop_id, id, sale_id, line_index, item_id, item_name, unit_label,
    quantity, buying_price_ngwee, buying_price_known,
    selling_price_ngwee, line_total_ngwee, created_at
  )
  SELECT
    p_shop_id, id, sale_id, line_index, item_id, item_name, unit_label,
    quantity, buying_price_ngwee, buying_price_known,
    selling_price_ngwee, line_total_ngwee, created_at
  FROM pg_temp.tmp_backup_sale_lines;

  INSERT INTO public.credit_payments (
    shop_id, id, customer_id, customer_name, amount_ngwee, payment_method,
    note, local_date, is_demo, created_at
  )
  SELECT
    p_shop_id, id, customer_id, customer_name, amount_ngwee, payment_method,
    note, local_date, is_demo, created_at
  FROM pg_temp.tmp_backup_payments;

  INSERT INTO public.expenses (
    shop_id, id, category, amount_ngwee, note, is_deleted, created_at
  )
  SELECT
    p_shop_id, id, category, amount_ngwee, note, is_deleted, created_at
  FROM pg_temp.tmp_backup_expenses;

  INSERT INTO public.stock_movements (
    shop_id, id, item_id, item_name, type, delta, previous_quantity, new_quantity,
    reason, related_sale_id, requested_quantity, recount_needed, is_demo, created_at
  )
  SELECT
    p_shop_id, id, item_id, item_name, type, delta, previous_quantity, new_quantity,
    reason, related_sale_id, requested_quantity, recount_needed, is_demo, created_at
  FROM pg_temp.tmp_backup_movements;

  -- Final reconciliation check:
  -- When merging into a non-empty shop, run full `reconcile_shop_ledger(p_shop_id)`.
  -- When restoring into an empty shop (whose per-row math, foreign keys, credit
  -- balances, and stock movements were already reconciled above), run a cheap
  -- O(N) single-pass aggregate parity verification against the committed rows so
  -- large 2-year restores complete safely inside default PostgREST timeouts.
  IF p_shop_has_data THEN
    v_recon := public.reconcile_shop_ledger(p_shop_id);
    IF COALESCE((v_recon ->> 'total_differences')::integer, 1) <> 0 THEN
      RAISE EXCEPTION 'Backup restore failed ledger reconciliation (% difference(s)); rolled back.',
        COALESCE(v_recon ->> 'total_differences', '?')
        USING ERRCODE = '23514', DETAIL = 'RECONCILIATION_FAILED';
    END IF;
  ELSE
    SELECT
      COALESCE((SELECT SUM(total_amount_ngwee) FROM public.sales WHERE shop_id = p_shop_id), 0)::bigint,
      COALESCE((SELECT SUM(profit_ngwee) FROM public.sales WHERE shop_id = p_shop_id), 0)::bigint,
      COALESCE((SELECT SUM(line_total_ngwee) FROM public.sale_lines WHERE shop_id = p_shop_id), 0)::bigint,
      COALESCE((SELECT SUM(total_owed_ngwee) FROM public.customers WHERE shop_id = p_shop_id), 0)::bigint,
      COALESCE((SELECT SUM(quantity::bigint) FROM public.items WHERE shop_id = p_shop_id), 0)::bigint,
      COALESCE((SELECT SUM(delta::bigint) FROM public.stock_movements WHERE shop_id = p_shop_id), 0)::bigint
    INTO
      v_actual_sales_total_ngwee,
      v_actual_sales_profit_ngwee,
      v_actual_lines_total_ngwee,
      v_actual_owed_ngwee,
      v_actual_stock_units,
      v_actual_movements_delta;

    v_c1 := CASE
      WHEN v_actual_sales_total_ngwee <> v_expected_sales_total_ngwee
        OR v_actual_lines_total_ngwee <> v_expected_lines_total_ngwee
        OR v_actual_sales_total_ngwee <> v_actual_lines_total_ngwee
      THEN 1 ELSE 0
    END;
    v_c2 := CASE WHEN v_actual_sales_profit_ngwee <> v_expected_sales_profit_ngwee THEN 1 ELSE 0 END;
    v_c3 := CASE WHEN v_actual_owed_ngwee <> v_total_owed_ngwee THEN 1 ELSE 0 END;
    v_c4 := CASE
      WHEN v_actual_stock_units <> v_expected_stock_units
        OR v_actual_movements_delta <> v_expected_movements_delta
        OR v_actual_stock_units <> v_actual_movements_delta
      THEN 1 ELSE 0
    END;

    IF (v_c1 + v_c2 + v_c3 + v_c4) <> 0 THEN
      RAISE EXCEPTION 'Backup restore failed ledger reconciliation (% difference(s)); rolled back.',
        (v_c1 + v_c2 + v_c3 + v_c4)
        USING ERRCODE = '23514', DETAIL = 'RECONCILIATION_FAILED';
    END IF;

    v_recon := pg_catalog.jsonb_build_object(
      'checked_at', pg_catalog.clock_timestamp(),
      'shops_checked', 1,
      'total_differences', 0,
      'sale_line_mismatch_count', 0,
      'sale_profit_mismatch_count', 0,
      'customer_balance_mismatch_count', 0,
      'stock_movement_mismatch_count', 0,
      'sale_line_mismatches', '[]'::jsonb,
      'sale_profit_mismatches', '[]'::jsonb,
      'customer_balance_mismatches', '[]'::jsonb,
      'stock_movement_mismatches', '[]'::jsonb
    );
  END IF;

  INSERT INTO public.sync_operations (
    shop_id, operation_id, operation_type, outcome, applied_at
  ) VALUES (
    p_shop_id, p_op_id, 'backup_import', 'applied', v_now
  ) ON CONFLICT (shop_id, operation_id) DO NOTHING;

  INSERT INTO public.sync_operations (
    shop_id, operation_id, operation_type, outcome, applied_at
  ) VALUES (
    p_shop_id, v_sha_marker_id, 'backup_import', 'applied', v_now
  ) ON CONFLICT (shop_id, operation_id) DO NOTHING;

  INSERT INTO public.platform_audit (
    action,
    actor_user_id,
    shop_id,
    reason,
    metadata,
    created_at
  ) VALUES (
    'shop_backup_imported',
    p_actor_uid,
    p_shop_id,
    'Backup restored (' || p_format || ')',
    pg_catalog.jsonb_build_object(
      'format', p_format,
      'file_sha256', p_effective_sha,
      'operation_id', p_op_id,
      'allow_non_empty_shop', COALESCE(p_allow_non_empty_shop, false),
      'preview', v_preview
    ),
    v_now
  );

  UPDATE public.shops
     SET last_server_contact_at = GREATEST(last_server_contact_at, v_now)
   WHERE id = p_shop_id;

  RETURN pg_catalog.jsonb_build_object(
    'status', 'imported',
    'dry_run', false,
    'idempotent', false,
    'already_imported', false,
    'shop_has_existing_data', p_shop_has_data,
    'file_sha256', p_effective_sha,
    'preview', v_preview,
    'reconciliation', v_recon
  );
END;
$$;

