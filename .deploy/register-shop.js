// shared/authSecurity.ts
var SERVER_PBKDF2_ITERATIONS = 21e4;
var DEFAULT_PBKDF2_ITERATIONS = SERVER_PBKDF2_ITERATIONS;
var DEFAULT_TRIAL_PHONE_SALT_HEX = "636f756e7475705f747269616c5f7632";
var RECOVERY_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function getSubtleCrypto() {
  if (!globalThis.crypto?.subtle) {
    throw new Error("WebCrypto API is unavailable in this environment.");
  }
  return globalThis.crypto.subtle;
}
function bytesToHex(bytes) {
  let out = "";
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, "0");
  }
  return out;
}
function hexToBytes(hex) {
  if (hex.length % 2 !== 0 || !/^[0-9a-fA-F]+$/.test(hex)) {
    throw new Error("Invalid hexadecimal encoding.");
  }
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}
function generateSaltHex(byteLength = 16) {
  const bytes = new Uint8Array(byteLength);
  globalThis.crypto.getRandomValues(bytes);
  return bytesToHex(bytes);
}
async function deriveSecretHashHex(secret, saltHex, options = {}) {
  const subtle = getSubtleCrypto();
  const iterations = options.iterations ?? DEFAULT_PBKDF2_ITERATIONS;
  const domain = options.domain ?? "countup-pin-v2";
  const material = options.pepper ? `${domain}:${secret}:${options.pepper}` : `${domain}:local:${secret}`;
  const encoder = new TextEncoder();
  const keyMaterial = await subtle.importKey(
    "raw",
    encoder.encode(material),
    { name: "PBKDF2" },
    false,
    ["deriveBits"]
  );
  const saltBytes = hexToBytes(saltHex);
  const bits = await subtle.deriveBits(
    {
      name: "PBKDF2",
      hash: "SHA-256",
      salt: saltBytes,
      iterations
    },
    keyMaterial,
    256
  );
  return bytesToHex(new Uint8Array(bits));
}
async function hashPhoneForTrialGuard(canonicalPhoneE164, pepper, options = {}) {
  const cleanPhone = normalizeZambianPhoneE164(canonicalPhoneE164);
  const cleanPepper = pepper.trim();
  if (cleanPepper.length < 16) {
    throw new Error("Server PIN pepper must be at least 16 characters.");
  }
  const saltHex = options.saltHex?.trim() || DEFAULT_TRIAL_PHONE_SALT_HEX;
  return deriveSecretHashHex(cleanPhone, saltHex, {
    pepper: cleanPepper,
    domain: "countup-used-trial-phone-v2",
    iterations: options.iterations ?? SERVER_PBKDF2_ITERATIONS
  });
}
function normalizeEmailAddress(raw) {
  const clean = raw.trim().toLowerCase();
  if (clean.length < 3 || clean.length > 254 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(clean) || clean.includes("..")) {
    throw new Error("Enter a valid email address.");
  }
  return clean;
}
async function hashEmailForTrialGuard(email, pepper, options = {}) {
  const cleanEmail = normalizeEmailAddress(email);
  const cleanPepper = pepper.trim();
  if (cleanPepper.length < 16) {
    throw new Error("Server PIN pepper must be at least 16 characters.");
  }
  const saltHex = options.saltHex?.trim() || DEFAULT_TRIAL_PHONE_SALT_HEX;
  return deriveSecretHashHex(cleanEmail, saltHex, {
    pepper: cleanPepper,
    domain: "countup-used-trial-email-v1",
    iterations: options.iterations ?? SERVER_PBKDF2_ITERATIONS
  });
}
function generateOneTimeRecoveryCode() {
  const chars = [];
  const random = new Uint8Array(12);
  globalThis.crypto.getRandomValues(random);
  for (let i = 0; i < 12; i++) {
    chars.push(RECOVERY_ALPHABET[random[i] & 31]);
  }
  return `CU-${chars.slice(0, 4).join("")}-${chars.slice(4, 8).join("")}-${chars.slice(8, 12).join("")}`;
}
function isValidFourDigitPin(pin) {
  return /^\d{4}$/.test(pin);
}
function normalizeZambianPhoneE164(raw) {
  const digits = raw.replace(/\D/g, "");
  let subscriber = "";
  if (digits.length === 10 && digits.startsWith("0")) {
    subscriber = digits.slice(1);
  } else if (digits.length === 12 && digits.startsWith("260")) {
    subscriber = digits.slice(3);
  } else if (digits.length === 9) {
    subscriber = digits;
  }
  if (!/^(9[5-7]|7[5-7])\d{7}$/.test(subscriber)) {
    throw new Error("Enter a valid Zambian mobile number (MTN, Airtel, or Zamtel).");
  }
  return `+260${subscriber}`;
}
function validateShopName(raw) {
  const clean = raw.trim();
  if (clean.length < 1 || clean.length > 120) {
    throw new Error("Enter a shop name between 1 and 120 characters.");
  }
  return clean;
}

