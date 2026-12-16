// shared/edgeAuthDomain.ts
var DAY_MS = 24 * 60 * 60 * 1e3;
var PIN_RESET_WAITING_PERIOD_MS = 72 * 60 * 60 * 1e3;
var PIN_RESET_COMPLETION_WINDOW_MS = 48 * 60 * 60 * 1e3;
var EdgeDomainError = class extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
};

// shared/subscriptionPlans.ts
var SUBSCRIPTION_PERIOD_DAYS = 30;
var OFFICIAL_MTN_PAYMENT_NUMBER = "+260962838581";
var OFFICIAL_AIRTEL_PAYMENT_NUMBER = "+260778110879";
var OFFICIAL_MTN_PAYMENT_NAME = "Mwelwa Bwalya";
var OFFICIAL_AIRTEL_PAYMENT_NAME = "Ronisher Bwalya";
var OFFICIAL_PAYMENT_NUMBERS = {
  mtn: OFFICIAL_MTN_PAYMENT_NUMBER,
  airtel: OFFICIAL_AIRTEL_PAYMENT_NUMBER
};
var OFFICIAL_PAYMENT_NAMES = {
  mtn: OFFICIAL_MTN_PAYMENT_NAME,
  airtel: OFFICIAL_AIRTEL_PAYMENT_NAME
};
var SUBSCRIPTION_PLAN_TERMS = {
  monthly: {
    name: "CountUp Pro Monthly",
    months: 1,
    days: SUBSCRIPTION_PERIOD_DAYS,
    priceNgwee: 9999
  },
  // Legacy plans stay readable so old approved payments can still be audited.
  quarterly: { name: "3 Months", months: 3, priceNgwee: 26900 },
  biannual: { name: "6 Months", months: 6, priceNgwee: 49900 }
};

// shared/subscriptionPaymentDomain.ts
function resolveServerPaymentNumbersFromEnv(env) {
  const mtn = (env.mtnNumber ?? "").trim() || OFFICIAL_PAYMENT_NUMBERS.mtn;
  const airtel = (env.airtelNumber ?? "").trim() || OFFICIAL_PAYMENT_NUMBERS.airtel;
  if (mtn.length > 40 || airtel.length > 40) {
    throw new EdgeDomainError(
      500,
      "payment_instructions_invalid",
      "Server payment receiving numbers are misconfigured."
    );
  }
  return {
    mtn,
    airtel,
    mtnName: OFFICIAL_PAYMENT_NAMES.mtn,
    airtelName: OFFICIAL_PAYMENT_NAMES.airtel
  };
}
async function handleGetPaymentInstructions(repo, input) {
  const cleanShopId = input.shopId.trim();
  if (!cleanShopId) {
    throw new EdgeDomainError(400, "invalid_shop_id", "Sign in to your shop first.");
  }
  const numbers = resolveServerPaymentNumbersFromEnv({
    mtnNumber: input.mtnNumber,
    airtelNumber: input.airtelNumber
  });
  const access = await repo.findShopOwnerAndSession({
    shopId: cleanShopId,
    userId: input.userId,
    sessionId: input.sessionId
  });
  if (!access.exists || !access.ownerMatches) {
    throw new EdgeDomainError(
      403,
      "forbidden_shop",
      "Only the shop owner can view payment instructions."
    );
  }
  if (access.hasPinCredentials && !access.sessionVerified) {
    throw new EdgeDomainError(
      403,
      "pin_verification_required",
      "Unlock your shop with your PIN first."
    );
  }
  return {
    mtn: numbers.mtn,
    airtel: numbers.airtel,
    mtnName: numbers.mtnName,
    airtelName: numbers.airtelName,
    verification: "manual",
    plans: SUBSCRIPTION_PLAN_TERMS
  };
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

// supabase/functions/get-payment-instructions/index.ts
Deno.serve(async (req) => {
  const { earlyResponse, headers } = handlePreflightOrRejectOrigin(req);
  if (earlyResponse) return earlyResponse;
  try {
    const caller = await requireAuthenticatedCaller(req);
    const body = await parseJsonObject(req);
    const shopId = typeof body.shopId === "string" ? body.shopId : "";
    const result = await handleGetPaymentInstructions(
      {
        async findShopOwnerAndSession({ shopId: targetShopId, userId, sessionId }) {
          const { data: shopRow, error: shopErr } = await caller.adminClient.from("shops").select("id, owner_user_id").eq("id", targetShopId).maybeSingle();
          if (shopErr) throw new Error(shopErr.message);
          if (!shopRow) {
            return {
              exists: false,
              ownerMatches: false,
              hasPinCredentials: false,
              sessionVerified: false
            };
          }
          const { data: pinCred, error: pinErr } = await caller.adminClient.from("shop_pin_credentials").select("shop_id").eq("shop_id", targetShopId).maybeSingle();
          if (pinErr) throw new Error(pinErr.message);
          let sessionVerified = false;
          if (sessionId) {
            const { data: verifiedRow, error: sessErr } = await caller.adminClient.from("shop_verified_sessions").select("shop_id").eq("shop_id", targetShopId).eq("session_id", sessionId).eq("user_id", userId).maybeSingle();
            if (sessErr) throw new Error(sessErr.message);
            sessionVerified = Boolean(verifiedRow);
          }
          return {
            exists: true,
            ownerMatches: shopRow.owner_user_id === userId,
            hasPinCredentials: Boolean(pinCred),
            sessionVerified
          };
        }
      },
      {
        userId: caller.user.id,
        sessionId: caller.sessionId,
        shopId,
        // Read strictly from server secrets — never exposed in client bundles or public DB tables
        mtnNumber: Deno.env.get("COUNTUP_MTN_PAYMENT_NUMBER"),
        airtelNumber: Deno.env.get("COUNTUP_AIRTEL_PAYMENT_NUMBER")
      }
    );
    return jsonResponse(200, result, headers);
  } catch (err) {
    return errorResponse(err, headers);
  }
});
