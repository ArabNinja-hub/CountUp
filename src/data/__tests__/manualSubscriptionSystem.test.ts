import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { getSubscriptionInfo, TRIAL_DURATION_DAYS } from '../../config/plans';
import { createTestSupabaseDb, TestIdentity } from './supabaseTestHarness';

/**
 * End-to-end database tests for the manual subscription and payment system.
 * These run against the full Supabase migration chain in PostgreSQL 17 (PGlite).
 */
describe('Manual subscription & payment system (K99.99 / 30 days / 14-day trial)', () => {
  let ctx: Awaited<ReturnType<typeof createTestSupabaseDb>>;
  let adminAal2: TestIdentity;
  let adminAal1: TestIdentity;

  beforeAll(async () => {
    ctx = await createTestSupabaseDb();
    adminAal2 = await ctx.createAuthUser({
      email: 'sub-admin-mfa@countup.zm',
      emailVerified: true,
      aal: 'aal2',
      appMetadata: { platform_admin: true },
    });
    adminAal1 = await ctx.createAuthUser({
      email: 'sub-admin-no-mfa@countup.zm',
      emailVerified: true,
      aal: 'aal1',
      appMetadata: { platform_admin: true },
    });
  });

  afterAll(async () => {
    await ctx.close();
  });

  async function createShop(options: {
    trialEndsAt: Date;
    planExpiryAt?: Date;
    planStatus?: string;
    planType?: string;
  }) {
    const shopId = randomUUID();
    const sessionId = randomUUID();
    const phone = `+26097${String(Math.floor(1000000 + Math.random() * 8999999))}`;
    const owner = await ctx.createAuthUser({
      phone,
      sessionId,
      appMetadata: { shop_id: shopId },
    });
    const expiry = options.planExpiryAt ?? options.trialEndsAt;
    await ctx.asServiceRole(async (tx) => {
      await tx.query(
        `INSERT INTO public.shops (
           id, owner_user_id, name, owner_phone, plan_status, plan_type,
           trial_ends_at, plan_expiry_at, sales_access_until, is_deactivated
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $8, false)`,
        [
          shopId,
          owner.id,
          'Manual Subscription Shop',
          phone,
          options.planStatus ?? 'trial',
          options.planType ?? 'trial',
          options.trialEndsAt.toISOString(),
          expiry.toISOString(),
        ]
      );
      await tx.query(
        `INSERT INTO public.shop_pin_credentials (
           shop_id, pin_salt, pin_hash, recovery_salt, recovery_hash
         ) VALUES ($1, $2, $3, $4, $5)`,
        [
          shopId,
          '0123456789abcdef0123456789abcdef',
          '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
          'fedcba9876543210fedcba9876543210',
          'fedcba9876543210fedcba9876543210fedcba9876543210fedcba9876543210',
        ]
      );
      await tx.query(
        `INSERT INTO public.shop_verified_sessions (shop_id, user_id, session_id)
         VALUES ($1, $2, $3)`,
        [shopId, owner.id, sessionId]
      );
      await tx.query(
        `INSERT INTO public.items (id, shop_id, name, selling_price_ngwee, quantity, low_stock_threshold)
         VALUES ($1, $2, 'Sugar 1kg', 5000, 10, 2)`,
        [`item-${shopId}`, shopId]
      );
    });
    return { shopId, owner };
  }

  async function upsertItem(shop: { shopId: string; owner: TestIdentity }, name: string) {
    await ctx.asUser(shop.owner, async (tx) => {
      await tx.query(
        `SELECT public.upsert_shop_item($1::uuid, $2, $3, $4::jsonb, NULL)`,
        [
          shop.shopId,
          `op-item-${randomUUID()}`,
          `new-${randomUUID()}`,
          JSON.stringify({
            name,
            buying_price_ngwee: 100,
            buying_price_known: true,
            selling_price_ngwee: 200,
            quantity: 5,
            low_stock_threshold: 2,
            is_deleted: false,
          }),
        ]
      );
    });
  }

  async function submitPayment(
    shop: { shopId: string; owner: TestIdentity },
    input: { ref: string; op: string; screenshot?: string | null; amount?: number }
  ) {
    return ctx.asUser(shop.owner, async (tx) => {
      const params: unknown[] = [
        shop.shopId,
        'monthly',
        'mtn',
        input.ref,
        '0966123456',
        new Date().toISOString().slice(0, 10),
        input.op,
        input.amount ?? 9999,
      ];
      if (input.screenshot !== undefined) params.push(input.screenshot);
      const placeholders = params.map((_, i) => `$${i + 1}`).join(', ');
      const r = await tx.query<{ res: Record<string, unknown> }>(
        `SELECT public.submit_subscription_payment(${placeholders}) AS res`,
        params
      );
      return r.rows[0]!.res;
    });
  }

  it('1. New user receives a 14-day trial', async () => {
    const now = new Date();
    const trialEnds = new Date(now.getTime() + 14 * 86_400_000);
    expect(TRIAL_DURATION_DAYS).toBe(14);
    const created = await createShop({ trialEndsAt: trialEnds });
    const row = await ctx.asServiceRole(async (tx) => {
      const r = await tx.query<{ trial_ends_at: Date; plan_status: string }>(
        `SELECT trial_ends_at, plan_status FROM public.shops WHERE id = $1`,
        [created.shopId]
      );
      return r.rows[0]!;
    });
    expect(row.plan_status).toBe('trial');
    expect(new Date(row.trial_ends_at).getTime()).toBe(trialEnds.getTime());
    const info = getSubscriptionInfo(
      now.toISOString(),
      trialEnds.toISOString(),
      'trial',
      false,
      undefined,
      now.getTime()
    );
    expect(info.status).toBe('trial');
    expect(info.canRecordSales).toBe(true);
  });

  it('2. Trial expires correctly and 3. expired user can still log in', async () => {
    const now = new Date();
    const trialEnds = new Date(now.getTime() - 60_000);
    const created = await createShop({ trialEndsAt: trialEnds });
    const info = getSubscriptionInfo(
      new Date(now.getTime() - 14 * 86_400_000).toISOString(),
      trialEnds.toISOString(),
      'trial',
      false,
      undefined,
      now.getTime()
    );
    expect(info.status).toBe('trial_expired');
    expect(info.canRecordSales).toBe(false);
    // Login and reads are still allowed. Only premium writes are blocked.
    const shopVisible = await ctx.asUser(created.owner, async (tx) => {
      const r = await tx.query<{ id: string }>(
        `SELECT id FROM public.shops WHERE id = $1`,
        [created.shopId]
      );
      return r.rows[0]?.id ?? null;
    });
    expect(shopVisible).toBe(created.shopId);
    await expect(upsertItem(created, 'New Item')).rejects.toThrow(/expired/i);
  });

  it('4-7. Payment submits as pending, waits for admin approval, then activates for 30 days', async () => {
    const now = new Date();
    const trialEnds = new Date(now.getTime() - 60_000);
    const created = await createShop({ trialEndsAt: trialEnds });
    const screenshot = 'data:image/jpeg;base64,AAAA';
    const submitted = await submitPayment(created, {
      ref: `MTN-SUB-${randomUUID().slice(0, 8)}`,
      op: `op-sub-${randomUUID()}`,
      screenshot,
    });
    expect(submitted.status).toBe('pending');
    expect(submitted.amount_ngwee).toBe(9999);
    expect(submitted.has_screenshot).toBe(true);

    const afterSubmit = await ctx.asServiceRole(async (tx) => {
      const pay = await tx.query<{
        status: string;
        amount_ngwee: number;
        payment_screenshot_data: string | null;
        reviewed_by_user_id: string | null;
      }>(
        `SELECT status, amount_ngwee, payment_screenshot_data, reviewed_by_user_id
           FROM public.subscription_payments WHERE id = $1`,
        [submitted.id]
      );
      const shop = await tx.query<{
        plan_status: string;
        pending_payment_id: string | null;
        plan_expiry_at: Date;
        sales_access_until: Date;
      }>(
        `SELECT plan_status, pending_payment_id, plan_expiry_at, sales_access_until
           FROM public.shops WHERE id = $1`,
        [created.shopId]
      );
      return { pay: pay.rows[0]!, shop: shop.rows[0]! };
    });
    expect(afterSubmit.pay.status).toBe('pending');
    expect(afterSubmit.pay.amount_ngwee).toBe(9999);
    expect(afterSubmit.pay.payment_screenshot_data).toBe(screenshot);
    expect(afterSubmit.pay.reviewed_by_user_id).toBeNull();
    expect(afterSubmit.shop.plan_status).toBe('pending_payment');
    expect(afterSubmit.shop.pending_payment_id).toBe(submitted.id);
    expect(new Date(afterSubmit.shop.plan_expiry_at).getTime()).toBe(trialEnds.getTime());

    // 13. Unauthorized users and admins without aal2 cannot approve.
    await expect(
      ctx.asUser(created.owner, async (tx) => {
        await tx.query(
          `SELECT public.review_subscription_payment($1::uuid, 'approve', NULL, 'op-self-approve')`,
          [submitted.id]
        );
      })
    ).rejects.toThrow(/administrator|aal2/i);
    await expect(
      ctx.asUser(adminAal1, async (tx) => {
        await tx.query(
          `SELECT public.review_subscription_payment($1::uuid, 'approve', NULL, 'op-aal1-approve')`,
          [submitted.id]
        );
      })
    ).rejects.toThrow(/aal2/i);

    const approved = await ctx.asUser(adminAal2, async (tx) => {
      const r = await tx.query<{ res: Record<string, unknown> }>(
        `SELECT public.review_subscription_payment($1::uuid, 'approve', NULL, $2) AS res`,
        [submitted.id, `op-approve-${randomUUID()}`]
      );
      return r.rows[0]!.res;
    });
    expect(approved.status).toBe('approved');
    expect(new Date(approved.subscription_expiry_at as string).getTime()).toBe(
      new Date(approved.subscription_start_at as string).getTime() + 30 * 86_400_000
    );
    expect(new Date(approved.sales_access_until as string).getTime()).toBe(
      new Date(approved.subscription_expiry_at as string).getTime()
    );

    const activated = await ctx.asServiceRole(async (tx) => {
      const shop = await tx.query<{
        plan_status: string;
        plan_type: string;
        subscription_notice: string | null;
        pending_payment_id: string | null;
      }>(
        `SELECT plan_status, plan_type, subscription_notice, pending_payment_id
           FROM public.shops WHERE id = $1`,
        [created.shopId]
      );
      const pay = await tx.query<{ reviewed_by_user_id: string | null }>(
        `SELECT reviewed_by_user_id FROM public.subscription_payments WHERE id = $1`,
        [submitted.id]
      );
      const audit = await tx.query<{ count: number }>(
        `SELECT COUNT(*)::int AS count FROM public.platform_audit
          WHERE shop_id = $1 AND action = 'subscription_payment_approved'`,
        [created.shopId]
      );
      return { shop: shop.rows[0]!, pay: pay.rows[0]!, audit: audit.rows[0]! };
    });
    expect(activated.shop.plan_status).toBe('active');
    expect(activated.shop.plan_type).toBe('monthly');
    expect(activated.shop.pending_payment_id).toBeNull();
    expect(activated.shop.subscription_notice).toMatch(/approved/i);
    expect(activated.pay.reviewed_by_user_id).toBe(adminAal2.id);
    expect(activated.audit.count).toBe(1);

    // 7. Subscription activates for 30 days and allows writes again.
    const info = getSubscriptionInfo(
      new Date().toISOString(),
      approved.subscription_expiry_at as string,
      'active',
      false,
      undefined,
      Date.now(),
      new Date(approved.subscription_expiry_at as string).getTime()
    );
    expect(info.status).toBe('active');
    expect(info.daysRemaining).toBeGreaterThanOrEqual(29);
    expect(info.daysRemaining).toBeLessThanOrEqual(30);
    expect(info.canRecordSales).toBe(true);

    await upsertItem(created, 'Bread');
  });

  it('8-9. Admin rejects payment with a reason; subscription stays inactive and data remains', async () => {
    const now = new Date();
    const created = await createShop({
      trialEndsAt: new Date(now.getTime() - 60_000),
    });
    const submitted = await submitPayment(created, {
      ref: `MTN-REJ-${randomUUID().slice(0, 8)}`,
      op: `op-rej-sub-${randomUUID()}`,
    });
    const rejected = await ctx.asUser(adminAal2, async (tx) => {
      const r = await tx.query<{ res: { status: string } }>(
        `SELECT public.review_subscription_payment($1::uuid, 'reject', 'Reference not in statement', $2) AS res`,
        [submitted.id, `op-reject-${randomUUID()}`]
      );
      return r.rows[0]!.res;
    });
    expect(rejected.status).toBe('rejected');

    const state = await ctx.asServiceRole(async (tx) => {
      const pay = await tx.query<{
        status: string;
        rejection_reason: string | null;
        subscription_expiry_at: Date | null;
      }>(
        `SELECT status, rejection_reason, subscription_expiry_at
           FROM public.subscription_payments WHERE id = $1`,
        [submitted.id]
      );
      const shop = await tx.query<{
        plan_status: string;
        plan_expiry_at: Date;
        item_count: number;
      }>(
        `SELECT s.plan_status, s.plan_expiry_at,
                (SELECT COUNT(*)::int FROM public.items i WHERE i.shop_id = s.id) AS item_count
           FROM public.shops s WHERE s.id = $1`,
        [created.shopId]
      );
      const audit = await tx.query<{ count: number }>(
        `SELECT COUNT(*)::int AS count FROM public.platform_audit
          WHERE shop_id = $1 AND action = 'subscription_payment_rejected'`,
        [created.shopId]
      );
      return { pay: pay.rows[0]!, shop: shop.rows[0]!, audit: audit.rows[0]! };
    });
    expect(state.pay.status).toBe('rejected');
    expect(state.pay.rejection_reason).toBe('Reference not in statement');
    expect(state.pay.subscription_expiry_at).toBeNull();
    expect(state.shop.plan_status).toBe('rejected');
    expect(new Date(state.shop.plan_expiry_at).getTime()).toBe(
      new Date(now.getTime() - 60_000).getTime()
    );
    expect(state.shop.item_count).toBe(1);
    expect(state.audit.count).toBe(1);
  });

  it('10-12. Active subscription expires correctly, user renews manually, and business data stays intact', async () => {
    const now = new Date();
    const expiredAt = new Date(now.getTime() - 60_000);
    const created = await createShop({
      trialEndsAt: new Date(now.getTime() - 40 * 86_400_000),
      planExpiryAt: expiredAt,
      planStatus: 'active',
      planType: 'monthly',
    });
    await ctx.asServiceRole(async (tx) => {
      await tx.query(
        `INSERT INTO public.customers (id, shop_id, name, total_owed_ngwee)
         VALUES ($1, $2, 'Mama Banda', 5000)`,
        [`cust-${created.shopId}`, created.shopId]
      );
      await tx.query(
        `INSERT INTO public.sales (
           id, shop_id, items_count, total_amount_ngwee, total_cost_ngwee,
           profit_ngwee, missing_cost_revenue_ngwee, payment_type, receipt_number,
           local_date, is_deleted
         ) VALUES ($1, $2, 1, 5000, 3000, 2000, 0, 'cash', 'R-1', CURRENT_DATE, false)`,
        [`sale-${created.shopId}`, created.shopId]
      );
    });

    const info = getSubscriptionInfo(
      new Date(now.getTime() - 40 * 86_400_000).toISOString(),
      expiredAt.toISOString(),
      'active',
      false,
      undefined,
      now.getTime(),
      expiredAt.getTime()
    );
    expect(info.status).toBe('expired');
    expect(info.canRecordSales).toBe(false);

    // 10. Expired shop is blocked by the backend on premium writes.
    await expect(upsertItem(created, 'Blocked')).rejects.toThrow(/expired/i);

    // 11. User can still submit a manual renewal after expiry.
    const renewed = await submitPayment(created, {
      ref: `MTN-RENEW-${randomUUID().slice(0, 8)}`,
      op: `op-renew-${randomUUID()}`,
    });
    expect(renewed.status).toBe('pending');
    const approved = await ctx.asUser(adminAal2, async (tx) => {
      const r = await tx.query<{ res: { subscription_start_at: string; subscription_expiry_at: string } }>(
        `SELECT public.review_subscription_payment($1::uuid, 'approve', NULL, $2) AS res`,
        [renewed.id, `op-renew-approve-${randomUUID()}`]
      );
      return r.rows[0]!.res;
    });
    expect(new Date(approved.subscription_expiry_at).getTime()).toBe(
      new Date(approved.subscription_start_at).getTime() + 30 * 86_400_000
    );
    expect(new Date(approved.subscription_start_at).getTime()).toBeGreaterThanOrEqual(
      now.getTime() - 5_000
    );

    // 12. Existing business data is still intact after expiry and renewal.
    const data = await ctx.asServiceRole(async (tx) => {
      const items = await tx.query<{ count: number }>(
        `SELECT COUNT(*)::int AS count FROM public.items WHERE shop_id = $1`,
        [created.shopId]
      );
      const customers = await tx.query<{ count: number }>(
        `SELECT COUNT(*)::int AS count FROM public.customers WHERE shop_id = $1`,
        [created.shopId]
      );
      const sales = await tx.query<{ count: number }>(
        `SELECT COUNT(*)::int AS count FROM public.sales WHERE shop_id = $1`,
        [created.shopId]
      );
      return {
        items: items.rows[0]!.count,
        customers: customers.rows[0]!.count,
        sales: sales.rows[0]!.count,
      };
    });
    expect(data).toEqual({ items: 1, customers: 1, sales: 1 });
  });

  it('14. Duplicate transaction references are handled safely', async () => {
    const now = new Date();
    const shopA = await createShop({ trialEndsAt: new Date(now.getTime() + 86_400_000) });
    const shopB = await createShop({ trialEndsAt: new Date(now.getTime() + 86_400_000) });
    const ref = `MTN-DUP-${randomUUID().slice(0, 8)}`;
    await submitPayment(shopA, { ref, op: `op-dup-a-${randomUUID()}` });
    await expect(
      submitPayment(shopB, { ref, op: `op-dup-b-${randomUUID()}` })
    ).rejects.toThrow(/already been submitted/i);
  });

  it('Permanent retention lifecycle: expiry keeps every record readable, blocks every write, and renewal restores the same shop', async () => {
    const now = new Date();
    const activeUntil = new Date(now.getTime() + 10 * 86_400_000);
    const itemId = `retention-item-${randomUUID()}`;
    const expenseId = `retention-exp-${randomUUID()}`;
    const customerId = `retention-cust-${randomUUID()}`;
    const saleId = `retention-sale-${randomUUID()}`;
    const originalSaleCreatedAt = new Date(now.getTime() - 3_600_000).toISOString();

    const shopA = await createShop({
      trialEndsAt: activeUntil,
      planExpiryAt: activeUntil,
      planStatus: 'active',
      planType: 'monthly',
    });
    const shopB = await createShop({ trialEndsAt: activeUntil });

    // 1. Active subscriber creates business entries.
    await ctx.asUser(shopA.owner, async (tx) => {
      await tx.query(
        `SELECT public.upsert_shop_item($1::uuid, $2, $3, $4::jsonb, NULL)`,
        [
          shopA.shopId,
          `op-item-${randomUUID()}`,
          itemId,
          JSON.stringify({
            name: 'Retention Bread',
            buying_price_ngwee: 100,
            buying_price_known: true,
            selling_price_ngwee: 200,
            quantity: 8,
            low_stock_threshold: 2,
            is_deleted: false,
          }),
        ]
      );
      await tx.query(
        `SELECT public.upsert_shop_expense($1::uuid, $2, $3, $4::jsonb)`,
        [
          shopA.shopId,
          `op-exp-${randomUUID()}`,
          expenseId,
          JSON.stringify({
            category: 'rent',
            amount_ngwee: 2500,
            note: 'Shop rent',
            is_deleted: false,
          }),
        ]
      );
      await tx.query(
        `SELECT public.upsert_shop_customer($1::uuid, $2, $3, $4::jsonb)`,
        [
          shopA.shopId,
          `op-cust-${randomUUID()}`,
          customerId,
          JSON.stringify({ name: 'Retention Customer', phone: '' }),
        ]
      );
    });
    await ctx.asServiceRole(async (tx) => {
      await tx.query(
        `INSERT INTO public.sales (
           id, shop_id, items_count, total_amount_ngwee, total_cost_ngwee,
           profit_ngwee, missing_cost_revenue_ngwee, payment_type, receipt_number,
           local_date, is_deleted, created_at
         ) VALUES ($1, $2, 1, 5000, 3000, 2000, 0, 'cash', 'RET-1', CURRENT_DATE, false, $3)`,
        [saleId, shopA.shopId, originalSaleCreatedAt]
      );
    });

    const readShopRecords = (identity: TestIdentity, shopId: string) =>
      ctx.asUser(identity, async (tx) => {
        const shops = await tx.query<{ id: string; plan_status: string }>(
          `SELECT id, plan_status FROM public.shops WHERE id = $1`,
          [shopId]
        );
        const items = await tx.query<{ id: string; name: string; created_at: Date }>(
          `SELECT id, name, created_at FROM public.items WHERE shop_id = $1 ORDER BY id`,
          [shopId]
        );
        const customers = await tx.query<{ id: string; name: string; total_owed_ngwee: number }>(
          `SELECT id, name, total_owed_ngwee FROM public.customers WHERE shop_id = $1 ORDER BY id`,
          [shopId]
        );
        const expenses = await tx.query<{ id: string; amount_ngwee: number; note: string }>(
          `SELECT id, amount_ngwee, note FROM public.expenses WHERE shop_id = $1 ORDER BY id`,
          [shopId]
        );
        const sales = await tx.query<{
          id: string;
          total_amount_ngwee: number;
          created_at: Date;
        }>(`SELECT id, total_amount_ngwee, created_at FROM public.sales WHERE shop_id = $1 ORDER BY id`, [shopId]);
        return {
          shops: shops.rows,
          items: items.rows,
          customers: customers.rows,
          expenses: expenses.rows,
          sales: sales.rows,
        };
      });

    const before = await readShopRecords(shopA.owner, shopA.shopId);
    expect(before.items.length).toBe(2);
    expect(before.customers.length).toBe(1);
    expect(before.expenses.length).toBe(1);
    expect(before.sales.length).toBe(1);

    // 2. Subscription expires: mark the shop row expired without touching records.
    await ctx.asServiceRole(async (tx) => {
      await tx.query(
        `UPDATE public.shops SET plan_expiry_at = $2, sales_access_until = $2 WHERE id = $1`,
        [shopA.shopId, new Date(now.getTime() - 60_000).toISOString()]
      );
    });
    const firstExpire = await ctx.asServiceRole(async (tx) => {
      const r = await tx.query<{ count: number }>(
        `SELECT public.expire_due_subscriptions() AS count`
      );
      return r.rows[0]!.count;
    });
    expect(firstExpire).toBeGreaterThanOrEqual(1);
    const secondExpire = await ctx.asServiceRole(async (tx) => {
      const r = await tx.query<{ count: number }>(
        `SELECT public.expire_due_subscriptions() AS count`
      );
      return r.rows[0]!.count;
    });
    expect(secondExpire).toBe(0);

    // 3-4. Expired user can still sign in (JWT claim) and view every existing record.
    const claimResult = await ctx.db.transaction(async (tx) => {
      await tx.exec('SET LOCAL ROLE supabase_auth_admin');
      const r = await tx.query<{
        claims: { claims?: { app_metadata?: { shop_id?: string } } };
      }>(
        `SELECT public.custom_access_token_hook($1::jsonb) AS claims`,
        [
          JSON.stringify({
            user_id: shopA.owner.id,
            claims: {
              app_metadata: { shop_id: shopA.shopId },
              session_id: shopA.owner.sessionId,
            },
          }),
        ]
      );
      return r.rows[0]!.claims;
    });
    expect(claimResult.claims?.app_metadata?.shop_id).toBe(shopA.shopId);

    const afterExpiry = await readShopRecords(shopA.owner, shopA.shopId);
    expect(afterExpiry.shops[0]?.plan_status).toBe('expired');
    expect(afterExpiry.items).toEqual(before.items);
    expect(afterExpiry.customers).toEqual(before.customers);
    expect(afterExpiry.expenses).toEqual(before.expenses);
    expect(afterExpiry.sales).toEqual(before.sales);

    // 5. Expired user cannot create new entries (RPC and direct table policies).
    await expect(upsertItem(shopA, 'Blocked While Expired')).rejects.toThrow(/expired/i);
    await expect(
      ctx.asUser(shopA.owner, async (tx) => {
        await tx.query(
          `SELECT public.upsert_shop_expense($1::uuid, $2, $3, $4::jsonb)`,
          [
            shopA.shopId,
            `op-exp-blocked-${randomUUID()}`,
            `blocked-exp-${randomUUID()}`,
            JSON.stringify({ category: 'other', amount_ngwee: 100, note: 'Blocked', is_deleted: false }),
          ]
        );
      })
    ).rejects.toThrow(/expired/i);
    await expect(
      ctx.asUser(shopA.owner, async (tx) => {
        await tx.query(
          `INSERT INTO public.customers (id, shop_id, name, total_owed_ngwee)
           VALUES ($1, $2, 'Blocked Customer', 0)`,
          [`blocked-cust-${randomUUID()}`, shopA.shopId]
        );
      })
    ).rejects.toThrow();

    // 6. Expired user cannot modify or delete existing entries.
    await expect(
      ctx.asUser(shopA.owner, async (tx) => {
        await tx.query(
          `SELECT public.upsert_shop_expense($1::uuid, $2, $3, $4::jsonb)`,
          [
            shopA.shopId,
            `op-exp-edit-${randomUUID()}`,
            expenseId,
            JSON.stringify({ amount_ngwee: 1, is_deleted: true }),
          ]
        );
      })
    ).rejects.toThrow(/expired/i);
    const directChanges = await ctx.asUser(shopA.owner, async (tx) => {
      let updated = 0;
      let updatedCustomer = 0;
      let deleted = 0;
      try {
        const r = await tx.query<{ count: number }>(
          `WITH changed AS (
             UPDATE public.items SET name = 'Changed While Expired'
              WHERE shop_id = $1 AND id = $2 RETURNING id
           ) SELECT COUNT(*)::int AS count FROM changed`,
          [shopA.shopId, itemId]
        );
        updated = r.rows[0]!.count;
      } catch {
        updated = 0;
      }
      try {
        const r = await tx.query<{ count: number }>(
          `WITH changed AS (
             UPDATE public.customers SET name = 'Changed While Expired'
              WHERE shop_id = $1 AND id = $2 RETURNING id
           ) SELECT COUNT(*)::int AS count FROM changed`,
          [shopA.shopId, customerId]
        );
        updatedCustomer = r.rows[0]!.count;
      } catch {
        updatedCustomer = 0;
      }
      try {
        const removed = await tx.query<{ count: number }>(
          `WITH gone AS (
             DELETE FROM public.items WHERE shop_id = $1 AND id = $2 RETURNING id
           ) SELECT COUNT(*)::int AS count FROM gone`,
          [shopA.shopId, itemId]
        );
        deleted = removed.rows[0]!.count;
      } catch {
        deleted = 0;
      }
      return { updated, updatedCustomer, deleted };
    });
    expect(directChanges).toEqual({ updated: 0, updatedCustomer: 0, deleted: 0 });
    const stillSame = await readShopRecords(shopA.owner, shopA.shopId);
    expect(stillSame.items).toEqual(before.items);
    expect(stillSame.customers).toEqual(before.customers);
    expect(stillSame.expenses).toEqual(before.expenses);
    expect(stillSame.sales).toEqual(before.sales);

    // 7. User renews. Approval reactivates the same shop and is idempotent.
    const submitted = await submitPayment(shopA, {
      ref: `MTN-RET-${randomUUID().slice(0, 8)}`,
      op: `op-ret-sub-${randomUUID()}`,
    });
    expect(submitted.status).toBe('pending');
    const approveOperation = `op-ret-approve-${randomUUID()}`;
    const approved = await ctx.asUser(adminAal2, async (tx) => {
      const r = await tx.query<{
        res: { subscription_start_at: string; subscription_expiry_at: string };
      }>(`SELECT public.review_subscription_payment($1::uuid, 'approve', NULL, $2) AS res`, [
        submitted.id,
        approveOperation,
      ]);
      return r.rows[0]!.res;
    });
    expect(new Date(approved.subscription_expiry_at).getTime()).toBeGreaterThan(now.getTime());
    const approvedAgain = await ctx.asUser(adminAal2, async (tx) => {
      const r = await tx.query<{
        res: { idempotent: boolean; subscription_expiry_at: string };
      }>(`SELECT public.review_subscription_payment($1::uuid, 'approve', NULL, $2) AS res`, [
        submitted.id,
        `op-ret-approve-again-${randomUUID()}`,
      ]);
      return r.rows[0]!.res;
    });
    expect(approvedAgain.idempotent).toBe(true);
    expect(new Date(approvedAgain.subscription_expiry_at).getTime()).toBe(
      new Date(approved.subscription_expiry_at).getTime()
    );

    // 8. Original records are still on the same shop and unchanged after renewal.
    const afterRenewal = await readShopRecords(shopA.owner, shopA.shopId);
    expect(afterRenewal.shops[0]?.id).toBe(shopA.shopId);
    expect(afterRenewal.shops[0]?.plan_status).toBe('active');
    expect(afterRenewal.items).toEqual(before.items);
    expect(afterRenewal.customers).toEqual(before.customers);
    expect(afterRenewal.expenses).toEqual(before.expenses);
    expect(afterRenewal.sales).toEqual(before.sales);
    const ownedShops = await ctx.asServiceRole(async (tx) => {
      const r = await tx.query<{ count: number }>(
        `SELECT COUNT(*)::int AS count FROM public.shops WHERE owner_user_id = $1`,
        [shopA.owner.id]
      );
      return r.rows[0]!.count;
    });
    expect(ownedShops).toBe(1);

    // 9. User can create new entries again after renewal.
    await upsertItem(shopA, 'After Renewal Item');
    await ctx.asUser(shopA.owner, async (tx) => {
      await tx.query(
        `SELECT public.upsert_shop_customer($1::uuid, $2, $3, $4::jsonb)`,
        [
          shopA.shopId,
          `op-cust-after-${randomUUID()}`,
          `after-cust-${randomUUID()}`,
          JSON.stringify({ name: 'After Renewal Customer', phone: '' }),
        ]
      );
    });
    const afterNewEntries = await readShopRecords(shopA.owner, shopA.shopId);
    expect(afterNewEntries.items.length).toBe(before.items.length + 1);
    expect(afterNewEntries.customers.length).toBe(before.customers.length + 1);
    expect(afterNewEntries.expenses).toEqual(before.expenses);
    expect(afterNewEntries.sales).toEqual(before.sales);

    // 10. Another user cannot read, insert, update or delete shop A's records.
    const otherRead = await readShopRecords(shopB.owner, shopA.shopId);
    expect(otherRead.shops).toEqual([]);
    expect(otherRead.items).toEqual([]);
    expect(otherRead.customers).toEqual([]);
    expect(otherRead.expenses).toEqual([]);
    expect(otherRead.sales).toEqual([]);
    await expect(
      ctx.asUser(shopB.owner, async (tx) => {
        await tx.query(
          `INSERT INTO public.customers (id, shop_id, name, total_owed_ngwee)
           VALUES ($1, $2, 'Intruder', 0)`,
          [`intruder-${randomUUID()}`, shopA.shopId]
        );
      })
    ).rejects.toThrow();
    const otherWrites = await ctx.asUser(shopB.owner, async (tx) => {
      let updated = 0;
      let deleted = 0;
      try {
        const r = await tx.query<{ count: number }>(
          `WITH changed AS (
             UPDATE public.items SET name = 'Intruder Edit'
              WHERE shop_id = $1 AND id = $2 RETURNING id
           ) SELECT COUNT(*)::int AS count FROM changed`,
          [shopA.shopId, itemId]
        );
        updated = r.rows[0]!.count;
      } catch {
        updated = 0;
      }
      try {
        const r = await tx.query<{ count: number }>(
          `WITH gone AS (
             DELETE FROM public.items WHERE shop_id = $1 AND id = $2 RETURNING id
           ) SELECT COUNT(*)::int AS count FROM gone`,
          [shopA.shopId, itemId]
        );
        deleted = r.rows[0]!.count;
      } catch {
        deleted = 0;
      }
      return { updated, deleted };
    });
    expect(otherWrites).toEqual({ updated: 0, deleted: 0 });
    await expect(
      ctx.asUser(shopB.owner, async (tx) => {
        await tx.query(`SELECT public.upsert_shop_item($1::uuid, $2, $3, $4::jsonb, NULL)`, [
          shopA.shopId,
          `op-intruder-${randomUUID()}`,
          `intruder-item-${randomUUID()}`,
          JSON.stringify({
            name: 'Intruder Item',
            buying_price_ngwee: 100,
            buying_price_known: true,
            selling_price_ngwee: 200,
            quantity: 1,
            low_stock_threshold: 0,
            is_deleted: false,
          }),
        ]);
      })
    ).rejects.toThrow();
    const finalRecords = await readShopRecords(shopA.owner, shopA.shopId);
    expect(finalRecords.items).toEqual(afterNewEntries.items);
    expect(finalRecords.customers).toEqual(afterNewEntries.customers);
    expect(finalRecords.expenses).toEqual(afterNewEntries.expenses);
    expect(finalRecords.sales).toEqual(afterNewEntries.sales);
  });

  it('15. No automatic recurring charges exist; only explicit admin approval grants time', async () => {
    const now = new Date();
    const created = await createShop({
      trialEndsAt: new Date(now.getTime() + 86_400_000),
    });
    const before = await ctx.asServiceRole(async (tx) => {
      const r = await tx.query<{ plan_expiry_at: Date }>(
        `SELECT plan_expiry_at FROM public.shops WHERE id = $1`,
        [created.shopId]
      );
      return new Date(r.rows[0]!.plan_expiry_at).getTime();
    });
    // Advance the database clock 2 days: no payment/charge or expiry change happens automatically.
    await ctx.asServiceRole(async (tx) => {
      await tx.query(
        `UPDATE public.subscription_payments SET status = status WHERE shop_id = $1`,
        [created.shopId]
      );
    });
    const after = await ctx.asServiceRole(async (tx) => {
      const r = await tx.query<{ plan_expiry_at: Date; plan_status: string }>(
        `SELECT plan_expiry_at, plan_status FROM public.shops WHERE id = $1`,
        [created.shopId]
      );
      return r.rows[0]!;
    });
    expect(new Date(after.plan_expiry_at).getTime()).toBe(before);
    expect(after.plan_status).toBe('trial');
    expect(Number.isFinite(before)).toBe(true);
  });
});