// shared/edgeAuthDomain.ts
var DAY_MS = 24 * 60 * 60 * 1e3;
var TRIAL_DAYS = 14;
var GRACE_DAYS = 0;
var RECOVERY_DOMAIN = "countup-recovery-v2";
var PIN_RESET_WAITING_PERIOD_MS = 72 * 60 * 60 * 1e3;
var PIN_RESET_COMPLETION_WINDOW_MS = 48 * 60 * 60 * 1e3;
var EdgeDomainError = class extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
};
function requirePepper(pepper) {
  const clean = pepper.trim();
  if (clean.length < 16) {
    throw new EdgeDomainError(
      500,
      "server_misconfigured",
      "Server PIN security secret is not configured."
    );
  }
  return clean;
}
function requireSessionId(sessionId) {
  const clean = sessionId.trim();
  if (!clean || clean.length > 128) {
    throw new EdgeDomainError(401, "invalid_session", "Sign in again to verify your session.");
  }
  return clean;
}
async function hashOwnerIdentityForTrialGuard(input) {
  if (input.phone) {
    return hashPhoneForTrialGuard(input.phone, input.pepper, {
      saltHex: input.saltHex,
      iterations: input.iterations
    });
  }
  if (input.email) {
    return hashEmailForTrialGuard(input.email, input.pepper, {
      iterations: input.iterations
    });
  }
  throw new EdgeDomainError(
    403,
    "identity_not_verified",
    "Confirm your email code before creating a shop."
  );
}
async function handleRegisterShop(repo, input) {
  const pepper = requirePepper(input.pepper);
  const sessionId = requireSessionId(input.sessionId);
  if (!input.verifiedPhone && !input.verifiedEmail) {
    throw new EdgeDomainError(
      403,
      "identity_not_verified",
      "Confirm the email code we sent you before creating a shop."
    );
  }
  let canonicalPhone = null;
  let cleanEmail = null;
  let cleanName;
  try {
    if (input.verifiedPhone) {
      canonicalPhone = normalizeZambianPhoneE164(input.verifiedPhone);
    } else if (input.verifiedEmail) {
      cleanEmail = normalizeEmailAddress(input.verifiedEmail);
    }
    cleanName = validateShopName(input.shopName);
  } catch (err) {
    throw new EdgeDomainError(
      400,
      "invalid_input",
      err instanceof Error ? err.message : "Enter a valid shop name."
    );
  }
  if (!isValidFourDigitPin(input.pin)) {
    throw new EdgeDomainError(400, "invalid_pin", "Enter a PIN with exactly 4 numbers.");
  }
  const iterations = input.iterations ?? SERVER_PBKDF2_ITERATIONS;
  const identityHash = await hashOwnerIdentityForTrialGuard({
    phone: canonicalPhone,
    email: cleanEmail,
    pepper,
    saltHex: input.phoneHashSalt,
    iterations
  });
  const [byOwner, byPhone, byEmail, usedPhone] = await Promise.all([
    repo.findShopByOwnerUserId(input.userId),
    canonicalPhone ? repo.findShopByPhone(canonicalPhone) : Promise.resolve(null),
    cleanEmail ? repo.findShopByEmail(cleanEmail) : Promise.resolve(null),
    repo.findUsedTrialPhone(identityHash)
  ]);
  if (byOwner || byPhone || byEmail) {
    throw new EdgeDomainError(
      409,
      "shop_already_exists",
      "A shop is already registered for this account. Sign in instead."
    );
  }
  const now = input.now ?? /* @__PURE__ */ new Date();
  const nowMs = now.getTime();
  const nowIso = now.toISOString();
  let trialGranted = false;
  let planStatus;
  let statusBeforeSuspension = null;
  let isDeactivated = false;
  let trialEndsIso;
  let planExpiryIso;
  let salesAccessIso;
  if (!usedPhone) {
    trialGranted = true;
    planStatus = "trial";
    const trialEndsMs = nowMs + TRIAL_DAYS * DAY_MS;
    trialEndsIso = new Date(trialEndsMs).toISOString();
    planExpiryIso = trialEndsIso;
    salesAccessIso = new Date(trialEndsMs + GRACE_DAYS * DAY_MS).toISOString();
  } else if (usedPhone.was_suspended) {
    trialGranted = false;
    isDeactivated = true;
    planStatus = "suspended";
    statusBeforeSuspension = "expired";
    trialEndsIso = nowIso;
    planExpiryIso = nowIso;
    salesAccessIso = nowIso;
  } else {
    trialGranted = false;
    isDeactivated = false;
    planStatus = "expired";
    trialEndsIso = nowIso;
    planExpiryIso = nowIso;
    salesAccessIso = nowIso;
  }
  const shopId = globalThis.crypto.randomUUID();
  const pinSalt = generateSaltHex();
  const pinHash = await deriveSecretHashHex(input.pin, pinSalt, { pepper, iterations });
  const recoveryCode = generateOneTimeRecoveryCode();
  const recoverySalt = generateSaltHex();
  const recoveryHash = await deriveSecretHashHex(recoveryCode, recoverySalt, {
    pepper,
    domain: RECOVERY_DOMAIN,
    iterations
  });
  const shop = await repo.createShopRegistration({
    shop: {
      id: shopId,
      owner_user_id: input.userId,
      name: cleanName,
      owner_phone: canonicalPhone,
      owner_email: cleanEmail,
      plan_status: planStatus,
      plan_type: "trial",
      trial_ends_at: trialEndsIso,
      plan_expiry_at: planExpiryIso,
      sales_access_until: salesAccessIso,
      pending_payment_id: null,
      subscription_started_at: null,
      subscription_payment_id: null,
      status_before_suspension: statusBeforeSuspension,
      is_deactivated: isDeactivated,
      currency: "ZMW",
      momo_airtel_number: null,
      momo_mtn_number: null,
      momo_zamtel_number: null,
      security_notice: null,
      security_notice_at: null
    },
    credentials: {
      shop_id: shopId,
      pin_salt: pinSalt,
      pin_hash: pinHash,
      pin_iterations: iterations,
      recovery_salt: recoverySalt,
      recovery_hash: recoveryHash
    },
    sessionId,
    trialPhoneHash: usedPhone ? null : identityHash
  });
  return { shop, recoveryCode, trialGranted };
}

