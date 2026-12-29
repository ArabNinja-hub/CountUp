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

    // If the trial guard shows this identity or contact number was
    // previously suspended, handleRegisterShop has already created the shop
    // as suspended/deactivated. That state is intentionally preserved here:
    // only a platform admin can lift a suspension, so re-registering with a
    // new email (or after deleting a suspended shop) must not reset it to
    // 'expired'. The response still returns the shop row so the client can
    // load it and show the existing suspension notice.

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
