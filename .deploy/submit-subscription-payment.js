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
var SCREENSHOT_DATA_URL = /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/;
function parseSubmitPaymentPayload(body) {
  const shopId = typeof body.shopId === "string" ? body.shopId.trim() : "";
  const planIdRaw = typeof body.planId === "string" ? body.planId.trim().toLowerCase() : "";
  const networkRaw = typeof body.network === "string" ? body.network.trim().toLowerCase() : "";
  const transactionReference = typeof body.transactionReference === "string" ? body.transactionReference.trim() : "";
  const payerPhone = typeof body.payerPhone === "string" ? body.payerPhone.trim() : "";
  const paymentDate = typeof body.paymentDate === "string" ? body.paymentDate.trim() : "";
  const operationId = typeof body.operationId === "string" && body.operationId.trim() ? body.operationId.trim() : null;
  let paymentScreenshotData = null;
  if (body.paymentScreenshotData !== void 0 && body.paymentScreenshotData !== null) {
    if (typeof body.paymentScreenshotData !== "string") {
      throw new EdgeDomainError(400, "invalid_screenshot", "Payment screenshot must be an image.");
    }
    const clean = body.paymentScreenshotData.trim();
    if (clean.length > 4e5 || !SCREENSHOT_DATA_URL.test(clean)) {
      throw new EdgeDomainError(
        400,
        "invalid_screenshot",
        "Payment screenshot must be a PNG, JPEG or WebP image under 300 KB."
      );
    }
    paymentScreenshotData = clean;
  }
  let expectedAmountNgwee = null;
  if (body.expectedAmountNgwee !== void 0 && body.expectedAmountNgwee !== null) {
    if (typeof body.expectedAmountNgwee !== "number" || !Number.isSafeInteger(body.expectedAmountNgwee)) {
      throw new EdgeDomainError(
        400,
        "invalid_amount",
        "Amount paid must be a whole ngwee value."
      );
    }
    expectedAmountNgwee = body.expectedAmountNgwee;
  }
  if (!shopId) {
    throw new EdgeDomainError(400, "invalid_shop_id", "Sign in to your shop first.");
  }
  if (!(planIdRaw in SUBSCRIPTION_PLAN_TERMS)) {
    throw new EdgeDomainError(400, "invalid_plan", "Choose a valid subscription plan.");
  }
  if (networkRaw !== "mtn" && networkRaw !== "airtel") {
    throw new EdgeDomainError(400, "invalid_network", "Choose MTN Mobile Money or Airtel Money.");
  }
  const typedPlanId = planIdRaw;
  const plan = SUBSCRIPTION_PLAN_TERMS[typedPlanId];
  if (expectedAmountNgwee !== null && expectedAmountNgwee !== plan.priceNgwee) {
    throw new EdgeDomainError(
      400,
      "amount_mismatch",
      "Payment amount does not match the server plan price."
    );
  }
  return {
    shopId,
    planId: typedPlanId,
    network: networkRaw,
    transactionReference,
    payerPhone,
    paymentDate,
    operationId,
    expectedAmountNgwee,
    paymentScreenshotData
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
function createCallerScopedClient(bearerToken) {
  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
  if (!supabaseUrl || !anonKey) {
    throw new EdgeDomainError(
      500,
      "server_misconfigured",
      "Supabase server runtime not configured."
    );
  }
  return createClient(supabaseUrl, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      headers: {
        Authorization: `Bearer ${bearerToken}`
      }
    }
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

// supabase/functions/submit-subscription-payment/index.ts
Deno.serve(async (req) => {
  const { earlyResponse, headers } = handlePreflightOrRejectOrigin(req);
  if (earlyResponse) return earlyResponse;
  try {
    const caller = await requireAuthenticatedCaller(req);
    const body = await parseJsonObject(req);
    const parsed = parseSubmitPaymentPayload(body);
    const userClient = createCallerScopedClient(caller.bearerToken);
    const { data, error } = await userClient.rpc("submit_subscription_payment", {
      p_shop_id: parsed.shopId,
      p_plan_id: parsed.planId,
      p_network: parsed.network,
      p_transaction_reference: parsed.transactionReference,
      p_payer_phone: parsed.payerPhone,
      p_payment_date: parsed.paymentDate,
      p_operation_id: parsed.operationId,
      p_expected_amount_ngwee: parsed.expectedAmountNgwee,
      p_payment_screenshot_data: parsed.paymentScreenshotData
    });
    if (error) {
      const status = error.code === "42501" ? 403 : error.code === "P0001" ? 429 : error.code === "23505" ? 409 : 400;
      throw new EdgeDomainError(status, String(error.details || "payment_rejected"), error.message);
    }
    return jsonResponse(200, data ?? {}, headers);
  } catch (err) {
    return errorResponse(err, headers);
  }
});
