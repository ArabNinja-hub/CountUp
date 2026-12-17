import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestSupabaseDb, type TestIdentity } from './supabaseTestHarness';

describe('admin shop deletion', () => {
  let db: Awaited<ReturnType<typeof createTestSupabaseDb>>;
  let admin: TestIdentity;
  let weakAdmin: TestIdentity;
  let owner: TestIdentity;
  const shopId = randomUUID();
  const hash = 'a'.repeat(64);

  beforeAll(async () => {
    db = await createTestSupabaseDb();
    admin = await db.createAuthUser({ aal: 'aal2', appMetadata: { platform_admin: true } });
    weakAdmin = await db.createAuthUser({ aal: 'aal1', appMetadata: { platform_admin: true } });
    owner = await db.createAuthUser({});
    await db.asServiceRole(async (tx) => {
      await tx.query(
        `INSERT INTO public.shops (id, owner_user_id, name, owner_phone, trial_ends_at, plan_expiry_at, sales_access_until, is_deactivated, plan_status) VALUES ($1, $2, 'Delete Test', '+260977123456', now(), now(), now(), true, 'suspended')`,
        [shopId, owner.id]
      );
      await tx.query(
        `INSERT INTO public.used_trial_phones (phone_hash, first_shop_id, first_user_id) VALUES ($1, $2, $3)`,
        [hash, shopId, owner.id]
      );
    });
  });
  afterAll(async () => {
    await db?.close();
  });

  it('blocks deleting an admin’s own shop and fails closed for missing suspended trial history', async () => {
    const ownShop = randomUUID();
    const missingGuardShop = randomUUID();
    const other = await db.createAuthUser({});
    await db.asServiceRole(async (tx) => {
      for (const [id, uid] of [
        [ownShop, admin.id],
        [missingGuardShop, other.id],
      ]) {
        await tx.query(
          `INSERT INTO public.shops (id, owner_user_id, name, owner_phone, trial_ends_at, plan_expiry_at, sales_access_until, is_deactivated, plan_status) VALUES ($1, $2, 'Protected', '+260977123457', now(), now(), now(), true, 'suspended')`,
          [id, uid]
        );
      }
    });
    await expect(
      db.asUser(admin, (tx) => tx.query('SELECT public.admin_delete_shop($1, NULL)', [ownShop]))
    ).rejects.toThrow(/own shop/);
    await expect(
      db.asUser(admin, (tx) =>
        tx.query('SELECT public.admin_delete_shop($1, NULL)', [missingGuardShop])
      )
    ).rejects.toThrow(/trial history/);
    await db.asServiceRole(async (tx) => {
      expect(
        (
          await tx.query('SELECT id FROM public.shops WHERE id = ANY($1::uuid[])', [
            [ownShop, missingGuardShop],
          ])
        ).rows
      ).toHaveLength(2);
    });
  });

  it('requires admin MFA and atomically deletes the shop while retaining history and login', async () => {
    await expect(
      db.asUser(weakAdmin, (tx) => tx.query('SELECT public.admin_delete_shop($1, NULL)', [shopId]))
    ).rejects.toThrow();
    await expect(
      db.asUser(owner, (tx) => tx.query('SELECT public.admin_delete_shop($1, NULL)', [shopId]))
    ).rejects.toThrow();
    await db.asUser(admin, (tx) =>
      tx.query('SELECT public.admin_delete_shop($1, $2)', [shopId, 'Test reason'])
    );
    await db.asServiceRole(async (tx) => {
      expect(
        (await tx.query('SELECT id FROM public.shops WHERE id = $1', [shopId])).rows
      ).toHaveLength(0);
      expect(
        (await tx.query('SELECT id FROM auth.users WHERE id = $1', [owner.id])).rows
      ).toHaveLength(1);
      const guard = await tx.query<{ was_suspended: boolean; last_deleted_at: string | null }>(
        'SELECT was_suspended, last_deleted_at FROM public.used_trial_phones WHERE phone_hash = $1',
        [hash]
      );
      expect(guard.rows[0]).toMatchObject({ was_suspended: true });
      expect(guard.rows[0].last_deleted_at).toBeTruthy();
      const audit = await tx.query<{
        shop_id: string | null;
        metadata: { deleted_shop_id: string };
      }>(
        "SELECT shop_id, metadata FROM public.platform_audit WHERE action = 'shop_deleted' AND target_user_id = $1",
        [owner.id]
      );
      expect(audit.rows[0]).toMatchObject({ shop_id: null, metadata: { deleted_shop_id: shopId } });
    });
  });
});
