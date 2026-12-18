import { EdgeDomainError, handleRegisterShop } from '../../../shared/edgeAuthDomain.ts';
import {
  createSupabaseEdgeAuthRepository,
  errorResponse,
  handlePreflightOrRejectOrigin,
  jsonResponse,
  parseJsonObject,
  requireAuthenticatedCaller,
} from '../_shared/http.ts';

Deno.serve(async (req) => {
  const { earlyResponse, headers } = handlePreflightOrRejectOrigin(req);
  if (earlyResponse) return earlyResponse;

  try {
    const caller = await requireAuthenticatedCaller(req);
    const body = await parseJsonObject(req);
    const shopName = typeof body.name === 'string' ? body.name : '';
    const contactPhone = typeof body.contactPhone === 'string' ? body.contactPhone.trim() : '';
    if (!contactPhone)
      throw new EdgeDomainError(400, 'invalid_contact_phone', 'Enter a contact number.');
    const pin = typeof body.pin === 'string' ? body.pin : '';
    const verifiedPhone = caller.user.phone_confirmed_at ? caller.user.phone : null;
    const verifiedEmail = caller.user.email_confirmed_at ? caller.user.email : null;

    const repo = createSupabaseEdgeAuthRepository(caller.adminClient);
    const result = await handleRegisterShop(repo, {
      userId: caller.user.id,
      verifiedPhone,
      verifiedEmail,
      sessionId: caller.sessionId,
      shopName,
      contactPhone,
      pin,
      pepper: Deno.env.get('COUNTUP_PIN_PEPPER') ?? '',
      phoneHashSalt: Deno.env.get('COUNTUP_PHONE_HASH_SALT') ?? undefined,
    });

    // A returning identity gets no new free trial, but a new shop must never
    // start suspended. Only a platform admin can suspend a shop.
    if (result.shop.plan_status === 'suspended' || result.shop.is_deactivated) {
      const { data: fixedShop, error: unSuspendErr } = await caller.adminClient
        .from('shops')
        .update({
          plan_status: 'expired',
          is_deactivated: false,
          status_before_suspension: null,
        })
        .eq('id', result.shop.id)
        .select('*')
        .single();
      if (unSuspendErr || !fixedShop) {
        throw new Error(unSuspendErr?.message ?? 'Failed to finish shop registration.');
      }
      result.shop = fixedShop as typeof result.shop;
    }

    return jsonResponse(
      200,
      {
        shop: result.shop,
        recoveryCode: result.recoveryCode,
        trialGranted: result.trialGranted,
      },
      headers
    );
  } catch (err) {
    return errorResponse(err, headers);
  }
});