// supabase/functions/_shared/http.ts
import { createClient } from "npm:@supabase/supabase-js@2";
function resolveCorsHeaders(req) {
  const configured = (Deno.env.get("ALLOWED_ORIGIN") ?? "").split(",").map((entry) => entry.trim()).filter(Boolean);
  const origin = req.headers.get("origin");
  const baseHeaders = {
    Vary: "Origin",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Content-Type": "application/json; charset=utf-8"
  };
  if (!origin) {
    return { allowed: true, headers: baseHeaders };
  }
  if (configured.includes(origin)) {
    return {
      allowed: true,
      headers: {
        ...baseHeaders,
        "Access-Control-Allow-Origin": origin
      }
    };
  }
  return { allowed: false, headers: baseHeaders };
}
function jsonResponse(status, body, headers) {
  return new Response(JSON.stringify(body), { status, headers });
}
function handlePreflightOrRejectOrigin(req) {
  const cors = resolveCorsHeaders(req);
  if (!cors.allowed) {
    return {
      headers: cors.headers,
      earlyResponse: jsonResponse(
        403,
        { error: "Origin is not permitted.", code: "forbidden_origin" },
        cors.headers
      )
    };
  }
  if (req.method === "OPTIONS") {
    return {
      headers: cors.headers,
      earlyResponse: new Response(null, { status: 204, headers: cors.headers })
    };
  }
  if (req.method !== "POST") {
    return {
      headers: cors.headers,
      earlyResponse: jsonResponse(
        405,
        { error: "Method not allowed.", code: "method_not_allowed" },
        cors.headers
      )
    };
  }
  return { headers: cors.headers };
}
async function parseJsonObject(req) {
  try {
    const body = await req.json();
    if (typeof body !== "object" || body === null || Array.isArray(body)) {
      throw new EdgeDomainError(400, "invalid_json", "Request body must be a JSON object.");
    }
    return body;
  } catch (err) {
    if (err instanceof EdgeDomainError) throw err;
    throw new EdgeDomainError(400, "invalid_json", "Malformed JSON request body.");
  }
}
function decodeVerifiedJwtClaims(bearerToken) {
  const parts = bearerToken.split(".");
  if (parts.length !== 3) return {};
  try {
    const padded = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const json = atob(padded.padEnd(Math.ceil(padded.length / 4) * 4, "="));
    const parsed = JSON.parse(json);
    return typeof parsed === "object" && parsed !== null ? parsed : {};
  } catch {
    return {};
  }
}
function createServiceRoleClient() {
  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  if (!supabaseUrl || !serviceRoleKey) {
    throw new EdgeDomainError(
      500,
      "server_misconfigured",
      "Supabase server runtime not configured."
    );
  }
  return createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false }
  });
}
async function requireAuthenticatedCaller(req) {
  const adminClient = createServiceRoleClient();
  const authHeader = req.headers.get("authorization") ?? "";
  const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
  if (!match) {
    throw new EdgeDomainError(401, "unauthenticated", "Sign in first.");
  }
  const token = match[1].trim();
  const { data, error } = await adminClient.auth.getUser(token);
  if (error || !data.user) {
    throw new EdgeDomainError(401, "unauthenticated", "Your session expired. Sign in again.");
  }
  const claims = decodeVerifiedJwtClaims(token);
  const sessionId = typeof claims.session_id === "string" ? claims.session_id : "";
  const aal = claims.aal === "aal2" ? "aal2" : "aal1";
  const appMeta = data.user.app_metadata ?? {};
  const claimAppMeta = typeof claims.app_metadata === "object" && claims.app_metadata !== null ? claims.app_metadata : {};
  const hasAdminClaim = appMeta.platform_admin === true || claimAppMeta.platform_admin === true;
  return {
    adminClient,
    bearerToken: token,
    user: data.user,
    sessionId,
    aal,
    hasAdminClaim,
    isPlatformAdmin: hasAdminClaim && aal === "aal2"
  };
}
function createSupabaseEdgeAuthRepository(admin) {
  return {
    async findShopByOwnerUserId(userId) {
      const { data, error } = await admin.from("shops").select("*").eq("owner_user_id", userId).maybeSingle();
      if (error) throw new Error(error.message);
      return data ?? null;
    },
    async findShopByPhone(ownerPhone) {
      const { data, error } = await admin.from("shops").select("*").eq("owner_phone", ownerPhone).maybeSingle();
      if (error) throw new Error(error.message);
      return data ?? null;
    },
    async findShopByEmail(ownerEmail) {
      const { data, error } = await admin.from("shops").select("*").eq("owner_email", ownerEmail).maybeSingle();
      if (error) throw new Error(error.message);
      return data ?? null;
    },
    async findShopById(shopId) {
      const { data, error } = await admin.from("shops").select("*").eq("id", shopId).maybeSingle();
      if (error) throw new Error(error.message);
      return data ?? null;
    },
    async findUsedTrialPhone(phoneHash) {
      const { data, error } = await admin.from("used_trial_phones").select("*").eq("phone_hash", phoneHash).maybeSingle();
      if (error) throw new Error(error.message);
      return data ?? null;
    },
    async createShopRegistration({ shop, credentials, sessionId, trialPhoneHash }) {
      if (trialPhoneHash) {
        const { error: trialErr } = await admin.from("used_trial_phones").insert({
          phone_hash: trialPhoneHash,
          first_shop_id: shop.id,
          first_user_id: shop.owner_user_id,
          was_suspended: false
        });
        if (trialErr) throw new Error(trialErr.message);
      }
      const { data: createdShop, error: shopErr } = await admin.from("shops").insert(shop).select("*").single();
      if (shopErr || !createdShop) {
        throw new Error(shopErr?.message ?? "Failed to create shop.");
      }
      const { error: credErr } = await admin.from("shop_pin_credentials").insert(credentials);
      if (credErr) {
        await admin.from("shops").delete().eq("id", shop.id);
        throw new Error(credErr.message);
      }
      const { error: sessErr } = await admin.from("shop_verified_sessions").upsert({
        shop_id: shop.id,
        session_id: sessionId,
        user_id: shop.owner_user_id,
        verified_at: (/* @__PURE__ */ new Date()).toISOString()
      });
      if (sessErr) {
        await admin.from("shops").delete().eq("id", shop.id);
        throw new Error(sessErr.message);
      }
      return createdShop;
    },
    async getPinCredentials(shopId) {
      const { data, error } = await admin.from("shop_pin_credentials").select("*").eq("shop_id", shopId).maybeSingle();
      if (error) throw new Error(error.message);
      return data ?? null;
    },
    async updatePinAttemptState({ shopId, failedAttempts, lockedUntil, lastFailedAt }) {
      const { error } = await admin.from("shop_pin_credentials").update({
        failed_attempts: failedAttempts,
        locked_until: lockedUntil,
        last_failed_at: lastFailedAt
      }).eq("shop_id", shopId);
      if (error) throw new Error(error.message);
    },
    async updateRecoveryAttemptState({
      shopId,
      recoveryFailedAttempts,
      recoveryLockedUntil,
      recoveryLastFailedAt
    }) {
      const { error } = await admin.from("shop_pin_credentials").update({
        recovery_failed_attempts: recoveryFailedAttempts,
        recovery_locked_until: recoveryLockedUntil,
        recovery_last_failed_at: recoveryLastFailedAt
      }).eq("shop_id", shopId);
      if (error) throw new Error(error.message);
    },
    async updatePinAndRecoveryCredentials({
      shopId,
      pinSalt,
      pinHash,
      pinIterations,
      recoverySalt,
      recoveryHash
    }) {
      const patch = {
        pin_salt: pinSalt,
        pin_hash: pinHash,
        pin_iterations: pinIterations,
        failed_attempts: 0,
        locked_until: null,
        last_failed_at: null,
        recovery_failed_attempts: 0,
        recovery_locked_until: null,
        recovery_last_failed_at: null
      };
      if (recoverySalt && recoveryHash) {
        patch.recovery_salt = recoverySalt;
        patch.recovery_hash = recoveryHash;
      }
      const { error } = await admin.from("shop_pin_credentials").update(patch).eq("shop_id", shopId);
      if (error) throw new Error(error.message);
    },
    async setShopSecurityNotice({ shopId, securityNotice, nowIso }) {
      const { error } = await admin.from("shops").update({
        security_notice: securityNotice,
        security_notice_at: nowIso
      }).eq("id", shopId);
      if (error) throw new Error(error.message);
    },
    async markSessionVerified({ shopId, userId, sessionId }) {
      const { error } = await admin.from("shop_verified_sessions").upsert({
        shop_id: shopId,
        session_id: sessionId,
        user_id: userId,
        verified_at: (/* @__PURE__ */ new Date()).toISOString()
      });
      if (error) throw new Error(error.message);
    },
    async isSessionVerified({ shopId, userId, sessionId }) {
      const { data, error } = await admin.from("shop_verified_sessions").select("session_id").eq("shop_id", shopId).eq("user_id", userId).eq("session_id", sessionId).maybeSingle();
      if (error) throw new Error(error.message);
      return Boolean(data);
    },
    async revokeOtherVerifiedSessions({ shopId, keepSessionId }) {
      const { data, error } = await admin.from("shop_verified_sessions").delete().eq("shop_id", shopId).neq("session_id", keepSessionId).select("session_id");
      if (error) throw new Error(error.message);
      return Array.isArray(data) ? data.length : 0;
    },
    async deleteShopAndRetainPhoneHistory({
      shop,
      phoneHash,
      actorUserId,
      wasSuspended,
      deletedAtIso
    }) {
      const { error: upsertErr } = await admin.from("used_trial_phones").upsert(
        {
          phone_hash: phoneHash,
          first_shop_id: shop.id,
          first_user_id: shop.owner_user_id,
          was_suspended: wasSuspended,
          last_deleted_at: deletedAtIso
        },
        { onConflict: "phone_hash" }
      );
      if (upsertErr) throw new Error(upsertErr.message);
      const { error: auditErr } = await admin.from("platform_audit").insert({
        action: "shop_deleted",
        actor_user_id: actorUserId,
        shop_id: shop.id,
        metadata: { was_suspended: wasSuspended }
      });
      if (auditErr) throw new Error(auditErr.message);
      const { error: delErr } = await admin.from("shops").delete().eq("id", shop.id);
      if (delErr) throw new Error(delErr.message);
    },
    async grantPlatformAdminClaim({ userId }) {
      const { data: existing, error: getErr } = await admin.auth.admin.getUserById(userId);
      if (getErr || !existing.user) throw new Error(getErr?.message ?? "User not found.");
      const nextMeta = { ...existing.user.app_metadata ?? {}, platform_admin: true };
      const { error: updErr } = await admin.auth.admin.updateUserById(userId, {
        app_metadata: nextMeta
      });
      if (updErr) throw new Error(updErr.message);
    },
    async resetPinLockoutWithNotice({
      shopId,
      adminUserId,
      identityCheckNote,
      securityNotice,
      nowIso
    }) {
      const { error: credErr } = await admin.from("shop_pin_credentials").update({
        failed_attempts: 0,
        locked_until: null,
        last_failed_at: null,
        recovery_failed_attempts: 0,
        recovery_locked_until: null,
        recovery_last_failed_at: null
      }).eq("shop_id", shopId);
      if (credErr) throw new Error(credErr.message);
      const { error: shopErr } = await admin.from("shops").update({
        security_notice: securityNotice,
        security_notice_at: nowIso
      }).eq("id", shopId);
      if (shopErr) throw new Error(shopErr.message);
      const { error: auditErr } = await admin.from("platform_audit").insert({
        action: "shop_pin_lockout_reset",
        actor_user_id: adminUserId,
        shop_id: shopId,
        reason: identityCheckNote,
        metadata: { identity_check_note: identityCheckNote }
      });
      if (auditErr) throw new Error(auditErr.message);
    },
    async getActivePinResetRequest(shopId) {
      const { data, error } = await admin.from("shop_pin_reset_requests").select("*").eq("shop_id", shopId).eq("status", "pending_wait").maybeSingle();
      if (error) throw new Error(error.message);
      return data ?? null;
    },
    async upsertPendingPinResetRequest({
      shopId,
      adminUserId,
      identityCheckNote,
      initiatedAtIso,
      availableAtIso,
      expiresAtIso,
      smsNotifiedAtIso
    }) {
      await admin.from("shop_pin_reset_requests").update({
        status: "cancelled",
        cancelled_at: initiatedAtIso,
        cancelled_by_reason: "Replaced by newer support-approved PIN reset"
      }).eq("shop_id", shopId).eq("status", "pending_wait");
      const { data, error } = await admin.from("shop_pin_reset_requests").insert({
        shop_id: shopId,
        initiated_by_admin_id: adminUserId,
        identity_check_note: identityCheckNote,
        status: "pending_wait",
        initiated_at: initiatedAtIso,
        available_at: availableAtIso,
        expires_at: expiresAtIso,
        sms_notified_at: smsNotifiedAtIso
      }).select("*").single();
      if (error || !data) throw new Error(error?.message ?? "Failed to create PIN reset request.");
      return data;
    },
    async updatePinResetRequestStatus({ requestId, status, nowIso, reason }) {
      const patch = { status };
      if (status === "completed") {
        patch.completed_at = nowIso;
      } else {
        patch.cancelled_at = nowIso;
        patch.cancelled_by_reason = reason ?? null;
      }
      const { error } = await admin.from("shop_pin_reset_requests").update(patch).eq("id", requestId);
      if (error) throw new Error(error.message);
    },
    async getSmsUsageCounts({ phoneHash, ipHash, since15mIso, since24hIso, dayUtc }) {
      const otpPurposes = ["otp", "otp_registration", "otp_signin"];
      const [newRegRes, existingSignInRes, phone15mRes, phone24hRes, ip15mRes, ip24hRes] = await Promise.all([
        admin.from("sms_rate_events").select("id", { count: "exact", head: true }).eq("day_utc", dayUtc).eq("purpose", "otp_registration").eq("blocked", false),
        admin.from("sms_rate_events").select("id", { count: "exact", head: true }).eq("day_utc", dayUtc).in("purpose", ["otp_signin", "otp"]).eq("blocked", false),
        admin.from("sms_rate_events").select("id", { count: "exact", head: true }).eq("phone_hash", phoneHash).in("purpose", [...otpPurposes]).eq("blocked", false).gte("created_at", since15mIso),
        admin.from("sms_rate_events").select("id", { count: "exact", head: true }).eq("phone_hash", phoneHash).in("purpose", [...otpPurposes]).eq("blocked", false).gte("created_at", since24hIso),
        ipHash ? admin.from("sms_rate_events").select("id", { count: "exact", head: true }).eq("ip_hash", ipHash).in("purpose", [...otpPurposes]).eq("blocked", false).gte("created_at", since15mIso) : Promise.resolve({ count: 0, error: null }),
        ipHash ? admin.from("sms_rate_events").select("id", { count: "exact", head: true }).eq("ip_hash", ipHash).in("purpose", [...otpPurposes]).eq("blocked", false).gte("created_at", since24hIso) : Promise.resolve({ count: 0, error: null })
      ]);
      const firstErr = newRegRes.error || existingSignInRes.error || phone15mRes.error || phone24hRes.error || ip15mRes.error || ip24hRes.error;
      if (firstErr) throw new Error(firstErr.message);
      const dailyNewRegistrationCount = newRegRes.count ?? 0;
      const dailyExistingSignInCount = existingSignInRes.count ?? 0;
      return {
        dailySentCount: dailyNewRegistrationCount + dailyExistingSignInCount,
        dailyNewRegistrationCount,
        dailyExistingSignInCount,
        phone15mCount: phone15mRes.count ?? 0,
        phone24hCount: phone24hRes.count ?? 0,
        ip15mCount: ip15mRes.count ?? 0,
        ip24hCount: ip24hRes.count ?? 0
      };
    },
    async claimRecentOtpPrecheck({ phoneHash, sinceIso }) {
      const { data: existing, error: selErr } = await admin.from("sms_rate_events").select("id").eq("phone_hash", phoneHash).in("purpose", ["otp", "otp_registration", "otp_signin"]).eq("blocked", false).eq("block_reason", "precheck_pending").gte("created_at", sinceIso).order("created_at", { ascending: false }).limit(1).maybeSingle();
      if (selErr) throw new Error(selErr.message);
      if (!existing) return false;
      const { data: claimed, error: updErr } = await admin.from("sms_rate_events").update({ block_reason: "dispatched" }).eq("id", existing.id).eq("block_reason", "precheck_pending").select("id").maybeSingle();
      if (updErr) throw new Error(updErr.message);
      return Boolean(claimed);
    },
    async recordSmsRateEvent({
      phoneHash,
      ipHash,
      purpose,
      blocked,
      blockReason,
      dayUtc,
      createdAtIso
    }) {
      const { error } = await admin.from("sms_rate_events").insert({
        phone_hash: phoneHash,
        ip_hash: ipHash,
        purpose,
        blocked,
        block_reason: blockReason,
        day_utc: dayUtc,
        created_at: createdAtIso
      });
      if (error) throw new Error(error.message);
    },
    async upsertPlatformAlert({ alertKey, severity, category, title, detail, metadata }) {
      const { error } = await admin.from("platform_alerts").upsert(
        {
          alert_key: alertKey,
          severity,
          category,
          title,
          detail,
          metadata: metadata ?? {},
          resolved_at: null,
          resolved_by_user_id: null
        },
        { onConflict: "alert_key" }
      );
      if (error) throw new Error(error.message);
    },
    async writeAudit({ action, actorUserId, targetUserId, shopId, reason, metadata }) {
      const { error } = await admin.from("platform_audit").insert({
        action,
        actor_user_id: actorUserId ?? null,
        target_user_id: targetUserId ?? null,
        shop_id: shopId ?? null,
        reason: reason ?? null,
        metadata: metadata ?? {}
      });
      if (error) throw new Error(error.message);
    }
  };
}
function errorResponse(err, headers) {
  if (err instanceof EdgeDomainError) {
    return jsonResponse(err.status, { error: err.message, code: err.code }, headers);
  }
  console.error("Edge Function internal error:", err);
  return jsonResponse(
    500,
    { error: "The request could not be completed. Try again.", code: "internal_error" },
    headers
  );
}

// supabase/functions/register-shop/index.ts
Deno.serve(async (req) => {
  const { earlyResponse, headers } = handlePreflightOrRejectOrigin(req);
  if (earlyResponse) return earlyResponse;
  try {
    const caller = await requireAuthenticatedCaller(req);
    const body = await parseJsonObject(req);
    const shopName = typeof body.name === "string" ? body.name : "";
    const pin = typeof body.pin === "string" ? body.pin : "";
    const verifiedPhone = caller.user.phone_confirmed_at ? caller.user.phone : null;
    const verifiedEmail = caller.user.email_confirmed_at ? caller.user.email : null;
    const repo = createSupabaseEdgeAuthRepository(caller.adminClient);
    const result = await handleRegisterShop(repo, {
      userId: caller.user.id,
      verifiedPhone,
      verifiedEmail,
      sessionId: caller.sessionId,
      shopName,
      pin,
      pepper: Deno.env.get("COUNTUP_PIN_PEPPER") ?? "",
      phoneHashSalt: Deno.env.get("COUNTUP_PHONE_HASH_SALT") ?? void 0
    });
    return jsonResponse(
      200,
      {
        shop: result.shop,
        recoveryCode: result.recoveryCode,
        trialGranted: result.trialGranted
      },
      headers
    );
  } catch (err) {
    return errorResponse(err, headers);
  }
});
